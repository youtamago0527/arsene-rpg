// LV.30 options use the same native and equipped passive lists as earlier job abilities.
(() => {
  'use strict';
  const D = window.ARSENE_DATA, P = window.BattleGame?.prototype;
  if (!D || !P) return;
  const level = 30;
  const options = {
    warrior: ['鋼の呼吸','heavyHitMp',.05,'最大HPの20％以上のダメージを一度に受けると、最大MPの5％を回復（1ターン1回）'],
    martialArtist: ['無手の昂り','fistCriticalPower',.18,'素手の通常攻撃が会心になると、その一撃の与ダメージ＋18％'],
    mage: ['魔力の残火','lowMpSpell',.06,'MPが30％以下で攻撃魔法スキルを当てると、最大MPの6％を回復（1ターン1回）'],
    priest: ['灯火の祈り','emergencyWard',.20,'HP50％以下から直接回復魔法でHPを回復すると、次に受ける一撃のダメージ−20％'],
    magicKnight: ['交響の転調','alternateAttack',.15,'前ターンに当てた攻撃と異なる系統（物理・魔法）で、与ダメージ＋15％'],
    guardian: ['盾返しの構え','guardShieldPower',.20,'防御中にダメージを受けると、次に使う盾攻撃の与ダメージ＋20％'],
    dualBlade: ['双刃の息継ぎ','offHandMp',.04,'左手の追撃が命中すると、最大MPの4％を回復（1ターン1回）'],
    ronin: ['刃の間合い','evadeKatanaDiscount',2,'攻撃を回避すると、次に使う消費MPのある刀技のMP消費−2（最低1）'],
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

  function recoverMpOnce(game, type) {
    const p = game.player, rate = power(game, type);
    if (!rate || !p || p.hp <= 0 || p.buffs?.job30RecoveryTurns?.[type] === game.turn) return false;
    const max = p.stats.maxMp;
    const gain = Math.min(max - p.mp, Math.ceil(max * rate));
    if (gain <= 0) return false;
    p.mp += gain;
    ((p.buffs ||= {}).job30RecoveryTurns ||= {})[type] = game.turn;
    game.floating(document.getElementById('ren'), 'MP +' + gain, 'heal');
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
      recovered = recoverMpOnce(this, 'offHandMp');
    } else {
      if (skill.kind === 'magical' && this.player.mp <= this.player.stats.maxMp * .30) {
        recovered = recoverMpOnce(this, 'lowMpSpell') || recovered;
      }
      if (power(this, 'alternateAttack')) {
        const buffs = this.player.buffs ||= {};
        if (buffs.job30Style?.turn !== this.turn) buffs.job30PreviousStyle = buffs.job30Style;
        buffs.job30Style = {style:attackStyle(this, skill), turn:this.turn};
      }
    }
    if (weakened(target, this.turn)) recovered = recoverMpOnce(this, 'weakenedTargetMp') || recovered;
    if (recovered) this.persistVitals();
  };

  P.job30ReceiveDamage = function (actual) {
    const p = this.player;
    if (actual <= 0 || p.hp <= 0) return;
    if (actual >= p.stats.maxHp * .20) recoverMpOnce(this, 'heavyHitMp');
    if (p.buffs?.guardUntil === this.turn && power(this, 'guardShieldPower')) p.buffs.job30GuardReady = true;
  };

  P.job30PrepareSkill = function (skill) {
    const buffs = this.player.buffs, bonus = power(this, 'guardShieldPower');
    if (!bonus || !buffs?.job30GuardReady || skill.target === 'self' ||
        skill.weaponType !== 'shield') return skill;
    delete buffs.job30GuardReady;
    return {...skill, job30ShieldBonus:bonus};
  };

  P.job30DamageMultiplier = function (skill, critical = false) {
    const buffs = this.player?.buffs, current = buffs?.job30Style;
    const previous = current?.turn === this.turn ? buffs.job30PreviousStyle : current;
    const alternates = previous?.turn === this.turn - 1 && skill.id !== 'offHandStrike' &&
      previous.style !== attackStyle(this, skill);
    const fistCritical = critical && skill.id === 'martialStrike' && this.usesBareFists();
    return (1 + (skill.job30ShieldBonus || 0)) * (1 + (alternates ? power(this, 'alternateAttack') : 0)) *
      (1 + (fistCritical ? power(this, 'fistCriticalPower') : 0));
  };

  P.job30AfterDirectHeal = function (gained) {
    if (gained > 0 && this.player.hp - gained <= this.player.stats.maxHp * .50 && power(this, 'emergencyWard')) {
      this.player.buffs.job30WardReady = true;
    }
  };

  P.job30MitigateHit = function (damage) {
    if (damage <= 0 || !this.player.buffs?.job30WardReady) return damage;
    delete this.player.buffs.job30WardReady;
    return Math.round(damage * (1 - power(this, 'emergencyWard')));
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
