/* Reference price observations: not live quotes, current approval or equivalence. */
(function(root){
 'use strict';
 const norm=s=>root.MedCoCatalog.norm(s);
 const groups=new Map([['paracetamol','500 mg'],['desloratadine','5 mg'],['cetirizine dihydrochloride','10 mg'],['loratadine','10 mg'],['fexofenadine hydrochloride','120 mg']]);
 const special=/\b(?:xr|sr|er|cr|mr|dr|dt|ft|retard|extended|sustained|controlled|modified|delayed|mups|odt|dispersible|chewable|sublingual|buccal|effervescent|plus|extra|rapid|fast|meltab|solutab)\b/i;
 const eligible=m=>m&&!m.imported&&m.recipient==='Human'&&norm(m.form)==='tablet'&&groups.get(norm(m.generic))===norm(m.strength)&&!special.test(m.brand);
 const keys=['brand','generic','strength','form','manufacturer'];
 const base=m=>norm(m.brand).replace(new RegExp(' '+norm(m.strength).replace(' mg','')+'$'),'');
 function validate(data,records){
  if(data?.schemaVersion!==1||data.country!=='BD'||data.currency!=='BDT'||data.priceBasis!=='listed-undiscounted-reference'||!Array.isArray(data.prices)||data.prices.length>5000)throw Error('invalid_price_catalogue');
  const ids=new Map(records.map(m=>[m.dar,m])),prices=new Map();
  for(const p of data.prices){
   const m=ids.get(p?.dar);
   if(!eligible(m)||prices.has(p.dar)||!keys.every(k=>p[k]===m[k])||
       !Number.isSafeInteger(p.packPricePoisha)||p.packPricePoisha<1||p.packPricePoisha>100000000||
       !Number.isSafeInteger(p.packUnits)||p.packUnits<1||p.packUnits>1000||
       !/^https:\/\/www\.arogga\.com\/product\/\d+\/[a-z0-9-]+$/.test(p.sourceUrl)||
       !/^\d{4}-\d{2}-\d{2}$/.test(p.checkedDate)||!Number.isFinite(Date.parse(p.checkedDate))||
       !['recent','cached'].includes(p.snapshot))throw Error('invalid_price_record');
   prices.set(p.dar,Object.freeze({medicine:m,packPrice:p.packPricePoisha/100,packUnits:p.packUnits,unitPrice:p.packPricePoisha/p.packUnits/100,sourceUrl:p.sourceUrl,checkedDate:p.checkedDate,snapshot:p.snapshot}));
  }
  return prices;
 }
 // DGDA publishes the price per source-labelled unit and the associated pack text.
 // The separate file may grow to the whole screened catalogue. Never infer a pack total.
 const exact=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 const companyRoot=s=>exact(s).replace(/\s+(?:public limited company|limited|ltd\.?|plc\.?)$/,'');
 const source=/^http:\/\/180\.211\.137\.202:9310\/Allopathic\/\?Medicine_Price_Detail\/[^/?#\s]+\/[^/?#\s]+\/[^/?#\s]+\/\d+$/;
 const positive=n=>Number.isSafeInteger(n)&&n>0&&n<=100000000;
 function validateDGDA(data,records){
  if(data?.schemaVersion!==1||data.country!=='BD'||data.currency!=='BDT'||data.priceBasis!=='source-labelled-unit-price'||data.sourceIndex!=='http://180.211.137.202:9310/Allopathic/?Medicine_Information'||!Array.isArray(data.prices)||data.prices.length>60000)throw Error('invalid_dgda_catalogue');
  const ids=new Map(records.map(m=>[m.dar,m])),prices=new Map();
  for(const p of data.prices){
   const m=ids.get(p?.dar);
   if(!m||m.imported||m.recipient!=='Human'||prices.has(p.dar)||!keys.every(k=>p[k]===m[k])||!source.test(p.sourceUrl)||typeof p.sourceManufacturer!=='string'||!p.sourceManufacturer.trim()||p.sourceManufacturer.length>500||companyRoot(p.sourceManufacturer)!==companyRoot(m.manufacturer)||!/^\d{4}-\d{2}-\d{2}$/.test(p.checkedDate)||!Number.isFinite(Date.parse(p.checkedDate))||!Array.isArray(p.packPrices)||!p.packPrices.length||p.packPrices.length>60)throw Error('invalid_dgda_record');
   const seen=new Set();const variants=p.packPrices.map(v=>{
    if(typeof v.pack!=='string'||!v.pack.trim()||v.pack.length>200||seen.has(exact(v.pack))||!positive(v.unitPricePoisha))throw Error('invalid_dgda_pack');
    seen.add(exact(v.pack));return Object.freeze({pack:v.pack,unitPrice:v.unitPricePoisha/100});
   });
   const unitPrice=variants.every(v=>v.unitPrice===variants[0].unitPrice)?variants[0].unitPrice:null;
   prices.set(p.dar,Object.freeze({type:'dgda',medicine:m,variants,unitPrice,sourceUrl:p.sourceUrl,checkedDate:p.checkedDate,sourceManufacturer:p.sourceManufacturer}));
  }
  return prices;
 }
 const sameLabel=(a,b)=>['generic','strength','form'].every(k=>exact(a[k])===exact(b[k]));
 const brandKey=m=>exact(m.brand);
 const plainTablet=(m,p)=>exact(m.form)==='tablet'&&!special.test(m.brand)&&p?.type==='dgda'&&p.variants.every(v=>/\b(?:blister|strip) pack\b/i.test(v.pack)&&/\d/.test(v.pack));
 function comparable(a,b){
  if(!a||!b||a.unitPrice===null||b.unitPrice===null)return null;
  if(a.type==='dgda'&&b.type==='dgda'){
   if(special.test(a.medicine.brand)||special.test(b.medicine.brand))return null;
   if(plainTablet(a.medicine,a)&&plainTablet(b.medicine,b))return {difference:a.unitPrice-b.unitPrice,percent:(a.unitPrice-b.unitPrice)/a.unitPrice*100,comparisonPack:null};
   // Identical explicitly labelled package only. No cross-form or cross-size arithmetic.
   const pack=a.variants.find(x=>b.variants.some(y=>exact(x.pack)===exact(y.pack)))?.pack;
   if(pack)return {difference:a.unitPrice-b.unitPrice,percent:(a.unitPrice-b.unitPrice)/a.unitPrice*100,comparisonPack:pack};
   return null;
  }
  if(a.type!=='dgda'&&b.type!=='dgda')return {difference:a.unitPrice-b.unitPrice,percent:(a.unitPrice-b.unitPrice)/a.unitPrice*100,comparisonPack:null};
  return null;
 }
 function compare(records,prices,ref){
  const original=records.find(m=>m.ref===ref);
  if(!original)throw Error('not_found');
  const reference=original.imported?null:prices.get(ref)||null;
  // Historical registry identities are only label matches, not approved substitutions.
  const restricted=original.imported||original.recipient!=='Human';
  const matches=restricted?[]:records.filter(m=>!m.imported&&m.recipient==='Human'&&m.ref!==ref&&sameLabel(m,original)&&brandKey(m)!==brandKey(original)&&(!eligible(original)||base(m)!==base(original)));
  const priced=matches.map(m=>prices.get(m.dar)).filter(Boolean).map(p=>({...p,...(comparable(reference,p)||{difference:null,percent:null,comparisonPack:null})})).sort((a,b)=>{
   if(a.difference!==null&&b.difference!==null)return b.difference-a.difference;
   if(a.difference!==null)return -1;if(b.difference!==null)return 1;
   if(a.type!=='dgda'&&b.type!=='dgda')return a.unitPrice-b.unitPrice;
   return a.medicine.brand.localeCompare(b.medicine.brand);
  });
  return {original,reference,priced,unpriced:matches.filter(m=>!prices.has(m.dar)).sort((a,b)=>a.brand.localeCompare(b.brand)||a.dar.localeCompare(b.dar)),total:matches.length,restricted};
 }
 root.MedCoPrices=Object.freeze({validate,validateDGDA,compare});
})(globalThis);
