import {webcrypto} from 'node:crypto';
import {mockSupabase} from './mock-supabase.mjs';
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import test from 'node:test';
class E{
constructor(obj={tag:'div',attributes:{}}){this.attrs=obj.attributes;this.id=this.attrs.id;this.tagName=obj.tag.toUpperCase();this.value=this.attrs.value||'';this.checked=false;this.textContent='';this.innerHTML='';this.style={};this.files=[];this.disabled=false;this.dataset={};Object.keys(this.attrs).filter(k=>k.startsWith('data-')).forEach(k=>this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=this.attrs[k]);const c=new Set((this.attrs.class||'').split(/\s+/));this.classList={add:(...l)=>l.forEach(x=>c.add(x)),remove:(...l)=>l.forEach(x=>c.delete(x)),contains:x=>c.has(x),toggle:(x,flag)=>{if(flag===undefined)flag=!c.has(x);flag?c.add(x):c.delete(x);return flag}};this.events={};}
setAttribute(k,v){this.attrs[k]=v} getAttribute(k){return this.attrs[k]??null} removeAttribute(k){delete this.attrs[k]}
addEventListener(k,f){this.events[k]=f} querySelectorAll(s){
 if(!['[data-rx-found]','[data-rx-suggest]','[data-rx-record]'].includes(s))return [];
 const attr=s.slice(1,-1), key=attr.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
 return Array.from(this.innerHTML.matchAll(new RegExp(attr+'="([0-9]+)"','g')),m=>{
   const prior=this.dynamicButtons?.get(attr+':'+m[1]);if(prior)return prior;
   const e=new E({tag:'button',attributes:{[attr]:m[1]}});e.dataset[key]=m[1];
   (this.dynamicButtons??=new Map()).set(attr+':'+m[1],e);return e;
 });
} querySelector(s){if(s==='span')return this.span||(this.span=new E());return new E()}
set innerHTML(v){this._html=v;this.dynamicButtons=new Map()} get innerHTML(){return this._html||''}
focus(){} scrollIntoView(){} click(){this.events.click?.()}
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
const doc={getElementById:k=>ids.get(k)||null,querySelectorAll:sel,documentElement:{lang:'en'},body:new E({tag:'body',attributes:{}}),addEventListener(){},createElement:()=>new E(),head:{appendChild(){}}};
let printMarkup='',printMode=false;const winEvents={};const win={scrollTo(){},addEventListener(k,f){winEvents[k]=f;},print(){printMarkup=ids.get('doctor-print-document').innerHTML;printMode=doc.body.classList.contains('medco-doctor-print');winEvents.afterprint?.();},confirm(){return true}};
const requests=[],aiCalls=[];
let fail=false,useDgda=false,dgdaFixtureOnly=false;
const rawBytes=fs.readFileSync(new URL('../data/medicines.json',import.meta.url));
const raw=JSON.parse(rawBytes.toString('utf8'));
const fetchMock=async(url,opts={})=>{
 requests.push({url,opts});
 if(url==='./data/medicines.json')return new Response(rawBytes);
 if(url==='./data/dgda-prices.json'){
   if(!useDgda)return new Response('',{status:404});
   const data=JSON.parse(fs.readFileSync(new URL('../data/dgda-prices.json',import.meta.url),'utf8'));
   return new Response(JSON.stringify(dgdaFixtureOnly?{...data,prices:data.prices.filter(p=>p.dar==='186-0030-006')}:data));
 }
 if(url==='./data/price-reference.json')return new Response(fs.readFileSync(new URL('../data/price-reference.json',import.meta.url)));
 if(url==='./data/health-knowledge.json')return new Response(fs.readFileSync(new URL('../data/health-knowledge.json',import.meta.url)));
 assert.equal(url,'/api/guide','no external AI or medicine API from browser');
 const payload=JSON.parse(opts.body);aiCalls.push(payload);
 assert.deepEqual(Object.keys(payload),['topics']);assert.equal(opts.credentials,'omit');
 const valid=['start','prescriptions','voice','camera','samples','language','methodology','impact','login'];
 assert.ok(payload.topics.every(x=>valid.includes(x)));
 if(fail)return new Response(JSON.stringify({error:'unavailable'}),{status:503});
 return new Response(JSON.stringify({plan:[...payload.topics].reverse(),engine:'gemini'}));
};
let ocrRecognize=async()=>({data:{text:'Fexo 120 mg\nনাপা ৫০০'}}),ocrRuns=0,ocrTerminates=0;
const Tesseract={createWorker:async (lang,oem,opts)=>{assert.equal(lang,'eng+ben');assert.equal(oem,1);return{recognize:async()=>{ocrRuns++;opts.logger({status:'recognizing text',progress:.42});return ocrRecognize();},terminate:async()=>{ocrTerminates++;}}}};
win.Tesseract=Tesseract;win.fetch=fetchMock;
const mockDB=mockSupabase(),sessionMap=new Map(),location=new URL('https://medco.test/');
let ocrDeadline;
const context={MEDCO_SUPABASE:{url:'https://fixture.supabase.co',publishableKey:'sb_publishable_fixture'},supabase:mockDB,sessionStorage:{getItem:k=>sessionMap.get(k)??null,setItem:(k,v)=>sessionMap.set(k,v),removeItem:k=>sessionMap.delete(k)},location,history:{replaceState(a,b,v){location.href=v;}},URLSearchParams,queueMicrotask,document:doc,window:win,localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},console,setTimeout:(fn,ms)=>{if(ms===120000)ocrDeadline=fn;return 0},clearTimeout(){},setInterval:()=>0,clearInterval(){},navigator:{},URL,File:global.File,Blob:global.Blob,AbortController,AbortSignal,fetch:fetchMock,Tesseract,crypto:webcrypto,TextDecoder,TextEncoder,Uint8Array};
const source=Array.from(html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)).at(-1)[1].replace('checkCatalog();\n    })();','globalThis.TEST={state,live,rx,enterApp,signOut,submitAuth,bootstrapAuth,refreshCloudCases,changeAuthMode,persist,navigate,submitCase,handoffFromHome,askGuide,setLang,searchLive,compareLive,renderRx,clearRx,checkCatalog,refreshLive,activeCase,createCase,tr,toggleGeminiGuide,loadRx,runOcr,acceptCamera,importCatalog}; checkCatalog();\n    })();');
vm.createContext(context);
vm.runInContext(fs.readFileSync(new URL('../scripts/catalog.js',import.meta.url),'utf8'),context);
vm.runInContext(fs.readFileSync(new URL('../scripts/prices.js',import.meta.url),'utf8'),context);
vm.runInContext(fs.readFileSync(new URL('../scripts/cloud-accounts.js',import.meta.url),'utf8'),context);
vm.runInContext(fs.readFileSync(new URL('../scripts/health-guide.js',import.meta.url),'utf8'),context);
context.MedCoHealth=win.MedCoHealth;
vm.runInContext(source,context);
const T=context.TEST,$=k=>ids.get(k);
const check=(x,msg)=>{assert.ok(x,msg);console.log('PASS: '+msg)};
test('simulated DOM: private guided intake, Gemini navigation, OCR, DAR registry, quotes, Bangla, import',async()=>{
await new Promise(r=>setImmediate(r));
await T.checkCatalog();
check(T.live.medicine&&!T.live.ai,'catalogue ready without keys; AI off by default');
T.enterApp({name:'Guest',isGuest:true});check(!$('app-shell').classList.contains('hidden'),'guest entry');
$('home-problem-input').value='I have a cough';T.handoffFromHome(null);
check(T.activeCase().flow&&context.MedCoHealth.next(T.activeCase().flow).kind==='global','local safety-first intake starts without model');
check(aiCalls.length===0,'no classification before opt in');
await T.askGuide('How do I start a new case and use voice?');check(T.state.guideMessages.at(-1).text.includes('next')&&T.state.guideMessages.at(-1).engine==='local','free local multi-step navigation');
await T.askGuide('next');check(T.state.guideMessages.at(-1).text.includes('Speak')&&aiCalls.length===0,'next step without a Gemini key');
for(let i=0;i<20&&T.activeCase().status==='gathering';i++){const q=context.MedCoHealth.next(T.activeCase().flow);assert.ok(q);const value=q.kind==='text'?(q.key==='duration'?'Three days, unchanged':'Dry, no other symptoms'):q.kind==='trend'?'Stable or improving':'No — none of these';$('case-composer-input').value=value;await T.submitCase();}
check(T.activeCase().status==='ready'&&Boolean(T.activeCase().messages.at(-1).brief),'guided brief after answers');
check($('case-thread').innerHTML.includes('https://www.nhs.uk/')&&T.activeCase().messages.at(-1).brief.version===7,'official source links in current brief');
T.createCase(false);$('case-composer-input').value='I have chest pain';await T.submitCase();
check(T.activeCase().messages.at(-1).brief.verdictType==='emergency','immediate 999 emergency handling');
T.toggleGeminiGuide(true);check(T.live.consent&&!T.live.ai,'adult opt-in, no model download');
T.createCase(false);$('case-composer-input').value='I have a dry cough; private fixture 123';await T.submitCase();
check(T.activeCase().topicId==='dry-cough'&&aiCalls.length===0,'medical intake remains local with Gemini enabled');
T.setLang('bn');check($('case-thread').innerHTML.includes('নিরাপত্তা যাচাই'),'Bangla question rendered');
T.setLang('en');$('case-composer-input').value='Three days';await T.submitCase();
check(context.MedCoHealth.next(T.activeCase().flow).kind==='global'&&aiCalls.length===0,'ambiguous reply does not pass safety screen or go to Gemini');
$('case-composer-input').value='No';await T.submitCase();
check(context.MedCoHealth.next(T.activeCase().flow).kind!=='global','explicit answer advances');
const before=aiCalls.length;$('case-composer-input').value='I have chest pain';await T.submitCase();
check(aiCalls.length===before&&T.activeCase().messages.at(-1).brief.verdictType==='emergency','urgent text bypasses model');
await T.askGuide('I have a fever');check(aiCalls.length===before&&T.state.guideMessages.at(-1).action.nav==='my-case','private health questions routed locally');
await T.askGuide('Help me compare prices');check(T.live.ai&&T.state.guideMessages.at(-1).action.nav==='prescriptions'&&T.state.guideMessages.at(-1).engine==='gemini','Gemini navigation route');
await T.askGuide('Show how to use voice and start a new case, PRIVATE TEST 123');
check(JSON.stringify(aiCalls.at(-1))===JSON.stringify({topics:['voice','start']}),'only allowlisted menu IDs sent');
check(T.state.guideMessages.at(-1).action.nav==='my-case'&&T.state.guideMessages.at(-1).text.includes('next'),'AI ordered walkthrough');
const count=aiCalls.length;await T.askGuide('next');check(aiCalls.length===count&&T.state.guideMessages.at(-1).text.includes('Speak'),'queued follow-up navigation without extra API call');
fail=true;await T.askGuide('Where are the samples?');fail=false;
check(T.live.failed&&T.state.guideMessages.at(-1).action.nav==='sample-case'&&T.state.guideMessages.at(-1).engine!=='gemini','service failure uses local guide');
check(!html.includes('300 MB')&&!html.includes('device-ai.js')&&!html.includes('WebGPU'),'downloadable model removed');
check(!html.slice(html.indexOf('id="view-home"'),html.indexOf('id="view-cases"')).includes('data-ai-consent'),'Home AI control removed');
check(html.includes('#app-shell header nav { display: flex !important; }'),'desktop menu override');
T.navigate('prescriptions');await T.loadRx(new File(['Fexo 120 mg\nNapa 500 mg'],'sample.txt',{type:'text/plain'}));
check($('rx-text').value.includes('Fexo')&&$('rx-detected').innerHTML.toLowerCase().includes('fexo'),'text extraction and word-based brand hints');
await T.loadRx(new File(['fixture image bytes'],'sample.jpg',{type:'image/jpeg'}));
check($('rx-text').value.includes('নাপা')&&$('rx-detected').innerHTML.toLowerCase().includes('fexo'),'mocked bilingual OCR used locally');
$('rx-query').value='186-0030-006';await T.searchLive();
check(T.rx.items.length===1&&T.rx.items[0].dar==='186-0030-006','exact DAR lookup');
$('rx-item').value='186-0030-006';$('rx-item').events.change();
check($('rx-auto-preview').innerHTML.includes('৳1.20')&&$('rx-auto-preview').innerHTML.includes('৳0.80')&&$('rx-auto-preview').innerHTML.includes('Pol'),'selected exact Napa record automatically displays source-backed comparison without price inputs');
check($('rx-auto-preview').innerHTML.includes('https://www.arogga.com/product/')&&$('rx-auto-preview').innerHTML.includes('https://dgda.gov.bd/'),'price source and regulator links visible');
T.compareLive();check(T.rx.results.length===0,'unconfirmed label cannot be added to comparison');
$('rx-confirm').checked=true;$('rx-confirm').events.change();T.compareLive();check(T.rx.results.length===1&&$('rx-results').innerHTML.includes('৳0.40')&&$('rx-results').innerHTML.includes('33.33%'),'Napa reference difference calculated automatically');
$('rx-query').value='186-0292-021';await T.searchLive();$('rx-item').value='186-0292-021';$('rx-item').events.change();
check($('rx-auto-preview').innerHTML.includes('৳2.50')&&$('rx-auto-preview').innerHTML.includes('৳2.00')&&$('rx-auto-preview').innerHTML.includes('Delot'),'Momento and matching brand prices displayed automatically');
$('rx-confirm').checked=true;$('rx-confirm').events.change();T.compareLive();check(T.rx.results.length===2&&$('rx-results').innerHTML.includes('20%'),'multiple prescription medicines retained with automatic comparison');
T.setLang('bn');check($('rx-results').innerHTML.includes('প্রতি ট্যাবলেট')&&$('rx-results').innerHTML.includes('Napa'),'Bangla UI retains exact official brand spelling and price unit');
check(!html.includes('id="rx-quote-a-price"')&&!html.includes('id="rx-quote-b-price"'),'manual price fields removed');
$('rx-query').value='ফেক্সো ১২০ মি.গ্রা.';await T.searchLive();check(T.rx.items.some(m=>m.dar==='321-0430-021'),'Bangla aliases, digits, exact strength');
for(const lang of ['en','bn']){T.setLang(lang);const missing=all.filter(e=>('data-i18n' in e.attrs)&&T.tr(e.attrs['data-i18n'])===e.attrs['data-i18n']);check(missing.length===0,lang+' localized UI keys: '+missing.map(e=>e.attrs['data-i18n']).join(','));}
T.setLang('en');const prior=T.rx.items.length;await T.importCatalog(new File(['{"bad":true}'],'bad.json'));check(T.rx.items.length===prior,'invalid import preserves data');
await T.importCatalog(new File([JSON.stringify({...raw,medicines:[raw.medicines[0]]})],'new.json'));check(T.rx.items.length===0&&$('rx-import-state').textContent.includes('User-supplied'),'valid user identity catalogue imported');
$('rx-query').value=raw.medicines[0].dar;await T.searchLive();check(T.rx.items.length===1&&T.rx.items[0].imported,'imported record marked unverified');
await T.checkCatalog();check(T.rx.items.length===0,'bundled catalogue restored');
T.navigate('home');check(T.rx.results.length===0&&$('rx-text').value===''&&!T.rx.review,'private prescription text/quotes cleared on navigation');
check(!JSON.stringify([...map]).includes('Fexo 120 mg'),'prescription info not persisted');
check(requests.every(r=>['./data/medicines.json','./data/price-reference.json','./data/dgda-prices.json','./data/health-knowledge.json','/api/guide'].includes(r.url)),'only local registry and safe same-origin guide endpoint');
console.log('All simulated frontend checks passed.');
});

test('prescription search: multiple typed brands, separate lookup buttons, visible exact records and bilingual feedback',async()=>{
 T.setLang('en');T.navigate('prescriptions');await T.checkCatalog();
 $('rx-text').value='Napa Momento';$('rx-text').events.input();
 check($('rx-detected').innerHTML.includes('Search: napa')&&$('rx-detected').innerHTML.includes('Search: momento'),'multi-name entry immediately shows separate search actions');
 $('rx-find').events.click();
 check($('rx-detected').querySelectorAll('[data-rx-found]').length===2,'Find medicines retains separate choices');
 $('rx-detected').querySelectorAll('[data-rx-found]')[0].events.click();
 check(T.rx.total===33&&$('rx-records').innerHTML.includes('Napa')&&$('rx-records').querySelectorAll('[data-rx-record]').length===25,'Napa records visible with pagination');
 $('rx-records').querySelectorAll('[data-rx-record]')[0].events.click();
 check($('rx-item').value===T.rx.items[0].ref&&$('rx-selected').innerHTML.includes('DAR:')&&!$('rx-confirm').checked&&!T.rx.review,'visible record selects exact DAR without auto-confirming');
 $('rx-query').value='Napa Momento';$('rx-query').events.input();await T.searchLive();
 check(T.rx.total===0&&$('rx-search-state').textContent.includes('No single record')&&!$('rx-search-suggestions').classList.contains('hidden'),'combined right-side search explains no exact match');
 check($('rx-search-suggestions').innerHTML.includes('Search: napa')&&$('rx-search-suggestions').innerHTML.includes('Search: momento'),'combined search recovers with both separate search choices');
 T.setLang('bn');check($('rx-search-suggestions').innerHTML.includes('খুঁজুন: momento'),'Bangla search recovery is localized');
 $('rx-search-suggestions').querySelectorAll('[data-rx-suggest]')[1].events.click();
 check(T.rx.total===2&&$('rx-records').querySelectorAll('[data-rx-record]').length===2&&$('rx-records').innerHTML.includes('Momento'),'Momento results visible, not auto-selected');
 check(!$('rx-confirm').checked&&!T.rx.review&&T.rx.results.length===0,'no automatic confirmation or substitution');
 T.setLang('en');$('rx-query').value='gibberishbrandzz';$('rx-query').events.input();await T.searchLive();
 check($('rx-search-suggestions').classList.contains('hidden')&&$('rx-search-state').textContent.includes('No matching record'),'unknown brand still has accurate no-match feedback');
 T.navigate('home');check($('rx-records').classList.contains('hidden')&&$('rx-search-suggestions').classList.contains('hidden'),'search results cleared on leaving the prescription page');
});

test('photo upload: automatic OCR, feedback, retry and cancellation preserve review text',async()=>{
 T.setLang('en');T.navigate('prescriptions');await T.checkCatalog();
 const photo=new File(['fixture photo bytes'],'test-photo.png',{type:'image/png'});
 let picked=0;$('rx-file').addEventListener('click',()=>{picked++;});$('rx-pick').events.click();
 check(picked===1,'visible upload button opens file input');
 const before=ocrRuns;let finish;
 ocrRecognize=()=>new Promise(resolve=>{finish=resolve;});
 $('rx-file').files=[photo];const upload=$('rx-file').events.change({target:$('rx-file')});
 await new Promise(r=>setImmediate(r));
 check(T.rx.busy&&ocrRuns===before+1&&!$('rx-preview').classList.contains('hidden'),'upload starts OCR and shows preview without extra click');
 check($('rx-filename').textContent==='test-photo.png'&&$('rx-status').textContent.includes('Reading your photo')&&$('rx-progress').value===42&&!$('rx-progress').classList.contains('hidden'),'file name, reading state and progress visible');
 finish({data:{text:'Napa\nMomento'}});await upload;
 check(!T.rx.busy&&$('rx-text').value==='Napa\nMomento'&&$('rx-status').textContent.includes('Text extracted')&&$('rx-detected').innerHTML.includes('Search: momento'),'automatic extraction makes both individual search actions visible');
 check(!$('rx-confirm').checked&&!T.rx.review&&T.rx.results.length===0,'OCR never confirms a medicine or invents a price');
 ocrRecognize=async()=>{throw Error('simulated OCR failure');};await $('rx-ocr').events.click();
 check($('rx-status').textContent.includes('Could not finish')&&$('rx-ocr').textContent==='Retry photo reading'&&!$('rx-ocr').disabled,'OCR error provides working retry');
 ocrRecognize=async()=>({data:{text:'   '}});await $('rx-ocr').events.click();
 check($('rx-status').textContent.includes('No readable text'),'blank OCR reports failure instead of success');
 ocrRecognize=()=>new Promise(resolve=>{finish=resolve;});const timed=$('rx-ocr').events.click();
 await new Promise(r=>setImmediate(r));ocrDeadline();await timed;
 finish({data:{text:'late timeout result'}});await new Promise(r=>setImmediate(r));
 check($('rx-status').textContent.includes('took too long')&&!T.rx.busy&&$('rx-ocr').textContent==='Retry photo reading','timeout releases reader and late results are ignored');
 ocrRecognize=()=>new Promise(resolve=>{finish=resolve;});const pending=$('rx-ocr').events.click();
 await new Promise(r=>setImmediate(r));
 $('rx-text').value='Manual review';$('rx-text').events.input();await pending;
 finish({data:{text:'late OCR result'}});await new Promise(r=>setImmediate(r));
 check($('rx-text').value==='Manual review'&&!T.rx.busy&&$('rx-status').textContent.includes('Reading stopped'),'typing cancels OCR and blocks late overwrite');
 ocrRecognize=()=>new Promise(resolve=>{finish=resolve;});const abandoned=T.loadRx(photo);
 await new Promise(r=>setImmediate(r));const prior=ocrTerminates;T.navigate('home');await abandoned;
 finish({data:{text:'private late result'}});await new Promise(r=>setImmediate(r));
 check(ocrTerminates>prior&&$('rx-text').value===''&&!T.rx.file&&$('rx-preview').classList.contains('hidden'),'navigation cancels worker and clears photo and text');
 T.navigate('prescriptions');
 await T.loadRx(new File(['unsupported'],'unknown.exe',{type:'application/octet-stream'}));
 check($('rx-status').textContent.includes('Choose a readable image')&&!T.rx.file,'invalid file gives explicit feedback');
 T.setLang('bn');check($('rx-status').textContent===T.tr('rxFileError')&&/[\u0980-\u09ff]/.test($('rx-status').textContent),'Bangla file feedback available');
 T.setLang('en');ocrRecognize=async()=>({data:{text:'Napa\nMomento'}});T.acceptCamera(photo,'rx');
 await new Promise(r=>setImmediate(r));
 check(T.rx.file===photo&&$('rx-text').value==='Napa\nMomento','camera capture enters the same automatic OCR flow');
 ocrRecognize=async()=>({data:{text:'Fexo 120 mg\nনাপা ৫০০'}});T.navigate('home');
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

 test('DGDA source unit price, pack sizes and Bangla label render on exact selected record',async()=>{
 useDgda=true;T.setLang('en');T.navigate('prescriptions');await T.checkCatalog();
 $('rx-query').value='186-0025-006';await T.searchLive();$('rx-item').value='186-0025-006';$('rx-item').events.change();
 const preview=$('rx-auto-preview').innerHTML;
 check(preview.includes('৳35.00')&&preview.includes('৳50.00')&&preview.includes('60 ml in Bottle')&&preview.includes('100 ml in Bottle'),'separate DGDA pack observations without invented package totals');
 check(preview.includes('http://180.211.137.202:9310/Allopathic/?Medicine_Price_Detail'),'direct source link');
 T.setLang('bn');check($('rx-auto-preview').innerHTML.includes('সূত্রে উল্লেখিত প্রতি একক'),'Bangla DGDA price-unit label');
 useDgda=false;T.setLang('en');await T.checkCatalog();T.navigate('home');
 });

test('every medicine search result shows a price or missing-price label, all matching brands remain visible',async()=>{
 useDgda=true;dgdaFixtureOnly=true;T.setLang('en');T.navigate('prescriptions');await T.checkCatalog();
 const countText=(s,token)=>s.split(token).length-1;
 $('rx-query').value='Napa';await T.searchLive();
 const first=$('rx-records').innerHTML;
 check(first.includes('৳')&&first.includes('Price not listed'),'both priced and unpriced visible immediately in search');
 check(countText(first,'Reference price</span>')===T.rx.items.length,'every search result has a price field');
 await T.searchLive(true);
 check(T.rx.items.length===T.rx.total&&countText($('rx-records').innerHTML,'Reference price</span>')===T.rx.total,'all pages retain priced and unpriced records');
 $('rx-query').value='186-0030-006';await T.searchLive();
 $('rx-item').value='186-0030-006';$('rx-item').events.change();
 const db=context.MedCoCatalog.validate(raw);
 const prices=context.MedCoPrices.validate(JSON.parse(fs.readFileSync(new URL('../data/price-reference.json',import.meta.url),'utf8')),db);
 const dgda=JSON.parse(fs.readFileSync(new URL('../data/dgda-prices.json',import.meta.url),'utf8'));
 for(const [dar,p] of context.MedCoPrices.validateDGDA({...dgda,prices:dgda.prices.filter(p=>p.dar==='186-0030-006')},db))prices.set(dar,p);
 const review=context.MedCoPrices.compare(db,prices,'186-0030-006');
 const preview=$('rx-auto-preview').innerHTML;
 check(review.unpriced.length>8&&countText(preview,'Price not listed')===review.unpriced.length,'all unpriced matches in the same comparison table');
 check(countText(preview,'<tr><td>')===review.total,'every matching brand has a table row');
 check(preview.includes(review.total+' matching brand records'),'accurate total displayed');
 $('rx-confirm').checked=true;$('rx-confirm').events.change();T.compareLive();
 check(countText($('rx-results').innerHTML,'<tr><td>')===review.total,'confirmed and printable view retains every match');
 const unknown=review.unpriced[0];$('rx-query').value=unknown.dar;await T.searchLive();
 check($('rx-records').innerHTML.includes('Price not listed'),'unknown price not invented');
 T.setLang('bn');
 check($('rx-records').innerHTML.includes('দাম তালিকাভুক্ত নেই')&&$('rx-results').innerHTML.includes('দাম তালিকাভুক্ত নেই'),'Bangla missing-price status in both views');
 useDgda=false;dgdaFixtureOnly=false;T.setLang('en');T.navigate('home');
});

test('guided intake avoids duplicate prompts, remembers initial details and prints only a doctor-ready report',async()=>{
 if(!T.state.user)T.enterApp({name:'Guest',isGuest:true});
 T.setLang('en');T.navigate('my-case');T.createCase(false);
 const send=async text=>{$('case-composer-input').value=text;await T.submitCase();};
 const calls=aiCalls.length;
 await send('I have a dry cough for 3 days');
 check(T.activeCase().flow.answers.duration==='for 3 days','initial duration retained');
 check(T.activeCase().flow.answers['dry-cough:detail'],'initial cough type retained');
 await send('Mostly at night');
 const count=T.activeCase().messages.filter(m=>m.questionKey==='global').length;
 check(count===1&&T.activeCase().flow.notes.includes('Mostly at night'),'extra information recorded without reposting identical safety question');
 await send("No, none of those");
 check(context.MedCoHealth.next(T.activeCase().flow).key==='dry-cough:emergency','natural explicit safety answer advances');
 for(let i=0;i<25&&T.activeCase().status==='gathering';i++){
  const q=context.MedCoHealth.next(T.activeCase().flow);
  assert.ok(q);
  await send(q.kind==='text'?(q.key==='medical'?'None':q.key==='age'?'25 years old, no ongoing conditions':'No additional details'):context.MedCoHealth.choices(q,'en')[1]);
 }
 const b=T.activeCase().messages.at(-1).brief;
 check(T.activeCase().status==='ready'&&b.meds.includes('Antibiotics')&&b.food&&b.activity,'topic-specific care and medication discussion rendered');
 check($('case-thread').innerHTML.includes('Food and hydration')&&$('case-thread').innerHTML.includes('Rest, activity and exercise'),'separate food/activity sections');
 check($('case-summary-panel').innerHTML.includes('Mostly at night')&&$('case-summary-panel').innerHTML.includes('25 years old'),'doctor summary uses reported details');
 $('btn-print-case').events.click();
 check(printMode&&printMarkup.includes('Doctor-ready patient summary')&&printMarkup.includes('for 3 days')&&printMarkup.includes('Mostly at night')&&!printMarkup.includes('case-composer'),'dedicated printable summary with patient report');
 check(!$('doctor-print-document').innerHTML&&!doc.body.classList.contains('medco-doctor-print'),'print state cleared afterward');
 T.setLang('bn');$('btn-print-case').events.click();
 check(printMarkup.includes('চিকিৎসকের জন্য রোগীর তথ্যের সারাংশ'),'localized PDF report');
 check(aiCalls.length===calls,'consultation and summary never send private report to Gemini');
 T.setLang('en');await T.signOut();
 check(!$('case-summary-panel').innerHTML&&!$('doctor-print-document').innerHTML,'doctor report cleared on sign-out');
});
