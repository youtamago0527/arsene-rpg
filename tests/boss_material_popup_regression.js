const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const game = fs.readFileSync(path.join(__dirname, '..', 'js/game.js'), 'utf8');
for (const boss of ['zenakado', 'myrthi', 'versicrell', 'seripes']) {
  const branch = game.match(new RegExp(`if \\(this\\.battleMode === '${boss}'\\) \\{[^\\n]*`))?.[0];
  assert.ok(branch, `${boss}の勝利処理がある`);
  assert.match(branch, new RegExp(`offerRepeatBossMaterialDrop\\(D\\.enemies\\.${boss}, firstClear\\)`), `${boss}の再戦勝利で素材確認POPを予約する`);
}
assert.match(game, /this\.battleMode === 'd5MidBoss'[\s\S]*?offerRepeatBossMaterialDrop\(e, firstClear\); return;/, 'D5中ボスの再戦勝利でも提案する');
assert.match(game, /dungeon\.midBossId === this\.battleMode[\s\S]*?offerRepeatBossMaterialDrop\(e, firstClear\); return;/, '各ダンジョン中ボスの再戦勝利でも提案する');
assert.match(game, /\['astact', 'ostina'\]\.includes\(this\.battleMode\)[\s\S]*?offerRepeatBossMaterialDrop\(e, firstClear\); return;/, 'D4・D5ボスの再戦勝利でも提案する');
assert.match(game, /offerRepeatBossMaterialDrop\(enemy, firstClear\)[\s\S]*?if \(firstClear \|\| !enemy/, '初回撃破は素材再抽選の対象外');
console.log('boss material popup regression: OK');

function checkPromptTiming() {
  const callbacks = [];
  const actions = {};
  const result = { hidden:false, querySelector: () => actions };
  let busy = false, opened = 0;
  const api = {
    canUse: () => true,
    isOpen: () => busy,
    show() {
      if (busy) return false;
      opened++;
      busy = true;
      return true;
    }
  };
  const simulation = {
    window: { arseneQOffer:api }, document:{ querySelector: () => result },
    addEventListener() {}, setTimeout: fn => callbacks.push(fn)
  };
  require('node:vm').createContext(simulation);
  for (const file of ['js/data.js', 'js/game.js']) {
    require('node:vm').runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), simulation);
  }
  const game = Object.create(simulation.window.BattleGame.prototype);
  game.profile = {flags:{lastBattleResult:'victory'}};
  game.finished = true;
  game.bossTitleDefinition = () => null;
  const enemy = simulation.window.ARSENE_DATA.enemies.myrthi;
  const tick = () => { assert.equal(callbacks.length, 1); callbacks.shift()(); };
  assert.equal(game.offerRepeatBossMaterialDrop(enemy, true), false);
  assert.equal(callbacks.length, 0);
  busy = true;
  assert(game.offerRepeatBossMaterialDrop(enemy, false));
  for (let i = 0; i < 6; i++) {
    game.renderBossResultActions();
    tick();
    assert.equal(opened, 0);
  }
  busy = false;
  tick();
  assert.equal(opened, 1);
  busy = false; // Player dismissed the automatic prompt.
  game.renderBossResultActions();
  assert.equal(callbacks.length, 0);
  assert(game.offerRepeatBossMaterialDrop(enemy, false));
  assert(game.showBossMaterialOffer()); // Manual tap before the scheduled prompt.
  busy = false;
  tick();
  assert.equal(opened, 2);
  assert.equal(callbacks.length, 0);
  assert(game.offerRepeatBossMaterialDrop(enemy, false));
  game.resultContinue = () => {};
  tick();
  assert.equal(opened, 2);
  game.resultContinue = null;
  game.renderBossResultActions();
  tick();
  assert.equal(opened, 3);
  busy = true;
  assert(game.offerRepeatBossMaterialDrop(enemy, false));
  tick();
  result.hidden = true;
  busy = false;
  tick();
  assert.equal(opened, 3);
  assert.equal(callbacks.length, 0);
}
checkPromptTiming();
