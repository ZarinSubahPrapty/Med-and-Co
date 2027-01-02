/* Source-linked EDUCATIONAL intake. No diagnosis, prescription, or remote AI. Medicine examples are educational.
 * The browser loads a small, bundled JSON; private input is never sent to Gemini.
 * Keyword matching is deliberately conservative and cannot detect all emergencies.
 * Every supported route also uses explicit, answerable safety questions.
 */
(function(root){
  'use strict';
  const bi=(en,bn)=>({en,bn});
  const ids=['viral-fever','acidity-gerd','tension-headache','dry-cough','acute-diarrhea','lower-back','allergic-sneezing','insomnia-stress','ankle-sprain','suspected-uti','abdominal-pain','dizziness','fatigue','general'];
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
    return paired(d.generalSafety?.emergency)&&refs(d.generalSafety?.sources)&&d.generalSafety.sources.includes('bd999')&&Object.values(d.topics).every(t=>t&&refs(t.sources)&&['label','detail','overview','care','prep','doctor','followup','medOptions','food','activity'].every(k=>paired(t[k]))&&['emergency','urgent','review'].every(k=>t[k]===null||paired(t[k])));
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
    ['abdominal-pain',/\b(?:pet (?:betha|byatha|batha)|stomach aches?|stomachache|(?:stomach|tummy|belly|abdominal|abdomen) (?:pain|ache|cramps?)|pain in (?:my |the )?(?:stomach|belly|abdomen))\b|পেট[ -]?ব্যথা|পেটে ব্যথা|তলপেটে ব্যথা/iu],
    ['dizziness',/\b(?:matha ghur(?:e|che)|dizz(?:y|iness)|lightheaded(?:ness)?|vertigo|room spinning|feeling off.balance)\b|মাথা ঘোর|মাথা ঝিমঝিম|ভারসাম্য হারাচ্ছি/iu],
    ['fatigue',/\b(?:fatigue|exhausted|very tired|always tired|feeling tired|tiredness|low energy)\b|ক্লান্তি|ক্লান্ত লাগ|অবসাদ/iu],
    ['suspected-uti',/\b(?:uti|urinary|urination|urinating|pee(?:ing)?|painful urine|burning urine|bladder symptoms?|prosrab|peshab)\b|প্রস্রাব|মূত্র/iu]
  ];
  function route(text){
    const s=String(text||'').normalize('NFC');return routeRules.filter(([id,r])=>matches(id==='viral-fever'?s.replace(/hay fever/gi,''):s,r)).map(([id])=>id);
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
    'abdominal-pain':/\b(?:black (?:sticky |tarry )?stools?|green vomit|cannot pass (?:urine|stool|gas)|can.t pass (?:urine|stool|gas))\b|কালো আঠালো পায়খানা|কালো আঠালো পায়খানা|সবুজ বমি|প্রস্রাব একেবারে বন্ধ/u,
    'dizziness':/\b(?:double vision|sudden hearing loss|new hearing loss|collapsed|collapse|one.sided numbness)\b|দ্বিগুণ দেখা|হঠাৎ শ্রবণশক্তি হারানো|এক পাশ অসাড়|এক পাশ অসাড়/u,
    'suspected-uti':/\b(?:very drowsy|confus(?:ed|ion)|difficulty speaking)\b|বিভ্রান্ত|কথা বলতে সমস্যা/u
  };
  const urgentByTopic={
    'dry-cough':/\b(?:coughing (?:up )?blood|blood in (?:my |the )?mucus|can't stop coughing|cannot stop coughing)\b|কাশির সাথে রক্ত|কাশির সঙ্গে রক্ত|কাশিতে রক্ত/u,
    'acute-diarrhea':/\b(?:can't keep (?:water|fluids|liquids) down|cannot keep (?:water|fluids|liquids) down|blood(?:y)? (?:in )?(?:stools?|diarrh(?:ea|oea))|very little urine|passing much less urine|persistent dizziness)\b|তরল রাখতে পারছি না|পানি রাখতে পারছি না|পায়খানায় রক্ত|পায়খানায় রক্ত|প্রস্রাব অনেক কম/u,
    'suspected-uti':/\b(?:blood in (?:my |the )?urine|flank pain|shaking chills|fever|pregnan(?:t|cy)|diabetes|catheter)\b|প্রস্রাবে রক্ত|পিঠের পাশে ব্যথা|জ্বর|গর্ভবতী|গর্ভাবস্থা|ডায়াবেটিস|ডায়াবেটিস|ক্যাথেটার/u,
    'ankle-sprain':/\b(?:can't (?:walk|bear weight)|cannot (?:walk|bear weight)|unable to (?:walk|bear weight)|severe swelling)\b|হাঁটতে পারছি না|ভর দিতে পারছি না|অতিরিক্ত ফোলা/u,
    'abdominal-pain':/\b(?:bloody stool|blood in (?:my |the )?stool|vaginal bleeding|pregnan(?:t|cy))\b|পায়খানায় রক্ত|পায়খানায় রক্ত|গর্ভবতী|গর্ভাবস্থা/u,
    'dizziness':/\b(?:severe headache|vomiting|fever|unable to walk)\b|তীব্র মাথাব্যথা|বমি|জ্বর|হাঁটতে পারছি না/u,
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
    if(/^(?:no|না)[,;].*\b(?:yes|not sure|unsure)\b/iu.test(t))return null;
    if(kind==='trend'){
      if(/^(?:getting worse(?: \/ severe)?|worse|worsening|severe|বাড়ছে(?: \/ তীব্র)?|বাড়ছে(?: \/ তীব্র)?|তীব্র)$/u.test(t))return 'yes';
      if(/^(?:stable or improving|stable|improving|same|better|getting better|staying the same|not getting worse|it is stable|একই আছে বা কমছে|একই আছে|কমছে)$/u.test(t))return 'no';
    }else{
      if(/^(?:yes[,;]\s*.+|yes i do|yes i have|হ্যাঁ[,;]\s*.+|yes(?:\s*[—-]\s*at least one)?|y|হ্যাঁ(?:\s*[—-]\s*অন্তত একটি)?|হ্যা|জি)$/u.test(t))return 'yes';
      if(/^(?:no[,;]\s*(?:none(?: of (?:these|those|them))?|i (?:do not|don.t|haven.t)|but\b.+)|no i (?:do not|don.t|haven.t)(?: have any of (?:those|these|them))?|no,? none of (?:those|them)|না[,;]\s*(?:কোনোটিই নেই|কোনোটাই নেই|তবে.+)|no(?:\s*[—-]\s*none of these)?|n|none|none of these|না(?:\s*[—-]\s*কোনোটিই নেই)?|কোনোটিই নেই|কোনোটাই নেই)$/u.test(t))return 'no';
    }
    if(/^(?:not sure|unsure|i don.t know|i do not know|নিশ্চিত নই|জানি না|বলতে পারছি না)$/u.test(t))return 'unsure';
    return null;
  }
  function topic(id){return data.topics[id]||data.topics.general;}
  const textQuestion=bi('When did the symptom start? For example, yesterday or 3 days ago.','উপসর্গ কখন শুরু হয়েছে? যেমন, গতকাল বা ৩ দিন আগে।');
  const historyQuestion=bi('What medicines or supplements are you currently taking, and do you have any medicine allergies? If none, say “None”; if unsure, say “Not sure”.','বর্তমানে কী ওষুধ বা সাপ্লিমেন্ট নিচ্ছেন এবং কোনো ওষুধে অ্যালার্জি আছে? কোনোটিই না থাকলে “নেই”, নিশ্চিত না হলে “নিশ্চিত নই” বলুন।');
  const ageQuestion=bi('What is the person’s approximate age, and are there any ongoing conditions? You may say Not sure or Prefer not to say.','ব্যক্তির আনুমানিক বয়স কত এবং দীর্ঘমেয়াদি কোনো রোগ আছে? নিশ্চিত না হলে বা বলতে না চাইলে তা জানান।');
  const impactQuestion=bi('How much does this affect your daily activities or sleep?','দৈনন্দিন কাজ বা ঘুমে কতটা প্রভাব পড়ছে?');
  const riskQuestion=bi('Is the person under 18, age 65 or older, pregnant/recently postpartum, immunocompromised, or living with a serious ongoing medical condition?','ব্যক্তি কি ১৮ বছরের কম, ৬৫ বছর বা বেশি, গর্ভবতী/সম্প্রতি সন্তান প্রসব করেছেন, রোগ প্রতিরোধ ক্ষমতা কম, বা গুরুতর দীর্ঘমেয়াদি রোগ আছে?');
  const trendQuestion=bi('Are symptoms getting worse, severe, stable, or improving?','উপসর্গ বাড়ছে, তীব্র, একই আছে, না কমছে?');
  const noteLimit=12;
  const durationPattern=/\b(?:(?:for|since)\s+(?:\d+|one|two|three|four|five|six|seven|a|several)\s+(?:hours?|days?|weeks?|months?|years?)|(?:\d+|one|two|three|four|five|six|seven)\s+(?:hours?|days?|weeks?|months?|years?)\s+ago|since\s+(?:yesterday|this morning|last night|last week)|yesterday|this morning|last night|since today)\b|[০-৯0-9]+\s*(?:ঘণ্টা|ঘন্টা|দিন|সপ্তাহ|মাস|বছর)\s*(?:ধরে|আগে|হলো|হল)|গতকাল|আজ সকাল|গত রাতে/iu;
  const detailPatterns={
    'viral-fever':/\b(?:\d{2,3}(?:\.\d+)?\s*°?\s*(?:celsius|fahrenheit|[cf])\b|temperature\s*(?:of|is|was)\s*\d{2,3})|[০-৯0-9]{2,3}\s*(?:ডিগ্রি|°)/iu,
    'dry-cough':/\b(?:dry cough|cough is dry|cough(?:ing)? (?:up |with )?(?:mucus|phlegm)|productive cough)\b|শুকনো কাশি|কফসহ কাশি|কাশিতে কফ/iu,
    'tension-headache':/\b(?:one.sided headache|headache on (?:the |my )?(?:left|right|both) sides?|headache behind (?:my |the )?eyes)\b|মাথার (?:এক|ডান|বাম|দুই) পাশে ব্যথা/iu,
    'insomnia-stress':/\b(?:can't fall asleep|cannot fall asleep|trouble falling asleep|wake up (?:during the night|too early)|can't stay asleep)\b|ঘুম আসতে সমস্যা|বারবার ঘুম ভেঙে যায়/iu,
    'dizziness':/\b(?:room (?:is )?spinning|everything (?:is )?spinning|lightheaded|off.balance)\b|চারপাশ ঘুরছে|ভারসাম্য হারাচ্ছি/iu,
    'abdominal-pain':/\b(?:upper|lower|left|right)(?:[ -](?:left|right))? (?:abdominal|belly|stomach) pain\b|তলপেটে ব্যথা|পেটের (?:ডান|বাম|উপর|নিচ) পাশে ব্যথা/iu
  };
  const followupPatterns={
    'dry-cough':/\b(?:mostly at night|worse at night|cough(?:ing)? at night|mostly (?:in the morning|after eating|during exercise)|worse (?:after eating|with exercise|during exercise|in the morning))\b|রাতে বেশি|সকালে বেশি|খাওয়ার পরে বেশি|খাওয়ার পরে বেশি|পরিশ্রমে বেশি/iu,
    'tension-headache':/\b(?:throbbing headache|pressure.like headache|headache (?:is |feels )?(?:throbbing|pressure.like))\b|ধকধক করে|চাপের মতো ব্যথা/iu,
    'allergic-sneezing':/\b(?:after (?:dust exposure|being around pets)|triggered by (?:dust|pollen|pets)|worse around (?:dust|pets))\b|ধুলায় বাড়ে|ধুলায় বাড়ে|ধুলার পরে/iu,
    'lower-back':/\b(?:after lifting|worse when (?:bending|lifting|standing)|better when (?:resting|walking))\b|ভার তোলার পর|নড়াচড়ায় বাড়ে|নড়াচড়ায় বাড়ে/iu
  };
  function remember(f,text){
    if(!text)return;const value=String(text).trim().slice(0,1400);if(!value)return;
    if(!f.answers.duration){const m=value.match(durationPattern)||value.match(/^(?:[0-9]+|one|two|three|four|five|six|seven)\s+(?:hours?|days?|weeks?|months?|years?)(?:[,. ]+(?:unchanged|same|stable))?$/iu);if(m)f.answers.duration=m[0];}
    // Only fill an intake detail when the patient actually supplied unmistakable wording.
    // Never auto-complete a warning-sign question.
    for(const id of f.topics){for(const [suffix,patterns] of [['detail',detailPatterns],['followup',followupPatterns]]){const key=id+':'+suffix,pattern=patterns[id];if(!Object.hasOwn(f.answers,key)&&pattern&&matches(value,pattern))f.answers[key]=value;}}
  }
  function note(f,value){const v=String(value||'').trim().slice(0,1400);if(!v)return;f.notes=Array.isArray(f.notes)?f.notes:[];if(!f.notes.includes(v)&&f.notes.length<noteLimit)f.notes.push(v);}
  function fresh(symptom=''){
    const topics=route(symptom);
    const f={version:7,topics:topics.length?topics:['general'],answers:symptom?{symptom}:{},review:false,level:null,reason:null,notes:[],answerText:{}};
    remember(f,symptom);return f;
  }
  const riskQuestionKey='risk';
  function steps(f){
    if(!f.answers.symptom)return [{key:'symptom',kind:'text',q:bi('Describe the main symptom, where it is felt, and what concerns you. Attached images cannot be medically interpreted here.','প্রধান উপসর্গ, কোথায় অনুভব করছেন ও উদ্বেগের বিষয় লিখুন। এখানে সংযুক্ত ছবি চিকিৎসাগতভাবে ব্যাখ্যা করা যায় না।')}];
    const seq=[{key:'global',kind:'global',q:data.generalSafety.emergency}];
    const topics=f.topics.filter(id=>id!=='general');
    for(const kind of ['emergency','urgent'])for(const id of topics){const q=topic(id)[kind];if(q)seq.push({key:id+':'+kind,kind,q,id});}
    seq.push({key:riskQuestionKey,kind:'risk',q:riskQuestion},{key:'trend',kind:'trend',q:trendQuestion});
    for(const id of topics){const q=topic(id).review;if(q)seq.push({key:id+':review',kind:'review',q,id});}
    seq.push({key:'duration',kind:'text',q:textQuestion});
    for(const id of (topics.length?topics.slice(0,2):['general'])){
      const t=topic(id);seq.push({key:id+':detail',kind:'text',q:t.detail,id});
      if(t.followup)seq.push({key:id+':followup',kind:'text',q:t.followup,id});
    }
    seq.push({key:'impact',kind:'text',q:impactQuestion},{key:'age',kind:'text',q:ageQuestion},{key:'medical',kind:'text',q:historyQuestion});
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
  function durationDays(value){
    const t=String(value||'').replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d)).toLowerCase();
    const m=t.match(/(?:^|\s)([0-9]+|one|two|three|four|five|six|seven)\s*(hours?|days?|weeks?|months?|years?|ঘণ্টা|ঘন্টা|দিন|সপ্তাহ|মাস|বছর)/u);
    if(!m)return null;
    const n=Number(m[1])||({one:1,two:2,three:3,four:4,five:5,six:6,seven:7})[m[1]];
    const unit=m[2],factor=/hour|ঘণ্টা|ঘন্টা/u.test(unit)?1/24:/week|সপ্তাহ/u.test(unit)?7:/month|মাস/u.test(unit)?30:/year|বছর/u.test(unit)?365:1;
    return Number.isFinite(n)?n*factor:null;
  }
  function persistentReview(f){
    const days=durationDays(f.answers.duration);
    const symptom=f.answers.symptom||'',topics=f.topics;
    if(days===null)return false;
    return (topics.includes('dry-cough')&&days>21)||(topics.includes('lower-back')&&days>=21)||(topics.includes('acute-diarrhea')&&((/vomit|throwing up|বমি|bomi/iu.test(symptom)&&days>2)||days>7))||(topics.includes('insomnia-stress')&&days>=90);
  }
  function reportedRisk(f){
    const t=String(f.answers.age||'').replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d)).trim();
    const m=t.match(/^(?:i am |i'm |age:?\s*)?(\d{1,3})(?:\s*(?:years old|year old|years|yo|বছর)|$)/iu);
    return Boolean(m&&Number(m[1])<=120&&(Number(m[1])<18||Number(m[1])>=65));
  }
  function advance(f,value){
    const q=next(f),text=String(value||'').trim();if(!q||!text||f.level)return {accepted:false,finished:false};
    const danger=flags(text,f.topics);f.answerText=f.answerText||{};
    if(danger){note(f,text);f.answerText[q.key]=text.slice(0,1400);return setLevel(f,danger,'text-flag');}
    if(q.kind==='text'){
      const unsure=answerChoice(text)==='unsure'||/^(?:skip|(?:i )?prefer not to say|বলতে চাই না)$/iu.test(text);
      f.answers[q.key]=text.slice(0,1400);if(unsure)f.review=true;
      if(q.key==='symptom'||(!unsure&&!['medical','age'].includes(q.key))){addTopics(f,text);remember(f,text);}
      if(q.key==='age'&&reportedRisk(f))return setLevel(f,'urgent','reported-age-risk');
    }else{
      const v=answerChoice(text,q.kind);
      if(!v){note(f,text);addTopics(f,text);remember(f,text);return {accepted:false,finished:false,noted:true};}
      f.answers[q.key]=v;f.answerText[q.key]=text.slice(0,1400);
      if(v!=='no'){
        if(q.kind==='global'||q.kind==='emergency')return setLevel(f,'emergency',v==='unsure'?'uncertain-emergency':'emergency-answer');
        if(q.kind==='urgent'||q.kind==='trend'||q.kind==='risk')return setLevel(f,'urgent',v==='unsure'?'uncertain-safety':q.kind);
        if(q.kind==='review')f.review=true;
      }
      if(text.length>8&&!choices(q,'en').includes(text)&&!choices(q,'bn').includes(text)){note(f,text);addTopics(f,text);remember(f,text);}
    }
    if(!next(f)){
      if(!ready)return setLevel(f,'incomplete','reference-unavailable');
      const days=durationDays(f.answers.duration);
      if(days!==null&&f.topics.includes('acute-diarrhea')&&(days>7||(/vomit|throwing up|বমি|bomi/iu.test(f.answers.symptom||'')&&days>2)))return setLevel(f,'urgent','reported-duration');
      const needsReview=f.review||persistentReview(f)||f.topics.length>1||f.topics.some(x=>['general','viral-fever','suspected-uti','abdominal-pain','dizziness','fatigue'].includes(x));
      return setLevel(f,needsReview?'review':'education',needsReview?'review-required':'screen-complete');
    }
    return {accepted:true,finished:false};
  }
  function recordReport(f,value){note(f,value);addTopics(f,value);remember(f,value);}
  function summaryRows(f,lang){
    const L=(en,bn)=>lang==='bn'?bn:en,rows=[];
    const a=f.answers||{};
    const labels={symptom:L('Main concern','প্রধান সমস্যা'),duration:L('Onset / duration','শুরু / সময়কাল'),impact:L('Impact on daily life','দৈনন্দিন কাজে প্রভাব'),age:L('Reported age / existing health conditions','জানানো বয়স / দীর্ঘমেয়াদি রোগ'),medical:L('Current medicines / medicine allergies','চলমান ওষুধ / ওষুধে অ্যালার্জি')};
    for(const key of ['symptom','duration'])if(a[key])rows.push({label:labels[key],text:String(a[key])});
    for(const q of steps(f)){
      if(!Object.hasOwn(a,q.key)||['symptom','duration'].includes(q.key))continue;
      const val=a[q.key],ix=['yes','no','unsure'].indexOf(val);
      rows.push({label:labels[q.key]||q.q[lang],text:q.kind!=='text'&&ix!==-1?(f.answerText?.[q.key]||choices(q,lang)[ix]):String(val)});
    }
    for(const t of Array.isArray(f.notes)?f.notes:[])if(!rows.some(r=>r.text===t))rows.push({label:L('Additional patient-reported information','রোগীর জানানো অতিরিক্ত তথ্য'),text:String(t)});
    return rows;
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
    const specific=ready&&found.length===1&&f.topics[0]!=='general'&&['education','review'].includes(level);
    const completed=Boolean(f.answers.medical)&&!next(f);
    const discussion=specific&&completed&&primary.medOptions;
    const discussionText=discussion?primary.medOptions[lang]+' '+L('These are general options to discuss, not a prescription. A pharmacist or clinician must check your other medicines, allergies, health conditions and suitability before use.','এগুলো আলোচনার জন্য সাধারণ বিকল্প, প্রেসক্রিপশন নয়। ব্যবহারের আগে অন্য ওষুধ, অ্যালার্জি, স্বাস্থ্যগত অবস্থা ও উপযোগিতা ফার্মাসিস্ট বা চিকিৎসককে যাচাই করতে হবে।'):null;
    const base={version:7,knowledgeVersion:data.version,checked:data.checked,sources:refs,topicNames:names,level,summary:[f.answers.symptom,f.answers.duration].filter(x=>typeof x==='string'&&x.trim()).map(x=>x.slice(0,500)).join(' · '),
      verdict:L('Source-linked education — not a diagnosis','সূত্রভিত্তিক শিক্ষা — রোগ নির্ণয় নয়'),verdictType:'doctor',
      meds:discussionText||L('No medicine, dose, or substitution is chosen by this app. Ask a clinician or pharmacist; keep prescribed treatment unchanged unless your clinician advises otherwise.','এই অ্যাপ ওষুধ, ডোজ বা বিকল্প বেছে দেয় না। চিকিৎসক বা ফার্মাসিস্টের পরামর্শ নিন; চিকিৎসকের নির্দেশ ছাড়া প্রেসক্রিপশনের চিকিৎসা বদলাবেন না।'),
      medicineStatus:level==='education'?L('Self-care may be appropriate; medicine is not automatically required.','স্ব-যত্ন সহায়ক হতে পারে; ওষুধ স্বয়ংক্রিয়ভাবে প্রয়োজন নয়।'):level==='review'?L('Clinical review recommended before choosing treatment.','চিকিৎসা বেছে নেওয়ার আগে ক্লিনিক্যাল পর্যালোচনা সুপারিশ করা হচ্ছে।'):'',
      food:specific&&completed&&primary.food?primary.food[lang]:null,
      activity:specific&&completed&&primary.activity?primary.activity[lang]:null,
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
    if(level==='review')return {...base,warnings,verdict:L('Clinical review recommended','চিকিৎসকের পর্যালোচনা সুপারিশ'),education:base.education+(persistentReview(f)?' '+L('Your reported duration warrants a clinician review.','আপনার জানানো সময়কাল চিকিৎসকের পর্যালোচনা প্রয়োজন।'):''),lifestyle:!ready||f.topics.includes('general')||f.topics.length>1?L('With unclear or multiple symptoms, do not rely on topic-specific home-care advice. Ask a clinician.','অস্পষ্ট বা একাধিক উপসর্গে বিষয়ভিত্তিক ঘরোয়া যত্নের ওপর নির্ভর করবেন না। চিকিৎসকের পরামর্শ নিন।'):found.map(t=>t.care[lang]).join('\n\n')};
    return {...base,warnings};
  }
  function reference(id){const s=data.sources[id]||(id==='bd999'?fallbackSource:null);return s&&validURL(s.url)?s:null;}
  root.MedCoHealth=Object.freeze({load,validate,route,flags,start,fresh,advance,next,choices,steps,answerChoice,preliminary,brief,reference,summaryRows,recordReport,topics:()=>Object.entries(data.topics),ready:()=>ready,checked:()=>data.checked,version:()=>data.version});
})(typeof window!=='undefined'?window:globalThis);
