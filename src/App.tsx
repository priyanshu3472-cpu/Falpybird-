import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { GameOverModal } from './components/GameOverModal';
import { HudOverlay } from './components/HudOverlay';
import { LobbyOverlay } from './components/LobbyOverlay';
import { MultiplayerResultsModal } from './components/MultiplayerResultsModal';
import { PauseModal } from './components/PauseModal';
import { TeamInviteToast } from './components/TeamInviteToast';

const LeaderboardModal = lazy(() =>
  import('./components/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal }))
);
const MultiplayerModal = lazy(() =>
  import('./components/MultiplayerModal').then((m) => ({ default: m.MultiplayerModal }))
);
const SkinsModal = lazy(() =>
  import('./components/SkinsModal').then((m) => ({ default: m.SkinsModal }))
);
import { dragonAudio } from './game/audio';
import { auth, signInWithGoogle, signOutUser } from './game/firebase';
import { getGameOverCaption, getLevelUpBanner } from './game/hinglish';
import { multiplayerClient } from './game/multiplayerClient';
import type { MultiplayerClientState } from './game/multiplayerClient';
import { normalizeTeamCode } from './game/multiplayerProtocol';
import type {
  IncomingTeamInvite,
  PlayerTelemetryUpdate,
  RoomStatus,
} from './game/multiplayerProtocol';
import {
  acceptFriendRequest,
  cancelFriendRequest,
  declineFriendRequest,
  ensureCloudUserProfile,
  removePermanentFriend,
  sendFriendRequestByCode,
  sendPersonalDm,
  subscribeDmThreads,
  subscribeIncomingFriendRequests,
  subscribeOutgoingFriendRequests,
  subscribePermanentFriends,
  syncCloudProfileDetails,
} from './game/socialService';
import type {
  CloudFriendRequest,
  CloudUserProfile,
  DmThreadSummary,
  PermanentFriend,
} from './game/socialService';
import { ParticlePool } from './game/particles';
import { getRealmForLevel, interpolateRealmTheme, REALMS } from './game/realms';
import {
  createWorldVisualState,
  renderDragonWorld,
  stepWorldVisuals,
} from './game/renderer';
import type { RemotePlayerRenderItem } from './game/renderer';
import {
  applyFlap,
  checkGroundCollision,
  checkPipeScored,
  checkPlayerPipeCollision,
  createInitialPlayer,
  createPipeObstacle,
  createSeededRng,
  getDifficultyForLevel,
  getLevelFromScore,
  getLevelProgress,
  PLAYABLE_HEIGHT,
  stepPlayerPhysics,
  updatePipePosition,
  WORLD_HEIGHT,
} from './game/rules';
import { getSkinById, MEME_SKINS } from './game/skins';
import {
  equipSkin,
  loadProgress,
  recordRunResult,
  saveProgress,
  setCharacter,
  unlockDragonSkinsForLevel,
  unlockFreeSkin,
  updatePlayerDisplayName,
} from './game/storage';
import { ASSETS } from './game/types';
import type {
  CharacterId,
  GameState,
  HudSnapshot,
  PersistedProgress,
  PipeObstacle,
  PlayPhase,
  RealmTheme,
  RunSnapshot,
} from './game/types';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

function getInitialRoomCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return normalizeTeamCode(params.get('room') ?? '');
}

interface SmoothRemotePlayer {
  id: string;
  y: number;
  targetY: number;
  rotation: number;
  targetRotation: number;
  score: number;
  alive: boolean;
  crying: boolean;
}

export default function App() {
  const initialProgress = useRef<PersistedProgress>(loadProgress());
  const initialRoomCode = useRef<string>(getInitialRoomCodeFromUrl());

  const [progress, setProgress] = useState<PersistedProgress>(initialProgress.current);
  const [gameState, setGameState] = useState<GameState>(() =>
    shouldAutostart() ? 'playing' : 'title'
  );
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [skinsOpen, setSkinsOpen] = useState(false);
  const [multiplayerOpen, setMultiplayerOpen] = useState<boolean>(
    () => initialRoomCode.current.length >= 4
  );
  const [previewSkinId, setPreviewSkinId] = useState<string | null>(null);
  const [runSnapshot, setRunSnapshot] = useState<RunSnapshot | null>(null);
  const [levelUpBanner, setLevelUpBanner] = useState<{ id: number; text: string } | null>(null);
  const [mpState, setMpState] = useState<MultiplayerClientState>(() =>
    multiplayerClient.getState()
  );
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [isSpectating, setIsSpectating] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    level: 1,
    realmId: 'day',
    realmName: REALMS.day.name,
    playPhase: 'ready',
    levelProgress: 0,
  });

  // Firebase Auth & Permanent Cloud Social State
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudProfile, setCloudProfile] = useState<CloudUserProfile | null>(null);
  const [permanentFriends, setPermanentFriends] = useState<PermanentFriend[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<CloudFriendRequest[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<CloudFriendRequest[]>([]);
  const [dmThreads, setDmThreads] = useState<Record<string, DmThreadSummary>>({});
  const [lastReadDmAt, setLastReadDmAt] = useState<Record<string, number>>(() => {
    try {
      const raw = window.localStorage.getItem('dragon_flap_dm_read_v1');
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const activeSkin = getSkinById(progress.equippedSkinId);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef<PersistedProgress>(progress);
  const gameStateRef = useRef<GameState>(gameState);
  const leaderboardOpenRef = useRef<boolean>(leaderboardOpen);
  const skinsOpenRef = useRef<boolean>(skinsOpen);
  const multiplayerOpenRef = useRef<boolean>(multiplayerOpen);
  const activeSkinRef = useRef(activeSkin);
  const mpStateRef = useRef<MultiplayerClientState>(mpState);
  const prevRoomStatusRef = useRef<RoomStatus | null>(null);

  progressRef.current = progress;
  gameStateRef.current = gameState;
  leaderboardOpenRef.current = leaderboardOpen;
  skinsOpenRef.current = skinsOpen;
  multiplayerOpenRef.current = multiplayerOpen;
  activeSkinRef.current = activeSkin;
  mpStateRef.current = mpState;

  // Mutable 60fps simulation engine state (completely decoupled from React renders)
  const simRef = useRef({
    worldWidth: 1280,
    viewportWidth: 1280,
    viewportHeight: 720,
    playPhase: 'ready' as PlayPhase,
    score: 0,
    level: 1,
    pipes: [] as PipeObstacle[],
    nextPipeId: 1,
    pipeRng: Math.random as () => number,
    isMultiplayerMatch: false,
    lastTelemetrySentAt: 0,
    remotePlayers: new Map<string, SmoothRemotePlayer>(),
    player: createInitialPlayer(1280),
    particles: new ParticlePool(),
    visuals: createWorldVisualState(1280),
    // Smooth realm transition state
    fromTheme: REALMS.day as RealmTheme,
    toTheme: REALMS.day as RealmTheme,
    themeBlend: 1,
    // Juice timers
    hitstopTimer: 0,
    trauma: 0,
    dyingTimer: 0,
    cryTearAccum: 0,
    gameOverOpenedAt: 0,
    ambientEmberAccum: 0,
    // Caption/banner rotation counters
    bannerRotation: 0,
    captionRotation: 0,
    // Loaded Girl, Boy & Meme Skin sticker images
    flyImg: null as HTMLImageElement | null,
    cryImg: null as HTMLImageElement | null,
    boyFlyImg: null as HTMLImageElement | null,
    boyCryImg: null as HTMLImageElement | null,
    memeImgs: {} as Record<string, HTMLImageElement>,
    memeCryImgs: {} as Record<string, HTMLImageElement>,
    // Pending gameover snapshot during brief crash beat
    pendingSnapshot: null as RunSnapshot | null,
  });

  const bannerTimeoutRef = useRef<number | null>(null);
  const pendingTeamInviteRef = useRef<{
    accountId?: string;
    friendCode?: string;
    friendUid?: string;
    friendName: string;
  } | null>(null);

  // Sync audio mute and prefetch crying cat meme clip on initial mount
  useEffect(() => {
    dragonAudio.setMuted(initialProgress.current.soundMuted);
    dragonAudio.preload();
  }, []);

  // Subscribe to real-time WebSocket multiplayer client
  useEffect(() => {
    const unsubState = multiplayerClient.subscribe((next) => {
      setMpState(next);
    });
    const unsubTelemetry = multiplayerClient.onTelemetry(
      (peerId: string, telemetry: PlayerTelemetryUpdate) => {
        const map = simRef.current.remotePlayers;
        const existing = map.get(peerId);
        if (existing) {
          existing.targetY = telemetry.y;
          existing.targetRotation = telemetry.rotation;
          existing.score = telemetry.score;
          existing.alive = telemetry.alive;
          existing.crying = telemetry.crying;
        } else {
          map.set(peerId, {
            id: peerId,
            y: telemetry.y,
            targetY: telemetry.y,
            rotation: telemetry.rotation,
            targetRotation: telemetry.rotation,
            score: telemetry.score,
            alive: telemetry.alive,
            crying: telemetry.crying,
          });
        }
      }
    );

    // Connect live WebSocket immediately so friends see real-time Online / Playing / In Team presence
    multiplayerClient.connect();

    return () => {
      unsubState();
      unsubTelemetry();
    };
  }, []);

  // Subscribe to Firebase Auth state (Auth Readiness Gate)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setCloudProfile(null);
        setPermanentFriends([]);
        setIncomingRequests([]);
        setOutgoingRequests([]);
        setDmThreads({});
      }
    });
    return unsub;
  }, []);

  // Ensure Cloud User Profile on sign-in
  useEffect(() => {
    if (!authReady || !authUser) return;
    let cancelled = false;
    const p = progressRef.current;
    void ensureCloudUserProfile(authUser, {
      displayName: p.playerName,
      friendCode: p.friendCode,
      characterId: p.characterId,
      equippedSkinId: p.equippedSkinId,
      bestScore: p.bestScore,
      highestLevel: p.highestLevel,
    })
      .then((profile) => {
        if (cancelled) return;
        setCloudProfile(profile);
        setAuthError(null);
        // Mirror permanent cloud Friend Code & displayName to local progress smoothly
        setProgress((prev) => {
          const updated = {
            ...prev,
            playerName: profile.displayName,
            friendCode: profile.friendCode,
          };
          saveProgress(updated);
          return updated;
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Could not sync your cloud account.';
        setAuthError(msg.includes('Quota') ? 'Cloud free quota exceeded for today.' : 'Could not sync cloud profile.');
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, authUser]);

  // Attach Firestore real-time social listeners ONLY when authReady && cloudProfile exist
  const cloudUid = cloudProfile?.uid ?? null;
  useEffect(() => {
    if (!authReady || !cloudUid) return;
    const unsubFriends = subscribePermanentFriends(cloudUid, setPermanentFriends);
    const unsubIncoming = subscribeIncomingFriendRequests(cloudUid, setIncomingRequests);
    const unsubOutgoing = subscribeOutgoingFriendRequests(cloudUid, setOutgoingRequests);
    const unsubDms = subscribeDmThreads(cloudUid, setDmThreads);
    return () => {
      unsubFriends();
      unsubIncoming();
      unsubOutgoing();
      unsubDms();
    };
  }, [authReady, cloudUid]);

  // Keep WebSocket live presence identity synced (supports both signed-in cloud accounts & guest codes)
  const effectiveAccountId = cloudProfile?.uid ?? `guest_${progress.friendCode}`;
  const effectiveFriendCode = cloudProfile?.friendCode ?? progress.friendCode;
  const effectiveDisplayName = cloudProfile?.displayName ?? progress.playerName;

  useEffect(() => {
    multiplayerClient.identifyPresence(
      effectiveAccountId,
      effectiveFriendCode,
      effectiveDisplayName
    );
  }, [effectiveAccountId, effectiveFriendCode, effectiveDisplayName]);

  // Keep WebSocket live friend watchlist synced for real-time Online / Playing / In Team (X/4) updates
  const watchedIdsKey = useMemo(() => {
    const acctIds = permanentFriends.map((f) => f.friendUid).sort().join(',');
    const codes = [
      ...permanentFriends.map((f) => f.friendCode),
      ...progress.friends.map((f) => f.friendCode),
    ]
      .sort()
      .join(',');
    return `${acctIds}|${codes}`;
  }, [permanentFriends, progress.friends]);

  useEffect(() => {
    const accountIds = permanentFriends.map((f) => f.friendUid);
    const friendCodes = [
      ...permanentFriends.map((f) => f.friendCode),
      ...progress.friends.map((f) => f.friendCode),
    ];
    multiplayerClient.watchFriends(accountIds, friendCodes);
  }, [watchedIdsKey]);

  // Report live Solo Playing vs Lobby Online status to friends
  useEffect(() => {
    const isInMpRoom = Boolean(mpState.room);
    multiplayerClient.setSoloActivity(gameState === 'playing' && !isInMpRoom);
  }, [gameState, mpState.room]);

  // Mirror state to document.body.dataset for testability & accessibility clarity
  useEffect(() => {
    document.body.dataset.state = gameState;
    document.body.dataset.score = String(hud.score);
    document.body.dataset.level = String(hud.level);
    document.body.dataset.realm = hud.realmId;
    document.body.dataset.phase = hud.playPhase;
    document.body.dataset.mpStatus = mpState.room?.status ?? 'none';
  }, [gameState, hud, mpState.room?.status]);

  const showLevelBanner = useCallback((level: number, unlockedSkinNames: string[] = []) => {
    const sim = simRef.current;
    const baseText = getLevelUpBanner(level, sim.bannerRotation++);
    const text =
      unlockedSkinNames.length > 0
        ? `${baseText} · Unlocked ${unlockedSkinNames[0]}!`
        : baseText;
    setLevelUpBanner({ id: Date.now() + level, text });
    if (bannerTimeoutRef.current !== null) {
      window.clearTimeout(bannerTimeoutRef.current);
    }
    bannerTimeoutRef.current = window.setTimeout(() => {
      setLevelUpBanner(null);
      bannerTimeoutRef.current = null;
    }, 2600);
  }, []);

  const syncHudFromSim = useCallback(() => {
    const sim = simRef.current;
    const realm = getRealmForLevel(sim.level);
    setHud({
      score: sim.score,
      level: sim.level,
      realmId: realm.id,
      realmName: realm.name,
      playPhase: sim.playPhase,
      levelProgress: getLevelProgress(sim.score),
    });
  }, []);

  const resetRunToReady = useCallback(
    (options?: { multiplayer?: boolean; seed?: number }) => {
      const sim = simRef.current;
      const isMp = Boolean(options?.multiplayer);
      sim.isMultiplayerMatch = isMp;
      sim.pipeRng = isMp && options?.seed ? createSeededRng(options.seed) : Math.random;
      sim.score = 0;
      sim.level = 1;
      sim.playPhase = 'ready';
      sim.pipes = [];
      sim.nextPipeId = 1;
      sim.lastTelemetrySentAt = 0;
      sim.remotePlayers.clear();
      sim.player = createInitialPlayer(sim.worldWidth);
      sim.particles.clear();
      sim.fromTheme = REALMS.day;
      sim.toTheme = REALMS.day;
      sim.themeBlend = 1;
      sim.hitstopTimer = 0;
      sim.trauma = 0;
      sim.dyingTimer = 0;
      sim.pendingSnapshot = null;
      sim.visuals.shakeOffsetX = 0;
      sim.visuals.shakeOffsetY = 0;
      sim.visuals.screenFlashAlpha = 0;
      setRunSnapshot(null);
      setLevelUpBanner(null);
      setIsSpectating(false);
      syncHudFromSim();
    },
    [syncHudFromSim]
  );

  // React to server-authoritative Multiplayer Room status transitions!
  useEffect(() => {
    const room = mpState.room;
    const nextStatus: RoomStatus | null = room?.status ?? null;
    const prevStatus = prevRoomStatusRef.current;
    prevRoomStatusRef.current = nextStatus;

    // Seed remote player visual interpolation records from room snapshot
    if (room) {
      const myId = mpState.playerId;
      const activeIds = new Set<string>();
      for (const p of room.players) {
        if (p.id === myId) continue;
        activeIds.add(p.id);
        const existing = simRef.current.remotePlayers.get(p.id);
        if (!existing) {
          simRef.current.remotePlayers.set(p.id, {
            id: p.id,
            y: p.y,
            targetY: p.y,
            rotation: p.rotation,
            targetRotation: p.rotation,
            score: p.score,
            alive: p.alive,
            crying: p.crying,
          });
        } else {
          existing.score = p.score;
          existing.alive = p.alive;
          existing.crying = p.crying;
        }
      }
      for (const id of Array.from(simRef.current.remotePlayers.keys())) {
        if (!activeIds.has(id)) {
          simRef.current.remotePlayers.delete(id);
        }
      }
    }

    if (nextStatus === 'countdown' && prevStatus !== 'countdown' && room) {
      dragonAudio.unlock();
      dragonAudio.stopMusic();
      dragonAudio.stopCrashCry();
      setLeaderboardOpen(false);
      setSkinsOpen(false);
      setMultiplayerOpen(false);
      resetRunToReady({ multiplayer: true, seed: room.matchSeed });
      gameStateRef.current = 'playing';
      document.body.dataset.state = 'playing';
      setGameState('playing');
      canvasRef.current?.focus();
    } else if (nextStatus === 'playing' && prevStatus !== 'playing' && room) {
      const sim = simRef.current;
      if (!sim.isMultiplayerMatch) {
        resetRunToReady({ multiplayer: true, seed: room.matchSeed });
        gameStateRef.current = 'playing';
        document.body.dataset.state = 'playing';
        setGameState('playing');
      }
      setCountdownSeconds(null);
      sim.visuals.time = 0; // Sync bobbing pipe sine phase across all players
      sim.playPhase = 'flying';
      const diff = getDifficultyForLevel(1);
      const firstX = sim.player.x + 420;
      sim.pipes = [createPipeObstacle(sim.nextPipeId++, firstX, diff, sim.pipeRng)];
      applyFlap(sim.player); // Launch gently upward at GO!
      if (!progressRef.current.soundMuted) {
        dragonAudio.startMusic();
      }
      syncHudFromSim();
      canvasRef.current?.focus();
    } else if (nextStatus === 'finished' && prevStatus !== 'finished' && room) {
      dragonAudio.stopMusic();
      setCountdownSeconds(null);
      setIsSpectating(false);
      if (gameStateRef.current === 'playing') {
        gameStateRef.current = 'gameover';
        document.body.dataset.state = 'gameover';
        setGameState('gameover');
      }
    } else if (nextStatus === 'lobby' && (prevStatus === 'finished' || prevStatus === 'playing')) {
      dragonAudio.stopMusic();
      dragonAudio.stopCrashCry();
      setCountdownSeconds(null);
      setIsSpectating(false);
      resetRunToReady({ multiplayer: false });
      gameStateRef.current = 'title';
      document.body.dataset.state = 'title';
      setGameState('title');
      setMultiplayerOpen(true);
    }
  }, [mpState.room, mpState.playerId, resetRunToReady, syncHudFromSim]);

  // Countdown tick timer during multiplayer 3-2-1 start
  useEffect(() => {
    const endsAt = mpState.room?.status === 'countdown' ? mpState.room.countdownEndsAt : null;
    if (!endsAt) {
      setCountdownSeconds(null);
      return;
    }

    const update = () => {
      const remainingMs = endsAt - Date.now();
      setCountdownSeconds(Math.max(0, Math.ceil(remainingMs / 1000)));
    };
    update();
    const id = window.setInterval(update, 120);
    return () => window.clearInterval(id);
  }, [mpState.room?.status, mpState.room?.countdownEndsAt]);

  const startNewRun = useCallback(() => {
    dragonAudio.unlock();
    dragonAudio.stopMusic();
    dragonAudio.stopCrashCry();
    setLeaderboardOpen(false);
    setSkinsOpen(false);
    setMultiplayerOpen(false);
    resetRunToReady({ multiplayer: false });
    gameStateRef.current = 'playing';
    document.body.dataset.state = 'playing';
    setGameState('playing');
    canvasRef.current?.focus();
  }, [resetRunToReady]);

  const returnToLobby = useCallback(() => {
    dragonAudio.stopMusic();
    dragonAudio.stopCrashCry();
    resetRunToReady({ multiplayer: false });
    gameStateRef.current = 'title';
    document.body.dataset.state = 'title';
    setGameState('title');
  }, [resetRunToReady]);

  const pauseGame = useCallback(() => {
    if (gameStateRef.current !== 'playing') return;
    if (simRef.current.isMultiplayerMatch) return; // Cannot pause live multiplayer race
    if (simRef.current.playPhase === 'dying') return;
    dragonAudio.stopMusic();
    gameStateRef.current = 'paused';
    document.body.dataset.state = 'paused';
    setGameState('paused');
  }, []);

  const resumeGame = useCallback(() => {
    if (gameStateRef.current !== 'paused') return;
    dragonAudio.unlock();
    if (simRef.current.playPhase === 'flying' && !progressRef.current.soundMuted) {
      dragonAudio.startMusic();
    }
    gameStateRef.current = 'playing';
    document.body.dataset.state = 'playing';
    setGameState('playing');
    canvasRef.current?.focus();
  }, []);

  const toggleSound = useCallback(() => {
    dragonAudio.unlock();
    setProgress((prev) => {
      const nextMuted = !prev.soundMuted;
      dragonAudio.setMuted(nextMuted);
      if (!nextMuted && gameStateRef.current === 'playing' && simRef.current.playPhase === 'flying') {
        dragonAudio.startMusic();
      }
      const next = { ...prev, soundMuted: nextMuted };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleUpdatePlayerName = useCallback(
    (name: string) => {
      setProgress((prev) => {
        const next = updatePlayerDisplayName(prev, name);
        saveProgress(next);
        multiplayerClient.updateProfile({ name: next.playerName });
        if (cloudProfile) {
          setCloudProfile((cp) => (cp ? { ...cp, displayName: next.playerName } : cp));
          void syncCloudProfileDetails(cloudProfile, { displayName: next.playerName }).catch(
            () => {}
          );
        }
        return next;
      });
    },
    [cloudProfile]
  );

  const handleSignInGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Google sign-in could not complete. Please allow popups and try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOutGoogle = useCallback(async () => {
    try {
      await signOutUser();
    } catch {
      // Ignore sign-out errors
    }
  }, []);

  const handleMarkDmRead = useCallback((pairId: string) => {
    const now = Date.now();
    setLastReadDmAt((prev) => {
      const next = { ...prev, [pairId]: now };
      try {
        window.localStorage.setItem('dragon_flap_dm_read_v1', JSON.stringify(next));
      } catch {
        // Ignore storage quota
      }
      return next;
    });
  }, []);

  const handleSendFriendRequest = useCallback(
    async (targetCode: string) => {
      if (!cloudProfile) return { error: 'Please sign in with Google first.' };
      return sendFriendRequestByCode(cloudProfile, targetCode);
    },
    [cloudProfile]
  );

  const handleAcceptFriendRequest = useCallback(
    async (req: CloudFriendRequest) => {
      if (!cloudProfile) return;
      await acceptFriendRequest(cloudProfile, req);
    },
    [cloudProfile]
  );

  const handleSendLiveInviteToFriend = useCallback(
    (target: {
      accountId?: string;
      friendCode?: string;
      friendUid?: string;
      friendName: string;
    }) => {
      const currentRoom = mpStateRef.current.room;
      if (!currentRoom) return;
      multiplayerClient.sendTeamInvite({
        targetAccountId: target.accountId,
        targetFriendCode: target.friendCode,
      });
      // Also persist invite card in Personal DM if signed in and permanent friend
      if (cloudProfile && target.friendUid) {
        void sendPersonalDm(
          cloudProfile,
          target.friendUid,
          `Join my Dragon Flap team! Code: ${currentRoom.code} (${currentRoom.players.length}/4 players)`,
          { kind: 'team_invite', teamCode: currentRoom.code }
        ).catch(() => {});
      }
    },
    [cloudProfile]
  );

  const handleAcceptIncomingInvite = useCallback((invite: IncomingTeamInvite) => {
    multiplayerClient.dismissInvite(invite.id);
    dragonAudio.unlock();
    const p = progressRef.current;
    multiplayerClient.joinRoom(invite.teamCode, {
      name: cloudProfile?.displayName ?? p.playerName,
      friendCode: cloudProfile?.friendCode ?? p.friendCode,
      characterId: p.characterId,
      skinId: p.equippedSkinId,
    });
    setLeaderboardOpen(false);
    setSkinsOpen(false);
    setMultiplayerOpen(true);
  }, [cloudProfile]);

  const handleInviteFriendToTeam = useCallback(
    (target: {
      accountId?: string;
      friendCode?: string;
      friendUid?: string;
      friendName: string;
    }) => {
      if (mpStateRef.current.room) {
        handleSendLiveInviteToFriend(target);
        return;
      }
      pendingTeamInviteRef.current = target;
      dragonAudio.unlock();
      const p = progressRef.current;
      multiplayerClient.createRoom({
        name: cloudProfile?.displayName ?? p.playerName,
        friendCode: cloudProfile?.friendCode ?? p.friendCode,
        characterId: p.characterId,
        skinId: p.equippedSkinId,
      });
    },
    [cloudProfile, handleSendLiveInviteToFriend]
  );

  // Dispatch queued friend invite the instant our newly created Team Room is live
  useEffect(() => {
    if (!mpState.room || !pendingTeamInviteRef.current) return;
    const target = pendingTeamInviteRef.current;
    pendingTeamInviteRef.current = null;
    handleSendLiveInviteToFriend(target);
  }, [mpState.room?.code, handleSendLiveInviteToFriend]);

  const handleChangeCharacter = useCallback((characterId: CharacterId) => {
    dragonAudio.unlock();
    dragonAudio.playScore();
    setProgress((prev) => {
      const next = setCharacter(prev, characterId);
      saveProgress(next);
      multiplayerClient.updateProfile({
        characterId: next.characterId,
        skinId: next.equippedSkinId,
      });
      return next;
    });
  }, []);

  const handleEquipSkin = useCallback((skinId: string) => {
    dragonAudio.unlock();
    dragonAudio.playScore();
    setProgress((prev) => {
      const next = equipSkin(prev, skinId);
      saveProgress(next);
      multiplayerClient.updateProfile({
        characterId: next.characterId,
        skinId: next.equippedSkinId,
      });
      return next;
    });
  }, []);

  const handleUnlockFreeSkin = useCallback((skinId: string) => {
    dragonAudio.unlock();
    dragonAudio.playNewBest();
    setProgress((prev) => {
      const next = unlockFreeSkin(prev, skinId);
      saveProgress(next);
      multiplayerClient.updateProfile({
        characterId: next.characterId,
        skinId: next.equippedSkinId,
      });
      return next;
    });
  }, []);

  const buildCurrentProfile = useCallback((displayNameOverride?: string) => {
    const p = progressRef.current;
    const cleanedOverride =
      typeof displayNameOverride === 'string' && displayNameOverride.trim().length > 0
        ? displayNameOverride.trim().slice(0, 18)
        : null;
    const resolvedName = cleanedOverride ?? p.playerName;
    if (cleanedOverride && cleanedOverride !== p.playerName) {
      const updated = updatePlayerDisplayName(p, cleanedOverride);
      progressRef.current = updated;
      saveProgress(updated);
      setProgress(updated);
    }
    return {
      name: resolvedName,
      friendCode: p.friendCode,
      characterId: p.characterId,
      skinId: p.equippedSkinId,
    };
  }, []);

  const handleCreateRoom = useCallback(
    (displayName?: string) => {
      dragonAudio.unlock();
      multiplayerClient.createRoom(buildCurrentProfile(displayName));
    },
    [buildCurrentProfile]
  );

  const handleJoinRoom = useCallback(
    (code: string, displayName?: string) => {
      dragonAudio.unlock();
      multiplayerClient.joinRoom(code, buildCurrentProfile(displayName));
    },
    [buildCurrentProfile]
  );

  const handleLeaveMultiplayer = useCallback(() => {
    multiplayerClient.leaveRoom();
    setCountdownSeconds(null);
    setIsSpectating(false);
    if (gameStateRef.current !== 'title') {
      returnToLobby();
    }
  }, [returnToLobby]);

  const handleToggleMic = useCallback(() => {
    void multiplayerClient.toggleMic();
  }, []);

  const triggerFlap = useCallback(() => {
    if (gameStateRef.current !== 'playing') return;
    const sim = simRef.current;
    if (sim.playPhase === 'dying') return;

    // During multiplayer countdown, wait for server GO!
    if (sim.isMultiplayerMatch && sim.playPhase === 'ready') return;

    dragonAudio.unlock();

    if (sim.playPhase === 'ready') {
      sim.playPhase = 'flying';
      // Spawn initial friendly pipe comfortably ahead so opening flight feels fair
      const diff = getDifficultyForLevel(1);
      const firstX = Math.max(sim.player.x + 360, sim.worldWidth * 0.72);
      sim.pipes = [createPipeObstacle(sim.nextPipeId++, firstX, diff, sim.pipeRng)];
      if (!progressRef.current.soundMuted) {
        dragonAudio.startMusic();
      }
      syncHudFromSim();
    }

    applyFlap(sim.player);
    sim.particles.spawnFlapEmbers(
      sim.player.x,
      sim.player.y,
      activeSkinRef.current.trailColors
    );
    dragonAudio.playFlap();
  }, [syncHudFromSim]);

  // Ref callbacks for the isolated RAF simulation loop
  const callbacksRef = useRef({
    syncHudFromSim,
    showLevelBanner,
    onUnlockLevelSkins: (newLevel: number): string[] => {
      const { next, newlyUnlockedNames } = unlockDragonSkinsForLevel(progressRef.current, newLevel);
      if (next !== progressRef.current) {
        progressRef.current = next;
        saveProgress(next);
        setProgress(next);
      }
      return newlyUnlockedNames;
    },
    onCrashFinished: (snapshot: RunSnapshot) => {
      simRef.current.gameOverOpenedAt = performance.now();
      setRunSnapshot(snapshot);
      gameStateRef.current = 'gameover';
      document.body.dataset.state = 'gameover';
      setGameState('gameover');
      if (snapshot.isNewBest) {
        dragonAudio.playNewBest();
      }
    },
    onMultiplayerLocalCrashed: () => {
      setIsSpectating(true);
    },
    onRecordRun: (
      score: number,
      level: number
    ): {
      bestScore: number;
      highestLevel: number;
      isNewBest: boolean;
      newlyUnlockedNames: string[];
    } => {
      const { next, isNewBest, newlyUnlockedNames } = recordRunResult(
        progressRef.current,
        score,
        level
      );
      progressRef.current = next;
      saveProgress(next);
      setProgress(next);
      return {
        bestScore: next.bestScore,
        highestLevel: next.highestLevel,
        isNewBest,
        newlyUnlockedNames,
      };
    },
  });

  callbacksRef.current.syncHudFromSim = syncHudFromSim;
  callbacksRef.current.showLevelBanner = showLevelBanner;

  // Mount Canvas, load die-cut chibi stickers, ResizeObserver, and single 60fps loop once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sim = simRef.current;

    // Preload Girl & Boy die-cut chibi stickers
    const flyImg = new Image();
    flyImg.src = ASSETS.flySticker;
    sim.flyImg = flyImg;

    const cryImg = new Image();
    cryImg.src = ASSETS.crySticker;
    sim.cryImg = cryImg;

    const boyFlyImg = new Image();
    boyFlyImg.src = ASSETS.boyFlySticker;
    sim.boyFlyImg = boyFlyImg;

    const boyCryImg = new Image();
    boyCryImg.src = ASSETS.boyCrySticker;
    sim.boyCryImg = boyCryImg;

    // Preload separate Meme Skins artwork & dedicated crying stickers
    const memeImgs: Record<string, HTMLImageElement> = {};
    const memeCryImgs: Record<string, HTMLImageElement> = {};
    for (const skin of MEME_SKINS) {
      if (skin.artworkSrc) {
        const img = new Image();
        img.src = skin.artworkSrc;
        memeImgs[skin.id] = img;
      }
      if (skin.cryArtworkSrc) {
        const cryMeme = new Image();
        cryMeme.src = skin.cryArtworkSrc;
        memeCryImgs[skin.id] = cryMeme;
      }
    }
    sim.memeImgs = memeImgs;
    sim.memeCryImgs = memeCryImgs;

    let needsFreshFrame = true;

    const updateCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const vw = Math.max(320, rect.width || window.innerWidth);
      const vh = Math.max(320, rect.height || window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      sim.viewportWidth = vw;
      sim.viewportHeight = vh;
      sim.worldWidth = (vw / vh) * WORLD_HEIGHT;

      // Keep player X cleanly positioned when viewport resizes
      const targetPlayerX = Math.min(
        Math.max(sim.worldWidth * 0.28, 108),
        Math.min(sim.worldWidth * 0.34, 340)
      );
      sim.player.x = targetPlayerX;
      needsFreshFrame = true;
    };

    updateCanvasSize();
    const ro = new ResizeObserver(updateCanvasSize);
    ro.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();

    const triggerCrash = () => {
      sim.playPhase = 'dying';
      sim.player.crying = true;
      sim.player.hitFlash = 1;
      sim.player.vy = -270; // Small comic bounce on impact
      sim.hitstopTimer = 0.06;
      sim.trauma = 1;
      sim.dyingTimer = 0.85;
      sim.cryTearAccum = 0;
      sim.visuals.screenFlashAlpha = 0.55;
      sim.particles.spawnCrashBurst(sim.player.x, sim.player.y);

      dragonAudio.stopMusic();
      dragonAudio.playCrash();

      const recorded = callbacksRef.current.onRecordRun(sim.score, sim.level);

      if (sim.isMultiplayerMatch) {
        multiplayerClient.sendTelemetry({
          y: sim.player.y,
          rotation: sim.player.rotation,
          score: sim.score,
          level: sim.level,
          alive: false,
          crying: true,
        });
        callbacksRef.current.onMultiplayerLocalCrashed();
        callbacksRef.current.syncHudFromSim();
        return;
      }

      const realm = getRealmForLevel(sim.level);
      const caption = getGameOverCaption(
        sim.score,
        recorded.isNewBest,
        sim.captionRotation++
      );

      sim.pendingSnapshot = {
        score: sim.score,
        level: sim.level,
        realmId: realm.id,
        realmName: realm.name,
        bestScore: recorded.bestScore,
        highestLevel: recorded.highestLevel,
        isNewBest: recorded.isNewBest,
        caption,
        newlyUnlockedSkinNames: recorded.newlyUnlockedNames,
      };
      callbacksRef.current.syncHudFromSim();
    };

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const state = gameStateRef.current;

      // Smoothly interpolate realm theme colors
      if (sim.themeBlend < 1) {
        sim.themeBlend = Math.min(1, sim.themeBlend + dt * 0.65);
      }
      const activeTheme = interpolateRealmTheme(sim.fromTheme, sim.toTheme, sim.themeBlend);

      // Update camera trauma shake in real dt (continues ticking during hitstop)
      if (sim.trauma > 0) {
        sim.trauma = Math.max(0, sim.trauma - dt * 2.5);
        const shakeMag = sim.trauma * sim.trauma * 15;
        sim.visuals.shakeOffsetX = (Math.random() * 2 - 1) * shakeMag;
        sim.visuals.shakeOffsetY = (Math.random() * 2 - 1) * shakeMag;
      } else {
        sim.visuals.shakeOffsetX = 0;
        sim.visuals.shakeOffsetY = 0;
      }

      // Smoothly interpolate remote multiplayer teammates every frame
      if (sim.isMultiplayerMatch && sim.remotePlayers.size > 0) {
        const lerp = 1 - Math.exp(-15 * dt);
        for (const rp of sim.remotePlayers.values()) {
          rp.y += (rp.targetY - rp.y) * lerp;
          rp.rotation += (rp.targetRotation - rp.rotation) * lerp;
        }
      }

      const anyModalOpen =
        skinsOpenRef.current || leaderboardOpenRef.current || multiplayerOpenRef.current;

      if (state === 'title' && !anyModalOpen) {
        // Live animated dragon sky behind Lobby
        stepWorldVisuals(sim.visuals, dt, 78, sim.worldWidth);
        sim.ambientEmberAccum += dt * activeTheme.ambientEmberRate;
        while (sim.ambientEmberAccum >= 1) {
          sim.ambientEmberAccum -= 1;
          sim.particles.spawnAmbientEmber(sim.worldWidth, PLAYABLE_HEIGHT, activeTheme.emberTint);
        }
        sim.particles.update(dt);
      } else if (state === 'playing') {
        const diff = getDifficultyForLevel(sim.level);

        if (sim.hitstopTimer > 0) {
          sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
          sim.visuals.screenFlashAlpha = Math.max(0, sim.visuals.screenFlashAlpha - dt * 3.8);
          sim.particles.update(dt * 0.35);
        } else if (sim.playPhase === 'ready') {
          stepWorldVisuals(sim.visuals, dt, 105, sim.worldWidth);
          stepPlayerPhysics(sim.player, dt, false, sim.visuals.time);
          sim.ambientEmberAccum += dt * activeTheme.ambientEmberRate;
          while (sim.ambientEmberAccum >= 1) {
            sim.ambientEmberAccum -= 1;
            sim.particles.spawnAmbientEmber(
              sim.worldWidth,
              PLAYABLE_HEIGHT,
              activeTheme.emberTint
            );
          }
          sim.particles.update(dt);
        } else if (sim.playPhase === 'flying') {
          stepWorldVisuals(sim.visuals, dt, diff.scrollSpeed, sim.worldWidth);
          stepPlayerPhysics(sim.player, dt, true, sim.visuals.time);

          // Spawn next obsidian pipe
          const lastPipe = sim.pipes[sim.pipes.length - 1];
          if (sim.isMultiplayerMatch) {
            // Deterministic spacing relative to player.x so desktop & mobile players face identical pipes!
            const horizonX = sim.player.x + Math.max(sim.worldWidth, 1100);
            if (!lastPipe) {
              sim.pipes.push(
                createPipeObstacle(sim.nextPipeId++, sim.player.x + 420, diff, sim.pipeRng)
              );
            } else if (lastPipe.x <= horizonX) {
              sim.pipes.push(
                createPipeObstacle(
                  sim.nextPipeId++,
                  lastPipe.x + diff.pipeSpacing,
                  diff,
                  sim.pipeRng
                )
              );
            }
          } else if (!lastPipe || lastPipe.x <= sim.worldWidth - diff.pipeSpacing) {
            const spawnX = lastPipe
              ? Math.max(sim.worldWidth + 60, lastPipe.x + diff.pipeSpacing)
              : sim.worldWidth + 80;
            sim.pipes.push(createPipeObstacle(sim.nextPipeId++, spawnX, diff, sim.pipeRng));
          }

          let collided = checkGroundCollision(sim.player);
          let scoredThisFrame = false;

          for (let i = sim.pipes.length - 1; i >= 0; i--) {
            const pipe = sim.pipes[i];
            updatePipePosition(pipe, diff.scrollSpeed, dt, sim.visuals.time);

            if (!collided && checkPlayerPipeCollision(sim.player, pipe)) {
              collided = true;
            }

            if (!collided && checkPipeScored(sim.player.x, pipe)) {
              pipe.passed = true;
              sim.score += 1;
              scoredThisFrame = true;

              const newLevel = getLevelFromScore(sim.score);
              sim.particles.spawnScoreStars(sim.player.x + 18, sim.player.y - 12, 12);
              sim.particles.spawnPopup(sim.player.x + 12, sim.player.y - 34, '+1', '#FBBF24');

              if (newLevel > sim.level) {
                sim.level = newLevel;
                sim.fromTheme = activeTheme;
                sim.toTheme = getRealmForLevel(newLevel);
                sim.themeBlend = 0;
                sim.particles.spawnScoreStars(sim.player.x, sim.player.y, 20);
                const unlockedNames = callbacksRef.current.onUnlockLevelSkins(newLevel);
                dragonAudio.playLevelUp();
                callbacksRef.current.showLevelBanner(newLevel, unlockedNames);
              } else {
                dragonAudio.playScore();
              }
            }

            if (pipe.x + pipe.width < -90) {
              sim.pipes.splice(i, 1);
            }
          }

          if (scoredThisFrame) {
            callbacksRef.current.syncHudFromSim();
          }

          if (collided) {
            triggerCrash();
          } else if (
            sim.isMultiplayerMatch &&
            (scoredThisFrame || now - sim.lastTelemetrySentAt >= 55)
          ) {
            sim.lastTelemetrySentAt = now;
            multiplayerClient.sendTelemetry({
              y: sim.player.y,
              rotation: sim.player.rotation,
              score: sim.score,
              level: sim.level,
              alive: true,
              crying: false,
            });
          }

          // Ambient embers
          sim.ambientEmberAccum += dt * activeTheme.ambientEmberRate;
          while (sim.ambientEmberAccum >= 1) {
            sim.ambientEmberAccum -= 1;
            sim.particles.spawnAmbientEmber(
              sim.worldWidth,
              PLAYABLE_HEIGHT,
              activeTheme.emberTint
            );
          }
          sim.particles.update(dt);
        } else if (sim.playPhase === 'dying') {
          // Dramatic crash beat; in multiplayer, keep scrolling world & pipes while spectating!
          if (sim.isMultiplayerMatch) {
            stepWorldVisuals(sim.visuals, dt, diff.scrollSpeed, sim.worldWidth);
            for (let i = sim.pipes.length - 1; i >= 0; i--) {
              const pipe = sim.pipes[i];
              updatePipePosition(pipe, diff.scrollSpeed, dt, sim.visuals.time);
              if (pipe.x + pipe.width < -90) sim.pipes.splice(i, 1);
            }
            const lastPipe = sim.pipes[sim.pipes.length - 1];
            if (lastPipe && lastPipe.x <= sim.player.x + Math.max(sim.worldWidth, 1100)) {
              sim.pipes.push(
                createPipeObstacle(
                  sim.nextPipeId++,
                  lastPipe.x + diff.pipeSpacing,
                  diff,
                  sim.pipeRng
                )
              );
            }
          } else {
            sim.visuals.time += dt;
          }

          sim.visuals.screenFlashAlpha = Math.max(0, sim.visuals.screenFlashAlpha - dt * 3.8);
          if (sim.player.y + sim.player.radius < PLAYABLE_HEIGHT) {
            sim.player.vy = Math.min(620, sim.player.vy + 1400 * dt);
            sim.player.y = Math.min(
              PLAYABLE_HEIGHT - sim.player.radius,
              sim.player.y + sim.player.vy * dt
            );
            sim.player.rotation = Math.min(0.65, sim.player.rotation + dt * 2.4);
          }
          // Continuously spray comic waterfall teardrops while crying after hitting a pillar
          sim.cryTearAccum += dt;
          if (sim.cryTearAccum >= 0.085) {
            sim.cryTearAccum = 0;
            sim.particles.spawnCryingTears(sim.player.x, sim.player.y);
          }
          sim.particles.update(dt);

          if (!sim.isMultiplayerMatch) {
            sim.dyingTimer -= dt;
            if (sim.dyingTimer <= 0 && sim.pendingSnapshot) {
              const snap = sim.pendingSnapshot;
              sim.pendingSnapshot = null;
              callbacksRef.current.onCrashFinished(snap);
            }
          }
        }
      }

      let shouldRender = true;
      if (state === 'paused' || anyModalOpen) {
        shouldRender = sim.visuals.screenFlashAlpha > 0.01;
      } else if (state === 'gameover') {
        sim.visuals.time += dt;
        sim.particles.update(dt);
        const hasActiveParticles = sim.particles.items.some((p) => p.active);
        shouldRender = hasActiveParticles || sim.trauma > 0;
      }

      if (shouldRender || needsFreshFrame) {
        needsFreshFrame = false;
        const isBoy = progressRef.current.characterId === 'boy';
        const currentSkin = activeSkinRef.current;

        // Build remote players list for Canvas rendering during multiplayer races
        let remoteRenderItems: RemotePlayerRenderItem[] | undefined;
        const room = mpStateRef.current.room;
        const myId = mpStateRef.current.playerId;
        if (sim.isMultiplayerMatch && room && state !== 'title') {
          const peers = room.players.filter((p) => p.id !== myId);
          remoteRenderItems = peers.map((peer, idx) => {
            const smooth = sim.remotePlayers.get(peer.id);
            const peerSkin = getSkinById(peer.skinId);
            const peerIsBoy = peer.characterId === 'boy';
            // Subtle horizontal stagger so overlapping players stay legible
            const xOffset = (idx % 2 === 0 ? -1 : 1) * (18 + Math.floor(idx / 2) * 16);
            return {
              id: peer.id,
              name: peer.name,
              x: Math.max(54, sim.player.x + xOffset),
              y: smooth ? smooth.y : peer.y,
              rotation: smooth ? smooth.rotation : peer.rotation,
              score: smooth ? Math.max(smooth.score, peer.score) : peer.score,
              alive: smooth ? smooth.alive && peer.alive : peer.alive,
              crying: smooth ? smooth.crying || peer.crying : peer.crying,
              speaking: peer.speaking,
              skin: peerSkin,
              flyImg: peerIsBoy ? sim.boyFlyImg : sim.flyImg,
              cryImg: peerIsBoy ? sim.boyCryImg : sim.cryImg,
              memeImg: sim.memeImgs[peerSkin.id] ?? null,
              memeCryImg: sim.memeCryImgs[peerSkin.id] ?? null,
            };
          });
        }

        renderDragonWorld({
          ctx,
          viewportWidth: sim.viewportWidth,
          viewportHeight: sim.viewportHeight,
          worldWidth: sim.worldWidth,
          theme: activeTheme,
          visuals: sim.visuals,
          pipes: sim.pipes,
          player: sim.player,
          particles: sim.particles,
          flyImg: isBoy ? sim.boyFlyImg : sim.flyImg,
          cryImg: isBoy ? sim.boyCryImg : sim.cryImg,
          memeImg: sim.memeImgs[currentSkin.id] ?? null,
          memeCryImg: sim.memeCryImgs[currentSkin.id] ?? null,
          skin: currentSkin,
          showPlayer: state !== 'title',
          remotePlayers: remoteRenderItems,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      dragonAudio.stopMusic();
      dragonAudio.stopCrashCry();
      if (bannerTimeoutRef.current !== null) {
        window.clearTimeout(bannerTimeoutRef.current);
      }
    };
  }, []);

  // Unified keyboard listener (edge-triggered, ignores key repeats & text inputs)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      const anyModalOpen =
        leaderboardOpenRef.current || skinsOpenRef.current || multiplayerOpenRef.current;

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (e.repeat) return;

        if (gameStateRef.current === 'title' && !anyModalOpen) {
          startNewRun();
        } else if (gameStateRef.current === 'playing') {
          triggerFlap();
        } else if (gameStateRef.current === 'gameover' && !simRef.current.isMultiplayerMatch) {
          if (performance.now() - simRef.current.gameOverOpenedAt > 360) {
            startNewRun();
          }
        }
        return;
      }

      if (e.code === 'Enter') {
        if (e.repeat) return;
        if (gameStateRef.current === 'title' && !anyModalOpen) {
          e.preventDefault();
          startNewRun();
        } else if (gameStateRef.current === 'gameover' && !simRef.current.isMultiplayerMatch) {
          if (performance.now() - simRef.current.gameOverOpenedAt > 360) {
            e.preventDefault();
            startNewRun();
          }
        }
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (e.repeat) return;
        if (skinsOpenRef.current) {
          setSkinsOpen(false);
          return;
        }
        if (leaderboardOpenRef.current) {
          setLeaderboardOpen(false);
          return;
        }
        if (multiplayerOpenRef.current) {
          setMultiplayerOpen(false);
          return;
        }
        if (gameStateRef.current === 'playing' && !simRef.current.isMultiplayerMatch) {
          pauseGame();
        } else if (gameStateRef.current === 'paused') {
          resumeGame();
        }
        return;
      }

      if (e.code === 'KeyM') {
        if (e.repeat) return;
        toggleSound();
      }
    };

    const handleVisibilityOrBlur = () => {
      if (document.hidden && gameStateRef.current === 'playing') {
        dragonAudio.stopMusic();
      } else if (
        !document.hidden &&
        gameStateRef.current === 'playing' &&
        simRef.current.playPhase === 'flying' &&
        !progressRef.current.soundMuted
      ) {
        dragonAudio.startMusic();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibilityOrBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibilityOrBlur);
    };
  }, [pauseGame, resumeGame, startNewRun, toggleSound, triggerFlap]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'playing') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    triggerFlap();
  };

  const isMultiplayerRace = Boolean(
    mpState.room &&
      (mpState.room.status === 'countdown' ||
        mpState.room.status === 'playing' ||
        mpState.room.status === 'finished')
  );

  const socialAlertCount = useMemo(() => {
    let total = incomingRequests.length;
    if (cloudProfile) {
      for (const f of permanentFriends) {
        const t = dmThreads[f.pairId];
        if (
          t &&
          t.lastSenderUid !== cloudProfile.uid &&
          t.lastMessageAtMs > (lastReadDmAt[f.pairId] ?? 0)
        ) {
          total += 1;
        }
      }
    }
    return total;
  }, [incomingRequests.length, cloudProfile, permanentFriends, dmThreads, lastReadDmAt]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#161522] select-none">
      {/* Real-time Incoming Team Invite Toast (when not actively racing) */}
      {(!isMultiplayerRace || gameState === 'title') && mpState.incomingInvites.length > 0 && (
        <TeamInviteToast
          invites={mpState.incomingInvites}
          onAcceptInvite={handleAcceptIncomingInvite}
          onDismissInvite={(id) => multiplayerClient.dismissInvite(id)}
        />
      )}

      {/* Isolated full-bleed HTML5 Canvas playfield */}
      <canvas
        ref={canvasRef}
        data-testid="dragon-canvas"
        tabIndex={0}
        onPointerDown={handleCanvasPointerDown}
        aria-label="Dragon Flap game canvas"
        className="block w-full h-full outline-none touch-none cursor-pointer"
      />

      {/* Lobby Screen */}
      {gameState === 'title' && (
        <LobbyOverlay
          characterId={progress.characterId}
          equippedSkinId={progress.equippedSkinId}
          unlockedSkinIds={progress.unlockedSkinIds}
          bestScore={progress.bestScore}
          highestLevel={progress.highestLevel}
          soundMuted={progress.soundMuted}
          socialAlertCount={socialAlertCount}
          onChangeCharacter={handleChangeCharacter}
          onEquipSkin={handleEquipSkin}
          onUnlockFreeSkin={handleUnlockFreeSkin}
          onPreviewLockedSkin={(skinId) => {
            dragonAudio.unlock();
            setPreviewSkinId(skinId);
            setSkinsOpen(true);
          }}
          onStart={startNewRun}
          onOpenMultiplayer={() => {
            dragonAudio.unlock();
            multiplayerClient.connect();
            setMultiplayerOpen(true);
          }}
          onOpenSkins={() => {
            dragonAudio.unlock();
            setPreviewSkinId(null);
            setSkinsOpen(true);
          }}
          onOpenLeaderboard={() => {
            dragonAudio.unlock();
            setLeaderboardOpen(true);
          }}
          onToggleSound={toggleSound}
        />
      )}

      {/* Active Gameplay HUD (Single-Player & Live Multiplayer) */}
      {gameState === 'playing' && (
        <HudOverlay
          hud={hud}
          levelUpBanner={levelUpBanner}
          soundMuted={progress.soundMuted}
          onPause={pauseGame}
          onToggleSound={toggleSound}
          multiplayerRoom={isMultiplayerRace ? mpState.room : null}
          localPlayerId={mpState.playerId}
          countdownSeconds={countdownSeconds}
          isSpectating={isSpectating}
          micEnabled={mpState.micEnabled}
          onToggleMic={handleToggleMic}
          onLeaveMultiplayer={handleLeaveMultiplayer}
        />
      )}

      {/* Pause Modal (Single-Player) */}
      {gameState === 'paused' && (
        <PauseModal
          score={hud.score}
          level={hud.level}
          realmName={hud.realmName}
          onResume={resumeGame}
          onRestart={startNewRun}
          onLobby={returnToLobby}
        />
      )}

      {/* Single-Player Game Over Modal */}
      {gameState === 'gameover' && !isMultiplayerRace && runSnapshot && (
        <GameOverModal
          snapshot={runSnapshot}
          characterId={progress.characterId}
          activeSkin={activeSkin}
          onPlayAgain={startNewRun}
          onLobby={returnToLobby}
        />
      )}

      {/* Multiplayer Podium Results Modal */}
      {gameState === 'gameover' && isMultiplayerRace && mpState.room && (
        <MultiplayerResultsModal
          room={mpState.room}
          playerId={mpState.playerId}
          micEnabled={mpState.micEnabled}
          onToggleMic={handleToggleMic}
          onRematch={() => multiplayerClient.startMatch()}
          onBackToTeamLobby={() => multiplayerClient.returnToLobby()}
          onLeaveRoom={handleLeaveMultiplayer}
        />
      )}

      {/* On-demand modals lazy-loaded for fast initial mobile boot */}
      <Suspense fallback={null}>
        {/* Multiplayer Team Code, Permanent Friends, Live Presence & Personal DM Modal */}
        {multiplayerOpen && (
          <MultiplayerModal
            mpState={mpState}
            playerName={effectiveDisplayName}
            friendCode={effectiveFriendCode}
            characterId={progress.characterId}
            equippedSkinId={progress.equippedSkinId}
            initialJoinCode={initialRoomCode.current}
            authReady={authReady}
            authBusy={authBusy}
            authError={authError}
            cloudProfile={cloudProfile}
            permanentFriends={permanentFriends}
            incomingRequests={incomingRequests}
            outgoingRequests={outgoingRequests}
            dmThreads={dmThreads}
            lastReadDmAt={lastReadDmAt}
            onSignInGoogle={() => void handleSignInGoogle()}
            onSignOutGoogle={() => void handleSignOutGoogle()}
            onSendFriendRequest={handleSendFriendRequest}
            onAcceptFriendRequest={handleAcceptFriendRequest}
            onDeclineFriendRequest={declineFriendRequest}
            onCancelFriendRequest={cancelFriendRequest}
            onRemovePermanentFriend={removePermanentFriend}
            onMarkDmRead={handleMarkDmRead}
            onSendLiveInviteToFriend={handleSendLiveInviteToFriend}
            onInviteFriendToTeam={handleInviteFriendToTeam}
            onUpdatePlayerName={handleUpdatePlayerName}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onLeaveRoom={handleLeaveMultiplayer}
            onToggleMic={handleToggleMic}
            onSendChat={(text) => multiplayerClient.sendChat(text)}
            onStartMatch={() => multiplayerClient.startMatch()}
            onOpenSkins={() => {
              setPreviewSkinId(null);
              setSkinsOpen(true);
            }}
            onClose={() => setMultiplayerOpen(false)}
          />
        )}

        {/* Character Skins (Level-Up Unlocks) & Meme Skins (Separate Free + Exclusive) Modal */}
        {skinsOpen && (
          <SkinsModal
            characterId={progress.characterId}
            equippedSkinId={progress.equippedSkinId}
            unlockedSkinIds={progress.unlockedSkinIds}
            highestLevel={progress.highestLevel}
            initialPreviewSkinId={previewSkinId}
            onChangeCharacter={handleChangeCharacter}
            onEquipSkin={handleEquipSkin}
            onUnlockFreeSkin={handleUnlockFreeSkin}
            onClose={() => {
              setSkinsOpen(false);
              setPreviewSkinId(null);
            }}
          />
        )}

        {/* Leaderboard Modal */}
        {leaderboardOpen && (
          <LeaderboardModal
            entries={progress.leaderboard}
            playerName={progress.playerName}
            bestScore={progress.bestScore}
            highestLevel={progress.highestLevel}
            onUpdatePlayerName={handleUpdatePlayerName}
            onClose={() => setLeaderboardOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
