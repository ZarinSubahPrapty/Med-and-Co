import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../scripts/catalog.js';
import '../scripts/device-ai.js';
const C=globalThis.MedCoCatalog,A=globalThis.MedCoAI;
const raw=JSON.parse(fs.readFileSync(new URL('../data/medicines.json',import.meta.url),'utf8'));
const audit=JSON.parse(fs.readFileSync(new URL('../data/registry-audit.json',import.meta.url),'utf8'));
const db=C.validate(raw);
test('actual screened registry identities, unique DAR, explicit human use, no price data',()=>{
  assert.equal(raw.metadata.sourceRows,35015);
  assert.equal(raw.metadata.humanRows,33086);
  assert.equal(db.length,32675);
  assert.equal(audit.humanRowsExcluded,411);
  assert.equal(audit.independentlyReviewedRows,0);
  assert.equal(audit.accuracyClaim,null);
  assert.equal(new Set(db.map(m=>m.dar)).size,db.length);
  assert.ok(db.every(m=>m.recipient==='Human'&&!('price' in m)&&!('unitMrp' in m)));
});
test('exact DAR, Bangla aliases and strength; different dosage forms remain distinct',()=>{
  assert.equal(C.search(db,'186-0030-006').total,1);
  const napa=C.search(db,'186-0030-006').items[0];
  assert.equal(napa.brand,'Napa');assert.equal(napa.strength,'500 mg');assert.equal(napa.form,'Tablet');
  assert.ok(C.search(db,'Napa 500 mg').items.some(x=>x.form==='Suppository'));
  assert.ok(C.search(db,'ফেক্সো ১২০ মি.গ্রা.').items.some(x=>x.dar==='321-0430-021'));
  assert.equal(C.search(db,'Fexo 12 mg').total,0);
  assert.equal(C.search(db,'irrelevant medicine phrase zzz').total,0);
  assert.ok(C.search(db,'paracetamol',0,10).nextOffset===10);
});
test('no automatic price, exact label discussion list only on narrow allowlist; no risky formulations',()=>{
  const r=C.review(db,'186-0030-006');
  assert.equal(r.original.dar,'186-0030-006');
  assert.ok(r.candidates.length>0&&r.candidates.length<=30);
  assert.ok(r.candidates.every(m=>m.generic==='Paracetamol'&&m.strength==='500 mg'&&m.form==='Tablet'&&!/rapid|\bDT\b|\bXR\b/i.test(m.brand)));
  assert.ok(C.review(db,'186-0374-006').restricted);
  const drug=db.find(m=>/warfarin/i.test(m.generic));assert.ok(drug&&C.review(db,drug.dar).restricted);
  assert.ok(!('price' in r.original));
});
test('malformed, duplicate, or non-human import rejected; fake verification/price discarded',()=>{
  const base=raw.medicines[0],data=rows=>({schemaVersion:2,country:'BD',medicines:rows});
  for(const row of [{...base,dar:'missing'},{...base,recipient:'Veterinary'},{...base,brand:''},{...base,strength:'N/A'}])assert.throws(()=>C.validate(data([row]),true));
  assert.throws(()=>C.validate(data([base,{...base,sourceRow:'other'}]),true));
  const newRecord=C.validate(data([{...base,price:0.01,unitMrp:0.01,verified:true,route:'oral',release:'standard'}]),true)[0];
  assert.ok(newRecord.imported&&!('price' in newRecord)&&!('verified' in newRecord)&&!('release' in newRecord));
});
test('quote arithmetic on explicit pack sizes only and invalid inputs fail',()=>{
  const q=C.quote({aPrice:'120',aUnits:'10',bPrice:'45',bUnits:'5',quantity:'10'});
  assert.equal(q.unitA,12);assert.equal(q.unitB,9);assert.equal(q.difference,30);assert.equal(q.percent,25);
  for(const f of [{aPrice:'0'},{aPrice:'-20'},{aPrice:'abc'},{bPrice:'0.123'},{aUnits:'0'},{bUnits:'2.5'},{quantity:'0'}])assert.throws(()=>C.quote({aPrice:'120',aUnits:'10',bPrice:'45',bUnits:'5',quantity:'10',...f}));
});
test('OCR hints never auto-select strength or DAR',()=>{
  const hits=C.detect(db,'Napa 500 mg\nফেক্সো ১২০');
  assert.ok(hits.some(m=>m.term==='napa'));assert.ok(hits.some(m=>m.term==='ফেক্সো'));
  assert.ok(hits.every(m=>!('dar' in m)));
});
test('AI remains optional intent only; no free-form medical output',()=>{
  assert.equal(A.decode('dry-cough','case'),'dry-cough');
  assert.throws(()=>A.decode('take a medicine','case'));
  assert.throws(()=>A.decode('dry-cough','guide'));
});
