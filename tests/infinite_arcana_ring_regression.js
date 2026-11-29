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
  for (let win=0; win<25; win++) game.isGrowArcanaRing();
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
  state.wins=495;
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
