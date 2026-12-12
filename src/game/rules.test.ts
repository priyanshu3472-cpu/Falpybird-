import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYABLE_HEIGHT,
  applyFlap,
  checkGroundCollision,
  checkPipeScored,
  checkPlayerPipeCollision,
  computeTargetPitch,
  createInitialPlayer,
  createPipeObstacle,
  getDifficultyForLevel,
  getLevelFromScore,
  getLevelProgress,
  stepPlayerPhysics,
  updatePipePosition,
} from './rules';
import { getRealmForLevel, interpolateRealmTheme, lerpHex, REALMS } from './realms';
import { getCaptionTier, getGameOverCaption, getLevelUpBanner } from './hinglish';
import {
  createDefaultProgress,
  loadProgress,
  recordRunResult,
  saveProgress,
  updatePlayerDisplayName,
} from './storage';

test('level progression increments every 5 points with unlimited levels', () => {
  assert.equal(getLevelFromScore(0), 1);
  assert.equal(getLevelFromScore(4), 1);
  assert.equal(getLevelFromScore(5), 2);
  assert.equal(getLevelFromScore(10), 3);
  assert.equal(getLevelFromScore(15), 4);
  assert.equal(getLevelFromScore(50), 11);
  assert.equal(getLevelProgress(7), 2);
});

test('dragon realms cycle smoothly across Day, Sunset, and Night', () => {
  assert.equal(getRealmForLevel(1).id, 'day');
  assert.equal(getRealmForLevel(2).id, 'sunset');
  assert.equal(getRealmForLevel(3).id, 'night');
  assert.equal(getRealmForLevel(4).id, 'day');
  assert.equal(getRealmForLevel(5).id, 'sunset');

  assert.equal(lerpHex('#000000', '#ffffff', 0.5), '#808080');
  const mid = interpolateRealmTheme(REALMS.day, REALMS.night, 0.5);
  assert.equal(mid.starOpacity, 0.5);
});

test('difficulty ramps speed & tightens gap while activating bobbing pipes at Level 2', () => {
  const lv1 = getDifficultyForLevel(1);
  const lv2 = getDifficultyForLevel(2);
  const lv5 = getDifficultyForLevel(5);

  assert.equal(lv1.bobAmplitude, 0);
  assert.equal(lv1.movingPipeChance, 0);
  assert.ok(lv2.bobAmplitude > 0);
  assert.ok(lv2.scrollSpeed > lv1.scrollSpeed);
  assert.ok(lv2.pipeGap < lv1.pipeGap);
  assert.ok(lv5.scrollSpeed > lv2.scrollSpeed);
  assert.ok(lv5.pipeGap < lv2.pipeGap);
  assert.ok(lv5.pipeGap >= 124);
});

test('moving pipes bob vertically when bobAmplitude > 0', () => {
  const lv2 = getDifficultyForLevel(2);
  const pipe = createPipeObstacle(1, 500, lv2, () => 0.1);
  assert.ok(pipe.bobAmplitude > 0);
  const startY = pipe.gapY;
  updatePipePosition(pipe, lv2.scrollSpeed, 0.05, 1.2);
  assert.ok(pipe.x < 500);
  assert.notEqual(pipe.gapY, startY);
});

test('forgiving circular hitbox collides with pipe bodies and passes cleanly through gap', () => {
  const pipe = { x: 200, width: 78, gapY: 300, gapHeight: 170 };
  // Right through the middle of the gap -> safe
  assert.equal(checkPlayerPipeCollision({ x: 239, y: 300, radius: 19 }, pipe), false);
  // Barely inside the upper lip -> collision
  assert.equal(checkPlayerPipeCollision({ x: 239, y: 205, radius: 19 }, pipe), true);
  // Inside bottom pipe -> collision
  assert.equal(checkPlayerPipeCollision({ x: 239, y: 400, radius: 19 }, pipe), true);
  // Ground collision
  assert.equal(checkGroundCollision({ y: PLAYABLE_HEIGHT - 10, radius: 19 }), true);
  assert.equal(checkGroundCollision({ y: PLAYABLE_HEIGHT - 40, radius: 19 }), false);
});

test('pipe scoring triggers once center of pipe passes player X', () => {
  const pipe = { x: 200, width: 78, passed: false };
  assert.equal(checkPipeScored(220, pipe), false);
  pipe.x = 180; // center at 219 < 220
  assert.equal(checkPipeScored(220, pipe), true);
  pipe.passed = true;
  assert.equal(checkPipeScored(220, pipe), false);
});

test('ready hover survives without falling and flap applies upward velocity & squash-stretch', () => {
  const player = createInitialPlayer(1280);
  const initialY = player.y;
  for (let i = 0; i < 60; i++) {
    stepPlayerPhysics(player, 1 / 60, false, i / 60);
  }
  assert.ok(Math.abs(player.y - initialY) < 20);
  assert.equal(checkGroundCollision(player), false);

  applyFlap(player);
  assert.ok(player.vy < 0);
  assert.ok(player.scaleY > 1);
  assert.ok(player.scaleX < 1);
  assert.ok(computeTargetPitch(player.vy) < 0);
  assert.ok(computeTargetPitch(400) > 0);
});

test('Hinglish banners and Game Over captions select appropriate tiers', () => {
  const banner = getLevelUpBanner(2, 0);
  assert.ok(banner.includes('Level 2'));

  assert.equal(getCaptionTier(0, false), 'zero');
  assert.equal(getCaptionTier(4, false), 'regular');
  assert.equal(getCaptionTier(12, false), 'high');
  assert.equal(getCaptionTier(6, true), 'high');

  assert.ok(getGameOverCaption(0, false, 0).length > 5);
  assert.ok(getGameOverCaption(5, false, 1).length > 5);
  assert.ok(getGameOverCaption(15, true, 0).length > 5);
});

test('storage persists personal best, highest level, and leaderboard runs', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  const base = createDefaultProgress();
  const { next, isNewBest } = recordRunResult(base, 14, 3, 1000);
  assert.equal(isNewBest, true);
  assert.equal(next.bestScore, 14);
  assert.equal(next.highestLevel, 3);
  assert.ok(next.leaderboard.some((e) => e.isPlayer && e.score === 14));

  const renamed = updatePlayerDisplayName(next, 'Priya');
  saveProgress(renamed, mockStorage);

  const reloaded = loadProgress(mockStorage);
  assert.equal(reloaded.bestScore, 14);
  assert.equal(reloaded.highestLevel, 3);
  assert.equal(reloaded.playerName, 'Priya');
  assert.ok(reloaded.leaderboard.some((e) => e.isPlayer && e.name === 'Priya'));
});

test('crying cat crash audio clip trims leading silence cleanly', async () => {
  const { CRY_CAT_CLIP } = await import('./audio');
  const { ASSETS } = await import('./types');
  assert.equal(ASSETS.cryCatAudio, '/assets/aistudio/myinstants__2__67e702fc.mp3');
  assert.ok(CRY_CAT_CLIP.startSec >= 1.6 && CRY_CAT_CLIP.startSec <= 1.8);
  assert.ok(CRY_CAT_CLIP.durationSec >= 2.5 && CRY_CAT_CLIP.durationSec <= 4.0);
  assert.ok(CRY_CAT_CLIP.fadeOutSec > 0);
});

test('original dragon skins unlock progressively by level while preserving previously owned skins', async () => {
  const { DRAGON_SKINS, formatSkinPrice, getUnlockedDragonSkinIdsForLevel } = await import('./skins');
  const { equipSkin, grantVerifiedSkinOwnership, unlockDragonSkinsForLevel, unlockFreeSkin } =
    await import('./storage');

  assert.equal(DRAGON_SKINS.length, 10);
  // Every dragon skin has a progressive unlockLevel starting at Lv 1
  for (const skin of DRAGON_SKINS) {
    assert.equal(skin.category, 'dragon');
    assert.equal(skin.priceUsd, 0);
    assert.ok(typeof skin.unlockLevel === 'number' && skin.unlockLevel >= 1);
  }
  assert.equal(formatSkinPrice(DRAGON_SKINS[0]), 'Lv. 1 Free');
  assert.equal(formatSkinPrice(DRAGON_SKINS[1]), 'Lv. 2');

  const base = createDefaultProgress();
  // Starter Lv. 1 skin is unlocked immediately
  assert.deepEqual(base.unlockedSkinIds, ['classic-ember']);
  assert.equal(getUnlockedDragonSkinIdsForLevel(1).length, 1);
  assert.equal(getUnlockedDragonSkinIdsForLevel(8).length, 7);
  assert.equal(getUnlockedDragonSkinIdsForLevel(15).length, 10);

  // Cannot equip or free-unlock a level-locked skin before reaching its level
  assert.equal(equipSkin(base, 'royal-crown').equippedSkinId, 'classic-ember');
  assert.equal(unlockFreeSkin(base, 'royal-crown').equippedSkinId, 'classic-ember');

  // Reaching Level 8 unlocks Royal Princess and all earlier Character Skins automatically
  const { next: atLv8, newlyUnlockedNames } = unlockDragonSkinsForLevel(base, 8);
  assert.equal(atLv8.highestLevel, 8);
  assert.ok(atLv8.unlockedSkinIds.includes('royal-crown'));
  assert.ok(newlyUnlockedNames.includes('Royal Princess'));
  assert.equal(equipSkin(atLv8, 'royal-crown').equippedSkinId, 'royal-crown');

  // Previously owned skins persist across reload
  const withOwned = grantVerifiedSkinOwnership(base, 'frost-queen');
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  saveProgress(withOwned, mockStorage);
  const reloaded = loadProgress(mockStorage);
  assert.equal(reloaded.equippedSkinId, 'frost-queen');
  assert.ok(reloaded.unlockedSkinIds.includes('frost-queen'));
});

test('Meme Skins include Royal Kitty & Crimson Cat with cry art, remove Tung Tung Log cleanly, support free unlock, and keep exclusive skins locked', async () => {
  const { ALL_SKINS, MEME_SKINS, buildSkinCatalog } = await import('./skins');
  const { equipSkin, setCharacter, unlockFreeSkin } = await import('./storage');

  // Verify Tung Tung Log has been completely removed
  assert.equal(MEME_SKINS.find((s) => s.id === 'meme-log'), undefined);
  assert.equal(ALL_SKINS.find((s) => s.name.toLowerCase().includes('tung')), undefined);

  // Verify stale saved Tung Tung Log falls back cleanly on loadProgress
  const mem = new Map<string, string>();
  mem.set(
    'dragon_flap_progress_v1',
    JSON.stringify({
      ...createDefaultProgress(),
      equippedSkinId: 'meme-log',
      unlockedSkinIds: ['classic-ember', 'meme-log'],
    })
  );
  const migrated = loadProgress({
    getItem: (k: string) => mem.get(k) ?? null,
  });
  assert.equal(migrated.equippedSkinId, 'classic-ember');
  assert.equal(migrated.unlockedSkinIds.includes('meme-log'), false);

  // Verify new cute White & Red cat characters exist as Free skins with both fly & cry PNG art
  const whiteCat = MEME_SKINS.find((s) => s.id === 'meme-white-cat');
  const redCat = MEME_SKINS.find((s) => s.id === 'meme-red-cat');
  assert.ok(whiteCat && whiteCat.tier === 'free');
  assert.ok(whiteCat.artworkSrc?.endsWith('meme_white_cat.png'));
  assert.ok(whiteCat.cryArtworkSrc?.endsWith('meme_white_cat_cry.png'));
  assert.ok(redCat && redCat.tier === 'free');
  assert.ok(redCat.artworkSrc?.endsWith('meme_red_cat.png'));
  assert.ok(redCat.cryArtworkSrc?.endsWith('meme_red_cat_cry.png'));

  // Verify all required meme skins exist with distinct artwork
  const requiredNames = [
    'Royal Kitty',
    'Crimson Cat',
    'Cat Meme',
    'Ice Head',
    'Alien',
    'Ghost',
    'Banana',
    'Robot',
  ];
  for (const name of requiredNames) {
    const found = MEME_SKINS.find((s) => s.name === name);
    assert.ok(found, `Missing required meme skin: ${name}`);
    assert.equal(found.category, 'meme');
    assert.ok(found.artworkSrc && found.artworkSrc.endsWith('.png'));
  }

  const freeMemes = MEME_SKINS.filter((s) => s.tier === 'free');
  const exclusiveMemes = MEME_SKINS.filter((s) => s.tier === 'exclusive');
  assert.equal(freeMemes.length, 5);
  assert.equal(exclusiveMemes.length, 4);

  // Verify future payment-ready catalog schema fields
  const base = createDefaultProgress();
  const catalog = buildSkinCatalog(base.unlockedSkinIds, base.equippedSkinId, base.characterId, 1);
  const iceItem = catalog.find((c) => c.id === 'meme-ice-head');
  assert.ok(iceItem);
  assert.equal(iceItem.category, 'meme');
  assert.equal(iceItem.isExclusive, true);
  assert.equal(iceItem.isOwned, false);
  assert.ok(iceItem.priceUsd > 0);
  assert.ok(iceItem.previewArtwork.endsWith('meme_ice_head.png'));

  // Free unlock unlocks & equips both new cute cat skins and Cat Meme
  const withWhiteCat = unlockFreeSkin(base, 'meme-white-cat');
  assert.ok(withWhiteCat.unlockedSkinIds.includes('meme-white-cat'));
  assert.equal(withWhiteCat.equippedSkinId, 'meme-white-cat');

  const withRedCat = unlockFreeSkin(withWhiteCat, 'meme-red-cat');
  assert.ok(withRedCat.unlockedSkinIds.includes('meme-red-cat'));
  assert.equal(withRedCat.equippedSkinId, 'meme-red-cat');

  const withCat = unlockFreeSkin(withRedCat, 'meme-cat');
  assert.ok(withCat.unlockedSkinIds.includes('meme-cat'));
  assert.equal(withCat.equippedSkinId, 'meme-cat');

  // Client-side free unlock strictly refuses exclusive meme skins (no fake transactions)
  const blockedExclusive = unlockFreeSkin(withCat, 'meme-ice-head');
  assert.equal(blockedExclusive.unlockedSkinIds.includes('meme-ice-head'), false);
  assert.equal(blockedExclusive.equippedSkinId, 'meme-cat');
  assert.equal(equipSkin(withCat, 'meme-ice-head').equippedSkinId, 'meme-cat');

  // Switching back to original Boy/Girl immediately restores free original character
  const backToBoy = setCharacter(withCat, 'boy');
  assert.equal(backToBoy.characterId, 'boy');
  assert.equal(backToBoy.equippedSkinId, 'classic-ember');
  // Owned meme skin stays preserved in unlockedSkinIds
  assert.ok(backToBoy.unlockedSkinIds.includes('meme-cat'));
});

test('character switcher toggles between girl and boy stickers and persists', async () => {
  const { setCharacter } = await import('./storage');
  const { ASSETS } = await import('./types');

  assert.equal(ASSETS.boyFlySticker, '/assets/aistudio/boy_chibi_fly.png');
  assert.equal(ASSETS.boyCrySticker, '/assets/aistudio/boy_chibi_cry.png');

  const base = createDefaultProgress();
  assert.equal(base.characterId, 'girl');

  const asBoy = setCharacter(base, 'boy');
  assert.equal(asBoy.characterId, 'boy');

  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  saveProgress(asBoy, mockStorage);
  assert.equal(loadProgress(mockStorage).characterId, 'boy');
});

test('deterministic seeded RNG generates identical multiplayer pipe courses', async () => {
  const { createSeededRng } = await import('./rules');
  const rngA = createSeededRng(424242);
  const rngB = createSeededRng(424242);
  const diff = getDifficultyForLevel(2);

  for (let i = 1; i <= 6; i++) {
    const pA = createPipeObstacle(i, 400 + i * 280, diff, rngA);
    const pB = createPipeObstacle(i, 400 + i * 280, diff, rngB);
    assert.equal(pA.baseGapY, pB.baseGapY);
    assert.equal(pA.bobAmplitude, pB.bobAmplitude);
    assert.equal(pA.bobPhase, pB.bobPhase);
  }
});

test('multiplayer room manager supports 2-4 players, Team Code, mic sync, race finish ranking, and host transfer', async () => {
  const { MultiplayerRoomManager, rankRoomPlayers } = await import('./multiplayerProtocol');
  const mgr = new MultiplayerRoomManager();

  const created = mgr.createRoom('p1', {
    name: 'HostA',
    friendCode: 'DF-AAAA',
    characterId: 'girl',
    skinId: 'classic-ember',
  });
  assert.ok(created.room);
  const room = created.room;
  assert.equal(room.code.length, 6);
  assert.equal(room.players.length, 1);
  assert.equal(room.players[0].isHost, true);

  // Cannot start solo
  assert.ok(mgr.startMatch('p1').error);

  // Join players 2, 3, 4 cleanly
  assert.ok(
    mgr.joinRoom(room.code, 'p2', {
      name: 'RivalB',
      friendCode: 'DF-BBBB',
      characterId: 'boy',
      skinId: 'meme-cat',
    }).room
  );
  assert.ok(
    mgr.joinRoom(room.code, 'p3', {
      name: 'RivalC',
      friendCode: 'DF-CCCC',
      characterId: 'girl',
      skinId: 'classic-ember',
    }).room
  );
  assert.ok(
    mgr.joinRoom(room.code, 'p4', {
      name: 'RivalD',
      friendCode: 'DF-DDDD',
      characterId: 'boy',
      skinId: 'classic-ember',
    }).room
  );

  // 5th player rejected (max 4)
  assert.ok(
    mgr.joinRoom(room.code, 'p5', {
      name: 'Extra',
      friendCode: 'DF-EEEE',
      characterId: 'girl',
      skinId: 'classic-ember',
    }).error
  );

  // Mic state sync
  mgr.setMicState('p2', true, true);
  assert.equal(mgr.getRoom(room.code)?.players[1].micEnabled, true);
  assert.equal(mgr.getRoom(room.code)?.players[1].speaking, true);

  // Non-host cannot start
  assert.ok(mgr.startMatch('p2').error);

  // Host starts -> countdown -> playing -> finish ranking
  const started = mgr.startMatch('p1', 1000);
  assert.equal(started.room?.status, 'countdown');
  mgr.beginPlaying(room.code, 4000);
  assert.equal(mgr.getRoom(room.code)?.status, 'playing');

  mgr.updateTelemetry('p1', { y: 300, rotation: 0, score: 3, level: 1, alive: false, crying: true }, 5000);
  mgr.updateTelemetry('p2', { y: 260, rotation: 0, score: 7, level: 2, alive: false, crying: true }, 6000);
  mgr.updateTelemetry('p3', { y: 290, rotation: 0, score: 5, level: 2, alive: false, crying: true }, 5500);
  mgr.updateTelemetry('p4', { y: 310, rotation: 0, score: 1, level: 1, alive: false, crying: true }, 4500);

  const finishedRoom = mgr.getRoom(room.code)!;
  assert.equal(finishedRoom.status, 'finished');
  const ranked = rankRoomPlayers(finishedRoom.players);
  assert.equal(ranked[0].name, 'RivalB');
  assert.equal(ranked[1].name, 'RivalC');
  assert.equal(ranked[2].name, 'HostA');
  assert.equal(ranked[3].name, 'RivalD');

  // Host leaves -> transfers host to p2
  const afterLeave = mgr.leaveRoom('p1');
  assert.equal(afterLeave?.players.length, 3);
  assert.equal(afterLeave?.players[0].isHost, true);
});

test('friends list adds, validates, and removes friend codes cleanly', async () => {
  const { addFriendEntry, removeFriendEntry } = await import('./storage');
  const base = createDefaultProgress();

  const bad = addFriendEntry(base, 'Bad', '12');
  assert.ok(bad.error);

  const selfErr = addFriendEntry(base, 'Me', base.friendCode);
  assert.ok(selfErr.error);

  const added = addFriendEntry(base, 'Aarav', 'DF-9K2M', 1000);
  assert.equal(added.error, undefined);
  assert.equal(added.next.friends.length, 1);
  assert.equal(added.next.friends[0].name, 'Aarav');
  assert.equal(added.next.friends[0].friendCode, 'DF-9K2M');

  const removed = removeFriendEntry(added.next, added.next.friends[0].id);
  assert.equal(removed.friends.length, 0);
});

test('permanent friendship pair IDs, friend code normalization, and DM sanitization match Firestore schema bounds', async () => {
  const {
    buildFriendRequestId,
    buildPairMeta,
    formatPresenceBadge,
    isValidFriendCodeString,
    normalizeFriendCodeInput,
    sanitizeDmText,
  } = await import('./socialPure');

  // Deterministic pairId regardless of argument order
  const p1 = buildPairMeta('uid_z99', 'uid_a11');
  const p2 = buildPairMeta('uid_a11', 'uid_z99');
  assert.equal(p1.pairId, 'uid_a11_uid_z99');
  assert.equal(p1.pairId, p2.pairId);
  assert.deepEqual(p1.members, ['uid_a11', 'uid_z99']);
  assert.equal(buildFriendRequestId('u1', 'u2'), 'u1_u2');

  // Friend code normalization & validation
  assert.equal(normalizeFriendCodeInput('df4k9p'), 'DF-4K9P');
  assert.equal(normalizeFriendCodeInput('  4k9p '), 'DF-4K9P');
  assert.equal(isValidFriendCodeString('DF-4K9P'), true);
  assert.equal(isValidFriendCodeString('DF-12'), false);

  // DM text truncation matches 300-char blueprint limit
  assert.equal(sanitizeDmText('  hello  '), 'hello');
  assert.equal(sanitizeDmText('a'.repeat(450)).length, 300);

  // Presence badge formatting for every state
  assert.equal(formatPresenceBadge(null).label, 'Offline');
  assert.equal(
    formatPresenceBadge({
      accountId: 'u1',
      friendCode: 'DF-AAAA',
      activity: 'online',
      teamCode: null,
      teamPlayerCount: 0,
      teamMaxPlayers: 4,
      updatedAt: 1,
    }).label,
    'Online'
  );
  assert.equal(
    formatPresenceBadge({
      accountId: 'u1',
      friendCode: 'DF-AAAA',
      activity: 'playing_solo',
      teamCode: null,
      teamPlayerCount: 0,
      teamMaxPlayers: 4,
      updatedAt: 1,
    }).label,
    'Playing'
  );
  const inTeam2 = formatPresenceBadge({
    accountId: 'u1',
    friendCode: 'DF-AAAA',
    activity: 'in_team',
    teamCode: 'DRG123',
    teamPlayerCount: 2,
    teamMaxPlayers: 4,
    updatedAt: 1,
  });
  assert.equal(inTeam2.label, 'In Team (2/4)');
  assert.equal(inTeam2.canJoinTeam, true);

  const inTeamFull = formatPresenceBadge({
    accountId: 'u1',
    friendCode: 'DF-AAAA',
    activity: 'in_team',
    teamCode: 'DRG123',
    teamPlayerCount: 4,
    teamMaxPlayers: 4,
    updatedAt: 1,
  });
  assert.equal(inTeamFull.label, 'In Team (4/4)');
  assert.equal(inTeamFull.canJoinTeam, false);

  const inMatch = formatPresenceBadge({
    accountId: 'u1',
    friendCode: 'DF-AAAA',
    activity: 'in_match',
    teamCode: 'DRG123',
    teamPlayerCount: 3,
    teamMaxPlayers: 4,
    updatedAt: 1,
  });
  assert.equal(inMatch.label, 'In Match (3/4)');
  assert.equal(inMatch.canJoinTeam, false);
});

test('PresenceRegistry accurately tracks Online, Playing Solo, In Team (X/4), In Match (X/4), Offline, and Watcher routing', async () => {
  const { MultiplayerRoomManager, PresenceRegistry } = await import('./multiplayerProtocol');
  const rooms = new MultiplayerRoomManager();
  const reg = new PresenceRegistry();

  // Socket A & B connect and identify
  reg.identify('sockA', { accountId: 'uidA', friendCode: 'DF-AAAA', name: 'Aarav' });
  reg.identify('sockB', { accountId: 'uidB', friendCode: 'DF-BBBB', name: 'Diya' });
  reg.setWatchList('sockB', ['uidA'], ['DF-AAAA']);

  // Initially Online
  let pA = reg.computePresence({ accountId: 'uidA' }, rooms);
  assert.equal(pA.activity, 'online');
  assert.deepEqual(reg.getWatcherSocketIdsFor(pA), ['sockB']);

  // Starts solo run -> Playing Solo
  reg.setBaseActivity('sockA', 'playing_solo');
  pA = reg.computePresence({ accountId: 'uidA' }, rooms);
  assert.equal(pA.activity, 'playing_solo');

  // Creates a team -> In Team (1/4)
  const createdTeam = rooms.createRoom('sockA', {
    name: 'Aarav',
    friendCode: 'DF-AAAA',
    characterId: 'boy',
    skinId: 'classic-ember',
  });
  assert.ok(createdTeam.room);
  const room = createdTeam.room;
  pA = reg.computePresence({ accountId: 'uidA' }, rooms);
  assert.equal(pA.activity, 'in_team');
  assert.equal(pA.teamCode, room.code);
  assert.equal(pA.teamPlayerCount, 1);

  // Socket B joins -> In Team (2/4)
  rooms.joinRoom(room.code, 'sockB', {
    name: 'Diya',
    friendCode: 'DF-BBBB',
    characterId: 'girl',
    skinId: 'classic-ember',
  });
  pA = reg.computePresence({ accountId: 'uidA' }, rooms);
  assert.equal(pA.activity, 'in_team');
  assert.equal(pA.teamPlayerCount, 2);

  // Match starts -> In Match (2/4)
  rooms.startMatch('sockA');
  pA = reg.computePresence({ accountId: 'uidA' }, rooms);
  assert.equal(pA.activity, 'in_match');
  assert.equal(pA.teamPlayerCount, 2);

  // Socket A disconnects -> Offline
  reg.removeSocket('sockA');
  rooms.leaveRoom('sockA');
  pA = reg.computePresence({ accountId: 'uidA' }, rooms);
  assert.equal(pA.activity, 'offline');
});

test('normalizeWebSocketUrl and resolveMultiplayerWsUrl route Vercel to Render while keeping same-origin elsewhere', async () => {
  const { DEFAULT_EXTERNAL_WS_URL, normalizeWebSocketUrl, resolveMultiplayerWsUrl } = await import(
    './multiplayerProtocol'
  );
  assert.equal(DEFAULT_EXTERNAL_WS_URL, 'https://falpy-bird.onrender.com');
  assert.equal(
    normalizeWebSocketUrl('https://dragon-flap-mp.onrender.com'),
    'wss://dragon-flap-mp.onrender.com/ws/multiplayer'
  );
  assert.equal(
    normalizeWebSocketUrl('https://dragon-flap-mp.onrender.com/'),
    'wss://dragon-flap-mp.onrender.com/ws/multiplayer'
  );
  assert.equal(
    normalizeWebSocketUrl('wss://dragon-flap-mp.onrender.com/ws/multiplayer'),
    'wss://dragon-flap-mp.onrender.com/ws/multiplayer'
  );
  assert.equal(
    normalizeWebSocketUrl('dragon-flap-mp.onrender.com'),
    'wss://dragon-flap-mp.onrender.com/ws/multiplayer'
  );
  assert.equal(
    normalizeWebSocketUrl('http://localhost:3000'),
    'ws://localhost:3000/ws/multiplayer'
  );

  // Vercel frontend automatically connects to Render WebSocket backend without manual env vars
  assert.equal(
    resolveMultiplayerWsUrl({
      protocol: 'https:',
      host: 'falpy-bird-arced.vercel.app',
      hostname: 'falpy-bird-arced.vercel.app',
    }),
    'wss://falpy-bird.onrender.com/ws/multiplayer'
  );

  // Localhost and AI Studio preview stay on same-origin Node server
  assert.equal(
    resolveMultiplayerWsUrl({
      protocol: 'http:',
      host: 'localhost:3000',
      hostname: 'localhost',
    }),
    'ws://localhost:3000/ws/multiplayer'
  );
  assert.equal(
    resolveMultiplayerWsUrl({
      protocol: 'https:',
      host: 'ais-dev-abc.asia-east1.run.app',
      hostname: 'ais-dev-abc.asia-east1.run.app',
    }),
    'wss://ais-dev-abc.asia-east1.run.app/ws/multiplayer'
  );

  // Explicit VITE_WS_URL always overrides default routing
  assert.equal(
    resolveMultiplayerWsUrl({
      envWsUrl: 'https://custom-mp.onrender.com',
      protocol: 'https:',
      host: 'falpy-bird-arced.vercel.app',
      hostname: 'falpy-bird-arced.vercel.app',
    }),
    'wss://custom-mp.onrender.com/ws/multiplayer'
  );
});

test('server security guards enforce WebSocket origin allowlist, sliding-window rate limits, RTC payload bounds, and anti-cheat score caps', async () => {
  const { isAllowedWebSocketOrigin, isSafeRtcPayload, SocketRateLimiter } = await import(
    './securityUtils'
  );
  const { MultiplayerRoomManager } = await import('./multiplayerProtocol');

  // Origin allowlist checks
  assert.equal(
    isAllowedWebSocketOrigin('https://falpy-bird-arced.vercel.app', 'falpy-bird.onrender.com'),
    true
  );
  assert.equal(
    isAllowedWebSocketOrigin('https://falpy-bird.onrender.com', 'falpy-bird.onrender.com'),
    true
  );
  assert.equal(
    isAllowedWebSocketOrigin('http://localhost:3000', 'localhost:3000'),
    true
  );
  assert.equal(
    isAllowedWebSocketOrigin('https://evil-attacker.example', 'falpy-bird.onrender.com'),
    false
  );
  assert.equal(
    isAllowedWebSocketOrigin(
      'https://custom-game-domain.com',
      'falpy-bird.onrender.com',
      'https://custom-game-domain.com'
    ),
    true
  );

  // Rate limiter allows burst up to limit, then blocks until window advances
  const limiter = new SocketRateLimiter();
  for (let i = 0; i < 6; i++) {
    assert.equal(limiter.allow('chat', 1000 + i * 100), true);
  }
  assert.equal(limiter.allow('chat', 2000), false);
  assert.equal(limiter.allow('chat', 12_000), true);

  // RTC payload safety checks
  assert.equal(isSafeRtcPayload({ type: 'offer', sdp: 'v=0...' }), true);
  assert.equal(isSafeRtcPayload(null), false);
  assert.equal(isSafeRtcPayload(['not', 'an', 'object']), false);
  assert.equal(isSafeRtcPayload({ sdp: 'x'.repeat(20_000) }), false);

  // Anti-cheat score velocity clamp blocks impossible single-packet score jumps
  const mgr = new MultiplayerRoomManager();
  const created = mgr.createRoom('p1', {
    name: 'Fair',
    friendCode: 'DF-1111',
    characterId: 'girl',
    skinId: 'classic-ember',
  });
  assert.ok(created.room);
  mgr.joinRoom(created.room.code, 'p2', {
    name: 'Hacker',
    friendCode: 'DF-2222',
    characterId: 'boy',
    skinId: 'classic-ember',
  });
  mgr.startMatch('p1', 1000);
  mgr.beginPlaying(created.room.code, 4000);
  mgr.updateTelemetry(
    'p2',
    { y: 260, rotation: 0, score: 9999, level: 500, alive: true, crying: false },
    4500
  );
  const hacker = mgr.getRoom(created.room.code)!.players.find((p) => p.id === 'p2')!;
  assert.ok(hacker.score <= 10, `Expected cheated score to be clamped, got ${hacker.score}`);
});
