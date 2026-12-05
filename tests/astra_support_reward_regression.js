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
console.log('Astra support reward regression: ok');
