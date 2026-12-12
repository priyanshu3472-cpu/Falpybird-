import type { DifficultyConfig, PipeObstacle, PlayerState } from './types';

// Virtual coordinate height is fixed so physics feel identical across desktop & mobile aspect ratios.
export const WORLD_HEIGHT = 720;
export const GROUND_HEIGHT = 96;
export const PLAYABLE_HEIGHT = WORLD_HEIGHT - GROUND_HEIGHT;

export const POINTS_PER_LEVEL = 5;

export const PHYSICS = {
  gravity: 1380,
  flapVelocity: -465,
  maxFallSpeed: 640,
  playerRadius: 19, // Forgiving circular hitbox inside ~74px die-cut sticker
  playerVisualSize: 78,
  pipeWidth: 78,
  ceilingY: 22,
  minGapTopMargin: 86,
  minGapBottomMargin: 96,
} as const;

export function createSeededRng(seed: number): () => number {
  let a = (Math.floor(seed) >>> 0) || 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getLevelFromScore(score: number): number {
  return Math.floor(Math.max(0, score) / POINTS_PER_LEVEL) + 1;
}

export function getLevelProgress(score: number): number {
  return Math.max(0, score) % POINTS_PER_LEVEL;
}

export function getDifficultyForLevel(level: number): DifficultyConfig {
  const lv = Math.max(1, Math.floor(level));
  const tier = lv - 1;

  // Smooth asymptotic ramp so unlimited levels feel progressively faster & tighter without becoming impossible
  const scrollSpeed = Math.round(225 + 185 * (1 - Math.exp(-tier * 0.22)));
  const pipeGap = Math.round(124 + 56 * Math.exp(-tier * 0.22));
  const pipeSpacing = Math.round(Math.max(255, 315 - tier * 5 + (scrollSpeed - 225) * 0.22));

  // Level 1 has stationary pipes; vertical bobbing begins at Level 2!
  const bobAmplitude = lv < 2 ? 0 : Math.round(Math.min(74, 28 + (lv - 2) * 8));
  const bobSpeed = lv < 2 ? 0 : Number(Math.min(2.7, 1.35 + (lv - 2) * 0.16).toFixed(2));
  const movingPipeChance = lv < 2 ? 0 : Math.min(1, 0.55 + (lv - 2) * 0.15);

  return {
    level: lv,
    scrollSpeed,
    pipeGap,
    pipeSpacing,
    bobAmplitude,
    bobSpeed,
    movingPipeChance,
  };
}

export function createInitialPlayer(worldWidth: number): PlayerState {
  const clampedX = Math.min(Math.max(worldWidth * 0.28, 108), Math.min(worldWidth * 0.34, 340));
  return {
    x: clampedX,
    y: PLAYABLE_HEIGHT * 0.45,
    vy: 0,
    radius: PHYSICS.playerRadius,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    wingPhase: 0,
    flapFlash: 0,
    hitFlash: 0,
    crying: false,
  };
}

export function applyFlap(player: PlayerState): void {
  player.vy = PHYSICS.flapVelocity;
  player.scaleX = 0.84;
  player.scaleY = 1.2;
  player.flapFlash = 1;
}

export function computeTargetPitch(vy: number): number {
  if (vy < 0) {
    // Crisp upward nose tilt when flapping
    const ratio = Math.min(1, Math.abs(vy) / Math.abs(PHYSICS.flapVelocity));
    return -0.38 * ratio;
  }
  // Smooth dive tilt as downward velocity picks up
  const ratio = Math.min(1, vy / PHYSICS.maxFallSpeed);
  return Math.pow(ratio, 1.35) * 0.92;
}

export function stepPlayerPhysics(
  player: PlayerState,
  dt: number,
  isFlying: boolean,
  timeSeconds: number
): void {
  const safeDt = Math.min(dt, 0.05);

  // Exponentially damp squash-and-stretch back to 1,1
  const damp = 1 - Math.exp(-13 * safeDt);
  player.scaleX += (1 - player.scaleX) * damp;
  player.scaleY += (1 - player.scaleY) * damp;
  player.flapFlash = Math.max(0, player.flapFlash - safeDt * 4.5);
  player.hitFlash = Math.max(0, player.hitFlash - safeDt * 6);

  if (!isFlying) {
    // Gentle ready hover
    const hoverCenter = PLAYABLE_HEIGHT * 0.45;
    player.y = hoverCenter + Math.sin(timeSeconds * 4.2) * 11;
    player.vy = Math.cos(timeSeconds * 4.2) * 46;
    player.rotation = Math.sin(timeSeconds * 4.2) * 0.06;
    player.wingPhase += safeDt * 11;
    return;
  }

  player.vy = Math.min(PHYSICS.maxFallSpeed, player.vy + PHYSICS.gravity * safeDt);
  player.y += player.vy * safeDt;

  if (player.y < PHYSICS.ceilingY) {
    player.y = PHYSICS.ceilingY;
    if (player.vy < 0) player.vy = 0;
  }

  const targetRot = computeTargetPitch(player.vy);
  const rotLerp = 1 - Math.exp(-11 * safeDt);
  player.rotation += (targetRot - player.rotation) * rotLerp;
  player.wingPhase += safeDt * (player.vy < 0 ? 22 : 10);
}

export function createPipeObstacle(
  id: number,
  x: number,
  difficulty: DifficultyConfig,
  rand: () => number = Math.random
): PipeObstacle {
  const halfGap = difficulty.pipeGap / 2;
  const shouldBob = difficulty.bobAmplitude > 0 && rand() < difficulty.movingPipeChance;
  const amp = shouldBob ? difficulty.bobAmplitude * (0.75 + rand() * 0.35) : 0;

  const minCenter = PHYSICS.minGapTopMargin + halfGap + amp;
  const maxCenter = PLAYABLE_HEIGHT - PHYSICS.minGapBottomMargin - halfGap - amp;
  const safeMin = Math.min(minCenter, PLAYABLE_HEIGHT * 0.5);
  const safeMax = Math.max(maxCenter, safeMin);
  const baseGapY = safeMin + rand() * (safeMax - safeMin);

  return {
    id,
    x,
    width: PHYSICS.pipeWidth,
    baseGapY,
    gapY: baseGapY,
    gapHeight: difficulty.pipeGap,
    passed: false,
    bobAmplitude: amp,
    bobSpeed: shouldBob ? difficulty.bobSpeed * (0.85 + rand() * 0.3) : 0,
    bobPhase: rand() * Math.PI * 2,
    flameSeed: rand() * 100,
  };
}

export function updatePipePosition(
  pipe: PipeObstacle,
  scrollSpeed: number,
  dt: number,
  elapsedTime: number
): void {
  const safeDt = Math.min(dt, 0.05);
  pipe.x -= scrollSpeed * safeDt;

  if (pipe.bobAmplitude > 0) {
    const rawY = pipe.baseGapY + Math.sin(elapsedTime * pipe.bobSpeed + pipe.bobPhase) * pipe.bobAmplitude;
    const halfGap = pipe.gapHeight / 2;
    const minY = PHYSICS.minGapTopMargin + halfGap;
    const maxY = PLAYABLE_HEIGHT - PHYSICS.minGapBottomMargin - halfGap;
    pipe.gapY = Math.max(minY, Math.min(maxY, rawY));
  } else {
    pipe.gapY = pipe.baseGapY;
  }
}

export function circleIntersectsRect(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < radius * radius;
}

export function checkPlayerPipeCollision(
  player: Pick<PlayerState, 'x' | 'y' | 'radius'>,
  pipe: Pick<PipeObstacle, 'x' | 'width' | 'gapY' | 'gapHeight'>
): boolean {
  // Slightly inset pipe hitbox horizontally by 4px for fair forgiving arcade feel
  const inset = 4;
  const rx = pipe.x + inset;
  const rw = Math.max(10, pipe.width - inset * 2);
  const topHeight = pipe.gapY - pipe.gapHeight / 2;
  const bottomY = pipe.gapY + pipe.gapHeight / 2;
  const bottomHeight = PLAYABLE_HEIGHT - bottomY;

  if (topHeight > 0 && circleIntersectsRect(player.x, player.y, player.radius, rx, 0, rw, topHeight)) {
    return true;
  }

  if (
    bottomHeight > 0 &&
    circleIntersectsRect(player.x, player.y, player.radius, rx, bottomY, rw, bottomHeight)
  ) {
    return true;
  }

  return false;
}

export function checkGroundCollision(player: Pick<PlayerState, 'y' | 'radius'>): boolean {
  return player.y + player.radius >= PLAYABLE_HEIGHT;
}

export function checkPipeScored(
  playerX: number,
  pipe: Pick<PipeObstacle, 'x' | 'width' | 'passed'>
): boolean {
  if (pipe.passed) return false;
  return pipe.x + pipe.width * 0.5 < playerX;
}
