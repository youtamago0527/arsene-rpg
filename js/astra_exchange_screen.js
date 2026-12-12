(() => {
  'use strict';

  const login = document.getElementById('login-bonus');
  const dialog = document.getElementById('astra-exchange');
  const notice = document.getElementById('login-bonus-open');
  const list = dialog.querySelector('ul');
  const balance = dialog.querySelector('output');
  const status = dialog.querySelector('[role="status"]');
  const codeButton = dialog.querySelector('[data-astra-support-code]');
  const numberFormat = new Intl.NumberFormat('ja-JP');
  const exchangedProducts = new Set();
  let lastExchange = null;
  let exchangeMessage = '';
  let supportMessage = '';
  let returnToLogin = false;
  let redeemingCode = false;
  let syncingSupportReward = false;

  function supportStore() {
    const capacitor = window.Capacitor;
    const store = capacitor?.Plugins?.ArseneStoreKit;
    return capacitor?.getPlatform?.() === 'ios' && typeof store?.redeemOfferCode === 'function' ? store : null;
  }

  function positionBelowStatus() {
    const edge = Math.ceil(notice.getBoundingClientRect().bottom + 7);
    dialog.style.setProperty('--astra-top', `${edge}px`);
  }

  function render(game, focusProduct = document.activeElement?.dataset?.astraProduct) {
    const state = game.exchangeShopState();
    balance.textContent = numberFormat.format(state.balance);
    list.innerHTML = state.products.filter(product => product.en).map(product => {
      const disabled = !product.affordable || game.localScenario?.ephemeral;
      const text = product.affordable ? '交換' : 'アストラ不足';
      return `<li><article>
        <img src="assets/ui/astra-exchange/${product.id}.webp" alt="">
        <h3>${product.name}</h3>
        <small lang="en">${product.en}</small>
        <span class="astra-owned">所持数 ${numberFormat.format(product.owned)}個</span>
        <p class="astra-price" aria-label="交換数${product.quantity}個、価格${product.price}アストラ"><span>${numberFormat.format(product.price)}</span><span class="astra-quantity">×${product.quantity}</span></p>
        <button type="button" data-astra-product="${product.id}" aria-label="${product.name} ${text}" ${disabled ? 'disabled' : ''}>${text}</button>
      </article></li>`;
    }).join('');
    const message = [exchangeMessage, supportMessage].filter(Boolean).join(' ');
    if (status.textContent !== message) status.textContent = message;
    codeButton.hidden = !supportStore();
    codeButton.disabled = redeemingCode || syncingSupportReward || !!game.localScenario?.ephemeral;
    if (focusProduct && dialog.open) {
      const button = list.querySelector(`[data-astra-product="${focusProduct}"]:enabled`);
      (button || dialog.querySelector('button[type="submit"]')).focus({ preventScroll: true });
    }
  }

  function showSupportMessage(game, message) {
    supportMessage = message;
    render(game);
  }

  async function claimSupportReward(game, store, redeemedTransaction) {
    if (syncingSupportReward || game.localScenario?.ephemeral) return;
    syncingSupportReward = true;
    codeButton.disabled = true;
    const profile = game.profile;
    let added = 0;
    let failed = false;
    try {
      const pending = await store.pending().catch(() => { failed = true; return null; });
      const productId = window.ARSENE_DATA.exchangeShop.supportReward.productId;
      const transactions = new Map([...(pending?.transactions || []), redeemedTransaction]
        .filter(transaction => transaction?.productId === productId)
        .map(transaction => [transaction.transactionId, transaction]));
      for (const transaction of transactions.values()) {
        if (game.profile !== profile) break;
        const reward = game.recordAstraSupportReward(transaction);
        if (!reward) { failed = true; continue; }
        added += reward.added;
        try { await store.finish({ transactionId: reward.transactionId }); }
        catch { failed = true; }
      }
    } catch {
      failed = true;
    } finally {
      syncingSupportReward = false;
      codeButton.disabled = redeemingCode || !!game.localScenario?.ephemeral;
      if (dialog.open && game.profile === profile) {
        if (added) {
          showSupportMessage(game, `${numberFormat.format(added)} アストラを受け取りました。`);
          game.audio?.sfx?.('confirm');
        } else if (failed) {
          showSupportMessage(game, 'コード報酬の受け取りを確認できませんでした。交換所を開き直してお試しください。');
        }
      }
    }
  }

  function checkSupportReward() {
    const game = window.arseneGame;
    const store = supportStore();
    if (dialog.open && game && store && !redeemingCode) void claimSupportReward(game, store);
  }

  function openExchange({ fromLogin = false } = {}) {
    const game = window.arseneGame;
    if (!game || dialog.open) return;
    exchangeMessage = '';
    supportMessage = '';
    exchangedProducts.clear();
    lastExchange = null;
    render(game);
    returnToLogin = fromLogin;
    if (fromLogin) login.close();
    positionBelowStatus();
    dialog.showModal();
    dialog.scrollTop = 0;
    checkSupportReward();
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-open-astra-exchange]');
    if (button) openExchange({ fromLogin: login.contains(button) });
  });
  window.addEventListener('resize', () => { if (dialog.open) positionBelowStatus(); });
  window.addEventListener('focus', checkSupportReward);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkSupportReward(); });

  codeButton.addEventListener('click', async () => {
    const game = window.arseneGame;
    const store = supportStore();
    if (!game || !store || redeemingCode || syncingSupportReward || game.localScenario?.ephemeral) return;
    redeemingCode = true;
    showSupportMessage(game, '');
    try {
      const result = await store.redeemOfferCode();
      if (result?.status === 'unsupported') {
        showSupportMessage(game, 'App Storeでコードを入力してから、交換所を開き直してください。');
      } else if (result?.status !== 'cancelled') {
        await claimSupportReward(game, store, result?.transaction);
      }
    } catch {
      showSupportMessage(game, 'コードの受け取りを確認できませんでした。App Storeで入力した場合は、交換所を開き直してください。');
    } finally {
      redeemingCode = false;
      codeButton.disabled = !!game.localScenario?.ephemeral;
    }
  });

  dialog.addEventListener('close', () => {
    const game = window.arseneGame;
    const panel = document.getElementById('menu-panel');
    if (game && !document.getElementById('menu-screen').hidden) {
      const name = panel?.dataset.panel;
      const showsTickets = ['lenny', 'otherworld', 'otherworld-select'].includes(name);
      if (!panel?.hidden && exchangedProducts.size && (name === 'items' || (showsTickets && exchangedProducts.has('otherworld-ticket')))) {
        const scrollTop = panel.scrollTop;
        const restoreFocus = document.activeElement?.hasAttribute('data-open-astra-exchange');
        game.renderMenuPanel(name);
        panel.scrollTop = scrollTop;
        if (restoreFocus) panel.querySelector('[data-open-astra-exchange]')?.focus({ preventScroll: true });
      }
      if (returnToLogin) game.openLoginBonus();
    }
    returnToLogin = false;
  });

  list.addEventListener('click', event => {
    const button = event.target.closest('[data-astra-product]');
    const game = window.arseneGame;
    if (!game || !dialog.open || !button || button.disabled) return;
    const id = button.dataset.astraProduct;
    const now = performance.now();
    if (lastExchange?.id === id && now - lastExchange.at < 500) return;
    lastExchange = { id, at: now };
    const result = game.exchangeShopRedeem(id);
    if (result.ok) {
      exchangedProducts.add(id);
      exchangeMessage = `${result.name}を${numberFormat.format(result.quantity)}個交換しました。現在の所持数は${numberFormat.format(result.owned)}個です。`;
    } else {
      exchangeMessage = result.reason === 'insufficientCoins' ? 'アストラが不足しています。' : '交換できませんでした。';
    }
    render(game, id);
    if (result.ok) game.audio.sfx('confirm');
  });

  async function listenForStoreUpdates() {
    try {
      await supportStore()?.addListener?.('storeTransactionUpdated', ({ productId }) => {
        if (productId === window.ARSENE_DATA.exchangeShop.supportReward.productId) checkSupportReward();
      });
    } catch { /* Opening the exchange still checks for unfinished transactions. */ }
  }
  void listenForStoreUpdates();
})();
