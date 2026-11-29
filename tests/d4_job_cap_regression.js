const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
global.addEventListener = () => {};
const storage = new Map();
global.localStorage = {getItem:key => storage.get(key), setItem:(key,value) => storage.set(key,value)};
for (const file of ['data','future_data','release_content','game']) require('../js/' + file + '.js');
for (const route of ['boss','legacyFlag']) {
  test('D4 JOB cap, JEXP and save reload: ' + route, () => {
    const game = Object.create(BattleGame.prototype);
    game.profile = game.freshProfile();
    game.markBossDefeated('seripes');
    const id = game.profile.currentJob;
    game.profile.jobs[id].level = 40;
    assert.equal(game.effectiveJobLevelCap(),40);
    game.grantJobExp(1000000);
    assert.equal(game.profile.jobs[id].level,40);
    if (route === 'boss') game.markBossDefeated('astact');
    else game.profile.flags.dungeon4Clear = true;
    game.saveProfile();
    game.profile = game.loadProfile();
    assert.equal(game.effectiveJobLevelCap(),60);
    for (let lv = 40; lv < 60; lv++) {
      const cost = game.jobExpNeeded(lv);
      assert(cost > 0);
      game.grantJobExp(cost * 4);
      assert.equal(game.profile.jobs[id].level, lv + 1);
    }
    game.grantJobExp(10000000);
    assert.equal(game.profile.jobs[id].level,60);
    assert.equal(game.jobExpNeeded(60),null);
    game.saveProfile();
    game.profile = game.loadProfile();
    assert.equal(game.profile.jobs[id].level,60);
  });
}
