export type PresenceActivity = 'offline' | 'online' | 'playing_solo' | 'in_team' | 'in_match';

export interface FriendPresenceInfo {
  accountId: string;
  friendCode: string;
  activity: PresenceActivity;
  teamCode: string | null;
  teamPlayerCount: number;
  teamMaxPlayers: number;
  updatedAt: number;
}

export interface PresenceBadgeView {
  label: string;
  sublabel?: string;
  tone: 'emerald' | 'indigo' | 'amber' | 'slate';
  isOnline: boolean;
  canJoinTeam: boolean;
  canInviteToTeam: boolean;
}

export const FRIEND_CODE_PATTERN = /^DF-[A-Z0-9]{4}$/;
export const DM_TEXT_MAX_LENGTH = 300;
export const DISPLAY_NAME_MAX_LENGTH = 18;

export function buildPairMeta(uid1: string, uid2: string): {
  pairId: string;
  uidA: string;
  uidB: string;
  members: [string, string];
} {
  if (uid1 < uid2) {
    return {
      pairId: `${uid1}_${uid2}`,
      uidA: uid1,
      uidB: uid2,
      members: [uid1, uid2],
    };
  }
  return {
    pairId: `${uid2}_${uid1}`,
    uidA: uid2,
    uidB: uid1,
    members: [uid2, uid1],
  };
}

export function buildFriendRequestId(fromUid: string, toUid: string): string {
  return `${fromUid}_${toUid}`;
}

export function normalizeFriendCodeInput(raw: string): string {
  const compact = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const withoutPrefix = compact.startsWith('DF') ? compact.slice(2) : compact;
  const suffix = withoutPrefix.slice(0, 4);
  if (suffix.length === 0) return '';
  return `DF-${suffix}`;
}

export function isValidFriendCodeString(code: string): boolean {
  return FRIEND_CODE_PATTERN.test(code);
}

export function sanitizeSocialDisplayName(raw: string | null | undefined, fallback = 'Dragon'): string {
  const cleaned = typeof raw === 'string' ? raw.trim().slice(0, DISPLAY_NAME_MAX_LENGTH) : '';
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeDmText(raw: string): string {
  return raw.trim().slice(0, DM_TEXT_MAX_LENGTH);
}

export function formatPresenceBadge(presence?: FriendPresenceInfo | null): PresenceBadgeView {
  if (!presence || presence.activity === 'offline') {
    return {
      label: 'Offline',
      tone: 'slate',
      isOnline: false,
      canJoinTeam: false,
      canInviteToTeam: false,
    };
  }

  const count = Math.max(1, Math.min(presence.teamMaxPlayers || 4, presence.teamPlayerCount || 1));
  const max = Math.max(2, presence.teamMaxPlayers || 4);

  if (presence.activity === 'in_match') {
    return {
      label: `In Match (${count}/${max})`,
      sublabel: presence.teamCode ? `Team ${presence.teamCode}` : undefined,
      tone: 'amber',
      isOnline: true,
      canJoinTeam: false,
      canInviteToTeam: false,
    };
  }

  if (presence.activity === 'in_team') {
    const hasOpenSlot = Boolean(presence.teamCode && count < max);
    return {
      label: `In Team (${count}/${max})`,
      sublabel: presence.teamCode ? `Code ${presence.teamCode}` : undefined,
      tone: 'indigo',
      isOnline: true,
      canJoinTeam: hasOpenSlot,
      canInviteToTeam: false,
    };
  }

  if (presence.activity === 'playing_solo') {
    return {
      label: 'Playing',
      sublabel: 'Solo Run',
      tone: 'amber',
      isOnline: true,
      canJoinTeam: false,
      canInviteToTeam: true,
    };
  }

  return {
    label: 'Online',
    sublabel: 'In Lobby',
    tone: 'emerald',
    isOnline: true,
    canJoinTeam: false,
    canInviteToTeam: true,
  };
}
