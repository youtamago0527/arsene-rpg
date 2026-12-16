import {DurableObject} from 'cloudflare:workers';
import schema from './schema.sql';
import {serve,prune} from './worker.mjs';

export class Vault extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);
  const sql=ctx.storage.sql;
  sql.exec(schema);
  this.db={prepare(statement){return {bind(...args){
   const exec=()=>sql.exec(statement,...args);
   return {first:()=>exec().toArray()[0],all:()=>({results:exec().toArray()}),run:()=>({changes:exec().rowsWritten})};
  }}}};
 }
 fetch(req){return serve(req,{DB:this.db,ADMIN:this.env.ADMIN,KEY:this.env.KEY,ORIGINS:this.env.ORIGINS,PRIVATE:true})}
 async clean(){await prune(this.db)}
}
const instance=env=>env.STORE.get(env.STORE.idFromName('support-v1'));
export default {
 async fetch(req,env){
  if(!new URL(req.url).pathname.startsWith('/v1/'))return new Response(null,{status:404});
  if(!/^Bearer [a-f0-9]{64}$/.test(req.headers.get('authorization')||'')&&req.method!=='OPTIONS')return new Response(null,{status:401});
  if(!(await env.LIMITER.limit({key:req.headers.get('cf-connecting-ip')||'unknown'})).success)return new Response(null,{status:429});
  return instance(env).fetch(req);
 },
 scheduled(_,env){return instance(env).clean()}
};
