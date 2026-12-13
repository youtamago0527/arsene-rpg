const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
global.window = global;
global.addEventListener = () => {};
for (const file of ['data', 'future_data', 'release_content', 'dungeon6_content', 'game']) require('../js/' + file + '.js');
const d = ARSENE_DATA;
const dungeon = d.dungeons.find(entry => entry.id === 'dungeon6');
const enemies = Object.values(d.enemies).filter(enemy => enemy.dungeonId === dungeon.id);
assert.equal(d.futureContent.releaseFlags.d6Released, true);
assert.equal(enemies.length, 6);
assert.ok(enemies.every(enemy => !enemy.devOnly && !enemy.futureOnly && enemy.exp > 0 && enemy.gold.min > 0));
for (const enemy of enemies) for (const row of enemy.dropTable) assert.ok(d.items[row.itemId] && row.chance > 0);
const guitarId = 'recoveredJuniorGuitar';
const giftId = 'bestFriendGuitar';
assert.ok(!d.futureContent.releaseFlags.d7Released && d.items[giftId].futureOnly);
assert.equal(d.weapons[guitarId].magicAttackPower, 1300);
assert.equal(d.weapons[giftId].magicAttackPower, 1850);
const dropSource = enemies.filter(e => e.dropTable.some(row => row.itemId === guitarId));
assert.deepEqual(dropSource.map(e => e.id), ['d6MidBoss2']);
const guitarDrop = dropSource[0].dropTable.find(row => row.itemId === guitarId);
assert.equal(guitarDrop.chance, .002);
const guitarGame = Object.create(BattleGame.prototype);
guitarGame.profile = guitarGame.freshProfile();
guitarGame.profile.inventory = { [guitarId]: 2, [giftId]: 2 };
guitarGame.profile.gold = 100000;
assert.match(guitarGame.enchantContent(), /強化可能な武器がありません/);
for (const id of [guitarId, giftId]) guitarGame.enchantWeapon(id);
assert.equal(guitarGame.profile.gold, 100000);
assert.deepEqual(guitarGame.profile.inventory, { [guitarId]: 2, [giftId]: 2 });
const rngBeforeDrop = Math.random;
try {
  guitarGame.traitDropRateBonus = () => 0;
  for (const [draw, expected] of [[.00199, true], [.002, false]]) {
    const rolls = dropSource[0].dropTable.map(row => row.itemId === guitarId ? draw : .99);
    Math.random = () => rolls.shift() ?? 0;
    assert.equal(guitarGame.rollDrops(dropSource[0]).some(([id]) => id === guitarId), expected);
  }
} finally { Math.random = rngBeforeDrop; }

const game = Object.create(BattleGame.prototype);
game.currentDungeonId = dungeon.id;
game.battleMode = 'slime';
game.profile = { flags: {}, bossDefeated: {} };
assert.equal(game.isDungeonUnlocked(dungeon.id), false);
game.markBossDefeated('ostina');
assert.equal(game.isDungeonUnlocked(dungeon.id), true);
game.dungeonSelectId = dungeon.id;
game.saveProfile = () => {};
const routePanel = {};
game.renderDungeonSelect(routePanel);
assert.match(routePanel.innerHTML, /data-dungeon-tab="dungeon6"[^>]*><small>D6<\/small>/);
assert.equal(game.dungeonBossEntry(dungeon.id), null);
const d5 = game.getDungeon('dungeon5');
assert.equal(d.enemies.prismMoth.stats.maxHp, 154800);
assert.equal(d.enemies.chromatia.stats.maxHp, 30412800000000);
const stageRates = [60, 1200, 24000, 480000, 9600000, 192000000];
function compare(actual, reference, rate) {
  for (const [stat, value] of Object.entries(reference)) assert.equal(actual[stat], value * rate, stat);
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
    assert.equal(actual.hp, actual.stats.maxHp);
    const rewardRate = [2, 4, 8, 16, 32, 64][i];
    assert.equal(actual.exp, d.enemies[id].exp * rewardRate);
    assert.deepEqual(actual.gold, { min: d.enemies[id].gold.min * rewardRate, max: d.enemies[id].gold.max * rewardRate });
    game.activeFloor = () => d5.floors[0];
    compare(actual.stats, game.makeEnemy(id === 'prismMoth' ? 'venomWeaver' : 'repeatedHunter', 0).stats, stageRates[i]);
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
for (const [bossId, exp, min, max] of [['d6MidBoss1', 9600, 5600, 7000], ['d6MidBoss2', 51200, 29600, 37120], ['chromatia', 358400, 214400, 272000]]) {
  for (const floor of [dungeon.floors[0], dungeon.floors[5]]) {
    game.currentFloorId = floor.id;
    const boss = game.makeEnemy(bossId, 0);
    assert.equal(boss.exp, exp);
    assert.deepEqual(boss.gold, { min, max });
  }
}
compare(game.makeEnemy('chromatia', 0).stats, d.enemies.ostina.stats, stageRates[5]);
for (const [boss, rate, hp, other] of [
  [game.makeEnemy('d6MidBoss1', 0), 20, .35, .60],
  [game.makeEnemy('d6MidBoss2', 0), 8000, .15, .66],
  [d.enemies.d6MidBoss2.form2, 8000, .20, .72],
  [d.enemies.d6MidBoss2.form3, 8000, .25, .78]
]) {
  for (const [stat, base] of Object.entries(d.enemies.ostina.stats)) {
    assert.equal(boss.stats[stat], Math.round(base * 60 * (stat === 'maxHp' ? hp : other)) * rate, stat);
    assert.ok(Number.isSafeInteger(boss.stats[stat]));
  }
}
assert.equal(d.enemies.chromatia.sprite, 'assets/enemy-characters/dungeon6/chromatia.webp');
assert.equal(game.dungeonBossEntry(dungeon.id).key, 'chromatia');
for (const asset of [dungeon.background, dungeon.music, d.enemies.chromatia.music, ...enemies.map(e => e.sprite)]) {
  assert.ok(fs.existsSync(path.join(__dirname, '..', asset)), asset);
}

game.profile.inventory = {};
assert.ok(game.grantChromatiaClear());
assert.ok(!game.grantChromatiaClear());
assert.equal(game.profile.inventory.d6SixlightBrooch, 1);
assert.ok(game.profile.musicScores.chromatic);
assert.ok(game.isJobUnlocked('runeLancer'));
assert.ok(game.isWeaponTypeUnlocked('spear'));
assert.equal(game.profile.inventory.d6RuneSpear, 1);
assert.equal(game.profile.inventory.runeLancerProof, 1);
const cycling = { element: '光' };
for (const expected of ['闇', '火', '氷', '雷', '光']) {
  assert.equal(game.advanceChromaticShift(cycling), false);
  assert.equal(game.advanceChromaticShift(cycling), false);
  assert.ok(game.advanceChromaticShift(cycling));
  assert.equal(cycling.element, expected);
  assert.equal(cycling.weaknesses.length, 1);
}
assert.equal(game.effectiveJobLevelCap(), 100);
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
assert.deepEqual(miretriol.weaknesses, ['音']);
assert.deepEqual(d.enemies.d6MidBoss1.weaknesses, ['雷']);
assert.deepEqual(d.enemies.chromatia.weaknesses, ['闇']);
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
  assert.deepEqual(boss.weaknesses, ['氷']);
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
  assert.deepEqual(boss.weaknesses, ['光']);
  assert.equal(boss.hp, miretriol.form3.stats.maxHp);
  assert.equal(game.miretriolAction(boss), null);
  assert.equal(boss.miretriolUmbrella, true);
  const umbrella = game.miretriolAction(boss);
  assert.equal(umbrella.id, 'umbrella');
  assert.equal(umbrella.unavoidable, true);
  assert.equal(boss.miretriolUmbrella, false);
  assert.equal(game.miretriolAction(boss).id, 'guromadara');
  assert.equal(game.isPendingBossTransform(boss), false);
  assert.deepEqual(tracks.map(decodeURI), forms.map(form => form.music));
}

async function testRuneLancer() {
  const battle = Object.create(BattleGame.prototype);
  battle.profile = battle.freshProfile();
  assert.equal(battle.isJobUnlocked('runeLancer'), false);
  assert.equal(battle.isWeaponTypeUnlocked('spear'), false);
  battle.grantChromatiaClear();
  battle.profile.currentJob = 'runeLancer';
  battle.profile.equipment.rightHand = 'd6RuneSpear';
  assert.equal(battle.basicAttackSkill().id, 'runeSpearThrust');
  assert.ok(!battle.combatSkillList().some(s => s.id === 'fiveRuneStars'));
  battle.profile.jobs.runeLancer = { level: 20, exp: 123 };
  battle.profile.weaponMastery.spear = { level: 12, exp: 34 };
  global.localStorage = { getItem: () => JSON.stringify(battle.profile), setItem() {} };
  battle.profile = battle.loadProfile();
  assert.deepEqual(battle.profile.jobs.runeLancer, { level: 20, exp: 123 });
  assert.deepEqual(battle.profile.weaponMastery.spear, { level: 12, exp: 34 });
  assert.equal(battle.profile.inventory.d6RuneSpear, 1);
  const skills = battle.combatSkillList();
  assert.ok(skills.some(s => s.id === 'fiveRuneStars'));
  assert.equal(skills.filter(s => s.effect?.type === 'runeTransfer').length, 5);
  const element = { classList: { add() {}, remove() {} } };
  global.document = { querySelector: () => element, getElementById: () => element };
  battle.player = { stats: { maxHp: 200, maxMp: 100, str: 120, mag: 100, agi: 10 }, buffs: {}, hp: 50, mp: 30 };
  battle.turn = 1;
  battle.enemies = [{ uid: 'training', name: '標的', label: '', stats: { def: 1, mnd: 1 }, weaknesses: ['闇'], hp: 1000000, alive: true }];
  battle.audio = { sfx() {} };
  for (const fn of ['updateHUD','setLog','floating','flashTitle','magicProjectile','battleSleep','showPlayerHit','attackSwingFx','attackImpactFx','persistVitals']) battle[fn] = () => {};
  battle.rollPlayerAttackOutcome = () => ({ hit: true, critical: false });
  const hits = [];
  const original = battle.damageFor.bind(battle);
  battle.damageFor = (skill, enemy, outcome) => {
    const result = original(skill, enemy, outcome);
    assert.ok(Number.isFinite(result.value) && result.value > 0);
    hits.push([skill.element, result.weak, skill.resonantRate || 0]); return result;
  };
  assert.ok(battle.grantWeaponActionExp(battle.basicAttackSkill(), 0).gain > 0);
  const rng = Math.random;
  try {
    Math.random = () => 0;
    const learned = battle.rollSpark('runeSpearThrust', d.enemies.chromatia);
    assert.equal(learned.weaponType, 'spear');
    assert.ok(battle.profile.learnedWeaponSkills.includes(learned.id));
  } finally { Math.random = rng; }
  await battle.playerAction(d.skills.runeTransfer_dark, 0);
  assert.equal(battle.player.runeElement, 'dark');
  await battle.playerAction(battle.basicAttackSkill(), 0);
  assert.equal(hits[0][0], 'dark');
  assert.equal(battle.player.hp, 56);
  assert.equal(battle.player.mp, 33);
  hits.length = 0;
  await battle.playerAction(d.skills.fiveRuneStars, 0);
  assert.deepEqual(hits.map(h => h[0]), ['fire', 'ice', 'thunder', 'light', 'dark']);
  assert.deepEqual(hits.map(h => h[1]), [false, false, false, false, true]);
  assert.ok(hits.every(h => h[2] === .10));
  assert.equal(battle.player.hp, 62);
  assert.equal(battle.player.mp, 36);
  battle.enemies[0].weaknesses = ['音'];
  await battle.playerAction(d.skills.blazeLance, 0);
  assert.equal(battle.player.hp, 62);
  assert.equal(battle.player.mp, 36);
  battle.profile.equipment.rightHand = 'mageStaff';
  assert.equal(battle.skillEquipmentReady(d.skills.fiveRuneStars), false);
}

testMiretriol().then(testRuneLancer).then(() => console.log('D6 corridors, bosses, saved rewards and Rune Lancer combat OK'));
