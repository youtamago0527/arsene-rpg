import {cloud,ADMIN} from './console.mjs';
import {randomBytes} from 'node:crypto';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const file=process.env.HOME+'/Library/Application Support/ArseneSaveVault/check.json';
const phase=process.argv[2];
const keys=phase==='write'?{remix:randomBytes(32).toString('hex'),abyss:randomBytes(32).toString('hex')}:JSON.parse(fs.readFileSync(file));
if(phase==='write')fs.writeFileSync(file,JSON.stringify(keys),{flag:'wx',mode:0o600});
for(const [game,key] of Object.entries(keys)){
 const api=async(path,k=ADMIN,method='GET',body,status=200)=>{
  const res=await fetch(cloud+'/v1/'+game+'/'+path,{method,headers:{authorization:'Bearer '+k},redirect:'error',body:JSON.stringify(body)});
  assert.equal(res.status,status,game+' '+path+' '+res.status);
  return res.json();
 };
 const summary={stats:{maxHp:380,str:46,attack:55},level:26,job:'検証専用',unlocked:Array(6).fill(true),cleared:Array(6).fill(false),depths:[5,2,0,0,0,0]};
 const data=game==='remix'?{app:'arsene-rpg',save:{jobs:{},otherWorldGear:[{name:'試験剣',plus:27,uid:'test'}]}}:{solo:JSON.stringify({weapon:2,level:26})};
 const row={n:1,summary,data,kind:'manual'};
 const id=(await import('node:crypto')).createHash('sha256').update(game+':'+key).digest('hex').slice(0,24);
 if(phase==='write'){
  assert.equal((await api('save',key,'POST',row,403)).player,id);
  await api('approve/'+id,ADMIN,'POST');
  await api('save',key,'POST',row);await api('save',key,'POST',row);
  await api('save',key,'POST',{...row,kind:'change'},409);
  await api('save',key,'POST',{...row,n:2,kind:'change',summary:{...summary,level:27}});
 }
 if(phase==='delete'){
  await api('save',key,'DELETE');
  assert.ok(!(await api('players')).some(p=>p.player===id));
  await api('save',key,'POST',row,403);
 }else{
  assert.equal((await api('players')).find(p=>p.player===id).summary.level,27);
  assert.equal((await api('history/'+id)).length,2);
  await api('history/'+id+'/1',key,'GET',undefined,403);
  assert.deepEqual(await api('history/'+id+'/1'),data);
 }
 console.log(game,phase,'verified');
}
if(phase==='delete')fs.unlinkSync(file);
