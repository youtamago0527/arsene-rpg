(() => {
  'use strict';
  const Game = window.BattleGame;
  if (!Game) return;
  const P = Game.prototype, data = window.ARSENE_DATA;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[char]);
  const format = new Intl.NumberFormat('ja-JP', {maximumFractionDigits:2});
  const jobIconIds = ['warrior','martialArtist','mage','priest','magicKnight','guardian','dualBlade','phantomThief',
    'ronin','hunter','runeLancer','darkKnight','gladiator'];
  const passiveLabels = {action:'アクティブ', passive:'パッシブ'};
  const stats = {maxHp:'最大HP', maxMp:'最大MP', attack:'攻撃力', defense:'防御力', magicDefense:'魔法防御',
    str:'力', vit:'体力', mag:'魔力', mnd:'精神', agi:'素早さ', dex:'器用さ', luk:'運'};
  const handLabels = {rightHand:'右手',leftHand:'左手'};

  function jobIcon(id) {
    const index = jobIconIds.includes(id) ? jobIconIds.indexOf(id) : jobIconIds.length;
    return '<span class="jb-icon" aria-hidden="true" style="--jb-icon-x:' + ((index % 4) * 100 / 3) +
      '%;--jb-icon-y:' + (Math.floor(index / 4) * 100 / 3) + '%"></span>';
  }

  P.jobOverviewHtml = function (currentId) {
    const job = data.jobs[currentId], level = this.profile.jobs?.[currentId]?.level || 1;
    const photo = this.profile.selectedCharacter === 'sora' ? 'sora-face-v1.webp' : 'ren-face-v1.webp';
    const title = {job:'ジョブ', abilitySet:'アビリティ', title:'称号'}[this.jobUI.tab] || 'ジョブ';
    return '<header class="jb-head"><h2>' + title + '</h2></header>' +
      '<section class="jb-current" aria-label="現在のジョブ"><img alt="" src="assets/ui/character-select/' + photo +
      '"><div><small>現在のジョブ</small><strong>' + esc(job?.name) + '</strong></div><span>Lv.' + level + '</span></section>';
  };

  function compareJobs(game, current, chosen) {
    if (chosen === current) return '';
    const before = game.jobChangeStatsPreview(current), after = game.jobChangeStatsPreview(chosen);
    if (!before || !after) return '';
    const nameOf = id => data.items[id]?.name || data.weapons[id]?.name || 'なし';
    const equipmentChanges = Object.entries(handLabels).filter(([slot]) => before.equipment[slot] !== after.equipment[slot])
      .map(([slot, label]) => '<li>' + label + ' <span>' + esc(nameOf(before.equipment[slot])) + ' → ' +
        esc(nameOf(after.equipment[slot])) + '</span></li>').join('');
    const changes = Object.entries(stats).map(([key, label]) => {
      const from = before.stats[key] || 0, to = after.stats[key] || 0;
      return {label, from, to, change:to - from};
    }).filter(row => row.change);
    const rows = changes.map(({label,from,to,change}) => '<li><span>' + label + '</span><span>' +
      format.format(from) + '</span><span>' + format.format(to) + '</span><strong class="' +
      (change > 0 ? 'up' : 'down') + '">' + (change > 0 ? '+' : '') + format.format(change) + '</strong></li>').join('');
    return '<div class="jb-change-preview"><h3>ジョブ変更後のステータス</h3>' +
      (rows ? '<ul class="jb-comparison" aria-label="装備を含む能力値の変化"><li class="jb-comparison-head" aria-hidden="true">' +
        '<span>能力</span><span>現在</span><span>変更後</span><span>差</span></li>' + rows + '</ul>' :
        '<p class="jb-note">現在と同じステータスです。</p>') +
      (equipmentChanges ? '<ul class="jb-equipment-changes" aria-label="変更される装備">' + equipmentChanges + '</ul>' : '') + '</div>';
  }

  P.jobListHtml = function (_unlocked, currentId) {
    const ids = [...new Set([currentId, ...this.unlockedJobIds()])].filter(id => this.isPlayerContentVisible(data.jobs[id]));
    const selected = ids.includes(this.jobUI.selectedJob) ? this.jobUI.selectedJob : null;
    const rows = ids.map(id => {
      const job = data.jobs[id], progress = this.profile.jobs?.[id];
      const current = id === currentId, open = id === selected;
      const weapon = job.weaponSubtype === 'katana' ? '刀' : (job.weaponTypes || []).map(type => this.weaponTypeName(type)).join('・');
      const signature = data.skills[job.signatureSkillId];
      return '<article class="jb-row' + (open ? ' is-open' : '') + '"><button type="button" class="jb-row-button" data-jb-job="' +
        esc(id) + '" aria-expanded="' + open + '">' + jobIcon(id) + '<span class="jb-row-name"><strong>' +
        esc(job.name) + '</strong><small>Lv.' + (progress?.level || 1) + '</small></span>' +
        (current ? '<span class="jb-tag">選択中</span>' : '') + '<span aria-hidden="true" class="jb-chevron">' +
        (open ? '⌃' : '›') + '</span></button>' +
        (open ? '<div class="jb-inline"><dl>' + (weapon ? '<div><dt>得意武器</dt><dd>' + esc(weapon) + '</dd></div>' : '') +
          (this.isPlayerContentVisible(signature) ? '<div><dt>固有技</dt><dd>' + esc(signature.name) + '</dd></div>' : '') +
          '</dl>' + compareJobs(this, currentId, id) + (current ? '' : '<button type="button" class="jb-primary" data-jb-change="' +
            esc(id) + '">' + esc(job.name) + 'に変更</button>') + '<button type="button" class="jb-link" data-job-detail="' + esc(id) +
          '">ジョブ詳細・転生 <span aria-hidden="true">›</span></button></div>' : '') + '</article>';
    }).join('');
    const note = this.isJobUnlocked('magicKnight') ? '' : '<p class="jb-note">《' +
      esc(this.getDungeon('dungeon1')?.name || 'ダンジョン1') + '》をクリアし、《魔奏士の証》を手に入れるとジョブが増えます。</p>';
    return '<div class="jb-list">' + rows + note + '</div>';
  };

  function loadout(game) {
    const profile = game.profile;
    const key = game.passiveSlotProfileKey?.() || (game.isPhantomThief() ? 'ptPassiveSlots' : 'equippedPassives');
    const slots = [
      {type:'action', count:game.actionSlotCount(), equipped:profile.ptActionSlots || []},
      {type:'passive', count:game.passiveSlotCount(), equipped:profile[key] || []}
    ].flatMap(({type,count,equipped}) => Array.from({length:count}, (_, index) => {
      return {key:type + ':' + index, type, index, equipped, skill:data.skills[equipped[index]]};
    }));
    return {slots, selected:slots.find(slot => slot.key === game.jobUI.selectedLoadoutSlot) || slots[0]};
  }
  function candidates(game, type) {
    return type === 'action' ? game.masteredActions() : game.selectablePassives();
  }

  P.abilitySetHtml = function (currentId) {
    const {slots, selected} = loadout(this);
    const tiles = slots.map(slot => '<button type="button" class="jb-slot" data-jb-slot="' + slot.key +
      '" aria-pressed="' + (slot === selected) + '">' +
      '<span><small>' +
      passiveLabels[slot.type] + ' ' + (slot.index + 1) + '</small><strong>' +
      esc(slot.skill?.name || '未装着') + '</strong></span></button>').join('');
    const source = skill => skill.source === 'character' ? 'character' : skill.jobId;
    const pool = selected ? candidates(this, selected.type) : [];
    const sources = selected?.type === 'passive' ? [...new Set(pool.map(source).filter(Boolean))] : [];
    const filter = sources.length > 1 && sources.includes(this.jobUI.passiveFilter) ? this.jobUI.passiveFilter : 'all';
    const filterMenu = sources.length > 1 ? '<select data-jb-source aria-label="習得元で絞り込む"><option value="all">すべての習得元</option>' +
      sources.map(id => '<option value="' + esc(id) + '"' + (filter === id ? ' selected' : '') + '>' +
        esc(id === 'character' ? this.playerName() : data.jobs[id]?.name || id) + '</option>').join('') + '</select>' : '';
    const rows = selected ? pool.filter(skill => filter === 'all' || source(skill) === filter).map(skill => {
      const open = this.jobUI.selectedLoadoutSkill === skill.id;
      const equippedAt = selected.equipped.indexOf(skill.id);
      const picked = equippedAt === selected.index;
      const unavailable = equippedAt >= 0 && !picked;
      const effect = selected.type === 'passive' ? this.passiveCurrentText(skill) : skill.effectText || skill.description;
      const state = picked ? '装着中' : unavailable ? '別枠に装着中' : data.jobs[skill.jobId]?.name;
      const rank = selected.type === 'passive' ? this.passiveEnhancementRank(skill.id) : 0;
      return '<article class="jb-row' + (open ? ' is-open' : '') + '"><button type="button" class="jb-row-button" data-jb-ability="' +
        esc(skill.id) + '" aria-expanded="' + open + '">' +
        '<span class="jb-row-name"><strong>' + esc(skill.name) + '</strong><small>' + esc(state || passiveLabels[selected.type]) +
        '</small></span>' + (rank ? '<span class="jb-tag">強化 ' + rank + '</span>' : '') + '<span class="jb-chevron" aria-hidden="true">' +
        (open ? '⌃' : '›') + '</span></button>' + (open ? '<div class="jb-inline">' + (effect ? '<p>' + esc(effect) + '</p>' : '') +
        (unavailable ? '<p class="jb-note">このアビリティは別の枠に装着中です。</p>' :
          '<button type="button" class="jb-primary" data-jb-equip="' + esc(picked ? '' : skill.id) + '">' +
          (picked ? 'この枠から外す' : '装着する') + '</button>') + '</div>' : '') + '</article>';
    }).join('') : '';
    const job = data.jobs[currentId];
    const signature = data.skills[job?.signatureSkillId];
    const nativeOptions = [
      ...(this.isPlayerContentVisible(signature) ? [[signature.unlockJobLevel || 1, signature]] : []),
      ...Object.entries(job?.passiveUnlocks || {}).map(([level, id]) => [Number(level), data.skills[id]])
    ].filter(([, skill]) => this.isPlayerContentVisible(skill));
    return (slots.length ? '<section class="jb-slots" aria-label="装着枠">' + tiles + '</section>' : '') +
      '<section class="jb-learned"><header><h3>' + (selected ? passiveLabels[selected.type] + 'の候補' : '装着枠') + '</h3>' + filterMenu + '</header>' +
      (rows || '<p class="jb-note">' + (selected?.type === 'action' ? 'ジョブをマスターすると固有技を装着できます。' :
        '習得したアビリティがここに表示されます。') + '</p>') + '</section>' +
      (nativeOptions.length ? '<details class="jb-native"><summary>このジョブの固有技・パッシブ</summary><ul>' +
        nativeOptions.map(([level, skill]) => {
          const learned = this.jobAbilityLearned(currentId, skill.id, level);
          return '<li>' + (learned ? '<button type="button" data-job-skill-detail="' + esc(skill.id) + '">' +
            esc(skill.name) + '</button>' : '<span>' + esc(skill.name) + '</span>') +
            '<small>' + (learned ? '習得済み' : 'Lv.' + level + 'で習得') + '</small></li>';
        }).join('') + '</ul></details>' : '');
  };

  document.addEventListener('change', event => {
    if (!event.target.matches('#menu-panel[data-panel="job"] [data-jb-source]')) return;
    const game = window.arseneGame;
    if (!game?.jobUI) return;
    game.jobUI.passiveFilter = event.target.value;
    game.jobUI.selectedLoadoutSkill = null;
    const panel = event.target.closest('#menu-panel'), top = panel.scrollTop;
    game.renderMenuPanel('job');
    panel.scrollTop = top;
    panel.querySelector('[data-jb-source]')?.focus({preventScroll:true});
  });

  document.addEventListener('click', event => {
    const button = event.target.closest('#menu-panel[data-panel="job"] [data-jb-job], #menu-panel[data-panel="job"] [data-jb-change], #menu-panel[data-panel="job"] [data-jb-slot], #menu-panel[data-panel="job"] [data-jb-ability], #menu-panel[data-panel="job"] [data-jb-equip]');
    const game = window.arseneGame, ui = game?.jobUI;
    if (!button || !ui) return;
    const panel = button.closest('#menu-panel');
    const scrollTop = panel.scrollTop, selection = button.dataset;
    if (selection.jbJob !== undefined) {
      ui.selectedJob = ui.selectedJob === selection.jbJob ? null : selection.jbJob;
    } else if (selection.jbChange !== undefined) {
      game.changeJob(selection.jbChange);
      panel.scrollTop = scrollTop;
      return;
    } else if (selection.jbSlot !== undefined) {
      ui.selectedLoadoutSlot = selection.jbSlot;
      ui.selectedLoadoutSkill = null;
    } else if (selection.jbAbility !== undefined) {
      ui.selectedLoadoutSkill = ui.selectedLoadoutSkill === selection.jbAbility ? null : selection.jbAbility;
    } else {
      const {selected} = loadout(game);
      if (!selected) return;
      const id = selection.jbEquip || null;
      if (id && (!candidates(game, selected.type).some(skill => skill.id === id) || selected.equipped.includes(id))) return;
      if (selected.type === 'action') game.setPhantomAction(selected.index, id);
      else game.setPassiveSlot(selected.index, id);
      panel.scrollTop = scrollTop;
      return;
    }
    game.renderMenuPanel('job');
    panel.scrollTop = scrollTop;
    const attribute = button.getAttributeNames().find(name => name.startsWith('data-jb-'));
    [...panel.querySelectorAll('[' + attribute + ']')].find(node => node.getAttribute(attribute) === button.getAttribute(attribute))
      ?.focus({preventScroll:true});
  });
})();
