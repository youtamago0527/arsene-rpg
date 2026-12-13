const assert = require('node:assert/strict');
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
g.markBossDefeated('chromatia');
assert.equal(g.isDungeonUnlocked(id), true);
assert.equal(g.helpUnlocked('d7Requiem'), true);
g.currentDungeonId = id;
assert.equal(g.dungeonBossEntry(id), null);
g.startBossByKey(bossId);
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
    'saveProfile','rewardHTML','growthResultHTML','jobResultHTML','jobUnlockTutorialHTML']) g[method] = noop;
  g.showBossRewardSequence = (_, entries) => { rewards = entries.filter(Boolean); };
  for (const expectedNotices of [1, 0]) {
    g.finished = false;
    await g.victory();
    assert.equal(rewards.length, expectedNotices);
    assert.ok(g.isBossDefeated(bossId) && g.profile.flags.dungeon7Clear && g.profile.musicScores.requiem);
    assert.ok(g.isJobUnlocked('darkKnight'));
    assert.equal(g.profile.inventory.d7RequiemGreatsword, 1);
  }
}
checkBoss().then(() => console.log('D7 route, hidden drop, boss cycle and repeat clear OK'));
