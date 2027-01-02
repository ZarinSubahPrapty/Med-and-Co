import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../scripts/catalog.js';import '../scripts/prices.js';
const C=globalThis.MedCoCatalog,P=globalThis.MedCoPrices;
const read=p=>JSON.parse(fs.readFileSync(new URL('../data/'+p,import.meta.url),'utf8'));
const db=C.validate(read('medicines.json')),raw=read('dgda-prices.json'),actual=P.validateDGDA(raw,db),by=new Map(db.map(m=>[m.dar,m]));
const fixture=(dar,prices)=>{let m=by.get(dar);return {dar,brand:m.brand,strength:m.strength,generic:m.generic,form:m.form,manufacturer:m.manufacturer,sourceManufacturer:m.manufacturer,sourceUrl:'http://180.211.137.202:9310/Allopathic/?Medicine_Price_Detail/Test/Test/Test/123',checkedDate:'2027-01-02',packPrices:prices};};
const data=prices=>({...raw,prices});
test('every bundled DGDA observation matches a human registry identity and positive pack price',()=>{
 assert.equal(actual.size,raw.prices.length);
 for(const p of actual.values()){assert.ok(p.variants.every(v=>v.unitPrice>0));if(p.variants.some(v=>v.unitPrice!==p.variants[0].unitPrice))assert.equal(p.unitPrice,null);}
});
test('label matching and same-source tablet unit calculation, not mixed-price sources',()=>{
 const a='186-0030-006',b='083-0022-006';
 const prices=P.validateDGDA(data([fixture(a,[{pack:'10 x 10 in Blister Pack',unitPricePoisha:120}]),fixture(b,[{pack:'10 in Strip Pack',unitPricePoisha:80}])]),db);
 const r=P.compare(db,prices,a);assert.equal(r.reference.unitPrice,1.2);assert.ok(Math.abs(r.priced.find(p=>p.medicine.dar===b).difference-.4)<1e-8);
 const both=P.validate(read('price-reference.json'),db);both.set(a,prices.get(a));assert.equal(P.compare(db,both,a).priced.find(p=>p.medicine.dar===b).difference,null);
});
test('reject malformed, mismatched, conflicting and non-official source observations',()=>{
 const p=fixture('186-0030-006',[{pack:'10 in Blister Pack',unitPricePoisha:120}]);
 for(const bad of [{...p,generic:'Wrong'}, {...p,sourceManufacturer:'Different'}, {...p,sourceUrl:'javascript:alert(1)'},{...p,packPrices:[{pack:'10 in blister pack',unitPricePoisha:0}]},{...p,packPrices:[...p.packPrices,...p.packPrices]}])assert.throws(()=>P.validateDGDA(data([bad]),db));
});
