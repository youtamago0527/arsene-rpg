const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const window = {};
const document = { addEventListener() {}, getElementById() { return null; } };
const context = vm.createContext({ window, document, addEventListener() {} });
for (const file of ['data.js', 'future_data.js', 'release_content.js', 'game.js', 'job_level30.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), context, { filename: file });
}

const D = window.ARSENE_DATA;
const jobIds = ['warrior', 'martialArtist', 'mage', 'priest', 'magicKnight', 'guardian', 'dualBlade', 'ronin', 'hunter'];
const game = Object.create(window.BattleGame.prototype);
game.profile = {
  currentJob: 'warrior', jobMastered: ['warrior'], jobRebirths: { warrior: 2 },
  jobs: { warrior: { level: 20 } }, unlockedJobs: jobIds, equipment: { rightHand: D.player.equipment.rightHand }
};
game.floating = () => {};
game.persistVitals = () => {};
game.equippedWeaponType = () => 'sword';
game.usesBareFists = () => true;
game.equipmentEffectRate = () => 0;
game.rollStaccatoCounter = () => {};
const idFor = job => D.jobs[job].passiveUnlocks[30];

for (const jobId of jobIds) {
  const ability = D.skills[idFor(jobId)];
  assert.equal(ability?.jobId, jobId);
  assert.equal(ability.unlockJobLevel, 30);
}
assert.equal(D.jobs.phantomThief.passiveUnlocks?.[30], undefined);
const warriorAbility = idFor('warrior');
assert.equal(game.jobAbilityLearned('warrior', warriorAbility, 30), false);
assert(!game.grantJobPassives('warrior', 29).some(skill => skill.id === warriorAbility));
game.profile.jobs.warrior.level = 30;
game.syncSkillUnlocks();
game.profile.jobs.warrior.level = 1;
game.profile = JSON.parse(JSON.stringify(game.profile));
assert.equal(game.jobAbilityLearned('warrior', warriorAbility, 30), true);
assert.equal(game.profile.passiveEnhancements[warriorAbility], undefined);
game.profile.currentJob = 'phantomThief';
game.profile.ptPassiveSlots = [warriorAbility, null];
assert.equal(game.activePassiveByType('heavyHitMp')?.id, warriorAbility);
game.profile.ptPassiveSlots = [];
game.profile.jobs.mage = { level: 30 };
assert(game.grantJobPassives('mage', 30).some(skill => skill.id === idFor('mage')));

const reset = jobId => {
  game.profile.currentJob = jobId;
  game.profile.jobs[jobId] = { level: 30 };
  game.turn = 1;
  game.player = { hp: 50, mp: 10, stats: { maxHp: 100, maxMp: 100 }, buffs: {} };
};
const physical = { kind: 'physical', id: 'attack' };
const magic = { kind: 'magical', id: 'spell' };
const fist = { kind: 'weapon', weaponType: 'martial', id: 'martialStrike' };
const target = { hp: 80, stats: { maxHp: 100 } };
const hit = { value: 20, critical: false };

reset('warrior');
game.job30ReceiveDamage(19);
assert.equal(game.player.mp, 10);
game.job30ReceiveDamage(20);
game.job30ReceiveDamage(20);
assert.equal(game.player.mp, 15);
game.turn += 1;
game.job30ReceiveDamage(20);
assert.equal(game.player.mp, 20);

reset('martialArtist');
game.job30Hit(target, fist, hit);
assert.equal(game.player.hp, 50);
for (let i = 0; i < 2; i++) game.job30Hit(target, fist, { ...hit, critical: true });
assert.equal(game.player.hp, 54);

reset('mage');
game.player.mp = 31;
game.job30Hit(target, magic, hit);
assert.equal(game.player.mp, 31);
game.player.mp = 30;
game.job30Hit(target, magic, hit);
game.job30Hit(target, magic, hit);
assert.equal(game.player.mp, 36);

reset('priest');
assert.equal(game.job30HealMultiplier(), 1.25);
game.player.hp = 51;
assert.equal(game.job30HealMultiplier(), 1);

reset('magicKnight');
assert.equal(game.job30DamageMultiplier(physical), 1);
game.job30Hit(target, physical, hit);
assert.equal(game.job30DamageMultiplier(magic), 1);
game.turn += 1;
assert.equal(game.job30DamageMultiplier(physical), 1);
assert.equal(game.job30DamageMultiplier(magic), 1.15);
game.job30Hit(target, magic, hit);
assert.equal(game.job30DamageMultiplier(magic), 1.15);
game.turn += 1;
assert.equal(game.job30DamageMultiplier(magic), 1);
assert.equal(game.job30DamageMultiplier(physical), 1.15);

reset('guardian');
const shield = D.skills.shieldStrike;
game.player.buffs.guardUntil = game.turn;
game.job30ReceiveDamage(0);
assert.equal(game.job30PrepareSkill(shield), shield);
game.job30ReceiveDamage(1);
game.turn += 1;
assert.equal(game.job30PrepareSkill(physical), physical);
assert.equal(game.job30DamageMultiplier(game.job30PrepareSkill(shield)), 1.20);
assert.equal(game.job30PrepareSkill(shield), shield);

reset('dualBlade');
game.job30Hit(target, physical, hit);
assert.equal(game.player.mp, 10);
game.job30Hit(target, { id: 'offHandStrike' }, hit);
game.job30Hit(target, { id: 'offHandStrike' }, hit);
assert.equal(game.player.mp, 14);

reset('ronin');
const knife = D.skills.quickDraw;
game.triggerEvade('player', target, physical);
assert.equal(game.skillMpCost(knife), knife.mp);
game.triggerEvade(target, 'player', physical);
assert.equal(game.skillMpCost(knife), knife.mp - 2);
assert.equal(game.skillMpCost({ ...knife, mp: 1 }), 1);
assert.equal(game.skillMpCost({ id: 'sword', source: 'weapon', weaponType: 'sword', mp: 7 }), 7);

reset('hunter');
game.job30Hit(target, physical, hit);
assert.equal(game.player.mp, 10);
game.job30Hit({ ...target, hp: 35 }, physical, hit);
game.job30Hit({ ...target, bindTurns: 1 }, physical, hit);
assert.equal(game.player.mp, 15);
game.turn += 1;
game.job30Hit({ ...target, defDownUntil: 1 }, physical, hit);
assert.equal(game.player.mp, 15);
game.job30Hit({ ...target, defDownUntil: 2 }, physical, hit);
assert.equal(game.player.mp, 20);

console.log('Lv30 job passive regression: ok');
