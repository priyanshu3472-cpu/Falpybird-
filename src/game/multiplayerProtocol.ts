import type { CharacterId } from './types';
import type { FriendPresenceInfo } from './socialPure';

export type { FriendPresenceInfo, PresenceActivity } from './socialPure';

export const MAX_ROOM_PLAYERS = 4;
export const MIN_MATCH_PLAYERS = 2;
export const MATCH_COUNTDOWN_MS = 3000;
export const MAX_TOTAL_ROOMS = 200;

const TEAM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type RoomStatus = 'lobby' | 'countdown' | 'playing' | 'finished';

export const DEFAULT_EXTERNAL_WS_URL = 'https://falpy-bird.onrender.com';

const STATIC_FRONTEND_HOST_SUFFIXES = [
  '.vercel.app',
  '.netlify.app',
  '.pages.dev',
  '.github.io',
];

/**
 * Normalizes a custom VITE_WS_URL (such as a Render/Railway URL like
 * "https://my-server.onrender.com" or "wss://my-server.onrender.com/ws/multiplayer")
 * into a ready-to-connect WebSocket endpoint ending with /ws/multiplayer.
 */
export function normalizeWebSocketUrl(raw: string): string {
  let trimmed = raw.trim();
  if (!trimmed) return '';
  if (!/^[a-zA-Z]+:\/\//.test(trimmed)) {
    trimmed = `wss://${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') parsed.protocol = 'wss:';
    else if (parsed.protocol === 'http:') parsed.protocol = 'ws:';
    if (!parsed.pathname || parsed.pathname === '/') {
      parsed.pathname = '/ws/multiplayer';
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

/**
 * Resolves the multiplayer WebSocket URL:
 * 1. Explicit VITE_WS_URL always wins.
 * 2. Static frontend hosts (Vercel, Netlify, Cloudflare Pages, GitHub Pages)
 *    automatically route to the dedicated Render WebSocket backend.
 * 3. Localhost, AI Studio preview, and Node-hosted origins use same-origin /ws/multiplayer.
 */
export function resolveMultiplayerWsUrl(options: {
  envWsUrl?: string;
  protocol: string;
  host: string;
  hostname: string;
  fallbackExternalUrl?: string;
}): string {
  const custom = typeof options.envWsUrl === 'string' ? options.envWsUrl.trim() : '';
  if (custom.length > 0) {
    return normalizeWebSocketUrl(custom);
  }

  const lowerHost = options.hostname.trim().toLowerCase();
  const isStaticFrontendHost = STATIC_FRONTEND_HOST_SUFFIXES.some((suffix) =>
    lowerHost.endsWith(suffix)
  );
  if (isStaticFrontendHost) {
    return normalizeWebSocketUrl(options.fallbackExternalUrl ?? DEFAULT_EXTERNAL_WS_URL);
  }

  const proto = options.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${options.host}/ws/multiplayer`;
}

export interface PlayerProfileInput {
  name: string;
  friendCode: string;
  characterId: CharacterId;
  skinId: string;
}

export interface MultiplayerPlayer {
  id: string;
  slotIndex: number;
  name: string;
  friendCode: string;
  characterId: CharacterId;
  skinId: string;
  isHost: boolean;
  micEnabled: boolean;
  speaking: boolean;
  alive: boolean;
  crying: boolean;
  y: number;
  rotation: number;
  score: number;
  level: number;
  finishedAt: number | null;
}

export interface RoomChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
}

export interface MultiplayerRoomState {
  code: string;
  status: RoomStatus;
  matchSeed: number;
  countdownEndsAt: number | null;
  startedAt: number | null;
  players: MultiplayerPlayer[];
  chat: RoomChatMessage[];
}

export interface PlayerTelemetryUpdate {
  y: number;
  rotation: number;
  score: number;
  level: number;
  alive: boolean;
  crying: boolean;
}

export interface IncomingTeamInvite {
  id: string;
  fromAccountId: string;
  fromName: string;
  fromCode: string;
  teamCode: string;
  playerCount: number;
  maxPlayers: number;
  receivedAt: number;
}

export type ClientToServerMessage =
  | { type: 'room:create'; profile: PlayerProfileInput }
  | { type: 'room:join'; code: string; profile: PlayerProfileInput }
  | { type: 'room:leave' }
  | { type: 'player:profile'; profile: Partial<PlayerProfileInput> }
  | { type: 'player:mic'; micEnabled: boolean; speaking: boolean }
  | { type: 'lobby:chat'; text: string }
  | { type: 'match:start' }
  | { type: 'match:lobby' }
  | { type: 'player:state'; telemetry: PlayerTelemetryUpdate }
  | { type: 'presence:identify'; accountId: string; friendCode: string; name: string }
  | { type: 'presence:activity'; activity: 'online' | 'playing_solo' }
  | { type: 'presence:watch'; accountIds: string[]; friendCodes: string[] }
  | { type: 'team:invite'; targetAccountId?: string; targetFriendCode?: string }
  | { type: 'rtc:offer'; targetId: string; sdp: unknown }
  | { type: 'rtc:answer'; targetId: string; sdp: unknown }
  | { type: 'rtc:ice'; targetId: string; candidate: unknown };

export type ServerToClientMessage =
  | { type: 'welcome'; playerId: string }
  | { type: 'room:state'; room: MultiplayerRoomState }
  | { type: 'room:left' }
  | { type: 'room:error'; message: string }
  | { type: 'player:telemetry'; playerId: string; telemetry: PlayerTelemetryUpdate }
  | { type: 'presence:snapshot'; presences: FriendPresenceInfo[] }
  | { type: 'presence:update'; presence: FriendPresenceInfo }
  | { type: 'team:invite'; invite: IncomingTeamInvite }
  | { type: 'rtc:offer'; fromId: string; sdp: unknown }
  | { type: 'rtc:answer'; fromId: string; sdp: unknown }
  | { type: 'rtc:ice'; fromId: string; candidate: unknown };

export function sanitizeName(raw: string | undefined): string {
  const cleaned = typeof raw === 'string' ? raw.trim().slice(0, 18) : '';
  return cleaned.length > 0 ? cleaned : 'Dragon';
}

export function normalizeTeamCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function generateTeamCode(
  existingCodes: ReadonlySet<string>,
  rand: () => number = Math.random
): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += TEAM_CODE_CHARS[Math.floor(rand() * TEAM_CODE_CHARS.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return `DRG${Math.floor(100 + rand() * 899)}`;
}

export function rankRoomPlayers(players: readonly MultiplayerPlayer[]): MultiplayerPlayer[] {
  return [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    if (a.finishedAt !== null && b.finishedAt !== null && b.finishedAt !== a.finishedAt) {
      return b.finishedAt - a.finishedAt;
    }
    return a.slotIndex - b.slotIndex;
  });
}

function assignSlots(players: MultiplayerPlayer[]): void {
  for (let i = 0; i < players.length; i++) {
    players[i].slotIndex = i;
  }
}

export class MultiplayerRoomManager {
  private readonly rooms = new Map<string, MultiplayerRoomState>();
  private readonly playerRoomMap = new Map<string, string>();
  private readonly rand: () => number;

  constructor(rand: () => number = Math.random) {
    this.rand = rand;
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  getRoom(code: string): MultiplayerRoomState | null {
    return this.rooms.get(normalizeTeamCode(code)) ?? null;
  }

  getPlayerRoom(playerId: string): MultiplayerRoomState | null {
    const code = this.playerRoomMap.get(playerId);
    if (!code) return null;
    return this.rooms.get(code) ?? null;
  }

  createRoom(
    playerId: string,
    profile: PlayerProfileInput
  ): { room?: MultiplayerRoomState; previousRoom?: MultiplayerRoomState | null; error?: string } {
    if (this.rooms.size >= MAX_TOTAL_ROOMS && !this.playerRoomMap.has(playerId)) {
      return { error: 'Multiplayer lobby server is busy right now. Please try again in a moment!' };
    }
    const previousRoom = this.leaveRoom(playerId);
    const code = generateTeamCode(new Set(this.rooms.keys()), this.rand);
    const player: MultiplayerPlayer = {
      id: playerId,
      slotIndex: 0,
      name: sanitizeName(profile.name),
      friendCode: typeof profile.friendCode === 'string' ? profile.friendCode.slice(0, 10) : '',
      characterId: profile.characterId === 'boy' ? 'boy' : 'girl',
      skinId: typeof profile.skinId === 'string' && profile.skinId ? profile.skinId : 'classic-ember',
      isHost: true,
      micEnabled: false,
      speaking: false,
      alive: true,
      crying: false,
      y: 280,
      rotation: 0,
      score: 0,
      level: 1,
      finishedAt: null,
    };

    const room: MultiplayerRoomState = {
      code,
      status: 'lobby',
      matchSeed: Math.floor(this.rand() * 1_000_000_000) + 1,
      countdownEndsAt: null,
      startedAt: null,
      players: [player],
      chat: [],
    };

    this.rooms.set(code, room);
    this.playerRoomMap.set(playerId, code);
    return { room, previousRoom };
  }

  joinRoom(
    rawCode: string,
    playerId: string,
    profile: PlayerProfileInput
  ): { room?: MultiplayerRoomState; previousRoom?: MultiplayerRoomState | null; error?: string } {
    const code = normalizeTeamCode(rawCode);
    if (code.length < 4) {
      return { error: 'Please enter a valid 6-character Team Code.' };
    }
    const target = this.rooms.get(code);
    if (!target) {
      return { error: `Team Code "${code}" not found. Check the code and try again.` };
    }

    // Idempotent re-join if already in this room
    const existing = target.players.find((p) => p.id === playerId);
    if (existing) {
      existing.name = sanitizeName(profile.name);
      existing.characterId = profile.characterId === 'boy' ? 'boy' : 'girl';
      if (profile.skinId) existing.skinId = profile.skinId;
      return { room: target, previousRoom: null };
    }

    if (target.players.length >= MAX_ROOM_PLAYERS) {
      return { error: `Team "${code}" is full (${MAX_ROOM_PLAYERS}/${MAX_ROOM_PLAYERS} players).` };
    }

    if (target.status === 'playing' || target.status === 'countdown') {
      return { error: `Team "${code}" is currently in a live match. Join once the round finishes!` };
    }

    const previousRoom = this.leaveRoom(playerId);

    // If room was on finished screen, cleanly return to lobby when a new teammate joins
    if (target.status === 'finished') {
      target.status = 'lobby';
    }

    const newPlayer: MultiplayerPlayer = {
      id: playerId,
      slotIndex: target.players.length,
      name: sanitizeName(profile.name),
      friendCode: typeof profile.friendCode === 'string' ? profile.friendCode.slice(0, 10) : '',
      characterId: profile.characterId === 'boy' ? 'boy' : 'girl',
      skinId: typeof profile.skinId === 'string' && profile.skinId ? profile.skinId : 'classic-ember',
      isHost: false,
      micEnabled: false,
      speaking: false,
      alive: true,
      crying: false,
      y: 280,
      rotation: 0,
      score: 0,
      level: 1,
      finishedAt: null,
    };

    target.players.push(newPlayer);
    assignSlots(target.players);
    this.playerRoomMap.set(playerId, code);

    return { room: target, previousRoom };
  }

  leaveRoom(playerId: string): MultiplayerRoomState | null {
    const code = this.playerRoomMap.get(playerId);
    if (!code) return null;
    this.playerRoomMap.delete(playerId);

    const room = this.rooms.get(code);
    if (!room) return null;

    const wasHost = room.players.some((p) => p.id === playerId && p.isHost);
    room.players = room.players.filter((p) => p.id !== playerId);

    if (room.players.length === 0) {
      this.rooms.delete(code);
      return null;
    }

    if (wasHost) {
      room.players[0].isHost = true;
    }
    assignSlots(room.players);

    // If match was active and all remaining players are already down, conclude match cleanly
    if (room.status === 'playing' && room.players.every((p) => !p.alive)) {
      room.status = 'finished';
    }

    return room;
  }

  updateProfile(
    playerId: string,
    patch: Partial<PlayerProfileInput>
  ): MultiplayerRoomState | null {
    const room = this.getPlayerRoom(playerId);
    if (!room) return null;
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return null;

    if (typeof patch.name === 'string') {
      player.name = sanitizeName(patch.name);
    }
    if (patch.characterId === 'boy' || patch.characterId === 'girl') {
      player.characterId = patch.characterId;
    }
    if (typeof patch.skinId === 'string' && patch.skinId.trim().length > 0) {
      player.skinId = patch.skinId.trim();
    }
    if (typeof patch.friendCode === 'string') {
      player.friendCode = patch.friendCode.slice(0, 10);
    }
    return room;
  }

  setMicState(
    playerId: string,
    micEnabled: boolean,
    speaking: boolean
  ): MultiplayerRoomState | null {
    const room = this.getPlayerRoom(playerId);
    if (!room) return null;
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return null;

    player.micEnabled = Boolean(micEnabled);
    player.speaking = Boolean(micEnabled && speaking);
    return room;
  }

  addChatMessage(
    playerId: string,
    rawText: string,
    now: number = Date.now()
  ): MultiplayerRoomState | null {
    const room = this.getPlayerRoom(playerId);
    if (!room) return null;
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return null;

    const text = rawText.trim().slice(0, 140);
    if (!text) return null;

    room.chat = [
      ...room.chat.slice(-24),
      {
        id: `msg-${now}-${Math.floor(this.rand() * 10000)}`,
        playerId,
        playerName: player.name,
        text,
        timestamp: now,
      },
    ];
    return room;
  }

  startMatch(
    playerId: string,
    now: number = Date.now()
  ): { room?: MultiplayerRoomState; error?: string } {
    const room = this.getPlayerRoom(playerId);
    if (!room) return { error: 'You are not in a team room.' };
    const player = room.players.find((p) => p.id === playerId);
    if (!player?.isHost) return { error: 'Only the Team Host can start the match.' };
    if (room.players.length < MIN_MATCH_PLAYERS) {
      return { error: `Need at least ${MIN_MATCH_PLAYERS} players to start a multiplayer race.` };
    }
    if (room.status === 'countdown' || room.status === 'playing') {
      return { room };
    }

    room.status = 'countdown';
    room.matchSeed = Math.floor(this.rand() * 2_000_000_000) + 1;
    room.countdownEndsAt = now + MATCH_COUNTDOWN_MS;
    room.startedAt = null;

    for (const p of room.players) {
      p.alive = true;
      p.crying = false;
      p.y = 280;
      p.rotation = 0;
      p.score = 0;
      p.level = 1;
      p.finishedAt = null;
    }

    return { room };
  }

  beginPlaying(code: string, now: number = Date.now()): MultiplayerRoomState | null {
    const room = this.rooms.get(code);
    if (!room || room.status !== 'countdown') return null;
    room.status = 'playing';
    room.countdownEndsAt = null;
    room.startedAt = now;
    return room;
  }

  updateTelemetry(
    playerId: string,
    telemetry: PlayerTelemetryUpdate,
    now: number = Date.now()
  ): { room: MultiplayerRoomState; statusChanged: boolean } | null {
    const room = this.getPlayerRoom(playerId);
    if (!room || room.status !== 'playing') return null;
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return null;

    const prevAlive = player.alive;
    const prevScore = player.score;

    player.y = Number.isFinite(telemetry.y) ? Math.max(0, Math.min(720, telemetry.y)) : player.y;
    player.rotation = Number.isFinite(telemetry.rotation)
      ? Math.max(-1.5, Math.min(1.5, telemetry.rotation))
      : player.rotation;

    // Anti-cheat bound: prevent impossible score forgery while tolerating brief mobile packet drops
    const rawScore = Math.max(0, Math.floor(Number(telemetry.score) || 0));
    const maxStepScore = player.score + 10;
    const maxElapsedScore =
      room.startedAt !== null
        ? Math.floor(Math.max(0, now - room.startedAt) / 280) + 5
        : maxStepScore;
    const boundedScore = Math.min(rawScore, maxStepScore, Math.max(player.score, maxElapsedScore));
    player.score = Math.max(player.score, boundedScore);
    player.level = Math.max(1, Math.floor(player.score / 5) + 1);
    player.alive = player.alive ? Boolean(telemetry.alive) : false;
    player.crying = !player.alive || Boolean(telemetry.crying);

    if (prevAlive && !player.alive && player.finishedAt === null) {
      player.finishedAt = now;
    }

    let statusChanged = prevAlive !== player.alive || prevScore !== player.score;
    if (room.players.every((p) => !p.alive)) {
      room.status = 'finished';
      statusChanged = true;
    }

    return { room, statusChanged };
  }

  returnToLobby(playerId: string): { room?: MultiplayerRoomState; error?: string } {
    const room = this.getPlayerRoom(playerId);
    if (!room) return { error: 'Not in a room.' };
    const player = room.players.find((p) => p.id === playerId);
    if (!player?.isHost) return { error: 'Only the Host can return the team to Lobby.' };

    room.status = 'lobby';
    room.countdownEndsAt = null;
    for (const p of room.players) {
      p.alive = true;
      p.crying = false;
      p.score = 0;
      p.level = 1;
      p.finishedAt = null;
    }
    return { room };
  }

  areInSameRoom(playerA: string, playerB: string): boolean {
    const roomA = this.playerRoomMap.get(playerA);
    return Boolean(roomA && roomA === this.playerRoomMap.get(playerB));
  }
}

interface SocketIdentityRecord {
  socketId: string;
  accountId: string;
  friendCode: string;
  name: string;
  baseActivity: 'online' | 'playing_solo';
}

interface WatcherSubscription {
  accountIds: Set<string>;
  friendCodes: Set<string>;
}

function normalizeCodeKey(code: string | undefined): string {
  return typeof code === 'string' ? code.trim().toUpperCase().slice(0, 10) : '';
}

export class PresenceRegistry {
  private readonly socketRecords = new Map<string, SocketIdentityRecord>();
  private readonly watchers = new Map<string, WatcherSubscription>();

  identify(
    socketId: string,
    payload: { accountId: string; friendCode: string; name: string }
  ): SocketIdentityRecord | null {
    const accountId = typeof payload.accountId === 'string' ? payload.accountId.trim().slice(0, 128) : '';
    const friendCode = normalizeCodeKey(payload.friendCode);
    if (!accountId && !friendCode) return null;

    const existing = this.socketRecords.get(socketId);
    const record: SocketIdentityRecord = {
      socketId,
      accountId: accountId || friendCode,
      friendCode,
      name: sanitizeName(payload.name),
      baseActivity: existing?.baseActivity ?? 'online',
    };
    this.socketRecords.set(socketId, record);
    return record;
  }

  getIdentity(socketId: string): SocketIdentityRecord | null {
    return this.socketRecords.get(socketId) ?? null;
  }

  setBaseActivity(socketId: string, activity: 'online' | 'playing_solo'): SocketIdentityRecord | null {
    const record = this.socketRecords.get(socketId);
    if (!record) return null;
    record.baseActivity = activity === 'playing_solo' ? 'playing_solo' : 'online';
    return record;
  }

  setWatchList(
    watcherSocketId: string,
    accountIds: readonly string[],
    friendCodes: readonly string[]
  ): void {
    const acctSet = new Set<string>();
    const codeSet = new Set<string>();
    for (const id of accountIds.slice(0, 80)) {
      if (typeof id === 'string' && id.trim()) acctSet.add(id.trim());
    }
    for (const code of friendCodes.slice(0, 80)) {
      const normalized = normalizeCodeKey(code);
      if (normalized) codeSet.add(normalized);
    }
    this.watchers.set(watcherSocketId, { accountIds: acctSet, friendCodes: codeSet });
  }

  removeSocket(socketId: string): SocketIdentityRecord | null {
    this.watchers.delete(socketId);
    const existing = this.socketRecords.get(socketId) ?? null;
    this.socketRecords.delete(socketId);
    return existing;
  }

  computePresence(
    target: { accountId?: string; friendCode?: string },
    roomManager: MultiplayerRoomManager,
    now: number = Date.now()
  ): FriendPresenceInfo {
    const acctKey = target.accountId?.trim() ?? '';
    const codeKey = normalizeCodeKey(target.friendCode);

    const matching: SocketIdentityRecord[] = [];
    for (const rec of this.socketRecords.values()) {
      if ((acctKey && rec.accountId === acctKey) || (codeKey && rec.friendCode === codeKey)) {
        matching.push(rec);
      }
    }

    if (matching.length === 0) {
      return {
        accountId: acctKey,
        friendCode: codeKey,
        activity: 'offline',
        teamCode: null,
        teamPlayerCount: 0,
        teamMaxPlayers: MAX_ROOM_PLAYERS,
        updatedAt: now,
      };
    }

    // Prioritize highest-signal active state across open tabs: in_match > in_team > playing_solo > online
    let best: FriendPresenceInfo | null = null;
    const priority: Record<FriendPresenceInfo['activity'], number> = {
      offline: 0,
      online: 1,
      playing_solo: 2,
      in_team: 3,
      in_match: 4,
    };

    for (const rec of matching) {
      const room = roomManager.getPlayerRoom(rec.socketId);
      let candidate: FriendPresenceInfo;
      if (room) {
        const isMatch = room.status === 'playing' || room.status === 'countdown';
        candidate = {
          accountId: rec.accountId,
          friendCode: rec.friendCode || codeKey,
          activity: isMatch ? 'in_match' : 'in_team',
          teamCode: room.code,
          teamPlayerCount: room.players.length,
          teamMaxPlayers: MAX_ROOM_PLAYERS,
          updatedAt: now,
        };
      } else {
        candidate = {
          accountId: rec.accountId,
          friendCode: rec.friendCode || codeKey,
          activity: rec.baseActivity,
          teamCode: null,
          teamPlayerCount: 0,
          teamMaxPlayers: MAX_ROOM_PLAYERS,
          updatedAt: now,
        };
      }
      if (!best || priority[candidate.activity] > priority[best.activity]) {
        best = candidate;
      }
    }

    return best!;
  }

  getSnapshotForWatcher(
    watcherSocketId: string,
    roomManager: MultiplayerRoomManager,
    now: number = Date.now()
  ): FriendPresenceInfo[] {
    const sub = this.watchers.get(watcherSocketId);
    if (!sub) return [];

    const results: FriendPresenceInfo[] = [];
    const seenKeys = new Set<string>();

    for (const accountId of sub.accountIds) {
      const p = this.computePresence({ accountId }, roomManager, now);
      const dedup = `${p.accountId}|${p.friendCode}`;
      if (!seenKeys.has(dedup)) {
        seenKeys.add(dedup);
        results.push(p);
      }
    }
    for (const friendCode of sub.friendCodes) {
      const p = this.computePresence({ friendCode }, roomManager, now);
      const dedup = `${p.accountId}|${p.friendCode}`;
      if (!seenKeys.has(dedup)) {
        seenKeys.add(dedup);
        results.push(p);
      }
    }
    return results;
  }

  getWatcherSocketIdsFor(presence: { accountId?: string; friendCode?: string }): string[] {
    const acctKey = presence.accountId?.trim() ?? '';
    const codeKey = normalizeCodeKey(presence.friendCode);
    const targets: string[] = [];

    for (const [watcherSocketId, sub] of this.watchers.entries()) {
      if ((acctKey && sub.accountIds.has(acctKey)) || (codeKey && sub.friendCodes.has(codeKey))) {
        targets.push(watcherSocketId);
      }
    }
    return targets;
  }

  getTargetSocketIds(target: { accountId?: string; friendCode?: string }): string[] {
    const acctKey = target.accountId?.trim() ?? '';
    const codeKey = normalizeCodeKey(target.friendCode);
    const ids: string[] = [];
    for (const rec of this.socketRecords.values()) {
      if ((acctKey && rec.accountId === acctKey) || (codeKey && rec.friendCode === codeKey)) {
        ids.push(rec.socketId);
      }
    }
    return ids;
  }
}
