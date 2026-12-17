const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const score = fs.readFileSync(path.join(root, 'js/infinite_score.js'), 'utf8');
const data = fs.readFileSync(path.join(root, 'js/infinite_score_data.js'), 'utf8');
assert(!/eventWeights:\s*\{[^}]*\bcard\s*:/.test(data), 'movement event table still contains enchant cards');
assert(!/events:\s*\[[^\]]*['"]card['"]/.test(data), 'route hints still resolve to enchant cards');
assert(!score.includes("type='sublime';else if(this.isRand()"), 'movement still upgrades a route into an enchant card');
assert(score.includes("else if(['card','returnCard','sublime'].includes(choice.type)){choice.type='encounter'"), 'legacy route cards are not migrated to encounters');
assert(score.includes('delete weights.card'), 'legacy route card weight is not removed');
assert.match(score, /weights\.encounter=.*cfg\.cardRate/, 'legacy card weight must be folded into encounters to preserve route probabilities');
assert(score.includes('const showCards=this.isRand()<cfg.cardRate'), 'battle victory enchant-card reward is missing');
console.log('infinite card source regression: ok');

const vm = require('node:vm');
const { test } = require('node:test');

function battle({ cardRate, existingStairs = false } = {}) {
  class Game {}
  vm.runInNewContext(score, {
    window: { BattleGame: Game, ARSENE_DATA: { items: {} } },
    document: { addEventListener() {}, querySelector() { return null; } }
  });

  const room = { id: 'room' };
  const stairs = { id: 'previous', stairs: true };
  const map = { currentId: room.id, nodes: [room, ...(existingStairs ? [stairs] : [])] };
  const run = { floor: 1, encounterCountOnFloor: 0, dungeonGold: 0, buffs: {}, floorMap: map };
  const game = Object.assign(new Game(), {
    battleMode: 'infiniteScore',
    player: { hp: 50, mp: 30 },
    audio: { sfx() {} },
    isRun: () => run,
    isEffectiveCfg: () => ({ cardRate, currencyMultiplier: 1, stairBaseRate: 100, stairRateIncrease: 0, stairMaxRate: 100 }),
    isFloorMap: () => map,
    isMapNode: id => map.nodes.find(node => node.id === id),
    isRecoverRelicVitals: () => '',
    isEarnRelicCoins: (_, gold) => gold,
    isRand: () => .9,
    totalStats: () => ({ maxHp: 100, maxMp: 100 }),
    isClearMapRoom() {},
    isCollectMonsterArcana() {},
    isLog() {},
    saveProfile() {},
    battleSleep: async () => {},
    isShowCards() { run.pendingCards = [{ id: 'heal', name: '回復' }, { id: 'stairs', name: '階段' }]; },
    showResult() {},
    isAfterBattle() {},
    isStairDistanceLimit: () => 1,
    isRollStairRelic: () => null,
    isCreateFloorMap() {},
    isRenderExplore() {}
  });
  return { game, run, room, stairs };
}

test('selecting healing on a card victory does not also reveal a staircase', async () => {
  const { game, run, room, stairs } = battle({ cardRate: 1, existingStairs: true });
  await game.victory();
  assert.equal(run.pendingCards.length, 2);
  await game.isApplyCard(0);
  assert.equal(run.hp, 70);
  assert.equal(run.floor, 1);
  assert.equal(room.stairs, undefined);
  assert.equal(game.isAtStairs(), false);
  assert.equal(stairs.stairs, true, 'stairs already found in a different room are kept');
});

test('a card victory does not roll an otherwise guaranteed staircase', async () => {
  const { game, room } = battle({ cardRate: 1 });
  await game.victory();
  assert.equal(room.stairs, undefined);
  await game.isApplyCard(0);
  assert.equal(game.isAtStairs(), false);
});

test('stairs are available through the stair card or a victory without cards', async () => {
  const withCard = battle({ cardRate: 1 });
  await withCard.game.victory();
  await withCard.game.isApplyCard(1);
  assert.equal(withCard.run.floor, 2);
  assert.equal(withCard.run.relicDescents, 1);

  const withoutCard = battle({ cardRate: 0 });
  await withoutCard.game.victory();
  assert.equal(withoutCard.run.pendingCards, undefined);
  assert.equal(withoutCard.game.isAtStairs(), true);
  withoutCard.game.isDescend();
  assert.equal(withoutCard.run.floor, 2);
});

test('workshop joins the three-card pool from 20F and consumes the selection without rolling stairs',async()=>{
  const {game,run}=battle({cardRate:1});
  const window={ARSENE_DATA:{items:{}}};
  vm.runInNewContext(data,{window});
  game.isCfg=()=>window.ARSENE_DATA.infiniteScore;
  run.lootBag=[];
  for(const floor of [19,20,51]){
    run.floor=floor;
    const cards=game.isCardPicks('workshop');
    assert.equal(cards.length,3);
    assert.equal(cards.some(c=>c.id==='workshop'),floor>=20);
    assert.equal(new Set(cards.map(c=>c.id)).size,3);
  }
  run.floor=20;
  run.pendingCards=game.isCardPicks('workshop');
  let opened=0,rolls=0;
  game.isRenderWorkshop=()=>++opened;
  game.isRollStairs=()=>++rolls;
  await game.isApplyCard(0);
  await game.isApplyCard(0);
  assert.equal(opened,1);
  assert.equal(run.pendingCards,null);
  assert.equal(game.isForgeState().fromCard,true);
  assert.equal(rolls,0);
  assert.equal(run.floor,20);
});
