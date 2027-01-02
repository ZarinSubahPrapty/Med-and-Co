import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../scripts/catalog.js';
import '../scripts/prices.js';
const C=globalThis.MedCoCatalog,P=globalThis.MedCoPrices;
const read=p=>JSON.parse(fs.readFileSync(new URL('../data/'+p,import.meta.url),'utf8'));
const raw=read('price-reference.json'),db=C.validate(read('medicines.json')),prices=P.validate(raw,db);
test('14 labelled reference records, sourced prices, correct per-tablet normalization and comparison',()=>{
 assert.equal(prices.size,14);
 const a=P.compare(db,prices,'186-0030-006');
 assert.equal(a.reference.unitPrice,1.2);
 const pol=a.priced.find(p=>p.medicine.brand==='Pol');
 assert.equal(pol.unitPrice,.8);assert.ok(Math.abs(pol.difference-.4)<1e-9);assert.ok(Math.abs(pol.percent-100/3)<1e-8);
 const b=P.compare(db,prices,'186-0292-021');
 assert.equal(b.reference.unitPrice,2.5);
 const delot=b.priced.find(p=>p.medicine.brand==='Delot');assert.equal(delot.unitPrice,2);assert.equal(delot.percent,20);
 assert.ok(b.priced.every(p=>p.medicine.generic==='Desloratadine'&&p.medicine.strength==='5 mg'));
});
test('no guessed values, no cross-form / cross-strength matches, no prices on imports',()=>{
 const syrup=db.find(m=>m.brand==='Momento'&&m.form!=='Tablet');assert.ok(syrup);
 const s=P.compare(db,prices,syrup.ref);assert.equal(s.reference,null);assert.equal(s.priced.length,0);
 const xr=db.find(m=>/napa extend/i.test(m.brand));assert.ok(xr);assert.equal(P.compare(db,prices,xr.ref).priced.length,0);
 const unknown=db.find(m=>m.generic==='Paracetamol'&&m.strength==='500 mg'&&m.form==='Tablet'&&!prices.has(m.dar)&&!m.brand.toLowerCase().includes('napa'));
 const u=P.compare(db,prices,unknown.ref);assert.equal(u.reference,null);assert.ok(u.priced.every(p=>p.difference===null&&p.percent===null));
 const imported=C.validate({schemaVersion:2,country:'BD',medicines:[read('medicines.json').medicines.find(m=>m.dar==='186-0030-006')]},true);
 assert.equal(P.compare(imported,prices,'186-0030-006').reference,null);
});
test('malformed price, mismatched label, zero pack size and unsafe URLs rejected',()=>{
 const first=raw.prices[0];
 for(const bad of [{...first,packPricePoisha:0},{...first,packUnits:0},{...first,generic:'Wrong'},{...first,sourceUrl:'javascript:alert(1)'}])assert.throws(()=>P.validate({...raw,prices:[bad]},db));
 assert.throws(()=>P.validate({...raw,prices:[first,first]},db));
});

test('all matching brands are returned regardless of whether a price has been collected',()=>{
 const original=db.find(m=>m.dar==='186-0030-006');
 const exact=s=>String(s).normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 const base=m=>C.norm(m.brand).replace(/ 500$/,'');
 const expected=db.filter(m=>m.ref!==original.ref&&['generic','strength','form'].every(k=>exact(m[k])===exact(original[k]))&&exact(m.brand)!==exact(original.brand)&&base(m)!==base(original));
 assert.ok(expected.length>8);
 const review=P.compare(db,prices,original.ref);
 const got=[...review.priced.map(p=>p.medicine.dar),...review.unpriced.map(m=>m.dar)];
 assert.equal(review.total,expected.length);
 assert.deepEqual(got.sort(),expected.map(m=>m.dar).sort());
 assert.ok(review.unpriced.length>8,'no eight-record cap');
 const empty=P.compare(db,new Map(),original.ref);
 assert.equal(empty.reference,null);
 assert.equal(empty.priced.length,0);
 assert.equal(empty.unpriced.length,expected.length);
});
