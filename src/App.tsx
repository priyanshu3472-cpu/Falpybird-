import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameOverModal } from './components/GameOverModal';
import { HudOverlay } from './components/HudOverlay';
import { LeaderboardModal } from './components/LeaderboardModal';
import { LobbyOverlay } from './components/LobbyOverlay';
import { PauseModal } from './components/PauseModal';
import { SkinsModal } from './components/SkinsModal';
import { dragonAudio } from './game/audio';
import { getGameOverCaption, getLevelUpBanner } from './game/hinglish';
import { ParticlePool } from './game/particles';
import { getRealmForLevel, interpolateRealmTheme, REALMS } from './game/realms';
import {
  createWorldVisualState,
  renderDragonWorld,
  stepWorldVisuals,
} from './game/renderer';
import {
  applyFlap,
  checkGroundCollision,
  checkPipeScored,
  checkPlayerPipeCollision,
  createInitialPlayer,
  createPipeObstacle,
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

export default function App() {
  const initialProgress = useRef<PersistedProgress>(loadProgress());
  const [progress, setProgress] = useState<PersistedProgress>(initialProgress.current);
  const [gameState, setGameState] = useState<GameState>(() =>
    shouldAutostart() ? 'playing' : 'title'
  );
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [skinsOpen, setSkinsOpen] = useState(false);
  const [previewSkinId, setPreviewSkinId] = useState<string | null>(null);
  const [runSnapshot, setRunSnapshot] = useState<RunSnapshot | null>(null);
  const [levelUpBanner, setLevelUpBanner] = useState<{ id: number; text: string } | null>(null);
  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    level: 1,
    realmId: 'day',
    realmName: REALMS.day.name,
    playPhase: 'ready',
    levelProgress: 0,
  });

  const activeSkin = getSkinById(progress.equippedSkinId);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef<PersistedProgress>(progress);
  const gameStateRef = useRef<GameState>(gameState);
  const leaderboardOpenRef = useRef<boolean>(leaderboardOpen);
  const skinsOpenRef = useRef<boolean>(skinsOpen);
  const activeSkinRef = useRef(activeSkin);

  progressRef.current = progress;
  gameStateRef.current = gameState;
  leaderboardOpenRef.current = leaderboardOpen;
  skinsOpenRef.current = skinsOpen;
  activeSkinRef.current = activeSkin;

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
    // Pending gameover snapshot during brief crash beat
    pendingSnapshot: null as RunSnapshot | null,
  });

  const bannerTimeoutRef = useRef<number | null>(null);

  // Sync audio mute and prefetch crying cat meme clip on initial mount
  useEffect(() => {
    dragonAudio.setMuted(initialProgress.current.soundMuted);
    dragonAudio.preload();
  }, []);

  // Mirror state to document.body.dataset for testability & accessibility clarity
  useEffect(() => {
    document.body.dataset.state = gameState;
    document.body.dataset.score = String(hud.score);
    document.body.dataset.level = String(hud.level);
    document.body.dataset.realm = hud.realmId;
    document.body.dataset.phase = hud.playPhase;
  }, [gameState, hud]);

  const showLevelBanner = useCallback((level: number) => {
    const sim = simRef.current;
    const text = getLevelUpBanner(level, sim.bannerRotation++);
    setLevelUpBanner({ id: Date.now() + level, text });
    if (bannerTimeoutRef.current !== null) {
      window.clearTimeout(bannerTimeoutRef.current);
    }
    bannerTimeoutRef.current = window.setTimeout(() => {
      setLevelUpBanner(null);
      bannerTimeoutRef.current = null;
    }, 2400);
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

  const resetRunToReady = useCallback(() => {
    const sim = simRef.current;
    sim.score = 0;
    sim.level = 1;
    sim.playPhase = 'ready';
    sim.pipes = [];
    sim.nextPipeId = 1;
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
    syncHudFromSim();
  }, [syncHudFromSim]);

  const startNewRun = useCallback(() => {
    dragonAudio.unlock();
    dragonAudio.stopMusic();
    dragonAudio.stopCrashCry();
    setLeaderboardOpen(false);
    setSkinsOpen(false);
    resetRunToReady();
    gameStateRef.current = 'playing';
    document.body.dataset.state = 'playing';
    setGameState('playing');
    canvasRef.current?.focus();
  }, [resetRunToReady]);

  const returnToLobby = useCallback(() => {
    dragonAudio.stopMusic();
    dragonAudio.stopCrashCry();
    resetRunToReady();
    gameStateRef.current = 'title';
    document.body.dataset.state = 'title';
    setGameState('title');
  }, [resetRunToReady]);

  const pauseGame = useCallback(() => {
    if (gameStateRef.current !== 'playing') return;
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

  const handleUpdatePlayerName = useCallback((name: string) => {
    setProgress((prev) => {
      const next = updatePlayerDisplayName(prev, name);
      saveProgress(next);
      return next;
    });
  }, []);

  const handleChangeCharacter = useCallback((characterId: CharacterId) => {
    dragonAudio.unlock();
    dragonAudio.playScore();
    setProgress((prev) => {
      const next = setCharacter(prev, characterId);
      saveProgress(next);
      return next;
    });
  }, []);

  const handleEquipSkin = useCallback((skinId: string) => {
    dragonAudio.unlock();
    dragonAudio.playScore();
    setProgress((prev) => {
      const next = equipSkin(prev, skinId);
      saveProgress(next);
      return next;
    });
  }, []);

  const handleUnlockFreeSkin = useCallback((skinId: string) => {
    dragonAudio.unlock();
    dragonAudio.playNewBest();
    setProgress((prev) => {
      const next = unlockFreeSkin(prev, skinId);
      saveProgress(next);
      return next;
    });
  }, []);

  const triggerFlap = useCallback(() => {
    if (gameStateRef.current !== 'playing') return;
    const sim = simRef.current;
    if (sim.playPhase === 'dying') return;

    dragonAudio.unlock();

    if (sim.playPhase === 'ready') {
      sim.playPhase = 'flying';
      // Spawn initial friendly pipe comfortably ahead so opening flight feels fair
      const diff = getDifficultyForLevel(1);
      const firstX = Math.max(sim.player.x + 360, sim.worldWidth * 0.72);
      sim.pipes = [createPipeObstacle(sim.nextPipeId++, firstX, diff)];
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
    onRecordRun: (score: number, level: number): { bestScore: number; highestLevel: number; isNewBest: boolean } => {
      const { next, isNewBest } = recordRunResult(progressRef.current, score, level);
      progressRef.current = next;
      saveProgress(next);
      setProgress(next);
      return {
        bestScore: next.bestScore,
        highestLevel: next.highestLevel,
        isNewBest,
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

    // Preload separate Meme Skins artwork stickers
    const memeImgs: Record<string, HTMLImageElement> = {};
    for (const skin of MEME_SKINS) {
      if (!skin.artworkSrc) continue;
      const img = new Image();
      img.src = skin.artworkSrc;
      memeImgs[skin.id] = img;
    }
    sim.memeImgs = memeImgs;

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
      sim.dyingTimer = 0.58;
      sim.visuals.screenFlashAlpha = 0.55;
      sim.particles.spawnCrashBurst(sim.player.x, sim.player.y);

      dragonAudio.stopMusic();
      dragonAudio.playCrash();

      const recorded = callbacksRef.current.onRecordRun(sim.score, sim.level);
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

      if (state === 'title' && !skinsOpenRef.current && !leaderboardOpenRef.current) {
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

          // Spawn next obsidian pipe once rightmost pipe leaves enough spacing
          const lastPipe = sim.pipes[sim.pipes.length - 1];
          if (!lastPipe || lastPipe.x <= sim.worldWidth - diff.pipeSpacing) {
            const spawnX = lastPipe
              ? Math.max(sim.worldWidth + 60, lastPipe.x + diff.pipeSpacing)
              : sim.worldWidth + 80;
            sim.pipes.push(createPipeObstacle(sim.nextPipeId++, spawnX, diff));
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
                dragonAudio.playLevelUp();
                callbacksRef.current.showLevelBanner(newLevel);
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
          // Brief dramatic crash beat: crying chibi tumbles to molten crust while tears spray
          sim.visuals.time += dt;
          sim.visuals.screenFlashAlpha = Math.max(0, sim.visuals.screenFlashAlpha - dt * 3.8);
          if (sim.player.y + sim.player.radius < PLAYABLE_HEIGHT) {
            sim.player.vy = Math.min(620, sim.player.vy + 1400 * dt);
            sim.player.y = Math.min(
              PLAYABLE_HEIGHT - sim.player.radius,
              sim.player.y + sim.player.vy * dt
            );
            sim.player.rotation = Math.min(0.65, sim.player.rotation + dt * 2.4);
          }
          sim.particles.update(dt);

          sim.dyingTimer -= dt;
          if (sim.dyingTimer <= 0 && sim.pendingSnapshot) {
            const snap = sim.pendingSnapshot;
            sim.pendingSnapshot = null;
            callbacksRef.current.onCrashFinished(snap);
          }
        }
      }

      let shouldRender = true;
      if (state === 'paused' || skinsOpenRef.current || leaderboardOpenRef.current) {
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
          skin: currentSkin,
          showPlayer: state !== 'title',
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

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (e.repeat) return;

        if (gameStateRef.current === 'title' && !leaderboardOpenRef.current && !skinsOpenRef.current) {
          startNewRun();
        } else if (gameStateRef.current === 'playing') {
          triggerFlap();
        } else if (gameStateRef.current === 'gameover') {
          // Guard against accidental instant skip right after crashing
          if (performance.now() - simRef.current.gameOverOpenedAt > 360) {
            startNewRun();
          }
        }
        return;
      }

      if (e.code === 'Enter') {
        if (e.repeat) return;
        if (gameStateRef.current === 'title' && !leaderboardOpenRef.current && !skinsOpenRef.current) {
          e.preventDefault();
          startNewRun();
        } else if (gameStateRef.current === 'gameover') {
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
        if (gameStateRef.current === 'playing') {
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
      // Release any audio/input hiccup on tab hide without force-pausing automated captures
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

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#161522] select-none">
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
          onChangeCharacter={handleChangeCharacter}
          onEquipSkin={handleEquipSkin}
          onUnlockFreeSkin={handleUnlockFreeSkin}
          onPreviewLockedSkin={(skinId) => {
            dragonAudio.unlock();
            setPreviewSkinId(skinId);
            setSkinsOpen(true);
          }}
          onStart={startNewRun}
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

      {/* Active Gameplay HUD */}
      {gameState === 'playing' && (
        <HudOverlay
          hud={hud}
          levelUpBanner={levelUpBanner}
          soundMuted={progress.soundMuted}
          onPause={pauseGame}
          onToggleSound={toggleSound}
        />
      )}

      {/* Pause Modal */}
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

      {/* Game Over Modal with Oversized Crying Chibi & Hinglish Reaction */}
      {gameState === 'gameover' && runSnapshot && (
        <GameOverModal
          snapshot={runSnapshot}
          characterId={progress.characterId}
          activeSkin={activeSkin}
          onPlayAgain={startNewRun}
          onLobby={returnToLobby}
        />
      )}

      {/* Dragon & Meme Skins Collection Modal */}
      {skinsOpen && (
        <SkinsModal
          characterId={progress.characterId}
          equippedSkinId={progress.equippedSkinId}
          unlockedSkinIds={progress.unlockedSkinIds}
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
    </div>
  );
}
