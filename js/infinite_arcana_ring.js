(() => {
  'use strict';
  const D = window.ARSENE_DATA, P = window.BattleGame?.prototype;
  if (!P || !D.infiniteGearV2) return;

  const NAME = '或世盗リング';
  const MAX_LEVEL = 200_001; // Original ceiling of 1,000,000 wins at 5 wins per level.
  const ringImage = '<img class="is-ring-icon" src="assets/ui/infinite-arcana-ring.png" alt="">';
  const catalogue = D.infiniteGearV2.ops;
  const definitions = new Map(catalogue.map(op => [op.key, op]));
  const levelGates = [1, 5, 10, 20, 30];
  const tabs = [['base', '基礎能力'], ['attack', '攻撃'], ['guard', '防御・回復'], ['explore', '探索']];
  const guards = new Set([
    'healingPowerPercent', 'lifeStealRate', 'hitMpRecoveryRate', 'mpEfficiencyRate', 'firstHitWardRate',
    'physicalDamageReductionPercent', 'magicDamageReductionPercent', 'guardMpRate', 'turnHealRate', 'victoryHealRate', 'potionBoostRate'
  ]);
  const baseStats = new Set(['str','vit','mag','mnd','agi','dex','luk','maxHp','maxMp','attackPower','magicAttackPower','defensePower','magicDefensePower']);
  const isBase = op => !op.stats && op.key.endsWith('Rate') && baseStats.has(op.key.slice(0, -4));
  const tabOf = op => op.uncappedGrowth ? 'explore' : op.stats || isBase(op) ? 'base' : guards.has(op.key) ? 'guard' : 'attack';
  const upgradeTier = op => isBase(op) ? 0 : op.grade;
  const gateLevel = op => levelGates[upgradeTier(op)];
  const labelOf = op => ({
    normalDungeonExpRate: '奏廊の獲得EXP',
    normalDungeonGoldRate: '奏貨の獲得量'
  })[op.key] || op.label;
  const safeCount = value => Number.isSafeInteger(value) && value > 0 ? Math.min(1_000_000, value) : 0;
  const num = value => D.infiniteGear.number(value);
  const maxRank = op => op.values?.length || 5;
  const optionValue = (op, rank) => rank > 0 ? op.values?.[rank - 1] ?? rank * 2 : 0;
  const costFor = (op, rank) => rank + upgradeTier(op) + (op.stats?.length >= 4 ? 2 : 0);
  const pointsAt = level => Math.ceil(level / 5);
  // From Lv.1 the steps are 5, 7, 9, ... wins. After k level-ups their sum is k * (k + 4).
  const threshold = k => k * (k + 4);
  const maxGrowth = threshold(MAX_LEVEL - 1);
  function growth(state) {
    const wins = Number.isSafeInteger(state.wins) && state.wins > 0 ? Math.min(state.wins, maxGrowth) : 0;
    const effective = Math.min(wins + state.legacyWinCredit, maxGrowth);
    const steps = Math.floor(Math.sqrt(effective + 4)) - 2;
    const level = steps + 1;
    return { wins, level, progress: effective - threshold(steps), required: level === MAX_LEVEL ? 0 : 5 + 2 * steps };
  }
  function totalPoints(level) {
    const whole = Math.floor(level / 5);
    return (5 * whole * (whole + 1)) / 2 + (level % 5) * (whole + 1);
  }

  P.isArcanaRingState = function () {
    const account = this.arcanaRingAccount;
    if (!account?.owned || this.localScenario || Object.keys(this.profile?.infiniteScoreDebug || {}).length) return null;
    const saves = this.profile.infiniteArcanaRing ||= {};
    const state = saves[account.owner] ||= { wins:0, legacyWinCredit:0, highestFloor:0, resetCount:account.resetCount, ranks:{} };
    if (state.legacyWinCredit === undefined) {
      // Preserve earned levels and the actual 0–4 wins already made toward the next level.
      state.wins = safeCount(state.wins);
      const steps = Math.floor(state.wins / 5);
      state.legacyWinCredit = threshold(steps) - 5 * steps;
    }
    if (!Number.isSafeInteger(state.resetCount) || state.resetCount < account.resetCount) {
      state.ranks = {};
      state.resetCount = account.resetCount;
    }
    state.ranks ||= {};
    return state;
  };

  P.isArcanaRingWallet = function (account) {
    if (!account?.owner) return;
    const current = this.arcanaRingAccount;
    if (current?.owner === account.owner && current.resetCount > account.resetCount) return;
    this.arcanaRingAccount = account;
    if (this.isArcanaRingState()) this.saveProfile();
  };

  P.isArcanaRingTree = function () {
    const state = this.isArcanaRingState();
    if (!state) return null;
    const current = growth(state);
    let spent = 0;
    for (const op of catalogue) {
      const rank = Math.min(maxRank(op), safeCount(state.ranks[op.key]));
      for (let step = 1; step <= rank; step++) spent += costFor(op, step);
    }
    return { state, ...current, remaining: Math.max(0, totalPoints(current.level) - spent), spent };
  };

  function conditions(op, tree) {
    const result = [];
    const level = gateLevel(op);
    if (tree.level < level) result.push(`リングLv.${level}`);
    if (op.minFloor && safeCount(tree.state.highestFloor) < op.minFloor) result.push(`装備して${op.minFloor}F以降で勝利`);
    return result;
  }

  P.isUpgradeArcanaRing = function (key) {
    const tree = this.isArcanaRingTree(), op = definitions.get(key);
    if (!tree || !op || conditions(op, tree).length) return false;
    const next = safeCount(tree.state.ranks[key]) + 1;
    if (next > maxRank(op) || tree.remaining < costFor(op, next)) return false;
    tree.state.ranks[key] = next;
    this.isClampGearVitals();
    this.saveProfile();
    return true;
  };

  P.isEquippedArcanaRing = function (run = this.isRun?.()) {
    return !!(run?.arcanaRingOwner && run.arcanaRingOwner === this.arcanaRingAccount?.owner && this.isArcanaRingState());
  };

  P.isArcanaRingGear = function () {
    const run = this.isRunForEquipment?.();
    if (!run || !this.isEquippedArcanaRing(run) || run.equipment?.accessory) return null;
    const state = this.isArcanaRingState();
    return {
      gearVersion:2, uid:'infinite_arcana_ring', itemId:'infinite_arcana_ring', name:NAME, slot:'accessory', obtainedFloor:run.floor,
      baseStats:{},
      ops:catalogue.flatMap(op => {
        const rank = Math.min(maxRank(op), safeCount(state.ranks[op.key]));
        return rank && (!op.minFloor || run.floor >= op.minFloor)
          ? [{key:op.key,grade:D.infiniteGearV2.grades[op.grade],value:optionValue(op,rank)}] : [];
      })
    };
  };

  P.isArcanaRingRewardRate = function (key) {
    const gear = this.isArcanaRingGear();
    return gear ? 1 + (D.infiniteGear.optionRates([gear])[key] || 0) : 1;
  };

  P.isGrowArcanaRing = function () {
    const run = this.isRun?.();
    if (!this.isEquippedArcanaRing(run) || run.equipment?.accessory) return;
    const state = this.isArcanaRingState(), before = growth(state);
    if (before.required) state.wins = before.wins + 1;
    state.highestFloor = Math.max(safeCount(state.highestFloor), safeCount(run.floor));
    const after = growth(state).level;
    if (after !== before.level) this.isLog(`${NAME} Lv.${after} ／ 育成pt +${pointsAt(after)}`);
  };

  P.isArcanaRingProgressHtml = function () {
    const run = this.isRun?.();
    if (!this.isEquippedArcanaRing(run) || run.equipment?.accessory) return '';
    const { level, progress, required } = this.isArcanaRingTree();
    return `<div class="xp-cell is-ring-progress"><small>${NAME} Lv.${num(level)}</small>
      <div class="meter exp is-ring-meter" data-ring-filled="${progress > 0 || !required}"><i style="width:${required ? progress * 100 / required : 100}%"></i><output>${required ? `${progress}/${required}勝` : 'MAX'}</output></div></div>`;
  };

  P.isToggleArcanaRing = function () {
    const run = this.isRun?.();
    if (!run || !this.isArcanaRingState()) return;
    if (this.isEquippedArcanaRing(run)) delete run.arcanaRingOwner;
    else {
      run.arcanaRingOwner = this.arcanaRingAccount.owner;
      if (run.equipment) delete run.equipment.accessory;
    }
    this.isClampGearVitals();
    this.saveProfile();
  };

  P.isArcanaRingBagHtml = function () {
    const tree = this.isArcanaRingTree();
    if (!tree) return '';
    return `<section class="is-ring-bag"><div class="is-ring-identity">${ringImage}<div><strong>${NAME}</strong><small>Lv.${num(tree.level)} ／ 育成pt ${num(tree.remaining)}</small></div></div>
      <button type="button" data-ring-action="equip">${this.isEquippedArcanaRing() ? '外す' : '装備'}</button>
      <button type="button" data-ring-action="tree">OPツリー</button></section>`;
  };

  function treeHtml(game, selectedTab) {
    const { state, level, remaining, progress, required, spent } = game.isArcanaRingTree();
    const nextAward = pointsAt(level + 1);
    const visible = catalogue.filter(op => tabOf(op) === selectedTab);
    const renderNode = op => {
      const rank = Math.min(maxRank(op), safeCount(state.ranks[op.key])), next = rank + 1;
      const locked = conditions(op, {state,level}), cost = costFor(op,next);
      if (locked.length) return `<div class="is-ring-node is-ring-locked"><b>？？？</b><small>解放条件　${locked.join(' ＋ ')}</small></div>`;
      const effect = op.stats?.map(stat => definitions.get(stat + 'Rate')?.label).join('・');
      return `<div class="is-ring-node"><div><b>${labelOf(op)}</b><small>${effect || (op.minFloor ? `${op.minFloor}F以降に発動` : '')}</small></div>
        <span>+${num(optionValue(op,rank))}%${next <= maxRank(op) ? ` → +${num(optionValue(op,next))}%` : ''}</span>
        <button type="button" data-ring-upgrade="${op.key}" ${cost > remaining || next > maxRank(op) ? 'disabled' : ''}>
          ${next > maxRank(op) ? '最大' : `強化 ${cost} pt`}</button></div>`;
    };
    const stages = levelGates.map(gate => {
      const nodes = visible.filter(op => gateLevel(op) === gate);
      if (!nodes.length) return '';
      return `<section class="is-ring-stage" aria-label="リングLv.${gate}で解放">
        <h3>${gate === 1 ? '初期解放' : `リングLv.${gate}`}</h3><div class="is-ring-ops">${nodes.map(renderNode).join('')}</div></section>`;
    }).join('');
    return `<section class="is-ring-growth"><strong>Lv.${num(level)}</strong><span>育成pt <b>${num(remaining)}</b></span>
      <div aria-hidden="true" class="is-ring-meter" data-ring-filled="${progress > 0 || !required}"><i style="width:${required ? progress * 100 / required : 100}%"></i></div>
      <p>${required ? `次のLvまであと${required - progress}勝。Lv.${num(level + 1)}で+${num(nextAward)} pt。` : 'リングLvは最大です。'}</p>
      <p>Lv.1〜5は各1 pt、Lv.6〜10は各2 pt。以降も5 Lvごとに+1 ptずつ増加。</p></section>
      <nav class="is-ring-tabs" aria-label="OP分類">${tabs.map(([id,label]) =>
        `<button type="button" data-ring-tab="${id}" aria-pressed="${id === selectedTab}">${label}</button>`).join('')}</nav>
      <div class="is-ring-stages">${stages}</div>
      <footer class="is-ring-foot"><span>全リセットで育成ptを返還</span>
        <button type="button" data-ring-action="reset" ${!spent || !game.arcanaRingAPI ? 'disabled' : ''}>全リセット</button></footer>`;
  }

  P.isOpenArcanaRing = function (shop = false) {
    if (!shop && !this.isArcanaRingTree()) return;
    const game = this;
    document.getElementById('is-arcana-ring-dialog')?.remove();
    const dialog = document.createElement('dialog');
    dialog.id = 'is-arcana-ring-dialog';
    dialog.setAttribute('aria-labelledby','is-arcana-ring-title');
    dialog.innerHTML = `<header class="is-ring-hero"><div><small>${shop ? 'アルカナショップ' : 'すべての能力を奪え。'}</small><h2 id="is-arcana-ring-title">${NAME}</h2></div>
      <button type="button" data-ring-action="close" aria-label="閉じる">×</button></header><div data-ring-content></div><p data-ring-status role="status"></p>`;
    const content = dialog.querySelector('[data-ring-content]'), status = dialog.querySelector('[data-ring-status]');
    const trigger = document.activeElement;
    let tab = 'base', busy = false, confirmKind = null;
    let wallet = game.arcanaRingAccount;

    function render() {
      if (confirmKind && wallet) {
        const reset = confirmKind === 'reset', price = reset ? wallet.resetPoints : wallet.purchasePoints;
        content.innerHTML = `<p>${num(price)} アルカナptで${reset ? 'すべてのOPをリセットしますか？ リングLvは残ります。' : `${NAME}を交換しますか？`}</p>
          <div class="is-ring-actions"><button type="button" data-ring-action="cancel">戻る</button>
          <button type="button" data-ring-action="confirm" ${busy ? 'disabled' : ''}>確定</button></div>`;
      } else if (game.isArcanaRingTree()) {
        content.innerHTML = treeHtml(game,tab);
        if (shop && wallet) content.insertAdjacentHTML('afterbegin', `<p class="is-ring-balance">所持アルカナpt　${num(wallet.points)}</p>`);
      } else {
        content.innerHTML = `<p>すべての能力を奪え。</p><p>無限奏廊専用。装備して勝利を重ねると育ち、既存OPを選んで強化できます。</p>${
          wallet ? `<p>所持 ${num(wallet.points)} pt ／ 交換 ${num(wallet.purchasePoints)} pt</p>
          <button type="button" data-ring-action="purchase" ${wallet.points < wallet.purchasePoints || busy ? 'disabled' : ''}>交換する</button>`
          : '<p>アルカナpt残高を確認しています…</p>'}`;
      }
    }

    async function transact(kind) {
      busy = true;
      status.textContent = '';
      render();
      try {
        wallet = await game.arcanaRingAPI(kind, wallet);
        game.isArcanaRingWallet(wallet);
        confirmKind = null;
        status.textContent = kind === 'purchase' ? `${NAME}を交換しました。` : 'OPを全リセットし、育成ptを返還しました。';
      } catch (error) {
        status.textContent = error.message || '通信できませんでした。';
      } finally {
        busy = false;
        if (dialog.isConnected) render();
      }
    }

    dialog.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target || busy) return;
      if (target.hasAttribute('data-ring-tab')) { tab = target.dataset.ringTab; render(); return; }
      if (target.hasAttribute('data-ring-upgrade')) {
        if (game.isUpgradeArcanaRing(target.dataset.ringUpgrade)) render();
        return;
      }
      const action = target.dataset.ringAction;
      if (action === 'close') dialog.close();
      if (action === 'purchase') { confirmKind = action; render(); }
      if (action === 'reset' && wallet) { confirmKind = action; render(); }
      if (action === 'cancel') { confirmKind = null; render(); }
      if (action === 'confirm' && confirmKind) void transact(confirmKind);
    });
    dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    dialog.addEventListener('close', () => { dialog.remove(); trigger?.focus(); }, {once:true});
    document.body.appendChild(dialog);
    dialog.showModal();
    render();
    if (shop && game.arcanaRingAPI) {
      busy = true;
      void game.arcanaRingAPI().then(current => {
        wallet = current;
        game.isArcanaRingWallet(wallet);
      }).catch(error => { status.textContent = error.message || '通信できませんでした。'; })
        .finally(() => { busy = false; if (dialog.isConnected) render(); });
    }
  };

  document.addEventListener('click', event => {
    const button = event.target.closest('.is-ring-bag [data-ring-action]');
    const game = window.arseneGame;
    if (!button || !game?.isRun()) return;
    if (button.dataset.ringAction === 'tree') game.isOpenArcanaRing();
    if (button.dataset.ringAction === 'equip') {
      game.isToggleArcanaRing();
      const panel = document.getElementById('menu-panel');
      if (panel.dataset.panel === 'infinite-score-equipment') game.isRenderEquipment(panel);
      else game.isRenderBag(panel, true);
    }
  });
})();
