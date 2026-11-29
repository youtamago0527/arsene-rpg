const test = require('node:test');
const assert = require('node:assert/strict');

global.window = global;
global.addEventListener = () => {};
const storage = new Map();
global.localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
for (const file of ['data', 'future_data', 'release_content', 'game']) require('../js/' + file + '.js');

function player() {
  storage.clear();
  const game = Object.create(BattleGame.prototype);
  game.profile = game.freshProfile();
  for (const boss of ['zenacad', 'myrthi', 'seripes', 'astact']) game.markBossDefeated(boss);
  game.unlockJob('gladiator');
  game.unlockJob('guardian');
  const profile = game.profile;
  Object.assign(profile.jobRebirths, { warrior: 2, martialArtist: 2, gladiator: 3, guardian: 3 });
  return game;
}

test('Lv80 is reachable after D5 and the last qualified level-up unlocks Seripes', () => {
  const game = player();
  const profile = game.profile;
  profile.currentJob = 'guardian';
  profile.jobs.gladiator.level = 80;
  profile.jobs.guardian.level = 60;
  assert.equal(game.effectiveJobLevelCap(), 60);
  assert.equal(game.jobExpNeeded(60), null);
  game.markBossDefeated('ostina');
  assert.equal(game.effectiveJobLevelCap(), 80);
  for (let level = 60; level < 80; level++) {
    const cost = game.jobExpNeeded(level);
    assert(cost > 0);
    assert.equal(game.isJobUnlocked('seripesKnight'), false);
    game.grantJobExp(cost * 4);
    assert.equal(profile.jobs.guardian.level, level + 1);
  }
  assert.equal(game.jobExpNeeded(80), null);
  assert(game.isJobUnlocked('seripesKnight'));
  assert.equal(profile.jobs.seripesKnight.level, 1);
  assert.deepEqual(game.checkCompositeJobUnlocks(), []);
  assert.match(game.jobListHtml(profile.unlockedJobs, 'guardian'), /セリペス/);

  profile.jobs.guardian.level = 1;
  profile.jobRebirths.guardian++;
  game.saveProfile();
  game.profile = game.loadProfile();
  assert(game.isJobUnlocked('seripesKnight'), 'subsequent rebirths do not remove the unlock');
  assert.equal(game.profile.seenJobDiscoveries?.seripesKnight, undefined, 'an unchecked discovery remains unread');
});

test('old save requires both job levels and all three rebirths', () => {
  const game = player();
  const profile = game.profile;
  profile.flags.dungeon5Clear = true;
  profile.jobs.gladiator.level = 80;
  profile.jobs.guardian.level = 80;
  profile.jobRebirths.gladiator = 2;
  assert.deepEqual(game.checkCompositeJobUnlocks(), []);
  assert.doesNotMatch(game.jobListHtml(profile.unlockedJobs, 'guardian'), /セリペス/);
  profile.jobRebirths.gladiator = 3;
  profile.jobs.gladiator.level = 1;
  assert.deepEqual(game.checkCompositeJobUnlocks(), [], 'Lv80 before the third rebirth does not qualify');
  profile.jobs.gladiator.level = 80;
  game.saveProfile();
  game.profile = game.loadProfile();
  assert(game.isJobUnlocked('seripesKnight'));
  game.profile.currentJob = 'seripesKnight';
  assert.equal(game.passiveSlotCount(), 2);
  assert(game.canEquipRightHand('guardianAegis'));
  assert(game.resonanceEnabled());
  assert(game.jobLearnedActiveSkills('seripesKnight').some(skill => skill.id === 'resonanceBreak'));
});
