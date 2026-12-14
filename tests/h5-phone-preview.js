// Only copied to a test-mode Pages build. The game initializes after this script.
(() => {
  const data = window.ARSENE_DATA;
  data.settings.saveKey = 'arsene-h5-phone-test-v1';
  window.addEventListener('DOMContentLoaded', () => {
    const game = window.arseneGame;
    const enemy = data.enemies.myrthi;
    const row = game.bossMaterialDropRows(enemy)[0];
    const name = data.items[row.itemId].name;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'ボス再戦のテストを開始';
    game.showResult('広告テスト', '専用セーブでミルティ再戦の勝利画面を開きます。', 'H5 TEST', '');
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
