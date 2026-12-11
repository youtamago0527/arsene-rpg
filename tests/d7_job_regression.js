const assert = require('node:assert/strict');
global.window = global;
global.addEventListener = () => {};
for (const file of ['data', 'future_data', 'release_content', 'dungeon6_content', 'dungeon7_content', 'game', 'dungeon7_job']) {
  require('../js/' + file + '.js');
}
const d = ARSENE_DATA;
const game = Object.create(BattleGame.prototype);
game.profile = game.freshProfile();
const sword = 'd7RequiemGreatsword';
assert.equal(game.grantD7Job(), false);
assert.equal(game.isJobUnlocked('darkKnight'), false);
assert.doesNotMatch(game.jobListHtml(false, game.profile.currentJob), /data-job-detail="darkKnight"/);
assert.equal(game.isWeaponTypeUnlocked('greatsword'), false);
const oldD6Save = JSON.stringify({ ...game.profile, bossDefeated: { chromatia: true } });
global.localStorage = { getItem: () => oldD6Save, setItem() {} };
game.profile = game.loadProfile();
assert.equal(game.isJobUnlocked('runeLancer'), true);
assert.equal(game.isJobUnlocked('darkKnight'), false);
assert.ok(!game.profile.inventory[sword]);
game.profile.bossDefeated.eclaim = true;
assert.equal(game.grantD7Job(), true);
assert.equal(game.isJobUnlocked('darkKnight'), true);
assert.match(game.jobListHtml(false, game.profile.currentJob), /data-job-detail="darkKnight"/);
assert.equal(game.isWeaponTypeUnlocked('greatsword'), true);
assert.equal(game.profile.inventory[sword], 1);
assert.equal(game.profile.inventory.darkKnightProof, 1);
assert.equal(game.grantD7Job(), false);
game.profile.jobs.darkKnight = { level: 20, exp: 123 };
game.profile.weaponMastery.greatsword = { level: 10, exp: 99 };
game.profile.currentJob = 'darkKnight';
game.profile.equipment.rightHand = sword;
game.grantJobPassives('darkKnight', 20);
const saved = JSON.stringify(game.profile);
global.localStorage = { getItem: () => saved, setItem() {} };
game.profile = game.loadProfile();
assert.deepEqual(game.profile.jobs.darkKnight, { level: 20, exp: 123 });
assert.deepEqual(game.profile.weaponMastery.greatsword, { level: 10, exp: 99 });
assert.equal(game.profile.currentJob, 'darkKnight');
assert.equal(game.profile.equipment.rightHand, sword);
assert.equal(game.profile.inventory[sword], 1);
game.profile.inventory[sword] = 0;
assert.equal(game.grantD7Job(), false);
assert.equal(game.profile.inventory[sword], 0);
game.profile.inventory[sword] = 1;
assert.equal(game.isTwoHandedWeapon(sword), true);
assert.equal(game.basicAttackSkill().id, 'greatswordCleave');
assert.ok(game.combatSkillList().some(skill => skill.id === 'darkness'));

async function testCombat() {
  const element = { classList: { add() {}, remove() {} } };
  global.document = { querySelector: () => element, getElementById: () => element };
  game.player = { stats: { maxHp: 200, maxMp: 100, str: 120, agi: 10 }, hp: 200, mp: 100, buffs: {} };
  game.turn = 1;
  const enemy = { uid: 'test', name: '標的', label: '', stats: { def: 85, mnd: 1, maxHp: 100000 },
    hp: 100000, alive: true };
  game.enemies = [enemy];
  game.audio = { sfx() {} };
  for (const fn of ['updateHUD', 'setLog', 'floating', 'flashTitle', 'battleSleep', 'showPlayerHit',
    'attackSwingFx', 'attackImpactFx', 'persistVitals', 'queueGrowthBubble']) game[fn] = () => {};
  const action = d.skills.darkness;
  assert.equal(game.skillHpCost(action), 40);
  assert.match(game.skillCostLabel(action), /HP 20%.*MP 18/);
  assert.ok(game.rollPlayerAttackOutcome(action, enemy).hit);
  const random = Math.random;
  Math.random = () => .5;
  try {
    const expected = game.damageFor(action, enemy, { critical: false });
    assert.ok(Number.isFinite(expected.value) && expected.value > 0);
    await game.playerAction(action, 0);
    assert.equal(enemy.hp, 100000 - expected.value);
    const healing = Math.min(40, game.receivedHealAmount(expected.value * .03));
    assert.equal(game.player.hp, 160 + healing);
    game.player.hp = 40;
    const remaining = enemy.hp;
    assert.equal(game.canPaySkillCosts(action), false);
    await game.playerAction(action, 0);
    assert.equal(enemy.hp, remaining);
    assert.equal(game.player.hp, 40);
    game.player.hp = 41;
    assert.equal(game.canPaySkillCosts(action), true);
    assert.ok(game.grantWeaponActionExp(game.basicAttackSkill(), 0).gain > 0);
    Math.random = () => 0;
    const chain = ['greatswordCleave', 'heavyRend', 'bloodCross', 'abyssBreaker', 'executionerFall'];
    for (let i = 1; i < chain.length; i++) {
      assert.equal(game.rollSpark(chain[i - 1], { ...enemy, sparkLevel: 80 }).id, chain[i]);
    }
    game.profile.equipment.rightHand = 'mageStaff';
    assert.equal(game.skillEquipmentReady(action), false);
  } finally { Math.random = random; }
}
testCombat().then(() => console.log('D7 Dark Knight rewards, persistence, greatsword mastery and combat OK'));
