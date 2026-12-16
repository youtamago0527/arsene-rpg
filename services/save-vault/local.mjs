import {DatabaseSync} from 'node:sqlite';
import {readFileSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {serve,prune} from './worker.mjs';
export function local(){
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('schema.sql',import.meta.url),'utf8'));
 const DB={prepare(sql){const st=db.prepare(sql);return {bind(...a){return {
  run:()=>st.run(...a),first:()=>st.get(...a),all:()=>({results:st.all(...a)})
 }}}}};
 return {DB,ADMIN:randomBytes(32).toString('hex'),KEY:randomBytes(32).toString('base64'),ORIGINS:'http://127.0.0.1:48172'};
}
if(process.argv[1]===new URL(import.meta.url).pathname){
 const env=local();
 const demo=async(game,token,n,kind,summary,data)=>{
  const r=await serve(new Request('http://localhost/v1/'+game+'/save',{method:'POST',headers:{authorization:'Bearer '+token.repeat(64)},body:JSON.stringify({n,kind,summary,data})}),env);
  if(!r.ok)throw Error('seed failed');
 };
 const w={uid:'demo-sword',itemId:'owg_v2_sword',name:'混沌の魔剣',plus:27,ops:[{key:'str',value:32}]};
 for(let j=1;j<=5;j++){
  const stats={maxHp:600*j,maxMp:120*j,str:150*j,vit:90*j,dex:102*j,agi:95*j,mag:48*j,mnd:51*j,luk:42*j};
  const a={job:['剣士','盗賊','刀術士','守護士','狩人'][j-1],level:15*j,stats,astra:400*j,unlocked:[1,2,3,4,5,6].map(i=>i<=j+1),cleared:[1,2,3,4,5,6].map(i=>i<=j),floor:11*j,gear:1};
  const data={app:'arsene-rpg',v:1,save:{jobs:{},otherWorldGear:[],equipment:{rightHand:'黒鉄剣クロウ'},infiniteScore:{lootBag:[w]}},selected:[w.uid]};
  await demo('remix',String(j),1,'before',a,data);
  data.save.infiniteScore={lastResult:'return'};data.save.otherWorldGear=[w];
  await demo('remix',String(j),2,'return',{...a,astra:a.astra+10},data);
  await demo('abyss',String(j),1,'manual',{job:'ルナウルフ',level:4*j,stats:{maxHp:88*j,attack:21*j,defense:18*j,maxMp:20*j,spell:15*j,guard:9*j},depths:[5,j,0,0,0,0]}, {solo:JSON.stringify({weapon:j,armor:1,shield:-1,helmet:-1})});
 }
 const port=48171,base='http://127.0.0.1:'+port;
 if(process.argv[2]){
   const fixtures={};
   async function read(path){
     const res=await serve(new Request(base+'/v1/'+path,{headers:{Authorization:'Bearer '+env.ADMIN}}),env);
     if(!res.ok)throw Error('snapshot failed');
     return fixtures[path]=await res.json();
   }
   for(const g of ['remix','abyss']){
     for(const row of await read(g+'/players')){
       const path=g+'/history/'+row.player;
       for(const r of await read(path))await read(path+'/'+r.seq);
     }
   }
   const html=readFileSync(new URL('admin.html',import.meta.url),'utf8')
    .replace(/const \$=([^\n]+)demo='DEMO_SECRET'.*/, 'const $$=$1demo="",isDemo=true;')
    .replace(/async function api\(path\).*/, "async function api(path){return fixtures[game+'/'+path]}")
    .replace('<script>','<script>const fixtures='+JSON.stringify(fixtures)+';');
   writeFileSync(process.argv[2],html);process.exit();
 }
 createServer(async(req,res)=>{
  if(req.headers.host!=='127.0.0.1:'+port){res.writeHead(403);return res.end()}
  if(req.url==='/'){
    res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'"});
    return res.end(readFileSync(new URL('admin.html',import.meta.url),'utf8').replace('DEMO_SECRET',env.ADMIN));
  }
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const r=await serve(new Request(base+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined}),env);
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());
 }).listen(port,'127.0.0.1',()=>console.log(base));
 setInterval(()=>prune(env.DB),3600000).unref();
}
