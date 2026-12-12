import { getRealmForLevel } from './realms';
import {
  ALL_SKINS,
  DEFAULT_SKIN_ID,
  DEFAULT_UNLOCKED_SKIN_IDS,
  DRAGON_SKINS,
  getNewlyUnlockedSkinsForLevel,
  getSkinById,
  getUnlockedDragonSkinIdsForLevel,
  isLevelProgressionSkin,
  isMemeSkin,
} from './skins';
import type { CharacterId, FriendEntry, LeaderboardEntry, PersistedProgress } from './types';

export const STORAGE_KEY = 'dragon_flap_progress_v1';

const FRIEND_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateFriendCode(rand: () => number = Math.random): string {
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += FRIEND_CODE_ALPHABET[Math.floor(rand() * FRIEND_CODE_ALPHABET.length)];
  }
  return `DF-${suffix}`;
}

export function normalizeFriendCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('DF-')) return cleaned.slice(0, 7);
  const stripped = cleaned.replace(/^DF/, '').replace(/-/g, '').slice(0, 4);
  return stripped.length > 0 ? `DF-${stripped}` : '';
}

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
    friendCode: generateFriendCode(),
    friends: [],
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

    const highestLevel =
      typeof parsed.highestLevel === 'number' && parsed.highestLevel >= 1
        ? Math.floor(parsed.highestLevel)
        : 1;

    const validSkinIds = new Set(ALL_SKINS.map((s) => s.id));
    const validDragonIds = new Set(DRAGON_SKINS.map((s) => s.id));
    const levelUnlockedDragonIds = getUnlockedDragonSkinIdsForLevel(highestLevel);
    const savedUnlocked = Array.isArray(parsed.unlockedSkinIds)
      ? parsed.unlockedSkinIds.filter((id): id is string => typeof id === 'string' && validSkinIds.has(id))
      : [];
    const unlockedSkinIds = Array.from(
      new Set([...DEFAULT_UNLOCKED_SKIN_IDS, ...levelUnlockedDragonIds, ...savedUnlocked])
    );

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

    const friendCode =
      typeof parsed.friendCode === 'string' && /^DF-[A-Z0-9]{4}$/.test(parsed.friendCode)
        ? parsed.friendCode
        : generateFriendCode();

    const friends: FriendEntry[] = Array.isArray(parsed.friends)
      ? parsed.friends
          .filter(
            (f): f is FriendEntry =>
              Boolean(
                f &&
                  typeof f.id === 'string' &&
                  typeof f.name === 'string' &&
                  typeof f.friendCode === 'string'
              )
          )
          .slice(0, 30)
      : [];

    return {
      bestScore: typeof parsed.bestScore === 'number' && parsed.bestScore >= 0 ? parsed.bestScore : 0,
      highestLevel,
      soundMuted: Boolean(parsed.soundMuted),
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
          ? parsed.playerName.trim().slice(0, 18)
          : 'You',
      friendCode,
      friends,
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

/**
 * Unlocks any Girl/Boy Character Skins earned upon reaching `level`.
 * Returns updated progress and the list of newly unlocked skin names (if any).
 */
export function unlockDragonSkinsForLevel(
  current: PersistedProgress,
  level: number
): { next: PersistedProgress; newlyUnlockedNames: string[] } {
  const safeLevel = Math.max(1, Math.floor(level));
  const highestLevel = Math.max(current.highestLevel, safeLevel);
  const newlyUnlocked = getNewlyUnlockedSkinsForLevel(highestLevel, current.unlockedSkinIds);

  if (newlyUnlocked.length === 0 && highestLevel === current.highestLevel) {
    return { next: current, newlyUnlockedNames: [] };
  }

  const unlockedSkinIds = Array.from(
    new Set([...current.unlockedSkinIds, ...newlyUnlocked.map((s) => s.id)])
  );

  return {
    next: {
      ...current,
      highestLevel,
      unlockedSkinIds,
    },
    newlyUnlockedNames: newlyUnlocked.map((s) => s.name),
  };
}

export function recordRunResult(
  current: PersistedProgress,
  score: number,
  level: number,
  now: number = Date.now()
): { next: PersistedProgress; isNewBest: boolean; newlyUnlockedNames: string[] } {
  const safeScore = Math.max(0, Math.floor(score));
  const safeLevel = Math.max(1, Math.floor(level));
  const isNewBest = safeScore > current.bestScore && safeScore > 0;
  const bestScore = Math.max(current.bestScore, safeScore);

  const { next: withUnlocks, newlyUnlockedNames } = unlockDragonSkinsForLevel(current, safeLevel);

  let nextBoard = [...withUnlocks.leaderboard];
  if (safeScore > 0) {
    const entry: LeaderboardEntry = {
      id: `run-${now}-${Math.floor(Math.random() * 10000)}`,
      name: withUnlocks.playerName || 'You',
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
      ...withUnlocks,
      bestScore,
      leaderboard: nextBoard,
    },
    isNewBest,
    newlyUnlockedNames,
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

export function addFriendEntry(
  current: PersistedProgress,
  rawName: string,
  rawCode: string,
  now: number = Date.now()
): { next: PersistedProgress; error?: string } {
  const friendCode = normalizeFriendCode(rawCode);
  if (!/^DF-[A-Z0-9]{4}$/.test(friendCode)) {
    return { next: current, error: 'Enter a valid Friend Code like DF-4K9P' };
  }
  if (friendCode === current.friendCode) {
    return { next: current, error: 'That is your own Friend Code!' };
  }
  const name = rawName.trim().slice(0, 18) || friendCode;
  const existingIdx = current.friends.findIndex((f) => f.friendCode === friendCode);
  if (existingIdx >= 0) {
    const updated = [...current.friends];
    updated[existingIdx] = { ...updated[existingIdx], name };
    return { next: { ...current, friends: updated } };
  }
  const entry: FriendEntry = {
    id: `friend-${now}-${friendCode}`,
    name,
    friendCode,
    addedAt: now,
  };
  return {
    next: {
      ...current,
      friends: [entry, ...current.friends].slice(0, 30),
    },
  };
}

export function removeFriendEntry(
  current: PersistedProgress,
  friendId: string
): PersistedProgress {
  return {
    ...current,
    friends: current.friends.filter((f) => f.id !== friendId),
  };
}

/**
 * Unlocks and equips a FREE Meme Skin (tier === 'free' && priceUsd === 0) or a Dragon Skin
 * whose level requirement has been met.
 * Strictly rejects exclusive paid skins and level-locked dragon skins.
 */
export function unlockFreeSkin(
  current: PersistedProgress,
  skinId: string
): PersistedProgress {
  const skin = ALL_SKINS.find((s) => s.id === skinId);
  if (!skin || skin.tier !== 'free' || skin.priceUsd > 0) {
    return current;
  }
  if (isLevelProgressionSkin(skin) && (skin.unlockLevel ?? 1) > current.highestLevel) {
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
  const skin = ALL_SKINS.find((s) => s.id === skinId);
  if (!skin) return current;
  const unlockedByLevel =
    isLevelProgressionSkin(skin) && (skin.unlockLevel ?? 1) <= current.highestLevel;
  if (!current.unlockedSkinIds.includes(skinId) && !unlockedByLevel) return current;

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
