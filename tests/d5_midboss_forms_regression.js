const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const data = fs.readFileSync(path.join(root, 'js', 'release_content.js'), 'utf8');
const game = fs.readFileSync(path.join(root, 'js', 'game.js'), 'utf8');

for (let form = 1; form <= 3; form++) {
  const asset = path.join(root, 'assets', 'enemy-characters', 'dungeon5', `d5-midboss-form${form}.png`);
  if (!fs.existsSync(asset)) throw new Error(`D5 midboss form ${form} asset is missing`);
  if (!data.includes(`d5-midboss-form${form}.png`)) throw new Error(`D5 midboss form ${form} is not registered`);
}

if (!game.includes("enemy.id === 'd5MidBoss' && enemy.form < 3")) throw new Error('three-phase transform guard is missing');
if (!game.includes('transformD5MidBoss(enemy)')) throw new Error('D5 midboss transform is missing');
if (!game.includes("applyBossOverdriveStats('d5MidBoss'")) throw new Error('overdrive scaling is not retained across forms');

global.window = global;
for (const moduleName of ['data', 'future_data', 'release_content', 'd4_extra_enemies', 'equipment_progression']) {
  require('../js/' + moduleName + '.js');
}
const { dungeons, enemies } = window.ARSENE_DATA;
const [d4, d5] = ['dungeon4', 'dungeon5'].map(id => dungeons.find(d => d.id === id));
const nestua = enemies.d5MidBoss;
for (const form of [nestua, nestua.form2, nestua.form3]) {
  if (form.name !== 'ネストゥア') throw new Error('Nestua must have a Japanese display name in every phase');
}
if (!d5.music || d5.music === d4.music || nestua.music !== d5.music || !nestua.form3.music || nestua.form3.music === d5.music) {
  throw new Error('D5 requires its own battle theme and a distinct final-form theme');
}
for (const track of [d5.music, nestua.form3.music]) {
  if (!fs.existsSync(path.join(root, track))) throw new Error('Missing D5 music: ' + track);
}
global.addEventListener = () => {};
require('../js/game.js');
const assert = require('node:assert/strict');
const battle = Object.create(window.BattleGame.prototype);
function encounterStats(id, floor) {
  battle.activeFloor = () => floor;
  return battle.makeEnemy(id, 0).stats;
}
function assertFivefold(actual, baseline) {
  for (const [key, value] of Object.entries(baseline)) assert.equal(actual[key], value * 5, key);
}
const counterparts = { venomWeaver: 'lanternMask', repeatedHunter: 'moonEdgeKnight' };
for (const [i, floor] of d5.floors.entries()) {
  for (const tier of floor.encounterProgression) {
    for (const { id } of tier.pool) assertFivefold(encounterStats(id, floor), encounterStats(counterparts[id], d4.floors[i]));
  }
}
assertFivefold(enemies.ostina.stats, enemies.astact.stats);
const fegoria = enemies.d4MidBoss;
for (const [key, first] of Object.entries(fegoria.stats)) {
  if (key === 'maxHp') continue;
  const last = fegoria.form2.stats[key];
  assert.equal(nestua.stats[key], first * 5);
  assert.equal(nestua.form2.stats[key], ((first + last) / 2) * 5);
  assert.equal(nestua.form3.stats[key], last * 5);
}
assert.deepEqual([nestua.stats.maxHp, nestua.form2.stats.maxHp, nestua.form3.stats.maxHp], [42240, 54912, 82368]);
function combinedHp(boss) {
  return [boss, boss.form2, boss.form3].reduce((sum, form) => sum + (form?.stats.maxHp || 0), 0);
}
for (const key of ['midBossId', 'bossId']) {
  if (combinedHp(enemies[d5[key]]) !== 5 * combinedHp(enemies[d4[key]])) throw new Error('D5 total HP mismatch: ' + key);
}
if (Math.round(enemies.d5MidBoss.form3.stats.maxHp / 64) !== 1287) throw new Error('Unexpected base NESTUA regeneration');

async function checkSavedRun() {
  const game = Object.create(window.BattleGame.prototype);
  const saved = game.freshProfile();
  saved.bossDefeated.astact = true;
  saved.flags.floorWins = { d5f1: 6, d5f2: 7 };
  saved.seenEnemies = ['d5MidBoss', 'ostina'];
  global.localStorage = { getItem: () => JSON.stringify(saved) };
  game.profile = game.loadProfile();
  assert.ok(game.isDungeonUnlocked('dungeon5'));
  assert.ok(game.isFloorCleared('d5f1'));
  assert.equal(game.dungeonMidBossEntry('dungeon5').key, 'd5MidBoss');
  const panel = {};
  game.archiveDungeon = 'dungeon5';
  game.renderArchivePanel(panel);
  assert.match(panel.innerHTML, /<span>HP<\/span><b>42240<\/b>/);
  assert.match(panel.innerHTML, /<span>HP<\/span><b>158400<\/b>/);

  const boss = { ...nestua, form: 1, hp: 0 };
  const noop = () => {};
  game.battleMode = 'd5MidBoss';
  game.audio = { stopMusic: noop };
  for (const name of ['flashTitle', 'battleSleep', 'playNoiseSequence', 'saveProfile', 'renderEnemies', 'updateHUD', 'playBossMusic', 'setLog', 'showMainCommands']) game[name] = noop;
  for (const phase of [2, 3]) {
    await game.transformD5MidBoss(boss);
    assert.equal(boss.form, phase);
    assert.deepEqual(boss.stats, nestua['form' + phase].stats);
    assert.equal(boss.hp, boss.stats.maxHp);
  }
}
checkSavedRun().then(() => console.log('d5 midboss forms regression: ok')).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
