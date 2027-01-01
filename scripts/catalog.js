/* Source-derived identity search, NOT a treatment or medicine equivalence engine. */
(function(root){
  'use strict';
  const norm=x=>String(x??'').normalize('NFKC').replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d)).toLowerCase().replace(/(\d)\s*(?:mg|মিগ্রা|মি\s*\.?\s*গ্রা\.?|মিলিগ্রাম)(?=$|\s|[^\p{L}\p{M}\p{N}])/gu,'$1 mg').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
  const clean=(s,max=500)=>typeof s==='string'&&s.trim()&&s.length<=max&&!/^(?:n\/a|na|null|none|-|0|unknown|not applicable)$/i.test(s.trim())&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s)?s.trim():null;
  // Handwritten, limited aliases for search only, not translations of official identities.
  const aliases={napa:'নাপা',ace:'এইস',renova:'রেনোভা',alatrol:'এ্যালাট্রোল',atrizin:'এট্রিজিন',cetrin:'সেট্রিন',loratin:'লোরাটিন',oradin:'ওরাডিন',lorin:'লোরিন',fexo:'ফেক্সো',fenadin:'ফেনাডিন',fexodin:'ফেক্সোডিন',axodin:'অ্যাক্সোডিন'};
  const genAliases={'paracetamol':'প্যারাসিটামল','cetirizine dihydrochloride':'সেটিরিজিন ডাইহাইড্রোক্লোরাইড সেটিরিজিন সিটিরিজিন','loratadine':'লোরাটাডিন','fexofenadine hydrochloride':'ফেক্সোফেনাডিন হাইড্রোক্লোরাইড ফেক্সোফেনাডিন'};
  const index=new WeakMap();
  const base=m=>{const n=norm(m.brand),strength=norm(m.strength);const number=strength.match(/^(\d+) mg$/)?.[1];return number&&n.endsWith(' '+number)?n.slice(0,-number.length-1):n;};
  function compile(rows){
    const branded=new Map();
    const items=rows.map(m=>{
      const b=base(m),bn=aliases[b]||'',g=genAliases[norm(m.generic)]||'';
      const hay=norm([m.brand,b,m.generic,m.strength,m.form,m.manufacturer,m.dar,bn,g].join(' '));
      const words=new Set(hay.split(' '));
      for(const key of [norm(m.brand),b,bn].filter(x=>x&&x.length>=3)){
        if(!branded.has(key))branded.set(key,key===bn?{term:bn,label:bn}:{term:key,label:key});
      }
      return {m,brand:norm(m.brand),base:b,bn,hay,words};
    });
    index.set(rows,{items,branded});
    return rows;
  }
  function validate(data,imported=false){
    if(!data||data.schemaVersion!==2||data.country!=='BD'||!Array.isArray(data.medicines)||!data.medicines.length||data.medicines.length>60000)throw Error('invalid_catalogue');
    const ids=new Set(),refs=new Set();
    const rows=data.medicines.map(r=>{
      if(!r||r.recipient!=='Human'||typeof r.dar!=='string'||!/^\d+-\d+-\d+$/.test(r.dar)||ids.has(r.dar)||!clean(r.sourceRow,80)||refs.has(r.sourceRow)||!['brand','generic','strength','form','manufacturer'].every(k=>clean(r[k])))throw Error('invalid_record');
      ids.add(r.dar);refs.add(r.sourceRow);
      // Ignore price, claimed verification, release, route or other fields in an import.
      // Historical registry text does not establish current approval, formulation or per-unit MRP.
      return Object.freeze({ref:r.dar,dar:r.dar,sourceRow:r.sourceRow,brand:r.brand,name:r.brand,generic:r.generic,strength:r.strength,form:r.form,manufacturer:r.manufacturer,recipient:'Human',imported});
    });
    return compile(rows);
  }
  function search(records,q,offset=0,limit=25){
    const term=norm(q);if(!term||term.length<2)return {items:[],total:0,nextOffset:null};
    const terms=term.split(' ');const idx=index.get(records)||index.get(compile(records));
    const exactDar=/^\d+-\d+-\d+$/.test(String(q).trim());
    const explicitStrength=term.match(/(?:^| )(\d+ mg)(?: |$)/)?.[1];
    const rank=x=>String(q).trim()===x.m.dar?10:x.brand===term||x.base===term||x.bn===term?5:term.startsWith(x.brand+' ')||term.startsWith(x.base+' ')||(x.bn&&term.startsWith(x.bn+' '))?4:x.base.startsWith(term)?3:0;
    const matched=idx.items.filter(x=>exactDar?x.m.dar===String(q).trim():(!explicitStrength||norm(x.m.strength)===explicitStrength)&&terms.every(t=>/^\d+$/.test(t)?x.words.has(t):x.hay.includes(t))).sort((a,b)=>rank(b)-rank(a)||a.m.brand.localeCompare(b.m.brand)||a.m.dar.localeCompare(b.m.dar));
    return {items:matched.slice(offset,offset+limit).map(x=>x.m),total:matched.length,nextOffset:offset+limit<matched.length?offset+limit:null};
  }
  function detect(records,text){
    if(!records.length)return [];
    const idx=index.get(records)||index.get(compile(records)),tokens=norm(String(text).slice(0,30000)).split(' ');
    const found=new Map();
    for(let i=0;i<tokens.length&&found.size<20;i++){
      for(let n=1;n<=4&&i+n<=tokens.length;n++){
        const hit=idx.branded.get(tokens.slice(i,i+n).join(' '));
        if(hit)found.set(hit.term,hit);
      }
    }
    return [...found.values()];
  }
  // Narrow discussion list only. Never claim that a registry label proves equivalence.
  const allowlist=new Map([['paracetamol','500 mg'],['cetirizine dihydrochloride','10 mg'],['loratadine','10 mg'],['fexofenadine hydrochloride','120 mg']]);
  const special=/\b(?:xr|sr|er|cr|mr|dr|dt|ft|retard|extended|sustained|controlled|modified|delayed|mups|odt|dispersible|chewable|sublingual|buccal|effervescent|plus|extra|rapid|fast)\b/i;
  const eligible=m=>norm(m.form)==='tablet'&&allowlist.get(norm(m.generic))===norm(m.strength)&&!special.test(m.brand);
  function review(records,ref){
    const original=records.find(m=>m.ref===ref);
    if(!original)throw Error('not_found');
    // Exact source label fields; distinct brands only. Unknown release/route is flagged in UI.
    const matches=eligible(original)?records.filter(m=>m.ref!==ref&&eligible(m)&&norm(m.generic)===norm(original.generic)&&norm(m.strength)===norm(original.strength)&&norm(m.form)===norm(original.form)&&base(m)!==base(original)).sort((a,b)=>a.brand.localeCompare(b.brand)||a.dar.localeCompare(b.dar)):[];
    return {original,candidates:matches.slice(0,30),total:matches.length,restricted:!eligible(original)};
  }
  // Pure arithmetic on two pharmacist-confirmed quotes. No database prices are used.
  function quote({aPrice,aUnits,bPrice,bUnits,quantity}){
    const cents=s=>{if(!/^\d+(?:\.\d{1,2})?$/.test(String(s)))throw Error('invalid_price');const n=Math.round(Number(s)*100);if(!Number.isSafeInteger(n)||n<=0||n>100000000)throw Error('invalid_price');return n;};
    const units=s=>{const n=Number(s);if(!Number.isInteger(n)||n<1||n>10000)throw Error('invalid_units');return n;};
    const A=cents(aPrice),B=cents(bPrice),n=units(aUnits),m=units(bUnits),q=units(quantity);
    const a=A/n/100,b=B/m/100,totalA=A/n*q/100,totalB=B/m*q/100;
    return {unitA:a,unitB:b,totalA,totalB,difference:totalA-totalB,percent:(a-b)/a*100,quantity:q};
  }
  root.MedCoCatalog=Object.freeze({validate,search,detect,review,quote,norm});
})(globalThis);
