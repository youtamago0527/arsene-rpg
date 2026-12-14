// Only copied to a test-mode Pages build. The game initializes after this script.
(() => {
  const data = window.ARSENE_DATA;
  data.settings.saveKey = 'arsene-h5-phone-test-v1';
  window.addEventListener('DOMContentLoaded', () => {
    const game = window.arseneGame;
    const enemy = data.enemies.myrthi;
    const row = game.bossMaterialDropRows(enemy)[0];
    const name = data.items[row.itemId].name;
    const provider = window.arseneWebBossAds;
    provider.preload();
    const offer = provider.offer;
    const title = document.getElementById('result-title');
    const message = document.getElementById('result-copy');
    message.setAttribute('role', 'status');
    function savedQuantity() {
      try {
        const save = JSON.parse(localStorage.getItem(data.settings.saveKey) || '{}');
        return Number(save.inventory?.[row.itemId] || 0);
      } catch { return null; }
    }
    provider.offer = options => {
      const before = Number(game.profile.inventory[row.itemId] || 0);
      return offer({
        ...options,
        finish(viewed, reason) {
          options.finish(viewed, reason);
          const after = Number(game.profile.inventory[row.itemId] || 0);
          const counts = name + '：' + before + '個 → ' + after + '個';
          if (viewed && after === before + 1 && savedQuantity() === after) {
            title.textContent = '受取成功';
            message.textContent = '広告を最後まで視聴しました。' + counts + '（保存済み）';
          } else if (viewed || after !== before) {
            title.textContent = '要確認';
            message.textContent = counts + '。視聴結果と保存した個数の一致を確認できませんでした。';
          } else {
            title.textContent = '追加なし';
            const closed = ['declined', 'dismissed'].includes(reason);
            message.textContent = (closed ? '視聴を完了する前に閉じました。' : '広告の視聴完了を確認できませんでした。') + counts;
          }
          document.getElementById('rewards').textContent = '';
        }
      });
    };
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'ボス再戦のテストを開始';
    game.showResult('広告テスト', '専用セーブでミルティ再戦の勝利画面を開きます。', 'H5 TEST', '');
    const saved = savedQuantity();
    if (saved !== null) message.textContent = 'このブラウザのテスト報酬：' + name + ' ' + saved + '個（累計）';
    document.getElementById('rewards').append(button);
    document.getElementById('result-menu').hidden = true;
    button.onclick = () => {
      button.disabled = true;
      game.finished = true;
      game.profile.flags.lastBattleResult = 'victory';
      game.battleRewards = { drops: {}, newRecipes: [] };
      game.showResult('VICTORY', 'ミルティ再戦・テスト用勝利', 'H5 TEST', '');
      document.getElementById('rewards').textContent =
        name + ' ×' + (game.profile.inventory[row.itemId] || 0) + ' 所持。テストでは広告完了で1個追加します。';
      game.offerRepeatBossMaterialDrop({ ...enemy, dropTable: [{ ...row, chance: 1 }] }, false);
    };
  });
})();
