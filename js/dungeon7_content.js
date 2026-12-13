(() => {
  'use strict';
  const D = window.ARSENE_DATA;
  if (D.dungeons.some(dungeon => dungeon.id === 'dungeon7')) return;
  const d6 = D.dungeons.find(dungeon => dungeon.id === 'dungeon6');
  const background = 'assets/bg/dungeon7/requiem-hall.webp';
  const finalScale = d6.floors.at(-1).enemyScale;
  const prototypes = D.futureContent.dungeon7.enemies;
  const scarab = prototypes.find(enemy => enemy.id === 'knellScarab');
  const equipmentId = 'bestFriendGuitar';
  const guitar = D.guitarSeries.entries.find(entry => entry.itemId === equipmentId);
  guitar.dropEnemyId = 'hollowOrganist';
  for (const def of [D.items[equipmentId], D.weapons[equipmentId], D.musicScores.requiem, D.futureBossRewards.eclaim]) {
    def.devOnly = def.futureOnly = false;
    def.contentState = 'released';
  }

  D.musicScores.requiem.description = '第七奏卿エクレイムから盗み出した、終幕の凱歌の楽譜。';

  // Preserve the prototype stat profiles at the scale of the final D6 corridor.
  for (const [index, enemy] of prototypes.entries()) {
    const stats = Object.fromEntries(Object.entries(D.enemies.prismMoth.stats).map(([key, value]) => {
      const ratio = (enemy.stats[key] || 1) / (scarab.stats[key] || 1);
      return [key, Math.round(value * finalScale[key === 'maxHp' ? 'hp' : key] * 1.1 * ratio)];
    }));
    const gold = 27000 + index * 3000;
    D.enemies[enemy.id] = { ...enemy, devOnly: false, futureOnly: false, contentState: 'released', stats,
      exp: 50000 + index * 5000, gold: { min: gold, max: gold + 5000 }, sparkLevel: 65,
      dropTable: enemy.id === guitar.dropEnemyId ? [{ itemId: equipmentId, chance: D.guitarSeries.policy.defaultDropChance }] : [] };
  }

  const eclaim = D.futureBosses.eclaim;
  D.enemies[eclaim.id] = {
    ...eclaim, devOnly: false, futureOnly: false, contentState: 'released', kind: 'boss', bossRank: 'dungeonBoss',
    sprite: 'assets/enemy-characters/dungeon7/eclaim-illustrated.webp', background,
    music: '音楽系/戦闘用/D7-エクレイム-終命の鎮魂曲.mp3', element: '闇', weaknesses: ['光'], ignoreFloorStatScale: true,
    stats: Object.fromEntries(Object.entries(D.enemies.chromatia.stats).map(([key, value]) => [key, Math.round(value * 1.5)])),
    exp: 530000, gold: { min: 320000, max: 400000 }, sparkLevel: 75, dropTable: [],
    ai: [
      { id: 'funeralBlade', name: '葬送の刃', kind: 'physical' },
      { id: 'knellPrelude', name: '弔鐘の予奏', kind: 'magic' },
      { id: 'finalRequiem', name: '終命の鎮魂曲', kind: 'physical', unavoidable: true, pierceRate: .5, powerRate: 1.3, hpCostRate: .04 }
    ]
  };
  const midId = 'roseCantor';
  // Split the chapel guardian's original HP budget across three movements.
  const vavelStats = (hpRate, statRate) => Object.fromEntries(
    Object.entries(D.enemies[eclaim.id].stats).map(([key, value]) =>
      [key, Math.round(value * (key === 'maxHp' ? hpRate : statRate))])
  );
  D.enemies[midId] = {
    id: midId, dungeonId: 'dungeon7', name: 'ヴァベル', enName: 'VAVEL',
    kind: 'boss', bossRank: 'midBoss', title: '第一形態・緋薔薇の奏者', form: 1, phaseCount: 3,
    sprite: 'assets/enemy-characters/dungeon7/rose-cantor-illustrated.webp', background,
    music: '音楽系/戦闘用/ドリス.mp3', battleScale: 1.28, ignoreFloorStatScale: true,
    stats: vavelStats(.15, .65),
    exp: 280000, gold: { min: 150000, max: 190000 }, dropTable: [], sparkLevel: 65,
    ai: [
      { id: 'roseBaton', name: '緋の指揮棒', kind: 'physical', weight: .45 },
      { id: 'thornCadenza', name: 'ドリス', kind: 'magic', weight: .55 }
    ],
    form2: {
      title: '第二形態・堕ちた薔薇天使', sprite: 'assets/enemy-characters/dungeon7/vavel-fallen-angel.webp',
      music: '音楽系/戦闘用/VoiD.mp3', battleScale: 1.30, spriteClass: 'vavel-transformed',
      transitionLine: '薔薇窓の翼が開く。ヴァベルの微笑みの片側で、琥珀色の瞳が縦に裂けた。',
      stats: vavelStats(.20, .75),
      ai: [
        { id: 'thornLunge', name: '荊翼の一閃', kind: 'physical', weight: .35 },
        { id: 'roseRefrain', name: 'VoiD', kind: 'magic', weight: .65 }
      ]
    },
    form3: {
      title: '第三形態・終鐘の薔薇獣', sprite: 'assets/enemy-characters/dungeon7/vavel-cathedral-beast.webp',
      music: '音楽系/戦闘用/irreparable.mp3', battleScale: 1.34, spriteClass: 'vavel-transformed',
      transitionLine: '砕けた冠の下で翼が反り返る。獣となったヴァベルの胸で、最後の鐘が鳴った。',
      stats: vavelStats(.25, .85),
      ai: [
        { id: 'thornSceptre', name: 'Suicide', kind: 'physical', weight: .30 },
        { id: 'lastCadence', name: 'Irreparable', kind: 'magic', weight: .70 }
      ]
    }
  };
  const rooms = [
    ['弔鐘の門', 'knellScarab', 'pallRaven'],
    ['喪章の礼拝堂', 'pallRaven', 'knellScarab'],
    ['鎮魂の祭壇', 'hollowOrganist', 'pallRaven']
  ];
  D.futureContent.releaseFlags.d7Released = true;
  D.dungeons.push({
    id: 'dungeon7', name: '鎮魂曲', nameEn: 'REQUIEM', unlockCondition: 'dungeon6Clear',
    bossId: eclaim.id, midBossId: midId, midBossAfterFloor: 2, background, thumbnail: background, music: '音楽系/戦闘用/D7-弔鐘の回廊.mp3',
    description: '弔鐘の音をたどり、三つの階層の奥に待つ第七奏卿に挑む。',
    floors: rooms.map(([name, main, secondary], index) => {
      const rate = 1 + index * .25;
      return { id: 'd7f' + (index + 1), name, background, thumbnail: background, winsToClear: 5,
        description: '5勝で次の区画への道が開く。',
        enemyScale: { hp: rate, atk: rate, def: rate, mag: rate, mnd: rate, spd: rate, agi: rate, dex: rate, rewards: rate },
        encounterProgression: [{ minWins: 0, count: [1, 2], pool: [{ id: main, weight: 3 }, { id: secondary, weight: 1 }] }] };
    })
  });
})();
