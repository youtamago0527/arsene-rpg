const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
global.window = global;
global.addEventListener = () => {};
for (const file of ['data', 'future_data', 'release_content', 'dungeon6_content', 'game']) require('../js/' + file + '.js');
const d = ARSENE_DATA;
const { dungeon, enemies } = d.futureContent.dungeon6;
assert.equal(d.futureContent.releaseFlags.d6Released, false);
assert.ok(!d.dungeons.includes(dungeon));
for (const enemy of enemies) {
  assert.ok(!d.enemies[enemy.id]);
  d.enemies[enemy.id] = enemy;
}
d.dungeons.push(dungeon);
const game = Object.create(BattleGame.prototype);
game.currentDungeonId = dungeon.id;
game.battleMode = 'slime';
game.profile = { flags: {}, bossDefeated: {} };
const d5 = game.getDungeon('dungeon5');
function compare(actual, reference) {
  for (const [stat, value] of Object.entries(reference)) assert.equal(actual[stat], value * 30, stat);
}
assert.deepEqual(dungeon.floors.map(f => f.element), ['火', '水', '風', '土', '雷', '光']);
assert.deepEqual(dungeon.midBossGates.map(g => g.afterFloor), [2, 4]);
const ids = new Set();
for (const [i, floor] of dungeon.floors.entries()) {
  assert.ok(game.isFloorUnlocked(floor.id));
  game.currentFloorId = floor.id;
  for (const {id} of floor.encounterProgression[0].pool) {
    ids.add(id);
    const actual = game.makeEnemy(id, 0);
    assert.equal(actual.element, floor.element);
    assert.deepEqual(actual.weaknesses, floor.weaknesses);
    game.activeFloor = () => d5.floors[Math.floor(i / 2)];
    compare(actual.stats, game.makeEnemy(id === 'prismMoth' ? 'venomWeaver' : 'repeatedHunter', 0).stats);
    delete game.activeFloor;
  }
  for (let n = 0; n < 9; n++) game.recordFloorWin(floor.id);
  assert.equal(game.checkpointState().saved, 0);
  assert.equal(game.profile.flags.floorWins?.[floor.id], undefined);
  const reload = Object.assign(Object.create(BattleGame.prototype), {profile: JSON.parse(JSON.stringify(game.profile))});
  assert.equal(reload.floorWins(floor.id), 0);
  assert.equal(game.rollbackToCheckpoint().nextBattle, 1);
  assert.equal(game.floorWins(floor.id), 0);
  for (let n = 0; n < 10; n++) game.recordFloorWin(floor.id);
  assert.equal(game.profile.flags.floorWins[floor.id], 10);
  assert.ok(game.isFloorCleared(floor.id));
  const gate = dungeon.midBossGates.find(g => g.afterFloor === i + 1);
  if (gate) {
    assert.ok(!game.isFloorUnlocked(dungeon.floors[i + 1].id));
    assert.equal(d.enemies[gate.enemyId].bossRank, 'midBoss');
    assert.equal(game.dungeonMidBossEntry(dungeon.id).key, gate.enemyId);
    game.markBossDefeated(gate.enemyId);
  }
}
assert.deepEqual([...ids].sort(), ['astralSurveyor', 'mirrorHound', 'prismMoth']);
assert.notEqual(d.enemies.astralSurveyor.kind, 'boss');
compare(d.enemies.chromatia.stats, d.enemies.ostina.stats);
assert.equal(d.enemies.chromatia.sprite, 'assets/enemy-characters/dungeon6/chromatia.webp');
assert.equal(game.dungeonBossEntry(dungeon.id).key, 'chromatia');
for (const asset of [dungeon.background, dungeon.music, d.enemies.chromatia.music, ...enemies.map(e => e.sprite)]) {
  assert.ok(fs.existsSync(path.join(__dirname, '..', asset)), asset);
}

const bosses = [d.enemies.d6MidBoss1, d.enemies.d6MidBoss2, d.enemies.chromatia];
const backgrounds = [dungeon.background, ...bosses.map(boss => boss.background)];
assert.equal(new Set(backgrounds).size, 4);
for (const boss of bosses) {
  for (const asset of [boss.background, boss.music]) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', asset)), asset);
  }
}
const battlefield = { dataset: {}, style: {} };
global.document = { querySelector: selector => selector === '#battlefield' ? battlefield : null };
for (const boss of bosses) {
  game.applyDungeonBackground(boss.background);
  assert.ok(battlefield.style.backgroundImage.includes(boss.background));
}
game.applyDungeonBackground();
assert.ok(battlefield.style.backgroundImage.includes(dungeon.background));
delete global.document;

const miretriol = d.enemies.d6MidBoss2;
assert.equal(miretriol.name, 'ミレトリオル');
assert.equal(miretriol.kind, 'boss');
const guitars = ['parentGiftGuitar', 'splurgeGuitar', 'memberGiftGuitar', 'recoveredJuniorGuitar', 'bestFriendGuitar'];
assert.deepEqual(guitars.map(id => d.weapons[id].magicAttackPower), [205, 620, 900, 1300, 1850]);
assert.equal(d.items.bestFriendGuitar.name, '《親友に作ってもらったギター》');
assert.equal(d.items.bestFriendGuitar.futureOnly, true);
assert.equal(d.guitarSeries.entries.find(row => row.itemId === 'bestFriendGuitar').dropEnemyId, null);
assert.deepEqual(miretriol.dropTable, [{itemId: 'recoveredJuniorGuitar', chance: d.guitarSeries.policy.defaultDropChance}]);
assert.deepEqual(d.enemies.d6MidBoss1.dropTable, []);
const guitarOwner = Object.create(BattleGame.prototype);
guitarOwner.profile = { inventory: Object.fromEntries(guitars.map(id => [id, 2])), gold: 100000 };
assert.match(guitarOwner.enchantContent(), /強化可能な武器がありません/);
for (const id of guitars) guitarOwner.enchantWeapon(id);
assert.equal(guitarOwner.profile.gold, 100000);
assert.ok(Object.values(guitarOwner.profile.inventory).every(count => count === 2));

assert.deepEqual(Object.values(miretriol.attacks).map(action => action.name), [
  'vulgar', 'glitter haze', 'グロマダラ', 'NO insider', 'アンブレラ'
]);
const forms = [miretriol, miretriol.form2, miretriol.form3];
assert.equal(new Set(forms.map(form => form.music)).size, 3);
assert.ok(forms[0].stats.maxHp < forms[1].stats.maxHp && forms[1].stats.maxHp < forms[2].stats.maxHp);
assert.ok(forms.reduce((sum, form) => sum + form.stats.maxHp, 0) < d.enemies.chromatia.stats.maxHp);
for (const { sprite, music } of forms) {
  assert.ok(fs.existsSync(path.join(__dirname, '..', sprite)), sprite);
  assert.ok(fs.existsSync(path.join(__dirname, '..', music)), music);
}

async function testMiretriol() {
  const tracks = [];
  game.battleMode = miretriol.id;
  game.player = { hp: 1000, stats: { maxHp: 1000 }, buffs: {} };
  game.turn = 10;
  game.flashTitle = game.setLog = game.renderEnemies = game.updateHUD = game.showMainCommands = () => {};
  game.battleSleep = async () => {};
  game.audio = { playTrack: name => tracks.push(name) };
  const boss = { ...miretriol, hp: miretriol.stats.maxHp, alive: true };
  game.playBossMusic(boss.id);
  assert.equal(game.miretriolAction(boss).id, 'vulgar');
  assert.equal(game.miretriolAction(boss).id, 'glitterHaze');
  assert.equal(boss.mdefBuffUntil, 11);

  boss.hp = 0; boss.alive = false; boss.rolledDrops = [];
  assert.equal(game.isPendingBossTransform(boss), true);
  await game.transformPendingBoss(boss);
  assert.equal(boss.form, 2);
  assert.equal(boss.alive, true);
  assert.equal(boss.hp, miretriol.form2.stats.maxHp);
  assert.equal(boss.rolledDrops, null);
  assert.equal(boss.mdefBuffUntil, 0);
  assert.equal(game.miretriolAction(boss), null);
  game.recordMiretriolHit(boss, { damageType: 'physical' }, 5000);
  assert.equal(boss.miretriolMirror, 0);
  assert.equal(game.miretriolAction(boss).id, 'guromadara');
  assert.equal(game.miretriolAction(boss), null);
  game.recordMiretriolHit(boss, { kind: 'magical' }, 5000);
  game.recordMiretriolHit(boss, { kind: 'magical' }, 30);
  assert.equal(boss.miretriolMirror, 5000);
  const reflected = game.miretriolAction(boss);
  assert.equal(reflected.id, 'noInsider');
  assert.equal(reflected.extraDamage, 150);
  assert.equal(boss.miretriolMirror, null);

  boss.hp = 0; boss.alive = false;
  assert.equal(game.isPendingBossTransform(boss), true);
  await game.transformPendingBoss(boss);
  assert.equal(boss.form, 3);
  assert.equal(boss.hp, miretriol.form3.stats.maxHp);
  assert.equal(game.miretriolAction(boss), null);
  assert.equal(boss.miretriolUmbrella, true);
  const umbrella = game.miretriolAction(boss);
  assert.equal(umbrella.id, 'umbrella');
  assert.equal(umbrella.unavoidable, true);
  assert.equal(boss.miretriolUmbrella, false);
  assert.equal(game.miretriolAction(boss).id, 'guromadara');
  assert.equal(game.isPendingBossTransform(boss), false);
  game.traitDropRateBonus = () => 0;
  const originalRandom = Math.random;
  try {
    Math.random = () => 0;
    assert.deepEqual(game.rollDrops(boss), [['recoveredJuniorGuitar', 1]]);
    Math.random = () => d.guitarSeries.policy.defaultDropChance;
    assert.deepEqual(game.rollDrops(boss), []);
  } finally {
    Math.random = originalRandom;
  }
  assert.deepEqual(tracks.map(decodeURI), forms.map(form => form.music));
}

testMiretriol().then(() => console.log('D6: six corridors, both gates and Miretriol three-form battle OK'));
