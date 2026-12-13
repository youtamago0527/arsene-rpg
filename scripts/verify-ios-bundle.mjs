import { access, readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename, join } from 'node:path';

const root = process.cwd();
const dist = join(root, 'dist');
const native = join(root, 'ios', 'App', 'App', 'public');
const sentinels = [
  'assets/enemy-characters/myrthi/battle-armored-v2.png',
  'index.html',
  'css/battle-ui-v2.css',
  'css/ios-safe-area.css',
  'js/audio-runtime-20260904.js',
  'js/admob.js',
  'assets/bg/dungeon7/requiem-hall.webp',
  'assets/enemy-characters/dungeon7/eclaim-illustrated.webp',
  'assets/enemy-characters/dungeon7/rose-cantor-illustrated.webp',
  'assets/enemy-characters/dungeon7/vavel-half-beast.webp',
  'assets/enemy-characters/dungeon7/vavel-rose-wyrm.webp',
  '音楽系/戦闘用/ドリス-battle-inst.mp3',
  '音楽系/戦闘用/VoiD-battle-inst.mp3',
  '音楽系/戦闘用/irreparable-battle-inst.mp3',
  '音楽系/戦闘用/D7-弔鐘の回廊.mp3',
  '音楽系/戦闘用/D7-エクレイム-終命の鎮魂曲.mp3',
  'js/dungeon7_content.js',
  'js/dungeon7_job.js',
  'js/data.js',
  'js/game.js',
  'js/start-flow.js'
];

const hash = async path => createHash('sha256').update(await readFile(path)).digest('hex');
const verifyTriplet = async relative => {
  const paths = [join(root, relative), join(dist, relative), join(native, relative)];
  await Promise.all(paths.map(path => access(path)));
  const hashes = await Promise.all(paths.map(hash));
  if (new Set(hashes).size !== 1) throw new Error(`stale iOS bundle: ${relative}`);
};

await Promise.all(sentinels.map(verifyTriplet));

const plist = await readFile(join(root, 'ios', 'App', 'App', 'Info.plist'), 'utf8');
if (!/<key>GADApplicationIdentifier<\/key>\s*<string>ca-app-pub-\d+~\d+<\/string>/.test(plist)) throw new Error('iOS Info.plist is missing a valid AdMob app ID.');
const swiftPackage = await readFile(join(root, 'ios', 'App', 'CapApp-SPM', 'Package.swift'), 'utf8');
if (!/CapacitorCommunityAdmob/.test(swiftPackage)) {
  throw new Error('CapacitorCommunityAdmob is missing from the native Swift package. Run cap sync ios.');
}

const audioSource = await readFile(join(root, 'js', 'audio-runtime-20260904.js'), 'utf8');
const audioPaths = [...new Set([...audioSource.matchAll(/url:\s*'([^']+)'/g)].map(match => match[1]))];
for (const relative of audioPaths) {
  await access(join(root, relative));
  await access(join(dist, relative));
  await access(join(native, relative));
}

// 旧作業フォルダのファイルやCapacitorの残存コピーを見逃さない。
const expectedSfxFiles = audioPaths.map(path => basename(path)).sort();
for (const base of [root, dist, native]) {
  const legacyDirectory = join(base, '音楽系', '効果音');
  try {
    await access(legacyDirectory);
    throw new Error(`legacy SFX directory remains: ${legacyDirectory}`);
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  const actualSfxFiles = (await readdir(join(base, 'assets', 'audio', 'sfx')))
    .filter(file => /\.(?:mp3|wav|m4a|ogg)$/i.test(file)).sort();
  if (JSON.stringify(actualSfxFiles) !== JSON.stringify(expectedSfxFiles)) {
    throw new Error(`unexpected SFX files in ${base}: ${actualSfxFiles.join(', ')}`);
  }
}

const forbiddenNativeAssets = [
  '音楽系/戦闘用/ドリス.mp3',
  '音楽系/戦闘用/VoiD.mp3',
  '音楽系/戦闘用/irreparable.mp3',
  'assets/enemy-characters/myrthi/battle-idle-v1.jpg',
  'js/audio.js',
  'js/audio-runtime-20260903.js',
  '音楽系/効果音/critical-hit-v2.mp3',
  '音楽系/効果音/enemy-hit-v2.mp3',
  '音楽系/効果音/evade-v2.mp3',
  '音楽系/効果音/剣で斬る2.mp3',
  '音楽系/効果音/爪通常.mp3',
  '音楽系/効果音/杖通常.mp3',
  '音楽系/効果音/楽器通常.mp3',
  '音楽系/効果音/ヒール.mp3',
  '音楽系/効果音/逃げる.mp3',
  '音楽系/効果音/パッシブ発動音.mp3'
];
for (const relative of forbiddenNativeAssets) {
  try {
    await access(join(native, relative));
    throw new Error(`stale forbidden iOS asset: ${relative}`);
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
}

console.log(`iOS bundle verified: ${sentinels.length} runtime files and ${audioPaths.length} audio assets match.`);
