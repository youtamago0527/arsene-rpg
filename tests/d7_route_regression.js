const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
global.window = global;
global.addEventListener = () => {};
const node = { classList: { add() {}, remove() {} } };
global.document = { querySelector: () => node, getElementById: () => node };
for (const name of ['data', 'future_data', 'release_content', 'dungeon6_content', 'dungeon7_content', 'game', 'dungeon7_job']) {
  require('../js/' + name + '.js');
}
const data = ARSENE_DATA;
const g = Object.create(BattleGame.prototype);
g.profile = g.freshProfile();
const id = 'dungeon7', bossId = 'eclaim';
const dungeon = g.getDungeon(id);
assert.equal(g.isDungeonUnlocked(id), false);
assert.equal(g.helpUnlocked('d7Requiem'), false);
assert.equal(g.isFloorUnlocked('d7f1'), false);
g.startBossByKey(bossId);
g.startBossByKey('roseCantor');
const saveKey = data.settings.saveKey;
const saves = new Map([[saveKey, JSON.stringify({ ...g.profile, bossDefeated: { chromatia: true } })]]);
global.localStorage = { getItem: key => saves.get(key) ?? null, setItem: (key, value) => saves.set(key, value) };
g.profile = g.loadProfile();
assert.equal(g.profile.bossDefeated.chromatia, true);
assert.equal(g.isJobUnlocked('darkKnight'), false);
assert.deepEqual(dungeon.floors.map(floor => floor.winsToClear), [5, 5, 5]);
const eclaim = data.enemies[bossId];
assert.equal(decodeURI(g.bossMusicFor(bossId)), eclaim.music);
assert.equal(decodeURI(g.bossMusicFor(bossId, 3)), eclaim.music);
assert.notEqual(dungeon.music, g.getDungeon('dungeon6').music);
assert.notEqual(eclaim.music, dungeon.music);
for (const asset of [data.enemies[dungeon.midBossId].sprite, eclaim.sprite, dungeon.music, eclaim.music]) {
  assert.ok(fs.statSync(path.resolve(__dirname, '..', asset)).size > 1000, asset);
}
assert.equal(g.isDungeonUnlocked(id), true);
assert.equal(g.helpUnlocked('d7Requiem'), true);
g.currentDungeonId = id;
assert.equal(g.dungeonBossEntry(id), null);
g.startBossByKey(bossId);
async function checkRoute() {
  for (const [index, floor] of dungeon.floors.entries()) {
    assert.ok(g.isFloorUnlocked(floor.id));
    if (dungeon.floors[index + 1]) assert.equal(g.isFloorUnlocked(dungeon.floors[index + 1].id), false);
    g.currentFloorId = floor.id;
    for (const entry of floor.encounterProgression[0].pool) {
      const enemy = g.makeEnemy(entry.id, 0);
      assert.ok(enemy.alive && enemy.exp > 0 && enemy.gold.min > 0);
      assert.ok(Object.values(enemy.stats).every(value => Number.isSafeInteger(value) && value > 0));
    }
    for (let wins = 0; wins < floor.winsToClear; wins++) g.recordFloorWin(floor.id);
    assert.ok(g.isFloorCleared(floor.id));
    if (index === 1) {
      assert.equal(g.isFloorUnlocked('d7f3'), false);
      assert.equal(g.dungeonBossEntry(id), null);
      const entry = g.dungeonMidBossEntry(id);
      assert.equal(entry.key, 'roseCantor');
      const battle = Object.create(g);
      battle.battleMode = entry.key;
      battle.audio = { sfx() {} };
      battle.battleRewards = { exp: 0, gold: 0, drops: {}, levels: [] };
      for (const name of ['restockKazuTakeout', 'cleanupBattleTransientUI', 'pauseAutoBattle', 'rollVitalGrowth', 'persistVitals',
        'flashTitle', 'battleSleep', 'updateHUD', 'rewardHTML', 'growthResultHTML', 'jobResultHTML', 'showResult', 'offerRepeatBossMaterialDrop']) battle[name] = () => {};
      battle.player = { hp: 1 };
      battle.turn = 1;
      const vavel = battle.makeEnemy(entry.key, 0);
      battle.enemies = [vavel];
      assert.equal(vavel.name, 'ヴァベル');
      for (const method of ['setLog', 'endPlayerTurn', 'playBossMusic', 'renderEnemies', 'showMainCommands']) battle[method] = () => {};
      battle.enemyAttack = async enemy => { enemy.alive = false; enemy.hp = 0; };
      const template = data.enemies[entry.key];
      const forms = [template, template.form2, template.form3];
      assert.equal(new Set(forms.map(form => form.sprite)).size, 3);
      const tracks = ['ドリス', 'VoiD', 'irreparable'];
      assert.deepEqual(forms.map(form => form.ai.map(action => action.name)), [
        ['緋の指揮棒', 'ドリス'], ['荊翼の一閃', 'VoiD'], ['Suicide', 'Irreparable']
      ]);
      assert.equal(forms.reduce((total, form) => total + form.stats.maxHp, 0), Math.round(eclaim.stats.maxHp * .60));
      for (const [i, form] of forms.entries()) {
        assert.equal(vavel.form, i + 1);
        assert.equal(decodeURI(battle.bossMusicFor(entry.key, vavel.form)), '音楽系/戦闘用/' + tracks[i] + '-battle-inst.mp3');
        assert.ok(fs.existsSync(path.resolve(__dirname, '..', form.music)));
        assert.equal(vavel.sprite, form.sprite);
        assert.ok(fs.existsSync(path.resolve(__dirname, '..', form.sprite)));
        assert.equal(vavel.hp, form.stats.maxHp);
        assert.deepEqual(vavel.ai, form.ai);
        assert.equal(battle.isPendingBossTransform(vavel), i < 2);
        assert.equal(battle.isFloorUnlocked('d7f3'), false);
        await battle.enemyOnlyTurn();
        assert.equal(battle.isBossDefeated(entry.key), i === 2);
      }
      g.profile = g.loadProfile();
      assert.ok(g.isBossDefeated(entry.key) && g.isFloorUnlocked('d7f3'));
      assert.equal(g.isJobUnlocked('darkKnight'), false);
    }
  }
  assert.equal(g.dungeonBossEntry(id).key, bossId);
  const guitar = 'bestFriendGuitar';
  const sources = Object.values(data.enemies).filter(enemy => enemy.dropTable?.some(drop => drop.itemId === guitar));
  assert.deepEqual(sources.map(e => e.id), ['hollowOrganist']);
  assert.equal(data.weapons[guitar].enchantable, false);
  const savedRandom = Math.random;
  try {
    for (const [roll, count] of [[.001999, 1], [.002, 0]]) {
      Math.random = () => roll;
      assert.equal(g.rollDrops(sources[0]).filter(([item]) => item === guitar).length, count);
    }
  } finally { Math.random = savedRandom; }
}
async function checkBoss() {
  const enemy = g.makeEnemy(bossId, 0), seen = [], defenseFactors = [];
  const noop = () => {};
  Object.assign(g, { player: { buffs: {} }, audio: { sfx: noop }, turn: 1, flashTitle: noop, floating: noop, setLog: noop,
    battleSleep: noop, updateHUD: noop, tryCounter: noop, receivePlayerDamage: () => 1,
    enemyRawDamage(kind, attack, defense) { defenseFactors.push(defense); return 5; },
    rollEnemyAttackOutcome(enemy, action) { seen.push(action); return { hit: true }; } });
  for (let n = 0; n < 3; n++) await g.bossAttack(enemy);
  assert.deepEqual(seen.map(action => action.id), ['funeralBlade', 'knellPrelude', 'finalRequiem']);
  assert.equal(seen[2].unavoidable, true);
  assert.deepEqual(defenseFactors, [1, 1, .5]);
  assert.equal(enemy.hp, enemy.stats.maxHp - Math.floor(enemy.stats.maxHp * .04));

  let rewards;
  g.battleMode = bossId;
  g.battleRewards = { exp: 0, gold: 0, drops: {}, levels: [] };
  for (const method of ['restockKazuTakeout','cleanupBattleTransientUI','pauseAutoBattle','rollVitalGrowth','persistVitals',
    'rewardHTML','growthResultHTML','jobResultHTML','jobUnlockTutorialHTML']) g[method] = noop;
  g.showBossRewardSequence = (_, entries) => { rewards = entries.filter(Boolean); };
  for (const expectedNotices of [1, 0]) {
    g.finished = false;
    await g.victory();
    assert.equal(rewards.length, expectedNotices);
    assert.ok(g.isBossDefeated(bossId) && g.profile.flags.dungeon7Clear && g.profile.musicScores.requiem);
    assert.ok(g.isJobUnlocked('darkKnight'));
    assert.equal(g.profile.inventory.d7RequiemGreatsword, 1);
    const restarted = Object.create(BattleGame.prototype);
    restarted.profile = restarted.loadProfile();
    assert.ok(restarted.isBossDefeated(bossId) && restarted.profile.flags.dungeon7Clear);
    assert.ok(restarted.isJobUnlocked('darkKnight') && restarted.isWeaponTypeUnlocked('greatsword'));
    assert.ok(restarted.profile.musicScores.requiem);
    assert.equal(restarted.profile.inventory.d7RequiemGreatsword, 1);
    assert.equal(restarted.profile.inventory.darkKnightProof, 1);
    for (const floor of dungeon.floors) assert.ok(restarted.isFloorCleared(floor.id));
    g.profile = restarted.profile;
  }
}
checkRoute().then(checkBoss).then(() => console.log('D7 route, hidden drop, boss cycle and repeat clear OK'));
