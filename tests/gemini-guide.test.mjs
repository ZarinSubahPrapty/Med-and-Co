import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeGuideHandler} from '../api/guide.mjs';

function response() {return {headers:{},code:0,value:null,setHeader(k,v){this.headers[k]=v},status(c){this.code=c;return this},json(v){this.value=v;return this}};}
const req = (body, extra={}) => ({method:'POST',headers:{host:'medco.test',origin:'https://medco.test','content-type':'application/json'},body,...extra});
const hit = (plan) => ({ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({plan})}]}}]})});
test('Gemini receives only public task IDs and constant app documentation, returns validated plan, cache prevents repeated requests',async()=>{
 let requests=0;
 const handler=makeGuideHandler({getKey:()=> 'test-key',request:async(url,opts)=>{
  requests++;assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
  assert.equal(opts.headers['x-goog-api-key'],'test-key');assert.ok(!url.includes('test-key'));
  const body=JSON.parse(opts.body),topics=JSON.parse(body.contents[0].parts[0].text);
  assert.deepEqual(topics.map(x=>x.id),['voice','start']);assert.equal(body.generationConfig.responseMimeType,'application/json');
  return hit(['start','voice']);
 }});
 for(let i=0;i<2;i++){const r=response();await handler(req({topics:['voice','start']}),r);assert.equal(r.code,200);assert.deepEqual(r.value,{plan:['start','voice'],engine:'gemini'});}
 assert.equal(requests,1);
});
test('rejects raw chat, private extra fields, unknown IDs, malformed or cross-origin requests before calling Gemini',async()=>{
 let count=0;const handler=makeGuideHandler({getKey:()=> 'test-key',request:async()=>{count++;throw Error('must not call')}});
 for(const body of [{topics:['start'],text:'private message'},{topics:['heart pain']},{topics:['start','start']},{topics:[]},{topics:['start','voice','camera','samples','login']},'invalid',{topics:{}}]){
  const r=response();await handler(req(body),r);assert.equal(r.code,400);
 }
 const wrong=response();await handler(req({topics:['start']},{headers:{host:'medco.test',origin:'https://evil.test','content-type':'application/json'}}),wrong);assert.equal(wrong.code,403);
 const method=response();await handler(req({topics:['start']},{method:'GET'}),method);assert.equal(method.code,405);
 assert.equal(count,0);
});
test('missing key, rate limit, hallucinated or incomplete plan produce safe failure without exposing upstream output',async()=>{
 const noKey=response();await makeGuideHandler({getKey:()=>'',request:async()=>{throw Error('must not call')}})(req({topics:['start']}),noKey);
 assert.equal(noKey.code,503);assert.equal(noKey.value.error,'not_configured');
 for(const fixture of [hit(['start','bad']),hit(['start','start']),{ok:false,status:429},hit(['start'])]){
  const r=response();const handler=makeGuideHandler({getKey:()=> 'SECRET_TEST_KEY',request:async()=>fixture});
  await handler(req({topics:['start','voice']}),r);assert.ok([429,503].includes(r.code));assert.ok(!JSON.stringify(r.value).includes('SECRET_TEST_KEY'));assert.ok(!r.value.plan);
 }
});
