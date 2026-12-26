import { STORAGE_KEY } from './constants';
import { SpriteId } from './sprites';
import { SpriteAnimationState, Dir8 } from './SpriteRenderer';

export interface SaveData {
  unlockedLevel: number;           // 1..10
  starsByLevel: Record<number, number>; // 1..3 stars per level
  bestPowerByLevel: Record<number, number>;
  coins: number;
  unlockedSkins: string[];
  equippedSkin: string;
  musicMuted: boolean;
  sfxMuted: boolean;
  lowGraphics: boolean;
}

export const DEFAULT_SAVE: SaveData = {
  unlockedLevel: 1,
  starsByLevel: {},
  bestPowerByLevel: {},
  coins: 0,
  unlockedSkins: ['royal_blue'],
  equippedSkin: 'royal_blue',
  musicMuted: false,
  sfxMuted: false,
  lowGraphics: false,
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      unlockedLevel: Math.max(1, Math.min(10, Number(parsed.unlockedLevel) || 1)),
      starsByLevel:
        parsed.starsByLevel && typeof parsed.starsByLevel === 'object'
          ? parsed.starsByLevel
          : {},
      bestPowerByLevel:
        parsed.bestPowerByLevel && typeof parsed.bestPowerByLevel === 'object'
          ? parsed.bestPowerByLevel
          : {},
      coins: Math.max(0, Number(parsed.coins) || 0),
      unlockedSkins: Array.isArray(parsed.unlockedSkins)
        ? Array.from(new Set(['royal_blue', ...parsed.unlockedSkins]))
        : ['royal_blue'],
      equippedSkin:
        typeof parsed.equippedSkin === 'string'
          ? parsed.equippedSkin
          : 'royal_blue',
      musicMuted: Boolean(parsed.musicMuted),
      sfxMuted: Boolean(parsed.sfxMuted),
      lowGraphics: Boolean(parsed.lowGraphics),
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export interface SnapshotState {
  currentRoomId: string;
  rawPower: number;
  isPoisoned: boolean;
  keys: number;
  coinsEarned: number;
  clearedRoomIds: string[];
  collapsedRoomIds: string[];
  unlockedEdges: string[];
  revealedSecretIds: string[];
  companionRescued: boolean;
  hintUsed: boolean;
  bossPhaseIdx: number;
  levelScore: number;
  treasuresCollected: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'confetti' | 'bubble' | 'dust' | 'ring';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  stroke: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface SlashEffect {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  angle: number;
  color: string;
}

/**
 * Non-blocking death playback ghost so defeated monsters & bosses visibly
 * play out their full DEATH strip (~280ms) without locking hero movement.
 */
export interface DeathGhost {
  roomId: string;
  sprite: SpriteId;
  x: number;
  y: number;
  w: number;
  h: number;
  isBoss: boolean;
  life: number;
  duration: number;
  tint?: string;
}

export interface HopAnim {
  fromRoomId: string;
  toRoomId: string;
  progress: number;
  duration: number;
  isPortal: boolean;
}

export interface ClashAnim {
  roomId: string;
  progress: number;
  duration: number;
  won: boolean;
  phaseIndex: number;
  nextPhasePending: boolean;
  hitApplied: boolean;
}

export interface LevelSim {
  levelId: number;
  currentRoomId: string;
  rawPower: number;
  isPoisoned: boolean;
  keys: number;
  coinsEarned: number;
  clearedRoomIds: Set<string>;
  collapsedRoomIds: Set<string>;
  unlockedEdges: Set<string>;
  revealedSecretIds: Set<string>;
  companionRescued: boolean;
  hintUsed: boolean;
  hintTargetRoomId: string | null;
  hintTimer: number;
  bossPhaseIdx: number;
  bossDefeated: boolean;
  bossKeyClaimed: boolean;
  levelScore: number;
  treasuresCollected: number;
  totalTreasures: number;
  undosLeft: number;
  restartedThisLevel: boolean;
  history: SnapshotState[];

  // Animation states
  heroTier: 1 | 2 | 3 | 4;
  heroDir: Dir8;
  heroAnim: SpriteAnimationState;
  heroScalePop: number;
  tierUpRingTimer: number;
  companionAnim: SpriteAnimationState;
  entityAnims: Record<string, SpriteAnimationState>;
  hop: HopAnim | null;
  clash: ClashAnim | null;
  defeatPending: boolean;
  defeatTimer: number;
  victoryPending: boolean;
  victoryTimer: number;
  hitStopTimer: number;
  shakeTimer: number;
  shakeIntensity: number;
  hoverRoomId: string | null;
  time: number;
  queuedRoomId: string | null;

  // VFX pools & non-blocking combat feedback
  hurtFlashTimers: Record<string, number>;
  deathGhosts: DeathGhost[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  slashes: SlashEffect[];
}

export function edgeKey(a: string, b: string): string {
  return [a, b].sort().join('::');
}

export interface ProjectedRoom {
  roomId: string;
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  depth: number;
}
