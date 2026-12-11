export const LEVEL_UP_BANNERS: readonly string[] = [
  'Aag laga di! Level {level}!',
  'Dragon Mode ON!',
  'Rukna mana hai!',
  'Uddan superfast!',
  'Kya baat hai! Level {level}!',
  'Aasman mein chhaa gaye!',
  'Pankh phaila ke udo!',
] as const;

export const GAME_OVER_ZERO_CAPTIONS: readonly string[] = [
  'Arre shuru hote hi khatam?!',
  'Tap toh karna tha bhai!',
  'Gravity ne turant pakad liya!',
  'Warm-up tha na yeh?',
] as const;

export const GAME_OVER_REGULAR_CAPTIONS: readonly string[] = [
  'Arre yaar! Pipe se takkar ho gayi!',
  'Peeche wale dragon bhi has rahe hain!',
  'Aansu pochh, phir se udd ja!',
  'Obsidian pillar ne raasta rok liya!',
  'Thoda sa aur upar udna tha yaar!',
] as const;

export const GAME_OVER_HIGH_CAPTIONS: readonly string[] = [
  'Arre baap re! Itna mast khel ke out?!',
  'Thoda sa aur toh legend ban jaate!',
  'Pure mohalle mein charcha hogi!',
  'Dragon boss level udaan! Ek aur try!',
] as const;

export type CaptionTier = 'zero' | 'regular' | 'high';

export function getCaptionTier(score: number, isNewBest: boolean): CaptionTier {
  if (score <= 0) return 'zero';
  if (score >= 10 || (isNewBest && score >= 5)) return 'high';
  return 'regular';
}

export function getLevelUpBanner(level: number, rotationIndex: number): string {
  const safeIdx = Math.abs(rotationIndex) % LEVEL_UP_BANNERS.length;
  return LEVEL_UP_BANNERS[safeIdx].replace('{level}', String(level));
}

export function getGameOverCaption(
  score: number,
  isNewBest: boolean,
  rotationIndex: number
): string {
  const tier = getCaptionTier(score, isNewBest);
  const pool =
    tier === 'zero'
      ? GAME_OVER_ZERO_CAPTIONS
      : tier === 'high'
        ? GAME_OVER_HIGH_CAPTIONS
        : GAME_OVER_REGULAR_CAPTIONS;
  const safeIdx = Math.abs(rotationIndex) % pool.length;
  return pool[safeIdx];
}
