export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type PlayPhase = 'ready' | 'flying' | 'dying';

export type RealmId = 'day' | 'sunset' | 'night';

export type CharacterId = 'girl' | 'boy';

export interface RealmTheme {
  id: RealmId;
  name: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  horizonGlow: string;
  sunMoonColor: string;
  sunMoonHalo: string;
  cloudColor: string;
  cloudShadow: string;
  mountainFar: string;
  mountainMid: string;
  mountainNear: string;
  dragonSilhouette: string;
  starOpacity: number;
  emberTint: string;
  ambientEmberRate: number;
  accentHex: string;
}

export interface DifficultyConfig {
  level: number;
  scrollSpeed: number;
  pipeGap: number;
  pipeSpacing: number;
  bobAmplitude: number;
  bobSpeed: number;
  movingPipeChance: number;
}

export interface PipeObstacle {
  id: number;
  x: number;
  width: number;
  baseGapY: number;
  gapY: number;
  gapHeight: number;
  passed: boolean;
  bobAmplitude: number;
  bobSpeed: number;
  bobPhase: number;
  flameSeed: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vy: number;
  radius: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  wingPhase: number;
  flapFlash: number;
  hitFlash: number;
  crying: boolean;
}

export interface FloatingPopup {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

export interface FriendEntry {
  id: string;
  name: string;
  friendCode: string;
  addedAt: number;
}

export interface RunSnapshot {
  score: number;
  level: number;
  realmId: RealmId;
  realmName: string;
  bestScore: number;
  highestLevel: number;
  isNewBest: boolean;
  caption: string;
  newlyUnlockedSkinNames?: string[];
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  level: number;
  realmId: RealmId;
  isPlayer: boolean;
  timestamp: number;
}

export interface PersistedProgress {
  bestScore: number;
  highestLevel: number;
  soundMuted: boolean;
  playerName: string;
  friendCode: string;
  friends: FriendEntry[];
  characterId: CharacterId;
  equippedSkinId: string;
  lastDragonSkinId?: string;
  unlockedSkinIds: string[];
  leaderboard: LeaderboardEntry[];
}

export interface HudSnapshot {
  score: number;
  level: number;
  realmId: RealmId;
  realmName: string;
  playPhase: PlayPhase;
  levelProgress: number; // 0 to 4 pipes toward next level
}

export const ASSETS = {
  flySticker: '/assets/aistudio/img_chibi_fly_7060d334.png',
  crySticker: '/assets/aistudio/img_chibi_cry_5abc8adf.png',
  boyFlySticker: '/assets/aistudio/boy_chibi_fly.png',
  boyCrySticker: '/assets/aistudio/boy_chibi_cry.png',
  dragonIcon: '/assets/aistudio/img_dragon_icon_1796876178453_4a2f3803.jpg',
  cryCatAudio: '/assets/aistudio/myinstants__2__67e702fc.mp3',
  memeCat: '/assets/aistudio/meme_cat.png',
  memeWhiteCat: '/assets/aistudio/meme_white_cat.png',
  memeWhiteCatCry: '/assets/aistudio/meme_white_cat_cry.png',
  memeRedCat: '/assets/aistudio/meme_red_cat.png',
  memeRedCatCry: '/assets/aistudio/meme_red_cat_cry.png',
  memeIceHead: '/assets/aistudio/meme_ice_head.png',
  memeAlien: '/assets/aistudio/meme_alien.png',
  memeGhost: '/assets/aistudio/meme_ghost.png',
  memeBanana: '/assets/aistudio/meme_banana.png',
  memeRobot: '/assets/aistudio/meme_robot.png',
  memeFrog: '/assets/aistudio/meme_frog.png',
} as const;
