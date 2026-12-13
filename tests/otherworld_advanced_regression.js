const assert = require('node:assert/strict');
const fs = require('node:fs');

const data = fs.readFileSync('js/otherworld_data.js', 'utf8');
const logic = fs.readFileSync('js/otherworld.js', 'utf8');

assert.match(data, /id:\s*'otherWorldAdvanced'[\s\S]*?unlockBossId:\s*'astact'/, '上級はD4ボス撃破で解放する');
assert.match(data, /bossArcanaCount:\s*4,\s*zakoArcanaCount:\s*4/, '上級はボス・雑魚ともアルカナ4個');
assert.match(data, /ow_high_slime:[\s\S]*?spriteFilter:[^\n]*|ow\('ow_high_slime'[\s\S]*?'hue-rotate/, '上級怪異は色違い表示を持つ');
assert.match(logic, /owDungeonUnlocked/, '上級の解放判定を表示と侵入処理で共有する');
assert.match(logic, /this\.giveArcana\(todayId, zakoArcanaCount\)/, '上級雑魚戦で本日のアルカナを配る');

global.window = global;
global.addEventListener = () => {};
global.document = { addEventListener() {} };
for (const file of ['data', 'future_data', 'release_content', 'otherworld_data', 'game', 'otherworld']) {
  require('../js/' + file + '.js');
}
const g = Object.create(BattleGame.prototype);
g.profile = { flags: {}, bossDefeated: {} };
const advanced = ARSENE_DATA.otherWorld.dungeons.find(dungeon => dungeon.id === 'otherWorldAdvanced');
assert.equal(g.owDungeonUnlocked(advanced), false);
g.profile.flags.otherWorldUnlocked = true;
assert.equal(g.helpUnlocked('otherWorldAdvanced'), false);
g.profile.flags.dungeon4Clear = true;
assert.equal(g.owDungeonUnlocked(advanced), true);
assert.equal(g.helpUnlocked('otherWorldAdvanced'), true);
g.profile.flags.dungeon4Clear = false;
g.profile.bossDefeated.astact = true;
assert.equal(g.owDungeonUnlocked(advanced), true);
assert.equal(g.helpUnlocked('otherWorldAdvanced'), true);
const enemies = ARSENE_DATA.enemies;
assert.equal(enemies.ow_high_slime.stats.maxHp, 25800);
assert.equal(enemies.ow_high_warden.stats.maxHp, 1584000);
for (const [suffix, base] of Object.entries({
  slime: 'venomWeaver', mage: 'venomWeaver', goblin: 'repeatedHunter',
  bat: 'venomWeaver', rat: 'repeatedHunter', bone: 'repeatedHunter', warden: 'ostina'
})) {
  const enemy = enemies['ow_high_' + suffix];
  assert.deepEqual(enemy.stats, Object.fromEntries(Object.entries(enemies[base].stats)
    .map(([stat, value]) => [stat, value * 10])));
}
assert.equal(advanced.battlesPerRun, 10);
assert.equal(advanced.zakoArcanaCount, 4);
assert.equal(advanced.bossArcanaCount, 4);

console.log('otherworld advanced regression: ok');
