import { assetCache } from './assetCache';
import {
  clearTileCache,
  getOrBakeBiomeTile,
  TileVariant,
} from './biomeTiles';
import { HERO_SKINS, THEME } from './constants';
import { edgeKey, LevelSim, ProjectedRoom } from './gameTypes';
import { EdgeDef, getEffectivePower, LevelDef, RoomDef } from './levels';
import { SpriteId } from './sprites';
import { SpriteRenderer } from './SpriteRenderer';

export interface CachedEdgeRef {
  edge: EdgeDef;
  key: string;
  pa: ProjectedRoom;
  pb: ProjectedRoom;
  fromRoom: RoomDef | undefined;
  toRoom: RoomDef | undefined;
}

export interface IsoLayout {
  tileHalfW: number;
  tileHalfH: number;
  tileDepth: number;
  rooms: Map<string, ProjectedRoom>;
  roomById: Map<string, RoomDef>;
  sortedRooms: RoomDef[];
  edgeRefs: CachedEdgeRef[];
  scale: number;
}

type BadgeIcon =
  | 'sword'
  | 'safe'
  | 'lethal'
  | 'plus'
  | 'mult'
  | 'minus'
  | 'poison'
  | 'cure'
  | 'key'
  | 'coin'
  | 'boss'
  | 'secret'
  | 'owl'
  | 'portal'
  | 'none';

interface CachedBadge {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

// Bounded offscreen badge cache so power pills render via a single drawImage blit
const BADGE_CACHE_MAX = 128;
const badgeCache = new Map<string, CachedBadge>();

export function clearBadgeCache(): void {
  badgeCache.clear();
  clearTileCache();
}

/**
 * Computes auto-framed isometric diamond positions for every room in a level
 * and pre-caches sorted room lists, room maps, and edge endpoint refs so the
 * 60 FPS render loop does ZERO array sorting or linear searches.
 */
export function computeIsoLayout(
  level: LevelDef,
  canvasW: number,
  canvasH: number,
): IsoLayout {
  const rawPts = level.rooms.map((r) => ({
    id: r.id,
    ix: (r.gx - r.gy) * 1.15,
    iy: (r.gx + r.gy) * 0.62,
  }));
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of rawPts) {
    if (p.ix < minX) minX = p.ix;
    if (p.ix > maxX) maxX = p.ix;
    if (p.iy < minY) minY = p.iy;
    if (p.iy > maxY) maxY = p.iy;
  }

  const padX = 2.6;
  const padTop = 2.28;
  const padBottom = 1.5;
  const spanX = Math.max(4, maxX - minX + padX * 2);
  const spanY = Math.max(3, maxY - minY + padTop + padBottom);

  const usableW = canvasW - 64;
  const usableH = canvasH - 104;
  const unit = Math.min(usableW / spanX, usableH / spanY, 128);

  const tileHalfW = Math.max(54, unit * 0.86);
  const tileHalfH = tileHalfW * 0.52;
  const tileDepth = Math.max(18, tileHalfH * 0.62);

  const centerRawX = (minX + maxX) / 2;
  const centerRawY = (minY + maxY) / 2;
  const screenCenterX = canvasW / 2;
  const screenCenterY = canvasH / 2 + 48;

  const rooms = new Map<string, ProjectedRoom>();
  const roomById = new Map<string, RoomDef>();
  for (const r of level.rooms) {
    roomById.set(r.id, r);
  }
  for (const p of rawPts) {
    rooms.set(p.id, {
      roomId: p.id,
      cx: screenCenterX + (p.ix - centerRawX) * unit,
      cy: screenCenterY + (p.iy - centerRawY) * unit,
      halfW: tileHalfW,
      halfH: tileHalfH,
      depth: tileDepth,
    });
  }

  const sortedRooms = [...level.rooms].sort((a, b) => {
    const pa = rooms.get(a.id);
    const pb = rooms.get(b.id);
    return (pa?.cy ?? 0) - (pb?.cy ?? 0);
  });

  const edgeRefs: CachedEdgeRef[] = [];
  for (const edge of level.edges) {
    const pa = rooms.get(edge.from);
    const pb = rooms.get(edge.to);
    if (!pa || !pb) continue;
    edgeRefs.push({
      edge,
      key: edgeKey(edge.from, edge.to),
      pa,
      pb,
      fromRoom: roomById.get(edge.from),
      toRoom: roomById.get(edge.to),
    });
  }

  return {
    tileHalfW,
    tileHalfH,
    tileDepth,
    rooms,
    roomById,
    sortedRooms,
    edgeRefs,
    scale: tileHalfW / 92,
  };
}

/**
 * Hit-tests a logical canvas point against isometric diamond tiles
 * (iterating cached front-to-back order with zero allocations).
 */
export function pickRoomAtPoint(
  _level: LevelDef,
  layout: IsoLayout,
  sim: LevelSim,
  px: number,
  py: number,
  extraTolerance: number,
): RoomDef | null {
  const sorted = layout.sortedRooms;
  for (let i = sorted.length - 1; i >= 0; i--) {
    const room = sorted[i];
    if (sim.collapsedRoomIds.has(room.id)) continue;
    const p = layout.rooms.get(room.id);
    if (!p) continue;
    const dx = Math.abs(px - p.cx);
    const dyTile = Math.abs(py - p.cy);
    const hw = p.halfW * (1.08 + extraTolerance);
    const hh = p.halfH * (1.12 + extraTolerance);
    if (dx / hw + dyTile / hh <= 1.0) {
      return room;
    }
    const spriteTop = p.cy - p.halfH * 2.15;
    if (
      dx <= p.halfW * (0.68 + extraTolerance * 0.45) &&
      py >= spriteTop &&
      py <= p.cy + p.halfH * 0.55
    ) {
      return room;
    }
  }
  return null;
}

export function isRoomReachableFromCurrent(
  level: LevelDef,
  sim: LevelSim,
  targetId: string,
): { reachable: boolean; edge: EdgeDef | null; isLocked: boolean } {
  if (targetId === sim.currentRoomId || sim.collapsedRoomIds.has(targetId)) {
    return { reachable: false, edge: null, isLocked: false };
  }
  const cur = sim.currentRoomId;
  const edges = level.edges;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (
      (e.from === cur && e.to === targetId) ||
      (!e.oneWay && e.from === targetId && e.to === cur)
    ) {
      const locked =
        Boolean(e.requiresKey) &&
        !sim.unlockedEdges.has(edgeKey(e.from, e.to));
      return { reachable: true, edge: e, isLocked: locked };
    }
  }
  return { reachable: false, edge: null, isLocked: false };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawDiamondPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
}

function getOrBakeBadge(
  text: string,
  bg: string,
  border: string,
  textColor: string,
  icon: BadgeIcon,
  scaleBucket: number,
  lowGraphics: boolean,
): CachedBadge | null {
  const cacheKey = `${text}|${bg}|${border}|${textColor}|${icon}|${scaleBucket}|${lowGraphics ? 1 : 0}`;
  const cached = badgeCache.get(cacheKey);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;

  const s = scaleBucket;
  const probe = document.createElement('canvas');
  const pctx = probe.getContext('2d');
  if (!pctx) return null;

  // Oversized, razor-sharp cartoon power pills with thick dark-ink rim!
  const fontPx = Math.round(19 * s);
  const font = `900 ${fontPx}px ${THEME.fontDisplay}`;
  pctx.font = font;
  const metrics = pctx.measureText(text);
  const iconSpace = icon === 'none' ? 0 : 21 * s;
  const padX = 11 * s;
  const pillW = Math.ceil(metrics.width + iconSpace + padX * 2);
  const pillH = Math.ceil(32 * s);
  const padMargin = lowGraphics ? 5 : 8;
  const cw = pillW + padMargin * 2;
  const ch = pillH + padMargin * 2;

  probe.width = cw;
  probe.height = ch;

  const bx = padMargin;
  const by = lowGraphics ? padMargin : padMargin - 1;
  const cy = by + pillH / 2;

  // Flat drop shadow (skipped in Low Graphics mode)
  if (!lowGraphics) {
    pctx.fillStyle = 'rgba(15,23,42,0.5)';
    drawRoundedRect(pctx, bx, by + 3.5 * s, pillW, pillH, pillH / 2);
    pctx.fill();
  }

  // Thick dark-ink outer outline for maximum contrast over bright/busy biomes
  pctx.fillStyle = bg;
  drawRoundedRect(pctx, bx, by, pillW, pillH, pillH / 2);
  pctx.fill();
  pctx.lineWidth = Math.max(4, 5.2 * s);
  pctx.strokeStyle = THEME.ink;
  pctx.stroke();

  // Crisp colored inner status ring
  pctx.lineWidth = Math.max(2, 2.4 * s);
  pctx.strokeStyle = border;
  drawRoundedRect(
    pctx,
    bx + 1.5 * s,
    by + 1.5 * s,
    pillW - 3 * s,
    pillH - 3 * s,
    pillH / 2 - 1.5 * s,
  );
  pctx.stroke();

  // Subtle top gloss (skipped in Low Graphics mode)
  if (!lowGraphics) {
    pctx.fillStyle = 'rgba(255,255,255,0.22)';
    drawRoundedRect(
      pctx,
      bx + 5 * s,
      by + 3 * s,
      pillW - 10 * s,
      pillH * 0.34,
      pillH / 4,
    );
    pctx.fill();
  }

  // Colorblind-friendly icon glyph
  const ix = bx + padX + 7.5 * s;
  if (icon !== 'none') {
    pctx.save();
    pctx.translate(ix, cy);
    pctx.fillStyle = textColor;
    pctx.strokeStyle = textColor;
    pctx.lineWidth = 2.4 * s;
    pctx.lineCap = 'round';
    pctx.lineJoin = 'round';
    if (icon === 'safe') {
      pctx.beginPath();
      pctx.moveTo(-6 * s, 0.5 * s);
      pctx.lineTo(-1.5 * s, 5 * s);
      pctx.lineTo(6.5 * s, -4.5 * s);
      pctx.stroke();
    } else if (icon === 'lethal') {
      pctx.beginPath();
      pctx.moveTo(0, -6.8 * s);
      pctx.lineTo(6.8 * s, 5.5 * s);
      pctx.lineTo(-6.8 * s, 5.5 * s);
      pctx.closePath();
      pctx.fill();
      pctx.fillStyle = bg;
      pctx.fillRect(-1.2 * s, -2.5 * s, 2.4 * s, 4.5 * s);
      pctx.fillRect(-1.2 * s, 2.8 * s, 2.4 * s, 1.8 * s);
    } else if (icon === 'boss') {
      // Bold crown icon for boss
      pctx.fillStyle = '#fde047';
      pctx.beginPath();
      pctx.moveTo(-6.5 * s, 5 * s);
      pctx.lineTo(-6.5 * s, -3 * s);
      pctx.lineTo(-2.5 * s, 1 * s);
      pctx.lineTo(0, -5.5 * s);
      pctx.lineTo(2.5 * s, 1 * s);
      pctx.lineTo(6.5 * s, -3 * s);
      pctx.lineTo(6.5 * s, 5 * s);
      pctx.closePath();
      pctx.fill();
    } else if (icon === 'sword') {
      pctx.beginPath();
      pctx.moveTo(-5.5 * s, 5.5 * s);
      pctx.lineTo(5.5 * s, -5.5 * s);
      pctx.stroke();
      pctx.beginPath();
      pctx.moveTo(-4.5 * s, 0.5 * s);
      pctx.lineTo(-0.5 * s, 4.5 * s);
      pctx.stroke();
    } else if (icon === 'plus') {
      pctx.beginPath();
      pctx.moveTo(-5 * s, 0);
      pctx.lineTo(5 * s, 0);
      pctx.moveTo(0, -5 * s);
      pctx.lineTo(0, 5 * s);
      pctx.stroke();
    } else if (icon === 'mult') {
      pctx.beginPath();
      pctx.moveTo(-4.5 * s, -4.5 * s);
      pctx.lineTo(4.5 * s, 4.5 * s);
      pctx.moveTo(4.5 * s, -4.5 * s);
      pctx.lineTo(-4.5 * s, 4.5 * s);
      pctx.stroke();
    } else if (icon === 'minus') {
      pctx.beginPath();
      pctx.moveTo(-5.5 * s, 0);
      pctx.lineTo(5.5 * s, 0);
      pctx.stroke();
    } else if (icon === 'poison') {
      pctx.beginPath();
      pctx.arc(0, 1.5 * s, 5 * s, 0, Math.PI * 2);
      pctx.fill();
      pctx.beginPath();
      pctx.moveTo(-3.5 * s, -1 * s);
      pctx.lineTo(0, -7 * s);
      pctx.lineTo(3.5 * s, -1 * s);
      pctx.fill();
    } else if (icon === 'cure') {
      pctx.beginPath();
      pctx.arc(0, 0, 5.5 * s, 0, Math.PI * 2);
      pctx.stroke();
      pctx.beginPath();
      pctx.moveTo(-2.8 * s, 0);
      pctx.lineTo(2.8 * s, 0);
      pctx.moveTo(0, -2.8 * s);
      pctx.lineTo(0, 2.8 * s);
      pctx.stroke();
    } else if (icon === 'key') {
      pctx.beginPath();
      pctx.arc(-3.2 * s, 0, 3.2 * s, 0, Math.PI * 2);
      pctx.stroke();
      pctx.beginPath();
      pctx.moveTo(0, 0);
      pctx.lineTo(6.5 * s, 0);
      pctx.moveTo(4.5 * s, 0);
      pctx.lineTo(4.5 * s, 3.5 * s);
      pctx.stroke();
    } else if (icon === 'coin') {
      pctx.beginPath();
      pctx.arc(0, 0, 5.5 * s, 0, Math.PI * 2);
      pctx.fillStyle = '#fde047';
      pctx.fill();
      pctx.stroke();
    } else if (icon === 'secret' || icon === 'owl' || icon === 'portal') {
      pctx.beginPath();
      pctx.moveTo(0, -6.5 * s);
      pctx.lineTo(2.2 * s, -2.2 * s);
      pctx.lineTo(6.5 * s, 0);
      pctx.lineTo(2.2 * s, 2.2 * s);
      pctx.lineTo(0, 6.5 * s);
      pctx.lineTo(-2.2 * s, 2.2 * s);
      pctx.lineTo(-6.5 * s, 0);
      pctx.lineTo(-2.2 * s, -2.2 * s);
      pctx.closePath();
      pctx.fill();
    }
    pctx.restore();
  }

  pctx.font = font;
  pctx.textAlign = 'left';
  pctx.textBaseline = 'middle';
  // Crisp dark text outline behind bold number for unmistakable clarity
  pctx.lineWidth = 3 * s;
  pctx.strokeStyle = 'rgba(15,23,42,0.85)';
  pctx.strokeText(text, bx + padX + iconSpace, cy + 0.5 * s);
  pctx.fillStyle = textColor;
  pctx.fillText(text, bx + padX + iconSpace, cy + 0.5 * s);

  if (badgeCache.size >= BADGE_CACHE_MAX) {
    const firstKey = badgeCache.keys().next().value;
    if (firstKey !== undefined) badgeCache.delete(firstKey);
  }
  const entry = { canvas: probe, w: cw, h: ch };
  badgeCache.set(cacheKey, entry);
  return entry;
}

function drawPowerBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg: string,
  border: string,
  textColor: string,
  icon: BadgeIcon,
  scale: number,
  lowGraphics: boolean,
) {
  // Quantize scale into clean 0.1 buckets to maximize badge cache hit rate
  const clamped = Math.max(0.75, Math.min(1.25, scale));
  const bucket = Math.round(clamped * 10) / 10;
  const badge = getOrBakeBadge(
    text,
    bg,
    border,
    textColor,
    icon,
    bucket,
    lowGraphics,
  );
  if (!badge) return;
  ctx.drawImage(
    badge.canvas,
    Math.round(x - badge.w / 2),
    Math.round(y - badge.h / 2),
  );
}

/**
 * Draws a sprite frame using the compact downscaled singleton sheet cache,
 * falling back cleanly to the raw loaded HTMLImageElement if still warming.
 */
function drawCachedSprite(
  ctx: CanvasRenderingContext2D,
  renderer: SpriteRenderer,
  anim: { currentAction: string; currentFrame: number; timer: number },
  x: number,
  y: number,
  w: number,
  h: number,
  flipX: boolean,
  skinFilter = 'none',
  skinId = 'royal_blue',
): void {
  const cfg = renderer.getActionConfig(anim.currentAction, 'idle');
  if (cfg) {
    const sheet = assetCache.getSpriteSheet(cfg.imageUrl, skinFilter, skinId);
    if (sheet) {
      renderer.drawSheet(ctx, anim, x, y, w, h, sheet, flipX);
      return;
    }
    const raw = assetCache.getRawImage(cfg.imageUrl);
    if (raw) {
      renderer.draw(ctx, anim, x, y, w, h, { [cfg.imageUrl]: raw }, flipX);
    }
  }
}

export function renderGameScene(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  level: LevelDef,
  layout: IsoLayout,
  sim: LevelSim,
  renderers: Record<SpriteId, SpriteRenderer>,
  equippedSkinId: string,
  showSafeBadges: boolean,
  assistOn: boolean,
  lowGraphics: boolean,
) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = lowGraphics ? 'low' : 'medium';

  // Screen shake (reduced amplitude in low graphics)
  let shakeX = 0;
  let shakeY = 0;
  if (sim.shakeTimer > 0) {
    const mag =
      sim.shakeIntensity * (sim.shakeTimer / 0.25) * (lowGraphics ? 0.5 : 1);
    shakeX = (Math.random() * 2 - 1) * mag;
    shakeY = (Math.random() * 2 - 1) * mag;
    ctx.translate(shakeX, shakeY);
  }

  // Visible viewport bounds in world coordinates (for frustum culling)
  const viewMinX = -shakeX;
  const viewMaxX = canvasW - shakeX;
  const viewMinY = -shakeY;
  const viewMaxY = canvasH - shakeY;

  // 1. Pre-baked opaque biome background + vignette (single drawImage blit!)
  const bgCanvas = assetCache.getBackgroundCanvas(
    level.bgKey,
    level.biome.fallbackBg,
  );
  if (bgCanvas) {
    ctx.drawImage(bgCanvas, 0, 0, canvasW, canvasH);
  } else {
    ctx.fillStyle = level.biome.fallbackBg;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  // Soft ambient floating sparkles (completely disabled in Low Graphics mode)
  if (!lowGraphics) {
    ctx.fillStyle = 'rgba(255,248,215,0.32)';
    for (let i = 0; i < 10; i++) {
      const sx =
        ((i * 213.3 + sim.time * (10 + (i % 4) * 4)) % (canvasW + 40)) - 20;
      const sy =
        ((i * 131.7 + Math.sin(sim.time * 0.8 + i) * 24) % (canvasH + 40)) - 20;
      if (sx < viewMinX - 8 || sx > viewMaxX + 8 || sy < viewMinY - 8 || sy > viewMaxY + 8) {
        continue;
      }
      const r = 2 + (i % 3);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const heroEffPower = getEffectivePower(sim.rawPower, sim.isPoisoned);
  const skin = HERO_SKINS.find((s) => s.id === equippedSkinId) ?? HERO_SKINS[0];

  // Auto-hint next step if Assist is enabled OR Companion Hint was triggered
  let activeHintId: string | null =
    sim.hintTimer > 0 ? sim.hintTargetRoomId : null;
  if (!activeHintId && assistOn && !sim.hop && !sim.clash && !sim.bossDefeated) {
    const gp = level.goldenPath;
    for (let i = 0; i < gp.length - 1; i++) {
      const candidate = gp[i + 1];
      if (!sim.clearedRoomIds.has(candidate)) {
        const reach = isRoomReachableFromCurrent(level, sim, candidate);
        if (reach.reachable) {
          activeHintId = candidate;
          break;
        }
      }
    }
  }

  const edgeMargin = 96;
  const edgeRefs = layout.edgeRefs;

  // 2. Render visible connection bridges / one-way ice paths / locked gates / portal arcs
  for (let i = 0; i < edgeRefs.length; i++) {
    const ref = edgeRefs[i];
    const { edge, pa, pb, fromRoom, toRoom } = ref;

    // Frustum cull edges where both endpoints are outside viewport margin
    const aOutside =
      pa.cx < viewMinX - edgeMargin ||
      pa.cx > viewMaxX + edgeMargin ||
      pa.cy < viewMinY - edgeMargin ||
      pa.cy > viewMaxY + edgeMargin;
    const bOutside =
      pb.cx < viewMinX - edgeMargin ||
      pb.cx > viewMaxX + edgeMargin ||
      pb.cy < viewMinY - edgeMargin ||
      pb.cy > viewMaxY + edgeMargin;
    if (aOutside && bOutside) continue;

    if (
      sim.collapsedRoomIds.has(edge.from) ||
      sim.collapsedRoomIds.has(edge.to)
    ) {
      continue;
    }

    const isHiddenSecretEdge =
      (fromRoom?.secret && !sim.revealedSecretIds.has(fromRoom.id)) ||
      (toRoom?.secret && !sim.revealedSecretIds.has(toRoom.id));
    if (isHiddenSecretEdge) continue;

    if (edge.portal) {
      const mx = (pa.cx + pb.cx) / 2;
      const my = (pa.cy + pb.cy) / 2 - 64;
      ctx.save();
      ctx.setLineDash([10, 10]);
      ctx.lineDashOffset = lowGraphics ? 0 : -sim.time * 42;
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(103,232,249,0.88)';
      ctx.beginPath();
      ctx.moveTo(pa.cx, pa.cy - 18);
      ctx.quadraticCurveTo(mx, my, pb.cx, pb.cy - 18);
      ctx.stroke();
      if (!lowGraphics) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(232,121,249,0.75)';
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }

    // Thick cartoon stone/ice bridge plank
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = THEME.ink;
    ctx.lineWidth = Math.max(18, 22 * layout.scale);
    ctx.beginPath();
    ctx.moveTo(pa.cx, pa.cy);
    ctx.lineTo(pb.cx, pb.cy);
    ctx.stroke();

    ctx.strokeStyle = edge.oneWay ? level.biome.iceFill : level.biome.bridgeFill;
    ctx.lineWidth = Math.max(12, 15 * layout.scale);
    ctx.beginPath();
    ctx.moveTo(pa.cx, pa.cy);
    ctx.lineTo(pb.cx, pb.cy);
    ctx.stroke();

    if (!lowGraphics) {
      ctx.strokeStyle = edge.oneWay ? '#ecfeff' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = Math.max(3, 4 * layout.scale);
      ctx.beginPath();
      ctx.moveTo(pa.cx, pa.cy - 2);
      ctx.lineTo(pb.cx, pb.cy - 2);
      ctx.stroke();
    }

    // One-way ice directional chevrons
    if (edge.oneWay) {
      const ang = Math.atan2(pb.cy - pa.cy, pb.cx - pa.cx);
      const shift = lowGraphics ? 0.1 : (sim.time * 0.65) % 0.21;
      for (let t = 0.3; t <= 0.72; t += 0.21) {
        const u = Math.min(0.82, Math.max(0.18, t + shift - 0.1));
        const cx = pa.cx + (pb.cx - pa.cx) * u;
        const cy = pa.cy + (pb.cy - pa.cy) * u;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-7, -7);
        ctx.lineTo(4, 0);
        ctx.lineTo(-7, 7);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Locked door padlock icon at midpoint
    const isLocked =
      Boolean(edge.requiresKey) && !sim.unlockedEdges.has(ref.key);
    if (isLocked) {
      const mx = (pa.cx + pb.cx) / 2;
      const my = (pa.cy + pb.cy) / 2;
      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = THEME.ink;
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, -14, -6, 28, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -6, 8, Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = THEME.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -6, 10, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = THEME.ink;
      ctx.beginPath();
      ctx.arc(0, 3, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-1.5, 4, 3, 7);
      ctx.restore();
    }
    ctx.restore();
  }

  // 3. Draw visible floating isometric room platforms sorted back-to-front
  const sortedRooms = layout.sortedRooms;

  // Compute hero world coordinates for Y-sorting & hop parabola
  let heroX = 0;
  let heroY = 0;
  let heroJumpOffset = 0;
  const curProj = layout.rooms.get(sim.currentRoomId);
  if (sim.hop) {
    const pFrom = layout.rooms.get(sim.hop.fromRoomId);
    const pTo = layout.rooms.get(sim.hop.toRoomId);
    if (pFrom && pTo) {
      const t = Math.min(1, Math.max(0, sim.hop.progress));
      const ease = 1 - Math.pow(1 - t, 3);
      heroX = pFrom.cx + (pTo.cx - pFrom.cx) * ease;
      heroY = pFrom.cy + (pTo.cy - pFrom.cy) * ease;
      heroJumpOffset = Math.sin(t * Math.PI) * (sim.hop.isPortal ? 76 : 52);
    }
  } else if (curProj) {
    heroX = curProj.cx;
    heroY = curProj.cy;
  }

  // Helper: frustum check for room bounding box (covers shadows, sprites & badges above)
  const isRoomVisible = (p: ProjectedRoom, isBoss: boolean): boolean => {
    const spriteTopPad = (isBoss ? 225 : 175) * layout.scale;
    const minX = p.cx - p.halfW - 24;
    const maxX = p.cx + p.halfW + 24;
    const minY = p.cy - spriteTopPad;
    const maxY = p.cy + p.halfH + p.depth + 32;
    return !(
      maxX < viewMinX ||
      minX > viewMaxX ||
      maxY < viewMinY ||
      minY > viewMaxY
    );
  };

  // Helper: draw hero at current world position (with viewport culling)
  const drawHeroAt = (hx: number, hy: number, lift: number) => {
    if (
      hx < viewMinX - 110 ||
      hx > viewMaxX + 110 ||
      hy - lift < viewMinY - 190 ||
      hy - lift > viewMaxY + 90
    ) {
      return;
    }

    const scalePop = 1 + Math.max(0, sim.heroScalePop) * 0.22;
    const tierKey: SpriteId =
      sim.heroTier === 4
        ? 'hero_tier4'
        : sim.heroTier === 3
          ? 'hero_tier3'
          : sim.heroTier === 2
            ? 'hero_tier2'
            : 'hero_tier1';
    const baseSize = Math.max(82, 108 * layout.scale) * scalePop;
    const drawW = baseSize;
    const drawH = baseSize * 1.12;
    const footY = hy - lift + 12 * layout.scale;

    ctx.save();
    if (!lowGraphics) {
      // Flat ground contact shadow (zero blur cost)
      ctx.fillStyle = 'rgba(15,23,42,0.34)';
      const shScale = Math.max(0.55, 1 - lift / 120);
      ctx.beginPath();
      ctx.ellipse(
        hx,
        hy + 6 * layout.scale,
        Math.max(0, 26 * layout.scale * shScale),
        Math.max(0, 11 * layout.scale * shScale),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Skin aura ring under feet
      ctx.strokeStyle = skin.glowColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(
        hx,
        hy + 5 * layout.scale,
        Math.max(0, 31 * layout.scale),
        Math.max(0, 13 * layout.scale),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    // Armor upgrade golden expanding ring
    if (sim.tierUpRingTimer > 0 && !lowGraphics) {
      const t = 1 - sim.tierUpRingTimer / 0.55;
      ctx.save();
      ctx.strokeStyle = `rgba(250,204,21,${Math.max(0, 1 - t)})`;
      ctx.lineWidth = 8 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.ellipse(
        hx,
        hy - 18 * layout.scale,
        Math.max(0, (34 + t * 60) * layout.scale),
        Math.max(0, (16 + t * 30) * layout.scale),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }

    // Pre-tinted compact hero sheet (zero per-frame ctx.filter!)
    const r = renderers[tierKey];
    const flipX =
      sim.heroTier > 1 &&
      (sim.heroDir === 'w' || sim.heroDir === 'sw' || sim.heroDir === 'nw');
    drawCachedSprite(
      ctx,
      r,
      sim.heroAnim,
      hx - drawW / 2,
      footY - drawH,
      drawW,
      drawH,
      flipX,
      skin.filter,
      skin.id,
    );

    // Poisoned violet bubbles (simplified in Low Graphics mode)
    if (sim.isPoisoned) {
      if (lowGraphics) {
        ctx.fillStyle = '#c026d3';
        ctx.beginPath();
        ctx.arc(hx - 24 * layout.scale, footY - drawH * 0.62, Math.max(0, 5 * layout.scale), 0, Math.PI * 2);
        ctx.arc(hx + 24 * layout.scale, footY - drawH * 0.48, Math.max(0, 5 * layout.scale), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(192,38,211,0.75)';
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const ang = sim.time * 3.5 + (i * Math.PI) / 2;
          const bx = hx + Math.cos(ang) * 28 * layout.scale;
          const by =
            footY - drawH * 0.55 + Math.sin(ang * 2) * 14 * layout.scale;
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(0, 5.5 * layout.scale), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Rescued Fairy Owl Companion fluttering beside the hero
    if (sim.companionRescued) {
      const bobX = lowGraphics ? 0 : Math.sin(sim.time * 2.4) * 6;
      const bobY = lowGraphics ? 0 : Math.sin(sim.time * 4.5) * 9 * layout.scale;
      const owlX = hx - 44 * layout.scale + bobX;
      const owlY = footY - drawH * 0.88 + bobY;
      const owlSize = Math.max(42, 54 * layout.scale);
      drawCachedSprite(
        ctx,
        renderers.companion_owl,
        sim.companionAnim,
        owlX - owlSize / 2,
        owlY - owlSize / 2,
        owlSize,
        owlSize,
        false,
      );
    }

    // Hero Power Badge (oversized, bold, clamped cleanly below top HUD bar!)
    const badgeY = Math.max(
      viewMinY + 60,
      footY - drawH - 16 * layout.scale,
    );
    const labelText = sim.isPoisoned
      ? `${heroEffPower} (${sim.rawPower})`
      : `${sim.rawPower}`;
    drawPowerBadge(
      ctx,
      hx,
      badgeY,
      labelText,
      sim.isPoisoned ? '#7e22ce' : skin.badgeBg,
      sim.isPoisoned ? '#f0abfc' : '#fde047',
      '#ffffff',
      sim.isPoisoned ? 'poison' : 'sword',
      layout.scale * 1.15,
      lowGraphics,
    );

    ctx.restore();
  };

  // Pass 3A: Draw visible tile bases back-to-front
  const pulse = lowGraphics ? 0.85 : 0.5 + 0.5 * Math.sin(sim.time * 5.2);
  for (let i = 0; i < sortedRooms.length; i++) {
    const room = sortedRooms[i];
    if (sim.collapsedRoomIds.has(room.id)) continue;
    const p = layout.rooms.get(room.id);
    if (!p || !isRoomVisible(p, room.kind === 'boss')) continue;

    const isSecretHidden =
      Boolean(room.secret) && !sim.revealedSecretIds.has(room.id);
    const reach = isRoomReachableFromCurrent(level, sim, room.id);
    const isCurrent = room.id === sim.currentRoomId;
    const isHover = room.id === sim.hoverRoomId;
    const isHint = room.id === activeHintId;
    const isCleared = sim.clearedRoomIds.has(room.id);

    ctx.save();
    if (isSecretHidden) {
      ctx.globalAlpha = 0.9;
      if (!lowGraphics) {
        ctx.fillStyle = 'rgba(15,23,42,0.22)';
        drawDiamondPath(
          ctx,
          p.cx,
          p.cy + p.depth + 12,
          p.halfW * 0.85,
          p.halfH * 0.82,
        );
        ctx.fill();
      }

      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(p.cx - p.halfW * 0.82, p.cy);
      ctx.lineTo(p.cx, p.cy + p.halfH * 0.82);
      ctx.lineTo(p.cx, p.cy + p.halfH * 0.82 + p.depth * 0.8);
      ctx.lineTo(p.cx - p.halfW * 0.82, p.cy + p.depth * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(p.cx + p.halfW * 0.82, p.cy);
      ctx.lineTo(p.cx, p.cy + p.halfH * 0.82);
      ctx.lineTo(p.cx, p.cy + p.halfH * 0.82 + p.depth * 0.8);
      ctx.lineTo(p.cx + p.halfW * 0.82, p.cy + p.depth * 0.8);
      ctx.closePath();
      ctx.fill();

      drawDiamondPath(ctx, p.cx, p.cy, p.halfW * 0.82, p.halfH * 0.82);
      ctx.fillStyle = isHover ? '#fde047' : '#94a3b8';
      ctx.fill();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = isHover ? '#ffffff' : '#fde047';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.setLineDash([]);

      // Sparkle cracks
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.cx - 18, p.cy - 6);
      ctx.lineTo(p.cx - 2, p.cy + 4);
      ctx.lineTo(p.cx + 16, p.cy - 8);
      ctx.moveTo(p.cx - 2, p.cy + 4);
      ctx.lineTo(p.cx + 8, p.cy + 14);
      ctx.stroke();

      const glint = lowGraphics ? 1 : 0.7 + 0.3 * Math.sin(sim.time * 6);
      ctx.fillStyle = `rgba(254,240,138,${glint})`;
      ctx.font = `900 ${Math.round(22 * layout.scale)}px ${THEME.fontDisplay}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', p.cx, p.cy - 18 * layout.scale);
      ctx.restore();
      continue;
    }

    // Flat drop shadow under floating island (disabled in Low Graphics mode)
    if (!lowGraphics) {
      ctx.fillStyle = 'rgba(15,23,42,0.28)';
      ctx.beginPath();
      ctx.ellipse(
        p.cx,
        p.cy + p.depth + 16,
        Math.max(0, p.halfW * 0.88),
        Math.max(0, p.halfH * 0.62),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    const hoverLift = isHover && reach.reachable ? -4 : 0;
    const cy = p.cy + hoverLift;

    // Resolve biome tile visual state & blit pre-baked offscreen tile canvas!
    let tileVariant: TileVariant = 'normal';
    if (room.collapsing) tileVariant = 'collapsing';
    else if (room.kind === 'boss' && !sim.bossDefeated) tileVariant = 'boss';
    else if (room.kind === 'poison' || room.kind === 'poison_enemy')
      tileVariant = 'poison';
    else if (room.kind === 'secret') tileVariant = 'secret';
    else if (room.kind === 'portal') tileVariant = 'portal';
    else if (isCurrent) tileVariant = 'current';
    else if (isCleared) tileVariant = 'cleared';

    const cachedTile = getOrBakeBiomeTile(
      level.id,
      level.biome,
      tileVariant,
      p.halfW,
      p.halfH,
      p.depth,
      lowGraphics,
    );
    if (cachedTile) {
      ctx.drawImage(
        cachedTile.canvas,
        Math.round(p.cx - cachedTile.anchorX),
        Math.round(cy - cachedTile.anchorY),
        cachedTile.drawW,
        cachedTile.drawH,
      );
    } else {
      drawDiamondPath(ctx, p.cx, cy, p.halfW, p.halfH);
      ctx.fillStyle = level.biome.topFill;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = THEME.ink;
      ctx.stroke();
    }

    // Reachable highlight rim
    if (reach.reachable) {
      drawDiamondPath(ctx, p.cx, cy, p.halfW + 3, p.halfH + 2);
      if (isHint) {
        ctx.strokeStyle = `rgba(250,204,21,${lowGraphics ? 1 : 0.75 + 0.25 * pulse})`;
        ctx.lineWidth = 6;
      } else if (reach.isLocked && sim.keys <= 0) {
        ctx.strokeStyle = 'rgba(248,113,113,0.75)';
        ctx.lineWidth = 4;
      } else if (isHover) {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 6;
      } else {
        ctx.strokeStyle = lowGraphics
          ? '#fbbf24'
          : `rgba(251,191,36,${0.42 + 0.38 * pulse})`;
        ctx.lineWidth = 4;
      }
      ctx.stroke();
    }

    // Hero current room ring
    if (isCurrent) {
      ctx.strokeStyle = skin.ringColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(
        p.cx,
        cy,
        Math.max(0, p.halfW * 0.52),
        Math.max(0, p.halfH * 0.52),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    // Cleared checkmark emblem on finished tiles (non-current)
    if (
      isCleared &&
      !isCurrent &&
      room.kind !== 'start' &&
      room.kind !== 'portal' &&
      room.kind !== 'boss'
    ) {
      ctx.strokeStyle = 'rgba(16,185,129,0.65)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.cx - 12, cy);
      ctx.lineTo(p.cx - 3, cy + 9);
      ctx.lineTo(p.cx + 14, cy - 8);
      ctx.stroke();
    }

    // Companion Hint bouncing arrow beacon
    if (isHint) {
      const bob = lowGraphics ? 0 : Math.sin(sim.time * 8) * 7;
      ctx.save();
      ctx.translate(p.cx, cy - p.halfH * 2.55 + bob);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = THEME.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(-14, -8);
      ctx.lineTo(-5, -8);
      ctx.lineTo(-5, -22);
      ctx.lineTo(5, -22);
      ctx.lineTo(5, -8);
      ctx.lineTo(14, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // Pass 3B: Y-sorted entities (props, enemies, bosses, hero, owl companion)
  let heroDrawn = false;
  for (let i = 0; i < sortedRooms.length; i++) {
    const room = sortedRooms[i];
    if (sim.collapsedRoomIds.has(room.id)) continue;
    const p = layout.rooms.get(room.id);
    if (!p) continue;

    // Draw hero in depth order right before rooms farther south
    if (!heroDrawn && heroY <= p.cy) {
      drawHeroAt(heroX, heroY, heroJumpOffset);
      heroDrawn = true;
    }

    if (!isRoomVisible(p, room.kind === 'boss')) continue;

    const isSecretHidden =
      Boolean(room.secret) && !sim.revealedSecretIds.has(room.id);
    if (isSecretHidden) continue;

    const isCleared = sim.clearedRoomIds.has(room.id);
    const isCurrent = room.id === sim.currentRoomId;
    const isHover = room.id === sim.hoverRoomId;
    const hoverLift = isHover ? -4 : 0;
    const cy = p.cy + hoverLift;

    if (isCleared && room.kind !== 'portal' && room.kind !== 'boss') {
      continue;
    }

    if (room.kind === 'boss' && sim.bossDefeated) {
      const keySize = Math.max(66, 86 * layout.scale);
      const bob = lowGraphics ? 0 : Math.sin(sim.time * 4.5) * 6;
      const animState = sim.entityAnims[room.id] ?? {
        currentAction: 'other',
        currentFrame: 0,
        timer: 0,
      };
      drawCachedSprite(
        ctx,
        renderers.prop_boss_key,
        animState,
        p.cx - keySize / 2,
        cy - keySize - 10 + bob,
        keySize,
        keySize,
        false,
      );
      drawPowerBadge(
        ctx,
        p.cx,
        cy - keySize - 24,
        'KEY!',
        '#d97706',
        '#fef08a',
        '#ffffff',
        'key',
        layout.scale,
        lowGraphics,
      );
      continue;
    }

    const sprId = room.sprite;
    if (!sprId) continue;

    const renderer = renderers[sprId];
    const animState = sim.entityAnims[room.id] ?? {
      currentAction: 'idle',
      currentFrame: 0,
      timer: 0,
    };

    const isBoss = room.kind === 'boss';
    const isEnemy =
      room.kind === 'enemy' || room.kind === 'poison_enemy' || isBoss;
    const baseSize = isBoss
      ? Math.max(110, 146 * layout.scale)
      : isEnemy
        ? Math.max(76, 102 * layout.scale)
        : Math.max(62, 82 * layout.scale);

    const drawW = baseSize;
    const drawH = isBoss ? baseSize * 1.1 : baseSize;
    const footY = cy + 10 * layout.scale;
    const bob =
      lowGraphics || isEnemy || room.kind === 'trap'
        ? 0
        : Math.sin(sim.time * 3.8 + room.gx) * 5;

    ctx.save();
    // Entity contact shadow (skipped in Low Graphics mode)
    if (!lowGraphics) {
      ctx.fillStyle = 'rgba(15,23,42,0.28)';
      ctx.beginPath();
      ctx.ellipse(
        p.cx,
        cy + 5 * layout.scale,
        Math.max(0, (isBoss ? 38 : 24) * layout.scale),
        Math.max(0, (isBoss ? 14 : 9) * layout.scale),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Subtle enemy color variant tint ring
    if (room.tint) {
      ctx.fillStyle = room.tint;
      ctx.globalAlpha = lowGraphics ? 0.34 : 0.28;
      ctx.beginPath();
      ctx.ellipse(
        p.cx,
        cy + 2 * layout.scale,
        Math.max(0, (isBoss ? 48 : 30) * layout.scale),
        Math.max(0, (isBoss ? 22 : 14) * layout.scale),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    const spriteOffsetY =
      room.kind === 'portal' && isCurrent ? -12 * layout.scale : 0;

    // Brief crisp flinch recoil when monster/boss enters HURT animation
    const hurtFlash = sim.hurtFlashTimers[room.id] ?? 0;
    const isHurt = hurtFlash > 0 || animState.currentAction === 'hurt';
    const hurtJitterX = isHurt ? Math.sin(sim.time * 75) * 6 * layout.scale : 0;

    if (isHurt) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(
        p.cx,
        cy + 2 * layout.scale,
        Math.max(0, (isBoss ? 52 : 34) * layout.scale),
        Math.max(0, (isBoss ? 22 : 14) * layout.scale),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    drawCachedSprite(
      ctx,
      renderer,
      animState,
      p.cx - drawW / 2 + hurtJitterX,
      footY - drawH + bob + spriteOffsetY,
      drawW,
      drawH,
      false,
    );

    // Oversized High-Contrast Power / Effect Badge above entity (clamped cleanly below top bar!)
    const badgeY = Math.max(
      viewMinY + 60,
      footY - drawH - 16 * layout.scale + spriteOffsetY,
    );

    if (room.kind === 'enemy' || room.kind === 'poison_enemy') {
      const pVal = room.power ?? 0;
      const effectiveAfterPoison =
        room.kind === 'poison_enemy'
          ? getEffectivePower(sim.rawPower, true)
          : heroEffPower;
      const safe = effectiveAfterPoison > pVal;
      const bg = showSafeBadges
        ? safe
          ? '#059669'
          : '#dc2626'
        : '#334155';
      const border = showSafeBadges
        ? safe
          ? '#a7f3d0'
          : '#fecaca'
        : '#cbd5e1';
      drawPowerBadge(
        ctx,
        p.cx,
        badgeY,
        `${pVal}`,
        bg,
        border,
        '#ffffff',
        showSafeBadges ? (safe ? 'safe' : 'lethal') : 'sword',
        layout.scale * 1.12,
        lowGraphics,
      );
      if (room.kind === 'poison_enemy') {
        drawPowerBadge(
          ctx,
          p.cx,
          Math.max(viewMinY + 34, badgeY - 34 * layout.scale),
          'POISON',
          '#7e22ce',
          '#e9d5ff',
          '#ffffff',
          'poison',
          layout.scale * 0.78,
          lowGraphics,
        );
      }
      if (room.grantsKey) {
        drawPowerBadge(
          ctx,
          p.cx + 42 * layout.scale,
          Math.max(viewMinY + 34, badgeY - 26 * layout.scale),
          'KEY',
          '#d97706',
          '#fef08a',
          '#ffffff',
          'key',
          layout.scale * 0.76,
          lowGraphics,
        );
      }
    } else if (room.kind === 'boss') {
      const phases = room.phases ?? [{ name: 'Boss', power: room.power ?? 0 }];
      const curPhase = phases[Math.min(sim.bossPhaseIdx, phases.length - 1)];
      const safe = heroEffPower > curPhase.power;
      const bg = showSafeBadges
        ? safe
          ? '#059669'
          : '#b91c1c'
        : '#4c1d95';
      const border = showSafeBadges
        ? safe
          ? '#6ee7b7'
          : '#fca5a5'
        : '#fde047';
      drawPowerBadge(
        ctx,
        p.cx,
        badgeY,
        `${curPhase.power}`,
        bg,
        border,
        '#ffffff',
        showSafeBadges ? (safe ? 'safe' : 'lethal') : 'boss',
        layout.scale * 1.22,
        lowGraphics,
      );
      drawPowerBadge(
        ctx,
        p.cx,
        Math.max(viewMinY + 34, badgeY - 36 * layout.scale),
        phases.length > 1
          ? `PHASE ${sim.bossPhaseIdx + 1}/${phases.length}`
          : 'BOSS',
        '#581c87',
        '#fde047',
        '#fef08a',
        'boss',
        layout.scale * 0.78,
        lowGraphics,
      );
    } else if (room.kind === 'weapon') {
      drawPowerBadge(
        ctx,
        p.cx,
        badgeY,
        room.coins ? `+${room.power} +${room.coins}c` : `+${room.power ?? 0}`,
        '#0284c7',
        '#bae6fd',
        '#ffffff',
        'plus',
        layout.scale,
        lowGraphics,
      );
    } else if (room.kind === 'boost') {
      drawPowerBadge(
        ctx,
        p.cx,
        badgeY,
        `x${room.mult ?? 2}`,
        '#d97706',
        '#fef08a',
        '#ffffff',
        'mult',
        layout.scale * 1.05,
        lowGraphics,
      );
    } else if (room.kind === 'trap') {
      drawPowerBadge(
        ctx,
        p.cx,
        badgeY,
        `-${room.power ?? 0}`,
        '#b91c1c',
        '#fecaca',
        '#ffffff',
        'minus',
        layout.scale,
        lowGraphics,
      );
    } else if (room.kind === 'poison') {
      drawPowerBadge(
        ctx,
        p.cx,
        badgeY,
        '÷2',
        '#7e22ce',
        '#e9d5ff',
        '#ffffff',
        'poison',
        layout.scale,
        lowGraphics,
      );
    } else if (room.kind === 'antidote') {
      drawPowerBadge(
        ctx,
        p.cx,
        badgeY,
        room.coins ? `CURE +${room.coins}c` : 'CURE',
        '#059669',
        '#a7f3d0',
        '#ffffff',
        'cure',
        layout.scale * 0.92,
        lowGraphics,
      );
    } else if (room.kind === 'key') {
      drawPowerBadge(
        ctx,
        p.cx,
        badgeY,
        room.coins ? `KEY +${room.coins}c` : 'KEY',
        '#d97706',
        '#fef08a',
        '#ffffff',
        'key',
        layout.scale * 0.92,
        lowGraphics,
      );
    } else if (room.kind === 'treasure' || room.kind === 'secret') {
      drawPowerBadge(
        ctx,
        p.cx,
        badgeY,
        `+${room.coins ?? 0}c`,
        '#ca8a04',
        '#fef08a',
        '#ffffff',
        'coin',
        layout.scale,
        lowGraphics,
      );
    } else if (room.kind === 'companion') {
      drawPowerBadge(
        ctx,
        p.cx,
        badgeY,
        'HINT OWL',
        '#0284c7',
        '#e0f2fe',
        '#ffffff',
        'owl',
        layout.scale * 0.88,
        lowGraphics,
      );
    } else if (room.kind === 'portal') {
      drawPowerBadge(
        ctx,
        p.cx,
        badgeY,
        `WARP ${room.portalTag ?? 'A'}`,
        '#0891b2',
        '#e879f9',
        '#ffffff',
        'portal',
        layout.scale * 0.86,
        lowGraphics,
      );
    }

    ctx.restore();
  }

  if (!heroDrawn) {
    drawHeroAt(heroX, heroY, heroJumpOffset);
  }

  // 3C. Non-blocking Death Ghosts (defeated monsters/bosses finish full DEATH animation strip!)
  for (let i = 0; i < sim.deathGhosts.length; i++) {
    const g = sim.deathGhosts[i];
    if (
      g.x < viewMinX - g.w ||
      g.x > viewMaxX + g.w ||
      g.y < viewMinY - g.h ||
      g.y > viewMaxY + g.h
    ) {
      continue;
    }
    const t = Math.min(1, g.life / Math.max(0.01, g.duration));
    const frameIdx = Math.min(15, Math.floor(t * 16));
    const alpha = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4);
    const shrink = 1 - Math.max(0, t - 0.55) * 0.35;
    const dw = g.w * shrink;
    const dh = g.h * shrink;
    ctx.save();
    ctx.globalAlpha = alpha;
    drawCachedSprite(
      ctx,
      renderers[g.sprite],
      { currentAction: 'death', currentFrame: frameIdx, timer: 0 },
      g.x - dw / 2,
      g.y - dh,
      dw,
      dh,
      false,
    );
    ctx.restore();
  }

  // 4. Slash arcs (culled if offscreen)
  for (let i = 0; i < sim.slashes.length; i++) {
    const s = sim.slashes[i];
    if (
      s.x < viewMinX - 80 ||
      s.x > viewMaxX + 80 ||
      s.y < viewMinY - 80 ||
      s.y > viewMaxY + 80
    ) {
      continue;
    }
    const t = s.life / Math.max(0.01, s.maxLife);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.lineWidth = Math.max(2, (1 - t) * 14);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0, 38 + t * 24), -1.1, 1.1);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Particles (strictly capped by pool & viewport-culled)
  for (let i = 0; i < sim.particles.length; i++) {
    const pt = sim.particles[i];
    if (
      pt.x < viewMinX - 24 ||
      pt.x > viewMaxX + 24 ||
      pt.y < viewMinY - 24 ||
      pt.y > viewMaxY + 24
    ) {
      continue;
    }
    const alpha = Math.max(0, 1 - pt.life / Math.max(0.01, pt.maxLife));
    ctx.globalAlpha = alpha;
    if (pt.kind === 'confetti') {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.life * 9);
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size / 2, -pt.size / 3, pt.size, pt.size * 0.65);
      ctx.restore();
    } else if (pt.kind === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 4 * alpha;
      ctx.beginPath();
      ctx.arc(
        pt.x,
        pt.y,
        Math.max(0, pt.size * (1 + pt.life * 3.2)),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(
        pt.x,
        pt.y,
        Math.max(0, pt.size * (0.4 + 0.6 * alpha)),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 6. Rising Floating Numbers (strictly capped & viewport-culled)
  if (sim.floatingTexts.length > 0) {
    ctx.font = `900 28px ${THEME.fontDisplay}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;

    for (let i = 0; i < sim.floatingTexts.length; i++) {
      const ft = sim.floatingTexts[i];
      if (
        ft.x < viewMinX - 120 ||
        ft.x > viewMaxX + 120 ||
        ft.y < viewMinY - 60 ||
        ft.y > viewMaxY + 60
      ) {
        continue;
      }
      const t = ft.life / Math.max(0.01, ft.maxLife);
      const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
      const pop = t < 0.16 ? 0.7 + (t / 0.16) * 0.5 : 1.08;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ft.x, ft.y);
      ctx.scale(pop * ft.scale, pop * ft.scale);
      ctx.strokeStyle = ft.stroke;
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }

  ctx.restore();
}
