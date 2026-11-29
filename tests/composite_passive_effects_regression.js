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
assert.equal(game.player.hp, 50);
fight(199, 7);
game.restoreVictoryPassives();
assert.equal(game.player.hp, 200);
fight(0, 7);
assert(!game.restoreVictoryPassives());
assert.equal(game.player.hp, 0);
equip('sage');
fight(30, 7);
assert(!game.restoreVictoryPassives());
console.log('Four composite passive pools, sword spending and victory recovery passed');
