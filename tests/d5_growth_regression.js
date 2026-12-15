const assert = require('node:assert/strict');
global.window = global;
global.addEventListener = () => {};
for (const file of ['data','future_data','release_content','dungeon6_content','d4_extra_enemies','equipment_progression','game']) require('../js/' + file + '.js');
const D = ARSENE_DATA;
const game = Object.assign(Object.create(BattleGame.prototype), {
  saveProfile(){}, renderMenuSummary(){}, renderMenuPanel(){}, audio:{sfx(){}}
});
game.profile = game.freshProfile();
const bow = 'ostina_bow', eq = {rightHand:bow};
game.profile.weaponEnchants = {[bow]:3};
const old = JSON.stringify(game.profile);
for (let run=0;run<2;run++) {
  game.profile = JSON.parse(old);
  assert.equal(game.equipmentBonuses(eq).dex,78);
  assert.equal(game.equipmentCombatStats(eq).attackPower,2015);
  assert.match(game.bonusText(bow), /2015/);
  assert.match(game.enchantGainHTML(D.weapons[bow],3), /2945/);
  assert.equal(JSON.stringify(game.profile),old);
}
for(const id of [bow,'d5HunterBow','d6PrismStaff','d6RuneSpear']) {
  for(const [lv,m] of [[0,1],[1,1.75],[3,3.25],[4,4.75],[10,13.75]]) assert.equal(game.enchantPowerMultiplier(lv,id),m,id);
}
for(const id of ['d5VenomVest','recoveredJuniorGuitar','bestFriendGuitar',Object.keys(D.weapons).find(k=>D.weapons[k].dungeonId==='dungeon4')]) {
  assert.ok(id);
  assert.equal(game.enchantPowerMultiplier(4,id),1.75);
}
const p=game.profile=game.freshProfile();
p.currentJob='warrior';
p.flags.rebirthUnlocked=true;
p.inventory.rebirthArcana=100;
for(let n=0;n<=100;n++){
  game.grantJobExp(1e8);
  assert.equal(p.jobs.warrior.level,20);
  const str=game.jobStatBonuses().str;
  assert.equal(game.passiveEnhancementRank('p_might'),n);
  assert.equal(game.passiveRate(D.skills.p_might),Number((.05+.02*n).toFixed(4)));
  assert.equal(game.passiveRate(D.skills.p_adept),Math.min(.50,Number((.20+.06*n).toFixed(4))));
  assert.equal(game.reinforceJobPassives('warrior',20).length,0);
  if([0,1,10,50,100].includes(n)) console.log(n,str,game.rebirthGrowthMultiplier('warrior'),game.passiveRate(D.skills.p_might));
  if(n===100) break;
  assert.ok(game.doRebirth('warrior').ok);
  assert.equal(game.jobStatBonuses().str,Math.floor(str*.20));
  assert.equal(game.passiveEnhancementRank('p_might'),n);
  assert.equal(game.passiveEnhancementRank('p_adept'),n+1);
}
const h=game.profile=game.freshProfile();
h.currentJob='hunter';
h.jobs.hunter={level:1,exp:0};
h.unlockedJobs.push('hunter');
h.flags.rebirthUnlocked=true;
h.inventory.rebirthArcana=1;
h.equipment.rightHand=bow;
game.turn=3;
game.player={stats:{dex:10,luk:10},buffs:{}};
const target={stats:{agi:90},defDownUntil:3};
const skill={kind:'physical',weaponType:'bow'};
for (let n=0;n<=1;n++) {
  game.grantJobExp(1e8);
  const test = enemy=>game.rollPlayerAttackOutcome(skill,enemy);
  const oldRandom=Math.random;
  Math.random=()=>.999;
  try {
    const plain=test({...target,defDownUntil:2}), weak=test(target);
    const bonus=.1+n*.02;
    assert.ok(Math.abs(weak.hitChance-plain.hitChance-bonus)<1e-8);
    assert.ok(Math.abs(weak.criticalChance-plain.criticalChance-bonus)<1e-8);
    assert.equal(game.hitChanceAgainst(target,game.player.stats,skill),weak.hitChance);
    assert.equal(test({...target,bindTurns:1}).hitChance,weak.hitChance);
    assert.equal(game.rollPlayerAttackOutcome({kind:'neutral'},target).criticalChance,0);
  } finally {Math.random=oldRandom;}
  if(!n) assert.ok(game.doRebirth('hunter').ok);
}
console.log('weapon, rebirth and hunter battle checks passed');
// Exercise the same progression path with a pair of parent jobs, without unlocking future content.
const composite='pairFixture';
D.jobs[composite]={id:composite,parentJobs:['warrior','guardian']};
D.growthBalance.jobGrowthPerLevel[composite]={str:2,vit:3,mnd:1};
game.profile=game.freshProfile();
assert.deepEqual(game.applyJobLevelGrowth(composite,1),{str:6,vit:9,mnd:3});
assert.equal(game.applyJobLevelGrowth('warrior',1).str,2);
game.profile.jobRebirths[composite]=2;
assert.deepEqual(game.applyJobLevelGrowth(composite,10),{str:72,vit:108,mnd:36});
game.profile=game.freshProfile();
game.profile.currentJob='warrior';
game.currentDungeonId='dungeon5';
game.isRun=()=>null;
const boss=D.enemies.ostina;
const snapshot=JSON.stringify(boss);
game.player={stats:{dex:400,luk:0},buffs:{}};
const neutral={kind:'neutral',weaponType:'sword'};
const check=expected=>{
  const rolled=game.rollPlayerAttackOutcome(neutral,boss);
  assert.ok(Math.abs(rolled.hitChance-expected)<1e-9,JSON.stringify(rolled));
  assert.equal(rolled.hitChance,game.hitChanceAgainst(boss,game.player.stats,neutral));
};
check(.9875);
for(const enemy of Object.values(D.enemies)){
  if(!enemy.stats)continue;
  assert.equal(game.combatAgi(game.enemyEvasionStats(enemy)),game.combatAgi(enemy.stats)*(enemy.dungeonId==='dungeon5'?.5:1));
}
game.owRun={};check(.05);game.owRun=null;
game.isRun=()=>({active:true});check(.05);game.isRun=()=>null;
game.currentDungeonId='dungeon6';check(.05);
assert.equal(JSON.stringify(boss),snapshot);
console.log('D5 player accuracy, isolation and hidden job growth passed');
// Loading the same save repeatedly must not apply a second upgrade.
const save=game.freshProfile();
save.inventory[bow]=2;
save.weaponEnchants={[bow]:3};
save.equipment.rightHand=bow;
save.jobRebirths.warrior=10;
save.jobGrowthGained.warrior={str:93};
save.passiveEnhancements.p_might=10;
save.passiveEnhancedAtRebirth.p_might=10;
save.flags.rebirthUnlocked=true;
let stored=JSON.stringify(save);
global.localStorage={getItem(){return stored}};
for(let i=0;i<2;i++){
  game.profile=game.loadProfile();
  assert.equal(game.profile.weaponEnchants[bow],3);
  assert.equal(game.equipmentBonuses(eq).dex,78);
  assert.equal(game.jobStatBonuses('warrior').str,93);
  assert.equal(game.passiveRate(D.skills.p_might),.25);
  stored=JSON.stringify(game.profile);
}
