const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let shown, advanceCountdown, native = true, adResult = true, adRequests = 0;
const notices = [];
const context = {
  BattleGame: class {},
  window: {
    addEventListener() {},
    ARSENE_DATA: {},
    arseneAdMob: {
      isNativeIOS: () => native,
      async showRewarded() { adRequests++; return adResult; }
    },
    arseneStartFlow: { toast: message => notices.push(message) }
  },
  document: {
    addEventListener() {},
    body: { appendChild: node => { shown = node; } },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement() {
      const watch = {}, viewAd = {}, status = {};
      return {
        classList: { add() {} },
        remove() {},
        querySelector: selector => selector === '[data-q-watch]' ? watch : selector === '[data-q-view-ad]' ? viewAd : status,
        addEventListener(_event, handler) { this.click = handler; }
      };
    }
  },
  setInterval(callback) { advanceCountdown = callback; return 1; },
  clearInterval() {}
};
vm.createContext(context);
for (const file of ['data.js', 'future_data.js', 'release_content.js', 'otherworld_data.js', 'exchange_shop.js', 'q_offer.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', file), 'utf8'), context, { filename: file });
}

const game = context.window.arseneGame = new context.BattleGame();
const offer = context.window.arseneQOffer;
let saved, baseGrants = 0;
game.profile = { premium: {}, inventory: {} };
game.saveProfile = () => { saved = JSON.stringify(game.profile); };
game.playNoiseSequence = async () => true;
const progress = () => game.rewardedAdAstraProgress().progress;
const balance = () => game.exchangeShopState().balance;
const tap = (modal, target) => modal.click({ target: { closest: selector => selector === target } });

async function watch({ mock = false } = {}) {
  assert.equal(offer.show('bossDrop', { onGrant: () => { baseGrants++; } }), true);
  if (mock) for (let n = 0; n < 3; n++) advanceCountdown();
  await tap(shown, '[data-q-watch]');
}

(async () => {
  for (let n = 0; n < 9; n++) await watch();
  assert.equal(baseGrants, 9, '同じ広告の完了処理を二重に数えない');
  assert.equal(progress(), 9);
  assert.equal(balance(), 0);
  adResult = false;
  await watch();
  assert.equal(progress(), 9, '広告の途中終了はカウントしない');
  assert.match(shown.querySelector('.q-offer-ad span').textContent, /もう一度試す/);
  assert.equal(shown.querySelector('[data-q-watch]').disabled, false);
  assert.equal(offer.isOpen(), true, '失敗後も確認画面が残る');
  await tap(shown, '[data-q-close]');
  assert.equal(offer.isOpen(), false);
  adResult = true;

  game.profile.premium.adSkipTickets = 1;
  const requestsBeforeSkip = adRequests;
  await watch();
  assert.equal(adRequests, requestsBeforeSkip, 'スキップ時にSDKを呼ばない');
  assert.equal(game.profile.premium.adSkipTickets, 0);
  assert.equal(progress(), 9);

  native = false;
  await watch({ mock: true });
  assert.equal(progress(), 9, 'ブラウザの模擬広告をカウントしない');
  native = true;
  offer.grant('bossDrop');
  assert.equal(progress(), 9, '直接付与をカウントしない');
  game.profile = JSON.parse(saved);

  await watch();
  assert.match(shown.innerHTML, /9\/10回.*100アストラ/);
  assert.equal(balance(), 100);
  assert.equal(progress(), 0);
  assert.ok(notices.includes('100アストラ獲得！'));
  game.profile = JSON.parse(saved);
  for (let n = 0; n < 10; n++) await watch();
  assert.equal(balance(), 200, '10回ごとに繰り返し付与する');
  assert.equal(game.rewardedAdAstraProgress().total, 20);

  assert.equal(game.exchangeShopRedeem('ad-skip-ticket').balance, 100);
  assert.equal(game.profile.premium.adSkipTickets, 1);
  await watch();
  assert.equal(game.rewardedAdAstraProgress().total, 20, '交換したスキップ券もカウント外');
  game.saveProfile = () => { throw new Error('storage is full'); };
  assert.throws(() => offer.grant('bossDrop', true), /storage is full/);
  assert.equal(game.rewardedAdAstraProgress().total, 20, '保存失敗時に進捗を元へ戻す');
  assert.equal(balance(), 100);
  game.saveProfile = () => {};
  game.playNoiseSequence = async () => false; // An existing battle overlay owns the NOISE scene.
  let battlesStarted = 0, revivals = 0, extraRolls = 0;
  assert.equal(offer.show('overdrive', { onGrant: () => { battlesStarted++; } }), true);
  await tap(shown, '[data-q-watch]');
  assert.equal(battlesStarted, 1);
  assert.equal(offer.isOpen(), false, '演出が省略されても次の広告を開ける');

  assert.equal(offer.show('revive', { onGrant: () => { revivals++; } }), true);
  const reviveModal = shown;
  adResult = false;
  await tap(reviveModal, '[data-q-watch]');
  assert.equal(revivals, 0);
  adResult = true;
  await Promise.all([tap(reviveModal, '[data-q-watch]'), tap(reviveModal, '[data-q-watch]')]);
  assert.equal(revivals, 1, '復活広告を同じ画面から再試行でき、連打しても一度だけ復活する');
  assert.equal(offer.show('bossDrop', { onGrant: () => { extraRolls++; } }), true);
  await tap(shown, '[data-q-watch]');
  assert.equal(extraRolls, 1, '復活後も追加抽選を受け取れる');
  assert.equal(offer.isOpen(), false);
  const standardTotal = game.rewardedAdAstraProgress().total;
  game.profile.premium.adSkipTickets = 1;
  game.profile.premium.adSkipLicense = true;
  assert.equal(game.rewardedAdAstraProgress().required, 3);
  assert.equal(progress(), 0, '購入前の視聴数は別に保持する');
  const licensedBalance = balance();
  const licensedRequests = adRequests;
  await watch();
  assert.equal(adRequests, licensedRequests, '永久権で無広告の受け取りも選べる');
  assert.equal(progress(), 0);
  assert.equal(game.profile.premium.adSkipTickets, 1);

  for (let i = 0; i < 6; i++) {
    assert.equal(offer.show('bossDrop'), true);
    const modal = shown;
    assert.match(modal.innerHTML, /スキップして発動する/);
    assert.match(modal.innerHTML, /data-q-view-ad/);
    if (i === 0) {
      adResult = false;
      await tap(modal, '[data-q-view-ad]');
      assert.equal(progress(), 0, '広告失敗は購入者もカウントしない');
      adResult = true;
    }
    await Promise.all([tap(modal, '[data-q-view-ad]'), tap(modal, '[data-q-watch]')]);
    assert.equal(progress(), (i + 1) % 3);
    assert.equal(balance(), licensedBalance + Math.floor((i + 1) / 3) * 100);
  }
  assert.equal(game.profile.premium.adSkipTickets, 1, '視聴では券を消費しない');
  assert.equal(game.rewardedAdAstraProgress().total, 6);
  game.profile.premium.adSkipLicense = false;
  assert.equal(game.rewardedAdAstraProgress().total, standardTotal, '元の進捗を上書きしない');
  console.log('rewarded ad Astra regression: OK');
})().catch(error => { console.error(error); process.exitCode = 1; });
