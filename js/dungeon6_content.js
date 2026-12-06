(() => {
  'use strict';
  const D = window.ARSENE_DATA;
  if (D.dungeons.some(dungeon => dungeon.id === 'dungeon6')) return;
  const background = 'assets/bg/dungeon6/chromatic-observatory.webp';
  const art = file => 'assets/enemy-characters/dungeon6/' + file + '.webp';
  const battleMusic = '音楽系/戦闘用/D6-五光のフーガ.mp3';
  const bossMusic = '音楽系/戦闘用/D6-六光の審判.mp3';
  const D6_STAT_MULTIPLIER = 30;
  const scaleD6Stats = stats => Object.fromEntries(
    Object.entries(stats).map(([key, value]) => [key, value * D6_STAT_MULTIPLIER])
  );
  const moth = { id: 'prismMoth', name: '彩玻璃の夜蛾', sprite: art('prism-moth'),
    stats: scaleD6Stats(D.enemies.venomWeaver.stats), statRoundingUnit: (D.enemies.venomWeaver.statRoundingUnit ?? 1) * D6_STAT_MULTIPLIER,
    ai: [{ id: 'soulBolt', name: '分光鱗粉', kind: 'magic', weight: .7 }, { id: 'attack', name: '薄刃の翅', kind: 'physical', weight: .3 }] };
  const hound = { id: 'mirrorHound', name: '黒鏡の猟犬', sprite: art('mirror-hound'),
    stats: scaleD6Stats(D.enemies.repeatedHunter.stats), statRoundingUnit: (D.enemies.repeatedHunter.statRoundingUnit ?? 1) * D6_STAT_MULTIPLIER,
    ai: [{ id: 'ratBite', name: '反照の牙', kind: 'physical', weight: .6 }, { id: 'attack', name: '鏡爪', kind: 'physical', weight: .4 }] };
  const surveyor = { id: 'astralSurveyor', name: '星環の測律機', sprite: art('astral-surveyor'),
    stats: scaleD6Stats(D.enemies.repeatedHunter.stats), statRoundingUnit: (D.enemies.repeatedHunter.statRoundingUnit ?? 1) * D6_STAT_MULTIPLIER,
    ai: [{ id: 'soulBolt', name: '星環照射', kind: 'magic', weight: .55 }, { id: 'attack', name: '振子撃', kind: 'physical', weight: .45 }] };
  const stageRewardRate = stage => 2 ** stage;
  const stageMultiplier = stage => 20 ** (stage - 1);
  const bossBaseStats = scaleD6Stats(D.enemies.ostina.stats);
  function bossStats(stage, hpRate = 1, statRate = 1) {
    return Object.fromEntries(Object.entries(bossBaseStats).map(([stat, base]) =>
      [stat, Math.round(base * (stat === 'maxHp' ? hpRate : statRate)) * stageMultiplier(stage)]));
  }
  function corridorScale(index, stats) {
    const multiplier = stageMultiplier(index + 1);
    const scale = Object.fromEntries(Object.keys(stats).map(stat => [stat === 'maxHp' ? 'hp' : stat, multiplier]));
    scale.rewards = stageRewardRate(index + 1);
    return scale;
  }
  const chromatia = { ...D.futureBosses.chromatia, devOnly: false, futureOnly: false, contentState: 'released', balanceState: 'released',
    sprite: art('chromatia'), kind: 'boss', bossRank: 'dungeonBoss', music: bossMusic, ignoreFloorStatScale: true, stats: bossStats(6),
    background: 'assets/bg/dungeon6/boss-celestial-orrery.jpg', element: '光', weaknesses: ['闇'],
    ai: [{ id: 'soulBolt', name: '五光の変奏', kind: 'magic', weight: .6 }, { id: 'attack', name: '彩律の槍', kind: 'physical', weight: .4 }]
  };
  const valga = {
    id: 'd6MidBoss1', name: '鎖殻のヴァルガ', nameEn: 'VALGA',
    kind: 'boss', bossRank: 'midBoss', ignoreFloorStatScale: true,
    sprite: 'assets/enemy-characters/dungeon6/d6-midboss-01.png',
    background: 'assets/bg/dungeon6/boss-drowned-chamber.jpg',
    music: '音楽系/戦闘用/D6-水底の鎖.mp3',
    stats: bossStats(2, .35, .60), element: '水', weaknesses: ['雷'],
    ai: [
      { id: 'ratBite', name: '鎖殻の強襲', kind: 'physical', weight: .5 },
      { id: 'attack', name: '断ち切る大鋏', kind: 'physical', weight: .3 },
      { id: 'soulBolt', name: '深水の震動', kind: 'magic', weight: .2 }
    ]
  };
  const miretriol = {
    id: 'd6MidBoss2', name: 'ミレトリオル', nameEn: 'MIRETRIOL',
    kind: 'boss', bossRank: 'midBoss', form: 1, ignoreFloorStatScale: true,
    background: 'assets/bg/dungeon6/boss-moonlit-conservatory.jpg',
    sprite: art('miretriol-form1'), battleScale: 1.13, element: '光', weaknesses: ['音'], music: '音楽系/戦闘用/D6-ミレトリオル-I-GLITTER-HAZE.mp3', stats: bossStats(4, .15, .66),
    form2: { sprite: art('miretriol-form2'), battleScale: 1.18, element: '雷', weaknesses: ['氷'], music: '音楽系/戦闘用/D6-ミレトリオル-II-DANCING-MIRROR.mp3', stats: bossStats(4, .20, .72) },
    form3: { sprite: art('miretriol-form3'), battleScale: 1.16, element: '闇', weaknesses: ['光'], music: '音楽系/戦闘用/D6-ミレトリオル-III-PAPER-UMBRELLA.mp3', stats: bossStats(4, .25, .78) },
    attacks: {
      vulgar: { id: 'vulgar', name: 'vulgar', kind: 'physical' },
      haze: { id: 'glitterHaze', name: 'glitter haze', kind: 'magic', powerRate: .80, mdefRate: .35 },
      claws: { id: 'guromadara', name: 'グロマダラ', kind: 'physical', powerRate: 1.15 },
      mirror: { id: 'noInsider', name: 'NO insider', kind: 'magic', powerRate: .55, reflectRate: .20, reflectHpCap: .15 },
      umbrella: { id: 'umbrella', name: 'アンブレラ', kind: 'magic', powerRate: 1.65, unavoidable: true }
    }
  };
  const enemies = [moth, hound, surveyor, valga, miretriol, chromatia];
  const shard = 'd6PrismShard', core = 'd6OrbitCore';
  D.items[shard] = { id: shard, name: '彩律結晶', category: 'material', rarity: 'rare', description: '属性回廊の振動を閉じ込めた結晶。天文堂の装備に加工できる。' };
  D.items[core] = { id: core, name: '星環の核', category: 'material', rarity: 'epic', description: '測律機や守護者を駆動する天球儀の核。' };
  function gear(id, name, slot, stats, description) {
    D.items[id] = { id, name, slot, category: 'equipment', stars: 4, rarity: 'epic', catalogDungeon: 'dungeon6', description };
    const table = slot === 'rightHand' ? D.weapons : slot === 'accessory' ? D.accessories : D.armors;
    table[id] = { id, name, slot, ...stats };
  }
  gear('d6PrismStaff', '彩律の観測杖', 'rightHand', {
    weaponType: 'staff', attackMotion: 'staffCast', battleSprite: D.weapons.mageStaff.battleSprite,
    magicAttackPower: 59, bonuses: { mag: 8, maxMp: 14 }
  }, '六つの属性光を集める杖。魔法攻撃と最大MPを補う。');
  gear('d6OrbitCoat', '星環の法衣', 'body', {
    defensePower: 48, magicDefensePower: 58, bonuses: { mnd: 7, maxHp: 55 }
  }, '測律機の薄い金属環を織り込んだ、魔法防御に優れた法衣。');
  gear('d6SixlightBrooch', '六光のブローチ', 'accessory', {
    bonuses: { mnd: 10, maxMp: 24 }
  }, '六色の光を束ねるクロマティアの留め具。精神と最大MPが上がる。');
  gear('d6RuneSpear', '星彩の紋槍', 'rightHand', {
    weaponType: 'spear', attackPower: 58, bonuses: { str: 6, mag: 6 }
  }, 'クロマティアの五属性を宿す槍。力と魔力で攻撃する。');
  function recipe(id, kind, gold, shards, cores) {
    D.recipes[id] = { id, name: D.items[id].name, craftCategory: kind, dungeonId: 'dungeon6', materialUnlockId: shard,
      resultItemId: id, resultCount: 1, gold, materials: [{ itemId: shard, count: shards }, { itemId: core, count: cores }] };
  }
  recipe('d6PrismStaff', 'weapon', 3600, 10, 4);
  recipe('d6OrbitCoat', 'armor', 3100, 8, 3);
  function reward(enemy, exp, min, max, drops, bossStage) {
    // Boss encounters bypass floor scaling, including during rematches.
    const rate = bossStage ? stageRewardRate(bossStage) : 1;
    Object.assign(enemy, { dungeonId: 'dungeon6', sparkLevel: enemy.kind === 'boss' ? 60 : 45,
      exp: exp * rate, gold: { min: min * rate, max: max * rate },
      dropTable: drops.map(([itemId, chance]) => ({ itemId, chance })) });
  }
  reward(moth, 570, 290, 390, [[shard, .55]]);
  reward(hound, 650, 330, 445, [[shard, .42], [core, .14]]);
  reward(surveyor, 720, 360, 480, [[core, .45], [shard, .25]]);
  reward(valga, 2400, 1400, 1750, [[shard, 1], [core, .7], ['d6OrbitCoat', .015]], 2);
  reward(miretriol, 3200, 1850, 2320, [[core, 1], [shard, .85], ['d6PrismStaff', .015]], 4);
  reward(chromatia, 5600, 3350, 4250, [[core, 1], [shard, 1], ['d6SixlightBrooch', .02], ['d6RuneSpear', .02]], 6);
  const recoveredGuitar = {
    id: 'recoveredJuniorGuitar', name: '《後輩にあげたけどやっぱり回収したギター》',
    nameEn: 'THE GUITAR I TOOK BACK', dungeonId: 'dungeon6',
    source: 'secretGuitar', guitarSkillTree: 'versicrellGuitar'
  };
  D.items[recoveredGuitar.id] = {
    ...recoveredGuitar, category: 'equipment', slot: 'rightHand', rarity: 'legendary', stars: 5,
    catalogDungeon: recoveredGuitar.dungeonId,
    archiveHint: '入手経路不明。彩律天文堂には、持ち主のもとへ戻った一本があるらしい。',
    description: '一度は後輩に譲ったものの、やっぱり手放せず取り戻したギター。工房での強化はできない。'
  };
  D.weapons[recoveredGuitar.id] = {
    ...recoveredGuitar, weaponType: 'instrument', battlePose: 'guitar',
    weaponSprite: 'guitar_versicrell', attackMotion: 'soundCast', damageStat: 'dex',
    power: 7.4, magicAttackPower: 1300, guitarSeriesId: 'secretGuitar', enchantable: false,
    bonuses: { dex: 52, mag: 42, agi: 22, critBonus: .14 },
    effects: { criticalRateBonus: .14, magicDamagePercent: .22 }
  };
  D.guitarSeries.entries.push({
    dungeonId: recoveredGuitar.dungeonId, itemId: recoveredGuitar.id,
    dropEnemyId: miretriol.id, skillTreeId: recoveredGuitar.guitarSkillTree
  });
  miretriol.dropTable.push({ itemId: recoveredGuitar.id, chance: D.guitarSeries.policy.defaultDropChance });
  const rooms = [
    ['火', '氷', moth, hound], ['水', '雷', hound, moth],
    ['風', '火', moth, surveyor], ['土', '音', surveyor, hound],
    ['雷', '氷', hound, surveyor], ['光', '闇', surveyor, moth]
  ];
  const dungeon = {
    id: 'dungeon6', name: '彩律天文堂', nameEn: 'CHROMATIC OBSERVATORY', unlockCondition: 'dungeon5Clear',
    background, thumbnail: background, music: battleMusic, bossId: chromatia.id,
    midBossGates: [{ afterFloor: 2, enemyId: 'd6MidBoss1' }, { afterFloor: 4, enemyId: 'd6MidBoss2' }],
    description: '各回廊は10連勝で踏破。途中帰還・敗北でその回廊の連勝はリセットされる。踏破した回廊は記録される。',
    floors: rooms.map(([element, weakness, main, secondary], index) => ({
      id: 'd6f' + (index + 1), name: element + 'の回廊', element, weaknesses: [weakness], background, thumbnail: background, materials: [shard, core],
      description: '敵の属性：' + element + ' ／ 弱点：' + weakness + '。10連勝で踏破。途中セーブなし。',
      consecutiveOnly: true, winsToClear: 10, enemyScale: corridorScale(index, main.stats),
      encounterProgression: [{ minWins: 0, count: [2, 3], pool: [{ id: main.id, weight: 6 }, { id: secondary.id, weight: 4 }] }]
    }))
  };
  D.futureContent.releaseFlags.d6Released = true;
  D.musicScores.chromatic = { ...D.musicScores.chromatic, devOnly: false, futureOnly: false, contentState: 'released' };
  const spear = D.weaponTypes.find(type => type.id === 'spear');
  const lancer = D.jobs.runeLancer;
  for (const definition of [spear, lancer, D.items.runeLancerProof, D.futureBossRewards.chromatia, D.skills.chromaticShift,
    ...Object.values(D.skills).filter(skill => skill.jobId === lancer.id || skill.weaponType === spear.id)]) {
    delete definition.devOnly;
    delete definition.futureOnly;
    definition.contentState = definition.balanceState = 'released';
  }
  D.futureJobIds = D.futureJobIds.filter(id => id !== lancer.id);
  const transfer = lancer.traits.runeTransfer;
  transfer.skillIds = transfer.elements.map(element => {
    const id = 'runeTransfer_' + element;
    D.skills[id] = { id, name: '魔紋転写・' + D.elementWeakness.labels[element][0], nameEn: 'RUNE TRANSFER',
      source: 'job', jobId: lancer.id, type: 'ACTIVE', kind: 'support', target: 'self', mp: transfer.mp,
      effect: { type: 'runeTransfer', element }, requiresWeaponType: 'spear' };
    return id;
  });
  D.skills.fiveRuneStars.requiresWeaponType = 'spear';
  D.jobUnlockTutorials.runeLancer = { proofItemId: 'runeLancerProof', role: lancer.description,
    build: '星彩の紋槍を右手に装備。力と魔力の両方が攻撃力に加算されます。',
    tips: ['スキルの魔紋転写で槍に属性を付与。1行動を使い、その戦闘中は切替可能。', 'Lv.20の五紋連星は火・氷・雷・光・闇で1回ずつ攻撃します。'] };
  for (const enemy of enemies) D.enemies[enemy.id] = enemy;
  D.dungeons.push(dungeon);
})();
