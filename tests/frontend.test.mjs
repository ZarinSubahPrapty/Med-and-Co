import {webcrypto} from 'node:crypto';
import {mockSupabase} from './mock-supabase.mjs';
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import test from 'node:test';
class E{
constructor(obj={tag:'div',attributes:{}}){this.attrs=obj.attributes;this.id=this.attrs.id;this.tagName=obj.tag.toUpperCase();this.value=this.attrs.value||'';this.checked=false;this.textContent='';this.innerHTML='';this.style={};this.files=[];this.disabled=false;this.dataset={};Object.keys(this.attrs).filter(k=>k.startsWith('data-')).forEach(k=>this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=this.attrs[k]);const c=new Set((this.attrs.class||'').split(/\s+/));this.classList={add:(...l)=>l.forEach(x=>c.add(x)),remove:(...l)=>l.forEach(x=>c.delete(x)),contains:x=>c.has(x),toggle:(x,flag)=>{if(flag===undefined)flag=!c.has(x);flag?c.add(x):c.delete(x);return flag}};this.events={};}
setAttribute(k,v){this.attrs[k]=v} getAttribute(k){return this.attrs[k]??null} removeAttribute(k){delete this.attrs[k]}
addEventListener(k,f){this.events[k]=f} querySelectorAll(){return[]} querySelector(s){if(s==='span')return this.span||(this.span=new E());return new E()}
focus(){} scrollIntoView(){}
}
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const markup=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'');
const meta=Array.from(markup.matchAll(/<([a-z][a-z0-9-]*)(\s+[^<>]*?)?\s*\/?\s*>/gi)).map(m=>{
 const attributes={};for(const a of (m[2]||'').matchAll(/([\w:.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g)){attributes[a[1]]=a[2]??a[3]??a[4]??'';}return {tag:m[1],attributes};
});
const all=meta.filter(x=>x.attributes.id||x.attributes.class||Object.keys(x.attributes).some(k=>k.startsWith('data-'))).map(x=>new E(x)),ids=new Map(all.filter(e=>e.id).map(e=>[e.id,e]));
assert.equal(ids.size,all.filter(e=>e.id).length,'duplicate IDs');
const sel=(s)=>all.filter(e=>s.split(',').some(part=>{part=part.trim();if(part.startsWith('.'))return e.classList.contains(part.substring(1));const m=part.match(/^\[([^=\]]+)(?:="([^"]+)")?\]$/);if(m)return m[1] in e.attrs&&(m[2]===undefined||e.attrs[m[1]]===m[2]);return false}));
const map=new Map();
const doc={getElementById:k=>ids.get(k)||null,querySelectorAll:sel,documentElement:{lang:'en'},addEventListener(){},createElement:()=>new E(),head:{appendChild(){}}};
const win={scrollTo(){},addEventListener(){},print(){},confirm(){return true}};
const requests=[],aiCalls=[];
let modelReady=false,fail=false;
const rawBytes=fs.readFileSync(new URL('../data/medicines.json',import.meta.url));
const raw=JSON.parse(rawBytes.toString('utf8'));
const fetchMock=async(url,opts={})=>{requests.push({url,opts});assert.equal(url,'./data/medicines.json','no remote data or cloud AI API request');return new Response(rawBytes)};
const aiMock={supported:()=>true,load:async p=>{p(.5);p(1);modelReady=true},ready:()=>modelReady,dispose:()=>{modelReady=false},classify:async(mode,msgs)=>{aiCalls.push({mode,msgs});if(fail)throw Error('fixture failure');return mode==='case'?'dry-cough':'prescriptions'}};
const Tesseract={createWorker:async lang=>{assert.equal(lang,'eng+ben');return{recognize:async()=>({data:{text:'Fexo 120 mg\nনাপা ৫০০'}}),terminate:async()=>{}}}};
win.Tesseract=Tesseract;
const mockDB=mockSupabase(),sessionMap=new Map(),location=new URL('https://medco.test/');
const context={MEDCO_SUPABASE:{url:'https://fixture.supabase.co',publishableKey:'sb_publishable_fixture'},supabase:mockDB,sessionStorage:{getItem:k=>sessionMap.get(k)??null,setItem:(k,v)=>sessionMap.set(k,v),removeItem:k=>sessionMap.delete(k)},location,history:{replaceState(a,b,v){location.href=v;}},URLSearchParams,queueMicrotask,document:doc,window:win,localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},console,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},navigator:{},URL,File:global.File,Blob:global.Blob,AbortController,AbortSignal,fetch:fetchMock,MedCoAI:aiMock,Tesseract,crypto:webcrypto,TextDecoder,TextEncoder,Uint8Array};
const source=Array.from(html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)).at(-1)[1].replace('checkCatalog();\n    })();','globalThis.TEST={state,live,rx,enterApp,signOut,submitAuth,bootstrapAuth,refreshCloudCases,changeAuthMode,persist,navigate,submitCase,handoffFromHome,askGuide,setLang,searchLive,compareLive,renderRx,clearRx,checkCatalog,refreshLive,activeCase,createCase,tr,toggleDeviceAI,loadRx,runOcr,importCatalog,compareQuotes}; checkCatalog();\n    })();');
vm.createContext(context);
vm.runInContext(fs.readFileSync(new URL('../scripts/catalog.js',import.meta.url),'utf8'),context);
vm.runInContext(fs.readFileSync(new URL('../scripts/cloud-accounts.js',import.meta.url),'utf8'),context);
vm.runInContext(source,context);
const T=context.TEST,$=k=>ids.get(k);
const check=(x,msg)=>{assert.ok(x,msg);console.log('PASS: '+msg)};
test('simulated DOM: guided/AI, OCR, DAR registry, pharmacist quote verification, Bangla, import',async()=>{
await new Promise(r=>setImmediate(r));
await T.checkCatalog();
check(T.live.medicine&&!T.live.ai,'catalogue ready without keys; AI off by default');
T.enterApp({name:'Guest',isGuest:true});check(!$('app-shell').classList.contains('hidden'),'guest entry');
$('home-problem-input').value='I have a cough';T.handoffFromHome(null);
check(T.activeCase().messages.at(-1).text.includes('Question 2'),'local guided intake starts without model');
check(aiCalls.length===0,'no classification before opt in');
for(const value of ['Three days','Mild, no urgent symptoms','Adult','No other symptoms']){$('case-composer-input').value=value;await T.submitCase();}
check(T.activeCase().status==='ready'&&Boolean(T.activeCase().messages.at(-1).brief),'guided brief after answers');
T.createCase(false);$('case-composer-input').value='I have chest pain';await T.submitCase();
check(T.activeCase().messages.at(-1).brief.verdictType==='emergency','immediate 999 emergency handling');
await T.toggleDeviceAI(true);check(T.live.ai&&T.live.consent,'explicit AI activation (mock model)');
T.createCase(false);$('case-composer-input').value='My throat keeps tickling';await T.submitCase();
check(T.activeCase().messages.at(-1).engine==='device'&&T.activeCase().topicId==='dry-cough','AI intent selects focused guided topic');
T.setLang('bn');check($('case-thread').innerHTML.includes('প্রশ্ন ২'),'Bangla question rendered');
T.setLang('en');fail=true;$('case-composer-input').value='Three days';await T.submitCase();fail=false;
check(T.activeCase().messages.at(-1).text.includes('Question 3'),'model failure falls back to guided flow');
const before=aiCalls.length;$('case-composer-input').value='I have chest pain';await T.submitCase();
check(aiCalls.length===before&&T.activeCase().messages.at(-1).brief.verdictType==='emergency','urgent text bypasses model');
await T.askGuide('Help me compare prices');check(T.state.guideMessages.at(-1).action.nav==='prescriptions','AI navigation route');
T.navigate('prescriptions');await T.loadRx(new File(['Fexo 120 mg\nNapa 500 mg'],'sample.txt',{type:'text/plain'}));
check($('rx-text').value.includes('Fexo')&&$('rx-detected').innerHTML.toLowerCase().includes('fexo'),'text extraction and word-based brand hints');
await T.loadRx(new File(['fixture image bytes'],'sample.jpg',{type:'image/jpeg'}));await T.runOcr();
check($('rx-text').value.includes('নাপা')&&$('rx-detected').innerHTML.toLowerCase().includes('fexo'),'mocked bilingual OCR used locally');
$('rx-query').value='186-0030-006';await T.searchLive();
check(T.rx.items.length===1&&T.rx.items[0].dar==='186-0030-006','exact DAR lookup');
$('rx-item').value='186-0030-006';$('rx-confirm').checked=true;T.compareLive();
check(T.rx.review&&T.rx.results.length===0&&$('rx-record-detail').innerHTML.includes('No verified, comparable current price'),'no automatic price on reviewing product');
check($('rx-record-detail').innerHTML.includes('https://dgda.gov.bd/'),'official verification link');
$('rx-quote-candidate').value=T.rx.review.original.ref;$('rx-quote-a-price').value='120';$('rx-quote-a-units').value='10';$('rx-quote-b-price').value='45';$('rx-quote-b-units').value='5';$('rx-qty').value='10';T.compareQuotes();
check(T.rx.results.length===0,'unconfirmed quote cannot generate savings');
$('rx-quote-confirm').checked=true;T.compareQuotes();check(T.rx.results.length===1&&$('rx-results').innerHTML.includes('25%')&&$('rx-results').innerHTML.includes('৳30.00'),'confirmed user quote arithmetic');
T.setLang('bn');check($('rx-results').innerHTML.includes('দাম B কম')&&$('rx-results').innerHTML.includes('Napa'),'Bangla UI retains exact official brand spelling');
$('rx-query').value='ফেক্সো ১২০ মি.গ্রা.';await T.searchLive();check(T.rx.items.some(m=>m.dar==='321-0430-021'),'Bangla aliases, digits, exact strength');
for(const lang of ['en','bn']){T.setLang(lang);const missing=all.filter(e=>('data-i18n' in e.attrs)&&T.tr(e.attrs['data-i18n'])===e.attrs['data-i18n']);check(missing.length===0,lang+' localized UI keys: '+missing.map(e=>e.attrs['data-i18n']).join(','));}
T.setLang('en');const prior=T.rx.items.length;await T.importCatalog(new File(['{"bad":true}'],'bad.json'));check(T.rx.items.length===prior,'invalid import preserves data');
await T.importCatalog(new File([JSON.stringify({...raw,medicines:[raw.medicines[0]]})],'new.json'));check(T.rx.items.length===0&&$('rx-import-state').textContent.includes('User-supplied'),'valid user identity catalogue imported');
$('rx-query').value=raw.medicines[0].dar;await T.searchLive();check(T.rx.items.length===1&&T.rx.items[0].imported,'imported record marked unverified');
await T.checkCatalog();check(T.rx.items.length===0,'bundled catalogue restored');
T.navigate('home');check(T.rx.results.length===0&&$('rx-text').value===''&&!T.rx.review,'private prescription text/quotes cleared on navigation');
check(!JSON.stringify([...map]).includes('Fexo 120 mg'),'prescription info not persisted');
check(requests.every(r=>r.url==='./data/medicines.json'),'only local bundled data fetched; no cloud API calls');
console.log('All simulated frontend checks passed.');
});

test('cloud accounts: confirmation, account separation and history across sign-ins',async()=>{
 await T.signOut();
 check(T.state.cases.length===0&&!T.state.user,'guest history discarded');
 check($('case-thread').innerHTML===''&&$('guide-page-thread').innerHTML===''&&$('rx-text').value==='','private UI cleared');
 map.set('medco_v3_cases',JSON.stringify([{id:'legacy',messages:[{text:'old shared history'}]}]));
 T.changeAuthMode('create');
 check(!$('auth-name-row').classList.contains('hidden')&&!$('auth-confirm-row').classList.contains('hidden'),'Create account shows additional fields');
 $('login-name').value='Alice';$('login-email').value='alice@example.test';$('login-password').value='test-passphrase-alice';$('login-confirm').value='different';
 await T.submitAuth();check(!T.state.user&&$('auth-error').textContent.includes('do not match'),'password confirmation checked');
 $('login-password').value='test-passphrase-alice';$('login-confirm').value='test-passphrase-alice';await T.submitAuth();
 check(T.state.user?.name==='Alice'&&T.state.cases.length===0,'new account cannot see guest or legacy history');
 $('home-problem-input').value='ALICE PRIVATE CASE cough';T.handoffFromHome(null);
 await T.persist();
 check(T.state.cases.length===1&&!JSON.stringify([...map]).includes('ALICE PRIVATE CASE')&&JSON.stringify([...mockDB.rows]).includes('ALICE PRIVATE CASE'),'case stored in cloud fixture, not local storage');
 $('case-composer-input').value='ALICE PRIVATE DRAFT';$('guide-drawer-input').value='ALICE GUIDE DRAFT';
 await T.signOut();
 check(!T.state.user&&T.state.cases.length===0&&$('case-composer-input').value===''&&$('guide-drawer-input').value===''&&$('case-thread').innerHTML==='','sign-out wipes draft and thread');
 T.changeAuthMode('create');$('login-name').value='Bob';$('login-email').value='bob@example.test';$('login-password').value=$('login-confirm').value='test-passphrase-bob';
 await T.submitAuth();
 check(T.state.user?.name==='Bob'&&T.state.cases.length===0,'Bob cannot see Alice history');
 $('home-problem-input').value='BOB PRIVATE CASE headache';T.handoffFromHome(null);await T.persist();await T.signOut();
 $('login-email').value='alice@example.test';$('login-password').value='test-passphrase-bob';await T.submitAuth();
 check(!T.state.user&&$('auth-error').textContent.includes('Could not sign in'),'Bob password cannot unlock Alice');
 $('login-email').value='ALICE@example.test';$('login-password').value='test-passphrase-alice';await T.submitAuth();
 check(T.state.user?.name==='Alice'&&T.state.cases.length===1&&JSON.stringify(T.state.cases).includes('ALICE PRIVATE CASE')&&!JSON.stringify(T.state.cases).includes('BOB PRIVATE CASE'),'Alice restores own history only');
 T.navigate('my-case');check($('case-thread').innerHTML.includes('ALICE PRIVATE CASE'),'own saved conversation rendered');
 await T.refreshCloudCases();check($('cloud-sync-status').textContent.includes('up to date'),'manual cloud refresh');
 await T.signOut();T.enterApp({name:'Guest',isGuest:true});check(T.state.cases.length===0,'new guest cannot see account history');await T.signOut();
 check(mockDB.rows.size===2,'two separate cloud history records in fixture');
 check(!html.includes('Local demo accounts:'),'long local disclaimer removed');
 $('login-motion').events.click();check($('login-photo-pane').classList.contains('motion-paused'),'photo animation can be paused');
 T.setLang('bn');check($('auth-mode-create').textContent==='অ্যাকাউন্ট তৈরি করুন','Bangla account screen');
});
