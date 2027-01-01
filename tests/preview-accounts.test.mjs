import {webcrypto} from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const context={crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array};
vm.createContext(context);
vm.runInContext(fs.readFileSync(new URL('../scripts/preview-accounts.js',import.meta.url),'utf8'),context);
const A=context.MedCoAccounts;
function storage(){
 const m=new Map();
 return {m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
}
test('normalized identifiers, password protection, encrypted data and one vault per account',async()=>{
 const s=storage();
 assert.equal(A.normalize('  ALICE@EXAMPLE.COM  '),'alice@example.com');
 assert.equal(A.normalize('০১৭১২৩৪৫৬৭৮'),'+8801712345678');
 assert.equal(A.normalize('01712345678'),'+8801712345678');
 assert.throws(()=>A.normalize('invalid'),/identifier/);
 await assert.rejects(A.create(s,'a@example.com','short','Alice'),/password/);
 const a=await A.create(s,'a@example.com','long example password A','Alice');
 const b=await A.create(s,'b@example.com','long example password B','Bob');
 const key=A.PREFIX+a.id;
 const before=s.m.get(key);
 await a.save([{id:'case-a',messages:[{text:'private Alice symptom'}]}]);
 await b.save([{id:'case-b',messages:[{text:'private Bob symptom'}]}]);
 assert.equal(s.m.size,2);
 assert.notEqual(JSON.parse(before).iv,JSON.parse(s.m.get(key)).iv);
 assert.ok(!JSON.stringify([...s.m]).includes('private Alice symptom'));
 assert.ok(!JSON.stringify([...s.m]).includes('Alice'));
 assert.ok(!JSON.stringify([...s.m]).includes('long example password'));
 await assert.rejects(A.create(s,'A@example.com','another long password','Other'),/exists/);
 await assert.rejects(A.signIn(s,'a@example.com','long example password B'),/credentials/);
 a.close();b.close();
 await assert.rejects(a.save([]),/locked/);
 const restored=await A.signIn(s,'a@example.com','long example password A');
 assert.equal(restored.cases[0].messages[0].text,'private Alice symptom');
 assert.equal(restored.cases.length,1);
 restored.close();
 // Moving a ciphertext to another account ID or altering it fails authentication.
 const bKey=A.PREFIX+b.id;
 const bRaw=s.m.get(bKey);
 s.m.set(bKey,s.m.get(key));
 await assert.rejects(A.signIn(s,'b@example.com','long example password A'),/credentials/);
 s.m.set(bKey,bRaw);
 const r=JSON.parse(s.m.get(key));r.data=(r.data[0]==='0'?'1':'0')+r.data.slice(1);s.m.set(key,JSON.stringify(r));
 await assert.rejects(A.signIn(s,'a@example.com','long example password A'),/credentials/);
});
test('sequential encrypted saves, storage failure, and stale tab cannot overwrite newer record',async()=>{
 const s=storage(),pass='another long demo password';
 const a=await A.create(s,'a@example.com',pass,'Alice'),b=await A.signIn(s,'a@example.com',pass);
 const one=a.save([{id:'1',messages:[]}]),two=a.save([{id:'2',messages:[]}]);
 await Promise.all([one,two]);assert.equal(b.current(),false);
 await assert.rejects(b.save([]),/conflict/);
 const fresh=await A.signIn(s,'a@example.com',pass);assert.equal(fresh.cases[0].id,'2');
 s.setItem=()=>{throw Error('QuotaExceededError')};
 await assert.rejects(fresh.save([]),/storage/);
 a.close();b.close();fresh.close();
});
