/* Local demo account vault: no backend and no plaintext passwords or saved cases. */
(function(root){
  'use strict';
  const PREFIX='medco_v7_account:', VERSION=1, ROUNDS=600000;
  const enc=new TextEncoder(), dec=new TextDecoder();
  const fail=code=>{throw new Error(code);};
  const bytes=n=>root.crypto.getRandomValues(new Uint8Array(n));
  const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
  const unhex=s=>{
    if(typeof s!=='string'||s.length%2||!/^[0-9a-f]+$/.test(s))fail('corrupt');
    return Uint8Array.from(s.match(/../g),h=>parseInt(h,16));
  };
  function supported(){return Boolean(root.crypto?.subtle);}
  function normalize(value){
    let s=String(value||'').trim().toLowerCase().replace(/[০-৯]/g,c=>'০১২৩৪৫৬৭৮৯'.indexOf(c));
    if(s.includes('@')){
      if(s.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(s)||s.split('@').length!==2)fail('identifier');
      return s;
    }
    s=s.replace(/[\s()-]/g,'');
    if(/^01\d{9}$/.test(s))s='+88'+s;
    else if(/^8801\d{9}$/.test(s))s='+'+s;
    if(!/^\+?\d{7,15}$/.test(s))fail('identifier');
    return s.startsWith('+')?s:'+'+s;
  }
  async function accountId(value){
    if(!supported())fail('unsupported');
    return hex(new Uint8Array(await root.crypto.subtle.digest('SHA-256',enc.encode('medco-local-v1:'+normalize(value)))));
  }
  async function derive(password,salt){
    const base=await root.crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
    return root.crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ROUNDS,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  function aad(id){return enc.encode('MedCo-account-v1:'+id);}
  function read(storage,id){try{return storage.getItem(PREFIX+id);}catch{fail('storage');}}
  function write(storage,id,data){try{storage.setItem(PREFIX+id,data);}catch{fail('storage');}}
  function record(raw){
    let r;try{r=JSON.parse(raw);}catch{fail('corrupt');}
    if(!r||r.v!==VERSION||r.kdf!=='PBKDF2-SHA256-600000'||typeof r.salt!=='string'||r.salt.length!==32||typeof r.iv!=='string'||r.iv.length!==24||typeof r.data!=='string'||r.data.length<32||r.data.length>12*1024*1024)fail('corrupt');
    return r;
  }
  async function seal(key,id,salt,payload){
    const iv=bytes(12);
    const data=await root.crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(id)},key,enc.encode(JSON.stringify(payload)));
    return JSON.stringify({v:VERSION,kdf:'PBKDF2-SHA256-600000',salt:hex(salt),iv:hex(iv),data:hex(new Uint8Array(data))});
  }
  function validatePayload(p){
    if(!p||typeof p.name!=='string'||!p.name.trim()||!Array.isArray(p.cases)||p.cases.some(c=>!c||typeof c.id!=='string'||!Array.isArray(c.messages)))fail('corrupt');
    return p;
  }
  // Keep the key in closure only. Each queued write captures its own snapshot.
  function session(storage,id,key,salt,raw,payload){
    let previous=raw, queue=Promise.resolve(), closed=false;
    const name=payload.name;
    return Object.freeze({
      id,name,cases:payload.cases,
      save(cases){
        if(closed)return Promise.reject(new Error('locked'));
        const snapshot=JSON.parse(JSON.stringify(cases));
        const task=queue.catch(()=>{}).then(async()=>{
          if(closed)fail('locked');
          if(read(storage,id)!==previous)fail('conflict');
          const next=await seal(key,id,salt,{name,cases:snapshot});
          if(closed)fail('locked');
          if(read(storage,id)!==previous)fail('conflict');
          write(storage,id,next);previous=next;
        });
        queue=task;return task;
      },
      flush:()=>queue,
      close(){closed=true;key=null;},
      current:()=>!closed&&read(storage,id)===previous
    });
  }
  async function create(storage,identifier,password,name){
    const id=await accountId(identifier), display=String(name||'').trim();
    if(!display||display.length>80)fail('name');
    if(typeof password!=='string'||password.length<12||password.length>128||!password.trim())fail('password');
    if(read(storage,id)!==null)fail('exists');
    const salt=bytes(16), key=await derive(password,salt), payload={name:display,cases:[]};
    const raw=await seal(key,id,salt,payload);
    if(read(storage,id)!==null)fail('exists');
    write(storage,id,raw);return session(storage,id,key,salt,raw,payload);
  }
  async function signIn(storage,identifier,password){
    const id=await accountId(identifier);
    if(typeof password!=='string'||!password||password.length>128)fail('credentials');
    const raw=read(storage,id);if(raw===null)fail('credentials');
    const r=record(raw),salt=unhex(r.salt),key=await derive(password,salt);
    let p;
    try{const data=await root.crypto.subtle.decrypt({name:'AES-GCM',iv:unhex(r.iv),additionalData:aad(id)},key,unhex(r.data));p=JSON.parse(dec.decode(data));}
    catch{fail('credentials');}
    if(read(storage,id)!==raw)fail('conflict');
    return session(storage,id,key,salt,raw,validatePayload(p));
  }
  root.MedCoAccounts=Object.freeze({supported,normalize,create,signIn,PREFIX});
})(globalThis);
