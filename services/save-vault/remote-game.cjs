const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
const {ADMIN,cloud}=await import('./console.mjs');
const api=async(path,method='GET')=>{
 const r=await fetch(cloud+'/v1/remix/'+path,{method,redirect:'error',headers:{authorization:'Bearer '+ADMIN}});
 assert.equal(r.status,200);return r.json();
};
const g=await browser.newPage();g.setDefaultTimeout(5000);
g.on('pageerror',e=>console.error(e.message));let rows=[],offline=true;
await g.route('https://localhost/**',route=>route.fulfill({contentType:'text/html',body:'<div class="sys-body"></div>'}));
await g.goto('https://localhost/');
for(const name of 'data future_data release_content dungeon6_content d4_extra_enemies equipment_progression otherworld_data infinite_score_data infinite_gear_v2_data infinite_gear_v2 game otherworld infinite_score infinite_relics otherworld_gear infinite_support save_vault'.split(' ')){
 await g.addScriptTag({content:fs.readFileSync('js/'+name+'.js','utf8')});
}
await g.evaluate(()=>{
 const game=window.dummy=Object.assign(Object.create(BattleGame.prototype),{showResult(){}});
 game.profile=game.freshProfile();game.profile.bossDefeated={zenacad:true,myrthi:true,seripes:true,astact:true,ostina:true,chromatia:true};
 game.saveProfile();window.saveVault.mount(game,document.body);
});
assert.equal(await g.evaluate(()=>localStorage.getItem('remix.vault.v1')),null);
await g.context().setOffline(true);await g.click('[data-sync]');await g.getByText(/自動再試行/).waitFor();
await g.evaluate(()=>{
 const game=window.dummy,w=game.owgGenerate({part:'sword',floor:55,rarity:3});w.plus=27;
 const card={id:'return'},r=game.profile.infiniteScore={active:true,lootBag:[w],floor:55,equipment:{rightHand:w.uid},pendingCards:[card]};
 if(!game.isReturnRun([w.uid],r,card))throw Error('RETURN failed');
});
await g.context().setOffline(false);await g.evaluate(()=>window.dispatchEvent(new Event('online')));
await g.getByText(/許可待ち/).waitFor();
const id=await g.evaluate(()=>saveVault.id());
assert.match(id,/^[a-f0-9]{24}$/);
await api('approve/'+id,'POST');
await g.evaluate(()=>window.dispatchEvent(new Event('online')));
await g.getByText(/同期済み/).waitFor({timeout:15000});
for(const r of (await api('history/'+id)).reverse()){
 rows.push({...r,data:await api('history/'+id+'/'+r.seq)});
}

assert.deepEqual(rows.map(x=>x.kind),['manual','before','return']);
assert.deepEqual(rows[0].summary.cleared,Array(6).fill(true));
assert.equal(rows[2].data.save.otherWorldGear[0].plus,27);
assert.equal(rows[1].data.selected[0],rows[2].data.save.otherWorldGear[0].uid);
g.on('dialog',d=>d.accept());await g.click('[data-stop]');await g.locator('[data-vault-status]').getByText('オフ').waitFor();
assert.equal(await g.evaluate(()=>dummy.loadProfile().otherWorldGear[0].plus),27);
assert.equal((await api('history/'+id)).length,0);console.log('Cloudflare offline, before/after, delete and reload ok');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
