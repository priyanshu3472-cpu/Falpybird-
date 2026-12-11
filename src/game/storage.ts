import { getRealmForLevel } from './realms';
import {
  ALL_SKINS,
  DEFAULT_SKIN_ID,
  DEFAULT_UNLOCKED_SKIN_IDS,
  DRAGON_SKINS,
  getSkinById,
  isMemeSkin,
} from './skins';
import type { CharacterId, LeaderboardEntry, PersistedProgress } from './types';

export const STORAGE_KEY = 'dragon_flap_progress_v1';

export const DEFAULT_RIVALS: readonly LeaderboardEntry[] = [
  {
    id: 'rival-agni',
    name: 'Agni Rani',
    score: 28,
    level: 6,
    realmId: 'night',
    isPlayer: false,
    timestamp: 1,
  },
  {
    id: 'rival-tandoor',
    name: 'Chhota Drako',
    score: 19,
    level: 4,
    realmId: 'day',
    isPlayer: false,
    timestamp: 2,
  },
  {
    id: 'rival-chingu',
    name: 'Chingu Blaze',
    score: 13,
    level: 3,
    realmId: 'night',
    isPlayer: false,
    timestamp: 3,
  },
  {
    id: 'rival-pataka',
    name: 'Pataka Wing',
    score: 8,
    level: 2,
    realmId: 'sunset',
    isPlayer: false,
    timestamp: 4,
  },
  {
    id: 'rival-mitti',
    name: 'Guddu Spark',
    score: 4,
    level: 1,
    realmId: 'day',
    isPlayer: false,
    timestamp: 5,
  },
];

export function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries]
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.level !== a.level) return b.level - a.level;
      return b.timestamp - a.timestamp;
    })
    .slice(0, 10);
}

export function createDefaultProgress(): PersistedProgress {
  return {
    bestScore: 0,
    highestLevel: 1,
    soundMuted: false,
    playerName: 'You',
    characterId: 'girl',
    equippedSkinId: DEFAULT_SKIN_ID,
    lastDragonSkinId: DEFAULT_SKIN_ID,
    unlockedSkinIds: [...DEFAULT_UNLOCKED_SKIN_IDS],
    leaderboard: sortLeaderboard([...DEFAULT_RIVALS]),
  };
}

export function loadProgress(storage?: Pick<Storage, 'getItem'>): PersistedProgress {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return createDefaultProgress();

  try {
    const raw = target.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<PersistedProgress>;
    const board =
      Array.isArray(parsed.leaderboard) && parsed.leaderboard.length > 0
        ? parsed.leaderboard.filter(
            (e): e is LeaderboardEntry =>
              Boolean(e && typeof e.name === 'string' && typeof e.score === 'number')
          )
        : [...DEFAULT_RIVALS];

    const validSkinIds = new Set(ALL_SKINS.map((s) => s.id));
    const validDragonIds = new Set(DRAGON_SKINS.map((s) => s.id));
    const savedUnlocked = Array.isArray(parsed.unlockedSkinIds)
      ? parsed.unlockedSkinIds.filter((id): id is string => typeof id === 'string' && validSkinIds.has(id))
      : [];
    const unlockedSkinIds = Array.from(new Set([...DEFAULT_UNLOCKED_SKIN_IDS, ...savedUnlocked]));
    const equippedSkinId =
      typeof parsed.equippedSkinId === 'string' && unlockedSkinIds.includes(parsed.equippedSkinId)
        ? parsed.equippedSkinId
        : DEFAULT_SKIN_ID;

    const lastDragonSkinId =
      typeof parsed.lastDragonSkinId === 'string' &&
      validDragonIds.has(parsed.lastDragonSkinId) &&
      unlockedSkinIds.includes(parsed.lastDragonSkinId)
        ? parsed.lastDragonSkinId
        : validDragonIds.has(equippedSkinId)
          ? equippedSkinId
          : DEFAULT_SKIN_ID;

    const characterId: CharacterId = parsed.characterId === 'boy' ? 'boy' : 'girl';

    return {
      bestScore: typeof parsed.bestScore === 'number' && parsed.bestScore >= 0 ? parsed.bestScore : 0,
      highestLevel:
        typeof parsed.highestLevel === 'number' && parsed.highestLevel >= 1
          ? parsed.highestLevel
          : 1,
      soundMuted: Boolean(parsed.soundMuted),
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
          ? parsed.playerName.trim().slice(0, 18)
          : 'You',
      characterId,
      equippedSkinId,
      lastDragonSkinId,
      unlockedSkinIds,
      leaderboard: sortLeaderboard(board),
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(
  progress: PersistedProgress,
  storage?: Pick<Storage, 'setItem'>
): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) return;
  try {
    target.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export function recordRunResult(
  current: PersistedProgress,
  score: number,
  level: number,
  now: number = Date.now()
): { next: PersistedProgress; isNewBest: boolean } {
  const safeScore = Math.max(0, Math.floor(score));
  const safeLevel = Math.max(1, Math.floor(level));
  const isNewBest = safeScore > current.bestScore && safeScore > 0;
  const bestScore = Math.max(current.bestScore, safeScore);
  const highestLevel = Math.max(current.highestLevel, safeLevel);

  let nextBoard = [...current.leaderboard];
  if (safeScore > 0) {
    const entry: LeaderboardEntry = {
      id: `run-${now}-${Math.floor(Math.random() * 10000)}`,
      name: current.playerName || 'You',
      score: safeScore,
      level: safeLevel,
      realmId: getRealmForLevel(safeLevel).id,
      isPlayer: true,
      timestamp: now,
    };
    nextBoard = sortLeaderboard([...nextBoard, entry]);
  }

  return {
    next: {
      ...current,
      bestScore,
      highestLevel,
      leaderboard: nextBoard,
    },
    isNewBest,
  };
}

export function updatePlayerDisplayName(
  current: PersistedProgress,
  name: string
): PersistedProgress {
  const cleaned = name.trim().slice(0, 18) || 'You';
  return {
    ...current,
    playerName: cleaned,
    leaderboard: current.leaderboard.map((entry) =>
      entry.isPlayer ? { ...entry, name: cleaned } : entry
    ),
  };
}

/**
 * Unlocks and equips a FREE skin (tier === 'free' && priceUsd === 0).
 * Strictly rejects exclusive paid skins so no fake transactions or client-side bypass can occur.
 */
export function unlockFreeSkin(
  current: PersistedProgress,
  skinId: string
): PersistedProgress {
  const skin = ALL_SKINS.find((s) => s.id === skinId);
  if (!skin || skin.tier !== 'free' || skin.priceUsd > 0) {
    return current;
  }
  const unlockedSkinIds = current.unlockedSkinIds.includes(skinId)
    ? current.unlockedSkinIds
    : [...current.unlockedSkinIds, skinId];

  return {
    ...current,
    unlockedSkinIds,
    equippedSkinId: skinId,
    lastDragonSkinId: isMemeSkin(skin)
      ? current.lastDragonSkinId ?? DEFAULT_SKIN_ID
      : skinId,
  };
}

/**
 * Grants ownership of a skin only after future server-verified purchase entitlement.
 * Not wired to client-side exclusive buttons until real payment verification exists.
 */
export function grantVerifiedSkinOwnership(
  current: PersistedProgress,
  skinId: string
): PersistedProgress {
  const skin = ALL_SKINS.find((s) => s.id === skinId);
  if (!skin) return current;
  const unlockedSkinIds = current.unlockedSkinIds.includes(skinId)
    ? current.unlockedSkinIds
    : [...current.unlockedSkinIds, skinId];
  return {
    ...current,
    unlockedSkinIds,
    equippedSkinId: skinId,
    lastDragonSkinId: isMemeSkin(skin)
      ? current.lastDragonSkinId ?? DEFAULT_SKIN_ID
      : skinId,
  };
}

export function equipSkin(current: PersistedProgress, skinId: string): PersistedProgress {
  if (!current.unlockedSkinIds.includes(skinId)) return current;
  const skin = getSkinById(skinId);
  return {
    ...current,
    equippedSkinId: skinId,
    lastDragonSkinId: isMemeSkin(skin)
      ? current.lastDragonSkinId ?? DEFAULT_SKIN_ID
      : skinId,
  };
}

export function setCharacter(
  current: PersistedProgress,
  characterId: CharacterId
): PersistedProgress {
  const currentSkin = getSkinById(current.equippedSkinId);
  const fallbackDragonSkin =
    current.lastDragonSkinId && current.unlockedSkinIds.includes(current.lastDragonSkinId)
      ? current.lastDragonSkinId
      : DEFAULT_SKIN_ID;

  // Selecting Girl or Boy always shows that free original character cleanly
  // without mixing up with a full-body Meme Skin
  return {
    ...current,
    characterId,
    equippedSkinId: isMemeSkin(currentSkin) ? fallbackDragonSkin : current.equippedSkinId,
  };
}
