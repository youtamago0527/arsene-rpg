(() => {
  'use strict';
  const D = window.ARSENE_DATA;
  const P = window.BattleGame.prototype;
  const job = D.jobs.darkKnight;
  const type = D.weaponTypes.find(entry => entry.id === 'greatsword');
  const sword = 'd7RequiemGreatsword';
  for (const entry of [type, job, D.items.darkKnightProof, D.futureBossRewards.eclaim,
    ...Object.values(D.skills).filter(skill => skill.jobId === job.id || skill.weaponType === type.id)]) {
    delete entry.devOnly;
    delete entry.futureOnly;
    entry.contentState = entry.balanceState = 'released';
  }
  D.futureJobIds = D.futureJobIds.filter(id => id !== job.id);
  for (const skill of Object.values(D.skills)) {
    if (skill.weaponType !== type.id || !skill.prerequisiteSkill) continue;
    skill.sparkExclusive = true;
    skill.sparkFrom = { [skill.prerequisiteSkill]: D.growthBalance?.sparkSourceMultipliers?.direct ?? 2 };
  }
  D.skills.darkness.requiresWeaponType = type.id;
  job.traits.lifeConversion.description = 'HPを支払う技の威力が上がる。';
  job.featureText = '命を削る大剣技と、必中・防御貫通の暗黒を使う。';
  D.items[sword] = { id: sword, name: '終命の大剣', category: 'equipment', slot: 'rightHand',
    rarity: 'epic', stars: 4, catalogDungeon: 'dungeon7', description: '終幕の旋律を宿した両手大剣。' };
  D.weapons[sword] = { id: sword, name: D.items[sword].name, weaponType: type.id, twoHanded: true,
    attackPower: 72, bonuses: { str: 8, vit: 4 } };
  D.jobUnlockTutorials.darkKnight = { proofItemId: 'darkKnightProof', role: job.description,
    build: '終命の大剣を右手に装備。大剣は両手を使い、力で威力が上がります。',
    tips: ['大剣技は通常攻撃から順に閃きます。血十字以降はHPも消費します。',
      'Lv.20の暗黒は最大HPの20%を消費し、必中で防御力の50%を貫通します。'] };

  function grant(profile) {
    if (!profile.bossDefeated?.eclaim && !profile.flags?.dungeon7Clear) return false;
    const firstGrant = !profile.flags.d7JobRewardClaimed;
    profile.flags.greatswordUnlocked = true;
    if (!profile.unlockedJobs.includes(job.id)) profile.unlockedJobs.push(job.id);
    profile.jobs[job.id] ||= { level: 1, exp: 0 };
    profile.weaponMastery[type.id] ||= { level: 1, exp: 0 };
    profile.inventory.darkKnightProof = Math.max(1, profile.inventory.darkKnightProof || 0);
    if (firstGrant) {
      profile.inventory[sword] = Math.max(1, profile.inventory[sword] || 0);
      profile.flags.d7JobRewardClaimed = true;
    }
    return firstGrant;
  }
  P.grantD7Job = function () { return grant(this.profile); };
  P.restoreD7Job = function (profile, saved) {
    if (profile.bossDefeated.eclaim || profile.flags.dungeon7Clear) {
      profile.jobs[job.id] = { level: 1, exp: 0, ...saved.jobs?.[job.id] };
      grant(profile);
    } else {
      profile.unlockedJobs = profile.unlockedJobs.filter(id => id !== job.id);
      profile.flags.greatswordUnlocked = false;
      if (profile.currentJob === job.id) profile.currentJob = profile.initialJob === job.id ? 'mage' : profile.initialJob;
    }
  };

  const skillHpCost = P.skillHpCost;
  P.skillHpCost = function (skill) {
    if (skill?.hpCostRate) return Math.max(1, Math.ceil(this.player.stats.maxHp * skill.hpCostRate));
    return skillHpCost.call(this, skill);
  };
  const skillCostLabel = P.skillCostLabel;
  P.skillCostLabel = function (skill) {
    if (skill?.hpCostRate) return `HP ${Math.round(skill.hpCostRate * 100)}% ／ MP ${this.skillMpCost(skill)}`;
    return skillCostLabel.call(this, skill);
  };
  const damageFor = P.damageFor;
  P.damageFor = function (skill, enemy, outcome) {
    if (!this.isJobUnlocked(job.id)) return damageFor.call(this, skill, enemy, outcome);
    const isPhysical = skill.kind !== 'magical' && skill.damageType !== 'magical' &&
      this.weaponDamageType(skill.weaponType || this.equippedWeaponType()) !== 'magical';
    const pierce = isPhysical ? Math.min(1, this.passiveEffectRate('defensePierce')) : 0;
    if (pierce) skill = { ...skill, ignoreDef: 1 - (1 - (skill.ignoreDef || 0)) * (1 - pierce) };
    const result = damageFor.call(this, skill, enemy, outcome);
    if (skill.hpCostRate) {
      const boost = this.jobTraitRate('lifeConversion') + this.passiveEffectRate('hpCostDamageUp');
      result.value = Math.max(1, Math.round(result.value * (1 + boost)));
    }
    return result;
  };
  const playerAction = P.playerAction;
  P.playerAction = async function (skill, targetIndex) {
    if (!this.isJobUnlocked(job.id)) return playerAction.call(this, skill, targetIndex);
    if (skill.hpCostRate) {
      const cost = this.skillHpCost(skill);
      // An enemy can act first, or a newly sparked technique can cost more HP than the chosen one.
      if (this.player.hp <= cost) {
        this.setLog(`${skill.name}を使うHPが足りない。`);
        return;
      }
      this.player.hp -= cost;
      this.persistVitals();
      this.updateHUD();
    }
    const drain = skill.target === 'self' ? 0 : this.passiveEffectRate('damageHeal');
    if (!drain) return playerAction.call(this, skill, targetIndex);
    const targets = this.enemies.filter(enemy => enemy.alive).map(enemy => [enemy, enemy.hp]);
    await playerAction.call(this, skill, targetIndex);
    const lost = targets.reduce((sum, [enemy, hp]) => sum + Math.max(0, hp - Math.max(0, enemy.hp)), 0);
    if (lost > 0 && this.player.hp > 0 && this.player.hp < this.player.stats.maxHp) {
      const gain = Math.min(this.player.stats.maxHp - this.player.hp, this.receivedHealAmount(lost * drain));
      this.player.hp += gain;
      this.floating(document.getElementById('ren'), '+' + gain, 'heal');
      this.persistVitals();
      this.updateHUD();
    }
  };
})();
