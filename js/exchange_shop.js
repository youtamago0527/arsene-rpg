(() => {
  'use strict';

  const D = window.ARSENE_DATA;
  const proto = BattleGame.prototype;
  const config = D.exchangeShop = {
    name: '裏ショップ',
    keeper: 'カズ',
    currency: { store: 'exchangeShop', id: 'astra', name: 'アストラ', quantity: 100 },
    supportReward: { productId: 'com.arsene.remix.astra_support_100', quantity: 100 },
    rewardedAds: { required: 10, licensedRequired: 3, quantity: 100 },
    products: [
      { id: 'ad-skip-ticket', name: '広告スキップ券', en: 'AD SKIP TICKET', store: 'premium', itemId: 'adSkipTickets', quantity: 1, price: 100 },
      { id: 'chaos-arcana', en: 'CHAOS ARCANA', store: 'inventory', itemId: 'arcanaChaos', quantity: 1, price: 100 },
      { id: 'otherworld-ticket', name: '異世界探索券', en: 'EXPLORATION TICKET', store: 'premium', itemId: 'otherworldTickets', quantity: 1, price: 300 },
      { id: 'exp-boost', en: 'EXP ×2 (1 DAY)', store: 'inventory', itemId: 'astraExpBoost', quantity: 1, price: 600 },
      { id: 'reincarnation-arcana', en: 'REINCARNATION ARCANA', store: 'inventory', itemId: 'rebirthArcana', quantity: 1, price: 1000 },
      { id: 'protection-arcana', en: 'PROTECTION ARCANA', store: 'inventory', itemId: 'protectionArcana', quantity: 1, price: 200 },
      { id: 'blessed-protection-arcana', en: 'BLESSED PROTECTION ARCANA', store: 'inventory', itemId: 'blessedProtectionArcana', quantity: 1, price: 500 },
      { id: 'health-potions', store: 'inventory', itemId: 'potion', quantity: 3, price: 100 },
      { id: 'mana-potions', store: 'inventory', itemId: 'manaPotion', quantity: 3, price: 100 }
    ]
  };

  function owned(store, id) {
    const count = Number(store?.[id]);
    return Number.isSafeInteger(count) && count > 0 ? count : 0;
  }

  function productName(product) {
    return product.name || D.items[product.itemId].name;
  }

  proto.exchangeShopWallet = function () {
    const wallet = this.profile[config.currency.store] || {};
    const balance = owned(wallet, config.currency.id) + owned(wallet, 'coins') * 100;
    const { coins: legacyCoins, ...current } = wallet;
    return { ...current, astra: balance };
  };

  proto.recordAstraSupportReward = function (transaction) {
    const { productId, quantity } = config.supportReward;
    const id = String(transaction?.transactionId || '');
    if (this.localScenario?.ephemeral || transaction?.verified !== true
        || transaction.productId !== productId || !/^[1-9][0-9]*$/.test(id)) return null;

    const profile = this.profile;
    const previousWallet = profile.exchangeShop;
    const previousTransactions = profile.premiumTransactions;
    const previousProduct = previousTransactions?.[id];
    if (previousProduct && previousProduct !== productId) return null;

    try {
      if (!previousProduct) {
        const wallet = this.exchangeShopWallet();
        profile.exchangeShop = { ...wallet, astra: wallet.astra + quantity };
        profile.premiumTransactions = { ...previousTransactions, [id]: productId };
        this.saveProfile();
      }
      // Loading a game also restores exploration and replaces the active profile.
      // StoreKit only needs to check that this transaction reached device storage.
      const saved = JSON.parse(localStorage.getItem(D.settings.saveKey));
      if (saved?.premiumTransactions?.[id] !== productId) throw new Error('Astra reward save failed');
      return { transactionId: id, added: previousProduct ? 0 : quantity };
    } catch {
      profile.exchangeShop = previousWallet;
      profile.premiumTransactions = previousTransactions;
      return null;
    }
  };

  proto.rewardedAdAstraProgress = function () {
    const { required: standardRequired, licensedRequired, quantity } = config.rewardedAds;
    const licensed = !!this.profile.premium?.adSkipLicense;
    const counter = licensed ? 'rewardedAdsWithLicense' : 'rewardedAds';
    const required = licensed ? licensedRequired : standardRequired;
    const total = owned(this.profile[config.currency.store], counter);
    return { total, progress: total % required, required, quantity, counter };
  };

  // Q’s OFFERが元の報酬と同じセーブ操作で確定する。
  proto.recordRewardedAdForAstra = function () {
    if (this.localScenario?.ephemeral) return 0;
    const { total, required, quantity, counter } = this.rewardedAdAstraProgress();
    const rewardedAds = total + 1;
    const awarded = rewardedAds % required === 0 ? quantity : 0;
    const wallet = this.exchangeShopWallet();
    this.profile[config.currency.store] = { ...wallet, astra: wallet.astra + awarded, [counter]: rewardedAds };
    return awarded;
  };

  proto.exchangeShopState = function () {
    const { name, keeper, currency, products } = config;
    const balance = this.exchangeShopWallet().astra;
    return {
      name, keeper, currencyName: currency.name, balance,
      products: products.map(product => ({
        id: product.id, name: productName(product), en: product.en, price: product.price, quantity: product.quantity,
        owned: owned(this.profile[product.store], product.itemId),
        affordable: balance >= product.price
      }))
    };
  };

  proto.exchangeShopRedeem = function (productId) {
    if (this.localScenario?.ephemeral) return { ok: false, reason: 'unavailable' };
    const { currency, products } = config;
    const product = products.find(entry => entry.id === productId);
    if (!product) return { ok: false, reason: 'unknownProduct' };

    const previousWallet = this.profile[currency.store];
    const wallet = this.exchangeShopWallet();
    const balance = wallet.astra;
    if (balance < product.price) return { ok: false, reason: 'insufficientCoins' };
    const previousStock = this.profile[product.store];
    const stock = previousStock || {};
    const previousCount = stock[product.itemId];
    const count = owned(stock, product.itemId) + product.quantity;
    const name = productName(product);
    const remaining = balance - product.price;
    this.profile[currency.store] = { ...wallet, [currency.id]: remaining };
    this.profile[product.store] = stock;
    stock[product.itemId] = count;

    try {
      this.saveProfile();
    } catch {
      this.profile[currency.store] = previousWallet;
      if (previousCount === undefined) delete stock[product.itemId];
      else stock[product.itemId] = previousCount;
      this.profile[product.store] = previousStock;
      return { ok: false, reason: 'saveFailed' };
    }
    return { ok: true, id: productId, name, quantity: product.quantity, owned: count, balance: remaining };
  };
})();
