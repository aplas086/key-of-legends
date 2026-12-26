import { THEME } from './constants';
import { BiomePalette } from './levels';

export type TileVariant =
  | 'normal'
  | 'current'
  | 'boss'
  | 'poison'
  | 'secret'
  | 'collapsing'
  | 'portal'
  | 'cleared';

export interface CachedTileCanvas {
  canvas: HTMLCanvasElement;
  anchorX: number; // px from left edge to diamond center
  anchorY: number; // px from top edge to diamond center
  drawW: number;
  drawH: number;
}

const TILE_CACHE_MAX = 96;
const tileCache = new Map<string, CachedTileCanvas>();

export function clearTileCache(): void {
  tileCache.clear();
}

function diamondPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
}

function leftWallPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  depth: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx, cy + hh + depth);
  ctx.lineTo(cx - hw, cy + depth);
  ctx.closePath();
}

function rightWallPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  depth: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx, cy + hh + depth);
  ctx.lineTo(cx + hw, cy + depth);
  ctx.closePath();
}

function drawDaisy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#fffbeb';
  ctx.strokeStyle = THEME.ink;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, Math.max(0.8, r * 0.48), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.8, r * 0.45), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawMiniBattlement(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  withFlag: boolean,
  flagColor: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  // Warm stone block
  ctx.fillStyle = '#f3e5cc';
  ctx.strokeStyle = THEME.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(-w / 2, -h, w, h);
  ctx.fill();
  ctx.stroke();
  // Shaded right face
  ctx.fillStyle = '#d6c3a5';
  ctx.fillRect(0, -h + 1, w / 2 - 1, h - 2);
  // Top cap
  ctx.fillStyle = '#fff8ea';
  ctx.fillRect(-w / 2 - 1, -h - 3, w + 2, 4);
  ctx.strokeRect(-w / 2 - 1, -h - 3, w + 2, 4);
  if (withFlag) {
    ctx.strokeStyle = THEME.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -h - 3);
    ctx.lineTo(0, -h - 22);
    ctx.stroke();
    ctx.fillStyle = flagColor;
    ctx.beginPath();
    ctx.moveTo(0, -h - 22);
    ctx.lineTo(13, -h - 17);
    ctx.lineTo(0, -h - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawBrickWallLines(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  depth: number,
  side: 'left' | 'right',
  mortarColor: string,
  rows = 3,
): void {
  ctx.save();
  ctx.strokeStyle = mortarColor;
  ctx.lineWidth = 1.6;
  const dir = side === 'left' ? -1 : 1;
  for (let r = 1; r < rows; r++) {
    const dy = (depth * r) / rows;
    ctx.beginPath();
    ctx.moveTo(cx + dir * hw, cy + dy);
    ctx.lineTo(cx, cy + hh + dy);
    ctx.stroke();
  }
  const cols = 4;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0.5 : 0;
    const yTop = (depth * r) / rows;
    const yBot = (depth * (r + 1)) / rows;
    for (let c = 1; c < cols; c++) {
      const t = (c + offset * 0.5) / cols;
      if (t <= 0.08 || t >= 0.92) continue;
      const x = cx + dir * hw * t;
      const baseY = cy + hh * (1 - t);
      ctx.beginPath();
      ctx.moveTo(x, baseY + yTop);
      ctx.lineTo(x, baseY + yBot);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawIsoTopGrid(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  steps: number,
  strokeStyle: string,
  lineWidth = 1.4,
): void {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    // NW->SE lines
    ctx.beginPath();
    ctx.moveTo(cx - hw * (1 - t), cy - hh * t);
    ctx.lineTo(cx + hw * t, cy + hh * (1 - t));
    ctx.stroke();
    // NE->SW lines
    ctx.beginPath();
    ctx.moveTo(cx + hw * (1 - t), cy - hh * t);
    ctx.lineTo(cx - hw * t, cy + hh * (1 - t));
    ctx.stroke();
  }
  ctx.restore();
}

function paintVariantWash(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  variant: TileVariant,
): void {
  if (variant === 'normal') return;
  ctx.save();
  diamondPath(ctx, cx, cy, hw * 0.99, hh * 0.99);
  if (variant === 'current') {
    ctx.fillStyle = 'rgba(255,255,235,0.22)';
    ctx.fill();
  } else if (variant === 'boss') {
    ctx.fillStyle = 'rgba(220,38,38,0.18)';
    ctx.fill();
  } else if (variant === 'poison') {
    ctx.fillStyle = 'rgba(168,85,247,0.34)';
    ctx.fill();
  } else if (variant === 'secret') {
    ctx.fillStyle = 'rgba(250,204,21,0.36)';
    ctx.fill();
  } else if (variant === 'collapsing') {
    ctx.fillStyle = 'rgba(249,115,22,0.32)';
    ctx.fill();
  } else if (variant === 'portal') {
    ctx.fillStyle = 'rgba(34,211,238,0.28)';
    ctx.fill();
  } else if (variant === 'cleared') {
    ctx.fillStyle = 'rgba(226,232,240,0.26)';
    ctx.fill();
  }
  ctx.restore();
}

function drawThemeTile(
  ctx: CanvasRenderingContext2D,
  levelId: number,
  biome: BiomePalette,
  variant: TileVariant,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  depth: number,
  low: boolean,
): void {
  const isBoss = variant === 'boss';
  const isCollapsing = variant === 'collapsing';
  const scale = hw / 86;

  // --- WALL COLORS PER BIOME ---
  let wallLeft = biome.sideLeft;
  let wallRight = biome.sideRight;
  let topBase = biome.topFill;
  let topLight = biome.topHighlight;

  if (levelId === 1) {
    // Green Castle: sunlit emerald turf + warm-cream castle brick walls
    topBase = '#4ade80';
    topLight = '#86efac';
    wallLeft = '#f3e5cc';
    wallRight = '#cbb694';
  } else if (levelId === 2) {
    // Desert Ruins: golden rippled sandstone + carved terracotta bevels
    topBase = '#fbbf24';
    topLight = '#fde68a';
    wallLeft = '#d97706';
    wallRight = '#b45309';
  } else if (levelId === 3) {
    // Skeleton Crypt: polished slate flagstones + mossy bone catacombs
    topBase = '#64748b';
    topLight = '#94a3b8';
    wallLeft = '#475569';
    wallRight = '#334155';
  } else if (levelId === 4) {
    // Jungle Temple: jade-moss temple stonework + gold trim
    topBase = '#4ade80';
    topLight = '#bef264';
    wallLeft = '#7c5d2f';
    wallRight = '#583f1c';
  } else if (levelId === 5) {
    // Frozen Cave: glossy glacier ice + deep periwinkle faceted cliffs
    topBase = '#7dd3fc';
    topLight = '#e0f2fe';
    wallLeft = '#4f46e5';
    wallRight = '#3730a3';
  } else if (levelId === 6) {
    // Pirate Harbor: weathered timber deck + sea-foam turquoise waterline
    topBase = '#d6a468';
    topLight = '#f3d1a3';
    wallLeft = '#9a6537';
    wallRight = '#704523';
  } else if (levelId === 7) {
    // Poison Swamp: rich mossy bark/stone + purple/chartreuse ooze
    topBase = '#6b8e4e';
    topLight = '#a3e635';
    wallLeft = '#4b3b2c';
    wallRight = '#32251c';
  } else if (levelId === 8) {
    // Sky Towers: bright ivory marble + sky-bronze & cloud cushions
    topBase = '#f8fafc';
    topLight = '#ffffff';
    wallLeft = '#93c5fd';
    wallRight = '#60a5fa';
  } else if (levelId === 9) {
    // Lava Fortress: chiseled obsidian basalt + glowing tangerine magma
    topBase = '#332d3a';
    topLight = '#4c4356';
    wallLeft = '#241e2b';
    wallRight = '#17121c';
  } else if (levelId === 10) {
    // Dark Throne: royal plum-and-obsidian citadel marble + gold filigree
    topBase = '#4c1d95';
    topLight = '#6d28d9';
    wallLeft = '#2e1065';
    wallRight = '#1e0b42';
  }

  if (isCollapsing) {
    wallLeft = '#c2410c';
    wallRight = '#7c2d12';
  }

  // --- UNDER-RIM DECORATIONS (e.g., Sky clouds, Ice icicles, drawn behind/under walls) ---
  if (levelId === 8) {
    // Fluffy billowing cloud cushions tucked underneath the Sky Towers rim!
    ctx.save();
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = low ? 1.8 : 2.2;
    const puffs = [
      [-hw * 0.68, depth + hh * 0.3, 18 * scale],
      [-hw * 0.36, depth + hh * 0.68, 20 * scale],
      [0, depth + hh * 0.9, 22 * scale],
      [hw * 0.38, depth + hh * 0.68, 20 * scale],
      [hw * 0.68, depth + hh * 0.3, 18 * scale],
    ];
    for (const [px, py, r] of puffs) {
      ctx.beginPath();
      ctx.arc(cx + px, cy + py, Math.max(2, r), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Crisp white inner cloud highlight
    if (!low) {
      ctx.fillStyle = '#ffffff';
      for (const [px, py, r] of puffs) {
        ctx.beginPath();
        ctx.arc(cx + px - r * 0.14, cy + py - r * 0.16, Math.max(1, r * 0.72), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // --- LEFT & RIGHT 3D WALLS ---
  ctx.save();
  leftWallPath(ctx, cx, cy, hw, hh, depth);
  ctx.fillStyle = wallLeft;
  ctx.fill();
  rightWallPath(ctx, cx, cy, hw, hh, depth);
  ctx.fillStyle = wallRight;
  ctx.fill();

  // Clip architectural wall details cleanly inside left/right faces
  if (levelId === 1) {
    // Warm-cream castle brick walls
    ctx.save();
    leftWallPath(ctx, cx, cy, hw, hh, depth);
    ctx.clip();
    drawBrickWallLines(ctx, cx, cy, hw, hh, depth, 'left', 'rgba(120,90,60,0.48)', 3);
    ctx.restore();
    ctx.save();
    rightWallPath(ctx, cx, cy, hw, hh, depth);
    ctx.clip();
    drawBrickWallLines(ctx, cx, cy, hw, hh, depth, 'right', 'rgba(90,65,40,0.52)', 3);
    ctx.restore();
    // Emerald turf lip overhang
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = Math.max(4, 5.5 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy + 2);
    ctx.lineTo(cx, cy + hh + 2);
    ctx.lineTo(cx + hw, cy + 2);
    ctx.stroke();
  } else if (levelId === 2) {
    // Carved hieroglyphic terracotta bevels
    for (const side of ['left', 'right'] as const) {
      const dir = side === 'left' ? -1 : 1;
      ctx.save();
      if (side === 'left') leftWallPath(ctx, cx, cy, hw, hh, depth);
      else rightWallPath(ctx, cx, cy, hw, hh, depth);
      ctx.clip();
      // Horizontal terracotta band
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + dir * hw, cy + depth * 0.45);
      ctx.lineTo(cx, cy + hh + depth * 0.45);
      ctx.stroke();
      // Turquoise inlay tiles along upper bevel
      ctx.fillStyle = '#14b8a6';
      for (let i = 1; i <= 3; i++) {
        const t = i / 4;
        const gx = cx + dir * hw * t;
        const gy = cy + hh * (1 - t) + depth * 0.24;
        ctx.fillRect(gx - 4.5 * scale, gy - 3 * scale, 9 * scale, 6 * scale);
      }
      // Subtle geometric hieroglyph ticks
      if (!low) {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.6;
        for (let i = 1; i <= 3; i++) {
          const t = (i - 0.1) / 3.5;
          const gx = cx + dir * hw * t;
          const gy = cy + hh * (1 - t) + depth * 0.72;
          ctx.beginPath();
          ctx.moveTo(gx - 4 * scale, gy);
          ctx.lineTo(gx, gy - 4 * scale);
          ctx.lineTo(gx + 4 * scale, gy);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  } else if (levelId === 3) {
    // Mossy carved bone-catacomb arches
    for (const side of ['left', 'right'] as const) {
      const dir = side === 'left' ? -1 : 1;
      ctx.save();
      if (side === 'left') leftWallPath(ctx, cx, cy, hw, hh, depth);
      else rightWallPath(ctx, cx, cy, hw, hh, depth);
      ctx.clip();
      // Catacomb stone arches
      for (let i = 0; i < 3; i++) {
        const t = (i + 0.5) / 3;
        const ax = cx + dir * hw * t;
        const ay = cy + hh * (1 - t) + depth * 0.62;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ax, ay - 3 * scale, 7 * scale, Math.PI, 0);
        ctx.lineTo(ax + 7 * scale, ay + 12 * scale);
        ctx.lineTo(ax - 7 * scale, ay + 12 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      // Subtle moss dab
      if (!low) {
        ctx.fillStyle = 'rgba(45,212,191,0.32)';
        ctx.fillRect(cx + dir * hw * 0.18 - 6, cy + hh * 0.8 + 1, 12, 4);
      }
      ctx.restore();
    }
  } else if (levelId === 4) {
    // Carved gold step-trim & hanging leafy vines
    for (const side of ['left', 'right'] as const) {
      const dir = side === 'left' ? -1 : 1;
      // Gold step-trim stripe
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = Math.max(3, 4.2 * scale);
      ctx.beginPath();
      ctx.moveTo(cx + dir * hw, cy + depth * 0.25);
      ctx.lineTo(cx, cy + hh + depth * 0.25);
      ctx.stroke();
      // Hanging leafy vines
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 2.6;
      for (const t of [0.22, 0.58, 0.82]) {
        const vx = cx + dir * hw * t;
        const vy = cy + hh * (1 - t);
        const vLen = depth * (0.45 + (t % 0.3));
        ctx.beginPath();
        ctx.moveTo(vx, vy + 2);
        ctx.quadraticCurveTo(vx + dir * 4, vy + vLen * 0.5, vx - dir * 2, vy + vLen);
        ctx.stroke();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(vx - dir * 2, vy + vLen, Math.max(2.5, 4 * scale), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (levelId === 5) {
    // Deep periwinkle faceted ice cliffs
    for (const side of ['left', 'right'] as const) {
      const dir = side === 'left' ? -1 : 1;
      ctx.save();
      if (side === 'left') leftWallPath(ctx, cx, cy, hw, hh, depth);
      else rightWallPath(ctx, cx, cy, hw, hh, depth);
      ctx.clip();
      ctx.fillStyle = side === 'left' ? '#6366f1' : '#4338ca';
      ctx.beginPath();
      ctx.moveTo(cx + dir * hw * 0.15, cy + hh * 0.85);
      ctx.lineTo(cx + dir * hw * 0.58, cy + hh * 0.42 + depth * 0.85);
      ctx.lineTo(cx + dir * hw * 0.08, cy + hh + depth);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(186,230,253,0.42)';
      ctx.beginPath();
      ctx.moveTo(cx + dir * hw * 0.52, cy + hh * 0.48);
      ctx.lineTo(cx + dir * hw * 0.88, cy + hh * 0.12 + depth * 0.3);
      ctx.lineTo(cx + dir * hw * 0.58, cy + hh * 0.42 + depth * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (levelId === 6) {
    // Sea-foam turquoise waterline stones at bottom of timber dock
    for (const side of ['left', 'right'] as const) {
      const dir = side === 'left' ? -1 : 1;
      ctx.save();
      if (side === 'left') leftWallPath(ctx, cx, cy, hw, hh, depth);
      else rightWallPath(ctx, cx, cy, hw, hh, depth);
      ctx.clip();
      // Vertical timber posts
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.5;
      for (const t of [0.25, 0.55, 0.82]) {
        const px = cx + dir * hw * t;
        const py = cy + hh * (1 - t);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + depth);
        ctx.stroke();
      }
      // Sea-foam turquoise waterline band
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.moveTo(cx + dir * hw, cy + depth * 0.66);
      ctx.lineTo(cx, cy + hh + depth * 0.66);
      ctx.lineTo(cx, cy + hh + depth + 2);
      ctx.lineTo(cx + dir * hw, cy + depth + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + dir * hw, cy + depth * 0.66);
      ctx.lineTo(cx, cy + hh + depth * 0.66);
      ctx.stroke();
      ctx.restore();
    }
  } else if (levelId === 7) {
    // Glowing lavender-chartreuse ooze drips & gnarled root trim
    for (const side of ['left', 'right'] as const) {
      const dir = side === 'left' ? -1 : 1;
      // Bark ridge lines
      ctx.strokeStyle = 'rgba(20,10,5,0.5)';
      ctx.lineWidth = 1.8;
      for (const t of [0.2, 0.48, 0.76]) {
        const bx = cx + dir * hw * t;
        const by = cy + hh * (1 - t);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + dir * 2, by + depth);
        ctx.stroke();
      }
      // Glowing ooze drips
      const drips: [number, number, string][] = [
        [0.18, 0.58, '#a3e635'],
        [0.44, 0.82, '#c084fc'],
        [0.72, 0.52, '#a3e635'],
      ];
      for (const [t, lenFrac, col] of drips) {
        const dx = cx + dir * hw * t;
        const dy = cy + hh * (1 - t) + 1;
        const dh = depth * lenFrac;
        ctx.fillStyle = col;
        const rw = 7 * scale;
        const rx = dx - rw / 2;
        const rr = Math.min(rw / 2, dh / 2);
        ctx.beginPath();
        ctx.moveTo(rx + rr, dy);
        ctx.arcTo(rx + rw, dy, rx + rw, dy + dh, rr);
        ctx.arcTo(rx + rw, dy + dh, rx, dy + dh, rr);
        ctx.arcTo(rx, dy + dh, rx, dy, rr);
        ctx.arcTo(rx, dy, rx + rw, dy, rr);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (levelId === 8) {
    // Gilded sky-bronze horizontal trim on sky marble wall
    for (const side of ['left', 'right'] as const) {
      const dir = side === 'left' ? -1 : 1;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(2.5, 3.6 * scale);
      ctx.beginPath();
      ctx.moveTo(cx + dir * hw, cy + depth * 0.36);
      ctx.lineTo(cx, cy + hh + depth * 0.36);
      ctx.stroke();
    }
  } else if (levelId === 9) {
    // Glowing tangerine magma veins cracking the basalt walls
    for (const side of ['left', 'right'] as const) {
      const dir = side === 'left' ? -1 : 1;
      ctx.save();
      if (side === 'left') leftWallPath(ctx, cx, cy, hw, hh, depth);
      else rightWallPath(ctx, cx, cy, hw, hh, depth);
      ctx.clip();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(cx + dir * hw * 0.25, cy + hh * 0.75);
      ctx.lineTo(cx + dir * hw * 0.34, cy + hh * 0.66 + depth * 0.55);
      ctx.lineTo(cx + dir * hw * 0.22, cy + hh * 0.78 + depth);
      ctx.moveTo(cx + dir * hw * 0.68, cy + hh * 0.32 + depth * 0.2);
      ctx.lineTo(cx + dir * hw * 0.55, cy + hh * 0.45 + depth * 0.85);
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
  } else if (levelId === 10) {
    // Luminous magenta starlight crystal edges & gold filigree on Dark Throne
    for (const side of ['left', 'right'] as const) {
      const dir = side === 'left' ? -1 : 1;
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx + dir * hw, cy + depth * 0.28);
      ctx.lineTo(cx, cy + hh + depth * 0.28);
      ctx.stroke();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + dir * hw, cy + depth * 0.74);
      ctx.lineTo(cx, cy + hh + depth * 0.74);
      ctx.stroke();
    }
  }

  // Crisp dark-ink outlines around walls
  ctx.lineWidth = low ? 2.6 : 3.2;
  ctx.strokeStyle = THEME.ink;
  leftWallPath(ctx, cx, cy, hw, hh, depth);
  ctx.stroke();
  rightWallPath(ctx, cx, cy, hw, hh, depth);
  ctx.stroke();
  ctx.restore();

  // --- TOP DIAMOND SURFACE ---
  ctx.save();
  diamondPath(ctx, cx, cy, hw, hh);
  if (!low) {
    const grad = ctx.createLinearGradient(cx - hw, cy - hh, cx + hw, cy + hh);
    grad.addColorStop(0, topLight);
    grad.addColorStop(1, topBase);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = topBase;
  }
  ctx.fill();
  ctx.clip();

  // Biome-specific surface patterns (clipped strictly inside top diamond!)
  if (levelId === 1) {
    // Subtle sunlit turf mowing stripes
    if (!low) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.45, cy - hh);
      ctx.lineTo(cx + hw * 0.05, cy - hh);
      ctx.lineTo(cx - hw * 0.45, cy + hh);
      ctx.lineTo(cx - hw * 0.95, cy + hh);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + hw * 0.45, cy - hh);
      ctx.lineTo(cx + hw * 0.95, cy - hh);
      ctx.lineTo(cx + hw * 0.45, cy + hh);
      ctx.lineTo(cx - hw * 0.05, cy + hh);
      ctx.closePath();
      ctx.fill();
    }
    // Rounded turf rim trim
    diamondPath(ctx, cx, cy, hw * 0.85, hh * 0.85);
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else if (levelId === 2) {
    // Golden rippled sandstone wind bands & turquoise inner diamond border
    ctx.strokeStyle = 'rgba(180,83,9,0.28)';
    ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) {
      const yOff = i * hh * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.85, cy + yOff);
      ctx.quadraticCurveTo(cx, cy + yOff + 5 * scale, cx + hw * 0.85, cy + yOff - 3 * scale);
      ctx.stroke();
    }
    diamondPath(ctx, cx, cy, hw * 0.82, hh * 0.82);
    ctx.strokeStyle = '#14b8a6';
    ctx.lineWidth = 3.2;
    ctx.stroke();
  } else if (levelId === 3) {
    // Polished slate flagstones with glowing teal rune seams
    drawIsoTopGrid(ctx, cx, cy, hw, hh, 3, '#2dd4bf', low ? 1.5 : 2.1);
    diamondPath(ctx, cx, cy, hw * 0.84, hh * 0.84);
    ctx.strokeStyle = 'rgba(45,212,191,0.55)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else if (levelId === 4) {
    // Stepped jade-moss stonework & carved gold inner rim
    drawIsoTopGrid(ctx, cx, cy, hw, hh, 2, 'rgba(20,83,45,0.32)', 2);
    diamondPath(ctx, cx, cy, hw * 0.82, hh * 0.82);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 3.6;
    ctx.stroke();
  } else if (levelId === 5) {
    // Glossy glacier ice cap with crisp specular diagonal sheen!
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.48, cy - hh);
    ctx.lineTo(cx - hw * 0.14, cy - hh);
    ctx.lineTo(cx + hw * 0.56, cy + hh);
    ctx.lineTo(cx + hw * 0.22, cy + hh);
    ctx.closePath();
    ctx.fill();
    if (!low) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(cx + hw * 0.08, cy - hh);
      ctx.lineTo(cx + hw * 0.22, cy - hh);
      ctx.lineTo(cx + hw * 0.92, cy + hh);
      ctx.lineTo(cx + hw * 0.78, cy + hh);
      ctx.closePath();
      ctx.fill();
    }
    diamondPath(ctx, cx, cy, hw * 0.88, hh * 0.88);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (levelId === 6) {
    // Weathered timber deck planks with dark iron nail rivets
    const planks = 5;
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 2;
    for (let i = 1; i < planks; i++) {
      const t = i / planks;
      ctx.beginPath();
      ctx.moveTo(cx - hw * (1 - t), cy - hh * t);
      ctx.lineTo(cx + hw * t, cy + hh * (1 - t));
      ctx.stroke();
      // Nail rivets along each plank
      if (!low) {
        ctx.fillStyle = '#292524';
        const nx = cx - hw * (1 - t) + hw * 0.12;
        const ny = cy - hh * t + hh * 0.12;
        ctx.beginPath();
        ctx.arc(nx, ny, 2.2 * scale, 0, Math.PI * 2);
        ctx.arc(cx + hw * t - hw * 0.12, cy + hh * (1 - t) - hh * 0.12, 2.2 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Braided hemp rope border
    ctx.save();
    ctx.setLineDash([7 * scale, 5 * scale]);
    diamondPath(ctx, cx, cy, hw * 0.87, hh * 0.87);
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 3.8;
    ctx.stroke();
    ctx.restore();
  } else if (levelId === 7) {
    // Mossy stone/bark top with chartreuse swirl patches
    if (!low) {
      ctx.fillStyle = 'rgba(163,230,53,0.28)';
      ctx.beginPath();
      ctx.ellipse(cx - hw * 0.25, cy - hh * 0.08, 22 * scale, 10 * scale, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(192,132,252,0.34)';
      ctx.beginPath();
      ctx.ellipse(cx + hw * 0.28, cy + hh * 0.14, 18 * scale, 8 * scale, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    diamondPath(ctx, cx, cy, hw * 0.86, hh * 0.86);
    ctx.strokeStyle = '#365314';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  } else if (levelId === 8) {
    // Ivory marble flagstones + gilded sky-bronze rim + cobalt wind-rune inlay
    drawIsoTopGrid(ctx, cx, cy, hw, hh, 2, 'rgba(59,130,246,0.26)', 1.8);
    diamondPath(ctx, cx, cy, hw * 0.84, hh * 0.84);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    // Cobalt wind-rune center swirl
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 24 * scale, 12 * scale, 0, 0, Math.PI * 1.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, cy, 14 * scale, 7 * scale, 0, Math.PI * 0.4, Math.PI * 1.85);
    ctx.stroke();
  } else if (levelId === 9) {
    // Chiseled obsidian basalt plates glowing with warm tangerine magma cracks
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.56, cy - hh * 0.18);
    ctx.lineTo(cx - hw * 0.08, cy + hh * 0.05);
    ctx.lineTo(cx + hw * 0.42, cy - hh * 0.24);
    ctx.moveTo(cx - hw * 0.08, cy + hh * 0.05);
    ctx.lineTo(cx + hw * 0.18, cy + hh * 0.52);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    diamondPath(ctx, cx, cy, hw * 0.86, hh * 0.86);
    ctx.strokeStyle = 'rgba(251,146,60,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (levelId === 10) {
    // Royal plum-and-obsidian marble + burnished gold filigree
    drawIsoTopGrid(ctx, cx, cy, hw, hh, 2, 'rgba(232,121,249,0.28)', 1.8);
    diamondPath(ctx, cx, cy, hw * 0.84, hh * 0.84);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    diamondPath(ctx, cx, cy, hw * 0.72, hh * 0.72);
    ctx.strokeStyle = 'rgba(232,121,249,0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Grand crimson throne carpet trim on the boss dais!
    if (isBoss) {
      diamondPath(ctx, cx, cy, hw * 0.56, hh * 0.56);
      ctx.fillStyle = '#991b1b';
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  // Variant wash tint (keeps every room status legible!)
  paintVariantWash(ctx, cx, cy, hw, hh, variant);

  // Collapsing floor warning fissures on ANY biome
  if (isCollapsing) {
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.5, cy - hh * 0.14);
    ctx.lineTo(cx - hw * 0.08, cy + hh * 0.14);
    ctx.lineTo(cx + hw * 0.36, cy - hh * 0.22);
    ctx.moveTo(cx - hw * 0.08, cy + hh * 0.14);
    ctx.lineTo(cx + hw * 0.16, cy + hh * 0.52);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();

  // Thick crisp cartoon dark-ink diamond outline
  ctx.save();
  diamondPath(ctx, cx, cy, hw, hh);
  ctx.lineWidth = low ? 3 : 3.6;
  ctx.strokeStyle = THEME.ink;
  ctx.stroke();
  ctx.restore();

  // --- FRONT-RIM & CORNER PROPS (icicles, battlements, daisies, obelisk, candle, blossoms, barrels, mushrooms, embers) ---
  if (levelId === 5) {
    // Crisp icicle fringes hanging along front-bottom edge
    ctx.save();
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      for (const t of [0.22, 0.52, 0.78]) {
        const ix = cx + side * hw * t;
        const iy = cy + hh * (1 - t) + depth;
        const ih = (10 + (t === 0.52 ? 7 : 0)) * scale;
        ctx.beginPath();
        ctx.moveTo(ix - 5 * scale, iy - 2);
        ctx.lineTo(ix + 5 * scale, iy - 2);
        ctx.lineTo(ix, iy + ih);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Back-left & back-right mini corner motifs (placed away from sprite center & badges!)
  if (levelId === 1) {
    drawMiniBattlement(ctx, cx - hw * 0.74, cy - hh * 0.24, 15 * scale, 12 * scale, isBoss, '#ef4444');
    drawMiniBattlement(ctx, cx + hw * 0.74, cy - hh * 0.24, 15 * scale, 12 * scale, true, '#3b82f6');
    drawDaisy(ctx, cx - hw * 0.52, cy + hh * 0.16, 4.5 * scale);
    drawDaisy(ctx, cx + hw * 0.48, cy + hh * 0.2, 4 * scale);
  } else if (levelId === 2) {
    // Mini sandstone obelisk on back-left corner
    ctx.save();
    ctx.translate(cx - hw * 0.72, cy - hh * 0.2);
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = THEME.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6 * scale, 0);
    ctx.lineTo(6 * scale, 0);
    ctx.lineTo(3.5 * scale, -22 * scale);
    ctx.lineTo(0, -28 * scale);
    ctx.lineTo(-3.5 * scale, -22 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (levelId === 3) {
    // Small glowing teal crystal / wax candle on right edge
    ctx.save();
    ctx.translate(cx + hw * 0.72, cy - hh * 0.2);
    ctx.fillStyle = '#2dd4bf';
    ctx.strokeStyle = THEME.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5 * scale, 0);
    ctx.lineTo(5 * scale, 0);
    ctx.lineTo(3 * scale, -18 * scale);
    ctx.lineTo(0, -24 * scale);
    ctx.lineTo(-4 * scale, -15 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (levelId === 4) {
    // Bright pink/coral jungle orchid blossoms
    for (const [ox, oy] of [
      [-hw * 0.56, hh * 0.16],
      [hw * 0.62, -hh * 0.18],
    ]) {
      ctx.save();
      ctx.translate(cx + ox, cy + oy);
      ctx.fillStyle = '#fb7185';
      ctx.strokeStyle = THEME.ink;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 4 * scale, Math.sin(a) * 4 * scale, 3 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 0, 2.4 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (levelId === 6) {
    // Brass mooring barrel / ring accent on back-left
    ctx.save();
    ctx.translate(cx - hw * 0.72, cy - hh * 0.16);
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = THEME.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -8 * scale, 7 * scale, 9 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6.5 * scale, -10 * scale);
    ctx.lineTo(6.5 * scale, -10 * scale);
    ctx.moveTo(-6.5 * scale, -5 * scale);
    ctx.lineTo(6.5 * scale, -5 * scale);
    ctx.stroke();
    ctx.restore();
  } else if (levelId === 7) {
    // Plump purple-cap swamp mushrooms at back corner
    for (const [mx, my, s] of [
      [-hw * 0.72, -hh * 0.22, 1.0],
      [hw * 0.74, -hh * 0.2, 0.8],
    ]) {
      ctx.save();
      ctx.translate(cx + mx, cy + my);
      ctx.fillStyle = '#f5f3ff';
      ctx.strokeStyle = THEME.ink;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-3.5 * s * scale, -10 * s * scale, 7 * s * scale, 10 * s * scale);
      ctx.strokeRect(-3.5 * s * scale, -10 * s * scale, 7 * s * scale, 10 * s * scale);
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.arc(0, -10 * s * scale, 9 * s * scale, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath();
      ctx.arc(-3 * s * scale, -14 * s * scale, 2 * s * scale, 0, Math.PI * 2);
      ctx.arc(3.5 * s * scale, -12.5 * s * scale, 1.6 * s * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (levelId === 9) {
    // Jagged amber ember studs at fortress corners
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + side * hw * 0.78, cy - hh * 0.14);
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = THEME.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6 * scale, 2);
      ctx.lineTo(6 * scale, 2);
      ctx.lineTo(2 * scale, -16 * scale);
      ctx.lineTo(-4 * scale, -10 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (levelId === 10) {
    // Luminous magenta starlight crystal spires on back corners
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + side * hw * 0.76, cy - hh * 0.2);
      ctx.fillStyle = '#e879f9';
      ctx.strokeStyle = THEME.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5.5 * scale, 0);
      ctx.lineTo(5.5 * scale, 0);
      ctx.lineTo(0, -24 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

/**
 * Returns a pre-baked offscreen canvas for a biome isometric tile + state.
 * Keeps per-frame rendering ultra-fast (1 drawImage blit per room!).
 */
export function getOrBakeBiomeTile(
  levelId: number,
  biome: BiomePalette,
  variant: TileVariant,
  halfW: number,
  halfH: number,
  depth: number,
  lowGraphics: boolean,
): CachedTileCanvas | null {
  if (typeof document === 'undefined') return null;

  const qHW = Math.round(halfW / 4) * 4;
  const qHH = Math.round(halfH / 4) * 4;
  const qD = Math.round(depth / 2) * 2;
  const key = `${levelId}|${variant}|${qHW}|${qHH}|${qD}|${lowGraphics ? 1 : 0}`;
  const existing = tileCache.get(key);
  if (existing) return existing;

  const padSide = Math.ceil(qHW * 0.24);
  const padTop = Math.ceil(Math.max(38, qHH * 0.92));
  const padBottom = Math.ceil(Math.max(28, qHH * 0.86));
  const logicalW = qHW * 2 + padSide * 2;
  const logicalH = qHH * 2 + qD + padTop + padBottom;
  const anchorX = qHW + padSide;
  const anchorY = qHH + padTop;

  // Use lighter backing resolution in Low Graphics mode
  const res = lowGraphics ? 0.75 : 1.0;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(16, Math.ceil(logicalW * res));
  canvas.height = Math.max(16, Math.ceil(logicalH * res));
  const octx = canvas.getContext('2d');
  if (!octx) return null;

  octx.scale(res, res);
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = lowGraphics ? 'low' : 'medium';
  drawThemeTile(
    octx,
    levelId,
    biome,
    variant,
    anchorX,
    anchorY,
    qHW,
    qHH,
    qD,
    lowGraphics,
  );

  if (tileCache.size >= TILE_CACHE_MAX) {
    const first = tileCache.keys().next().value;
    if (first !== undefined) tileCache.delete(first);
  }
  const entry: CachedTileCanvas = {
    canvas,
    anchorX,
    anchorY,
    drawW: logicalW,
    drawH: logicalH,
  };
  tileCache.set(key, entry);
  return entry;
}
