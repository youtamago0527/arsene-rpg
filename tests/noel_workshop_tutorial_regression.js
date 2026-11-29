const fs = require('fs');
const assert = require('assert');

const game = fs.readFileSync('js/game.js', 'utf8');
const css = fs.readFileSync('css/menu.css', 'utf8');
const index = fs.readFileSync('index.html', 'utf8');

assert.match(game, /workshopUnlockTutorialHTML\(\)/, 'workshop guide helper must exist');
for (const text of ['ドロップした素材', '同じ装備', '＋3', '100％', '＋4', 'ロスト']) {
  assert.ok(game.includes(text), `workshop guide must explain: ${text}`);
}
assert.match(game, /battleMode === 'noel'[\s\S]*?showBossRewardSequence\([\s\S]*?workshopUnlockTutorialHTML\(\)/, 'Noel defeat must sequence unlock and workshop guide');
assert.ok(css.includes('.workshop-unlock-tutorial'), 'workshop guide styles must exist');
const styleVersion = index.match(/href="css\/menu\.css\?v=(\d+\.\d+\.\d+)(?:-[^"\s]+)?"/)?.[1];
assert(styleVersion && styleVersion.localeCompare('0.9.5', 'en', { numeric: true }) >= 0, 'expected cache version 0.9.5 or later');
const gameVersion = index.match(/src="js\/game\.js\?v=(\d+\.\d+\.\d+)(?:-[^"\s]+)?"/)?.[1];
assert(gameVersion && gameVersion.localeCompare('4.13.14', 'en', { numeric: true }) >= 0, 'expected cache version 4.13.14 or later');

console.log('noel workshop tutorial regression: ok');
