// In-memory service fixture, NOT a live Supabase or Postgres test.
export function mockSupabase(){
 const users=new Map(), rows=new Map(), log=[];
 const clone=x=>JSON.parse(JSON.stringify(x));
 const result=data=>({data,error:null}), fail=(code,status=400)=>({data:null,error:{code,status}});
 let serial=0,confirmEmail=false;
 function createClient(){
   let current=null, listeners=[];
   function fire(event){listeners.forEach(fn=>fn(event,current?{user:clone(current)}:null));}
   const auth={
     async signUp({email,password,options}){
       if(users.has(email))return fail('user_already_exists');
       const u={id:'user-'+(++serial),email,password,user_metadata:options.data,confirmed:!confirmEmail};users.set(email,u);
       if(!u.confirmed)return result({user:clone(u),session:null});
       current=u;fire('SIGNED_IN');return result({session:{user:clone(u)}});
     },
     async signInWithPassword({email,password}){
       const u=users.get(email);if(!u||u.password!==password)return fail('invalid_credentials');
       if(!u.confirmed)return fail('email_not_confirmed');
       current=u;fire('SIGNED_IN');return result({session:{user:clone(u)}});
     },
     async getUser(){return current?result({user:clone(current)}):fail('invalid_credentials',401);},
     async getSession(){return result({session:current?{user:clone(current)}:null});},
     async signOut(opt){log.push({type:'signout',scope:opt.scope});current=null;fire('SIGNED_OUT');return result({});},
     async resetPasswordForEmail(email,opt){log.push({type:'reset',email,redirectTo:opt.redirectTo});return result({});},
     async updateUser({password}){if(!current)return fail('invalid_credentials');current.password=password;return result({user:clone(current)});},
     onAuthStateChange(fn){listeners.push(fn);return {data:{subscription:{unsubscribe(){listeners=listeners.filter(f=>f!==fn);}}}}}
   };
   return {auth,
     from(table){return {select(){return {eq(key,id){return {async maybeSingle(){
       log.push({type:'read',id,caller:current?.id});
       if(table!=='medco_case_histories'||key!=='user_id')return fail('PGRST205');
       if(!current)return fail('42501',403);
       if(id!==current.id)return result(null);
       return result(rows.has(id)?clone(rows.get(id)):null);
     }}}}}};},
     async rpc(name,p){
       log.push({type:'save',owner:p.p_owner,caller:current?.id,cases:clone(p.p_cases)});
       if(name!=='medco_save_cases')return fail('PGRST202');
       if(!current||p.p_owner!==current.id)return fail('42501',403);
       const previous=rows.get(current.id), revision=previous?.revision||0;
       if(revision!==p.p_expected)return result(null);
       rows.set(current.id,{user_id:current.id,cases:clone(p.p_cases),revision:revision+1});
       return result(revision+1);
     }
   };
 }
 return {createClient,users,rows,log,setConfirmEmail(v){confirmEmail=v;}};
}
