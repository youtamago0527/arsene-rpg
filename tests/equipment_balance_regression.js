const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const context = { window: {} };
vm.createContext(context);
for (const file of [
  'js/data.js',
  'js/future_data.js',
  'js/release_content.js',
  'js/d4_extra_enemies.js',
  'js/equipment_progression.js'
]) vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });

const D = context.window.ARSENE_DATA;
const gear = id => D.weapons[id] || D.armors[id] || D.accessories[id];
for (const [stage, expected] of Object.entries({
  d1: { physicalDamageReductionPercent: .03 }, d2: { magicDamageReductionPercent: .04 },
  d2e: { mpCostReductionFlat: 1 }, d3: { receivedHealingPercent: .06 },
  d3e: { victoryMpRestorePercent: .03 }, d4: { receivedCriticalDamageReductionPercent: .12 }
})) {
  const effects = D.accessories[`forge_${stage}_accessory`]?.effects || {};
  for (const [key, value] of Object.entries(expected)) assert.strictEqual(effects[key], value, `${stage}アクセの${key}が効かない`);
}
const workshop3 = Object.values(D.items).filter(item => item.source === 'workshop' && Number(item.stars) === 3);
assert(workshop3.length > 0, '★3工房装備が見つからない');
assert.deepStrictEqual(
  workshop3.filter(item => Object.keys(gear(item.id)?.bonuses || {}).length).map(item => item.id),
  [],
  '★3工房装備に基礎能力補正を付けない'
);

for (const [dungeonId, expectedRate, minimumMagicItems, agiCap] of [
  ['dungeon1', .0040, 3, 2],
  ['dungeon2', .0035, 4, 2]
]) {
  const drops = Object.values(D.items).filter(item => item.catalogDungeon === dungeonId && item.source === 'dropOnly' && Number(item.stars) === 4);
  assert(drops.length > 0, `${dungeonId}の★4が見つからない`);
  assert(drops.filter(item => Number(gear(item.id)?.bonuses?.mag) > 0).length >= minimumMagicItems, `${dungeonId}の魔力装備が不足`);
  assert(drops.every(item => !gear(item.id)?.bonuses?.luk), `${dungeonId}の★4にLUKを付けない`);
  assert(drops.every(item => (gear(item.id)?.bonuses?.agi || 0) <= agiCap), `${dungeonId}のAGI補正が上限超過`);
  for (const item of drops) {
    const enemy = D.enemies[item.dropEnemyId];
    const row = enemy?.dropTable?.find(drop => drop.itemId === item.id);
    assert(row && row.chance === expectedRate, `${item.id}のDROP率が不正`);
  }
}

for (const enemy of Object.values(D.enemies)) {
  const bossEquipment = (enemy.dropTable || []).filter(drop => Number(D.items[drop.itemId]?.stars) === 5 && D.items[drop.itemId]?.source !== 'secretGuitar');
  assert(bossEquipment.every(drop => drop.chance === .01), `${enemy.id}のボス現物率が不正`);
  const secretGuitars = (enemy.dropTable || []).filter(drop => D.items[drop.itemId]?.source === 'secretGuitar');
  assert(secretGuitars.every(drop => drop.chance === D.guitarSeries.policy.defaultDropChance), `${enemy.id}の隠しギター率が不正`);
}

const gameSource = fs.readFileSync('js/game.js', 'utf8');
context.document = {};
context.addEventListener = () => {};
vm.runInContext(gameSource, context, { filename: 'js/game.js' });
const game = Object.create(context.window.BattleGame.prototype);
game.profile = { equipment: { accessory: 'forge_d2e_accessory' } };
game.enchantLevel = () => 0;
game.passiveEffectRate = () => 0;
for (const [level, expected] of [[0, 1], [1, 1.15], [3, 1.45], [4, 1.75], [5, 2.05]])
  assert(Math.abs(game.enchantPowerMultiplier(level) - expected) < 1e-9, `+${level}の強化倍率が不正`);
game.enchantLevel = () => 4;
assert(Math.abs(game.equipmentEffectRate('mpCostReductionFlat') - 1.75) < 1e-9, '+4の装備効果が強化倍率を使わない');
game.enchantLevel = () => 0;
assert.strictEqual(game.skillMpCost({ mp: 6, source: 'job' }), 5, 'JOB魔法のMPが1減らない');
assert.strictEqual(game.skillMpCost({ mp: 1, source: 'weapon' }), 1, 'MP消費が0になってしまう');
game.profile.equipment.accessory = 'forge_d3_accessory';
assert.strictEqual(game.receivedHealAmount(100), 106, '被回復量+6%が反映されない');
game.profile.equipment.accessory = 'forge_d1_accessory';
assert.strictEqual(game.equipmentEffectRate('physicalDamageReductionPercent'), .03, '物理軽減が装備から取得できない');
assert(gameSource.includes("this.equipmentEffectRate('mpCostReductionFlat')"), 'アクセのMP軽減が技コストへ反映されない');
assert(gameSource.includes("this.equipmentEffectRate('victoryMpRestorePercent')"), 'アクセの勝利時MP回復が発動しない');
assert(gameSource.includes("this.equipmentEffectRate('receivedCriticalDamageReductionPercent')"), 'アクセの会心対策が発動しない');
assert(gameSource.includes("if (recipe.dungeonId && !this.isDungeonUnlocked(recipe.dungeonId)) return false;"), '工房のDungeon解放ゲートがない');
assert(gameSource.includes('if (equipmentHits.length) drops.push('), '装備DROPの1個上限がない');


game.profile = game.freshProfile();
const listHtml = () => game.jobListHtml(game.profile.unlockedJobs, game.profile.currentJob);
assert.doesNotMatch(listHtml(), /data-job-detail="(?:ronin|hunter)"/);
assert.deepStrictEqual(Array.from(game.archiveDungeons(), dungeon => dungeon.label), ['D1', 'D2', 'D3']);
game.markBossDefeated('seripes');
assert.deepStrictEqual(Array.from(game.archiveDungeons(), dungeon => dungeon.label), ['D1', 'D2', 'D3', 'D4']);
game.markBossDefeated('astact');
game.unlockJob('ronin');
assert.match(listHtml(), /data-job-detail="ronin"/, 'D4で解放した刀術士が一覧に出る');
assert.deepStrictEqual(Array.from(game.archiveDungeons(), dungeon => dungeon.label), ['D1', 'D2', 'D3', 'D4', 'D5']);
game.markBossDefeated('ostina');
game.unlockJob('hunter');
assert.match(listHtml(), /data-job-detail="hunter"/, 'D5で解放した狩人が一覧に出る');
game.profile.unlockedJobs.push('runeLancer');
assert.doesNotMatch(listHtml(), /data-job-detail="runeLancer"/, '未公開のJOBは通常の一覧に出さない');

for (const [dungeon, bossIds] of [['dungeon4', ['d4MidBoss', 'astact']], ['dungeon5', ['d5MidBoss', 'ostina']]]) {
  const rows = game.archiveEnemyList(dungeon);
  assert.deepStrictEqual(Array.from(rows.filter(row => game.isArchiveBoss(row, dungeon)), row => row.id), bossIds);
  assert.equal(game.archiveCompletionPct(dungeon), 0);
  game.profile.seenEnemies.push(...rows.map(enemy => enemy.id));
  assert.equal(game.archiveCompletionPct(dungeon), 100);
}
assert(game.equipmentArchiveItems('dungeon4').some(item => item.id === 'astact_katana'));
assert.equal(D.weapons.astact_katana.weaponSubtype, 'katana');
assert(game.isTwoHandedWeapon('astact_katana'));
game.profile.currentJob = 'ronin';
game.profile.equipment = { rightHand: 'astact_katana', head: 'astact_hachigane' };
assert.equal(game.activeSetEffects().dexPercent, 5);
Object.assign(game.profile.equipment, { body: 'astact_haori', arms: 'astact_kote' });
assert.equal(game.activeSetEffects().agiPercent, 5);
Object.assign(game.profile.equipment, { feet: 'astact_tabi', accessory: 'astact_magatama' });
assert.equal(game.activeSetEffects().evadeCounterChance, .25);

const d5Workshop = Object.assign(Object.create(context.window.BattleGame.prototype), {
  profile: game.freshProfile(),
  localScenario: { ephemeral: true },
  battleRewards: {},
  workshopTab: 'craft',
  audio: { sfx() {} },
  renderMenuSummary() {},
  renderWorkshopKeepingAnchor() {}
});
const d5ArmorCard = slot => {
  d5Workshop.craftKind = 'armor';
  d5Workshop.craftArmorFilter = slot;
  return d5Workshop.workshopContent();
};
const d5BowTab = () => d5Workshop.craftWeaponTypes().some(type => type.id === 'bow');
for (const id of ['d5HunterBow', 'd5VenomVest', 'd5TrackerCharm']) {
  assert.equal(D.items[id].stars, 3, `${id}が★3工房品になっていない`);
  assert(!D.items[id].legacy && !D.recipes[id].legacy, `${id}の製作が退役扱いになっている`);
}
d5Workshop.markBossDefeated('astact');
assert.doesNotMatch(d5ArmorCard('body'), /data-craft="d5VenomVest"/, '狩律糸の入手前に狩装のレシピが見える');
d5Workshop.applyRewards({ exp: 0, gold: 5000, drops: { hunterThread: 15 } });
assert.match(d5ArmorCard('body'), /data-craft="d5VenomVest"/, '狩律糸を入手しても狩装のレシピが見えない');
assert.doesNotMatch(d5ArmorCard('accessory'), /data-craft="d5TrackerCharm"/, '毒奏核の入手前に標のレシピが見える');
d5Workshop.applyRewards({ exp: 0, gold: 0, drops: { venomCore: 12 } });
assert.match(d5ArmorCard('accessory'), /data-craft="d5TrackerCharm"\s*>製作する/, '素材とGOLDが揃っても標を製作できない');
assert(!d5BowTab(), 'オスティナ撃破前に弓の製作タブが見える');
d5Workshop.profile.bossDefeated.astact = false;
assert.doesNotMatch(d5ArmorCard('body'), /data-craft="d5VenomVest"/, 'D5解放前に狩装のレシピが見える');
assert.doesNotMatch(d5ArmorCard('accessory'), /data-craft="d5TrackerCharm"/, 'D5解放前に標のレシピが見える');
d5Workshop.markBossDefeated('astact');
d5Workshop.craftItem('d5TrackerCharm');
assert.equal(d5Workshop.profile.inventory.d5TrackerCharm, 1);
assert.equal(d5Workshop.profile.inventory.hunterThread, 13);
assert.equal(d5Workshop.profile.inventory.venomCore, 7);
assert.equal(d5Workshop.profile.gold, 3400);
d5Workshop.markBossDefeated('ostina');
d5Workshop.profile.flags.bowUnlocked = true;
d5Workshop.craftKind = 'weapon';
d5Workshop.craftWeaponType = 'bow';
assert.match(d5Workshop.workshopContent(), /data-craft="d5HunterBow"\s*>製作する/, '弓学解放後に狩律の弓を製作できない');

// 1.0.9 saves could own the first-clear bow without the unlock flag.
const legacyHunter = game.freshProfile();
legacyHunter.bossDefeated.ostina = true;
legacyHunter.currentJob = 'hunter';
legacyHunter.unlockedJobs.push('hunter');
legacyHunter.inventory.d5HunterBow = 1;
legacyHunter.inventory.d5VenomVest = 1;
legacyHunter.inventory.d5TrackerCharm = 1;
Object.assign(legacyHunter.equipment, { rightHand: 'd5HunterBow', body: 'd5VenomVest', accessory: 'd5TrackerCharm' });
legacyHunter.weaponMastery.bow = { level: 12, exp: 10 };
delete legacyHunter.flags.bowUnlocked;
context.localStorage = { getItem: () => JSON.stringify(legacyHunter) };
game.profile = game.loadProfile();
assert.equal(game.isWeaponTypeUnlocked('bow'), true);
assert.equal(game.profile.weaponMastery.bow.level, 12);
assert.equal(game.profile.inventory.d5HunterBow, 1);
const d5Stats = game.equipmentCombatStats();
assert.equal(d5Stats.attackPower, 220);
assert.equal(d5Stats.defensePower, 220);
assert.equal(d5Stats.magicDefensePower, 240);
assert.equal(game.equipmentEffectRate('magicDamageReductionPercent'), .08);
assert.equal(game.equipmentEffectRate('criticalRateBonus'), .04 + .05);
assert(game.candidatesForSlot('rightHand').includes('d5HunterBow'));
game.equipSlot = 'rightHand';
game.equipWeaponType = 'bow';
game.equipDeltaSummary = () => [];
const equipmentPanel = {};
game.renderEquipmentPanel(equipmentPanel);
assert.match(equipmentPanel.innerHTML, /data-equip-weapon-tab="bow"/);
assert.match(equipmentPanel.innerHTML, /data-equip-preview="d5HunterBow"/);

delete game.profile.inventory.d5HunterBow;
game.renderEquipmentPanel(equipmentPanel);
assert.match(equipmentPanel.innerHTML, /data-equip-weapon-tab="bow"/);
assert.doesNotMatch(equipmentPanel.innerHTML, /data-equip-preview="d5HunterBow"/);

game.profile = game.freshProfile();
assert.equal(game.isWeaponTypeUnlocked('bow'), false);

console.log('equipment_balance_regression: PASS');
