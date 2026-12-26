import { SpriteActionConfig, SpriteRenderer } from './SpriteRenderer';

export const ASSETS_MANIFEST: Record<string, string> = {
  // Backgrounds (10 Biomes)
  bg_green_castle: 'assets/images/bg_green_castle.png',
  bg_desert_ruins: 'assets/images/bg_desert_ruins.png',
  bg_skeleton_crypt: 'assets/images/bg_skeleton_crypt.png',
  bg_jungle_temple: 'assets/images/bg_jungle_temple.png',
  bg_frozen_cave: 'assets/images/bg_frozen_cave.png',
  bg_pirate_harbor: 'assets/images/bg_pirate_harbor.png',
  bg_poison_swamp: 'assets/images/bg_poison_swamp.png',
  bg_sky_towers: 'assets/images/bg_sky_towers.png',
  bg_lava_fortress: 'assets/images/bg_lava_fortress.png',
  bg_dark_throne: 'assets/images/bg_dark_throne.png',

  // Hero Tiers (4 Armor Tiers)
  hero_tier1_idle: 'assets/images/hero_tier1_idle.png',
  hero_tier1_attack: 'assets/images/hero_tier1_attack.png',
  hero_tier1_walk_n: 'assets/images/hero_tier1_walk_n.png',
  hero_tier1_walk_ne: 'assets/images/hero_tier1_walk_ne.png',
  hero_tier1_walk_e: 'assets/images/hero_tier1_walk_e.png',
  hero_tier1_walk_se: 'assets/images/hero_tier1_walk_se.png',
  hero_tier1_walk_s: 'assets/images/hero_tier1_walk_s.png',
  hero_tier1_walk_sw: 'assets/images/hero_tier1_walk_sw.png',
  hero_tier1_walk_w: 'assets/images/hero_tier1_walk_w.png',
  hero_tier1_walk_nw: 'assets/images/hero_tier1_walk_nw.png',
  hero_tier2_idle: 'assets/images/hero_tier2_idle.png',
  hero_tier2_attack: 'assets/images/hero_tier2_attack.png',
  hero_tier3_idle: 'assets/images/hero_tier3_idle.png',
  hero_tier3_attack: 'assets/images/hero_tier3_attack.png',
  hero_tier4_idle: 'assets/images/hero_tier4_idle.png',
  hero_tier4_attack: 'assets/images/hero_tier4_attack.png',

  // Companion
  companion_owl_idle: 'assets/images/companion_owl_idle.png',
  companion_owl_other: 'assets/images/companion_owl_other.png',

  // Enemies — ALL with IDLE (or QUAD_IDLE), ATTACK, HURT, DEATH
  enemy_slime_idle: 'assets/images/enemy_slime_idle.png',
  enemy_slime_attack: 'assets/images/enemy_slime_attack.png',
  enemy_slime_hurt: 'assets/images/enemy_slime_hurt.png',
  enemy_slime_death: 'assets/images/enemy_slime_death.png',

  enemy_goblin_idle: 'assets/images/enemy_goblin_idle.png',
  enemy_goblin_attack: 'assets/images/enemy_goblin_attack.png',
  enemy_goblin_hurt: 'assets/images/enemy_goblin_hurt.png',
  enemy_goblin_death: 'assets/images/enemy_goblin_death.png',

  enemy_mummy_idle: 'assets/images/enemy_mummy_idle.png',
  enemy_mummy_attack: 'assets/images/enemy_mummy_attack.png',
  enemy_mummy_hurt: 'assets/images/enemy_mummy_hurt.png',
  enemy_mummy_death: 'assets/images/enemy_mummy_death.png',

  enemy_skeleton_idle: 'assets/images/enemy_skeleton_idle.png',
  enemy_skeleton_attack: 'assets/images/enemy_skeleton_attack.png',
  enemy_skeleton_hurt: 'assets/images/enemy_skeleton_hurt.png',
  enemy_skeleton_death: 'assets/images/enemy_skeleton_death.png',

  enemy_orc_idle: 'assets/images/enemy_orc_idle.png',
  enemy_orc_attack: 'assets/images/enemy_orc_attack.png',
  enemy_orc_hurt: 'assets/images/enemy_orc_hurt.png',
  enemy_orc_death: 'assets/images/enemy_orc_death.png',

  enemy_troll_idle: 'assets/images/enemy_troll_idle.png',
  enemy_troll_attack: 'assets/images/enemy_troll_attack.png',
  enemy_troll_hurt: 'assets/images/enemy_troll_hurt.png',
  enemy_troll_death: 'assets/images/enemy_troll_death.png',

  enemy_ice_wolf_quad_idle: 'assets/images/enemy_ice_wolf_quad_idle.png',
  enemy_ice_wolf_attack: 'assets/images/enemy_ice_wolf_attack.png',
  enemy_ice_wolf_hurt: 'assets/images/enemy_ice_wolf_hurt.png',
  enemy_ice_wolf_death: 'assets/images/enemy_ice_wolf_death.png',

  enemy_yeti_idle: 'assets/images/enemy_yeti_idle.png',
  enemy_yeti_attack: 'assets/images/enemy_yeti_attack.png',
  enemy_yeti_hurt: 'assets/images/enemy_yeti_hurt.png',
  enemy_yeti_death: 'assets/images/enemy_yeti_death.png',

  enemy_pirate_idle: 'assets/images/enemy_pirate_idle.png',
  enemy_pirate_attack: 'assets/images/enemy_pirate_attack.png',
  enemy_pirate_hurt: 'assets/images/enemy_pirate_hurt.png',
  enemy_pirate_death: 'assets/images/enemy_pirate_death.png',

  enemy_poison_spider_idle: 'assets/images/enemy_poison_spider_idle.png',
  enemy_poison_spider_attack: 'assets/images/enemy_poison_spider_attack.png',
  enemy_poison_spider_hurt: 'assets/images/enemy_poison_spider_hurt.png',
  enemy_poison_spider_death: 'assets/images/enemy_poison_spider_death.png',

  enemy_imp_idle: 'assets/images/enemy_imp_idle.png',
  enemy_imp_attack: 'assets/images/enemy_imp_attack.png',
  enemy_imp_hurt: 'assets/images/enemy_imp_hurt.png',
  enemy_imp_death: 'assets/images/enemy_imp_death.png',

  enemy_fire_demon_idle: 'assets/images/enemy_fire_demon_idle.png',
  enemy_fire_demon_attack: 'assets/images/enemy_fire_demon_attack.png',
  enemy_fire_demon_hurt: 'assets/images/enemy_fire_demon_hurt.png',
  enemy_fire_demon_death: 'assets/images/enemy_fire_demon_death.png',

  enemy_shadow_knight_idle: 'assets/images/enemy_shadow_knight_idle.png',
  enemy_shadow_knight_attack: 'assets/images/enemy_shadow_knight_attack.png',
  enemy_shadow_knight_hurt: 'assets/images/enemy_shadow_knight_hurt.png',
  enemy_shadow_knight_death: 'assets/images/enemy_shadow_knight_death.png',

  // 10 Unique Bosses (1 per level) — ALL with IDLE, ATTACK, HURT, DEATH
  boss_golem_idle: 'assets/images/boss_golem_idle.png',
  boss_golem_attack: 'assets/images/boss_golem_attack.png',
  boss_golem_hurt: 'assets/images/boss_golem_hurt.png',
  boss_golem_death: 'assets/images/boss_golem_death.png',

  boss_sand_colossus_idle: 'assets/images/boss_sand_colossus_idle.png',
  boss_sand_colossus_attack: 'assets/images/boss_sand_colossus_attack.png',
  boss_sand_colossus_hurt: 'assets/images/boss_sand_colossus_hurt.png',
  boss_sand_colossus_death: 'assets/images/boss_sand_colossus_death.png',

  boss_lich_idle: 'assets/images/boss_lich_idle.png',
  boss_lich_attack: 'assets/images/boss_lich_attack.png',
  boss_lich_hurt: 'assets/images/boss_lich_hurt.png',
  boss_lich_death: 'assets/images/boss_lich_death.png',

  boss_temple_titan_idle: 'assets/images/boss_temple_titan_idle.png',
  boss_temple_titan_attack: 'assets/images/boss_temple_titan_attack.png',
  boss_temple_titan_hurt: 'assets/images/boss_temple_titan_hurt.png',
  boss_temple_titan_death: 'assets/images/boss_temple_titan_death.png',

  boss_dragon_idle: 'assets/images/boss_dragon_idle.png',
  boss_dragon_attack: 'assets/images/boss_dragon_attack.png',
  boss_dragon_hurt: 'assets/images/boss_dragon_hurt.png',
  boss_dragon_death: 'assets/images/boss_dragon_death.png',

  boss_pirate_captain_idle: 'assets/images/boss_pirate_captain_idle.png',
  boss_pirate_captain_attack: 'assets/images/boss_pirate_captain_attack.png',
  boss_pirate_captain_hurt: 'assets/images/boss_pirate_captain_hurt.png',
  boss_pirate_captain_death: 'assets/images/boss_pirate_captain_death.png',

  boss_hydra_idle: 'assets/images/boss_hydra_idle.png',
  boss_hydra_attack: 'assets/images/boss_hydra_attack.png',
  boss_hydra_hurt: 'assets/images/boss_hydra_hurt.png',
  boss_hydra_death: 'assets/images/boss_hydra_death.png',

  boss_cloud_titan_idle: 'assets/images/boss_cloud_titan_idle.png',
  boss_cloud_titan_attack: 'assets/images/boss_cloud_titan_attack.png',
  boss_cloud_titan_hurt: 'assets/images/boss_cloud_titan_hurt.png',
  boss_cloud_titan_death: 'assets/images/boss_cloud_titan_death.png',

  boss_obsidian_colossus_idle: 'assets/images/boss_obsidian_colossus_idle.png',
  boss_obsidian_colossus_attack: 'assets/images/boss_obsidian_colossus_attack.png',
  boss_obsidian_colossus_hurt: 'assets/images/boss_obsidian_colossus_hurt.png',
  boss_obsidian_colossus_death: 'assets/images/boss_obsidian_colossus_death.png',

  boss_shadow_monarch_idle: 'assets/images/boss_shadow_monarch_idle.png',
  boss_shadow_monarch_attack: 'assets/images/boss_shadow_monarch_attack.png',
  boss_shadow_monarch_hurt: 'assets/images/boss_shadow_monarch_hurt.png',
  boss_shadow_monarch_death: 'assets/images/boss_shadow_monarch_death.png',

  // Props
  prop_weapon_blade_idle: 'assets/images/prop_weapon_blade_idle.png',
  prop_weapon_blade_other: 'assets/images/prop_weapon_blade_other.png',
  prop_boost_rune_idle: 'assets/images/prop_boost_rune_idle.png',
  prop_boost_rune_other: 'assets/images/prop_boost_rune_other.png',
  prop_treasure_chest_idle: 'assets/images/prop_treasure_chest_idle.png',
  prop_treasure_chest_other: 'assets/images/prop_treasure_chest_other.png',
  prop_small_key_idle: 'assets/images/prop_small_key_idle.png',
  prop_small_key_other: 'assets/images/prop_small_key_other.png',
  prop_boss_key_idle: 'assets/images/prop_boss_key_idle.png',
  prop_boss_key_other: 'assets/images/prop_boss_key_other.png',
  prop_trap_spikes_idle: 'assets/images/prop_trap_spikes_idle.png',
  prop_trap_spikes_other: 'assets/images/prop_trap_spikes_other.png',
  prop_poison_cloud_idle: 'assets/images/prop_poison_cloud_idle.png',
  prop_poison_cloud_other: 'assets/images/prop_poison_cloud_other.png',
  prop_antidote_flask_idle: 'assets/images/prop_antidote_flask_idle.png',
  prop_antidote_flask_other: 'assets/images/prop_antidote_flask_other.png',
  prop_portal_vortex_idle: 'assets/images/prop_portal_vortex_idle.png',
  prop_portal_vortex_other: 'assets/images/prop_portal_vortex_other.png',
  prop_companion_cage_idle: 'assets/images/prop_companion_cage_idle.png',
  prop_companion_cage_other: 'assets/images/prop_companion_cage_other.png',
  prop_coin_idle: 'assets/images/prop_coin_idle.png',
  prop_coin_other: 'assets/images/prop_coin_other.png',
};

const mkCfg = (
  imageUrl: string,
  fps: number,
  x: number,
  y: number,
  width: number,
  height: number,
  anchor: 'grounded' | 'center',
  loop = true,
): SpriteActionConfig => ({
  imageUrl,
  totalFrames: 16,
  frameWidth: 512,
  frameHeight: 512,
  fps,
  loop,
  contentBox: { x, y, width, height },
  anchor,
});

export type SpriteId =
  | 'hero_tier1'
  | 'hero_tier2'
  | 'hero_tier3'
  | 'hero_tier4'
  | 'companion_owl'
  | 'enemy_slime'
  | 'enemy_goblin'
  | 'enemy_mummy'
  | 'enemy_skeleton'
  | 'enemy_orc'
  | 'enemy_troll'
  | 'enemy_ice_wolf'
  | 'enemy_yeti'
  | 'enemy_pirate'
  | 'enemy_poison_spider'
  | 'enemy_imp'
  | 'enemy_fire_demon'
  | 'enemy_shadow_knight'
  | 'boss_golem'
  | 'boss_sand_colossus'
  | 'boss_lich'
  | 'boss_temple_titan'
  | 'boss_dragon'
  | 'boss_pirate_captain'
  | 'boss_hydra'
  | 'boss_cloud_titan'
  | 'boss_obsidian_colossus'
  | 'boss_shadow_monarch'
  | 'prop_weapon_blade'
  | 'prop_boost_rune'
  | 'prop_treasure_chest'
  | 'prop_small_key'
  | 'prop_boss_key'
  | 'prop_trap_spikes'
  | 'prop_poison_cloud'
  | 'prop_antidote_flask'
  | 'prop_portal_vortex'
  | 'prop_companion_cage'
  | 'prop_coin';

export const SPRITE_CONFIGS: Record<
  SpriteId,
  Record<string, SpriteActionConfig>
> = {
  // Exact contentBox & anchor values extracted from read_assets_metadata
  hero_tier1: {
    idle: mkCfg('hero_tier1_idle', 8, 151, 69, 235, 403, 'grounded'),
    attack: mkCfg('hero_tier1_attack', 24, 64, 70, 355, 402, 'grounded', false),
    walk_n: mkCfg('hero_tier1_walk_n', 14, 160, 73, 209, 399, 'grounded'),
    walk_ne: mkCfg('hero_tier1_walk_ne', 14, 166, 69, 204, 403, 'grounded'),
    walk_e: mkCfg('hero_tier1_walk_e', 14, 161, 69, 190, 403, 'grounded'),
    walk_se: mkCfg('hero_tier1_walk_se', 14, 149, 72, 226, 400, 'grounded'),
    walk_s: mkCfg('hero_tier1_walk_s', 14, 160, 61, 194, 411, 'grounded'),
    walk_sw: mkCfg('hero_tier1_walk_sw', 14, 137, 72, 226, 400, 'grounded'),
    walk_w: mkCfg('hero_tier1_walk_w', 14, 161, 69, 190, 403, 'grounded'),
    walk_nw: mkCfg('hero_tier1_walk_nw', 14, 142, 69, 204, 403, 'grounded'),
  },
  hero_tier2: {
    idle: mkCfg('hero_tier2_idle', 8, 133, 40, 266, 416, 'center'),
    attack: mkCfg('hero_tier2_attack', 24, 80, 40, 350, 425, 'grounded', false),
  },
  hero_tier3: {
    idle: mkCfg('hero_tier3_idle', 8, 126, 40, 294, 424, 'grounded'),
    attack: mkCfg('hero_tier3_attack', 24, 61, 44, 378, 428, 'grounded', false),
  },
  hero_tier4: {
    idle: mkCfg('hero_tier4_idle', 8, 101, 40, 284, 425, 'grounded'),
    attack: mkCfg('hero_tier4_attack', 24, 50, 41, 397, 431, 'grounded', false),
  },
  companion_owl: {
    idle: mkCfg('companion_owl_idle', 9, 40, 111, 428, 296, 'center'),
    other: mkCfg('companion_owl_other', 10, 40, 111, 428, 296, 'center'),
  },

  // --- MONSTERS (IDLE / QUAD_IDLE, ATTACK, HURT, DEATH) ---
  enemy_slime: {
    idle: mkCfg('enemy_slime_idle', 8, 41, 115, 431, 354, 'grounded'),
    attack: mkCfg('enemy_slime_attack', 24, 40, 264, 369, 206, 'grounded', false),
    hurt: mkCfg('enemy_slime_hurt', 32, 55, 263, 417, 207, 'grounded', false),
    death: mkCfg('enemy_slime_death', 48, 43, 306, 429, 164, 'grounded', false),
  },
  enemy_goblin: {
    idle: mkCfg('enemy_goblin_idle', 8, 140, 38, 235, 431, 'grounded'),
    attack: mkCfg('enemy_goblin_attack', 24, 40, 49, 414, 420, 'grounded', false),
    hurt: mkCfg('enemy_goblin_hurt', 32, 104, 38, 330, 432, 'grounded', false),
    death: mkCfg('enemy_goblin_death', 48, 87, 57, 385, 414, 'grounded', false),
  },
  enemy_mummy: {
    idle: mkCfg('enemy_mummy_idle', 8, 105, 38, 308, 431, 'grounded'),
    attack: mkCfg('enemy_mummy_attack', 24, 43, 38, 375, 432, 'grounded', false),
    hurt: mkCfg('enemy_mummy_hurt', 32, 93, 38, 361, 431, 'grounded', false),
    death: mkCfg('enemy_mummy_death', 48, 90, 38, 353, 432, 'grounded', false),
  },
  enemy_skeleton: {
    idle: mkCfg('enemy_skeleton_idle', 8, 125, 38, 240, 431, 'grounded'),
    attack: mkCfg('enemy_skeleton_attack', 24, 69, 38, 364, 431, 'grounded', false),
    hurt: mkCfg('enemy_skeleton_hurt', 32, 116, 38, 332, 431, 'grounded', false),
    death: mkCfg('enemy_skeleton_death', 48, 89, 38, 310, 432, 'grounded', false),
  },
  enemy_orc: {
    idle: mkCfg('enemy_orc_idle', 8, 110, 38, 301, 431, 'grounded'),
    attack: mkCfg('enemy_orc_attack', 24, 40, 69, 405, 401, 'grounded', false),
    hurt: mkCfg('enemy_orc_hurt', 32, 82, 38, 382, 431, 'grounded', false),
    death: mkCfg('enemy_orc_death', 48, 99, 38, 317, 432, 'grounded', false),
  },
  enemy_troll: {
    idle: mkCfg('enemy_troll_idle', 8, 40, 68, 429, 401, 'grounded'),
    attack: mkCfg('enemy_troll_attack', 24, 40, 195, 376, 275, 'grounded', false),
    hurt: mkCfg('enemy_troll_hurt', 32, 40, 107, 381, 362, 'grounded', false),
    death: mkCfg('enemy_troll_death', 48, 47, 186, 425, 284, 'grounded', false),
  },
  enemy_ice_wolf: {
    // Quadruped uses QUAD_IDLE strip (aliased to both idle & quad_idle)
    idle: mkCfg('enemy_ice_wolf_quad_idle', 8, 94, 63, 378, 391, 'center'),
    quad_idle: mkCfg('enemy_ice_wolf_quad_idle', 8, 94, 63, 378, 391, 'center'),
    attack: mkCfg('enemy_ice_wolf_attack', 24, 40, 130, 388, 272, 'center', false),
    hurt: mkCfg('enemy_ice_wolf_hurt', 32, 40, 67, 409, 343, 'center', false),
    death: mkCfg('enemy_ice_wolf_death', 48, 40, 73, 431, 323, 'center', false),
  },
  enemy_yeti: {
    idle: mkCfg('enemy_yeti_idle', 8, 80, 38, 360, 431, 'grounded'),
    attack: mkCfg('enemy_yeti_attack', 24, 40, 112, 392, 358, 'grounded', false),
    hurt: mkCfg('enemy_yeti_hurt', 32, 91, 56, 381, 413, 'grounded', false),
    death: mkCfg('enemy_yeti_death', 48, 78, 38, 383, 432, 'grounded', false),
  },
  enemy_pirate: {
    idle: mkCfg('enemy_pirate_idle', 8, 130, 38, 254, 431, 'grounded'),
    attack: mkCfg('enemy_pirate_attack', 24, 51, 38, 359, 432, 'grounded', false),
    hurt: mkCfg('enemy_pirate_hurt', 32, 110, 38, 280, 432, 'grounded', false),
    death: mkCfg('enemy_pirate_death', 48, 122, 38, 277, 432, 'grounded', false),
  },
  enemy_poison_spider: {
    idle: mkCfg('enemy_poison_spider_idle', 8, 69, 154, 403, 315, 'grounded'),
    attack: mkCfg('enemy_poison_spider_attack', 24, 40, 181, 430, 289, 'grounded', false),
    hurt: mkCfg('enemy_poison_spider_hurt', 32, 79, 185, 393, 285, 'grounded', false),
    death: mkCfg('enemy_poison_spider_death', 48, 65, 178, 407, 292, 'grounded', false),
  },
  enemy_imp: {
    idle: mkCfg('enemy_imp_idle', 8, 88, 99, 384, 335, 'center'),
    attack: mkCfg('enemy_imp_attack', 24, 40, 119, 411, 277, 'center', false),
    hurt: mkCfg('enemy_imp_hurt', 32, 66, 125, 406, 281, 'center', false),
    death: mkCfg('enemy_imp_death', 48, 67, 98, 405, 328, 'center', false),
  },
  enemy_fire_demon: {
    idle: mkCfg('enemy_fire_demon_idle', 8, 69, 38, 376, 431, 'grounded'),
    attack: mkCfg('enemy_fire_demon_attack', 24, 40, 107, 396, 363, 'grounded', false),
    hurt: mkCfg('enemy_fire_demon_hurt', 32, 71, 101, 401, 368, 'grounded', false),
    death: mkCfg('enemy_fire_demon_death', 48, 70, 40, 402, 430, 'grounded', false),
  },
  enemy_shadow_knight: {
    idle: mkCfg('enemy_shadow_knight_idle', 8, 118, 38, 310, 431, 'grounded'),
    attack: mkCfg('enemy_shadow_knight_attack', 24, 40, 77, 414, 393, 'grounded', false),
    hurt: mkCfg('enemy_shadow_knight_hurt', 32, 46, 39, 426, 430, 'grounded', false),
    death: mkCfg('enemy_shadow_knight_death', 48, 90, 38, 367, 432, 'grounded', false),
  },

  // --- 10 UNIQUE BOSSES (IDLE, ATTACK, HURT, DEATH) ---
  boss_golem: {
    idle: mkCfg('boss_golem_idle', 8, 40, 100, 422, 330, 'center'),
    attack: mkCfg('boss_golem_attack', 24, 40, 123, 412, 287, 'center', false),
    hurt: mkCfg('boss_golem_hurt', 32, 40, 130, 429, 292, 'center', false),
    death: mkCfg('boss_golem_death', 48, 40, 107, 432, 313, 'center', false),
  },
  boss_sand_colossus: {
    idle: mkCfg('boss_sand_colossus_idle', 8, 110, 62, 297, 410, 'grounded'),
    attack: mkCfg('boss_sand_colossus_attack', 24, 56, 60, 390, 412, 'grounded', false),
    hurt: mkCfg('boss_sand_colossus_hurt', 32, 67, 70, 365, 402, 'grounded', false),
    death: mkCfg('boss_sand_colossus_death', 48, 72, 50, 380, 422, 'grounded', false),
  },
  boss_lich: {
    idle: mkCfg('boss_lich_idle', 8, 134, 40, 265, 399, 'center'),
    attack: mkCfg('boss_lich_attack', 24, 99, 40, 331, 399, 'center', false),
    hurt: mkCfg('boss_lich_hurt', 32, 109, 40, 330, 403, 'center', false),
    death: mkCfg('boss_lich_death', 48, 98, 40, 358, 405, 'center', false),
  },
  boss_temple_titan: {
    idle: mkCfg('boss_temple_titan_idle', 8, 86, 38, 345, 431, 'grounded'),
    attack: mkCfg('boss_temple_titan_attack', 24, 40, 44, 415, 425, 'grounded', false),
    hurt: mkCfg('boss_temple_titan_hurt', 32, 80, 38, 349, 431, 'grounded', false),
    death: mkCfg('boss_temple_titan_death', 48, 78, 38, 376, 431, 'grounded', false),
  },
  boss_dragon: {
    idle: mkCfg('boss_dragon_idle', 8, 40, 116, 419, 354, 'grounded'),
    attack: mkCfg('boss_dragon_attack', 24, 40, 178, 423, 291, 'grounded', false),
    hurt: mkCfg('boss_dragon_hurt', 32, 40, 122, 415, 347, 'grounded', false),
    death: mkCfg('boss_dragon_death', 48, 40, 137, 410, 333, 'grounded', false),
  },
  boss_pirate_captain: {
    idle: mkCfg('boss_pirate_captain_idle', 8, 140, 38, 239, 431, 'grounded'),
    attack: mkCfg('boss_pirate_captain_attack', 24, 66, 38, 353, 431, 'grounded', false),
    hurt: mkCfg('boss_pirate_captain_hurt', 32, 118, 38, 309, 431, 'grounded', false),
    death: mkCfg('boss_pirate_captain_death', 48, 132, 38, 262, 431, 'grounded', false),
  },
  boss_hydra: {
    idle: mkCfg('boss_hydra_idle', 8, 104, 38, 317, 431, 'grounded'),
    attack: mkCfg('boss_hydra_attack', 24, 40, 89, 405, 380, 'grounded', false),
    hurt: mkCfg('boss_hydra_hurt', 32, 87, 38, 365, 431, 'grounded', false),
    death: mkCfg('boss_hydra_death', 48, 61, 38, 385, 431, 'grounded', false),
  },
  boss_cloud_titan: {
    idle: mkCfg('boss_cloud_titan_idle', 8, 83, 38, 344, 431, 'grounded'),
    attack: mkCfg('boss_cloud_titan_attack', 24, 56, 38, 405, 431, 'grounded', false),
    hurt: mkCfg('boss_cloud_titan_hurt', 32, 48, 38, 395, 432, 'grounded', false),
    death: mkCfg('boss_cloud_titan_death', 48, 40, 54, 413, 416, 'grounded', false),
  },
  boss_obsidian_colossus: {
    idle: mkCfg('boss_obsidian_colossus_idle', 8, 48, 105, 424, 307, 'center'),
    attack: mkCfg('boss_obsidian_colossus_attack', 24, 40, 98, 382, 286, 'center', false),
    hurt: mkCfg('boss_obsidian_colossus_hurt', 32, 40, 103, 429, 323, 'center', false),
    death: mkCfg('boss_obsidian_colossus_death', 48, 47, 89, 425, 336, 'center', false),
  },
  boss_shadow_monarch: {
    idle: mkCfg('boss_shadow_monarch_idle', 8, 104, 38, 299, 431, 'grounded'),
    attack: mkCfg('boss_shadow_monarch_attack', 24, 60, 38, 375, 431, 'grounded', false),
    hurt: mkCfg('boss_shadow_monarch_hurt', 32, 75, 38, 350, 432, 'grounded', false),
    death: mkCfg('boss_shadow_monarch_death', 48, 100, 38, 326, 432, 'grounded', false),
  },

  // --- PROPS ---
  prop_weapon_blade: {
    idle: mkCfg('prop_weapon_blade_idle', 8, 68, 71, 404, 351, 'center'),
    other: mkCfg('prop_weapon_blade_other', 10, 68, 71, 404, 351, 'center'),
  },
  prop_boost_rune: {
    idle: mkCfg('prop_boost_rune_idle', 8, 75, 47, 364, 425, 'grounded'),
    other: mkCfg('prop_boost_rune_other', 10, 75, 47, 364, 425, 'grounded'),
  },
  prop_treasure_chest: {
    idle: mkCfg('prop_treasure_chest_idle', 8, 40, 42, 421, 427, 'grounded'),
    other: mkCfg('prop_treasure_chest_other', 10, 40, 42, 421, 427, 'grounded'),
  },
  prop_small_key: {
    idle: mkCfg('prop_small_key_idle', 8, 40, 114, 407, 301, 'center'),
    other: mkCfg('prop_small_key_other', 10, 40, 114, 407, 301, 'center'),
  },
  prop_boss_key: {
    idle: mkCfg('prop_boss_key_idle', 8, 125, 58, 311, 414, 'grounded'),
    other: mkCfg('prop_boss_key_other', 10, 125, 58, 311, 414, 'grounded'),
  },
  prop_trap_spikes: {
    idle: mkCfg('prop_trap_spikes_idle', 8, 42, 204, 430, 265, 'grounded'),
    other: mkCfg('prop_trap_spikes_other', 10, 42, 204, 430, 265, 'grounded'),
  },
  prop_poison_cloud: {
    idle: mkCfg('prop_poison_cloud_idle', 8, 65, 39, 390, 429, 'grounded'),
    other: mkCfg('prop_poison_cloud_other', 10, 65, 39, 390, 429, 'grounded'),
  },
  prop_antidote_flask: {
    idle: mkCfg('prop_antidote_flask_idle', 8, 95, 38, 321, 431, 'grounded'),
    other: mkCfg('prop_antidote_flask_other', 10, 95, 38, 321, 431, 'grounded'),
  },
  prop_portal_vortex: {
    idle: mkCfg('prop_portal_vortex_idle', 8, 97, 60, 323, 412, 'grounded'),
    other: mkCfg('prop_portal_vortex_other', 10, 97, 60, 323, 412, 'grounded'),
  },
  prop_companion_cage: {
    idle: mkCfg('prop_companion_cage_idle', 8, 117, 38, 279, 432, 'grounded'),
    other: mkCfg('prop_companion_cage_other', 10, 117, 38, 279, 432, 'grounded'),
  },
  prop_coin: {
    idle: mkCfg('prop_coin_idle', 10, 41, 86, 431, 340, 'center'),
    other: mkCfg('prop_coin_other', 10, 41, 86, 431, 340, 'center'),
  },
};

export function createSpriteRenderers(): Record<SpriteId, SpriteRenderer> {
  const out = {} as Record<SpriteId, SpriteRenderer>;
  for (const [id, cfg] of Object.entries(SPRITE_CONFIGS)) {
    out[id as SpriteId] = new SpriteRenderer(cfg);
  }
  return out;
}
