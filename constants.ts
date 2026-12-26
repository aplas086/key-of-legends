import { SpriteConfig } from './utils/helper';

export const THEME = {
  ink: '#1e1b2e',
  cream: '#fff8e7',
  gold: '#fbbf24',
  goldDark: '#b45309',
  emerald: '#10b981',
  emeraldLight: '#6ee7b7',
  crimson: '#ef4444',
  crimsonLight: '#fca5a5',
  royalBlue: '#2563eb',
  skyBlue: '#38bdf8',
  amethyst: '#a855f7',
  amber: '#f59e0b',
  cyan: '#06b6d4',
  slateDark: '#1e2438',
  slateMid: '#334155',
  fontDisplay: "'Fredoka', 'Nunito', system-ui, sans-serif",
  fontBody: "'Nunito', 'Fredoka', system-ui, sans-serif",
} as const;

export interface HeroSkin {
  id: 'royal_blue' | 'emerald_ranger' | 'crimson_knight' | 'astral_gold';
  name: string;
  cost: number;
  ringColor: string;
  glowColor: string;
  badgeBg: string;
  accentHex: string;
  filter: string;
}

export const HERO_SKINS: HeroSkin[] = [
  {
    id: 'royal_blue',
    name: 'Royal Blue',
    cost: 0,
    ringColor: '#3b82f6',
    glowColor: 'rgba(59,130,246,0.45)',
    badgeBg: '#1d4ed8',
    accentHex: '#60a5fa',
    filter: 'none',
  },
  {
    id: 'emerald_ranger',
    name: 'Emerald Ranger',
    cost: 120,
    ringColor: '#10b981',
    glowColor: 'rgba(16,185,129,0.5)',
    badgeBg: '#047857',
    accentHex: '#34d399',
    filter: 'hue-rotate(-70deg) saturate(1.15)',
  },
  {
    id: 'crimson_knight',
    name: 'Crimson Knight',
    cost: 250,
    ringColor: '#ef4444',
    glowColor: 'rgba(239,68,68,0.5)',
    badgeBg: '#b91c1c',
    accentHex: '#f87171',
    filter: 'hue-rotate(135deg) saturate(1.2)',
  },
  {
    id: 'astral_gold',
    name: 'Astral Gold',
    cost: 450,
    ringColor: '#facc15',
    glowColor: 'rgba(250,204,21,0.55)',
    badgeBg: '#a16207',
    accentHex: '#fde047',
    filter: 'sepia(0.55) saturate(1.85) brightness(1.08)',
  },
];

export const CONFIG = {
  // Core template & game identity
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },
  title: {
    value: 'Key of Legends',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1376,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 768,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // System Constants
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // Theme
  backgroundColor: {
    value: '#1e1b2e',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#fbbf24',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Fredoka', 'Nunito', system-ui, sans-serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // Audio
  defaultMusicVolume: {
    value: 0.45,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // Rules & Progression (tunable in playground_config.json)
  totalLevels: {
    value: 10,
    type: 'number',
    label: 'Total Levels',
    group: 'Rules',
  },
  maxUndosPerLevel: {
    value: 3,
    type: 'number',
    label: 'Undos Per Level',
    group: 'Rules',
  },
  tier2PowerThreshold: {
    value: 20,
    type: 'number',
    label: 'Armor Tier 2 Power',
    group: 'Rules',
  },
  tier3PowerThreshold: {
    value: 60,
    type: 'number',
    label: 'Armor Tier 3 Power',
    group: 'Rules',
  },
  tier4PowerThreshold: {
    value: 150,
    type: 'number',
    label: 'Armor Tier 4 Power',
    group: 'Rules',
  },
  hopDurationSeconds: {
    value: 0.12,
    type: 'number',
    label: 'Hop Duration (s)',
    group: 'Rules',
  },
  clashDurationSeconds: {
    value: 0.18,
    type: 'number',
    label: 'Clash Duration (s)',
    group: 'Rules',
  },
  hitStopSeconds: {
    value: 0.025,
    type: 'number',
    label: 'Hit Stop (s)',
    group: 'Rules',
  },
  showSafeBadges: {
    value: true,
    type: 'boolean',
    label: 'Show Safe/Lethal Badges',
    group: 'Rules',
  },

  // Background Asset Dimensions (from read_assets_metadata: 1376x768)
  assetBgAspectRatio: {
    value: 1.792,
    type: 'number',
    label: 'Background Aspect Ratio',
    group: 'ASSETS',
  },
  assetBgWidth: {
    value: 1376,
    type: 'number',
    label: 'Background Width',
    group: 'ASSETS',
  },
  assetBgHeight: {
    value: 768,
    type: 'number',
    label: 'Background Height',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const { playgroundConfig } = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], { value });
    }
  }
}

export type ConfigKey = keyof typeof CONFIG;

export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

export const STORAGE_KEY = 'key_of_legends_save_v1';

// Hard VFX caps to guarantee smooth 60 FPS on weak/low-end mobile phones
export const VFX_CAPS = {
  normal: {
    maxParticles: 32,
    maxFloatingTexts: 8,
    maxSlashes: 4,
    maxDpr: 1.5,
  },
  low: {
    maxParticles: 10,
    maxFloatingTexts: 4,
    maxSlashes: 2,
    maxDpr: 1,
  },
} as const;
