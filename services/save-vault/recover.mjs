import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
// Explicitly merge ONE selected gear into a fresh player-provided save.
// No currency grant, account lookup or remote mutation.
export function recover(pre,post,current,uid){
 for(const x of [pre,post,current])assert(x.app==='arsene-rpg'&&x.v===1&&x.save?.jobs);
 assert(pre.save.infiniteScore.active&&post.save.infiniteScore.lastResult==='return');
 assert(pre.save.infiniteScore.floor===post.save.infiniteScore.lastFloor);
 assert(pre.selected.includes(uid)&&typeof uid==='string'&&uid);
 const found=pre.save.infiniteScore.lootBag.filter(x=>x.uid===uid);
 assert.equal(found.length,1);
 const [w]=found;
 assert(w.otherWorldGear&&w.kind==='equipment'&&w.itemId&&Number.isSafeInteger(w.plus));
 assert(!current.save.infiniteScore?.active,'Finish the active run first');
 for(const x of [post,current]){
   assert(!x.save.otherWorldGear?.some(i=>i.uid===uid),'Item already present');
   assert(x.save.selectedCharacter===pre.save.selectedCharacter&&x.save.playerName===pre.save.playerName,'Character mismatch');
 }
 const result=structuredClone(current);
 (result.save.otherWorldGear??=[]).push(structuredClone(w));
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [pre,post,code,uid,dest]=process.argv.slice(2);
 const json=f=>JSON.parse(readFileSync(f,'utf8'));
 const current=JSON.parse(Buffer.from(readFileSync(code,'utf8'),'base64').toString());
 const result=recover(json(pre),json(post),current,uid);
 writeFileSync(dest,Buffer.from(JSON.stringify(result)).toString('base64'),{flag:'wx',mode:0o600});
}
