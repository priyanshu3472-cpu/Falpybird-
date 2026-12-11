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

test('original dragon skins catalog preserves 10 skins (6 free, 4 exclusive) and previously unlocked progress', async () => {
  const { DRAGON_SKINS, formatSkinPrice } = await import('./skins');
  const { equipSkin, grantVerifiedSkinOwnership } = await import('./storage');

  assert.equal(DRAGON_SKINS.length, 10);
  const freeSkins = DRAGON_SKINS.filter((s) => s.tier === 'free');
  const exclusiveSkins = DRAGON_SKINS.filter((s) => s.tier === 'exclusive');

  assert.equal(freeSkins.length, 6);
  assert.equal(exclusiveSkins.length, 4);
  for (const skin of freeSkins) {
    assert.equal(skin.priceUsd, 0);
    assert.equal(skin.category, 'dragon');
    assert.equal(formatSkinPrice(skin), 'Free');
  }
  for (const skin of exclusiveSkins) {
    assert.ok(skin.priceUsd > 0 && skin.priceUsd <= 2);
    assert.equal(skin.category, 'dragon');
  }

  const base = createDefaultProgress();
  assert.equal(base.unlockedSkinIds.length, 6);

  // Cannot equip locked exclusive skin directly
  const blocked = equipSkin(base, exclusiveSkins[0].id);
  assert.equal(blocked.equippedSkinId, base.equippedSkinId);

  // Previously owned exclusive skins stay intact across reload
  const withOwned = grantVerifiedSkinOwnership(base, exclusiveSkins[1].id);
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  saveProgress(withOwned, mockStorage);
  const reloaded = loadProgress(mockStorage);
  assert.equal(reloaded.equippedSkinId, exclusiveSkins[1].id);
  assert.ok(reloaded.unlockedSkinIds.includes(exclusiveSkins[1].id));
});

test('Meme Skins collection is separate, includes all 6 required skins with artwork, supports free unlock, and keeps exclusive skins locked', async () => {
  const { MEME_SKINS, buildSkinCatalog } = await import('./skins');
  const { equipSkin, setCharacter, unlockFreeSkin } = await import('./storage');

  // Verify all 6 requested meme skins exist with distinct artwork
  const requiredNames = ['Cat Meme', 'Ice Head', 'Alien', 'Ghost', 'Banana', 'Robot'];
  for (const name of requiredNames) {
    const found = MEME_SKINS.find((s) => s.name === name);
    assert.ok(found, `Missing required meme skin: ${name}`);
    assert.equal(found.category, 'meme');
    assert.ok(found.artworkSrc && found.artworkSrc.endsWith('.png'));
  }

  const freeMemes = MEME_SKINS.filter((s) => s.tier === 'free');
  const exclusiveMemes = MEME_SKINS.filter((s) => s.tier === 'exclusive');
  assert.ok(freeMemes.length >= 3);
  assert.ok(exclusiveMemes.length >= 3);

  // Verify future payment-ready catalog schema fields
  const base = createDefaultProgress();
  const catalog = buildSkinCatalog(base.unlockedSkinIds, base.equippedSkinId, base.characterId);
  const iceItem = catalog.find((c) => c.id === 'meme-ice-head');
  assert.ok(iceItem);
  assert.equal(iceItem.category, 'meme');
  assert.equal(iceItem.isExclusive, true);
  assert.equal(iceItem.isOwned, false);
  assert.ok(iceItem.priceUsd > 0);
  assert.ok(iceItem.previewArtwork.endsWith('meme_ice_head.png'));

  // Free unlock unlocks & equips free meme skin (Cat Meme)
  const withCat = unlockFreeSkin(base, 'meme-cat');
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
