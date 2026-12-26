import { SpriteActionConfig } from './SpriteRenderer';
import { LevelDef } from './levels';
import { ASSETS_MANIFEST, SPRITE_CONFIGS, SpriteId } from './sprites';

export type GraphicsTier = 'normal' | 'low';

export interface CachedSpriteSheet {
  source: CanvasImageSource;
  cellWidth: number;
  cellHeight: number;
  framesPerRow: number;
  scale: number; // cellWidth / originalFrameWidth
  tier: GraphicsTier;
  isBitmap: boolean;
}

interface RawImageEntry {
  img: HTMLImageElement | null;
  failed: boolean;
}

interface BgCacheEntry {
  canvas: HTMLCanvasElement;
  tier: GraphicsTier;
  width: number;
  height: number;
}

export interface AudioLoopCacheEntry {
  ctx: BaseAudioContext;
  result: unknown;
}

const MAX_SPRITE_CELL_NORMAL = {
  prop: 136,
  enemy: 168,
  hero: 184,
  boss: 208,
} as const;

const MAX_SPRITE_CELL_LOW = {
  prop: 96,
  enemy: 112,
  hero: 120,
  boss: 136,
} as const;

const BG_MAX_DIM_NORMAL = { w: 1152, h: 643 }; // ~0.84x source, super crisp behind sharp vector tiles
const BG_MAX_DIM_LOW = { w: 688, h: 384 }; // 0.5x source, 4x less memory & fillrate

function isCorpSsoHostUrl(url: string): boolean {
  try {
    const resolved = new URL(
      url,
      typeof window !== 'undefined'
        ? window.location.href
        : 'https://localhost/',
    );
    const host = resolved.hostname.toLowerCase();
    return (
      host.endsWith('.corp.google.com') ||
      host.endsWith('.corp.googleusercontent.com') ||
      host.endsWith('.googleplex.com')
    );
  } catch {
    return false;
  }
}

function getTargetCellSize(assetKey: string, tier: GraphicsTier): number {
  const table = tier === 'low' ? MAX_SPRITE_CELL_LOW : MAX_SPRITE_CELL_NORMAL;
  if (assetKey.startsWith('boss_')) return table.boss;
  if (assetKey.startsWith('hero_')) return table.hero;
  if (assetKey.startsWith('prop_') || assetKey.startsWith('companion_')) {
    return table.prop;
  }
  return table.enemy;
}

// Build reverse map from assetKey -> SpriteActionConfig for exact downscaling metadata
const ACTION_CONFIG_BY_KEY: Record<string, SpriteActionConfig> = {};
for (const configs of Object.values(SPRITE_CONFIGS)) {
  for (const cfg of Object.values(configs)) {
    if (!ACTION_CONFIG_BY_KEY[cfg.imageUrl]) {
      ACTION_CONFIG_BY_KEY[cfg.imageUrl] = cfg;
    }
  }
}

class AssetSingletonCache {
  private rawImages = new Map<string, RawImageEntry>();
  private inFlightImages = new Map<string, Promise<HTMLImageElement | null>>();
  private spriteSheets = new Map<string, CachedSpriteSheet>();
  private bgCache = new Map<string, BgCacheEntry>();
  private skinHeroCache = new Map<string, CachedSpriteSheet>();
  private bitmapPromotionPending = new Set<string>();
  private activeTier: GraphicsTier = 'normal';

  // Singleton audio caches (deduplicated fetches & decoded buffers across session)
  private audioArrayBuffers = new Map<string, ArrayBuffer>();
  private inFlightAudioFetches = new Map<string, Promise<ArrayBuffer>>();
  private audioLoopCache = new Map<string, AudioLoopCacheEntry>();

  getTier(): GraphicsTier {
    return this.activeTier;
  }

  /**
   * Switches graphics tier ('normal' | 'low'). Evicts offscreen downscaled
   * caches from the previous tier (closing any ImageBitmaps) to reclaim VRAM
   * immediately while preserving singleton raw HTMLImageElements so ZERO
   * network re-fetches or Image re-instantiations ever occur.
   */
  setTier(nextTier: GraphicsTier): void {
    if (this.activeTier === nextTier) return;
    this.activeTier = nextTier;
    this.clearOffscreenCaches();
  }

  private disposeSheet(sheet: CachedSpriteSheet): void {
    if (
      sheet.isBitmap &&
      typeof ImageBitmap !== 'undefined' &&
      sheet.source instanceof ImageBitmap
    ) {
      try {
        sheet.source.close();
      } catch {
        // Already closed
      }
    }
  }

  private clearOffscreenCaches(): void {
    for (const sheet of this.spriteSheets.values()) {
      this.disposeSheet(sheet);
    }
    this.spriteSheets.clear();

    for (const sheet of this.skinHeroCache.values()) {
      this.disposeSheet(sheet);
    }
    this.skinHeroCache.clear();

    this.bgCache.clear();
    this.bitmapPromotionPending.clear();
  }

  /**
   * Deduplicated singleton image loader. Resolves immediately if already loaded,
   * shares the exact in-flight Promise if currently fetching, and never creates
   * duplicate HTMLImageElement objects for the same asset key/URL.
   */
  loadRawImage(key: string, url?: string): Promise<HTMLImageElement | null> {
    const existing = this.rawImages.get(key);
    if (existing) {
      return Promise.resolve(existing.img);
    }
    const inFlight = this.inFlightImages.get(key);
    if (inFlight) {
      return inFlight;
    }

    const resolvedUrl = url ?? ASSETS_MANIFEST[key];
    if (!resolvedUrl) {
      this.rawImages.set(key, { img: null, failed: true });
      return Promise.resolve(null);
    }

    const promise = new Promise<HTMLImageElement | null>((resolve) => {
      const attemptLoad = (attempt: number, useCors: boolean) => {
        const img = new Image();
        img.decoding = 'async';
        if (useCors) {
          img.crossOrigin = 'anonymous';
        } else {
          img.removeAttribute('crossorigin');
        }
        img.onload = () => {
          this.rawImages.set(key, { img, failed: false });
          this.inFlightImages.delete(key);
          resolve(img);
        };
        img.onerror = () => {
          if (useCors) {
            attemptLoad(attempt + 1, false);
            return;
          }
          if (attempt < 2) {
            const delayMs = attempt === 0 ? 120 : 320;
            setTimeout(() => attemptLoad(attempt + 1, false), delayMs);
            return;
          }
          console.warn(`[AssetCache] Failed to load: ${key} (${resolvedUrl})`);
          this.rawImages.set(key, { img: null, failed: true });
          this.inFlightImages.delete(key);
          resolve(null);
        };
        img.src = resolvedUrl;
      };

      const useCors = !isCorpSsoHostUrl(resolvedUrl);
      attemptLoad(0, useCors);
    });

    this.inFlightImages.set(key, promise);
    return promise;
  }

  getRawImage(key: string): HTMLImageElement | null {
    const entry = this.rawImages.get(key);
    if (!entry || !entry.img || !entry.img.complete || entry.img.naturalWidth <= 0) {
      return null;
    }
    return entry.img;
  }

  /**
   * Collects the minimal set of asset keys required to render a specific level
   * immediately (biome background + hero tiers + companion + boss key + sprites
   * actually referenced by this level's rooms).
   */
  getLevelAssetKeys(level: LevelDef, includeAllHeroTiers = false): string[] {
    const keys = new Set<string>();
    keys.add(level.bgKey);

    // Core hero (tier 1 always immediate; optionally all tiers)
    const heroIds: SpriteId[] = includeAllHeroTiers
      ? ['hero_tier1', 'hero_tier2', 'hero_tier3', 'hero_tier4']
      : ['hero_tier1', 'hero_tier2'];
    for (const hId of heroIds) {
      for (const cfg of Object.values(SPRITE_CONFIGS[hId])) {
        keys.add(cfg.imageUrl);
      }
    }

    // Companion owl & boss key
    for (const sharedId of ['companion_owl', 'prop_boss_key'] as SpriteId[]) {
      for (const cfg of Object.values(SPRITE_CONFIGS[sharedId])) {
        keys.add(cfg.imageUrl);
      }
    }

    // Room sprites used in this level
    for (const room of level.rooms) {
      if (!room.sprite) continue;
      const sprCfg = SPRITE_CONFIGS[room.sprite];
      if (!sprCfg) continue;
      for (const cfg of Object.values(sprCfg)) {
        keys.add(cfg.imageUrl);
      }
    }

    return Array.from(keys);
  }

  /**
   * Preloads a list of asset keys with bounded concurrency (prevents choking
   * low-end mobile networks) and warms compact offscreen caches for the active tier.
   */
  async preloadKeys(keys: string[], concurrency = 6): Promise<void> {
    const pending = keys.filter(
      (k) => !this.rawImages.has(k) && Boolean(ASSETS_MANIFEST[k]),
    );
    if (pending.length === 0) {
      // Ensure offscreen caches exist for already-loaded images
      for (const k of keys) {
        if (k.startsWith('bg_')) {
          this.getBackgroundCanvas(k);
        } else {
          this.getSpriteSheet(k);
        }
      }
      return;
    }

    let idx = 0;
    const workers: Promise<void>[] = [];
    const workerCount = Math.min(concurrency, pending.length);
    for (let w = 0; w < workerCount; w++) {
      workers.push(
        (async () => {
          while (idx < pending.length) {
            const key = pending[idx++];
            await this.loadRawImage(key);
            if (key.startsWith('bg_')) {
              this.getBackgroundCanvas(key);
            } else {
              this.getSpriteSheet(key);
            }
          }
        })(),
      );
    }
    await Promise.all(workers);
  }

  /**
   * Preloads a specific level's background, hero, shared props, and ONLY the
   * monster/boss action strips referenced in that level into the singleton cache.
   */
  preloadLevelAssets(level: LevelDef, concurrency = 6): Promise<void> {
    return this.preloadKeys(this.getLevelAssetKeys(level, false), concurrency);
  }

  /**
   * Lazily warms a single non-active level's background/sprites during idle time.
   * Safe to call repeatedly — deduplicates strictly via singleton maps.
   */
  warmLevelInBackground(level: LevelDef): void {
    const keys = this.getLevelAssetKeys(level, true);
    void this.preloadKeys(keys, 2);
  }

  /**
   * Returns a compact downscaled offscreen canvas packed into a square-ish
   * atlas (4x4 for 16-frame strips). Keeps every GPU texture <= 896x896 even
   * on weak/older phones with 2048px maxTextureSize and slashes VRAM drastically.
   */
  getSpriteSheet(
    assetKey: string,
    skinFilter = 'none',
    skinCacheSuffix = 'royal_blue',
  ): CachedSpriteSheet | null {
    const isTintedHero = skinFilter !== 'none' && assetKey.startsWith('hero_');
    const cacheMap = isTintedHero ? this.skinHeroCache : this.spriteSheets;
    const cacheKey = isTintedHero
      ? `${assetKey}::${this.activeTier}::${skinCacheSuffix}`
      : `${assetKey}::${this.activeTier}`;

    const existing = cacheMap.get(cacheKey);
    if (existing) return existing;

    const raw = this.getRawImage(assetKey);
    if (!raw || typeof document === 'undefined') return null;

    const cfg = ACTION_CONFIG_BY_KEY[assetKey];
    const origFW = cfg?.frameWidth ?? raw.naturalWidth;
    const origFH = cfg?.frameHeight ?? raw.naturalHeight;
    const totalFrames = cfg?.totalFrames ?? 1;
    const srcCols = Math.max(1, Math.floor(raw.naturalWidth / origFW));

    // Re-pack long 1x16 horizontal strips into compact 4x4 atlases for mobile GPUs
    const dstCols = totalFrames >= 12 ? 4 : Math.max(1, Math.min(4, totalFrames));
    const dstRows = Math.max(1, Math.ceil(totalFrames / dstCols));

    const targetCellMax = getTargetCellSize(assetKey, this.activeTier);
    const scale = Math.min(1, targetCellMax / Math.max(origFW, origFH));
    const cellW = Math.max(16, Math.round(origFW * scale));
    const cellH = Math.max(16, Math.round(origFH * scale));
    const outW = cellW * dstCols;
    const outH = cellH * dstRows;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const octx = canvas.getContext('2d');
    if (!octx) return null;

    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = this.activeTier === 'low' ? 'low' : 'medium';

    // Apply hero skin palette tint ONCE during offscreen bake (zero per-frame ctx.filter!)
    let appliedFilter = false;
    if (isTintedHero && 'filter' in octx) {
      try {
        octx.filter = skinFilter;
        appliedFilter = true;
      } catch {
        appliedFilter = false;
      }
    }

    for (let i = 0; i < totalFrames; i++) {
      const sx = (i % srcCols) * origFW;
      const sy = Math.floor(i / srcCols) * origFH;
      const dx = (i % dstCols) * cellW;
      const dy = Math.floor(i / dstCols) * cellH;
      octx.drawImage(raw, sx, sy, origFW, origFH, dx, dy, cellW, cellH);
    }
    if (appliedFilter) {
      octx.filter = 'none';
    }

    const entry: CachedSpriteSheet = {
      source: canvas,
      cellWidth: cellW,
      cellHeight: cellH,
      framesPerRow: dstCols,
      scale: cellW / origFW,
      tier: this.activeTier,
      isBitmap: false,
    };
    cacheMap.set(cacheKey, entry);

    // Optional async promotion to GPU-resident ImageBitmap where supported
    if (
      typeof createImageBitmap === 'function' &&
      !this.bitmapPromotionPending.has(cacheKey)
    ) {
      const targetTier = this.activeTier;
      this.bitmapPromotionPending.add(cacheKey);
      createImageBitmap(canvas)
        .then((bitmap) => {
          this.bitmapPromotionPending.delete(cacheKey);
          if (this.activeTier !== targetTier) {
            try {
              bitmap.close();
            } catch {
              // ignore
            }
            return;
          }
          const current = cacheMap.get(cacheKey);
          if (current === entry) {
            entry.source = bitmap;
            entry.isBitmap = true;
          } else {
            try {
              bitmap.close();
            } catch {
              // ignore
            }
          }
        })
        .catch(() => {
          this.bitmapPromotionPending.delete(cacheKey);
          // Safe fallback: retain offscreen canvas
        });
    }

    return entry;
  }

  /**
   * Returns an opaque (`alpha: false`) downscaled biome background offscreen
   * canvas with the subtle atmospheric radial vignette already baked in.
   * Renders in a single `drawImage` blit every frame with zero per-frame gradients.
   */
  getBackgroundCanvas(bgKey: string, fallbackBg = '#1e1b2e'): HTMLCanvasElement | null {
    const target =
      this.activeTier === 'low' ? BG_MAX_DIM_LOW : BG_MAX_DIM_NORMAL;
    const cacheKey = `${bgKey}::${this.activeTier}`;
    const existing = this.bgCache.get(cacheKey);
    if (existing) return existing.canvas;

    const raw = this.getRawImage(bgKey);
    if (!raw || typeof document === 'undefined') return null;

    const canvas = document.createElement('canvas');
    canvas.width = target.w;
    canvas.height = target.h;
    const octx = canvas.getContext('2d', { alpha: false });
    if (!octx) return null;

    octx.fillStyle = fallbackBg;
    octx.fillRect(0, 0, target.w, target.h);
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = this.activeTier === 'low' ? 'low' : 'medium';
    octx.drawImage(raw, 0, 0, target.w, target.h);

    // Pre-bake subtle vignette directly into the cached background once!
    if (this.activeTier === 'normal') {
      const vig = octx.createRadialGradient(
        target.w * 0.5,
        target.h * 0.52,
        Math.min(target.w, target.h) * 0.22,
        target.w * 0.5,
        target.h * 0.52,
        Math.max(target.w, target.h) * 0.72,
      );
      vig.addColorStop(0, 'rgba(255,255,255,0.06)');
      vig.addColorStop(1, 'rgba(15,23,42,0.28)');
      octx.fillStyle = vig;
      octx.fillRect(0, 0, target.w, target.h);
    } else {
      // Flat ultra-cheap contrast veil in Low Graphics mode (zero gradient cost)
      octx.fillStyle = 'rgba(15,23,42,0.12)';
      octx.fillRect(0, 0, target.w, target.h);
    }

    this.bgCache.set(cacheKey, {
      canvas,
      tier: this.activeTier,
      width: target.w,
      height: target.h,
    });
    return canvas;
  }

  /**
   * Deduplicated singleton audio ArrayBuffer fetch cache.
   */
  getOrFetchAudioBuffer(url: string): Promise<ArrayBuffer> {
    const cached = this.audioArrayBuffers.get(url);
    if (cached) {
      // Clone slice so decodeAudioData can never detach the cached ArrayBuffer
      return Promise.resolve(cached.slice(0));
    }
    const existing = this.inFlightAudioFetches.get(url);
    if (existing) {
      return existing.then((buf) => buf.slice(0));
    }
    const promise = fetch(url, { mode: 'cors', credentials: 'omit' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return res.arrayBuffer();
      })
      .then((buf) => {
        this.audioArrayBuffers.set(url, buf);
        this.inFlightAudioFetches.delete(url);
        return buf.slice(0);
      })
      .catch((err) => {
        this.inFlightAudioFetches.delete(url);
        throw err;
      });
    this.inFlightAudioFetches.set(url, promise);
    return promise;
  }

  getCachedAudioLoop<T>(url: string, ctx: BaseAudioContext): T | null {
    const entry = this.audioLoopCache.get(url);
    if (!entry || entry.ctx !== ctx) return null;
    return entry.result as T;
  }

  setCachedAudioLoop<T>(url: string, ctx: BaseAudioContext, result: T): void {
    this.audioLoopCache.set(url, { ctx, result });
  }
}

/** Shared singleton asset cache across the entire game session. */
export const assetCache = new AssetSingletonCache();
