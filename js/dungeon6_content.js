(() => {
  'use strict';
  const D = window.ARSENE_DATA;
  const d5 = D.dungeons.find(dungeon => dungeon.id === 'dungeon5');
  const background = 'assets/bg/dungeon6/chromatic-observatory.webp';
  const art = file => 'assets/enemy-characters/dungeon6/' + file + '.webp';
  const battleMusic = '音楽系/戦闘用/D6-五光のフーガ.mp3';
  const bossMusic = '音楽系/戦闘用/D6-六光の審判.mp3';
  const D6_STAT_MULTIPLIER = 30;
  const scaleD6Stats = stats => Object.fromEntries(
    Object.entries(stats).map(([key, value]) => [key, value * D6_STAT_MULTIPLIER])
  );
  const moth = { id: 'prismMoth', name: '彩玻璃の夜蛾', sprite: art('prism-moth'),
    stats: scaleD6Stats(D.enemies.venomWeaver.stats), statRoundingUnit: D.enemies.venomWeaver.statRoundingUnit * D6_STAT_MULTIPLIER,
    ai: [{ id: 'soulBolt', name: '分光鱗粉', kind: 'magic', weight: .7 }, { id: 'attack', name: '薄刃の翅', kind: 'physical', weight: .3 }] };
  const hound = { id: 'mirrorHound', name: '黒鏡の猟犬', sprite: art('mirror-hound'),
    stats: scaleD6Stats(D.enemies.repeatedHunter.stats), statRoundingUnit: D.enemies.repeatedHunter.statRoundingUnit * D6_STAT_MULTIPLIER,
    ai: [{ id: 'ratBite', name: '反照の牙', kind: 'physical', weight: .6 }, { id: 'attack', name: '鏡爪', kind: 'physical', weight: .4 }] };
  const surveyor = { id: 'astralSurveyor', name: '星環の測律機', sprite: art('astral-surveyor'),
    stats: scaleD6Stats(D.enemies.repeatedHunter.stats), statRoundingUnit: D.enemies.repeatedHunter.statRoundingUnit * D6_STAT_MULTIPLIER,
    ai: [{ id: 'soulBolt', name: '星環照射', kind: 'magic', weight: .55 }, { id: 'attack', name: '振子撃', kind: 'physical', weight: .45 }] };
  const chromatia = Object.assign(D.futureBosses.chromatia, {
    sprite: art('chromatia'), kind: 'boss', bossRank: 'dungeonBoss', music: bossMusic, ignoreFloorStatScale: true, stats: scaleD6Stats(D.enemies.ostina.stats),
    background: 'assets/bg/dungeon6/boss-celestial-orrery.jpg',
    ai: [{ id: 'soulBolt', name: '五光の変奏', kind: 'magic', weight: .6 }, { id: 'attack', name: '彩律の槍', kind: 'physical', weight: .4 }]
  });
  // Keep the three HP bars collectively below Chromatia's HP as a starting point for playtesting.
  const formStats = (hpRate, statRate) => Object.fromEntries(Object.entries(chromatia.stats)
    .map(([key, value]) => [key, Math.round(value * (key === 'maxHp' ? hpRate : statRate))]));
  const valga = {
    id: 'd6MidBoss1', name: '鎖殻のヴァルガ', nameEn: 'VALGA',
    kind: 'boss', bossRank: 'midBoss', ignoreFloorStatScale: true,
    sprite: 'assets/enemy-characters/dungeon6/d6-midboss-01.png',
    background: 'assets/bg/dungeon6/boss-drowned-chamber.jpg',
    music: '音楽系/戦闘用/D6-水底の鎖.mp3',
    stats: formStats(.35, .60), element: '水', weaknesses: ['雷'],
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
    sprite: art('miretriol-form1'), battleScale: 1.13, music: '音楽系/戦闘用/D6-ミレトリオル-I-GLITTER-HAZE.mp3', stats: formStats(.15, .66),
    form2: { sprite: art('miretriol-form2'), battleScale: 1.18, music: '音楽系/戦闘用/D6-ミレトリオル-II-DANCING-MIRROR.mp3', stats: formStats(.20, .72) },
    form3: { sprite: art('miretriol-form3'), battleScale: 1.16, music: '音楽系/戦闘用/D6-ミレトリオル-III-PAPER-UMBRELLA.mp3', stats: formStats(.25, .78) },
    attacks: {
      vulgar: { id: 'vulgar', name: 'vulgar', kind: 'physical' },
      haze: { id: 'glitterHaze', name: 'glitter haze', kind: 'magic', powerRate: .80, mdefRate: .35 },
      claws: { id: 'guromadara', name: 'グロマダラ', kind: 'physical', powerRate: 1.15 },
      mirror: { id: 'noInsider', name: 'NO insider', kind: 'magic', powerRate: .55, reflectRate: .20, reflectHpCap: .15 },
      umbrella: { id: 'umbrella', name: 'アンブレラ', kind: 'magic', powerRate: 1.65, unavoidable: true }
    }
  };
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
    power: 7.4, magicAttackPower: 1300, guitarSeriesId: 'secretGuitar',
    bonuses: { dex: 52, mag: 42, agi: 22, critBonus: .14 },
    effects: { criticalRateBonus: .14, magicDamagePercent: .22 }
  };
  D.guitarSeries.entries.push({
    dungeonId: recoveredGuitar.dungeonId, itemId: recoveredGuitar.id,
    dropEnemyId: miretriol.id, skillTreeId: recoveredGuitar.guitarSkillTree
  });
  const enemies = [moth, hound, surveyor, valga, miretriol, chromatia];
  for (const enemy of enemies) Object.assign(enemy, { dungeonId: 'dungeon6', devOnly: true, futureOnly: true, exp: 0, gold: 0, dropTable: [] });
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
      id: 'd6f' + (index + 1), name: element + 'の回廊', element, weaknesses: [weakness], background, thumbnail: background, materials: [],
      description: '敵の属性：' + element + ' ／ 弱点：' + weakness + '。10連勝で踏破。途中セーブなし。',
      consecutiveOnly: true, winsToClear: 10, enemyScale: { ...d5.floors[Math.floor(index / 2)].enemyScale },
      encounterProgression: [{ minWins: 0, count: [2, 3], pool: [{ id: main.id, weight: 6 }, { id: secondary.id, weight: 4 }] }]
    }))
  };
  D.futureContent.dungeon6 = { dungeon, enemies };
})();
