// Optional destructive-to-dummy-data integration check. Use only dedicated, empty test accounts.
import assert from 'node:assert/strict';
const names=['MEDCO_URL','MEDCO_PUBLIC_KEY','MEDCO_TEST_A_EMAIL','MEDCO_TEST_A_PASSWORD','MEDCO_TEST_B_EMAIL','MEDCO_TEST_B_PASSWORD'];
if(names.some(k=>!process.env[k]))throw Error('Set all six test environment variables. See SETUP-SUPABASE.md.');
const [raw,key,ae,ap,be,bp]=names.map(k=>process.env[k]),url=raw.replace(/\/$/,'');
assert.match(url,/^https:\/\/[a-z0-9-]+\.supabase\.co$/);
assert.match(key,/^sb_publishable_[A-Za-z0-9_-]+$/);
assert.notEqual(ae.toLowerCase(),be.toLowerCase(),'Use distinct test accounts');
async function call(path,{token,method='GET',body,prefer}={}){
 const h={apikey:key,'Content-Type':'application/json'};
 if(token)h.Authorization='Bearer '+token;
 if(prefer)h.Prefer=prefer;
 const res=await fetch(url+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 const data=await res.json().catch(()=>null);return {ok:res.ok,status:res.status,data};
}
const table='/rest/v1/medco_case_histories';
const rpc='/rest/v1/rpc/medco_save_cases';
async function auth(email,password){
 const r=await call('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
 assert.ok(r.ok&&r.data?.access_token&&r.data?.user?.id,'Test sign-in failed; verify email confirmation and credentials');
 return {id:r.data.user.id,token:r.data.access_token};
}
async function own(a){
 const r=await call(table+'?select=user_id,cases,revision&user_id=eq.'+a.id,{token:a.token});
 assert.ok(r.ok&&Array.isArray(r.data)&&r.data.length<=1,'Owner read failed');
 return r.data[0]||{cases:[],revision:0};
}
const save=(a,rev,cases,owner=a.id)=>call(rpc,{method:'POST',token:a.token,body:{p_owner:owner,p_expected:rev,p_cases:cases}});
const a=await auth(ae,ap),b=await auth(be,bp);
assert.notEqual(a.id,b.id);
const initialA=await own(a),initialB=await own(b);
assert.equal(initialA.cases.length,0,'A must be a dedicated empty dummy account');
assert.equal(initialB.cases.length,0,'B must be a dedicated empty dummy account');
let wroteA=false,wroteB=false;
try{
 const anon=await call(table+'?select=user_id');assert.equal(anon.ok,false,'Anonymous table read must be denied');
 const anonRpc=await call(rpc,{method:'POST',body:{p_owner:a.id,p_expected:0,p_cases:[]}});assert.equal(anonRpc.ok,false,'Anonymous RPC must be denied');
 const f=label=>[{id:'c-rls-'+label,title:'Fictional RLS '+label,messages:[{role:'user',text:'Test only'}]}];
 const sa=await save(a,initialA.revision,f('A'));assert.ok(sa.ok&&sa.data===initialA.revision+1,'A save failed');wroteA=true;
 const sb=await save(b,initialB.revision,f('B'));assert.ok(sb.ok&&sb.data===initialB.revision+1,'B save failed');wroteB=true;
 const ar=await call(table+'?select=user_id,cases,revision',{token:a.token});
 const br=await call(table+'?select=user_id,cases,revision',{token:b.token});
 assert.ok(ar.ok&&br.ok);assert.equal(ar.data.length,1);assert.equal(br.data.length,1);assert.equal(ar.data[0].user_id,a.id);assert.equal(br.data[0].user_id,b.id);
 const cross=await call(table+'?select=user_id&user_id=eq.'+a.id,{token:b.token});assert.ok(cross.ok&&cross.data.length===0,'Cross-user read leaked rows');
 const crossUpdate=await call(table+'?user_id=eq.'+a.id,{token:b.token,method:'PATCH',body:{cases:[]},prefer:'return=representation'});assert.ok(!crossUpdate.ok||Array.isArray(crossUpdate.data)&&crossUpdate.data.length===0,'Cross-user update must be blocked');
 const crossInsert=await call(table,{token:b.token,method:'POST',body:{user_id:a.id,cases:[],revision:1},prefer:'return=representation'});assert.equal(crossInsert.ok,false,'Cross-user insert must be blocked');
 const crossRpc=await save(b,sa.data,[],a.id);assert.equal(crossRpc.ok,false,'Cross-user RPC must be blocked');
 const stale=await save(a,initialA.revision,[]);assert.ok(stale.ok&&stale.data===null,'Stale revision must not overwrite');
 assert.equal((await own(a)).cases[0].id,'c-rls-A');
 console.log('PASS: real Supabase anonymous denial, independent owner RLS, cross-user mutation denial and stale revision protection.');
}finally{
 for(const [acct,wrote,expected] of [[a,wroteA,'c-rls-A'],[b,wroteB,'c-rls-B']]){
   if(!wrote)continue;
   const r=await own(acct);
   if(r.cases.length===1&&r.cases[0].id===expected){
     const result=await save(acct,r.revision,[]);assert.ok(result.ok&&result.data===r.revision+1,'Could not clear dummy test history');
   }else console.warn('Dummy history changed; not clearing it.');
 }
}
