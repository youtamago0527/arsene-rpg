const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function load() {
  class Game {
    isRun() { return this.profile.run?.active ? this.profile.run : null; }
    isRunForEquipment() { return this.isRun(); }
    isClampGearVitals() {}
    isLog() {}
    saveProfile() {}
  }
  const ctx = { window:{BattleGame:Game,ARSENE_DATA:{items:{},weapons:{},infiniteScore:{rarity:{}}}},
    document:{addEventListener(){}} };
  vm.createContext(ctx);
  for (const file of ['infinite_gear_v2_data','infinite_gear_v2','infinite_arcana_ring']) {
    vm.runInContext(fs.readFileSync('js/'+file+'.js','utf8'),ctx,{filename:file+'.js'});
  }
  const game = new Game();
  game.profile = {run:{active:true,floor:1,equipment:{accessory:'ordinary'}}};
  game.isArcanaRingWallet({owner:'test-player',owned:1,resetCount:0});
  return {game,data:ctx.window.ARSENE_DATA};
}

test('per-win growth, increasing prices, gate conditions and persistent growth', () => {
  const {game,data} = load();
  assert.equal(game.isArcanaRingTree().remaining,1);
  assert.equal(game.isUpgradeArcanaRing('skillDamageRate'),false);
  assert.equal(game.isUpgradeArcanaRing('attackPowerRate'),true);
  assert.equal(game.isUpgradeArcanaRing('attackPowerRate'),false);
  assert.equal(game.isArcanaRingGear(),null);
  game.isGrowArcanaRing();
  assert.equal(game.isArcanaRingTree().wins,0);
  game.isToggleArcanaRing();
  assert.equal(game.isRun().equipment.accessory,undefined);
  assert.equal(data.infiniteGear.optionRates([game.isArcanaRingGear()]).attackPowerRate,.02);
  for (let win=0; win<45; win++) game.isGrowArcanaRing();
  assert.equal(game.isArcanaRingTree().level,6);
  assert.equal(game.isArcanaRingTree().remaining,6);
  assert.equal(game.isUpgradeArcanaRing('strRate'),true);
  assert.equal(game.isArcanaRingTree().remaining,5);
  assert.match(game.isArcanaRingProgressHtml(), /Lv\.6/);
  game.profile.run.active=false;
  assert.equal(game.isArcanaRingGear(),null);
  assert.equal(game.isArcanaRingTree().level,6);
  game.isArcanaRingWallet({owner:'test-player',owned:1,resetCount:1});
  assert.equal(game.isArcanaRingTree().remaining,7);
  assert.equal(game.isArcanaRingTree().level,6);
});

test('all canonical OPs can be allocated, including floor-gated followups and cross-slot OPs', () => {
  const {game,data} = load();
  game.isToggleArcanaRing();
  const state = game.isArcanaRingState();
  state.wins=10197; // Lv.100 on the progressive curve.
  assert.equal(game.isUpgradeArcanaRing('fireFollowUpRate'),false);
  game.isRun().floor=40;
  game.isGrowArcanaRing();
  for (const op of data.infiniteGearV2.ops) assert(game.isUpgradeArcanaRing(op.key),op.key);
  const gear=game.isArcanaRingGear();
  assert.equal(gear.ops.length,data.infiniteGearV2.ops.length);
  const rates=data.infiniteGear.optionRates([gear]);
  assert.equal(rates.hitMpRecoveryRate,.0025, 'armor OP applies to the ring');
  assert(data.infiniteGear.followUpHits(100,[gear],()=>1).some(hit=>hit.element==='fire'));
  assert(game.isArcanaRingRewardRate('normalDungeonGoldRate')>1);
  game.isRun().floor=1;
  assert(!data.infiniteGear.followUpHits(100,[game.isArcanaRingGear()],()=>1).some(hit=>hit.element==='fire'));
  game.isArcanaRingWallet({owner:'another-player',owned:0,resetCount:0});
  assert.equal(game.isArcanaRingGear(),null);
});

test('new rings use increasing victory requirements, including the exact threshold victory', () => {
  const {game} = load();
  game.isToggleArcanaRing();
  let wins = 0;
  for (const [target, level, progress, required] of [
    [0,1,0,5], [4,1,4,5], [5,2,0,7], [11,2,6,7], [12,3,0,9],
    [116,9,20,21], [117,10,0,23], [957,30,0,63]
  ]) {
    while (wins < target) { game.isGrowArcanaRing(); wins++; }
    const tree = game.isArcanaRingTree();
    assert.deepEqual([tree.level, tree.progress, tree.required], [level, progress, required]);
    assert.ok(game.isArcanaRingProgressHtml().includes(progress + '/' + required + '勝'));
  }
});

test('legacy level, partial wins, OP ranks and points survive reload and a fresh expedition', () => {
  const {game} = load();
  const owner = game.arcanaRingAccount.owner;
  game.profile.infiniteArcanaRing[owner] = { wins:28, highestFloor:40, resetCount:0, ranks:{attackPowerRate:1} };
  function check(level, progress, points) {
    const tree = game.isArcanaRingTree();
    assert.deepEqual([tree.level, tree.progress, tree.remaining], [level, progress, points]);
    assert.equal(tree.state.highestFloor, 40);
    assert.equal(tree.state.ranks.attackPowerRate, 1);
  }
  check(6, 3, 6);
  game.profile = JSON.parse(JSON.stringify(game.profile));
  game.profile.run = {active:true, floor:1, equipment:{}};
  game.isGrowArcanaRing();
  check(6, 3, 6);
  game.isToggleArcanaRing();
  for (let i=0; i<11; i++) game.isGrowArcanaRing();
  check(6, 14, 6);
  game.isGrowArcanaRing();
  check(7, 0, 8);
});

test('a ring at the old level ceiling stays there and can still record deeper wins', () => {
  const {game} = load();
  game.profile.infiniteArcanaRing[game.arcanaRingAccount.owner] = {wins:1_000_000, highestFloor:1, resetCount:0, ranks:{}};
  game.isToggleArcanaRing();
  game.isRun().floor = 40;
  game.isGrowArcanaRing();
  const tree = game.isArcanaRingTree();
  assert.equal(tree.level, 200001);
  assert.equal(tree.state.highestFloor, 40);
  assert.match(game.isArcanaRingProgressHtml(), /MAX/);
});
