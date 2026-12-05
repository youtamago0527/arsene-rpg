const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = process.env.ARSENE_TEST_SOURCE || path.resolve(__dirname, '..');
const context = { window: {}, document: {}, addEventListener() {} };
vm.createContext(context);
for (const file of ['data.js', 'future_data.js', 'release_content.js', 'game.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'js', file), 'utf8'), context, { filename: file });
}

const { BattleGame, ARSENE_DATA: data } = context.window;
const game = Object.create(BattleGame.prototype);
game.profile = game.freshProfile();
game.profile.currentJob = 'martialArtist';
game.profile.weaponMastery.martial = { level: 4, exp: 0 };
game.equippedWeapon = () => ({ weaponType: 'martial' });
game.equipTabsHtml = () => '';
game.traitWeaponExpMult = () => 1;
game.masteryExpNeeded = () => 1;
const panel = {};

game.syncSkillUnlocks();
game.renderWeaponArtsPanel(panel);
assert.doesNotMatch(panel.innerHTML, /data-arts-open="stunningPalm"/, '震撃は武器学Lv4で未習得');

let stored;
game.saveProfile = () => { stored = JSON.stringify(game.profile); };
assert.equal(game.grantWeaponExp(1, 'martial').after, 5);
assert.ok(JSON.parse(stored).learnedWeaponSkills.includes('stunningPalm'), 'Lv5に到達したその場で保存');
game.profile = JSON.parse(stored);
game.artsOpenId = 'stunningPalm';
game.renderWeaponArtsPanel(panel);
assert.match(panel.innerHTML, /data-arts-open="stunningPalm"/, '武器学習得技が武器技一覧に出る');
assert.match(panel.innerHTML, /使用条件<\/span><b>素手/, '素手専用条件が分かる');
assert.doesNotMatch(panel.innerHTML, /RANK (undefined|null)/);

game.usesBareFists = () => false;
game.panel = html => { panel.innerHTML = html; };
game.button = (name, label, id, disabled) => `<button data-id="${id}"${disabled ? ' disabled' : ''}>${name} ${label}</button>`;
game.canPaySkillCosts = () => true;
game.skillCostLabel = () => 'MP';
game.skillListDetail = () => '';
game.bindActions = () => {};
game.showWeaponArts();
assert.match(panel.innerHTML, /data-id="stunningPalm" disabled>震撃 素手で使用可能/);
game.usesBareFists = () => true;
game.showWeaponArts();
assert.match(panel.innerHTML, /data-id="stunningPalm">震撃 MP/);

game.profile.level = 4;
assert.ok(game.combatSkillList().some(s => s.id === 'blueNote'), '習得済みのキャラ技がスキルに出る');
assert.ok(!game.combatSkillList().some(s => s.id === 'blueEcho' || s.id === 'meditation'), 'パッシブと未習得技は非表示');
game.profile.level = 5;
assert.ok(game.combatSkillList().some(s => s.id === 'meditation'), '新たに習得したキャラ技が出る');
game.profile.currentJob = 'phantomThief';
assert.ok(!game.combatSkillList().some(s => s.id === 'blueNote'), 'ファントムシーフの専用スロットを維持');

assert.equal(data.skills.preciousSky.guitarTreeId, 'versicrellGuitar');
game.profile.learnedWeaponSkills.push('preciousSky');
game.artsType = 'instrument';
game.unlockedWeaponTypes = () => [{ id: 'instrument', name: '楽器' }];
game.equippedWeapon = () => ({ weaponType: 'instrument' });
game.renderWeaponArtsPanel(panel);
assert.match(panel.innerHTML, /data-arts-open="preciousSky"/, '装備を替えても習得記録に残る');
game.showWeaponArts();
assert.doesNotMatch(panel.innerHTML, /data-id="preciousSky"/, '専用ギター以外では使えない');

const katanaArts = ['quickDraw', 'moonReversal', 'scarletMoment'];
game.profile.currentJob = 'warrior';
game.profile.selectedCharacter = 'roga';
game.profile.learnedWeaponSkills = JSON.parse(JSON.stringify(katanaArts));
game.artsType = 'sword';
game.unlockedWeaponTypes = () => [{ id: 'sword', name: '剣' }];
game.equippedWeapon = () => data.weapons.phantomSword;
game.artsOpenId = 'quickDraw';
game.renderWeaponArtsPanel(panel);
assert.match(panel.innerHTML, /使用条件<\/span><b>刀を装備/);
assert.doesNotMatch(panel.innerHTML, /空蝉断ち/, '未習得の刀技の名前は伏せる');

let battleActions;
game.bindActions = actions => { battleActions = actions; };
game.showWeaponArts();
for (const id of katanaArts) {
  assert.match(panel.innerHTML, new RegExp(`data-id="${id}" disabled>[^<]*刀装備が必要`));
  assert.equal(battleActions[id], undefined);
}
game.equippedWeapon = () => data.weapons.d4MoonKatana;
let selectedArt;
game.chooseTarget = id => { selectedArt = id; };
game.showWeaponArts();
for (const id of katanaArts) {
  assert.match(panel.innerHTML, new RegExp(`data-id="${id}">[^<]*MP`));
  battleActions[id]();
  assert.equal(selectedArt, id);
}
assert.deepEqual(Array.from(game.profile.learnedWeaponSkills), katanaArts, '装備変更後も既存の習得記録を保持');

game.profile.learnedWeaponSkills = Object.values(data.skills)
  .filter(skill => skill.weaponType === 'sword' && skill.sparkRank != null && skill.id !== 'quickDraw')
  .map(skill => skill.id);
game.isNoGrowthJob = () => false;
game.sparkChanceFor = () => 1;
game.equippedWeapon = () => data.weapons.phantomSword;
assert.equal(game.rollSpark(game.basicAttackSkill().id), null, '通常の剣で刀専用技が閃かない');
game.equippedWeapon = () => data.weapons.d4MoonKatana;
assert.equal(game.rollSpark(game.basicAttackSkill().id)?.id, 'quickDraw', '刀では引き続き閃ける');

console.log('learned skill visibility regression: ok');
