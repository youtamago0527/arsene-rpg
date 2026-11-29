const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const storage = new Map();
const ctx = vm.createContext({
  window: {}, addEventListener() {},
  document: { querySelector: () => ({}), getElementById: () => ({}) },
  localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) }
});
for (const file of ['js/data.js', 'js/game.js']) vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);
const game = Object.create(ctx.window.BattleGame.prototype);
const D = ctx.window.ARSENE_DATA;
game.profile = game.freshProfile();
game.floating = game.updateHUD = () => {};
game.equipmentEffectRate = () => 0;

for (const id of ['mage', 'warrior']) game.profile.jobs[id].level = 40;
game.profile.jobRebirths = { mage: 2, warrior: 1 };
assert(!game.checkCompositeJobUnlocks().includes('runeBlade'));
game.profile.jobRebirths.warrior++;
assert(game.checkCompositeJobUnlocks().includes('runeBlade'));
assert(!game.checkCompositeJobUnlocks().includes('runeBlade'));
for (const id of ['gladiator', 'runeBlade', 'spiritMonk', 'sage']) {
  game.profile.currentJob = id;
  const unlocks = D.jobs[id].passiveUnlocks;
  const eligible = () => Array.from(game.selectablePassives()).filter(p => p.jobId === id).map(p => p.id);
  for (const level of [1, 4, 5, 9, 10, 14, 15]) {
    game.profile.jobs[id].level = level;
    assert.deepEqual(eligible(), Object.entries(unlocks).filter(([lv]) => Number(lv) <= level).map(([, skill]) => skill));
  }
  assert.equal(eligible().length, 4);
  assert.equal(game.activePassives().length, 0);
  game.profile[game.equippedPassiveKey()] = eligible();
  assert.equal(game.activePassives().length, 2);
}
const stats = { maxHp: 200, maxMp: 100, str: 20, mag: 100, agi: 0 };
const fight = (hp, mp) => { game.player = game.freshBattlePlayer(stats, hp, mp); };
function equip(job, ...ids) {
  game.profile.currentJob = job;
  game.profile[game.equippedPassiveKey()] = ids;
}
equip('runeBlade', 'p_bladeRepose', 'p_runeEconomy');
assert.equal(game.attackPowerFor('sword', stats, {}), 50);
game.equippedWeaponType = () => 'staff';
assert(!game.skillEquipmentReady(D.skills.runeWave));
game.equippedWeaponType = () => 'sword';
assert(game.skillEquipmentReady(D.skills.runeWave));
for (const parent of ['mage', 'warrior']) assert(game.jobLearnedActiveSkills('runeBlade').some(s => s.id === D.jobs[parent].signatureSkillId));
assert(game.jobLearnedActiveSkills('runeBlade').some(s => s.id === 'runeWave'));
fight(45, 80);
for (const s of [D.skills.runeEdge, D.skills.runeWave, D.skills.heal]) game.spendSkillMp(s, game.skillMpCost(s));
game.spendSkillMp(D.skills.runeWave, 0);
assert.equal(game.player.swordSkillMpSpent, 7 + 14);
let before = game.player.mp;
assert(game.restoreVictoryPassives());
assert.equal(game.player.mp, before + 5);
assert.equal(game.player.hp, 45);
assert(!game.restoreVictoryPassives());
fight(45, 10);
assert(!game.restoreVictoryPassives());

equip('runeBlade', 'p_criticalFlow');
fight(45, 98);
game.refundMpFromSpell(400, D.skills.attack, false);
assert.equal(game.player.mp, 100);
game.player.mp = 30;
game.refundMpFromSpell(40, D.skills.attack, false);
assert.equal(game.player.mp, 31);
game.refundMpFromSpell(40, D.skills.attack, true);
assert.equal(game.player.mp, 35);
game.refundMpFromSpell(500, D.skills.runeEdge, true);
assert.equal(game.player.mp, 35);

equip('sage', 'p_sageRepose');
fight(30, 7);
assert(game.restoreVictoryPassives());
assert.equal(game.player.hp, 40);
assert.equal(game.player.mp, 7);
assert(!game.restoreVictoryPassives());
game.persistVitals();
game.saveProfile();
game.profile = game.loadProfile();
assert.equal(game.profile.currentVitals.hp, 40);
assert.equal(game.profile.currentVitals.mp, 7);
game.profile.passiveEnhancements.p_sageRepose = 12;
fight(30, 7);
game.restoreVictoryPassives();
assert.equal(game.player.hp, 64);
fight(199, 7);
game.restoreVictoryPassives();
assert.equal(game.player.hp, 200);
fight(0, 7);
assert(!game.restoreVictoryPassives());
assert.equal(game.player.hp, 0);
equip('sage');
fight(30, 7);
assert(!game.restoreVictoryPassives());

equip('phantomThief', 'p_sageRepose', 'p_bladeRepose');
game.profile.passiveEnhancements.p_sageRepose = 95;
game.profile.passiveEnhancements.p_bladeRepose = 75;
fight(199, 99);
game.player.swordSkillMpSpent = 20;
game.restoreVictoryPassives();
assert.equal(game.player.hp, 200);
assert.equal(game.player.mp, 100);

game.profile.passiveEnhancements.p_sageRepose += 10;
game.profile.passiveEnhancements.p_bladeRepose += 10;
fight(199, 99);
game.player.swordSkillMpSpent = 20;
game.restoreVictoryPassives();
assert.equal(game.player.hp, 220);
assert.equal(game.player.mp, 102);
game.persistVitals();
game.profile = game.loadProfile();
let saved = game.storedVitals(stats);
assert.equal(saved.hp, 220);
assert.equal(saved.mp, 102);
for (const hp of [220, 207, 200, 199]) {
  fight(hp, 102);
  game.player.swordSkillMpSpent = 20;
  game.restoreVictoryPassives();
  assert.equal(game.player.hp, hp < 200 ? 220 : hp);
  assert.equal(game.player.mp, 102);
}
fight(199, 100);
game.player.swordSkillMpSpent = 20;
game.restoreVictoryPassives();
assert.equal(game.player.mp, 100);
fight(220, 99);
game.restoreVictoryPassives();
assert.equal(game.player.mp, 99);
fight(220, 99);
game.player.swordSkillMpSpent = 40;
game.restoreVictoryPassives();
assert.equal(game.player.mp, 104);
assert.equal(game.storedVitals(stats, {hp:300, mp:130}).hp, 200);
assert.equal(game.storedVitals(stats, {hp:300, mp:130}).mp, 100);
game.profile.passiveEnhancements.p_sageRepose = 295;
fight(1, 3);
game.restoreVictoryPassives();
assert.equal(game.player.hp, 600);

console.log('Four composite passive pools, sword spending and victory recovery passed');

async function checkCorridorBattles() {
  const node = () => ({style:{}, dataset:{}, remove() {}});
  ctx.document = { addEventListener() {}, createElement: node, body: { appendChild() {} }, querySelector: node };
  ctx.setTimeout = callback => callback();
  vm.runInContext(fs.readFileSync('js/infinite_score.js', 'utf8'), ctx);
  game.profile.passiveEnhancements.p_sageRepose = 105;
  game.profile.infiniteScore = {active:true, floor:1, buffs:{}, lootBag:[], encounterCountOnFloor:0, dungeonGold:0};
  game.battleMode = 'infiniteScore';
  game.prepareBattleInteractionState = () => {};
  game.totalStats = () => stats;
  game.isEffectiveCfg = () => ({enemyScalePerFloor:.16});
  game.isEnemyPoolForFloor = () => ['dummy'];
  game.makeEnemy = () => ({name:'dummy', stats:{maxHp:10}});
  game.isRand = () => .8;
  game.audio = {sfx() {}};
  for (const method of ['endAutoBattle','isClearMapRoom','isRollMonsterArcana','isRollStairs','battleSleep','showResult','isHideDefaultResultMenu','isBagUsed','isBagLimit','closeBattleMenu','cancelAutoPick','resetBattleLog','applySetBattleVisual','isRoomBackground','renderEnemies','applyEquipmentVisual','setLog','flashTitle','showMainCommands','isLog']) game[method] = () => {};
  fight(199, 99);
  game.player.swordSkillMpSpent = 40;
  await game.victory();
  game.profile = game.loadProfile();
  await game.isStartBattle();
  assert.equal(game.player.hp, 220);
  assert.equal(game.player.mp, 104);
  await game.victory();
  await game.isStartBattle();
  assert.equal(game.player.hp, 220);
  assert.equal(game.player.mp, 104);
  game.player.hp = 199;
  await game.victory();
  assert.equal(game.isRun().hp, 220);
  assert.equal(game.isRun().mp, 104);
}
checkCorridorBattles().then(() => console.log('Corridor overheal survived victory, reload and the next encounter.')).catch(err => { console.error(err); process.exitCode = 1; });
