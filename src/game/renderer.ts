import { GROUND_HEIGHT, PHYSICS, PLAYABLE_HEIGHT, WORLD_HEIGHT } from './rules';
import { drawSkinAccessoryCanvas, drawSkinAuraCanvas } from './skins';
import type { DragonSkin } from './skins';
import type { ParticlePool } from './particles';
import type { PipeObstacle, PlayerState, RealmTheme } from './types';

interface StarProp {
  nx: number;
  ny: number;
  size: number;
  phase: number;
}

interface CloudProp {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

interface DistantDragonProp {
  x: number;
  y: number;
  scale: number;
  speed: number;
  flapSpeed: number;
  phase: number;
}

export interface WorldVisualState {
  scrollDistance: number;
  time: number;
  stars: StarProp[];
  clouds: CloudProp[];
  dragons: DistantDragonProp[];
  shakeOffsetX: number;
  shakeOffsetY: number;
  screenFlashAlpha: number;
}

export function createWorldVisualState(worldWidth: number): WorldVisualState {
  const stars: StarProp[] = Array.from({ length: 58 }, (_, i) => ({
    nx: ((i * 73.13) % 100) / 100,
    ny: ((i * 37.91) % 58) / 100 + 0.03,
    size: 1.2 + (i % 3) * 0.9,
    phase: i * 1.17,
  }));

  const clouds: CloudProp[] = Array.from({ length: 7 }, (_, i) => ({
    x: (i / 7) * (worldWidth + 260),
    y: 72 + ((i * 53) % 190),
    scale: 0.72 + (i % 4) * 0.22,
    speed: 14 + (i % 3) * 9,
  }));

  const dragons: DistantDragonProp[] = Array.from({ length: 3 }, (_, i) => ({
    x: (i / 3) * (worldWidth + 320) + 120,
    y: 115 + i * 74,
    scale: 0.65 + (i % 2) * 0.25,
    speed: 38 + i * 16,
    flapSpeed: 5.5 + i * 1.1,
    phase: i * 2.1,
  }));

  return {
    scrollDistance: 0,
    time: 0,
    stars,
    clouds,
    dragons,
    shakeOffsetX: 0,
    shakeOffsetY: 0,
    screenFlashAlpha: 0,
  };
}

export function stepWorldVisuals(
  visuals: WorldVisualState,
  dt: number,
  worldSpeed: number,
  worldWidth: number
): void {
  const safeDt = Math.min(dt, 0.05);
  visuals.time += safeDt;
  visuals.scrollDistance += worldSpeed * safeDt;
  visuals.screenFlashAlpha = Math.max(0, visuals.screenFlashAlpha - safeDt * 3.8);

  const wrapW = Math.max(worldWidth, 640) + 220;
  for (let i = 0; i < visuals.clouds.length; i++) {
    const c = visuals.clouds[i];
    c.x -= (c.speed + worldSpeed * 0.08) * safeDt;
    if (c.x < -160) {
      c.x = wrapW;
      c.y = 65 + Math.random() * 195;
    }
  }

  for (let i = 0; i < visuals.dragons.length; i++) {
    const d = visuals.dragons[i];
    d.x -= (d.speed + worldSpeed * 0.14) * safeDt;
    if (d.x < -140) {
      d.x = wrapW + 100 + Math.random() * 200;
      d.y = 95 + Math.random() * 200;
    }
  }
}

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  rotation: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = rotation + (i * Math.PI) / 5;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawSkyAndCelestials(
  ctx: CanvasRenderingContext2D,
  worldWidth: number,
  theme: RealmTheme,
  visuals: WorldVisualState
): void {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, PLAYABLE_HEIGHT);
  skyGrad.addColorStop(0, theme.skyTop);
  skyGrad.addColorStop(0.58, theme.skyMid);
  skyGrad.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, worldWidth, PLAYABLE_HEIGHT + 2);

  // Soft horizon glow band
  const glowGrad = ctx.createRadialGradient(
    worldWidth * 0.72,
    PLAYABLE_HEIGHT * 0.76,
    20,
    worldWidth * 0.72,
    PLAYABLE_HEIGHT * 0.76,
    Math.max(worldWidth * 0.48, 340)
  );
  glowGrad.addColorStop(0, theme.horizonGlow + '66');
  glowGrad.addColorStop(1, theme.horizonGlow + '00');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, worldWidth, PLAYABLE_HEIGHT);

  // Twinkling stars (visible in Mystic Night & subtle in Sunset)
  if (theme.starOpacity > 0.02) {
    ctx.save();
    for (let i = 0; i < visuals.stars.length; i++) {
      const s = visuals.stars[i];
      const twinkle = 0.45 + 0.55 * Math.sin(visuals.time * 2.8 + s.phase);
      ctx.globalAlpha = theme.starOpacity * twinkle;
      ctx.fillStyle = i % 5 === 0 ? '#FDE68A' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(s.nx * worldWidth, s.ny * PLAYABLE_HEIGHT, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Sun or Moon celestial orb
  const orbX = worldWidth * 0.76;
  const orbY = theme.id === 'sunset' ? PLAYABLE_HEIGHT * 0.46 : PLAYABLE_HEIGHT * 0.22;
  const orbRadius = theme.id === 'sunset' ? 54 : 38;

  const halo = ctx.createRadialGradient(orbX, orbY, orbRadius * 0.4, orbX, orbY, orbRadius * 3.1);
  halo.addColorStop(0, theme.sunMoonHalo + '88');
  halo.addColorStop(0.5, theme.sunMoonHalo + '22');
  halo.addColorStop(1, theme.sunMoonHalo + '00');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbRadius * 3.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.sunMoonColor;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbRadius, 0, Math.PI * 2);
  ctx.fill();

  // Subtle crescent cutout when in Mystic Night
  if (theme.starOpacity > 0.55) {
    ctx.save();
    ctx.globalAlpha = (theme.starOpacity - 0.55) / 0.45;
    ctx.fillStyle = theme.skyTop;
    ctx.beginPath();
    ctx.arc(orbX + orbRadius * 0.36, orbY - orbRadius * 0.16, orbRadius * 0.86, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  theme: RealmTheme,
  visuals: WorldVisualState
): void {
  for (let i = 0; i < visuals.clouds.length; i++) {
    const c = visuals.clouds[i];
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.scale, c.scale);
    ctx.globalAlpha = theme.starOpacity > 0.6 ? 0.55 : 0.88;

    // Cloud underside shadow
    ctx.fillStyle = theme.cloudShadow;
    ctx.beginPath();
    ctx.roundRect(-52, 4, 108, 22, 11);
    ctx.fill();

    // Fluffy cloud puffs
    ctx.fillStyle = theme.cloudColor;
    ctx.beginPath();
    ctx.arc(-28, 4, 22, 0, Math.PI * 2);
    ctx.arc(0, -8, 30, 0, Math.PI * 2);
    ctx.arc(30, 4, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawDistantDragons(
  ctx: CanvasRenderingContext2D,
  theme: RealmTheme,
  visuals: WorldVisualState
): void {
  ctx.save();
  ctx.fillStyle = theme.dragonSilhouette;
  ctx.globalAlpha = 0.58;

  for (let i = 0; i < visuals.dragons.length; i++) {
    const d = visuals.dragons[i];
    const flap = Math.sin(visuals.time * d.flapSpeed + d.phase);
    const bob = Math.cos(visuals.time * d.flapSpeed + d.phase) * 3.5;

    ctx.save();
    ctx.translate(d.x, d.y + bob);
    ctx.scale(d.scale, d.scale);

    // Sleek dragon silhouette flying left
    ctx.beginPath();
    // Head + snout
    ctx.moveTo(-26, -2);
    ctx.lineTo(-16, -7);
    ctx.lineTo(-11, -3);
    // Body + tail
    ctx.quadraticCurveTo(4, -5, 22, -1);
    ctx.lineTo(36, 4 + flap * 3);
    ctx.lineTo(24, 5);
    ctx.quadraticCurveTo(2, 6, -16, 2);
    ctx.closePath();
    ctx.fill();

    // Upper & lower sweeping dragon wings
    const wingTipY = -24 * flap - 6;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.quadraticCurveTo(4, wingTipY - 6, 16, wingTipY);
    ctx.lineTo(8, -1);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.quadraticCurveTo(10, wingTipY * 0.65 - 4, 20, wingTipY * 0.65);
    ctx.lineTo(10, 1);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

function drawMountainLayer(
  ctx: CanvasRenderingContext2D,
  worldWidth: number,
  scrollOffset: number,
  baseY: number,
  color: string,
  highlightColor: string | null,
  segmentWidth: number,
  heights: readonly number[]
): void {
  const count = heights.length;
  const totalPatternWidth = count * segmentWidth;
  const offset = ((scrollOffset % totalPatternWidth) + totalPatternWidth) % totalPatternWidth;

  ctx.beginPath();
  ctx.moveTo(-segmentWidth, PLAYABLE_HEIGHT + 8);
  for (
    let x = -offset - segmentWidth, idx = 0;
    x <= worldWidth + segmentWidth * 2;
    x += segmentWidth, idx++
  ) {
    const h = heights[idx % count];
    const nextH = heights[(idx + 1) % count];
    const shoulderX = x + segmentWidth * 0.24;
    const shoulderY = baseY - h * 0.56;
    const peakX = x + segmentWidth * 0.52;
    const peakY = baseY - h;
    const valleyX = x + segmentWidth;
    const valleyY = baseY - Math.min(h, nextH) * 0.22;

    ctx.lineTo(shoulderX, shoulderY);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(x + segmentWidth * 0.78, baseY - h * 0.52);
    ctx.lineTo(valleyX, valleyY);
  }
  ctx.lineTo(worldWidth + segmentWidth * 2, PLAYABLE_HEIGHT + 8);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  if (highlightColor) {
    ctx.save();
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    for (
      let x = -offset - segmentWidth, idx = 0;
      x <= worldWidth + segmentWidth * 2;
      x += segmentWidth, idx++
    ) {
      const h = heights[idx % count];
      const shoulderX = x + segmentWidth * 0.24;
      const shoulderY = baseY - h * 0.56;
      const peakX = x + segmentWidth * 0.52;
      const peakY = baseY - h;
      ctx.moveTo(shoulderX, shoulderY);
      ctx.lineTo(peakX, peakY);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawObsidianPipeHalf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  isTop: boolean,
  time: number,
  flameSeed: number
): void {
  if (height <= 0) return;

  const capHeight = Math.min(28, height);
  const capOverhang = 7;
  const capX = x - capOverhang;
  const capW = width + capOverhang * 2;
  const capY = isTop ? y + height - capHeight : y;

  // Main obsidian pillar shaft
  const shaftGrad = ctx.createLinearGradient(x, 0, x + width, 0);
  shaftGrad.addColorStop(0, '#0B0A13');
  shaftGrad.addColorStop(0.22, '#24213A');
  shaftGrad.addColorStop(0.55, '#151324');
  shaftGrad.addColorStop(0.86, '#0E0D19');
  shaftGrad.addColorStop(1, '#29223B');

  ctx.fillStyle = shaftGrad;
  ctx.fillRect(x, y, width, height);

  // Subtle carved obsidian stone bevel lines & glowing magma veins
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(x + 8, y, 6, height);

  // Glowing ember rune/crack lines running subtly down shaft
  ctx.strokeStyle = 'rgba(255, 107, 44, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + width * 0.34, y);
  ctx.lineTo(x + width * 0.34, y + height);
  ctx.moveTo(x + width * 0.68, y);
  ctx.lineTo(x + width * 0.68, y + height);
  ctx.stroke();

  // Dark outer pillar outline
  ctx.strokeStyle = '#07060D';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);

  // Obsidian crown / lip cap
  const capGrad = ctx.createLinearGradient(capX, 0, capX + capW, 0);
  capGrad.addColorStop(0, '#121020');
  capGrad.addColorStop(0.25, '#2E2A48');
  capGrad.addColorStop(0.65, '#181629');
  capGrad.addColorStop(1, '#0C0B15');

  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.roundRect(capX, capY, capW, capHeight, 6);
  ctx.fill();
  ctx.strokeStyle = '#FF6B2C';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Inner golden rim trim along the opening edge
  const rimY = isTop ? capY + capHeight - 5 : capY + 2;
  const trimGrad = ctx.createLinearGradient(capX, 0, capX + capW, 0);
  trimGrad.addColorStop(0, '#FF6B2C');
  trimGrad.addColorStop(0.5, '#FBBF24');
  trimGrad.addColorStop(1, '#FF6B2C');
  ctx.fillStyle = trimGrad;
  ctx.fillRect(capX + 3, rimY, capW - 6, 4);

  // Animated friendly-fire flames dancing along the cap rim!
  const flameCount = 6;
  const flameDir = isTop ? 1 : -1;
  const baseFlameY = isTop ? capY + capHeight : capY;

  ctx.save();
  for (let i = 0; i < flameCount; i++) {
    const fx = capX + 8 + (i / (flameCount - 1)) * (capW - 16);
    const wave = Math.sin(time * 11 + flameSeed + i * 1.4);
    const sway = Math.cos(time * 8 + flameSeed + i * 1.1) * 3;
    const fH = 11 + wave * 4.5;
    const fW = 7.5;

    // Outer orange flame tongue
    ctx.fillStyle = '#FF6B2C';
    ctx.beginPath();
    ctx.moveTo(fx - fW, baseFlameY);
    ctx.quadraticCurveTo(fx + sway, baseFlameY + flameDir * (fH * 1.15), fx + fW, baseFlameY);
    ctx.closePath();
    ctx.fill();

    // Inner bright gold core
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(fx - fW * 0.5, baseFlameY);
    ctx.quadraticCurveTo(fx + sway * 0.6, baseFlameY + flameDir * (fH * 0.68), fx + fW * 0.5, baseFlameY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPipes(
  ctx: CanvasRenderingContext2D,
  pipes: readonly PipeObstacle[],
  time: number
): void {
  for (let i = 0; i < pipes.length; i++) {
    const p = pipes[i];
    const topH = Math.max(0, p.gapY - p.gapHeight / 2);
    const bottomY = p.gapY + p.gapHeight / 2;
    const bottomH = Math.max(0, PLAYABLE_HEIGHT - bottomY);

    drawObsidianPipeHalf(ctx, p.x, 0, p.width, topH, true, time, p.flameSeed);
    drawObsidianPipeHalf(ctx, p.x, bottomY, p.width, bottomH, false, time, p.flameSeed + 7.3);
  }
}

function drawMoltenGround(
  ctx: CanvasRenderingContext2D,
  worldWidth: number,
  scrollDistance: number,
  time: number
): void {
  const groundY = PLAYABLE_HEIGHT;

  // Deep obsidian bedrock base
  const rockGrad = ctx.createLinearGradient(0, groundY, 0, WORLD_HEIGHT);
  rockGrad.addColorStop(0, '#1B182B');
  rockGrad.addColorStop(0.35, '#12101D');
  rockGrad.addColorStop(1, '#090810');
  ctx.fillStyle = rockGrad;
  ctx.fillRect(0, groundY, worldWidth, GROUND_HEIGHT);

  // Scrolling obsidian tiles & diagonal lava seams
  const tileW = 64;
  const offset = ((scrollDistance % tileW) + tileW) % tileW;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 107, 44, 0.28)';
  ctx.lineWidth = 2;
  for (let x = -offset; x < worldWidth + tileW; x += tileW) {
    ctx.beginPath();
    ctx.moveTo(x + 12, groundY + 14);
    ctx.lineTo(x + 34, groundY + 46);
    ctx.lineTo(x + 22, WORLD_HEIGHT);
    ctx.stroke();

    // Small volcanic stone block detail
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(x + 8, groundY + 22, 26, 14);
  }
  ctx.restore();

  // Molten glowing top rim
  const pulse = 0.85 + 0.15 * Math.sin(time * 5.2);
  const lavaGrad = ctx.createLinearGradient(0, groundY, 0, groundY + 16);
  lavaGrad.addColorStop(0, '#FDE047');
  lavaGrad.addColorStop(0.42, '#FF6B2C');
  lavaGrad.addColorStop(1, '#9A2411');
  ctx.fillStyle = lavaGrad;
  ctx.fillRect(0, groundY, worldWidth, 12);

  // Subtle upward heat glow over the molten crust
  const glowGrad = ctx.createLinearGradient(0, groundY - 18, 0, groundY);
  glowGrad.addColorStop(0, 'rgba(255, 107, 44, 0)');
  glowGrad.addColorStop(1, `rgba(255, 130, 44, ${(0.34 * pulse).toFixed(2)})`);
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, groundY - 18, worldWidth, 18);

  // Animated lava ripples along top lip
  ctx.fillStyle = '#FFF5B8';
  for (let x = -offset; x < worldWidth + tileW; x += tileW) {
    const rippleW = 16 + Math.sin(time * 4 + x * 0.05) * 4;
    ctx.beginPath();
    ctx.roundRect(x + 14, groundY + 2, rippleW, 3.5, 2);
    ctx.fill();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, pool: ParticlePool): void {
  for (let i = 0; i < pool.items.length; i++) {
    const p = pool.items[i];
    if (!p.active) continue;
    const ratio = Math.max(0, p.life / p.maxLife);

    ctx.save();
    ctx.globalAlpha = Math.min(1, ratio * 1.25);

    if (p.kind === 'ember' || p.kind === 'ambient') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.45 + 0.55 * ratio), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'star') {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#161522';
      ctx.lineWidth = 1.6;
      const r = p.size * (0.55 + 0.45 * ratio);
      drawStarShape(ctx, p.x, p.y, r, r * 0.46, p.rotation);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'tear') {
      // Comic blue teardrop pointing along velocity
      const angle = Math.atan2(p.vy, p.vx) - Math.PI / 2;
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      const r = p.size * (0.65 + 0.35 * ratio);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.35);
      ctx.quadraticCurveTo(r * 0.9, 0, 0, r);
      ctx.quadraticCurveTo(-r * 0.9, 0, 0, -r * 1.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  // World-space +1 score popups
  for (let i = 0; i < pool.popups.length; i++) {
    const pop = pool.popups[i];
    if (!pop.active) continue;
    const ratio = Math.max(0, pop.life / pop.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, ratio * 1.4);
    ctx.font = '700 28px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#161522';
    ctx.fillStyle = pop.color;
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }
}

function drawMemeCrashOverlay(
  ctx: CanvasRenderingContext2D,
  size: number,
  time: number,
  hasDedicatedCryArt: boolean
): void {
  const s = size / 78;
  ctx.save();
  ctx.scale(s, s);

  const wave = Math.sin(time * 24) * 3.2;
  const pulse = 0.92 + 0.12 * Math.sin(time * 18);

  if (!hasDedicatedCryArt) {
    // 1. Anime blue gloom forehead shade lines
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (const gx of [-15, -9, -3, 3, 9, 15]) {
      ctx.beginPath();
      ctx.moveTo(gx, -28);
      ctx.lineTo(gx, -19);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Thick twin animated anime waterfall tear streams gushing down both sides
    for (const side of [-1, 1] as const) {
      const sway = side * wave;
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(side * 9, -6);
      ctx.quadraticCurveTo(side * 28 + sway, 8, side * 24 - sway * 0.5, 36);
      ctx.quadraticCurveTo(side * 16, 40, side * 12, 34);
      ctx.quadraticCurveTo(side * 15, 14, side * 5, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bright cyan/white glossy streak inside each waterfall
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 12, 0);
      ctx.quadraticCurveTo(side * 22 + sway * 0.7, 14, side * 19 - sway * 0.3, 30);
      ctx.stroke();

      // Sparkling watery eye-well pooling at the top of each waterfall
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(side * 12, -7, 8.5 * pulse, 6.2 * pulse, side * -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Expressive crying brow (> <) & big wet tear-shine dot
      ctx.fillStyle = '#0EA5E9';
      ctx.beginPath();
      ctx.ellipse(side * 12, -5.5, 6.2, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(side * 10, -8.2, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Sad tilted eyebrow above each eye
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 5, -14);
      ctx.lineTo(side * 18, -11);
      ctx.stroke();

      // Splashing blue droplets bursting off the waterfall bottom
      const dropPhase = ((time * 5 + (side > 0 ? 0.5 : 0)) % 1);
      const dx = side * (22 + dropPhase * 12);
      const dy = 28 + Math.sin(dropPhase * Math.PI) * -10 + dropPhase * 12;
      ctx.fillStyle = '#7DD3FC';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(dx, dy, 3.6 * (1 - dropPhase * 0.35), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Quivering comic sad pout mouth
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, 11);
    ctx.quadraticCurveTo(-3.5, 6, 0, 10);
    ctx.quadraticCurveTo(3.5, 6, 7, 11);
    ctx.stroke();
  } else {
    // Dedicated crying sticker already has full expression — add live animated tear splashes!
    for (const side of [-1, 1] as const) {
      const dropPhase = ((time * 5.5 + (side > 0 ? 0.45 : 0)) % 1);
      const dx = side * (22 + dropPhase * 14);
      const dy = 14 + Math.sin(dropPhase * Math.PI) * -12 + dropPhase * 18;
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(dx, dy, 4 * (1 - dropPhase * 0.3), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 4. Orbiting comic golden dizzy stars above head
  ctx.fillStyle = '#FDE047';
  ctx.strokeStyle = '#161522';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const a = time * 6.5 + (i * Math.PI * 2) / 3;
    const sx = Math.cos(a) * 22;
    const sy = -36 + Math.sin(a) * 6.5;
    drawStarShape(ctx, sx, sy, 6.2, 2.8, a);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  flyImg: HTMLImageElement | null,
  cryImg: HTMLImageElement | null,
  memeImg: HTMLImageElement | null,
  memeCryImg: HTMLImageElement | null,
  skin: DragonSkin,
  time: number
): void {
  const size = PHYSICS.playerVisualSize;
  const isMeme = skin.category === 'meme';
  const hasDedicatedMemeCry = Boolean(
    isMeme && memeCryImg && memeCryImg.complete && memeCryImg.naturalWidth > 0
  );
  const img = isMeme
    ? player.crying && hasDedicatedMemeCry
      ? memeCryImg
      : memeImg
    : player.crying
      ? cryImg
      : flyImg;

  ctx.save();
  ctx.translate(player.x, player.y);

  // Extra dizzy wobble while crying on crash
  const cryTilt = player.crying ? Math.sin(time * 28) * 0.16 : 0;
  ctx.rotate(player.rotation + cryTilt);
  ctx.scale(player.scaleX, player.scaleY);

  // Equipped skin aura behind sticker
  if (!player.crying) {
    drawSkinAuraCanvas(ctx, skin, size, time, player.flapFlash);
  }

  // Fast soft contact glow/shadow behind sticker so white border pops without expensive shadowBlur
  ctx.fillStyle = 'rgba(12, 10, 24, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 6, size * 0.36, size * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  if (img && img.complete && img.naturalWidth > 0) {
    const drawSize = isMeme
      ? player.crying
        ? size * 1.16
        : size * 1.08
      : player.crying
        ? size * 1.12
        : size;
    ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  } else {
    // Resilient fallback if sticker image is still loading
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin.auraColor || '#FF6B2C';
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Original Girl/Boy Character Skins get headwear accessories; Meme Skins stay standalone
  if (!player.crying && !isMeme) {
    drawSkinAccessoryCanvas(ctx, skin, size, time);
  }

  // Dramatic crying waterfall tears & dizzy stars when crashing with ANY Meme Skin
  if (player.crying && isMeme) {
    drawMemeCrashOverlay(ctx, size, time, hasDedicatedMemeCry);
  }

  // Brief emissive hit flash on collision
  if (player.hitFlash > 0.05) {
    ctx.globalAlpha = player.hitFlash * 0.65;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export interface RemotePlayerRenderItem {
  id: string;
  name: string;
  x: number;
  y: number;
  rotation: number;
  score: number;
  alive: boolean;
  crying: boolean;
  speaking: boolean;
  skin: DragonSkin;
  flyImg: HTMLImageElement | null;
  cryImg: HTMLImageElement | null;
  memeImg: HTMLImageElement | null;
  memeCryImg?: HTMLImageElement | null;
}

function drawRemotePlayers(
  ctx: CanvasRenderingContext2D,
  remotePlayers: readonly RemotePlayerRenderItem[],
  time: number
): void {
  const size = PHYSICS.playerVisualSize * 0.88;

  for (let i = 0; i < remotePlayers.length; i++) {
    const rp = remotePlayers[i];
    const isMeme = rp.skin.category === 'meme';
    const hasDedicatedMemeCry = Boolean(
      isMeme && rp.memeCryImg && rp.memeCryImg.complete && rp.memeCryImg.naturalWidth > 0
    );
    const img = isMeme
      ? rp.crying && hasDedicatedMemeCry
        ? rp.memeCryImg!
        : rp.memeImg
      : rp.crying
        ? rp.cryImg
        : rp.flyImg;

    ctx.save();
    ctx.translate(rp.x, rp.y);
    ctx.globalAlpha = rp.alive ? 0.86 : 0.55;

    ctx.save();
    const cryTilt = rp.crying ? Math.sin(time * 24 + i) * 0.14 : 0;
    ctx.rotate(rp.rotation + cryTilt);

    if (!rp.crying) {
      drawSkinAuraCanvas(ctx, rp.skin, size, time + i, 0);
    }

    if (img && img.complete && img.naturalWidth > 0) {
      const drawSize = isMeme ? (rp.crying ? size * 1.12 : size * 1.05) : size;
      ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    } else {
      ctx.fillStyle = rp.skin.auraColor || '#818CF8';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!rp.crying && !isMeme) {
      drawSkinAccessoryCanvas(ctx, rp.skin, size, time + i);
    }
    if (rp.crying && isMeme) {
      drawMemeCrashOverlay(ctx, size, time + i, hasDedicatedMemeCry);
    }
    ctx.restore();

    // Crisp player name + score label floating cleanly above rival head
    ctx.globalAlpha = rp.alive ? 0.96 : 0.65;
    const label = `${rp.name} · ${rp.score}`;
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(label).width;
    const pillW = Math.max(54, textW + 16);
    const pillH = 22;
    const pillY = -size * 0.68;

    ctx.fillStyle = rp.speaking ? '#059669' : 'rgba(22, 21, 34, 0.88)';
    ctx.strokeStyle = rp.speaking ? '#6EE7B7' : rp.alive ? '#818CF8' : '#64748B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, pillY - pillH / 2, pillW, pillH, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, pillY + 0.5);

    ctx.restore();
  }
}

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  viewportWidth: number;
  viewportHeight: number;
  worldWidth: number;
  theme: RealmTheme;
  visuals: WorldVisualState;
  pipes: readonly PipeObstacle[];
  player: PlayerState;
  particles: ParticlePool;
  flyImg: HTMLImageElement | null;
  cryImg: HTMLImageElement | null;
  memeImg: HTMLImageElement | null;
  memeCryImg?: HTMLImageElement | null;
  skin: DragonSkin;
  showPlayer: boolean;
  remotePlayers?: readonly RemotePlayerRenderItem[];
}

export function renderDragonWorld(params: RenderFrameParams): void {
  const {
    ctx,
    viewportWidth,
    viewportHeight,
    worldWidth,
    theme,
    visuals,
    pipes,
    player,
    particles,
    flyImg,
    cryImg,
    memeImg,
    memeCryImg = null,
    skin,
    showPlayer,
    remotePlayers,
  } = params;

  const scale = viewportHeight / WORLD_HEIGHT;

  ctx.save();
  ctx.scale(scale, scale);

  // Apply decaying camera trauma shake on crash
  if (visuals.shakeOffsetX !== 0 || visuals.shakeOffsetY !== 0) {
    ctx.translate(visuals.shakeOffsetX, visuals.shakeOffsetY);
  }

  drawSkyAndCelestials(ctx, worldWidth, theme, visuals);
  drawClouds(ctx, theme, visuals);
  drawDistantDragons(ctx, theme, visuals);

  // 3-layer parallax dragon mountain ranges
  drawMountainLayer(
    ctx,
    worldWidth,
    visuals.scrollDistance * 0.14,
    PLAYABLE_HEIGHT - 12,
    theme.mountainFar,
    theme.horizonGlow,
    210,
    [155, 220, 130, 245, 175, 195]
  );
  drawMountainLayer(
    ctx,
    worldWidth,
    visuals.scrollDistance * 0.3,
    PLAYABLE_HEIGHT - 4,
    theme.mountainMid,
    null,
    170,
    [115, 165, 95, 185, 135, 145]
  );
  drawMountainLayer(
    ctx,
    worldWidth,
    visuals.scrollDistance * 0.52,
    PLAYABLE_HEIGHT + 4,
    theme.mountainNear,
    null,
    130,
    [68, 96, 54, 112, 76, 88]
  );

  // Friendly-fire obsidian pipes
  drawPipes(ctx, pipes, visuals.time);

  // Molten-trimmed obsidian ground
  drawMoltenGround(ctx, worldWidth, visuals.scrollDistance, visuals.time);

  // Pooled particles (ambient embers, flap sparks, stars, waterfall tears) + popups
  drawParticles(ctx, particles);

  // Remote multiplayer competitors behind local hero so local silhouette always stays crisp
  if (showPlayer && remotePlayers && remotePlayers.length > 0) {
    drawRemotePlayers(ctx, remotePlayers, visuals.time);
  }

  // Chibi hero or Meme Skin sticker
  if (showPlayer) {
    drawPlayer(ctx, player, flyImg, cryImg, memeImg, memeCryImg, skin, visuals.time);
  }

  // Brief impact flash overlay on crash
  if (visuals.screenFlashAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 245, 220, ${visuals.screenFlashAlpha.toFixed(2)})`;
    ctx.fillRect(-30, -30, worldWidth + 60, WORLD_HEIGHT + 60);
  }

  ctx.restore();

  // Safety guard so full viewport never shows unrendered edges during shake
  if (viewportWidth <= 0 || viewportHeight <= 0) return;
}
