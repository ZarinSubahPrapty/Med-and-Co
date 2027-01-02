/* Source-linked EDUCATIONAL intake. No diagnosis, medication selection, or remote AI.
 * The browser loads a small, bundled JSON; private input is never sent to Gemini.
 * Keyword matching is deliberately conservative and cannot detect all emergencies.
 * Every supported route also uses explicit, answerable safety questions.
 */
(function(root){
  'use strict';
  const bi=(en,bn)=>({en,bn});
  const ids=['viral-fever','acidity-gerd','tension-headache','dry-cough','acute-diarrhea','lower-back','allergic-sneezing','insomnia-stress','ankle-sprain','suspected-uti','general'];
  const allowedHosts=new Set(['www.nhs.uk','www.who.int','www.cdc.gov','www.nice.org.uk','dghs.gov.bd','www.police.gov.bd']);
  const fallbackSource={organization:'Bangladesh Police',title:'Emergency hotline',url:'https://www.police.gov.bd/en/hot_line_number',checked:'2027-01-02'};
  const generalEmergency=bi(
    'Are you experiencing chest pain or pressure, serious breathing difficulty, fainting, sudden confusion, new seizure, one-sided weakness or speech trouble, heavy bleeding, tongue/throat swelling, overdose, or immediate risk of self-harm?',
    'বুকে ব্যথা বা চাপ, গুরুতর শ্বাসকষ্ট, অজ্ঞান হওয়া, হঠাৎ বিভ্রান্তি, নতুন খিঁচুনি, এক পাশ দুর্বল বা কথা জড়ানো, প্রচুর রক্তপাত, জিহ্বা/গলা ফোলা, অতিরিক্ত ওষুধ সেবন বা নিজের ক্ষতির তাৎক্ষণিক ঝুঁকি আছে?'
  );
  const FALLBACK={version:'unavailable',checked:'',status:'unavailable',sources:{bd999:fallbackSource},generalSafety:{sources:['bd999'],emergency:generalEmergency},topics:{
    general:{label:bi('Other or unclear symptoms','অন্য বা অস্পষ্ট উপসর্গ'),sources:[],emergency:null,urgent:null,review:null,detail:bi('Describe the main symptom and what concerns you most.','প্রধান উপসর্গ ও উদ্বেগের বিষয় জানান।'),overview:bi('The reference library is unavailable.','সূত্রভিত্তিক তথ্যভান্ডার পাওয়া যাচ্ছে না।'),care:bi('No condition-specific education is available.','নির্দিষ্ট শিক্ষামূলক তথ্য নেই।'),prep:bi('Bring your symptom timeline and current medicines.','উপসর্গের সময়কাল ও চলমান ওষুধ জানান।'),doctor:bi('General medicine / primary care','মেডিসিন / প্রাথমিক চিকিৎসক')}
  }};
  function paired(x){return x&&typeof x.en==='string'&&x.en.trim()&&typeof x.bn==='string'&&x.bn.trim()&&x.en.length<=2000&&x.bn.length<=4000;}
  function validURL(s){try{const u=new URL(s);return u.protocol==='https:'&&allowedHosts.has(u.hostname)&&!u.username&&!u.password&&(!u.port||u.port==='443');}catch{return false;}}
  function validate(d){
    if(!d||d.status!=='source-linked-draft-not-clinically-validated'||typeof d.version!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.checked)||!d.sources||!d.topics)return false;
    if(Object.keys(d.topics).length!==ids.length||!ids.every(x=>Object.hasOwn(d.topics,x)))return false;
    if(Object.keys(d.sources).length<10||!Object.values(d.sources).every(s=>s&&typeof s.organization==='string'&&typeof s.title==='string'&&s.checked===d.checked&&validURL(s.url)))return false;
    const refs=x=>Array.isArray(x)&&x.length<=12&&x.every(id=>typeof id==='string'&&Object.hasOwn(d.sources,id));
    return paired(d.generalSafety?.emergency)&&refs(d.generalSafety?.sources)&&d.generalSafety.sources.includes('bd999')&&Object.values(d.topics).every(t=>t&&refs(t.sources)&&['label','detail','overview','care','prep','doctor'].every(k=>paired(t[k]))&&['emergency','urgent','review'].every(k=>t[k]===null||paired(t[k])));
  }
  let data=FALLBACK,ready=false, loading=null;
  function load(){
    if(!loading)loading=(async()=>{try{
      const r=await root.fetch('./data/health-knowledge.json',{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error('health_content_unavailable');
      const d=await r.json();if(!validate(d))throw Error('health_content_invalid');data=d;ready=true;
    }catch{data=FALLBACK;ready=false;}return ready;})();
    return loading;
  }
  // Local topic labels only. Multiple matches are carried forward; never infer a diagnosis.
  const routeRules=[
    ['viral-fever',/\b(?:fever|feverish|high temperature|dengue|febrile|jor|jwar)\b|জ্বর|ডেঙ্গু/iu],
    ['acidity-gerd',/\b(?:heartburn|acid(?:ity| reflux)?|reflux|indigestion|gerd|gord|sour burp)\b|বুক[ -]?জ্বালা|অম্বল|অ্যাসিড|অ্যাসিডিটি|অম্লতা/iu],
    ['tension-headache',/\b(?:headache|head aches?|head pain|migraine|matha (?:betha|byatha|batha))\b|মাথা[ -]?ব্যথা|মাথায় ব্যথা|মাথায় ব্যথা|মাইগ্রেন/iu],
    ['dry-cough',/\b(?:cough(?:ing)?|sore throat|phlegm|kashi)\b|কাশি|কফ|গলা[ -]?ব্যথা/iu],
    ['acute-diarrhea',/\b(?:diarrh(?:ea|oea)|loose (?:stools?|motions?)|vomit(?:ing|ed)?|throwing up|bomi|patla paykhana)\b|ডায়রিয়া|ডায়রিয়া|পাতলা পায়খানা|পাতলা পায়খানা|বমি/iu],
    ['lower-back',/\b(?:back(?:ache| pain)|lower back|pain in (?:my |the )?back|komor (?:betha|byatha))\b|কোমর[ে ]*ব্যথা|পিঠ[ে ]*ব্যথা|কোমরে ব্যথা|পিঠে ব্যথা/iu],
    ['allergic-sneezing',/\b(?:sneez(?:e|ing|es)|runny nose|itchy nose|allerg(?:y|ies|ic)|hay fever)\b|হাঁচি|নাক দিয়ে পানি|নাক দিয়ে পানি|অ্যালার্জি/iu],
    ['insomnia-stress',/\b(?:insomnia|sleep(?:ing)? (?:problem|difficulty)|can't sleep|cannot sleep|trouble sleeping|poor sleep|no sleep|ghum (?:hoy|hoi|ashe) na)\b|ঘুমের সমস্যা|ঘুম (?:হয়|হয়) না|ঘুম আসে না|অনিদ্রা/iu],
    ['ankle-sprain',/\b(?:ankle|sprain(?:ed)?|twisted (?:ankle|wrist|knee)|joint injury|limb injury|injured (?:ankle|wrist|knee))\b|গোড়ালি|গোড়ালি|মচক|জয়েন্টে আঘাত|হাতে আঘাত|পায়ে আঘাত/iu],
    ['suspected-uti',/\b(?:uti|urinary|urination|urinating|pee(?:ing)?|painful urine|burning urine|bladder symptoms?|prosrab|peshab)\b|প্রস্রাব|মূত্র/iu]
  ];
  function route(text){
    const s=String(text||'').normalize('NFC');return routeRules.filter(([id,r])=>r.test(id==='viral-fever'?s.replace(/hay fever/gi,''):s)).map(([id])=>id);
  }
  // In free text, suppress only a directly and explicitly negated single phrase.
  // Ambiguous compound negatives are intentionally conservative. Explicit buttons
  // provide a more reliable answer than attempting broad natural language negation.
  function matches(text,pattern){
    const s=String(text||'').normalize('NFC').toLowerCase();
    const regex=new RegExp(pattern.source,'giu');
    for(const m of s.matchAll(regex)){
      const before=s.slice(Math.max(0,m.index-45),m.index);
      const after=s.slice(m.index+m[0].length,m.index+m[0].length+24);
      if(/(?:\bno|\bwithout|\bnot experiencing|\bdo not have|\bdon't have)\s+(?:any\s+)?$/u.test(before)||/^\s*(?:নেই|হচ্ছে না|হয়নি|হয়নি|হয় না|হয় না)(?:\s|[.,।]|$)/u.test(after))continue;
      return true;
    }
    return false;
  }
  const emergency=/\b(?:chest (?:pain|pressure|heaviness|tightness)|pain in (?:my |the )?chest|(?:can't|cannot|can’t|unable to|not able to) breathe|not breathing|difficulty (?:in )?breathing|trouble breathing|breathing (?:trouble|difficulty)|short(?:ness)? of breath|gasping|choking|blue lips|unconscious|faint(?:ing|ed)|hard to wake|seizure|convulsion|face droop|one[- ]sided weakness|weakness (?:on|down) one side|slurred speech|sudden confusion|severe bleeding|heavy bleeding|swollen (?:tongue|throat)|(?:tongue|throat) (?:is )?swelling|overdose|kill myself|want to die|suicid(?:al|e)|blood in vomit|vomit(?:ing|ed)? blood|coffee.ground vomit|sudden (?:worst|severe|extreme) headache|sudden severe (?:abdominal|belly|stomach|tummy) pain|stiff neck with fever|loss of vision)\b|বুকে ব্যথা|বুকের ব্যথা|বুকে চাপ|বুকে ভার|শ্বাসকষ্ট|শ্বাস নিতে কষ্ট|শ্বাস নিতে পারছি না|দম বন্ধ|ঠোঁট নীল|অজ্ঞান|জাগানো যাচ্ছে না|খিঁচুনি|মুখ বেঁকে|এক পাশ দুর্বল|কথা জড়িয়ে|কথা জড়িয়ে|হঠাৎ বিভ্রান্ত|প্রচুর রক্তপাত|তীব্র রক্তপাত|জিহ্বা ফুল|গলা ফুল|অতিরিক্ত ওষুধ|আত্মহত্যা|মরে যেতে চাই|বাঁচতে চাই না|বমিতে রক্ত|রক্ত বমি|হঠাৎ তীব্র মাথাব্যথা|হঠাৎ তীব্র পেটব্যথা|দৃষ্টি হারিয়েছি|দৃষ্টি হারিয়েছি/u;
  const emergencyByTopic={
    'viral-fever':/\b(?:severe (?:belly|abdominal|stomach|tummy) pain|persistent vomiting|repeated vomiting|vomiting repeatedly|bleeding (?:gums|nose)|nosebleed|blood in (?:the )?stool|rapid breathing|cold pale skin|extreme weakness|very thirsty|stiff neck|non.fading rash)\b|তীব্র পেটব্যথা|বারবার বমি|মাড়ি দিয়ে রক্ত|মাড়ি দিয়ে রক্ত|নাক দিয়ে রক্ত|নাক দিয়ে রক্ত|পায়খানায় রক্ত|পায়খানায় রক্ত|দ্রুত শ্বাস|অতিরিক্ত দুর্বলতা|ঘাড় শক্ত|ঘাড় শক্ত/u,
    'tension-headache':/\b(?:head injury|stiff neck|non.fading rash|loss of vision|sudden severe pain|new (?:weakness|numbness))\b|মাথায় আঘাত|মাথায় আঘাত|ঘাড় শক্ত|ঘাড় শক্ত|দৃষ্টি হারানো/u,
    'acute-diarrhea':/\b(?:green vomit|vomiting green|cold pale skin|difficult to wake|confus(?:ed|ion))\b|সবুজ বমি|ঠান্ডা ফ্যাকাশে ত্বক|জাগানো কঠিন/u,
    'lower-back':/\b(?:both legs (?:are )?(?:numb|weak)|numbness in both legs|weakness in both legs|groin numbness|saddle numbness|lost bladder control|loss of (?:bladder|bowel) control|cannot (?:pee|urinate)|can't (?:pee|urinate)|serious accident)\b|দুই পায়ে অসাড়|দুই পায়ে অসাড়|দুই পায়ে দুর্বল|দুই পায়ে দুর্বল|প্রস্রাব আটকে|প্রস্রাব করতে পারছি না|প্রস্রাবের নিয়ন্ত্রণ হার|পায়খানার নিয়ন্ত্রণ হার|বড় দুর্ঘটনা/u,
    'allergic-sneezing':/\b(?:throat tightness|difficulty swallowing|sudden swelling|faintness after)\b|গলা আটকে|গিলতে কষ্ট|হঠাৎ ফোলা/u,
    'ankle-sprain':/\b(?:heard a crack|at an odd angle|deformed limb|numb (?:ankle|foot|limb)|cold (?:foot|limb)|blue (?:foot|limb))\b|অস্বাভাবিকভাবে বাঁকা|মট করে শব্দ|অঙ্গ অসাড়|পা অসাড়|পা নীল/u,
    'suspected-uti':/\b(?:very drowsy|confus(?:ed|ion)|difficulty speaking)\b|বিভ্রান্ত|কথা বলতে সমস্যা/u
  };
  const urgentByTopic={
    'dry-cough':/\b(?:coughing (?:up )?blood|blood in (?:my |the )?mucus|can't stop coughing|cannot stop coughing)\b|কাশির সাথে রক্ত|কাশির সঙ্গে রক্ত|কাশিতে রক্ত/u,
    'acute-diarrhea':/\b(?:can't keep (?:water|fluids|liquids) down|cannot keep (?:water|fluids|liquids) down|blood(?:y)? (?:in )?(?:stools?|diarrh(?:ea|oea))|very little urine|passing much less urine|persistent dizziness)\b|তরল রাখতে পারছি না|পানি রাখতে পারছি না|পায়খানায় রক্ত|পায়খানায় রক্ত|প্রস্রাব অনেক কম/u,
    'suspected-uti':/\b(?:blood in (?:my |the )?urine|flank pain|shaking chills|fever|pregnan(?:t|cy)|diabetes|catheter)\b|প্রস্রাবে রক্ত|পিঠের পাশে ব্যথা|জ্বর|গর্ভবতী|গর্ভাবস্থা|ডায়াবেটিস|ডায়াবেটিস|ক্যাথেটার/u,
    'ankle-sprain':/\b(?:can't (?:walk|bear weight)|cannot (?:walk|bear weight)|unable to (?:walk|bear weight)|severe swelling)\b|হাঁটতে পারছি না|ভর দিতে পারছি না|অতিরিক্ত ফোলা/u,
    'viral-fever':/\b(?:fever (?:is )?(?:worsening|getting worse)|dengue symptoms)\b|জ্বর বাড়ছে|জ্বর বাড়ছে|ডেঙ্গুর সন্দেহ/u
  };
  function flags(text,topics=[]){
    const all=[...new Set([...topics,...route(text)])];
    if(matches(text,emergency)||all.some(id=>emergencyByTopic[id]&&matches(text,emergencyByTopic[id])))return 'emergency';
    if(all.some(id=>urgentByTopic[id]&&matches(text,urgentByTopic[id])))return 'urgent';
    return null;
  }
  const choice=bi(['Yes — at least one','No — none of these','Not sure'],['হ্যাঁ — অন্তত একটি','না — কোনোটিই নেই','নিশ্চিত নই']);
  const trendChoices=bi(['Getting worse / severe','Stable or improving','Not sure'],['বাড়ছে / তীব্র','একই আছে বা কমছে','নিশ্চিত নই']);
  function answerChoice(value,kind='binary'){
    const t=String(value||'').normalize('NFC').toLowerCase().trim().replace(/[.!?।]+$/u,'').trim();
    if(kind==='trend'){
      if(/^(?:getting worse(?: \/ severe)?|worse|worsening|severe|বাড়ছে(?: \/ তীব্র)?|বাড়ছে(?: \/ তীব্র)?|তীব্র)$/u.test(t))return 'yes';
      if(/^(?:stable or improving|stable|improving|same|better|একই আছে বা কমছে|একই আছে|কমছে)$/u.test(t))return 'no';
    }else{
      if(/^(?:yes(?:\s*[—-]\s*at least one)?|y|হ্যাঁ(?:\s*[—-]\s*অন্তত একটি)?|হ্যা|জি)$/u.test(t))return 'yes';
      if(/^(?:no(?:\s*[—-]\s*none of these)?|n|none|none of these|না(?:\s*[—-]\s*কোনোটিই নেই)?|কোনোটিই নেই|কোনোটাই নেই)$/u.test(t))return 'no';
    }
    if(/^(?:not sure|unsure|i don.t know|i do not know|নিশ্চিত নই|জানি না|বলতে পারছি না)$/u.test(t))return 'unsure';
    return null;
  }
  function topic(id){return data.topics[id]||data.topics.general;}
  const textQuestion=bi('When did the symptoms start, and how have they changed since then?','উপসর্গ কখন শুরু হয়েছিল এবং তখন থেকে কীভাবে বদলেছে?');
  const riskQuestion=bi('Is the person under 18, age 65 or older, pregnant/recently postpartum, immunocompromised, or living with a serious ongoing medical condition?','ব্যক্তি কি ১৮ বছরের কম, ৬৫ বছর বা বেশি, গর্ভবতী/সম্প্রতি সন্তান প্রসব করেছেন, রোগ প্রতিরোধ ক্ষমতা কম, বা গুরুতর দীর্ঘমেয়াদি রোগ আছে?');
  const trendQuestion=bi('Are symptoms getting worse, severe, stable, or improving?','উপসর্গ বাড়ছে, তীব্র, একই আছে, না কমছে?');
  function fresh(symptom=''){
    const matches=route(symptom);
    return {version:7,topics:matches.length?matches:['general'],answers:symptom?{symptom}:{},review:false,level:null,reason:null};
  }
  const safetyKeys=['global','emergency','urgent','risk','trend','review'];
  function steps(f){
    if(!f.answers.symptom)return [{key:'symptom',kind:'text',q:bi('Describe the main symptom, where it is felt, and what concerns you. Attached images cannot be medically interpreted here.','প্রধান উপসর্গ, কোথায় অনুভব করছেন ও উদ্বেগের বিষয় লিখুন। এখানে সংযুক্ত ছবি চিকিৎসাগতভাবে ব্যাখ্যা করা যায় না।')}];
    const seq=[{key:'global',kind:'global',q:data.generalSafety.emergency}];
    const topics=f.topics.filter(id=>id!=='general');
    for(const kind of ['emergency','urgent'])for(const id of topics){const q=topic(id)[kind];if(q)seq.push({key:id+':'+kind,kind,q,id});}
    seq.push({key:'risk',kind:'risk',q:riskQuestion},{key:'trend',kind:'trend',q:trendQuestion});
    for(const id of topics){const q=topic(id).review;if(q)seq.push({key:id+':review',kind:'review',q,id});}
    seq.push({key:'duration',kind:'text',q:textQuestion});
    // For lengthy multi-symptom histories, keep the remaining intake manageable.
    for(const id of (topics.length?topics.slice(0,2):['general']))seq.push({key:id+':detail',kind:'text',q:topic(id).detail,id});
    return seq;
  }
  function next(f){return steps(f).find(q=>!Object.hasOwn(f.answers,q.key))||null;}
  function choices(q,lang){return !q||q.kind==='text'?[]:q.kind==='trend'?trendChoices[lang]:choice[lang];}
  function setLevel(f,level,reason){f.level=level;f.reason=reason;return {accepted:true,finished:true,level};}
  function start(symptom){
    const f=fresh(symptom),danger=flags(symptom,f.topics);
    if(danger)setLevel(f,danger,'text-flag');
    return f;
  }
  function addTopics(f,value){
    const more=route(value);if(!more.length)return;
    const all=[...new Set([...f.topics.filter(x=>x!=='general'),...more])];f.topics=all.length?all:['general'];
  }
  function advance(f,value){
    const q=next(f),text=String(value||'').trim();if(!q||!text)return {accepted:false,finished:false};
    const danger=flags(text,f.topics);
    if(danger){if(q.kind==='text')addTopics(f,text);f.answers[q.key]=text;return setLevel(f,danger,'text-flag');}
    if(q.kind==='text'){
      const unsure=answerChoice(text)==='unsure'||/^(?:skip|i prefer not to say|বলতে চাই না)$/iu.test(text);
      f.answers[q.key]=text.slice(0,1400);if(unsure)f.review=true;
      if(q.key==='symptom'||!unsure)addTopics(f,text);
    }else{
      const v=answerChoice(text,q.kind);if(!v)return {accepted:false,finished:false};
      f.answers[q.key]=v;
      if(v!=='no'){
        if(q.kind==='global'||q.kind==='emergency')return setLevel(f,'emergency',v==='unsure'?'uncertain-emergency':'emergency-answer');
        if(q.kind==='urgent'||q.kind==='trend'||q.kind==='risk')return setLevel(f,'urgent',v==='unsure'?'uncertain-safety':q.kind);
        if(q.kind==='review')f.review=true;
      }
    }
    if(!next(f)){
      if(!ready)return setLevel(f,'incomplete','reference-unavailable');
      const needsReview=f.review||f.topics.includes('general')||f.topics.length>1||f.topics.includes('viral-fever')||f.topics.includes('suspected-uti')||!ready;
      return setLevel(f,needsReview?'review':'education',needsReview?'review-required':'screen-complete');
    }
    return {accepted:true,finished:false};
  }
  function preliminary(f){if(!f.level)setLevel(f,'incomplete','unanswered');return f;}
  function sourcesFor(f){
    const refs=[...data.generalSafety.sources,...f.topics.flatMap(id=>topic(id).sources)];
    return [...new Set(refs)].filter(id=>Object.hasOwn(data.sources,id));
  }
  function brief(f,lang){
    const level=f.level||'incomplete',bn=lang==='bn',L=(en,b)=>bn?b:en;
    const found=f.topics.map(id=>topic(id)),primary=found[0]||topic('general'),names=found.map(t=>t.label[lang]).join(' · ');
    const refs=sourcesFor(f);
    const base={version:7,knowledgeVersion:data.version,checked:data.checked,sources:refs,topicNames:names,level,summary:[f.answers.symptom,f.answers.duration].filter(x=>typeof x==='string'&&x.trim()).map(x=>x.slice(0,500)).join(' · '),
      verdict:L('Source-linked education — not a diagnosis','সূত্রভিত্তিক শিক্ষা — রোগ নির্ণয় নয়'),verdictType:'doctor',
      meds:L('No medicine, dose, or substitution is chosen by this app. Ask a clinician or pharmacist; keep prescribed treatment unchanged unless your clinician advises otherwise.','এই অ্যাপ ওষুধ, ডোজ বা বিকল্প বেছে দেয় না। চিকিৎসক বা ফার্মাসিস্টের পরামর্শ নিন; চিকিৎসকের নির্দেশ ছাড়া প্রেসক্রিপশনের চিকিৎসা বদলাবেন না।'),
      education:found.map(t=>t.overview[lang]).join('\n\n'),
      lifestyle:found.map(t=>t.care[lang]).join('\n\n'),
      consensus:L('Start with a primary-care/general medicine clinician. They can refer you if needed. Relevant specialty: ','প্রথমে প্রাথমিক চিকিৎসক বা মেডিসিন বিশেষজ্ঞের কাছে যান। প্রয়োজনে তিনি রেফার করতে পারেন। প্রাসঙ্গিক বিশেষত্ব: ')+primary.doctor[lang]+'. '+found.map(t=>t.prep[lang]).join(' '),
      redFlags:L('If any emergency sign appears, call Bangladesh emergency services on 999 or seek emergency care immediately. If new, severe, worsening or persistent symptoms occur, seek medical assessment. These questions cannot rule out all serious illness.','কোনো জরুরি লক্ষণ দেখা দিলে বাংলাদেশে জরুরি সেবা ৯৯৯-এ কল করুন বা এখনই জরুরি চিকিৎসা নিন। নতুন, তীব্র, বাড়তে থাকা বা দীর্ঘস্থায়ী উপসর্গ হলে চিকিৎসকের মূল্যায়ন নিন। এই প্রশ্নগুলো সব গুরুতর অসুস্থতা বাদ দিতে পারে না।'),
      limitations:L('Source-linked educational prototype; independent clinical validation and Bangla translation review are still required. Not diagnosis, treatment, or clearance to stay home.','সূত্রভিত্তিক শিক্ষামূলক প্রোটোটাইপ; স্বাধীন ক্লিনিক্যাল যাচাই ও বাংলা অনুবাদ পর্যালোচনা এখনও প্রয়োজন। এটি রোগ নির্ণয়, চিকিৎসা বা বাড়িতে থাকার ছাড়পত্র নয়.')
    };
    if(level==='emergency')return {...base,verdict:L('Possible emergency — seek help now','সম্ভাব্য জরুরি অবস্থা — এখনই সাহায্য নিন'),verdictType:'emergency',education:L('Your answer or description suggests a possible emergency, or a serious sign could not be ruled out. Stop this questionnaire.','আপনার উত্তর বা বিবরণে সম্ভাব্য জরুরি লক্ষণ আছে বা গুরুতর লক্ষণ বাদ দেওয়া যায়নি। এই প্রশ্নোত্তর বন্ধ করুন।'),meds:L('Do not delay care to choose medicines in this app.','এই অ্যাপে ওষুধ বেছে নিতে গিয়ে চিকিৎসা দেরি করবেন না।'),lifestyle:L('Ask someone nearby for assistance if possible.','সম্ভব হলে কাছের কাউকে সাহায্যের জন্য বলুন।'),consensus:L('Seek emergency assessment now; bring your medicines if readily available without delaying care.','এখনই জরুরি মূল্যায়ন নিন; চিকিৎসা দেরি না করে সম্ভব হলে ওষুধ সঙ্গে নিন।'),redFlags:L('Call 999 in Bangladesh, or go to the nearest emergency department. Do not wait for the app.','বাংলাদেশে ৯৯৯-এ কল করুন বা নিকটস্থ জরুরি বিভাগে যান। অ্যাপের জন্য অপেক্ষা করবেন না।')};
    if(level==='urgent'||level==='incomplete')return {...base,verdict:level==='urgent'?L('Prompt medical assessment advised','দ্রুত চিকিৎসকের মূল্যায়ন নিন'):L('Incomplete safety screen — seek assessment','নিরাপত্তা যাচাই অসম্পূর্ণ — মূল্যায়ন নিন'),education:level==='urgent'?L('A reported sign, risk factor or uncertain safety answer requires professional assessment. This is not a diagnosis.','জানানো লক্ষণ, ঝুঁকি বা অনিশ্চিত নিরাপত্তা উত্তর পেশাগত মূল্যায়ন প্রয়োজন করে। এটি রোগ নির্ণয় নয়।'):L('Some safety questions remain unanswered or the reference data is unavailable. The app cannot assess urgency reliably.','কিছু নিরাপত্তা প্রশ্নের উত্তর নেই বা তথ্যভান্ডার পাওয়া যায়নি। অ্যাপ জরুরিতা নির্ভরযোগ্যভাবে মূল্যায়ন করতে পারে না।'),lifestyle:L('Do not delay assessment to try home treatments.','ঘরোয়া চিকিৎসা চেষ্টা করতে গিয়ে মূল্যায়ন দেরি করবেন না।'),consensus:L('Contact a clinician or nearby medical facility promptly (today if possible). If emergency signs are present or possible, seek emergency care now. ','দ্রুত চিকিৎসক বা নিকটস্থ চিকিৎসাকেন্দ্রে যোগাযোগ করুন (সম্ভব হলে আজই)। জরুরি লক্ষণ থাকলে বা সন্দেহ হলে এখনই জরুরি চিকিৎসা নিন। ')+primary.prep[lang]};
    const warnings=found.flatMap(t=>['emergency','urgent','review'].filter(k=>t[k]).map(k=>({
      label:L(k==='emergency'?'Emergency signs — if yes, seek help now':k==='urgent'?'Urgent signs — if yes, seek prompt assessment':'Other signs — discuss with a clinician',k==='emergency'?'জরুরি লক্ষণ — থাকলে এখনই সাহায্য নিন':k==='urgent'?'দ্রুত মূল্যায়নের লক্ষণ — থাকলে দ্রুত চিকিৎসা নিন':'অন্যান্য লক্ষণ — চিকিৎসকের সঙ্গে আলোচনা করুন'),
      text:t[k][lang]
    })));
    if(level==='review')return {...base,warnings,verdict:L('Clinical review recommended','চিকিৎসকের পর্যালোচনা সুপারিশ'),lifestyle:!ready||f.topics.includes('general')||f.topics.length>1?L('With unclear or multiple symptoms, do not rely on topic-specific home-care advice. Ask a clinician.','অস্পষ্ট বা একাধিক উপসর্গে বিষয়ভিত্তিক ঘরোয়া যত্নের ওপর নির্ভর করবেন না। চিকিৎসকের পরামর্শ নিন।'):found.map(t=>t.care[lang]).join('\n\n')};
    return {...base,warnings};
  }
  function reference(id){const s=data.sources[id]||(id==='bd999'?fallbackSource:null);return s&&validURL(s.url)?s:null;}
  root.MedCoHealth=Object.freeze({load,validate,route,flags,start,fresh,advance,next,choices,steps,answerChoice,preliminary,brief,reference,topics:()=>Object.entries(data.topics),ready:()=>ready,checked:()=>data.checked,version:()=>data.version});
})(typeof window!=='undefined'?window:globalThis);
