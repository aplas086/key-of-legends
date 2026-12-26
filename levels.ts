import { SpriteId } from './sprites';

export type RoomKind =
  | 'start'
  | 'enemy'
  | 'boss'
  | 'weapon'
  | 'boost'
  | 'trap'
  | 'poison'
  | 'poison_enemy'
  | 'antidote'
  | 'key'
  | 'treasure'
  | 'companion'
  | 'portal'
  | 'secret';

export interface BossPhase {
  name: string;
  power: number;
}

export interface RoomDef {
  id: string;
  gx: number;
  gy: number;
  kind: RoomKind;
  label?: string;
  sprite?: SpriteId;
  power?: number;       // enemy/boss power or weapon +N or trap -N
  mult?: number;        // boost x2/x3
  coins?: number;       // chest/secret/bonus coins
  grantsKey?: boolean;  // drops a Small Key when cleared
  isTreasure?: boolean; // counts toward All Treasure star
  collapsing?: boolean; // crumbles away permanently when leaving
  secret?: boolean;     // hidden behind cracked tile until tapped
  portalTo?: string;    // paired warp room id
  portalTag?: string;   // visual tag A / B
  phases?: BossPhase[]; // multi-phase final boss
  tint?: string;        // optional subtle visual distinction
}

export interface EdgeDef {
  from: string;
  to: string;
  oneWay?: boolean;     // one-way ice path (only from -> to)
  requiresKey?: boolean; // locked door requiring 1 small key
  portal?: boolean;     // dashed arcane warp arc
}

export interface BiomePalette {
  topFill: string;
  topStroke: string;
  topHighlight: string;
  sideLeft: string;
  sideRight: string;
  bridgeFill: string;
  iceFill: string;
  accent: string;
  fallbackBg: string;
}

export interface LevelDef {
  id: number;
  name: string;
  subtitle: string;
  bgKey: string;
  startPower: number;
  startRoomId: string;
  bossRoomId: string;
  biome: BiomePalette;
  rooms: RoomDef[];
  edges: EdgeDef[];
  goldenPath: string[]; // mathematically verified room sequence to beat boss
  clearBonusCoins: number;
}

export const LEVELS: LevelDef[] = [
  // LEVEL 1: Green Castle (Tutorial, Start P=5)
  // 5 > 3 (8) -> 8 > 7 (15) -> 15 > 12 (27) -> Boss 20 (47)
  {
    id: 1,
    name: 'Green Castle',
    subtitle: 'Absorb weaker foes to grow!',
    bgKey: 'bg_green_castle',
    startPower: 5,
    startRoomId: 'start',
    bossRoomId: 'boss',
    clearBonusCoins: 40,
    biome: {
      topFill: '#86efac',
      topStroke: '#14532d',
      topHighlight: '#dcfce7',
      sideLeft: '#64748b',
      sideRight: '#475569',
      bridgeFill: '#cbd5e1',
      iceFill: '#67e8f9',
      accent: '#22c55e',
      fallbackBg: '#67c8e8',
    },
    rooms: [
      { id: 'start', gx: 0, gy: 1, kind: 'start', label: 'Start' },
      { id: 'slime1', gx: 1, gy: 1, kind: 'enemy', label: 'Slime', sprite: 'enemy_slime', power: 3 },
      { id: 'chest1', gx: 1, gy: 0, kind: 'treasure', label: 'Chest', sprite: 'prop_treasure_chest', coins: 30, isTreasure: true },
      { id: 'cage', gx: 0, gy: 2, kind: 'companion', label: 'Owl', sprite: 'prop_companion_cage' },
      { id: 'slime2', gx: 2, gy: 1, kind: 'enemy', label: 'Slime', sprite: 'enemy_slime', power: 7 },
      { id: 'secret', gx: 2, gy: 2, kind: 'secret', label: 'Secret', sprite: 'prop_coin', coins: 50, secret: true },
      { id: 'goblin', gx: 3, gy: 1, kind: 'enemy', label: 'Goblin', sprite: 'enemy_goblin', power: 12 },
      { id: 'boss', gx: 4, gy: 1, kind: 'boss', label: 'Stone Guard', sprite: 'boss_golem', power: 20 },
    ],
    edges: [
      { from: 'start', to: 'slime1' },
      { from: 'start', to: 'cage' },
      { from: 'slime1', to: 'chest1' },
      { from: 'slime1', to: 'slime2' },
      { from: 'cage', to: 'slime2' },
      { from: 'slime2', to: 'secret' },
      { from: 'slime2', to: 'goblin' },
      { from: 'goblin', to: 'boss' },
    ],
    goldenPath: ['start', 'slime1', 'slime2', 'goblin', 'boss'],
  },

  // LEVEL 2: Desert Ruins (Weapons, Start P=6)
  // +8 (14) -> Mummy 10 (24) -> Scarab 18 (42) -> Relic +12 (54) -> Boss 45 (99)
  {
    id: 2,
    name: 'Desert Ruins',
    subtitle: 'Claim blades to boost power!',
    bgKey: 'bg_desert_ruins',
    startPower: 6,
    startRoomId: 'start',
    bossRoomId: 'boss',
    clearBonusCoins: 50,
    biome: {
      topFill: '#fde68a',
      topStroke: '#78350f',
      topHighlight: '#fef9c3',
      sideLeft: '#d97706',
      sideRight: '#b45309',
      bridgeFill: '#fcd34d',
      iceFill: '#67e8f9',
      accent: '#f59e0b',
      fallbackBg: '#f6c278',
    },
    rooms: [
      { id: 'start', gx: 0, gy: 1, kind: 'start', label: 'Start' },
      { id: 'sword1', gx: 1, gy: 0, kind: 'weapon', label: 'Blade', sprite: 'prop_weapon_blade', power: 8 },
      { id: 'cage', gx: 0, gy: 2, kind: 'companion', label: 'Owl', sprite: 'prop_companion_cage' },
      { id: 'mummy', gx: 1, gy: 1, kind: 'enemy', label: 'Mummy', sprite: 'enemy_mummy', power: 10 },
      { id: 'chest1', gx: 2, gy: 2, kind: 'treasure', label: 'Chest', sprite: 'prop_treasure_chest', coins: 40, isTreasure: true },
      { id: 'scarab', gx: 2, gy: 1, kind: 'enemy', label: 'Orc Raider', sprite: 'enemy_orc', power: 18 },
      { id: 'sword2', gx: 3, gy: 0, kind: 'weapon', label: 'Relic Blade', sprite: 'prop_weapon_blade', power: 12 },
      { id: 'secret', gx: 3, gy: 2, kind: 'secret', label: 'Secret', sprite: 'prop_coin', coins: 60, secret: true },
      { id: 'boss', gx: 4, gy: 1, kind: 'boss', label: 'Sand Colossus', sprite: 'boss_sand_colossus', power: 45 },
    ],
    edges: [
      { from: 'start', to: 'sword1' },
      { from: 'start', to: 'mummy' },
      { from: 'start', to: 'cage' },
      { from: 'sword1', to: 'mummy' },
      { from: 'mummy', to: 'scarab' },
      { from: 'mummy', to: 'chest1' },
      { from: 'scarab', to: 'sword2' },
      { from: 'scarab', to: 'boss' },
      { from: 'scarab', to: 'secret' },
      { from: 'sword2', to: 'boss' },
    ],
    goldenPath: ['start', 'sword1', 'mummy', 'scarab', 'sword2', 'boss'],
  },

  // LEVEL 3: Skeleton Crypt (x2/x3 Boosts, Start P=4)
  // Skel 2 (6) -> x2 (12) -> Bat 10 (22) -> Bone Knight 20 (42) -> x3 (126) -> Boss 90 (216)
  {
    id: 3,
    name: 'Skeleton Crypt',
    subtitle: 'Multiply power with Runes!',
    bgKey: 'bg_skeleton_crypt',
    startPower: 4,
    startRoomId: 'start',
    bossRoomId: 'boss',
    clearBonusCoins: 60,
    biome: {
      topFill: '#94a3b8',
      topStroke: '#0f172a',
      topHighlight: '#cbd5e1',
      sideLeft: '#475569',
      sideRight: '#334155',
      bridgeFill: '#64748b',
      iceFill: '#38bdf8',
      accent: '#2dd4bf',
      fallbackBg: '#394f6e',
    },
    rooms: [
      { id: 'start', gx: 0, gy: 1, kind: 'start', label: 'Start' },
      { id: 'skel1', gx: 1, gy: 1, kind: 'enemy', label: 'Skeleton', sprite: 'enemy_skeleton', power: 2 },
      { id: 'cage', gx: 1, gy: 2, kind: 'companion', label: 'Owl', sprite: 'prop_companion_cage' },
      { id: 'boost1', gx: 1, gy: 0, kind: 'boost', label: 'x2 Rune', sprite: 'prop_boost_rune', mult: 2 },
      { id: 'bat', gx: 2, gy: 1, kind: 'enemy', label: 'Crypt Imp', sprite: 'enemy_imp', power: 10, tint: '#6366f1' },
      { id: 'chest1', gx: 2, gy: 2, kind: 'treasure', label: 'Chest', sprite: 'prop_treasure_chest', coins: 50, isTreasure: true },
      { id: 'bone', gx: 3, gy: 1, kind: 'enemy', label: 'Bone Knight', sprite: 'enemy_skeleton', power: 20, tint: '#06b6d4' },
      { id: 'boost2', gx: 3, gy: 0, kind: 'boost', label: 'x3 Rune', sprite: 'prop_boost_rune', mult: 3 },
      { id: 'secret', gx: 3, gy: 2, kind: 'secret', label: 'Secret', sprite: 'prop_coin', coins: 70, secret: true },
      { id: 'boss', gx: 4, gy: 1, kind: 'boss', label: 'Lich Warden', sprite: 'boss_lich', power: 90 },
    ],
    edges: [
      { from: 'start', to: 'skel1' },
      { from: 'skel1', to: 'boost1' },
      { from: 'skel1', to: 'cage' },
      { from: 'skel1', to: 'bat' },
      { from: 'boost1', to: 'bat' },
      { from: 'bat', to: 'chest1' },
      { from: 'bat', to: 'bone' },
      { from: 'bone', to: 'boost2' },
      { from: 'bone', to: 'secret' },
      { from: 'bone', to: 'boss' },
      { from: 'boost2', to: 'boss' },
    ],
    goldenPath: ['start', 'skel1', 'boost1', 'bat', 'bone', 'boost2', 'boss'],
  },

  // LEVEL 4: Jungle Temple (Traps, Start P=10)
  // +10 (20) -> Trap -4 (16) -> Serpent 8 (24) -> Brute 16 (40) -> Trap -6 (34) -> x2 (68) -> Boss 50 (118)
  {
    id: 4,
    name: 'Jungle Temple',
    subtitle: 'Watch out for spike traps!',
    bgKey: 'bg_jungle_temple',
    startPower: 10,
    startRoomId: 'start',
    bossRoomId: 'boss',
    clearBonusCoins: 65,
    biome: {
      topFill: '#bef264',
      topStroke: '#365314',
      topHighlight: '#ecfccb',
      sideLeft: '#a16207',
      sideRight: '#713f12',
      bridgeFill: '#d9f99d',
      iceFill: '#67e8f9',
      accent: '#84cc16',
      fallbackBg: '#78b06a',
    },
    rooms: [
      { id: 'start', gx: 0, gy: 1, kind: 'start', label: 'Start' },
      { id: 'sword1', gx: 0, gy: 0, kind: 'weapon', label: 'Idol Blade', sprite: 'prop_weapon_blade', power: 10 },
      { id: 'cage', gx: 0, gy: 2, kind: 'companion', label: 'Owl', sprite: 'prop_companion_cage' },
      { id: 'trap1', gx: 1, gy: 1, kind: 'trap', label: 'Spikes', sprite: 'prop_trap_spikes', power: 4 },
      { id: 'serpent', gx: 2, gy: 1, kind: 'enemy', label: 'Vine Goblin', sprite: 'enemy_goblin', power: 8 },
      { id: 'chest1', gx: 2, gy: 0, kind: 'treasure', label: 'Chest', sprite: 'prop_treasure_chest', coins: 55, isTreasure: true },
      { id: 'brute', gx: 2, gy: 2, kind: 'enemy', label: 'Jungle Orc', sprite: 'enemy_orc', power: 16 },
      { id: 'trap2', gx: 3, gy: 2, kind: 'trap', label: 'Spikes', sprite: 'prop_trap_spikes', power: 6 },
      { id: 'boost1', gx: 3, gy: 1, kind: 'boost', label: 'x2 Rune', sprite: 'prop_boost_rune', mult: 2 },
      { id: 'secret', gx: 3, gy: 0, kind: 'secret', label: 'Secret', sprite: 'prop_coin', coins: 80, secret: true },
      { id: 'boss', gx: 4, gy: 1, kind: 'boss', label: 'Temple Titan', sprite: 'boss_temple_titan', power: 50 },
    ],
    edges: [
      { from: 'start', to: 'sword1' },
      { from: 'start', to: 'cage' },
      { from: 'sword1', to: 'trap1' },
      { from: 'start', to: 'trap1' },
      { from: 'trap1', to: 'serpent' },
      { from: 'serpent', to: 'chest1' },
      { from: 'serpent', to: 'brute' },
      { from: 'brute', to: 'trap2' },
      { from: 'trap2', to: 'boost1' },
      { from: 'boost1', to: 'secret' },
      { from: 'boost1', to: 'boss' },
    ],
    goldenPath: ['start', 'sword1', 'trap1', 'serpent', 'brute', 'trap2', 'boost1', 'boss'],
  },

  // LEVEL 5: Frozen Cave (One-Way Ice, Start P=8)
  // Shard +6 (14) -> Frost Slime 12 (26) ==ice==> Yeti 20 (46) -> x2 (92) -> Boss 75 (167)
  {
    id: 5,
    name: 'Frozen Cave',
    subtitle: 'Ice paths slide only one way!',
    bgKey: 'bg_frozen_cave',
    startPower: 8,
    startRoomId: 'start',
    bossRoomId: 'boss',
    clearBonusCoins: 75,
    biome: {
      topFill: '#bae6fd',
      topStroke: '#0c4a6e',
      topHighlight: '#e0f2fe',
      sideLeft: '#38bdf8',
      sideRight: '#0284c7',
      bridgeFill: '#7dd3fc',
      iceFill: '#22d3ee',
      accent: '#38bdf8',
      fallbackBg: '#90cff2',
    },
    rooms: [
      { id: 'start', gx: 0, gy: 1, kind: 'start', label: 'Start' },
      { id: 'shard', gx: 1, gy: 0, kind: 'weapon', label: 'Ice Shard', sprite: 'prop_weapon_blade', power: 6 },
      { id: 'fslime', gx: 1, gy: 1, kind: 'enemy', label: 'Ice Wolf', sprite: 'enemy_ice_wolf', power: 12 },
      { id: 'cage', gx: 1, gy: 2, kind: 'companion', label: 'Owl', sprite: 'prop_companion_cage' },
      { id: 'yeti', gx: 2, gy: 1, kind: 'enemy', label: 'Frost Yeti', sprite: 'enemy_yeti', power: 20 },
      { id: 'chest1', gx: 2, gy: 2, kind: 'treasure', label: 'Chest', sprite: 'prop_treasure_chest', coins: 60, isTreasure: true },
      { id: 'boost1', gx: 3, gy: 1, kind: 'boost', label: 'x2 Rune', sprite: 'prop_boost_rune', mult: 2 },
      { id: 'secret', gx: 3, gy: 0, kind: 'secret', label: 'Secret', sprite: 'prop_coin', coins: 90, secret: true },
      { id: 'boss', gx: 4, gy: 1, kind: 'boss', label: 'Frost Wyrm', sprite: 'boss_dragon', power: 75 },
    ],
    edges: [
      { from: 'start', to: 'shard' },
      { from: 'start', to: 'fslime' },
      { from: 'shard', to: 'fslime' },
      { from: 'fslime', to: 'cage' },
      { from: 'fslime', to: 'yeti', oneWay: true },
      { from: 'yeti', to: 'chest1' },
      { from: 'yeti', to: 'boost1' },
      { from: 'boost1', to: 'secret' },
      { from: 'boost1', to: 'boss' },
    ],
    goldenPath: ['start', 'shard', 'fslime', 'yeti', 'boost1', 'boss'],
  },

  // LEVEL 6: Pirate Harbor (Locked Doors & Keys, Start P=10)
  // Crab 7 (17) -> Key#1 (+50c) -> Unlock #1 Cutlass +12 (29) -> Deckhand 22 (51) -> Key#2 -> Unlock #2 x2 (102) -> Boss 85 (187)
  {
    id: 6,
    name: 'Pirate Harbor',
    subtitle: 'Find keys to unlock golden gates!',
    bgKey: 'bg_pirate_harbor',
    startPower: 10,
    startRoomId: 'start',
    bossRoomId: 'boss',
    clearBonusCoins: 85,
    biome: {
      topFill: '#fde68a',
      topStroke: '#713f12',
      topHighlight: '#fef3c7',
      sideLeft: '#0e7490',
      sideRight: '#155e75',
      bridgeFill: '#d6a468',
      iceFill: '#22d3ee',
      accent: '#06b6d4',
      fallbackBg: '#52c5d8',
    },
    rooms: [
      { id: 'start', gx: 0, gy: 1, kind: 'start', label: 'Start' },
      { id: 'cage', gx: 0, gy: 2, kind: 'companion', label: 'Owl', sprite: 'prop_companion_cage' },
      { id: 'crab', gx: 1, gy: 1, kind: 'enemy', label: 'Harbor Slime', sprite: 'enemy_slime', power: 7, tint: '#fb7185' },
      { id: 'key1', gx: 1, gy: 0, kind: 'key', label: 'Key +50c', sprite: 'prop_small_key', grantsKey: true, coins: 50, isTreasure: true },
      { id: 'cutlass', gx: 2, gy: 1, kind: 'weapon', label: 'Cutlass', sprite: 'prop_weapon_blade', power: 12 },
      { id: 'secret', gx: 2, gy: 0, kind: 'secret', label: 'Secret', sprite: 'prop_coin', coins: 100, secret: true },
      { id: 'deck', gx: 2, gy: 2, kind: 'enemy', label: 'Deckhand', sprite: 'enemy_pirate', power: 22 },
      { id: 'chest1', gx: 1, gy: 2, kind: 'treasure', label: 'Chest', sprite: 'prop_treasure_chest', coins: 40, isTreasure: true },
      { id: 'key2', gx: 3, gy: 2, kind: 'key', label: 'Key #2', sprite: 'prop_small_key', grantsKey: true },
      { id: 'boost1', gx: 3, gy: 1, kind: 'boost', label: 'x2 Rune', sprite: 'prop_boost_rune', mult: 2 },
      { id: 'boss', gx: 4, gy: 1, kind: 'boss', label: 'Capt. Ironbeard', sprite: 'boss_pirate_captain', power: 85 },
    ],
    edges: [
      { from: 'start', to: 'cage' },
      { from: 'start', to: 'crab' },
      { from: 'crab', to: 'key1' },
      { from: 'crab', to: 'cutlass', requiresKey: true },
      { from: 'cutlass', to: 'secret' },
      { from: 'cutlass', to: 'deck' },
      { from: 'deck', to: 'chest1' },
      { from: 'deck', to: 'key2' },
      { from: 'deck', to: 'boost1', requiresKey: true },
      { from: 'key2', to: 'boost1', requiresKey: true },
      { from: 'boost1', to: 'boss' },
    ],
    goldenPath: ['start', 'crab', 'key1', 'crab', 'cutlass', 'deck', 'key2', 'boost1', 'boss'],
  },

  // LEVEL 7: Poison Swamp (Poison / Antidote, Start P=12)
  // Frog 8 (20) -> Poison (eff 10) -> Bog Slime 6 (raw 26, eff 13) -> Antidote (eff 26) -> Club +10 & +65c (36) -> Troll 30 (66) -> x2 (132) -> Boss Hydra 105 (237)
  {
    id: 7,
    name: 'Poison Swamp',
    subtitle: 'Poison halves power — find Antidote!',
    bgKey: 'bg_poison_swamp',
    startPower: 12,
    startRoomId: 'start',
    bossRoomId: 'boss',
    clearBonusCoins: 95,
    biome: {
      topFill: '#c4b5fd',
      topStroke: '#4c1d95',
      topHighlight: '#ede9fe',
      sideLeft: '#65a30d',
      sideRight: '#4d7c0f',
      bridgeFill: '#a3e635',
      iceFill: '#22d3ee',
      accent: '#a855f7',
      fallbackBg: '#9f9ad6',
    },
    rooms: [
      { id: 'start', gx: 0, gy: 1, kind: 'start', label: 'Start' },
      { id: 'cage', gx: 0, gy: 0, kind: 'companion', label: 'Owl', sprite: 'prop_companion_cage' },
      { id: 'frog', gx: 1, gy: 1, kind: 'enemy', label: 'Poison Spider', sprite: 'enemy_poison_spider', power: 8 },
      { id: 'poison', gx: 1, gy: 2, kind: 'poison', label: 'Poison Mist', sprite: 'prop_poison_cloud' },
      { id: 'bslime', gx: 2, gy: 2, kind: 'enemy', label: 'Bog Slime', sprite: 'enemy_slime', power: 6, tint: '#a855f7' },
      { id: 'antidote', gx: 2, gy: 1, kind: 'antidote', label: 'Antidote', sprite: 'prop_antidote_flask' },
      { id: 'club', gx: 2, gy: 0, kind: 'weapon', label: 'Club +65c', sprite: 'prop_weapon_blade', power: 10, coins: 65, isTreasure: true },
      { id: 'troll', gx: 3, gy: 1, kind: 'enemy', label: 'Swamp Troll', sprite: 'enemy_troll', power: 30 },
      { id: 'secret', gx: 3, gy: 0, kind: 'secret', label: 'Secret', sprite: 'prop_coin', coins: 110, secret: true },
      { id: 'boost1', gx: 3, gy: 2, kind: 'boost', label: 'x2 Rune', sprite: 'prop_boost_rune', mult: 2 },
      { id: 'boss', gx: 4, gy: 1, kind: 'boss', label: 'Swamp Hydra', sprite: 'boss_hydra', power: 105 },
    ],
    edges: [
      { from: 'start', to: 'cage' },
      { from: 'start', to: 'frog' },
      { from: 'frog', to: 'poison' },
      { from: 'poison', to: 'bslime' },
      { from: 'bslime', to: 'antidote' },
      { from: 'antidote', to: 'club' },
      { from: 'antidote', to: 'troll' },
      { from: 'club', to: 'troll' },
      { from: 'troll', to: 'secret' },
      { from: 'troll', to: 'boost1' },
      { from: 'boost1', to: 'boss' },
    ],
    goldenPath: ['start', 'frog', 'poison', 'bslime', 'antidote', 'club', 'troll', 'boost1', 'boss'],
  },

  // LEVEL 8: Sky Towers (Portals, Start P=10)
  // Sprite 6 (16) -> Portal A -> Sky Blade +14 (30) -> Storm Imp 24 (54) -> Portal B -> Trap -6 (48) -> x2 (96) -> Boss 90 (186)
  {
    id: 8,
    name: 'Sky Towers',
    subtitle: 'Leap through arcane warp portals!',
    bgKey: 'bg_sky_towers',
    startPower: 10,
    startRoomId: 'start',
    bossRoomId: 'boss',
    clearBonusCoins: 105,
    biome: {
      topFill: '#fef3c7',
      topStroke: '#0369a1',
      topHighlight: '#ffffff',
      sideLeft: '#60a5fa',
      sideRight: '#3b82f6',
      bridgeFill: '#fde68a',
      iceFill: '#22d3ee',
      accent: '#38bdf8',
      fallbackBg: '#5cc3f4',
    },
    rooms: [
      // Island 1
      { id: 'start', gx: 0, gy: 1, kind: 'start', label: 'Start' },
      { id: 'cage', gx: 0, gy: 2, kind: 'companion', label: 'Owl', sprite: 'prop_companion_cage' },
      { id: 'sprite', gx: 0, gy: 0, kind: 'enemy', label: 'Wind Sprite', sprite: 'enemy_imp', power: 6, tint: '#38bdf8' },
      { id: 'pA1', gx: 1, gy: 0, kind: 'portal', label: 'Portal A', sprite: 'prop_portal_vortex', portalTo: 'pA2', portalTag: 'A' },
      // Island 2
      { id: 'pA2', gx: 2, gy: 0, kind: 'portal', label: 'Portal A', sprite: 'prop_portal_vortex', portalTo: 'pA1', portalTag: 'A' },
      { id: 'blade', gx: 2, gy: 1, kind: 'weapon', label: 'Sky Blade', sprite: 'prop_weapon_blade', power: 14 },
      { id: 'chest1', gx: 1, gy: 2, kind: 'treasure', label: 'Chest', sprite: 'prop_treasure_chest', coins: 75, isTreasure: true },
      { id: 'imp', gx: 2, gy: 2, kind: 'enemy', label: 'Storm Imp', sprite: 'enemy_imp', power: 24 },
      { id: 'pB1', gx: 3, gy: 2, kind: 'portal', label: 'Portal B', sprite: 'prop_portal_vortex', portalTo: 'pB2', portalTag: 'B' },
      // Island 3
      { id: 'pB2', gx: 3, gy: 0, kind: 'portal', label: 'Portal B', sprite: 'prop_portal_vortex', portalTo: 'pB1', portalTag: 'B' },
      { id: 'trap', gx: 4, gy: 0, kind: 'trap', label: 'Gust Trap', sprite: 'prop_trap_spikes', power: 6 },
      { id: 'boost1', gx: 4, gy: 1, kind: 'boost', label: 'x2 Rune', sprite: 'prop_boost_rune', mult: 2 },
      { id: 'secret', gx: 3, gy: 1, kind: 'secret', label: 'Secret', sprite: 'prop_coin', coins: 120, secret: true },
      { id: 'boss', gx: 4, gy: 2, kind: 'boss', label: 'Cloud Titan', sprite: 'boss_cloud_titan', power: 90 },
    ],
    edges: [
      { from: 'start', to: 'cage' },
      { from: 'start', to: 'sprite' },
      { from: 'sprite', to: 'pA1' },
      { from: 'pA1', to: 'pA2', portal: true },
      { from: 'pA2', to: 'blade' },
      { from: 'blade', to: 'imp' },
      { from: 'imp', to: 'chest1' },
      { from: 'imp', to: 'pB1' },
      { from: 'pB1', to: 'pB2', portal: true },
      { from: 'pB2', to: 'trap' },
      { from: 'trap', to: 'boost1' },
      { from: 'boost1', to: 'secret' },
      { from: 'boost1', to: 'boss' },
    ],
    goldenPath: ['start', 'sprite', 'pA1', 'pA2', 'blade', 'imp', 'pB1', 'pB2', 'trap', 'boost1', 'boss'],
  },

  // LEVEL 9: Lava Fortress (Collapsing Floors, Start P=14)
  // Branch (+80c & Key) -> Back to Start -> Collapsing Magma Imp 10 (24) -> Ember Sword +16 (40) -> Collapsing Lava Guard 28 (68) -> Unlock x3 (204) -> Boss 150 (354)
  {
    id: 9,
    name: 'Lava Fortress',
    subtitle: 'Cracked tiles collapse after leaving!',
    bgKey: 'bg_lava_fortress',
    startPower: 14,
    startRoomId: 'start',
    bossRoomId: 'boss',
    clearBonusCoins: 115,
    biome: {
      topFill: '#fdba74',
      topStroke: '#7c2d12',
      topHighlight: '#ffedd5',
      sideLeft: '#7c2d12',
      sideRight: '#451a03',
      bridgeFill: '#fb923c',
      iceFill: '#22d3ee',
      accent: '#f97316',
      fallbackBg: '#7a4540',
    },
    rooms: [
      { id: 'start', gx: 0, gy: 1, kind: 'start', label: 'Start' },
      { id: 'branch', gx: 0, gy: 0, kind: 'key', label: 'Key +80c', sprite: 'prop_small_key', grantsKey: true, coins: 80, isTreasure: true },
      { id: 'cage', gx: 0, gy: 2, kind: 'companion', label: 'Owl', sprite: 'prop_companion_cage' },
      { id: 'mimp', gx: 1, gy: 1, kind: 'enemy', label: 'Magma Imp', sprite: 'enemy_imp', power: 10, collapsing: true },
      { id: 'esword', gx: 2, gy: 1, kind: 'weapon', label: 'Ember Sword', sprite: 'prop_weapon_blade', power: 16 },
      { id: 'secret', gx: 2, gy: 0, kind: 'secret', label: 'Secret', sprite: 'prop_coin', coins: 130, secret: true },
      { id: 'lhound', gx: 2, gy: 2, kind: 'enemy', label: 'Fire Demon', sprite: 'enemy_fire_demon', power: 28, collapsing: true },
      { id: 'boost1', gx: 3, gy: 2, kind: 'boost', label: 'x3 Rune', sprite: 'prop_boost_rune', mult: 3 },
      { id: 'boss', gx: 4, gy: 1, kind: 'boss', label: 'Obsidian Colossus', sprite: 'boss_obsidian_colossus', power: 150 },
    ],
    edges: [
      { from: 'start', to: 'branch' },
      { from: 'start', to: 'cage' },
      { from: 'start', to: 'mimp' },
      { from: 'mimp', to: 'esword' },
      { from: 'esword', to: 'secret' },
      { from: 'esword', to: 'lhound' },
      { from: 'lhound', to: 'boost1', requiresKey: true },
      { from: 'boost1', to: 'boss' },
    ],
    goldenPath: ['start', 'branch', 'start', 'mimp', 'esword', 'lhound', 'boost1', 'boss'],
  },

  // LEVEL 10: Dark Throne (All Mechanics + 3-Phase Boss, Start P=16)
  // Star Blade +14 (30) -> Poison + Dark Slime 12 (eff 15>12, raw 42) -> Antidote +90c (eff 42) -> Ice+Collapsing Shadow Knight 40 (+Key, raw 82)
  // -> Portal A -> Locked Trap -12 (70) -> x2 (140) -> Ember Guard 60 (+100c, 200) -> x2 (400)
  // -> 3-Phase Shadow Monarch (180 -> 580, 360 -> 940, 850 -> 1790 VICTORY!)
  {
    id: 10,
    name: 'Dark Throne',
    subtitle: 'All perils converge — defeat 3 phases!',
    bgKey: 'bg_dark_throne',
    startPower: 16,
    startRoomId: 'start',
    bossRoomId: 'boss',
    clearBonusCoins: 200,
    biome: {
      topFill: '#ddd6fe',
      topStroke: '#3b0764',
      topHighlight: '#f5f3ff',
      sideLeft: '#4c1d95',
      sideRight: '#2e1065',
      bridgeFill: '#a78bfa',
      iceFill: '#22d3ee',
      accent: '#e879f9',
      fallbackBg: '#3b2e75',
    },
    rooms: [
      // Outer Citadel
      { id: 'start', gx: 0, gy: 1, kind: 'start', label: 'Start' },
      { id: 'cage', gx: 0, gy: 2, kind: 'companion', label: 'Owl', sprite: 'prop_companion_cage' },
      { id: 'sblade', gx: 0, gy: 0, kind: 'weapon', label: 'Star Blade', sprite: 'prop_weapon_blade', power: 14 },
      { id: 'pslime', gx: 1, gy: 0, kind: 'poison_enemy', label: 'Venom Spider', sprite: 'enemy_poison_spider', power: 12 },
      { id: 'antidote', gx: 1, gy: 1, kind: 'antidote', label: 'Antidote +90c', sprite: 'prop_antidote_flask', coins: 90, isTreasure: true },
      { id: 'sknight', gx: 1, gy: 2, kind: 'enemy', label: 'Shadow Knight', sprite: 'enemy_shadow_knight', power: 40, grantsKey: true, collapsing: true },
      { id: 'pA1', gx: 2, gy: 2, kind: 'portal', label: 'Portal A', sprite: 'prop_portal_vortex', portalTo: 'pA2', portalTag: 'A' },
      // Throne Sanctum
      { id: 'pA2', gx: 2, gy: 0, kind: 'portal', label: 'Portal A', sprite: 'prop_portal_vortex', portalTo: 'pA1', portalTag: 'A' },
      { id: 'trap', gx: 3, gy: 0, kind: 'trap', label: 'Dark Spikes', sprite: 'prop_trap_spikes', power: 12 },
      { id: 'boost1', gx: 3, gy: 1, kind: 'boost', label: 'x2 Rune', sprite: 'prop_boost_rune', mult: 2 },
      { id: 'eguard', gx: 3, gy: 2, kind: 'enemy', label: 'Ember Demon', sprite: 'enemy_fire_demon', power: 60, coins: 100, isTreasure: true },
      { id: 'secret', gx: 2, gy: 1, kind: 'secret', label: 'Secret', sprite: 'prop_coin', coins: 200, secret: true },
      { id: 'boost2', gx: 4, gy: 2, kind: 'boost', label: 'x2 Rune', sprite: 'prop_boost_rune', mult: 2 },
      {
        id: 'boss',
        gx: 4,
        gy: 1,
        kind: 'boss',
        label: 'Shadow Monarch',
        sprite: 'boss_shadow_monarch',
        power: 180,
        phases: [
          { name: 'Phase I', power: 180 },
          { name: 'Phase II', power: 360 },
          { name: 'Phase III', power: 850 },
        ],
      },
    ],
    edges: [
      { from: 'start', to: 'cage' },
      { from: 'start', to: 'sblade' },
      { from: 'sblade', to: 'pslime' },
      { from: 'pslime', to: 'antidote' },
      { from: 'antidote', to: 'sknight', oneWay: true },
      { from: 'sknight', to: 'pA1' },
      { from: 'pA1', to: 'pA2', portal: true },
      { from: 'pA2', to: 'trap', requiresKey: true },
      { from: 'trap', to: 'boost1' },
      { from: 'boost1', to: 'eguard' },
      { from: 'eguard', to: 'secret' },
      { from: 'eguard', to: 'boost2' },
      { from: 'boost2', to: 'boss' },
    ],
    goldenPath: [
      'start',
      'sblade',
      'pslime',
      'antidote',
      'sknight',
      'pA1',
      'pA2',
      'trap',
      'boost1',
      'eguard',
      'boost2',
      'boss',
    ],
  },
];

export function getEffectivePower(rawPower: number, isPoisoned: boolean): number {
  return isPoisoned ? Math.max(1, Math.floor(rawPower / 2)) : rawPower;
}

/**
 * Runtime deterministic solver check verifying each level's goldenPath
 * mathematically defeats the boss (including multi-phase bosses).
 */
export function verifyLevelSolvability(level: LevelDef): {
  ok: boolean;
  finalPower: number;
  error?: string;
} {
  let rawPower = level.startPower;
  let isPoisoned = false;
  let keys = 0;
  const cleared = new Set<string>([level.startRoomId]);
  const collapsed = new Set<string>();
  const unlockedEdges = new Set<string>();
  const roomMap = new Map(level.rooms.map((r) => [r.id, r]));

  const edgeKey = (a: string, b: string) => [a, b].sort().join('::');

  for (let i = 1; i < level.goldenPath.length; i++) {
    const prevId = level.goldenPath[i - 1];
    const nextId = level.goldenPath[i];
    const prevRoom = roomMap.get(prevId);
    const room = roomMap.get(nextId);
    if (!prevRoom || !room) {
      return { ok: false, finalPower: rawPower, error: `Missing room ${nextId}` };
    }
    if (collapsed.has(nextId)) {
      return { ok: false, finalPower: rawPower, error: `Room ${nextId} collapsed` };
    }
    const edge = level.edges.find(
      (e) => (e.from === prevId && e.to === nextId) || (!e.oneWay && e.from === nextId && e.to === prevId),
    );
    if (!edge) {
      return { ok: false, finalPower: rawPower, error: `No edge ${prevId} -> ${nextId}` };
    }
    if (edge.requiresKey && !unlockedEdges.has(edgeKey(prevId, nextId))) {
      if (keys <= 0) {
        return { ok: false, finalPower: rawPower, error: `Need key for ${prevId} -> ${nextId}` };
      }
      keys -= 1;
      unlockedEdges.add(edgeKey(prevId, nextId));
    }

    if (prevRoom.collapsing && prevId !== nextId) {
      collapsed.add(prevId);
    }

    if (!cleared.has(nextId)) {
      if (room.kind === 'weapon') {
        rawPower += room.power ?? 0;
      } else if (room.kind === 'boost') {
        rawPower *= room.mult ?? 2;
      } else if (room.kind === 'trap') {
        rawPower = Math.max(1, rawPower - (room.power ?? 0));
      } else if (room.kind === 'poison') {
        isPoisoned = true;
      } else if (room.kind === 'antidote') {
        isPoisoned = false;
      } else if (room.kind === 'poison_enemy') {
        isPoisoned = true;
        const eff = getEffectivePower(rawPower, isPoisoned);
        const enemyP = room.power ?? 0;
        if (eff <= enemyP) {
          return { ok: false, finalPower: rawPower, error: `Lost at poison_enemy ${nextId} (${eff} <= ${enemyP})` };
        }
        rawPower += enemyP;
      } else if (room.kind === 'enemy') {
        const eff = getEffectivePower(rawPower, isPoisoned);
        const enemyP = room.power ?? 0;
        if (eff <= enemyP) {
          return { ok: false, finalPower: rawPower, error: `Lost at ${nextId} (${eff} <= ${enemyP})` };
        }
        rawPower += enemyP;
      } else if (room.kind === 'boss') {
        const phases = room.phases ?? [{ name: 'Boss', power: room.power ?? 0 }];
        for (const p of phases) {
          const eff = getEffectivePower(rawPower, isPoisoned);
          if (eff <= p.power) {
            return { ok: false, finalPower: rawPower, error: `Lost at boss ${p.name} (${eff} <= ${p.power})` };
          }
          rawPower += p.power;
        }
      }
      if (room.grantsKey) keys += 1;
      cleared.add(nextId);
    }
  }
  return { ok: cleared.has(level.bossRoomId), finalPower: rawPower };
}

export function verifyAllLevels(): boolean {
  let allOk = true;
  for (const level of LEVELS) {
    const res = verifyLevelSolvability(level);
    if (!res.ok) {
      allOk = false;
      console.error(`[LevelVerifier] Level ${level.id} (${level.name}) FAILED:`, res.error);
    }
  }
  return allOk;
}
