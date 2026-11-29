const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const el = { classList: { add() {}, remove() {} } };
const storage = new Map();
const ctx = vm.createContext({
  window: {}, addEventListener() {}, document: { querySelector: () => el, getElementById: () => el },
  localStorage: {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v)}
});
for (const file of ['js/data.js','js/game.js']) vm.runInContext(fs.readFileSync(file,'utf8'), ctx);
const game = Object.create(ctx.window.BattleGame.prototype);
const D = ctx.window.ARSENE_DATA;
game.profile = game.freshProfile();
assert.equal(game.helpUnlocked('sage'), false);
const parents = ['martialArtist','priest','mage'];
for (const id of parents) {
  game.profile.jobs[id].level = 40;
  game.profile.jobRebirths[id] = id === 'priest' ? 1 : 2;
}
assert.equal(game.checkCompositeJobUnlocks().length, 0);
game.profile.jobs.priest.level = 1;
game.profile.jobRebirths.priest = 2;
assert.deepEqual(Array.from(game.checkCompositeJobUnlocks()).sort(), ['sage','spiritMonk']);
assert.equal(game.checkCompositeJobUnlocks().length, 0);
for (const [id, skill] of [['spiritMonk','lotusPalm'],['sage','astralHalo']]) {
  game.profile.currentJob = id;
  assert(game.helpUnlocked(id));
  assert.equal(game.passiveSlotCount(), 2);
  const acts = game.jobLearnedActiveSkills(id).map(s => s.id);
  assert(acts.includes(skill));
  for (const parent of D.jobs[id].parentJobs) assert(acts.includes(D.jobs[parent].signatureSkillId));
  assert(game.selectablePassives().every(s => [id, ...D.jobs[id].parentJobs].includes(s.jobId)));
  assert.equal(game.equippedPassiveKey(), id + 'PassiveSlots');
  game.profile.jobs[id] = {level:12, exp:7};
}
game.saveProfile();
game.profile = game.loadProfile();
assert.equal(game.profile.jobs.sage.level, 12);
assert.equal(game.profile.jobs.spiritMonk.exp, 7);
assert.equal(game.profile.currentJob,'sage');
assert.equal(game.checkCompositeJobUnlocks().length,0);
assert(game.helpUnlocked('sage'));
game.player = {hp:20,stats:{maxHp:200,mnd:10},buffs:{}};
for (const name of ['flashTitle','battleSleep','floating','setLog','persistVitals','updateHUD']) game[name] = () => {};
game.traitHealMult = () => 1;
game.passiveEffectRate = game.equipmentEffectRate = () => 0;
game.audio = {sfx(){}};
async function checkCombat() {
  game.profile.currentJob = 'spiritMonk';
  game.turn = 1;
  game.equippedWeaponType = () => 'martial';
  game.equippedWeapon = () => ({name:'拳'});
  game.enemies = [{uid:'dummy', name:'標的', alive:true, hp:100, stats:{maxHp:100}}];
  for (const method of ['clearTargets','keepAutoControlVisible','beginPlayerTurn','triggerEvade','comboDanceHit','comboDanceMiss','applySkillDebuff','recordSeripesHit']) game[method] = () => {};
  game.enemyOnlyTurn = async () => { game.turn++; game.locked = false; };
  game.damageFor = () => ({value:1,critical:false});
  let hit = true;
  game.rollPlayerAttackOutcome = () => ({hit});
  await game.playerAttack(D.skills.martialStrike,0);
  assert.equal(game.player.hp,20);
  await game.guardAction();
  await game.playerAttack({...D.skills.lotusPalm,hits:3},0);
  assert.equal(game.player.hp,24);
  await game.playerAttack(D.skills.martialStrike,0);
  assert.equal(game.player.hp,24);
  await game.guardAction();
  hit = false;
  await game.playerAttack(D.skills.martialStrike,0);
  hit = true;
  await game.playerAttack(D.skills.martialStrike,0);
  assert.equal(game.player.hp,24);
  await game.guardAction();
  await game.playerAttack(D.skills.heal,-1);
  const afterHeal = game.player.hp;
  await game.playerAttack(D.skills.lotusPalm,0);
  assert.equal(game.player.hp,afterHeal);
  game.player.hp = 199;
  await game.guardAction();
  await game.playerAttack(D.skills.martialStrike,0);
  assert.equal(game.player.hp,200);
  game.profile.currentJob = 'sage';
  game.player.hp = 0;
  game.primeEchoHealing(D.skills.astralHalo,0);
  game.primeEchoHealing(D.skills.attack,12);
  assert(!game.player.buffs.echoHealing);
  game.primeEchoHealing(D.skills.astralHalo,12);
  game.primeEchoHealing(D.skills.astralHalo,12);
  await game.applySelfSkill(D.skills.heal);
  assert.equal(game.player.hp,65);
  await game.applySelfSkill(D.skills.heal);
  assert.equal(game.player.hp,115);
}
checkCombat().then(() => console.log('Composite healer jobs: ok')).catch(err => { console.error(err); process.exitCode=1; });
