/* Supabase Auth + RLS-protected account case history. No service-role key. */
(function(root){
 'use strict';
 const TABLE='medco_case_histories';
 const STORAGE_KEY='medco_cloud_auth_v8';
 let client=null, initPromise=null;
 const error=code=>new Error(code);
 const fail=code=>{throw error(code);};
 const cleanEmail=value=>{
   const email=String(value||'').trim().toLowerCase();
   if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||email.split('@').length!==2)fail('identifier');
   return email;
 };
 const newPassword=value=>{
   if(typeof value!=='string'||value.length<12||value.length>72||new TextEncoder().encode(value).length>72||!value.trim())fail('password');
   return value;
 };
 function configValid(config=root.MEDCO_SUPABASE){
   // Only official project URLs; reject secret and legacy JWT keys rather than expose them.
   return Boolean(config&&/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(config.url||'')&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey||''));
 }
 function translate(e){
   const code=e?.code||'';
   if(code==='email_not_confirmed')return error('confirm');
   if(['over_email_send_rate_limit','over_request_rate_limit','over_sms_send_rate_limit'].includes(code)||e?.status===429)return error('rate');
   if(code==='email_address_not_authorized')return error('emailDelivery');
   if(['invalid_credentials','user_not_found'].includes(code)||e?.status===401)return error('credentials');
   if(['user_already_exists','email_exists'].includes(code))return error('exists');
   if(code==='weak_password')return error('password');
   if(code==='42501'||code==='42P01'||code==='PGRST205'||code==='PGRST202')return error('database');
   if(code==='23514'||code==='22023')return error('limit');
   return error('unavailable');
 }
 function assertOk(result){if(result.error)throw translate(result.error);return result.data;}
 function configured(){return configValid()&&Boolean(root.supabase?.createClient);}
 async function init(){
   if(!configured())fail('notConfigured');
   if(!initPromise)initPromise=Promise.resolve().then(()=>{
     const storage=root.sessionStorage;
     // Session storage isolates tabs/devices and is cleared when that tab closes.
     // No app case data or password is stored with the auth session.
     if(!storage)fail('unavailable');
     const probe=STORAGE_KEY+'_probe';try{storage.setItem(probe,'1');storage.removeItem(probe);}catch{fail('unavailable');}
     client=root.supabase.createClient(root.MEDCO_SUPABASE.url,root.MEDCO_SUPABASE.publishableKey,{
       auth:{storage,storageKey:STORAGE_KEY,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}
     });
     return client;
   }).catch(e=>{initPromise=null;throw e;});
   return initPromise;
 }
 function redirect(reset=false){
   const url=new URL(root.location.href);url.search='';url.hash='';
   if(reset)url.searchParams.set('medco_reset','1');
   return url.href;
 }
 function recoveryRequested(){
   try{return new URL(root.location.href).searchParams.get('medco_reset')==='1'||new URLSearchParams(root.location.hash.slice(1)).get('type')==='recovery';}catch{return false;}
 }
 function clearRecovery(){
   try{const url=new URL(root.location.href);url.searchParams.delete('medco_reset');url.hash='';root.history.replaceState(null,'',url.href);}catch{}
 }
 function safeCases(value){
   if(!Array.isArray(value)||value.length>100)fail('limit');
   const seen=new Set();
   const cases=JSON.parse(JSON.stringify(value));
   for(const c of cases){
     if(!c||typeof c.id!=='string'||!/^c-[A-Za-z0-9-]{1,90}$/.test(c.id)||seen.has(c.id)||!Array.isArray(c.messages)||typeof c.title!=='string')fail('corrupt');
     seen.add(c.id);
     for(const m of c.messages){
       if(!m||!['user','ai'].includes(m.role))fail('corrupt');
       // Never sync raw prescription photos, data URLs, or file names.
       if(m.att){if(m.att.name&&c.title===String(m.att.name).slice(0,48))c.title='Attachment';m.att={synced:true,dataUrl:null};}
     }
   }
   if(new TextEncoder().encode(JSON.stringify(cases)).length>700000)fail('limit');
   return cases;
 }
 async function readHistory(db,id){
   const data=assertOk(await db.from(TABLE).select('user_id,cases,revision').eq('user_id',id).maybeSingle());
   if(!data)return {cases:[],revision:0};
   if(data.user_id!==id||!Number.isSafeInteger(data.revision)||data.revision<1)fail('corrupt');
   return {cases:safeCases(data.cases),revision:data.revision};
 }
 function makeSession(db,user,initial){
   let revision=initial.revision, last=JSON.stringify(initial.cases), closed=false, queue=Promise.resolve();
   const id=user.id;
   const display=String(user.user_metadata?.full_name||user.email?.split('@')[0]||'Member').slice(0,80);
   return Object.freeze({
     id,name:display,cases:initial.cases,
     save(value){
       if(closed)return Promise.reject(error('locked'));
       let cases;try{cases=safeCases(value);}catch(e){return Promise.reject(e);}
       const snapshot=JSON.stringify(cases);
       const task=queue.catch(()=>{}).then(async()=>{
         if(closed)fail('locked');
         if(snapshot===last)return; // No network write for an unchanged history.
         const verified=assertOk(await db.auth.getUser());
         if(verified?.user?.id!==id||closed)fail('locked');
         const next=assertOk(await db.rpc('medco_save_cases',{p_owner:id,p_expected:revision,p_cases:cases}));
         if(closed)fail('locked');
         if(next===null)fail('conflict');
         if(!Number.isSafeInteger(next)||next!==revision+1)fail('database');
         revision=next;last=snapshot;
       });
       queue=task;return task;
     },
     async reload(){
       await queue.catch(()=>{});
       if(closed)fail('locked');
       const verified=assertOk(await db.auth.getUser());
       if(verified?.user?.id!==id||closed)fail('locked');
       const next=await readHistory(db,id);
       if(closed)fail('locked');
       revision=next.revision;last=JSON.stringify(next.cases);return next.cases;
     },
     close(){closed=true;}
   });
 }
 async function open(db,expectedId){
   const data=assertOk(await db.auth.getUser());
   const user=data?.user;
   if(!user?.id||expectedId&&user.id!==expectedId)fail('credentials');
   return makeSession(db,user,await readHistory(db,user.id));
 }
 async function create(email,password,name){
   email=cleanEmail(email);newPassword(password);
   const display=String(name||'').trim();if(!display||display.length>80)fail('name');
   const db=await init();
   const data=assertOk(await db.auth.signUp({email,password,options:{data:{full_name:display},emailRedirectTo:redirect()}}));
   if(!data?.session)return {needsConfirmation:true};
   return {session:await open(db,data.session.user?.id)};
 }
 async function signIn(email,password){
   email=cleanEmail(email);if(typeof password!=='string'||!password||password.length>128)fail('credentials');
   const db=await init(),data=assertOk(await db.auth.signInWithPassword({email,password}));
   if(!data?.session)fail('credentials');
   return {session:await open(db,data.session.user?.id)};
 }
 async function restore(){
   if(!configured())return {};
   const db=await init(),data=assertOk(await db.auth.getSession());
   if(!data?.session)return {recoveryInvalid:recoveryRequested()};
   if(recoveryRequested()){
     assertOk(await db.auth.getUser());return {recovery:true};
   }
   return {session:await open(db,data.session.user?.id)};
 }
 async function reset(email){
   const db=await init();assertOk(await db.auth.resetPasswordForEmail(cleanEmail(email),{redirectTo:redirect(true)}));
 }
 async function updatePassword(password){
   newPassword(password);const db=await init();
   if(!recoveryRequested())fail('recoveryInvalid');
   assertOk(await db.auth.updateUser({password}));
   await signOut();clearRecovery();
 }
 async function signOut(){
   if(!client){clearRecovery();return;}
   try{
     const r=await client.auth.signOut({scope:'local'});
     if(r.error)throw translate(r.error);
   }finally{
     try{root.sessionStorage.removeItem(STORAGE_KEY);}catch{}
     clearRecovery();
   }
 }
 async function subscribe(onEvent){
   const db=await init();
   // Don't await Supabase calls from inside its auth-state callback.
   return db.auth.onAuthStateChange((event,session)=>{queueMicrotask(()=>onEvent(event,session));});
 }
 root.MedCoCloud=Object.freeze({configured,configValid,create,signIn,restore,reset,updatePassword,signOut,subscribe,safeCases,makeSession});
})(globalThis);
