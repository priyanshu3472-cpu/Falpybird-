import type { RealmId, RealmTheme } from './types';

export const REALM_ORDER: readonly RealmId[] = ['day', 'sunset', 'night'] as const;

export const REALMS: Record<RealmId, RealmTheme> = {
  day: {
    id: 'day',
    name: 'Dragon Day',
    skyTop: '#1D8FE1',
    skyMid: '#64C7FF',
    skyBottom: '#FFD27D',
    horizonGlow: '#FFE6A3',
    sunMoonColor: '#FFF7C2',
    sunMoonHalo: '#FFBE55',
    cloudColor: '#FFFBF2',
    cloudShadow: '#D7E9F7',
    mountainFar: '#5D89BA',
    mountainMid: '#3C5882',
    mountainNear: '#232F4D',
    dragonSilhouette: '#263859',
    starOpacity: 0,
    emberTint: '#FF8A2B',
    ambientEmberRate: 3.5,
    accentHex: '#38BDF8',
  },
  sunset: {
    id: 'sunset',
    name: 'Fiery Sunset',
    skyTop: '#2E144D',
    skyMid: '#B8336A',
    skyBottom: '#FF7B38',
    horizonGlow: '#FFC15E',
    sunMoonColor: '#FFD56B',
    sunMoonHalo: '#FF5E2B',
    cloudColor: '#FFAF7A',
    cloudShadow: '#7A2857',
    mountainFar: '#6C2254',
    mountainMid: '#43163D',
    mountainNear: '#221029',
    dragonSilhouette: '#290E2E',
    starOpacity: 0.28,
    emberTint: '#FFAE34',
    ambientEmberRate: 8.5,
    accentHex: '#FF6B2C',
  },
  night: {
    id: 'night',
    name: 'Mystic Night',
    skyTop: '#0A0B1E',
    skyMid: '#181A42',
    skyBottom: '#2F2C6B',
    horizonGlow: '#52489C',
    sunMoonColor: '#F6F4FF',
    sunMoonHalo: '#8B80F9',
    cloudColor: '#36336E',
    cloudShadow: '#1D1B44',
    mountainFar: '#262457',
    mountainMid: '#19173B',
    mountainNear: '#100F24',
    dragonSilhouette: '#080716',
    starOpacity: 1,
    emberTint: '#FF9E3D',
    ambientEmberRate: 6.0,
    accentHex: '#A78BFA',
  },
};

export function getRealmForLevel(level: number): RealmTheme {
  const safeLevel = Math.max(1, Math.floor(level));
  const index = (safeLevel - 1) % REALM_ORDER.length;
  return REALMS[REALM_ORDER[index]];
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function lerpHex(fromHex: string, toHex: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseHex(fromHex);
  const [r2, g2, b2] = parseHex(toHex);
  const r = Math.round(r1 + (r2 - r1) * clamped);
  const g = Math.round(g1 + (g2 - g1) * clamped);
  const b = Math.round(b1 + (b2 - b1) * clamped);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function interpolateRealmTheme(
  from: RealmTheme,
  to: RealmTheme,
  t: number
): RealmTheme {
  const clamped = Math.max(0, Math.min(1, t));
  return {
    id: clamped < 0.5 ? from.id : to.id,
    name: clamped < 0.5 ? from.name : to.name,
    skyTop: lerpHex(from.skyTop, to.skyTop, clamped),
    skyMid: lerpHex(from.skyMid, to.skyMid, clamped),
    skyBottom: lerpHex(from.skyBottom, to.skyBottom, clamped),
    horizonGlow: lerpHex(from.horizonGlow, to.horizonGlow, clamped),
    sunMoonColor: lerpHex(from.sunMoonColor, to.sunMoonColor, clamped),
    sunMoonHalo: lerpHex(from.sunMoonHalo, to.sunMoonHalo, clamped),
    cloudColor: lerpHex(from.cloudColor, to.cloudColor, clamped),
    cloudShadow: lerpHex(from.cloudShadow, to.cloudShadow, clamped),
    mountainFar: lerpHex(from.mountainFar, to.mountainFar, clamped),
    mountainMid: lerpHex(from.mountainMid, to.mountainMid, clamped),
    mountainNear: lerpHex(from.mountainNear, to.mountainNear, clamped),
    dragonSilhouette: lerpHex(from.dragonSilhouette, to.dragonSilhouette, clamped),
    starOpacity: from.starOpacity + (to.starOpacity - from.starOpacity) * clamped,
    emberTint: lerpHex(from.emberTint, to.emberTint, clamped),
    ambientEmberRate:
      from.ambientEmberRate + (to.ambientEmberRate - from.ambientEmberRate) * clamped,
    accentHex: lerpHex(from.accentHex, to.accentHex, clamped),
  };
}
