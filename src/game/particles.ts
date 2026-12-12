import type { FloatingPopup } from './types';

export type ParticleKind = 'ember' | 'star' | 'tear' | 'ambient';

export interface PooledParticle {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  rotation: number;
  vr: number;
}

const MAX_PARTICLES = 240;
const MAX_POPUPS = 16;

export class ParticlePool {
  public readonly items: PooledParticle[];
  public readonly popups: FloatingPopup[];
  private cursor = 0;
  private popupCursor = 0;

  constructor() {
    this.items = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      kind: 'ember' as ParticleKind,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      life: 0,
      maxLife: 1,
      color: '#FF6B2C',
      rotation: 0,
      vr: 0,
    }));

    this.popups = Array.from({ length: MAX_POPUPS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -60,
      life: 0,
      maxLife: 0.85,
      text: '+1',
      color: '#FBBF24',
    }));
  }

  public clear(): void {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
    for (let i = 0; i < this.popups.length; i++) {
      this.popups[i].active = false;
    }
  }

  private allocate(): PooledParticle {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    p.active = true;
    return p;
  }

  public spawnFlapEmbers(
    x: number,
    y: number,
    trailColors: readonly string[] = ['#FF6B2C', '#FBBF24', '#FFF0B8', '#FF4D1A']
  ): void {
    const colors = trailColors.length > 0 ? trailColors : ['#FF6B2C', '#FBBF24', '#FFF0B8', '#FF4D1A'];
    for (let i = 0; i < 6; i++) {
      const p = this.allocate();
      p.kind = 'ember';
      p.x = x - 18 + (Math.random() - 0.5) * 14;
      p.y = y + 6 + (Math.random() - 0.5) * 16;
      p.vx = -90 - Math.random() * 120;
      p.vy = 25 + (Math.random() - 0.5) * 110;
      p.size = 3.5 + Math.random() * 4.5;
      p.maxLife = 0.34 + Math.random() * 0.25;
      p.life = p.maxLife;
      p.color = colors[i % colors.length];
      p.rotation = Math.random() * Math.PI * 2;
      p.vr = (Math.random() - 0.5) * 8;
    }
  }

  public spawnAmbientEmber(worldWidth: number, playableHeight: number, tint: string): void {
    const p = this.allocate();
    p.kind = 'ambient';
    p.x = Math.random() * (worldWidth + 120);
    p.y = playableHeight + 6;
    p.vx = -22 - Math.random() * 38;
    p.vy = -48 - Math.random() * 75;
    p.size = 2 + Math.random() * 3.2;
    p.maxLife = 2.8 + Math.random() * 2.6;
    p.life = p.maxLife;
    p.color = Math.random() > 0.35 ? tint : '#FDE68A';
    p.rotation = 0;
    p.vr = 0;
  }

  public spawnScoreStars(x: number, y: number, count = 12): void {
    const colors = ['#FBBF24', '#FFF5C0', '#FF8A2B', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = 95 + Math.random() * 155;
      const p = this.allocate();
      p.kind = 'star';
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 40;
      p.size = 6 + Math.random() * 5;
      p.maxLife = 0.55 + Math.random() * 0.3;
      p.life = p.maxLife;
      p.color = colors[i % colors.length];
      p.rotation = Math.random() * Math.PI * 2;
      p.vr = (Math.random() - 0.5) * 10;
    }
  }

  public spawnCrashBurst(x: number, y: number): void {
    // Dramatic waterfall teardrop fountain
    const tearColors = ['#38BDF8', '#7DD3FC', '#E0F2FE', '#0EA5E9'];
    for (let i = 0; i < 26; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const p = this.allocate();
      p.kind = 'tear';
      p.x = x + side * (10 + Math.random() * 14);
      p.y = y - 6 + (Math.random() - 0.5) * 10;
      p.vx = side * (95 + Math.random() * 190);
      p.vy = -180 - Math.random() * 210;
      p.size = 7 + Math.random() * 6;
      p.maxLife = 0.78 + Math.random() * 0.48;
      p.life = p.maxLife;
      p.color = tearColors[i % tearColors.length];
      p.rotation = 0;
      p.vr = 0;
    }

    // Dizzy comic impact stars
    const starColors = ['#FBBF24', '#FF6B2C', '#FFFFFF'];
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
      const speed = 110 + Math.random() * 150;
      const p = this.allocate();
      p.kind = 'star';
      p.x = x;
      p.y = y - 10;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 60;
      p.size = 7 + Math.random() * 5;
      p.maxLife = 0.65 + Math.random() * 0.3;
      p.life = p.maxLife;
      p.color = starColors[i % starColors.length];
      p.rotation = Math.random() * Math.PI * 2;
      p.vr = (Math.random() - 0.5) * 12;
    }
  }

  public spawnCryingTears(x: number, y: number): void {
    const tearColors = ['#38BDF8', '#7DD3FC', '#E0F2FE', '#0EA5E9'];
    for (let side = -1; side <= 1; side += 2) {
      const p = this.allocate();
      p.kind = 'tear';
      p.x = x + side * (12 + Math.random() * 8);
      p.y = y - 4 + (Math.random() - 0.5) * 6;
      p.vx = side * (85 + Math.random() * 135);
      p.vy = -120 - Math.random() * 120;
      p.size = 6.5 + Math.random() * 4.5;
      p.maxLife = 0.55 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.color = tearColors[Math.floor(Math.random() * tearColors.length)];
      p.rotation = 0;
      p.vr = 0;
    }
  }

  public spawnPopup(x: number, y: number, text: string, color = '#FBBF24'): void {
    const popup = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % this.popups.length;
    popup.active = true;
    popup.x = x;
    popup.y = y;
    popup.vy = -72;
    popup.maxLife = 0.85;
    popup.life = popup.maxLife;
    popup.text = text;
    popup.color = color;
  }

  public update(dt: number): void {
    const safeDt = Math.min(dt, 0.05);
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active) continue;

      p.life -= safeDt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      if (p.kind === 'tear') {
        p.vy += 880 * safeDt;
      } else if (p.kind === 'star') {
        p.vy += 320 * safeDt;
        p.vx *= 1 - 1.5 * safeDt;
      } else if (p.kind === 'ember') {
        p.vy -= 45 * safeDt;
      } else if (p.kind === 'ambient') {
        p.x += Math.sin(p.life * 4) * 14 * safeDt;
      }

      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.rotation += p.vr * safeDt;
    }

    for (let i = 0; i < this.popups.length; i++) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      pop.life -= safeDt;
      if (pop.life <= 0) {
        pop.active = false;
        continue;
      }
      pop.y += pop.vy * safeDt;
      pop.vy *= 1 - 2.4 * safeDt;
    }
  }
}
