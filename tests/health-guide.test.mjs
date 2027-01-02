import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync(new URL('../data/health-knowledge.json',import.meta.url),'utf8'));
const code=fs.readFileSync(new URL('../scripts/health-guide.js',import.meta.url),'utf8');
async function engine(payload=data){
 const calls=[],window={fetch:async(url,opts)=>{calls.push({url,opts});return new Response(JSON.stringify(payload));}};
 vm.runInNewContext(code,{window,URL,AbortSignal});
 await window.MedCoHealth.load();
 return {h:window.MedCoHealth,calls};
}
const {h,calls}=await engine();
function complete(f,lang='en'){
 for(let i=0;i<50&&!f.level;i++){
  const q=h.next(f);
  assert.ok(q);
  const answer=q.kind==='text'?(lang==='bn'?'তিন দিন ধরে একই আছে':'Three days, unchanged'):h.choices(q,lang)[1];
  assert.equal(h.advance(f,answer).accepted,true);
 }
 assert.ok(f.level);
 return f;
}
test('verified schema, bilingual 13 topics, 28 reference records, local-only JSON',()=>{
 assert.ok(h.ready());assert.equal(h.topics().length,14);assert.equal(Object.keys(data.sources).length,28);
 assert.equal(calls.length,1);assert.equal(calls[0].url,'./data/health-knowledge.json');assert.equal(calls[0].opts.credentials,'omit');
 for(const [id,t] of h.topics()){
  for(const k of ['label','detail','overview','care','prep','doctor','followup','medOptions','food','activity'])assert.ok(t[k].en&&t[k].bn,id+': '+k);
  for(const ref of t.sources)assert.ok(h.reference(ref).url.startsWith('https://'));
 }
 assert.equal(h.validate({...data,sources:{...data.sources,bd999:{...data.sources.bd999,url:'https://not-official.example/'}}}),false);
});
test('urgent text in English and Bangla, directly negated phrase cannot hide a new danger',()=>{
 for(const s of ['I have chest pain','বুকে ব্যথা হচ্ছে','No chest pain but difficulty breathing','শ্বাস নিতে পারছি না','fever and repeated vomiting','back pain, loss of bladder control'])assert.equal(h.start(s).level,'emergency',s);
 assert.equal(h.start('No chest pain').level,null);
 assert.equal(h.start('urination hurts, blood in urine').level,'urgent');
});
test('explicit safety answers and uncertain or ambiguous responses',()=>{
 const f=h.start('cough');assert.equal(h.next(f).kind,'global');
 assert.equal(h.advance(f,'Three days').accepted,false);assert.equal(h.next(f).kind,'global');
 assert.equal(h.advance(f,'Not sure').level,'emergency');
 const b=h.brief(f,'en');assert.match(b.redFlags,/999/);assert.equal(b.verdictType,'emergency');
 const g=h.start('মাথা ব্যথা');assert.equal(h.advance(g,'হ্যাঁ — অন্তত একটি').level,'emergency');
});
test('review and source-linked education, multiple symptoms and new details',()=>{
 const cough=complete(h.start('cough'));assert.equal(cough.level,'education');
 const b=h.brief(cough,'en');assert.ok(b.sources.includes('cough'));assert.match(b.meds,/Antibiotics are not routinely needed/);assert.ok(b.food&&b.activity);
 assert.ok(h.brief(cough,'bn').education);
 const fever=complete(h.start('জ্বর'),'bn');assert.equal(fever.level,'review');assert.ok(h.brief(fever,'bn').sources.includes('dengue'));
 const multi=complete(h.start('cough and headache'));assert.equal(multi.level,'review');assert.equal(multi.topics.length,2);
 assert.equal(complete(h.start('unrecognized complaint')).level,'review');
});
test('skipping and missing catalogue never produce a completed screen',async()=>{
 const f=h.preliminary(h.start('headache'));assert.equal(f.level,'incomplete');
 const {h:bad}=await engine({bad:true});assert.equal(bad.ready(),false);
 const caseFlow=bad.start('cough');
 for(let i=0;i<20&&!caseFlow.level;i++){const q=bad.next(caseFlow);bad.advance(caseFlow,q.kind==='text'?'Three days':bad.choices(q,'en')[1]);}
 assert.equal(caseFlow.level,'incomplete');assert.equal(bad.start('chest pain').level,'emergency');
});

test('adaptive intake remembers duration/type, conversational answers, one question at a time and patient report',()=>{
 const f=h.start('I have a dry cough for 3 days');
 assert.equal(f.answers.duration,'for 3 days');
 assert.ok(f.answers['dry-cough:detail']);
 assert.equal(h.next(f).kind,'global');
 assert.equal(h.advance(f,'No, none of those').accepted,true);
 assert.equal(h.next(f).key,'dry-cough:emergency');
 assert.equal(h.advance(f,'It is mostly at night').accepted,false);
 assert.ok(f.notes.includes('It is mostly at night'));
 assert.equal(h.next(f).key,'dry-cough:emergency');
 assert.equal(h.advance(f,"No I don't").accepted,true);
 complete(f);
 assert.equal(f.level,'education');
 const rows=h.summaryRows(f,'en');
 assert.ok(rows.some(r=>r.text==='for 3 days'));
 assert.ok(rows.some(r=>r.text==='It is mostly at night'));
 assert.ok(rows.some(r=>r.text==='No, none of those'));
 const b=h.brief(f,'en');assert.match(b.meds,/Antibiotics/);assert.ok(b.food&&b.activity);assert.match(b.medicineStatus,/not automatically required/);
 assert.ok(h.summaryRows(f,'bn').some(r=>r.label==='শুরু / সময়কাল'));
});
test('new topics, risk priority, missing safety data and medicine limitations',()=>{
 for(const [text,id] of [['stomach pain','abdominal-pain'],['room spinning','dizziness'],['খুব ক্লান্তি','fatigue']]){
  const f=h.start(text);assert.ok(f.topics.includes(id),text);complete(f);assert.equal(f.level,'review');
 }
 assert.equal(h.start('stomach pain and black tarry stool').level,'emergency');
 assert.equal(h.start('dizziness and double vision').level,'emergency');
 const f=h.start('headache');h.advance(f,'No, but I have chest pain');assert.equal(f.level,'emergency');assert.ok(h.summaryRows(f,'en').some(r=>r.text.includes('chest pain')));assert.equal(h.brief(f,'en').food,null);
 const g=h.start('headache');h.preliminary(g);assert.doesNotMatch(h.brief(g,'en').meds,/paracetamol/);assert.equal(h.brief(g,'en').food,null);
 const multi=complete(h.start('headache and cough'));assert.doesNotMatch(h.brief(multi,'en').meds,/paracetamol/);assert.equal(h.brief(multi,'en').food,null);
});

test('duration-related review, unambiguous details, and age risk override',()=>{
 const f=h.start('Dry cough for 4 weeks, worse at night');
 assert.ok(f.answers['dry-cough:detail']&&f.answers['dry-cough:followup']);
 complete(f);assert.equal(f.level,'review');assert.match(h.brief(f,'en').education,/reported duration/);
 const child=h.start('headache');
 while(!child.level&&h.next(child)?.key!=='age'){
  const q=h.next(child);h.advance(child,q.kind==='text'?'Not sure':h.choices(q,'en')[1]);
 }
 assert.equal(h.advance(child,'16 years old').level,'urgent');
 assert.equal(h.brief(child,'en').medicineStatus,'');
});
