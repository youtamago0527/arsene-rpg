const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({ window: {}, addEventListener() {} });
for (const file of ['data.js', 'future_data.js', 'release_content.js', 'otherworld_data.js', 'game.js', 'exchange_shop.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', file), 'utf8'), context, { filename: file });
  context.BattleGame = context.window.BattleGame;
}

const data = context.window.ARSENE_DATA;
const game = Object.create(context.BattleGame.prototype);
game.profile = game.freshProfile();
game.profile.inventory = { potion: 1, manaPotion: 0, arcanaChaos: 2, otherworldShard: 9, rebirthArcana: 0 };
game.profile.exchangeShop = { astra: 5000 };
game.totalStats = () => game.profile.baseStats;
const saves = new Map();
context.localStorage = { setItem: (key, value) => saves.set(key, value), getItem: key => saves.get(key) };
const panel = {};
const render = tab => {
  game.itemTab = tab;
  game.renderItemsPanel(panel);
  return panel.innerHTML;
};

const specialProducts = [
  ['protection-arcana', 'protectionArcana'],
  ['blessed-protection-arcana', 'blessedProtectionArcana'],
  ['reincarnation-arcana', 'rebirthArcana']
];
const initial = render('consumable');
for (const [, id] of specialProducts) assert.ok(!initial.includes(data.items[id].name));

for (const [product] of specialProducts) assert.equal(game.exchangeShopRedeem(product).ok, true);
assert.equal(game.exchangeShopRedeem('protection-arcana').ok, true);
game.profile = game.loadProfile();
const inventory = render('consumable');
for (const [, id] of specialProducts) {
  const item = data.items[id];
  const quantity = id === 'protectionArcana' ? 2 : 1;
  assert.ok(inventory.includes('<b>' + item.name + '</b><small>' + item.description + '</small></div><strong>×' + quantity + '</strong>'), item.name);
  assert.doesNotMatch(inventory, new RegExp('data-(?:use-arcana|use-item|equip-item)="' + id + '"'));
}
assert.match(inventory, /CONSUMABLE<\/span><i>5<\/i>/);
assert.match(inventory, /data-use-arcana="arcanaChaos"/);
assert.ok(!inventory.includes(data.items.otherworldShard.name));

for (const tab of ['weapon', 'armor']) {
  const inventory = render(tab);
  for (const [, id] of specialProducts) assert.ok(!inventory.includes(data.items[id].name));
}
console.log('Astra exchange special inventory regression: ok');
