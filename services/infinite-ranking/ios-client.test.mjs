import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const script = readFileSync(new URL('../../js/infinite_ranking.js', import.meta.url), 'utf8');
const config = readFileSync(new URL('../../js/infinite_ranking_config.js', import.meta.url), 'utf8');
async function setup(platform, isDebug) {
  const calls = [], data = new Map(), help = [];
  const plugin = {
    rankingBuildInfo: async () => ({ isDebug }),
    currentPlayer: async () => ({ playerId: 'test-player' }),
    authenticate: async () => ({ playerId: 'test-player' })
  };
  const game = {
    profile: {}, helpUnlocked: () => false, isInfiniteScoreUnlocked: () => true,
    isRun() { return this.run; }, saveProfile() {},
    async isBegin() { await Promise.resolve(); this.run = { floor: 20 }; },
    isReturnRun(success) {
      if (!success) return false;
      this.profile.infiniteScore = { lastResult: 'return' };
      this.run = null;
      return true;
    }
  };
  data.set('arsene.infiniteRanking.registered.v1', JSON.stringify('test-player'));
  const window = { arseneGame: game, ARSENE_HELP: help, addEventListener() {},
    Capacitor: { isNativePlatform: () => platform !== 'web', getPlatform: () => platform, Plugins: { ArseneGameCenter: plugin } } };
  const ctx = vm.createContext({ window, document: { addEventListener() {} }, crypto, AbortController, setTimeout, clearTimeout,
    localStorage: { getItem: k => data.get(k), setItem: (k,v) => data.set(k,v) },
    async fetch(url, options) {
      const path = new URL(url).pathname;
      calls.push([path, JSON.parse(options.body)]);
      const result = { '/v1/session': { token: 'test', player: { id: 1, name: 'tester' } },
        '/v1/runs': { nonce: 'test-run' }, '/v1/scores': {} };
      assert.ok(Object.hasOwn(result, path));
      return Response.json(result[path]);
    }
  });
  vm.runInContext(config, ctx);
  await vm.runInContext(script, ctx);
  return { game, calls, help };
}
test('preview board is limited to native iOS debug builds', async () => {
  for (const [p,d] of [['ios',false],['android',true],['web',true]]) {
    assert.equal((await setup(p,d)).help.length, 0);
  }
  assert.equal((await setup('ios',true)).help.length, 1);
});
test('after opening dialogue normal RETURN records the reached floor once', async () => {
  const { game, calls } = await setup('ios', true);
  await game.isBegin();
  assert.equal(game.isReturnRun(false), false);
  assert.equal(game.isReturnRun(true), true);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls.map(([path]) => path), ['/v1/session','/v1/runs','/v1/scores']);
  assert.deepEqual(calls.at(-1)[1], {nonce:'test-run', floor:20});
});
