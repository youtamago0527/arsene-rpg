// LV.30 options use the same native and equipped passive lists as earlier job abilities.
(() => {
  'use strict';
  const D = window.ARSENE_DATA, P = window.BattleGame?.prototype;
  if (!D || !P) return;
  const level = 30;
  const options = {
    warrior: ['鋼の呼吸','heavyHitMp',.05,'最大HPの20％以上のダメージを一度に受けると、最大MPの5％を回復（1ターン1回）'],
    martialArtist: ['無手の昂り','fistCriticalHp',.04,'素手の通常攻撃が会心で命中すると、最大HPの4％を回復（1ターン1回）'],
    mage: ['魔力の残火','lowMpSpell',.06,'MPが30％以下で攻撃魔法スキルを当てると、最大MPの6％を回復（1ターン1回）'],
    priest: ['灯火の祈り','emergencyHeal',.25,'HPが50％以下のとき、自分への直接回復魔法の回復量＋25％'],
    magicKnight: ['交響の転調','alternateAttack',.15,'前ターンに当てた攻撃と異なる系統（物理・魔法）で、与ダメージ＋15％'],
    guardian: ['盾返しの構え','guardShieldPower',.20,'防御中にダメージを受けると、次に使う盾攻撃の与ダメージ＋20％'],
    dualBlade: ['双刃の息継ぎ','offHandMp',.04,'左手の追撃が命中すると、最大MPの4％を回復（1ターン1回）'],
    ronin: ['見切り納刀','evadeKatanaDiscount',2,'攻撃を回避すると、次に使う消費MPのある刀技のMP消費−2（最低1）'],
    hunter: ['追い込みの呼吸','weakenedTargetMp',.05,'HP35％以下、または弱体中の敵に命中すると最大MPの5％を回復（1ターン1回）']
  };
  const ids = {};
  for (const [jobId, [name,type,power,effectText]] of Object.entries(options)) {
    const job = D.jobs[jobId];
    if (!job || job.devOnly || job.futureOnly || job.passiveUnlocks?.[level]) continue;
    const id = 'p_job30_' + jobId;
    ids[jobId] = id;
    (job.passiveUnlocks ||= {})[level] = id;
    D.skills[id] = {
      id, name, type:'PASSIVE', source:'job', jobId, unlockJobLevel:level,
      noRebirthEnhancement:true, passiveEffect:{type,power}, effectText
    };
  }

  P.syncJob30Passives = function () {
    const learned = this.learnedPassiveIds();
    for (const [jobId,id] of Object.entries(ids)) {
      if ((this.profile.jobs?.[jobId]?.level || 1) >= level && this.isJobUnlocked(jobId) && !learned.includes(id)) learned.push(id);
    }
  };

  function power(game, type) { return game.activePassiveByType(type)?.passiveEffect?.power || 0; }

  function recoverOnce(game, type, key) {
    const p = game.player, rate = power(game, type);
    if (!rate || !p || p.hp <= 0 || p.buffs?.job30RecoveryTurns?.[type] === game.turn) return false;
    const max = p.stats[key === 'hp' ? 'maxHp' : 'maxMp'];
    const gain = Math.min(max - p[key], Math.ceil(max * rate));
    if (gain <= 0) return false;
    p[key] += gain;
    ((p.buffs ||= {}).job30RecoveryTurns ||= {})[type] = game.turn;
    game.floating(document.getElementById('ren'), key.toUpperCase() + ' +' + gain, 'heal');
    return true;
  }

  function attackStyle(game, skill) {
    if (skill.damageType === 'magical' || skill.kind === 'magical') return 'magic';
    const override = skill.weaponOverrideId && D.weapons[skill.weaponOverrideId];
    const type = skill.weaponType || override?.weaponType || game.equippedWeaponType();
    return game.weaponDamageType(type) === 'magical' ? 'magic' : 'physical';
  }

  function weakened(target, turn) {
    return target.hp <= target.stats.maxHp * .35 || ['defDownUntil','agiDownUntil','mndDownUntil','poisonUntil','burnUntil']
      .some(key => target[key] > 0 && target[key] >= turn) ||
      (target.stunTurns || 0) > 0 || (target.bindTurns || 0) > 0;
  }

  P.job30Hit = function (target, skill, result) {
    if (result.value <= 0 || this.player.hp <= 0) return;
    let recovered = false;
    if (skill.id === 'offHandStrike') {
      recovered = recoverOnce(this, 'offHandMp', 'mp');
    } else {
      if (result.critical && skill.kind === 'weapon' && this.usesBareFists()) recovered = recoverOnce(this, 'fistCriticalHp', 'hp');
      if (skill.kind === 'magical' && this.player.mp <= this.player.stats.maxMp * .30) {
        recovered = recoverOnce(this, 'lowMpSpell', 'mp') || recovered;
      }
      if (power(this, 'alternateAttack')) {
        const buffs = this.player.buffs ||= {};
        if (buffs.job30Style?.turn !== this.turn) buffs.job30PreviousStyle = buffs.job30Style;
        buffs.job30Style = {style:attackStyle(this, skill), turn:this.turn};
      }
    }
    if (weakened(target, this.turn)) recovered = recoverOnce(this, 'weakenedTargetMp', 'mp') || recovered;
    if (recovered) this.persistVitals();
  };

  P.job30ReceiveDamage = function (actual) {
    const p = this.player;
    if (actual <= 0 || p.hp <= 0) return;
    if (actual >= p.stats.maxHp * .20) recoverOnce(this, 'heavyHitMp', 'mp');
    if (p.buffs?.guardUntil === this.turn && power(this, 'guardShieldPower')) p.buffs.job30GuardReady = true;
  };

  P.job30PrepareSkill = function (skill) {
    const buffs = this.player.buffs, bonus = power(this, 'guardShieldPower');
    if (!bonus || !buffs?.job30GuardReady || skill.target === 'self' ||
        skill.weaponType !== 'shield') return skill;
    delete buffs.job30GuardReady;
    return {...skill, job30ShieldBonus:bonus};
  };

  P.job30DamageMultiplier = function (skill) {
    const buffs = this.player?.buffs, current = buffs?.job30Style;
    const previous = current?.turn === this.turn ? buffs.job30PreviousStyle : current;
    const alternates = previous?.turn === this.turn - 1 && skill.id !== 'offHandStrike' &&
      previous.style !== attackStyle(this, skill);
    return (1 + (skill.job30ShieldBonus || 0)) * (1 + (alternates ? power(this, 'alternateAttack') : 0));
  };

  P.job30HealMultiplier = function () {
    return this.player.hp <= this.player.stats.maxHp * .50 ? 1 + power(this, 'emergencyHeal') : 1;
  };

  P.job30KatanaDiscount = function (skill) {
    if (skill?.source !== 'weapon' || !skill.mp || !this.player?.buffs?.job30KatanaReady ||
        (skill.weaponSubtype || skill.requiresWeaponSubtype) !== 'katana' ||
        (skill.weaponType && skill.weaponType !== 'sword') || skill.target === 'self') return 0;
    return power(this, 'evadeKatanaDiscount');
  };

  const oldEvade = P.onEvade;
  P.onEvade = function (event) {
    oldEvade?.call(this, event);
    if (event.defender === 'player' && this.player?.hp > 0 && power(this, 'evadeKatanaDiscount')) {
      (this.player.buffs ||= {}).job30KatanaReady = true;
    }
  };
})();
