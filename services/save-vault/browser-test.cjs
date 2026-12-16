const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
const page=await browser.newPage({viewport:{width:1200,height:850}});
page.on('pageerror',e=>console.error(e.message));page.setDefaultTimeout(4500);
await page.goto(process.env.DEMO_URL||'http://127.0.0.1:48171/');
await page.locator('td button').first().click();
await page.locator('#detail select').selectOption({index:1});
await page.getByText(/【帰還時に選択】/).waitFor();
await page.screenshot({path:'/tmp/remix-vault.png',fullPage:true});
await page.getByText('BRAIN ABYSS').click();
await page.locator('td button').first().click();
await page.getByText(/仲間XP|武器/).waitFor();
await page.screenshot({path:'/tmp/abyss-vault.png',fullPage:true});
console.log('admin ok');
const g=await browser.newPage();g.setDefaultTimeout(5000);
g.on('pageerror',e=>console.error(e.message));let rows=[],offline=true;
await g.route('http://127.0.0.1:48172/**',async route=>{
 const req=route.request();
 if(req.url().endsWith('/save')){
   if(offline)return route.abort();
   if(req.method()==='DELETE')return route.fulfill({json:{deleted:true}});
   const data=req.postDataJSON();rows.push(data);return route.fulfill({json:{player:'a'.repeat(24),n:data.n}});
 }
 return route.fulfill({contentType:'text/html',body:'<div class="sys-body"></div>'});
});
await g.goto('http://127.0.0.1:48172/');
for(const name of 'data future_data release_content dungeon6_content d4_extra_enemies equipment_progression otherworld_data infinite_score_data infinite_gear_v2_data infinite_gear_v2 game otherworld infinite_score infinite_relics otherworld_gear infinite_support save_vault'.split(' ')){
 await g.addScriptTag({content:fs.readFileSync('js/'+name+'.js','utf8').replace(/const endpoint = '[^']*';/,"const endpoint = 'http://127.0.0.1:48172/save';")});
}
await g.evaluate(()=>{
 const game=window.dummy=Object.assign(Object.create(BattleGame.prototype),{showResult(){}});
 game.profile=game.freshProfile();game.profile.bossDefeated={zenacad:true,myrthi:true,seripes:true,astact:true,ostina:true,chromatia:true};
 game.saveProfile();window.saveVault.mount(game,document.body);
});
assert.equal(await g.evaluate(()=>localStorage.getItem('remix.vault.v1')),null);
await g.click('[data-sync]');await g.getByText(/自動再試行/).waitFor();
await g.evaluate(()=>{
 const game=window.dummy,w=game.owgGenerate({part:'sword',floor:55,rarity:3});w.plus=27;
 const card={id:'return'},r=game.profile.infiniteScore={active:true,lootBag:[w],floor:55,equipment:{rightHand:w.uid},pendingCards:[card]};
 if(!game.isReturnRun([w.uid],r,card))throw Error('RETURN failed');
});
offline=false;await g.evaluate(()=>window.dispatchEvent(new Event('online')));
await g.getByText(/同期済み/).waitFor();
assert.deepEqual(rows.map(x=>x.kind),['manual','before','return']);
assert.deepEqual(rows[0].summary.cleared,Array(6).fill(true));
assert.equal(rows[2].data.save.otherWorldGear[0].plus,27);
assert.equal(rows[1].data.selected[0],rows[2].data.save.otherWorldGear[0].uid);
g.on('dialog',d=>d.accept());await g.click('[data-stop]');await g.locator('[data-vault-status]').getByText('オフ').waitFor();
assert.equal(await g.evaluate(()=>dummy.loadProfile().otherWorldGear[0].plus),27);
console.log('offline, before/after, delete and reload ok');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
