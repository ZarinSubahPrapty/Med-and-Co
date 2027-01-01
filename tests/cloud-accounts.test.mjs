import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import test from 'node:test';
import {mockSupabase} from './mock-supabase.mjs';
const source=fs.readFileSync(new URL('../scripts/cloud-accounts.js',import.meta.url),'utf8');
const config={url:'https://fixture.supabase.co',publishableKey:'sb_publishable_fixture'};
function device(service,href='https://example.test/'){
 const storage=new Map(),location=new URL(href);
 const ctx={supabase:service,MEDCO_SUPABASE:config,sessionStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)??null,removeItem:k=>storage.delete(k)},URL,URLSearchParams,TextEncoder,location,history:{replaceState(a,b,v){location.href=v;}},queueMicrotask};
 vm.createContext(ctx);vm.runInContext(source,ctx);return ctx.MedCoCloud;
}
const fixture=(id,text,att)=>[{id:'c-'+id,createdAt:'2027-01-01T00:00:00Z',title:text,status:'new',messages:[{role:'user',text,att}]}];
test('shared backend: same account across devices, separate accounts, photos and filenames excluded',async()=>{
 const backend=mockSupabase(),laptop=device(backend),phone=device(backend),other=device(backend);
 assert.equal(laptop.configValid({url:config.url,publishableKey:'sb_secret_no'}),false);
 const {session:a}=await laptop.create('alice@example.test','unique alice passphrase','Alice');
 await a.save(fixture('a','Alice private example',{name:'private-file.png',dataUrl:'data:image/png;base64,PRIVATEIMAGE'}));
 const {session:ap}=await phone.signIn('ALICE@example.test','unique alice passphrase');
 assert.equal(ap.cases[0].messages[0].text,'Alice private example');
 assert.ok(!JSON.stringify([...backend.rows]).includes('PRIVATEIMAGE'));
 assert.ok(!JSON.stringify([...backend.rows]).includes('private-file.png'));
 const {session:b}=await other.create('bob@example.test','unique bob passphrase','Bob');
 assert.equal(b.cases.length,0);await b.save(fixture('b','Bob private example'));
 assert.equal((await ap.reload()).length,1);
 assert.equal((await a.reload())[0].id,'c-a');
 await assert.rejects(other.signIn('alice@example.test','unique bob passphrase'),/credentials/);
 await laptop.signOut();assert.equal(backend.log.at(-1).scope,'local');
 assert.equal((await phone.restore()).session.cases[0].id,'c-a');
 assert.equal(backend.rows.size,2);
});
test('atomic revision checks prevent a stale device overwrite and reload enables safe retry',async()=>{
 const service=mockSupabase(),d1=device(service),d2=device(service);
 const {session:a}=await d1.create('same@example.test','unique passphrase one','A');
 const {session:b}=await d2.signIn('same@example.test','unique passphrase one');
 await a.save(fixture('a','newer'));
 await assert.rejects(b.save(fixture('b','stale')),/conflict/);
 assert.equal((await b.reload())[0].title,'newer');
 await b.save(fixture('b','later'));
 assert.equal((await a.reload())[0].title,'later');
 const count=service.log.filter(l=>l.type==='save').length;
 await a.save(fixture('b','later'));
 assert.equal(service.log.filter(l=>l.type==='save').length,count);
 a.close();await assert.rejects(a.save([]),/locked/);
});
test('email confirmation, password validation and reset flow',async()=>{
 const service=mockSupabase();service.setConfirmEmail(true);const d=device(service);
 await assert.rejects(d.create('invalid','long password 123','Name'),/identifier/);
 await assert.rejects(d.create('a@example.test','short','Name'),/password/);
 assert.equal((await d.create('a@example.test','long password 123','Name')).needsConfirmation,true);
 await assert.rejects(d.signIn('a@example.test','long password 123'),/confirm/);
 await d.reset('a@example.test');assert.ok(service.log.at(-1).redirectTo.includes('medco_reset=1'));
 service.users.get('a@example.test').confirmed=true;
 const rec=device(service,'https://example.test/?medco_reset=1');
 await rec.signIn('a@example.test','long password 123');
 assert.equal((await rec.restore()).recovery,true);
 await rec.updatePassword('new long password 123');
 await assert.rejects(rec.signIn('a@example.test','long password 123'),/credentials/);
 assert.ok((await rec.signIn('a@example.test','new long password 123')).session);
});
test('SQL includes owner-bound RLS, deny anonymous, invoker RPC and compare-and-swap',()=>{
 const sql=fs.readFileSync(new URL('../supabase/schema.sql',import.meta.url),'utf8');
 assert.match(sql,/enable row level security/i);
 assert.match(sql,/force row level security/i);
 assert.match(sql,/revoke all on table .* from public, anon, authenticated/i);
 assert.match(sql,/for select to authenticated\s+using \(\(select auth.uid\(\)\) = user_id\)/i);
 assert.match(sql,/for insert to authenticated\s+with check \(\(select auth.uid\(\)\) = user_id\)/i);
 assert.match(sql,/for update to authenticated\s+using \(\(select auth.uid\(\)\) = user_id\)\s+with check \(\(select auth.uid\(\)\) = user_id\)/i);
 assert.match(sql,/security invoker/i);
 assert.match(sql,/owner_id is distinct from p_owner/i);
 assert.match(sql,/where user_id = owner_id and revision = p_expected/i);
});
