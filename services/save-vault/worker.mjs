// Ingest is write-only. Only authenticated support can decrypt a snapshot.
const utf=new TextEncoder(), bytes=s=>utf.encode(s);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async s=>hex(await crypto.subtle.digest('SHA-256',bytes(s)));
const b64=b=>btoa(Array.from(new Uint8Array(b),n=>String.fromCharCode(n)).join(''));
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function crypt(key,scope,value,read=false){
 const k=await crypto.subtle.importKey('raw',decode(key),'AES-GCM',false,['encrypt','decrypt']);
 const iv=read?decode(value.split('.')[0]):crypto.getRandomValues(new Uint8Array(12));
 const opt={name:'AES-GCM',iv,additionalData:bytes(scope)};
 if(read)return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(opt,k,decode(value.split('.')[1]))));
 return b64(iv)+'.'+b64(await crypto.subtle.encrypt(opt,k,bytes(JSON.stringify(value))));
}
function validSummary(game,s,data){
 const six=(x,test)=>Array.isArray(x)&&x.length===6&&x.every(test);
 const bool=v=>typeof v==='boolean';
 if(!s.stats||typeof s.stats!=='object'||!Object.values(s.stats).every(Number.isFinite)
    ||typeof s.job!=='string'||s.job.length>80||!Number.isFinite(s.level))return false;
 if(game==='remix')return six(s.cleared,bool)&&six(s.unlocked,bool)
    && [data.save.otherWorldGear,data.save.infiniteScore?.lootBag,data.selected].every(x=>x==null||Array.isArray(x));
 try{return !!JSON.parse(data.solo)&&six(s.depths,n=>Number.isSafeInteger(n)&&n>=0)}catch{return false}
}
const week=604800000;
const validId=s=>/^[a-f0-9]{24}$/.test(s);
export async function serve(req,env){
 const url=new URL(req.url), [,v,game,op,id,seq,extra]=url.pathname.split('/');
 const headers={'Cache-Control':'no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff'};
 const reply=(x,status=200)=>new Response(JSON.stringify(x),{status,headers});
 const origin=req.headers.get('origin');
 if(origin&&origin!==url.origin){
   if(!(env.ORIGINS||'').split(',').includes(origin))return reply({},403);
   Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Allow-Methods':'POST,DELETE,OPTIONS','Vary':'Origin'});
 }
 if(req.method==='OPTIONS')return reply({});
 if(v!=='v1'||!['remix','abyss'].includes(game)||extra!=null)return reply({},404);
 if(!env.KEY||!env.ADMIN||env.ADMIN.length<32)return reply({},503);
 const token=/^Bearer ([\w-]{32,128})$/.exec(req.headers.get('authorization')||'')?.[1];
 if(!token)return reply({},401);
 const db=env.DB,q=(sql,...args)=>db.prepare(sql).bind(...args),now=Date.now();
 try{
   if(op==='approve'&&validId(id)&&!seq&&req.method==='POST'){
     if((origin&&origin!==url.origin)||await hash(token)!==await hash(env.ADMIN))return reply({},403);
     await q('INSERT OR IGNORE INTO devices VALUES (?,?)',game,id).run();
     return reply({approved:id});
   }
   if(op==='save'&&!id){
     const player=(await hash(game+':'+token)).slice(0,24);
     if(req.method==='DELETE'){
       await q('DELETE FROM devices WHERE game=? AND player=?',game,player).run();
       await q('DELETE FROM snapshots WHERE game=? AND player=?',game,player).run();
       return reply({deleted:true});
     }
     if(req.method!=='POST')return reply({},405);
     if(env.LIMITER&&!(await env.LIMITER.limit({key:req.headers.get('cf-connecting-ip')||player})).success)return reply({},429);
     if(env.PRIVATE&&!await q('SELECT 1 FROM devices WHERE game=? AND player=?',game,player).first())return reply({player,pending:true},403);
     const len=Number(req.headers.get('content-length'));
     if(len>600000)return reply({},413);
     const reader=req.body?.getReader();if(!reader)return reply({},400);
     let size=0,raw='',dec=new TextDecoder();
     while(true){const {value,done}=await reader.read();if(done)break;
       if((size+=value.length)>600000){await reader.cancel();return reply({},413)}
       raw+=dec.decode(value,{stream:true});
     }
     let body;try{body=JSON.parse(raw+dec.decode())}catch{return reply({},400)}
     const {n,kind,summary,data}=body||{};
     if(!Number.isSafeInteger(n)||n<1||!['save','before','return','defeat','change','manual'].includes(kind)
        ||!summary||typeof summary!=='object'||Array.isArray(summary)||bytes(JSON.stringify(summary)).length>8192
        ||(game==='remix'?(!data?.save?.jobs||data.app!=='arsene-rpg'):(!data?.solo||typeof data.solo!=='string')))return reply({},400);
     if(!validSummary(game,summary,data))return reply({},400);
     const sealed=await crypt(env.KEY,[game,player,n,kind].join('/'),data);
     const result=await q('INSERT OR IGNORE INTO snapshots SELECT ?,?,?,?,?,?,? WHERE ?=0 OR EXISTS(SELECT 1 FROM devices WHERE game=? AND player=?)',game,player,n,now,kind,JSON.stringify(summary),sealed,env.PRIVATE?1:0,game,player).run();
     if(!result.changes){
       const old=await q('SELECT kind,sealed,summary FROM snapshots WHERE game=? AND player=? AND seq=?',game,player,n).first();
       if(!old||old.kind!==kind||old.summary!==JSON.stringify(summary)||JSON.stringify(await crypt(env.KEY,[game,player,n,kind].join('/'),old.sealed,true))!==JSON.stringify(data))return reply({},409);
     }
     return reply({player,n});
   }
   if(req.method!=='GET'||(origin&&origin!==url.origin)||await hash(token)!==await hash(env.ADMIN))return reply({},403);
   if(op==='players'){
     const cursor=url.searchParams.get('after')||'';
     if(cursor&&!validId(cursor))return reply({},400);
     const rows=await q('SELECT player,max(seq) AS seq,received,summary FROM snapshots WHERE game=? AND received>? AND player>? GROUP BY player ORDER BY player LIMIT 100',game,now-week,cursor).all();
     return reply(rows.results.map(r=>({...r,summary:JSON.parse(r.summary)})));
   }
   if(op!=='history'||!validId(id))return reply({},404);
   await q('INSERT INTO audit VALUES (?,?,?,?)',game,id,seq?'inspect':'history',now).run();
   if(!seq)return reply((await q('SELECT seq,received,kind,summary FROM snapshots WHERE game=? AND player=? AND received>? ORDER BY seq DESC LIMIT 300',game,id,now-week).all()).results.map(r=>({...r,summary:JSON.parse(r.summary)})));
   const row=await q('SELECT kind,sealed FROM snapshots WHERE game=? AND player=? AND seq=? AND received>?',game,id,Number(seq),now-week).first();
   if(!row)return reply({},404);
   return reply(await crypt(env.KEY,[game,id,Number(seq),row.kind].join('/'),row.sealed,true));
 }catch{return reply({error:'storage'},503)}
}
export async function prune(db,now=Date.now()){
 await db.prepare('DELETE FROM snapshots WHERE received<=?').bind(now-week).run();
 await db.prepare('DELETE FROM audit WHERE at<=?').bind(now-week).run();
}
export default {fetch:serve,scheduled:(_,env)=>prune(env.DB)};
