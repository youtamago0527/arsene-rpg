const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class BattleGame {
  profile = { exchangeShop: { astra: 70, coins: 1, rewardedAds: 9 } };
  saveProfile() { this.saved = JSON.stringify(this.profile); }
  loadProfile() { return this.saved && JSON.parse(this.saved); }
}

const context = { window: { ARSENE_DATA: {} }, BattleGame };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/exchange_shop.js'), 'utf8'), context);
const game = new BattleGame();
const productId = context.window.ARSENE_DATA.exchangeShop.supportReward.productId;
const transaction = { productId, transactionId: '48', verified: true };

assert.equal(game.recordAstraSupportReward({ ...transaction, verified: false }), null);
assert.equal(game.recordAstraSupportReward({ ...transaction, productId: 'unrelated' }), null);
assert.equal(game.recordAstraSupportReward({ ...transaction, transactionId: '' }), null);
assert.equal(game.exchangeShopWallet().astra, 170);
assert.equal(game.recordAstraSupportReward(transaction).added, 100);
assert.equal(game.loadProfile().exchangeShop.astra, 270);
assert.equal(game.loadProfile().exchangeShop.rewardedAds, 9);
assert.equal(game.loadProfile().premiumTransactions['48'], productId);

game.profile = game.loadProfile();
assert.equal(game.recordAstraSupportReward(transaction).added, 0);
assert.equal(game.exchangeShopWallet().astra, 270);

const previousWallet = game.profile.exchangeShop;
const previousTransactions = game.profile.premiumTransactions;
game.saveProfile = () => { throw new Error('Storage unavailable'); };
assert.equal(game.recordAstraSupportReward({ ...transaction, transactionId: '49' }), null);
assert.equal(game.profile.exchangeShop, previousWallet);
assert.equal(game.profile.premiumTransactions, previousTransactions);
game.localScenario = { ephemeral: true };
assert.equal(game.recordAstraSupportReward(transaction), null);

async function checkExchangeScreen() {
  const player = new BattleGame();
  const handlers = {};
  const button = { addEventListener(name, action) { handlers.code = action; } };
  const status = {};
  const balance = {};
  const list = { addEventListener() {} };
  const dialog = {
    open: false,
    style: { setProperty() {} },
    querySelector(selector) {
      return { ul: list, output: balance, '[role="status"]': status, '[data-astra-support-code]': button }[selector];
    },
    addEventListener() {},
    showModal() { this.open = true; }
  };
  const els = {
    'astra-exchange': dialog,
    'login-bonus': { contains: () => false },
    'login-bonus-open': { getBoundingClientRect: () => ({ bottom: 0 }) }
  };
  let pendingTransactions = [];
  const finished = [];
  const store = {
    async addListener(name, action) { handlers.updated = action; },
    async pending() { return { transactions: pendingTransactions }; },
    async redeemOfferCode() {
      pendingTransactions = [transaction, { productId: 'unrelated', transactionId: '50', verified: true }];
      return { transaction };
    },
    async finish({ transactionId }) {
      assert.equal(player.loadProfile().premiumTransactions[transactionId], productId);
      finished.push(transactionId);
      pendingTransactions = pendingTransactions.filter(entry => entry.transactionId !== transactionId);
    }
  };
  context.window.arseneGame = player;
  context.window.Capacitor = { getPlatform: () => 'ios', Plugins: { ArseneStoreKit: store } };
  context.window.addEventListener = () => {};
  context.document = {
    getElementById: id => els[id],
    addEventListener(name, action) { handlers[name] = action; }
  };
  player.exchangeShopState = () => ({ balance: player.exchangeShopWallet().astra, products: [] });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/astra_exchange_screen.js'), 'utf8'), context);
  handlers.click({ target: { closest: () => button } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(button.hidden, false);
  assert.equal(button.disabled, false);
  await handlers.code();
  assert.equal(balance.textContent, '270');
  assert.match(status.textContent, /100 アストラ/);
  assert.deepEqual(finished, ['48']);
  assert.equal(pendingTransactions[0].productId, 'unrelated');

  pendingTransactions.push({ ...transaction, transactionId: '51' });
  handlers.updated({ productId });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(balance.textContent, '370');
  assert.deepEqual(finished, ['48', '51']);
}

checkExchangeScreen().then(() => {
  console.log('Astra support reward regression: ok');
}).catch(error => { console.error(error); process.exitCode = 1; });
