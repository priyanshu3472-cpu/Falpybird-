import { ASSETS } from './types';
import type { CharacterId } from './types';

export type SkinTier = 'free' | 'exclusive';

export type SkinCategory = 'dragon' | 'meme';

export type SkinAccessory =
  | 'none'
  | 'cloud'
  | 'flower'
  | 'jade-horns'
  | 'shades'
  | 'crescent'
  | 'royal-crown'
  | 'phoenix-horns'
  | 'ice-tiara'
  | 'cosmic-halo';

export interface DragonSkin {
  id: string;
  name: string;
  tagline: string;
  category: SkinCategory;
  tier: SkinTier;
  priceUsd: number; // 0 for free/level-unlock, USD amount for exclusive meme skins
  unlockLevel?: number; // Progressive level unlock for original Girl/Boy Character Skins
  accessory: SkinAccessory;
  artworkSrc?: string; // Dedicated character artwork for Meme Skins
  cryArtworkSrc?: string; // Dedicated crying crash artwork when available
  auraColor: string;
  auraSecondary: string;
  trailColors: readonly string[];
  badgeAccent: string;
}

/** Payment-ready catalog view structure for future secure checkout integration */
export interface SkinCatalogItem {
  id: string;
  name: string;
  category: SkinCategory;
  priceUsd: number;
  unlockLevel?: number;
  tier: SkinTier;
  isFree: boolean;
  isExclusive: boolean;
  isLevelLocked: boolean;
  isOwned: boolean;
  isEquipped: boolean;
  previewArtwork: string;
  skin: DragonSkin;
}

export const DRAGON_SKINS: readonly DragonSkin[] = [
  // Original Girl & Boy Character Skins — unlock progressively by leveling up!
  {
    id: 'classic-ember',
    name: 'Classic Ember',
    tagline: 'Original fiery dragon wings (Starter)',
    category: 'dragon',
    tier: 'free',
    priceUsd: 0,
    unlockLevel: 1,
    accessory: 'none',
    auraColor: '#FF6B2C',
    auraSecondary: '#FBBF24',
    trailColors: ['#FF6B2C', '#FBBF24', '#FFF0B8', '#FF4D1A'],
    badgeAccent: '#FF6B2C',
  },
  {
    id: 'sky-nimbus',
    name: 'Sky Nimbus',
    tagline: 'Fluffy cloud topper & breeze sparks',
    category: 'dragon',
    tier: 'free',
    priceUsd: 0,
    unlockLevel: 2,
    accessory: 'cloud',
    auraColor: '#38BDF8',
    auraSecondary: '#E0F2FE',
    trailColors: ['#38BDF8', '#7DD3FC', '#E0F2FE', '#FFFFFF'],
    badgeAccent: '#38BDF8',
  },
  {
    id: 'gulab-spark',
    name: 'Gulab Spark',
    tagline: 'Blossom clip & rose petal glow',
    category: 'dragon',
    tier: 'free',
    priceUsd: 0,
    unlockLevel: 3,
    accessory: 'flower',
    auraColor: '#F472B6',
    auraSecondary: '#FBCFE8',
    trailColors: ['#F472B6', '#FB7185', '#FBCFE8', '#FFF1F2'],
    badgeAccent: '#F472B6',
  },
  {
    id: 'jade-drako',
    name: 'Jade Drako',
    tagline: 'Emerald dragon horns & mint sparks',
    category: 'dragon',
    tier: 'free',
    priceUsd: 0,
    unlockLevel: 4,
    accessory: 'jade-horns',
    auraColor: '#10B981',
    auraSecondary: '#6EE7B7',
    trailColors: ['#10B981', '#34D399', '#A7F3D0', '#ECFDF5'],
    badgeAccent: '#34D399',
  },
  {
    id: 'swag-shades',
    name: 'Swag Shades',
    tagline: 'Cool arcade shades & turbo embers',
    category: 'dragon',
    tier: 'free',
    priceUsd: 0,
    unlockLevel: 5,
    accessory: 'shades',
    auraColor: '#FB923C',
    auraSecondary: '#FDE047',
    trailColors: ['#FB923C', '#FBBF24', '#FEF08A', '#F97316'],
    badgeAccent: '#FB923C',
  },
  {
    id: 'mystic-star',
    name: 'Mystic Star',
    tagline: 'Moonlit crescent & purple stardust',
    category: 'dragon',
    tier: 'free',
    priceUsd: 0,
    unlockLevel: 6,
    accessory: 'crescent',
    auraColor: '#A78BFA',
    auraSecondary: '#DDD6FE',
    trailColors: ['#A78BFA', '#C4B5FD', '#E9D5FF', '#FDE68A'],
    badgeAccent: '#A78BFA',
  },
  {
    id: 'royal-crown',
    name: 'Royal Princess',
    tagline: 'Golden crown & royal sparkle trail',
    category: 'dragon',
    tier: 'free',
    priceUsd: 0,
    unlockLevel: 8,
    accessory: 'royal-crown',
    auraColor: '#FBBF24',
    auraSecondary: '#FEF08A',
    trailColors: ['#FBBF24', '#FDE047', '#FFFBEB', '#F59E0B'],
    badgeAccent: '#FBBF24',
  },
  {
    id: 'inferno-phoenix',
    name: 'Inferno Phoenix',
    tagline: 'Blazing flame horns & crimson fire',
    category: 'dragon',
    tier: 'free',
    priceUsd: 0,
    unlockLevel: 10,
    accessory: 'phoenix-horns',
    auraColor: '#EF4444',
    auraSecondary: '#FF6B2C',
    trailColors: ['#EF4444', '#FF6B2C', '#FDE047', '#FCA5A5'],
    badgeAccent: '#EF4444',
  },
  {
    id: 'frost-queen',
    name: 'Frost Queen',
    tagline: 'Crystal ice tiara & diamond frost',
    category: 'dragon',
    tier: 'free',
    priceUsd: 0,
    unlockLevel: 12,
    accessory: 'ice-tiara',
    auraColor: '#22D3EE',
    auraSecondary: '#BAE6FD',
    trailColors: ['#22D3EE', '#67E8F9', '#E0F2FE', '#FFFFFF'],
    badgeAccent: '#22D3EE',
  },
  {
    id: 'cosmic-empress',
    name: 'Cosmic Dragon',
    tagline: 'Starlight halo & nebula rainbow sparks',
    category: 'dragon',
    tier: 'free',
    priceUsd: 0,
    unlockLevel: 15,
    accessory: 'cosmic-halo',
    auraColor: '#C084FC',
    auraSecondary: '#38BDF8',
    trailColors: ['#F472B6', '#C084FC', '#38BDF8', '#FBBF24'],
    badgeAccent: '#C084FC',
  },
] as const;

export const MEME_SKINS: readonly DragonSkin[] = [
  // 5 FREE Meme Skins ($0 — claimable via Free Unlock)
  {
    id: 'meme-white-cat',
    name: 'Royal Kitty',
    tagline: 'Cute winged white kitty in a royal top hat',
    category: 'meme',
    tier: 'free',
    priceUsd: 0,
    accessory: 'none',
    artworkSrc: ASSETS.memeWhiteCat,
    cryArtworkSrc: ASSETS.memeWhiteCatCry,
    auraColor: '#FDE68A',
    auraSecondary: '#F87171',
    trailColors: ['#FFFFFF', '#FDE68A', '#FB7185', '#FBBF24'],
    badgeAccent: '#F87171',
  },
  {
    id: 'meme-red-cat',
    name: 'Crimson Cat',
    tagline: 'Cheeky red monocle kitty with tiny antlers',
    category: 'meme',
    tier: 'free',
    priceUsd: 0,
    accessory: 'none',
    artworkSrc: ASSETS.memeRedCat,
    cryArtworkSrc: ASSETS.memeRedCatCry,
    auraColor: '#EF4444',
    auraSecondary: '#FBBF24',
    trailColors: ['#EF4444', '#F43F5E', '#FDE047', '#FB7185'],
    badgeAccent: '#EF4444',
  },
  {
    id: 'meme-cat',
    name: 'Cat Meme',
    tagline: 'Happy chubby orange cat ready to fly',
    category: 'meme',
    tier: 'free',
    priceUsd: 0,
    accessory: 'none',
    artworkSrc: ASSETS.memeCat,
    auraColor: '#FB923C',
    auraSecondary: '#FDE68A',
    trailColors: ['#FB923C', '#FBBF24', '#FFF7ED', '#F97316'],
    badgeAccent: '#FB923C',
  },
  {
    id: 'meme-ghost',
    name: 'Ghost',
    tagline: 'Goofy floating boo-boo with zero fear',
    category: 'meme',
    tier: 'free',
    priceUsd: 0,
    accessory: 'none',
    artworkSrc: ASSETS.memeGhost,
    auraColor: '#A5B4FC',
    auraSecondary: '#E0E7FF',
    trailColors: ['#A5B4FC', '#C7D2FE', '#FFFFFF', '#818CF8'],
    badgeAccent: '#A5B4FC',
  },
  {
    id: 'meme-banana',
    name: 'Banana',
    tagline: 'Dancing peeled banana at full speed',
    category: 'meme',
    tier: 'free',
    priceUsd: 0,
    accessory: 'none',
    artworkSrc: ASSETS.memeBanana,
    auraColor: '#FACC15',
    auraSecondary: '#FEF08A',
    trailColors: ['#FACC15', '#FDE047', '#FEF9C3', '#FB923C'],
    badgeAccent: '#FACC15',
  },

  // 4 EXCLUSIVE Meme Skins ($0.99 - $1.99 — locked until secure payments are connected)
  {
    id: 'meme-ice-head',
    name: 'Ice Head',
    tagline: 'Zero chill deadpan ice cube legend',
    category: 'meme',
    tier: 'exclusive',
    priceUsd: 0.99,
    accessory: 'none',
    artworkSrc: ASSETS.memeIceHead,
    auraColor: '#38BDF8',
    auraSecondary: '#E0F2FE',
    trailColors: ['#38BDF8', '#7DD3FC', '#E0F2FE', '#FFFFFF'],
    badgeAccent: '#38BDF8',
  },
  {
    id: 'meme-alien',
    name: 'Alien',
    tagline: 'Big-eyed UFO tourist from Area 51',
    category: 'meme',
    tier: 'exclusive',
    priceUsd: 1.29,
    accessory: 'none',
    artworkSrc: ASSETS.memeAlien,
    auraColor: '#84CC16',
    auraSecondary: '#D9F99D',
    trailColors: ['#84CC16', '#A3E635', '#ECFCCB', '#22C55E'],
    badgeAccent: '#A3E635',
  },
  {
    id: 'meme-robot',
    name: 'Robot',
    tagline: 'Retro arcade bot with jetpack turbo',
    category: 'meme',
    tier: 'exclusive',
    priceUsd: 1.49,
    accessory: 'none',
    artworkSrc: ASSETS.memeRobot,
    auraColor: '#22D3EE',
    auraSecondary: '#FF6B2C',
    trailColors: ['#22D3EE', '#FF6B2C', '#FDE047', '#BAE6FD'],
    badgeAccent: '#22D3EE',
  },
  {
    id: 'meme-frog',
    name: 'Sigma Frog',
    tagline: 'Unbothered pixel-shades frog with drip',
    category: 'meme',
    tier: 'exclusive',
    priceUsd: 1.99,
    accessory: 'none',
    artworkSrc: ASSETS.memeFrog,
    auraColor: '#2DD4BF',
    auraSecondary: '#FBBF24',
    trailColors: ['#2DD4BF', '#FBBF24', '#99F6E4', '#FEF08A'],
    badgeAccent: '#2DD4BF',
  },
] as const;

export const ALL_SKINS: readonly DragonSkin[] = [...DRAGON_SKINS, ...MEME_SKINS];

export const DEFAULT_SKIN_ID = 'classic-ember';

export const DEFAULT_UNLOCKED_SKIN_IDS: readonly string[] = DRAGON_SKINS.filter(
  (skin) => (skin.unlockLevel ?? 1) <= 1
).map((skin) => skin.id);

export function isMemeSkin(skin: DragonSkin): boolean {
  return skin.category === 'meme';
}

export function isLevelProgressionSkin(skin: DragonSkin): boolean {
  return skin.category === 'dragon' && typeof skin.unlockLevel === 'number';
}

export function getUnlockedDragonSkinIdsForLevel(highestLevel: number): string[] {
  const safeLevel = Math.max(1, Math.floor(highestLevel));
  return DRAGON_SKINS.filter((skin) => (skin.unlockLevel ?? 1) <= safeLevel).map((s) => s.id);
}

export function getNewlyUnlockedSkinsForLevel(
  level: number,
  currentUnlockedIds: readonly string[]
): DragonSkin[] {
  const safeLevel = Math.max(1, Math.floor(level));
  return DRAGON_SKINS.filter(
    (skin) => (skin.unlockLevel ?? 1) <= safeLevel && !currentUnlockedIds.includes(skin.id)
  );
}

export function getSkinById(id: string): DragonSkin {
  return ALL_SKINS.find((s) => s.id === id) ?? DRAGON_SKINS[0];
}

export function getSkinPreviewArtwork(skin: DragonSkin, characterId: CharacterId = 'girl'): string {
  if (skin.artworkSrc) return skin.artworkSrc;
  return characterId === 'boy' ? ASSETS.boyFlySticker : ASSETS.flySticker;
}

export function buildSkinCatalog(
  unlockedSkinIds: readonly string[],
  equippedSkinId: string,
  characterId: CharacterId = 'girl',
  highestLevel: number = 1
): SkinCatalogItem[] {
  const safeLevel = Math.max(1, Math.floor(highestLevel));
  return ALL_SKINS.map((skin) => {
    const levelReq = skin.unlockLevel;
    const unlockedByLevel =
      isLevelProgressionSkin(skin) && levelReq !== undefined && safeLevel >= levelReq;
    const isOwned = unlockedSkinIds.includes(skin.id) || unlockedByLevel;
    const isLevelLocked = isLevelProgressionSkin(skin) && !isOwned;

    return {
      id: skin.id,
      name: skin.name,
      category: skin.category,
      priceUsd: skin.priceUsd,
      unlockLevel: levelReq,
      tier: skin.tier,
      isFree: skin.tier === 'free' && !isLevelProgressionSkin(skin),
      isExclusive: skin.tier === 'exclusive',
      isLevelLocked,
      isOwned,
      isEquipped: equippedSkinId === skin.id,
      previewArtwork: getSkinPreviewArtwork(skin, characterId),
      skin,
    };
  });
}

export function formatSkinPrice(skin: DragonSkin): string {
  if (isLevelProgressionSkin(skin)) {
    return (skin.unlockLevel ?? 1) <= 1 ? 'Lv. 1 Free' : `Lv. ${skin.unlockLevel}`;
  }
  if (skin.tier === 'free' || skin.priceUsd <= 0) return 'Free';
  return `$${skin.priceUsd.toFixed(2)}`;
}

/** Draw the skin's glowing aura ring behind the chibi sticker on Canvas2D */
export function drawSkinAuraCanvas(
  ctx: CanvasRenderingContext2D,
  skin: DragonSkin,
  size: number,
  time: number,
  flapFlash: number
): void {
  const isPrestige = skin.tier === 'exclusive' || (skin.unlockLevel ?? 1) >= 8;
  const pulse = 0.94 + 0.08 * Math.sin(time * 5.2);
  const radius = size * (isPrestige ? 0.64 : 0.56) * pulse;
  const alphaBoost = isPrestige ? 0.36 : 0.22;
  const alpha = Math.min(0.68, alphaBoost + flapFlash * 0.28);

  const grad = ctx.createRadialGradient(0, 2, size * 0.14, 0, 2, radius);
  grad.addColorStop(0, skin.auraColor + Math.round(alpha * 255).toString(16).padStart(2, '0'));
  grad.addColorStop(0.65, skin.auraSecondary + Math.round(alpha * 115).toString(16).padStart(2, '0'));
  grad.addColorStop(1, skin.auraColor + '00');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 2, radius, 0, Math.PI * 2);
  ctx.fill();

  // Prestige & exclusive skins get a subtle rotating starlight ring
  if (isPrestige) {
    ctx.save();
    ctx.rotate(time * (skin.id === 'cosmic-empress' ? 1.8 : 0.9));
    ctx.strokeStyle = skin.auraSecondary;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.49, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/** Draw bespoke headwear / accessory directly on the chibi sticker in Canvas2D */
export function drawSkinAccessoryCanvas(
  ctx: CanvasRenderingContext2D,
  skin: DragonSkin,
  size: number,
  time: number
): void {
  if (skin.accessory === 'none') return;
  const s = size / 78;

  ctx.save();
  ctx.scale(s, s);

  switch (skin.accessory) {
    case 'cloud': {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-8, -33, 6.5, 0, Math.PI * 2);
      ctx.arc(0, -36, 8, 0, Math.PI * 2);
      ctx.arc(9, -33, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'flower': {
      ctx.translate(15, -24);
      ctx.fillStyle = '#F472B6';
      ctx.strokeStyle = '#161522';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'jade-horns': {
      ctx.fillStyle = '#34D399';
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 2;
      // Left horn
      ctx.beginPath();
      ctx.moveTo(-14, -27);
      ctx.quadraticCurveTo(-22, -41, -11, -42);
      ctx.quadraticCurveTo(-9, -35, -7, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right horn
      ctx.beginPath();
      ctx.moveTo(14, -27);
      ctx.quadraticCurveTo(22, -41, 11, -42);
      ctx.quadraticCurveTo(9, -35, 7, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'shades': {
      ctx.fillStyle = '#12111C';
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 1.8;
      // Left lens
      ctx.beginPath();
      ctx.roundRect(-16, -9, 13.5, 8.5, 2.5);
      ctx.fill();
      ctx.stroke();
      // Right lens
      ctx.beginPath();
      ctx.roundRect(2.5, -9, 13.5, 8.5, 2.5);
      ctx.fill();
      ctx.stroke();
      // Bridge
      ctx.beginPath();
      ctx.moveTo(-2.5, -6);
      ctx.lineTo(2.5, -6);
      ctx.stroke();
      // Lens shine
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-13, -7);
      ctx.lineTo(-10, -2.5);
      ctx.moveTo(5.5, -7);
      ctx.lineTo(8.5, -2.5);
      ctx.stroke();
      break;
    }

    case 'crescent': {
      const bob = Math.sin(time * 4) * 1.5;
      ctx.translate(0, -37 + bob);
      ctx.fillStyle = '#FDE68A';
      ctx.strokeStyle = '#4C1D95';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0.4, Math.PI * 1.75);
      ctx.quadraticCurveTo(-2, -1, 5.5, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'royal-crown': {
      ctx.fillStyle = '#FBBF24';
      ctx.strokeStyle = '#161522';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-15, -27);
      ctx.lineTo(-17, -41);
      ctx.lineTo(-7, -34);
      ctx.lineTo(0, -45);
      ctx.lineTo(7, -34);
      ctx.lineTo(17, -41);
      ctx.lineTo(15, -27);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Ruby & emerald jewels
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, -32.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(-9, -31.5, 2, 0, Math.PI * 2);
      ctx.arc(9, -31.5, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'phoenix-horns': {
      const flicker = Math.sin(time * 14) * 2;
      ctx.fillStyle = '#FF6B2C';
      ctx.strokeStyle = '#161522';
      ctx.lineWidth = 2;
      // Left fiery horn
      ctx.beginPath();
      ctx.moveTo(-16, -25);
      ctx.quadraticCurveTo(-28, -42 + flicker, -12, -46 - flicker);
      ctx.quadraticCurveTo(-11, -35, -7, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right fiery horn
      ctx.beginPath();
      ctx.moveTo(16, -25);
      ctx.quadraticCurveTo(28, -42 - flicker, 12, -46 + flicker);
      ctx.quadraticCurveTo(11, -35, 7, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Center flame jewel
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(0, -40 - flicker * 0.5);
      ctx.quadraticCurveTo(6, -32, 0, -27);
      ctx.quadraticCurveTo(-6, -32, 0, -40 - flicker * 0.5);
      ctx.fill();
      break;
    }

    case 'ice-tiara': {
      ctx.fillStyle = '#67E8F9';
      ctx.strokeStyle = '#0E7490';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, -27);
      ctx.lineTo(-12, -39);
      ctx.lineTo(-5, -33);
      ctx.lineTo(0, -46);
      ctx.lineTo(5, -33);
      ctx.lineTo(12, -39);
      ctx.lineTo(16, -27);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Center ice diamond
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, -39);
      ctx.lineTo(3.5, -33);
      ctx.lineTo(0, -29);
      ctx.lineTo(-3.5, -33);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'cosmic-halo': {
      const floatY = Math.sin(time * 4.5) * 1.8;
      ctx.save();
      ctx.translate(0, -38 + floatY);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 21, 7, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Orbiting star gem
      const orbX = Math.cos(time * 3.5) * 19;
      const orbY = Math.sin(time * 3.5) * 6;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(orbX, orbY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
  }

  ctx.restore();
}
