// tslint:disable
/* eslint-disable */
import {
  HelpCircle,
  Home,
  Menu,
  Play,
  RotateCw,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { assetCache } from './assetCache';
import { getConfig, HERO_SKINS, THEME, VFX_CAPS } from './constants';
import {
  edgeKey,
  LevelSim,
  loadSaveData,
  persistSaveData,
  SaveData,
  SnapshotState,
} from './gameTypes';
import {
  clearBadgeCache,
  computeIsoLayout,
  isRoomReachableFromCurrent,
  pickRoomAtPoint,
  renderGameScene,
} from './isoRenderer';
import {
  getEffectivePower,
  LevelDef,
  LEVELS,
  RoomDef,
  verifyAllLevels,
} from './levels';
import { createSpriteRenderers, SpriteId } from './sprites';
import { SpriteRenderer } from './SpriteRenderer';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  createFixedStepper,
  gameAudio,
  GameState,
  MenuOverlay,
  prepareCanvas,
  usePageVisibility,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

const BGM_ADVENTURE_URL = 'assets/audio/bgm_adventure.mp3';
const BGM_VICTORY_URL = 'assets/audio/bgm_victory.mp3';
const TOTAL_LEVELS = LEVELS.length;

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

// Run deterministic level solvability check once on module load
verifyAllLevels();

function getHeroTier(power: number): 1 | 2 | 3 | 4 {
  if (power >= getConfig('tier4PowerThreshold')) return 4;
  if (power >= getConfig('tier3PowerThreshold')) return 3;
  if (power >= getConfig('tier2PowerThreshold')) return 2;
  return 1;
}

function createInitialSim(
  level: LevelDef,
  extraUndos: number,
  restartedThisLevel: boolean,
): LevelSim {
  const totalTreasures = level.rooms.filter((r) => r.isTreasure).length;
  const entityAnims: Record<
    string,
    { currentAction: string; currentFrame: number; timer: number }
  > = {};
  for (const r of level.rooms) {
    entityAnims[r.id] = {
      currentAction: 'idle',
      currentFrame: Math.floor(Math.random() * 16),
      timer: 0,
    };
  }
  const tier = getHeroTier(level.startPower);
  return {
    levelId: level.id,
    currentRoomId: level.startRoomId,
    rawPower: level.startPower,
    isPoisoned: false,
    keys: 0,
    coinsEarned: 0,
    clearedRoomIds: new Set<string>([level.startRoomId]),
    collapsedRoomIds: new Set<string>(),
    unlockedEdges: new Set<string>(),
    revealedSecretIds: new Set<string>(),
    companionRescued: false,
    hintUsed: false,
    hintTargetRoomId: null,
    hintTimer: 0,
    bossPhaseIdx: 0,
    bossDefeated: false,
    bossKeyClaimed: false,
    levelScore: 0,
    treasuresCollected: 0,
    totalTreasures,
    undosLeft: Math.max(0, getConfig('maxUndosPerLevel') + extraUndos),
    restartedThisLevel,
    history: [],
    heroTier: tier,
    heroDir: 'se',
    heroAnim: { currentAction: 'idle', currentFrame: 0, timer: 0 },
    heroScalePop: 0,
    tierUpRingTimer: 0,
    companionAnim: { currentAction: 'idle', currentFrame: 0, timer: 0 },
    entityAnims,
    hop: null,
    clash: null,
    defeatPending: false,
    defeatTimer: 0,
    victoryPending: false,
    victoryTimer: 0,
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    hoverRoomId: null,
    time: 0,
    queuedRoomId: null,
    hurtFlashTimers: {},
    deathGhosts: [],
    particles: [],
    floatingTexts: [],
    slashes: [],
  };
}

function makeSnapshot(sim: LevelSim): SnapshotState {
  return {
    currentRoomId: sim.currentRoomId,
    rawPower: sim.rawPower,
    isPoisoned: sim.isPoisoned,
    keys: sim.keys,
    coinsEarned: sim.coinsEarned,
    clearedRoomIds: Array.from(sim.clearedRoomIds),
    collapsedRoomIds: Array.from(sim.collapsedRoomIds),
    unlockedEdges: Array.from(sim.unlockedEdges),
    revealedSecretIds: Array.from(sim.revealedSecretIds),
    companionRescued: sim.companionRescued,
    hintUsed: sim.hintUsed,
    bossPhaseIdx: sim.bossPhaseIdx,
    levelScore: sim.levelScore,
    treasuresCollected: sim.treasuresCollected,
  };
}

function restoreSnapshot(sim: LevelSim, snap: SnapshotState): void {
  sim.currentRoomId = snap.currentRoomId;
  sim.rawPower = snap.rawPower;
  sim.isPoisoned = snap.isPoisoned;
  sim.keys = snap.keys;
  sim.coinsEarned = snap.coinsEarned;
  sim.clearedRoomIds = new Set(snap.clearedRoomIds);
  sim.collapsedRoomIds = new Set(snap.collapsedRoomIds);
  sim.unlockedEdges = new Set(snap.unlockedEdges);
  sim.revealedSecretIds = new Set(snap.revealedSecretIds);
  sim.companionRescued = snap.companionRescued;
  sim.hintUsed = snap.hintUsed;
  sim.bossPhaseIdx = snap.bossPhaseIdx;
  sim.levelScore = snap.levelScore;
  sim.treasuresCollected = snap.treasuresCollected;
  sim.heroTier = getHeroTier(sim.rawPower);
  sim.bossDefeated = false;
  sim.bossKeyClaimed = false;
  sim.defeatPending = false;
  sim.defeatTimer = 0;
  sim.victoryPending = false;
  sim.victoryTimer = 0;
  sim.hop = null;
  sim.clash = null;
  sim.hintTargetRoomId = null;
  sim.hintTimer = 0;
  sim.queuedRoomId = null;
  sim.hurtFlashTimers = {};
  sim.deathGhosts = [];
  sim.heroAnim = { currentAction: 'idle', currentFrame: 0, timer: 0 };
}

function GaugeIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <path d="M12 14l4-4" />
      <path d="M3.34 19a10 10 0 1 1 17.32 0" />
    </svg>
  );
}

function KeyIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <circle cx="8" cy="12" r="4" />
      <path d="M12 12h9" />
      <path d="M18 12v3" />
      <path d="M21 12v2" />
    </svg>
  );
}

function UndoIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true">
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
    </svg>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  const renderersRef = useRef<Record<SpriteId, SpriteRenderer> | null>(null);
  if (!renderersRef.current) {
    renderersRef.current = createSpriteRenderers();
  }

  // Load Google Fonts dynamically for distinctive cartoon fantasy typography
  useEffect(() => {
    if (document.getElementById('kol-google-fonts')) return;
    const link = document.createElement('link');
    link.id = 'kol-google-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@600;700;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  // --- PLAYGROUND SDK ---
  const { sdk, isReady } = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');

  // --- PERSISTENT SAVE DATA (loaded before initial staged preload) ---
  const [saveData, setSaveData] = useState<SaveData>(() => {
    const loaded = loadSaveData();
    assetCache.setTier(loaded.lowGraphics ? 'low' : 'normal');
    return loaded;
  });
  const saveRef = useRef(saveData);
  saveRef.current = saveData;
  const lowGraphicsRef = useRef(saveData.lowGraphics);
  lowGraphicsRef.current = saveData.lowGraphics;

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSaveData((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      lowGraphicsRef.current = next.lowGraphics;
      persistSaveData(next);
      return next;
    });
  }, []);

  // --- SINGLETON STAGED ASSET PRELOAD (active level immediate, rest lazy) ---
  const [assetsReady, setAssetsReady] = useState(false);
  const isPageVisible = usePageVisibility();
  const canvasWidth = getConfig('baseCanvasWidth') as number;
  const canvasHeight = getConfig('baseCanvasHeight') as number;

  useEffect(() => {
    let cancelled = false;
    const initialLvlIdx = Math.max(
      0,
      Math.min(LEVELS.length - 1, saveRef.current.unlockedLevel - 1),
    );
    const initialLvl = LEVELS[initialLvlIdx] ?? LEVELS[0];
    assetCache.preloadLevelAssets(initialLvl, 6).then(() => {
      if (!cancelled) setAssetsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Apply persisted SFX mute/volume on mount
  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'));
    gameAudio.setMuted(saveData.sfxMuted);
  }, []);

  // Lazily mount victory BGM only after first level clear / victory (saves weak-phone startup RAM/fetch)
  const [victoryAudioMounted, setVictoryAudioMounted] = useState(false);

  // --- OVERLAY / UI STATES ---
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isWorldMapOpen, setIsWorldMapOpen] = useState(false);
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [assistOn, setAssistOn] = useState(false);
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  const [hudSnapshot, setHudSnapshot] = useState({
    power: 5,
    effPower: 5,
    isPoisoned: false,
    keys: 0,
    coinsEarned: 0,
    undosLeft: 3,
    companionRescued: false,
    hintUsed: false,
    treasures: 0,
    totalTreasures: 1,
    bossPhaseLabel: '',
    levelName: LEVELS[0].name,
    levelSubtitle: LEVELS[0].subtitle,
    canUndo: false,
  });

  const [levelResult, setLevelResult] = useState({
    stars: 0,
    gotTreasure: false,
    noRestart: true,
    coinsEarned: 0,
    clearBonus: 0,
    finalPower: 0,
    reasonText: '',
  });

  // Track active pointer type cleanly (never gate keyboard or hard-code device checks)
  const usingTouchRef = useRef(
    typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ?? false),
  );
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      usingTouchRef.current =
        e.pointerType === 'touch' || e.pointerType === 'pen';
    };
    const onKey = () => {
      usingTouchRef.current = false;
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, []);

  // Do not remove: Playground save/resume
  const { initialLevel, initialScore, persistenceEnabled, autoStartPending } =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.max(1, Math.min(initialLevel, TOTAL_LEVELS));
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const activeLevelDef = useMemo(
    () => LEVELS.find((l) => l.id === gameState.level) ?? LEVELS[0],
    [gameState.level],
  );
  const activeLevelRef = useRef(activeLevelDef);
  activeLevelRef.current = activeLevelDef;

  const layoutRef = useRef(
    computeIsoLayout(activeLevelDef, canvasWidth, canvasHeight),
  );

  const simRef = useRef<LevelSim>(
    createInitialSim(activeLevelDef, 0, false),
  );

  // Sync HUD snapshot safely (only called on state changes, never 60fps!)
  const syncHud = useCallback((sim: LevelSim, level: LevelDef) => {
    const effPower = getEffectivePower(sim.rawPower, sim.isPoisoned);
    const bossRoom = level.rooms.find((r) => r.id === level.bossRoomId);
    const phases = bossRoom?.phases;
    const bossPhaseLabel =
      phases && phases.length > 1 && !sim.bossDefeated
        ? `Boss ${Math.min(sim.bossPhaseIdx + 1, phases.length)}/${phases.length}`
        : '';
    setHudSnapshot({
      power: sim.rawPower,
      effPower,
      isPoisoned: sim.isPoisoned,
      keys: sim.keys,
      coinsEarned: sim.coinsEarned,
      undosLeft: sim.undosLeft,
      companionRescued: sim.companionRescued,
      hintUsed: sim.hintUsed,
      treasures: sim.treasuresCollected,
      totalTreasures: sim.totalTreasures,
      bossPhaseLabel,
      levelName: level.name,
      levelSubtitle: level.subtitle,
      canUndo: sim.history.length > 0 && sim.undosLeft > 0,
    });
  }, []);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
    // Ensure resumed or jumped-to level assets are cached once (no-op if already loaded)
    void assetCache.preloadLevelAssets(activeLevelRef.current, 4);
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
      setVictoryAudioMounted(true);
      gameAudio.playVictoryFanfare();
    } else if (gameState.status === 'LEVEL_COMPLETE') {
      setVictoryAudioMounted(true);
      gameAudio.playVictoryFanfare();
    } else if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    }
  }, [gameState.status]);

  // Idle-warm hero high tiers & next level ONLY when NOT in Low Graphics mode
  useEffect(() => {
    if (!assetsReady || saveData.lowGraphics) return;
    const nextLvl = LEVELS.find((l) => l.id === gameState.level + 1);
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId = 0;
    let timeoutId = 0;
    const runWarm = () => {
      assetCache.warmLevelInBackground(activeLevelRef.current);
      if (nextLvl) assetCache.warmLevelInBackground(nextLvl);
    };
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(runWarm, { timeout: 2500 });
    } else {
      timeoutId = window.setTimeout(runWarm, 900);
    }
    return () => {
      if (idleId && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [assetsReady, gameState.level, saveData.lowGraphics]);

  useEffect(() => {
    const canHandleBackKey = gameState.status !== 'START';
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status]);

  // --- Core Lifecycle ---
  const startRun = useCallback(
    (levelNum: number, score: number, isRetry = false) => {
      const clampedLevel = Math.max(1, Math.min(TOTAL_LEVELS, levelNum));
      const levelDef = LEVELS.find((l) => l.id === clampedLevel) ?? LEVELS[0];
      levelStartScoreRef.current = score;
      prevLevelRef.current = clampedLevel;
      runWonRef.current = false;

      activeLevelRef.current = levelDef;
      layoutRef.current = computeIsoLayout(levelDef, canvasWidth, canvasHeight);
      // Lazily preload target level assets once into singleton cache (no-op if already cached)
      void assetCache.preloadLevelAssets(levelDef, 4);
      const extraUndos = assistOnRef.current ? 2 : 0;
      const newSim = createInitialSim(levelDef, extraUndos, isRetry);
      simRef.current = newSim;
      syncHud(newSim, levelDef);

      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsWorldMapOpen(false);
      setIsShopOpen(false);

      setGameState({
        status: 'PLAYING',
        level: clampedLevel,
        score,
      });

      if (sdk) {
        sdk.startGame();
      }
    },
    [sdk, canvasWidth, canvasHeight, syncHud],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current, false);
    } else {
      const target = Math.max(
        1,
        Math.min(TOTAL_LEVELS, saveRef.current.unlockedLevel),
      );
      startRun(target, 0, false);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    startRun(1, 0, false);
  }, [startRun]);

  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is in the URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  // --- Toggle Low Graphics Mode (persisted in localStorage, re-bakes compact caches cleanly) ---
  const toggleLowGraphics = useCallback(() => {
    const nextLow = !lowGraphicsRef.current;
    lowGraphicsRef.current = nextLow;
    assetCache.setTier(nextLow ? 'low' : 'normal');
    clearBadgeCache();

    // Trim existing VFX immediately down to the new tier's hard cap
    const caps = nextLow ? VFX_CAPS.low : VFX_CAPS.normal;
    const sim = simRef.current;
    if (sim.particles.length > caps.maxParticles) {
      sim.particles.length = caps.maxParticles;
    }
    if (sim.floatingTexts.length > caps.maxFloatingTexts) {
      sim.floatingTexts.length = caps.maxFloatingTexts;
    }
    if (sim.slashes.length > caps.maxSlashes) {
      sim.slashes.length = caps.maxSlashes;
    }

    // Warm active biome background & sprite sheets cleanly from singleton raw images (zero re-fetch!)
    assetCache.getBackgroundCanvas(
      activeLevelRef.current.bgKey,
      activeLevelRef.current.biome.fallbackBg,
    );

    gameAudio.playCrispClick();
    updateSave((prev) => ({ ...prev, lowGraphics: nextLow }));
  }, [updateSave]);

  // --- Capped, Recycled VFX Pool Helpers (zero unbounded array growth) ---
  const spawnBurst = useCallback(
    (
      sim: LevelSim,
      x: number,
      y: number,
      color: string,
      count: number,
      kind: 'spark' | 'confetti' | 'bubble' | 'dust' = 'spark',
      speed = 160,
    ) => {
      const low = lowGraphicsRef.current;
      const maxP = low ? VFX_CAPS.low.maxParticles : VFX_CAPS.normal.maxParticles;
      const actualCount = low
        ? Math.max(2, Math.min(4, Math.round(count * 0.25)))
        : Math.min(count, 16);

      for (let i = 0; i < actualCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const sp = (0.4 + Math.random() * 0.7) * speed;
        const vx = Math.cos(ang) * sp;
        const vy = Math.sin(ang) * sp - (kind === 'confetti' ? 85 : 22);
        const maxLife =
          kind === 'confetti'
            ? low
              ? 0.55
              : 0.8 + Math.random() * 0.35
            : 0.34 + Math.random() * 0.18;
        const size = kind === 'confetti' ? (low ? 7 : 8.5) : low ? 5 : 6 + Math.random() * 3;

        if (sim.particles.length >= maxP) {
          // Recycle oldest slot in-place to avoid GC allocation spikes
          let oldestIdx = 0;
          let maxRatio = -1;
          for (let j = 0; j < sim.particles.length; j++) {
            const ratio = sim.particles[j].life / Math.max(0.01, sim.particles[j].maxLife);
            if (ratio > maxRatio) {
              maxRatio = ratio;
              oldestIdx = j;
            }
          }
          const recycled = sim.particles[oldestIdx];
          recycled.x = x;
          recycled.y = y;
          recycled.vx = vx;
          recycled.vy = vy;
          recycled.life = 0;
          recycled.maxLife = maxLife;
          recycled.size = size;
          recycled.color = color;
          recycled.kind = kind;
        } else {
          sim.particles.push({ x, y, vx, vy, life: 0, maxLife, size, color, kind });
        }
      }
    },
    [],
  );

  const spawnFloat = useCallback(
    (
      sim: LevelSim,
      x: number,
      y: number,
      text: string,
      color: string,
      stroke = THEME.ink,
      scale = 1,
    ) => {
      const low = lowGraphicsRef.current;
      const maxF = low
        ? VFX_CAPS.low.maxFloatingTexts
        : VFX_CAPS.normal.maxFloatingTexts;
      const maxLife = low ? 0.62 : 0.78;
      if (sim.floatingTexts.length >= maxF) {
        let oldestIdx = 0;
        let maxRatio = -1;
        for (let j = 0; j < sim.floatingTexts.length; j++) {
          const ratio =
            sim.floatingTexts[j].life / Math.max(0.01, sim.floatingTexts[j].maxLife);
          if (ratio > maxRatio) {
            maxRatio = ratio;
            oldestIdx = j;
          }
        }
        const ft = sim.floatingTexts[oldestIdx];
        ft.x = x;
        ft.y = y;
        ft.vy = -66;
        ft.text = text;
        ft.color = color;
        ft.stroke = stroke;
        ft.life = 0;
        ft.maxLife = maxLife;
        ft.scale = scale;
      } else {
        sim.floatingTexts.push({
          x,
          y,
          vy: -66,
          text,
          color,
          stroke,
          life: 0,
          maxLife,
          scale,
        });
      }
    },
    [],
  );

  const spawnTierUpgradeCheck = useCallback(
    (sim: LevelSim, x: number, y: number) => {
      const nextTier = getHeroTier(sim.rawPower);
      if (nextTier > sim.heroTier) {
        sim.heroTier = nextTier;
        sim.tierUpRingTimer = 0.55;
        sim.heroScalePop = 1;
        gameAudio.playLevelUpStinger();
        spawnBurst(sim, x, y - 40, '#fde047', 16, 'confetti', 220);
        spawnFloat(sim, x, y - 108, `TIER ${nextTier}!`, '#fef08a', '#854d0e', 1.25);
        // Ensure new hero tier spritesheet is baked immediately in singleton cache
        const hId: SpriteId =
          nextTier === 4
            ? 'hero_tier4'
            : nextTier === 3
              ? 'hero_tier3'
              : 'hero_tier2';
        void assetCache.preloadKeys([`${hId}_idle`, `${hId}_attack`], 2);
      }
    },
    [spawnBurst, spawnFloat],
  );

  // --- Gameplay Actions ---
  const triggerUndo = useCallback(() => {
    const sim = simRef.current;
    const level = activeLevelRef.current;
    if (sim.hop || sim.clash) return;
    if (sim.undosLeft <= 0 || sim.history.length === 0) {
      gameAudio.playErrorBuzz();
      return;
    }
    const snap = sim.history.pop()!;
    sim.undosLeft -= 1;
    restoreSnapshot(sim, snap);
    const p = layoutRef.current.rooms.get(sim.currentRoomId);
    if (p) {
      spawnBurst(sim, p.cx, p.cy - 20, '#38bdf8', 12, 'spark', 120);
      spawnFloat(sim, p.cx, p.cy - 68, 'UNDO', '#bae6fd');
    }
    gameAudio.playCrispClick();
    if (gameStateRef.current.status === 'GAME_OVER') {
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        score: levelStartScoreRef.current + sim.levelScore,
      }));
    } else {
      setGameState((prev) => ({
        ...prev,
        score: levelStartScoreRef.current + sim.levelScore,
      }));
    }
    syncHud(sim, level);
  }, [spawnBurst, spawnFloat, syncHud]);

  const triggerHint = useCallback(() => {
    const sim = simRef.current;
    const level = activeLevelRef.current;
    if (gameStateRef.current.status !== 'PLAYING' || sim.hop || sim.clash) return;
    if (!sim.companionRescued) {
      const cage = level.rooms.find(
        (r) => r.kind === 'companion' && !sim.clearedRoomIds.has(r.id),
      );
      if (cage) {
        sim.hintTargetRoomId = cage.id;
        sim.hintTimer = 2.6;
        const p = layoutRef.current.rooms.get(cage.id);
        if (p) spawnFloat(sim, p.cx, p.cy - 78, 'RESCUE ME!', '#7dd3fc');
      }
      gameAudio.playConfirmSelect();
      return;
    }
    if (sim.hintUsed && !assistOnRef.current) {
      gameAudio.playErrorBuzz();
      return;
    }
    const gp = level.goldenPath;
    let target: string | null = null;
    for (let i = 0; i < gp.length - 1; i++) {
      const cand = gp[i + 1];
      if (!sim.clearedRoomIds.has(cand)) {
        const reach = isRoomReachableFromCurrent(level, sim, cand);
        if (reach.reachable) {
          target = cand;
          break;
        }
      }
    }
    if (!target) {
      // Fallback: find any safe adjacent uncleared room
      const fallback = level.rooms.find((r) => {
        if (sim.clearedRoomIds.has(r.id)) return false;
        const reach = isRoomReachableFromCurrent(level, sim, r.id);
        if (!reach.reachable) return false;
        if (reach.isLocked && sim.keys <= 0) return false;
        if (r.kind === 'enemy' || r.kind === 'poison_enemy') {
          const eff = getEffectivePower(
            sim.rawPower,
            sim.isPoisoned || r.kind === 'poison_enemy',
          );
          return eff > (r.power ?? 0);
        }
        return r.kind !== 'boss';
      });
      target = fallback?.id ?? null;
    }
    if (target) {
      sim.hintUsed = true;
      sim.hintTargetRoomId = target;
      sim.hintTimer = 4.2;
      gameAudio.playConfirmSelect();
      const p = layoutRef.current.rooms.get(target);
      if (p) {
        spawnBurst(sim, p.cx, p.cy - 30, '#fde047', 16, 'spark', 150);
        spawnFloat(sim, p.cx, p.cy - 82, 'GO HERE!', '#fef08a');
      }
      syncHud(sim, level);
    }
  }, [spawnBurst, spawnFloat, syncHud]);

  const attemptMoveToRoom = useCallback(
    (room: RoomDef) => {
      const sim = simRef.current;
      const level = activeLevelRef.current;
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpen ||
        isHowToPlayOpen ||
        isWorldMapOpen ||
        isShopOpen
      ) {
        return;
      }
      if (sim.defeatPending || sim.victoryPending) {
        return;
      }
      // Queue rapid tap during active hop or clash so consecutive moves feel instantaneous
      if (sim.hop || sim.clash) {
        if (room.id !== sim.hop?.toRoomId && room.id !== sim.clash?.roomId) {
          sim.queuedRoomId = room.id;
        }
        return;
      }
      sim.queuedRoomId = null;

      const reach = isRoomReachableFromCurrent(level, sim, room.id);
      if (!reach.reachable || !reach.edge) {
        if (room.id !== sim.currentRoomId) {
          const p = layoutRef.current.rooms.get(room.id);
          if (p) spawnFloat(sim, p.cx, p.cy - 40, 'NOT LINKED', '#cbd5e1', THEME.ink, 0.72);
          gameAudio.playErrorBuzz();
        }
        return;
      }

      // 1. Secret room behind cracked tile: first tap reveals it!
      if (room.secret && !sim.revealedSecretIds.has(room.id)) {
        sim.revealedSecretIds.add(room.id);
        const p = layoutRef.current.rooms.get(room.id);
        if (p) {
          spawnBurst(sim, p.cx, p.cy - 10, '#fde047', 24, 'confetti', 190);
          spawnFloat(sim, p.cx, p.cy - 54, 'SECRET!', '#fef08a', '#92400e', 1.15);
        }
        gameAudio.playChiptuneExplosion();
        return;
      }

      // 2. Locked gate check
      const ek = edgeKey(reach.edge.from, reach.edge.to);
      if (reach.isLocked) {
        if (sim.keys <= 0) {
          const p = layoutRef.current.rooms.get(room.id);
          if (p) spawnFloat(sim, p.cx, p.cy - 54, 'NEED KEY', '#fca5a5', '#7f1d1d', 0.9);
          sim.shakeTimer = 0.16;
          sim.shakeIntensity = 6;
          gameAudio.playErrorBuzz();
          return;
        }
      }

      // Save snapshot for Undo before committing move
      sim.history.push(makeSnapshot(sim));
      if (sim.history.length > 24) sim.history.shift();

      // Unlock locked edge if needed
      if (reach.isLocked && sim.keys > 0) {
        sim.keys -= 1;
        sim.unlockedEdges.add(ek);
        // Also unlock parallel key edge to same room if present (e.g. Level 6 deck/key2 -> boost1)
        for (const e of level.edges) {
          if (e.requiresKey && (e.to === room.id || e.from === room.id)) {
            if (
              level.id === 6 &&
              room.id === 'boost1' &&
              (e.from === 'deck' || e.from === 'key2')
            ) {
              sim.unlockedEdges.add(edgeKey(e.from, e.to));
            }
          }
        }
        const pa = layoutRef.current.rooms.get(sim.currentRoomId);
        const pb = layoutRef.current.rooms.get(room.id);
        if (pa && pb) {
          spawnBurst(
            sim,
            (pa.cx + pb.cx) / 2,
            (pa.cy + pb.cy) / 2,
            '#fde047',
            18,
            'spark',
            170,
          );
          spawnFloat(sim, (pa.cx + pb.cx) / 2, (pa.cy + pb.cy) / 2 - 28, 'UNLOCKED!', '#fef08a');
        }
        gameAudio.playConfirmSelect();
      }

      // Direction for 8-way Hero Tier 1 walk sprite
      const pFrom = layoutRef.current.rooms.get(sim.currentRoomId);
      const pTo = layoutRef.current.rooms.get(room.id);
      if (pFrom && pTo) {
        sim.heroDir = SpriteRenderer.get8DirFromVector(
          pTo.cx - pFrom.cx,
          pTo.cy - pFrom.cy,
          sim.heroDir,
        );
        spawnBurst(sim, pFrom.cx, pFrom.cy, 'rgba(255,255,255,0.65)', 6, 'dust', 70);
      }

      sim.hintTargetRoomId = null;
      sim.hintTimer = 0;

      sim.hop = {
        fromRoomId: sim.currentRoomId,
        toRoomId: room.id,
        progress: 0,
        duration: Math.max(0.08, getConfig('hopDurationSeconds')),
        isPortal: Boolean(reach.edge.portal),
      };
      sim.heroAnim = {
        currentAction: sim.heroTier === 1 ? `walk_${sim.heroDir}` : 'idle',
        currentFrame: 0,
        timer: 0,
      };
      gameAudio.playRetroJump();
      syncHud(sim, level);
    },
    [
      isGameMenuOpen,
      isHowToPlayOpen,
      isWorldMapOpen,
      isShopOpen,
      spawnBurst,
      spawnFloat,
      syncHud,
    ],
  );

  const resolveRoomArrival = useCallback(
    (sim: LevelSim, level: LevelDef, fromRoomId: string, roomId: string) => {
      const prevRoom = layoutRef.current.roomById.get(fromRoomId);
      const room = layoutRef.current.roomById.get(roomId);
      if (!room) return;

      // Collapse previous room permanently if marked collapsing!
      if (prevRoom?.collapsing && fromRoomId !== roomId) {
        sim.collapsedRoomIds.add(fromRoomId);
        const pp = layoutRef.current.rooms.get(fromRoomId);
        if (pp) {
          spawnBurst(sim, pp.cx, pp.cy, '#f97316', 18, 'dust', 160);
          spawnFloat(sim, pp.cx, pp.cy - 20, 'CRUMBLE!', '#fed7aa', '#7c2d12', 0.85);
        }
        gameAudio.playChiptuneExplosion();
      }

      sim.currentRoomId = roomId;
      sim.heroAnim = { currentAction: 'idle', currentFrame: 0, timer: 0 };
      const p = layoutRef.current.rooms.get(roomId);
      const rx = p?.cx ?? canvasWidth / 2;
      const ry = p?.cy ?? canvasHeight / 2;

      if (sim.clearedRoomIds.has(roomId)) {
        syncHud(sim, level);
        return;
      }

      // Apply room encounter / pickup
      if (room.kind === 'weapon') {
        const gain = room.power ?? 0;
        sim.rawPower += gain;
        sim.levelScore += gain * 10;
        spawnBurst(sim, rx, ry - 30, '#38bdf8', 16, 'spark', 165);
        spawnFloat(sim, rx, ry - 70, `+${gain}`, '#7dd3fc', '#0c4a6e', 1.15);
        if (room.coins) {
          sim.coinsEarned += room.coins;
          sim.levelScore += room.coins * 2;
          spawnFloat(sim, rx, ry - 104, `+${room.coins}c`, '#fde047', '#854d0e', 0.95);
        }
        if (room.isTreasure) sim.treasuresCollected += 1;
        gameAudio.playPowerupChime();
        sim.clearedRoomIds.add(roomId);
        spawnTierUpgradeCheck(sim, rx, ry);
      } else if (room.kind === 'boost') {
        const mult = room.mult ?? 2;
        sim.rawPower *= mult;
        sim.levelScore += sim.rawPower * 5;
        spawnBurst(sim, rx, ry - 32, '#fde047', 22, 'spark', 200);
        spawnFloat(sim, rx, ry - 76, `x${mult}!`, '#fef08a', '#92400e', 1.3);
        gameAudio.playPowerupChime();
        sim.clearedRoomIds.add(roomId);
        spawnTierUpgradeCheck(sim, rx, ry);
      } else if (room.kind === 'trap') {
        const loss = room.power ?? 0;
        sim.rawPower = Math.max(1, sim.rawPower - loss);
        sim.shakeTimer = 0.22;
        sim.shakeIntensity = 9;
        spawnBurst(sim, rx, ry - 20, '#ef4444', 16, 'spark', 160);
        spawnFloat(sim, rx, ry - 68, `-${loss}`, '#fca5a5', '#7f1d1d', 1.15);
        gameAudio.playMeleePunch();
        sim.clearedRoomIds.add(roomId);
      } else if (room.kind === 'poison') {
        sim.isPoisoned = true;
        spawnBurst(sim, rx, ry - 26, '#c026d3', 18, 'bubble', 130);
        spawnFloat(sim, rx, ry - 76, 'POISONED ÷2!', '#f0abfc', '#581c87', 1.08);
        gameAudio.playErrorBuzz();
        sim.clearedRoomIds.add(roomId);
      } else if (room.kind === 'antidote') {
        sim.isPoisoned = false;
        spawnBurst(sim, rx, ry - 28, '#34d399', 18, 'spark', 160);
        spawnFloat(sim, rx, ry - 72, 'CURED!', '#a7f3d0', '#064e3b', 1.15);
        if (room.coins) {
          sim.coinsEarned += room.coins;
          sim.levelScore += room.coins * 2;
          spawnFloat(sim, rx, ry - 106, `+${room.coins}c`, '#fde047', '#854d0e', 0.95);
        }
        if (room.isTreasure) sim.treasuresCollected += 1;
        gameAudio.playPotionGulp();
        sim.clearedRoomIds.add(roomId);
      } else if (room.kind === 'key') {
        sim.keys += 1;
        sim.levelScore += 80;
        spawnBurst(sim, rx, ry - 30, '#fbbf24', 18, 'spark', 165);
        spawnFloat(sim, rx, ry - 72, '+1 KEY', '#fef08a', '#92400e', 1.05);
        if (room.coins) {
          sim.coinsEarned += room.coins;
          sim.levelScore += room.coins * 2;
          spawnFloat(sim, rx, ry - 104, `+${room.coins}c`, '#fde047', '#854d0e', 0.95);
        }
        if (room.isTreasure) sim.treasuresCollected += 1;
        gameAudio.playCoinPickup();
        sim.clearedRoomIds.add(roomId);
      } else if (room.kind === 'treasure' || room.kind === 'secret') {
        const coins = room.coins ?? 30;
        sim.coinsEarned += coins;
        sim.levelScore += coins * 3;
        if (room.isTreasure) sim.treasuresCollected += 1;
        spawnBurst(sim, rx, ry - 30, '#fde047', 26, 'confetti', 200);
        spawnFloat(
          sim,
          rx,
          ry - 72,
          `+${coins}c`,
          '#fef08a',
          '#854d0e',
          1.2,
        );
        gameAudio.playCoinPickup();
        sim.clearedRoomIds.add(roomId);
      } else if (room.kind === 'companion') {
        sim.companionRescued = true;
        sim.levelScore += 100;
        spawnBurst(sim, rx, ry - 30, '#38bdf8', 22, 'spark', 180);
        spawnFloat(sim, rx, ry - 78, 'OWL RESCUED!', '#e0f2fe', '#075985', 1.1);
        gameAudio.playLevelUpStinger();
        sim.clearedRoomIds.add(roomId);
      } else if (room.kind === 'portal') {
        spawnBurst(sim, rx, ry - 30, '#22d3ee', 20, 'spark', 190);
        gameAudio.playConfirmSelect();
        // Do not mark cleared so player can warp back if needed
      } else if (room.kind === 'poison_enemy') {
        sim.isPoisoned = true;
        spawnBurst(sim, rx, ry - 26, '#c026d3', 16, 'bubble', 120);
        spawnFloat(sim, rx, ry - 108, 'POISONED!', '#f0abfc', '#581c87', 0.96);
        const eff = getEffectivePower(sim.rawPower, true);
        const won = eff > (room.power ?? 0);
        const baseClash = getConfig('clashDurationSeconds');
        sim.clash = {
          roomId,
          progress: 0,
          duration: won ? baseClash * 1.08 : baseClash * 1.45,
          won,
          phaseIndex: 0,
          nextPhasePending: false,
          hitApplied: false,
        };
        sim.heroAnim = { currentAction: 'attack', currentFrame: 0, timer: 0 };
        sim.entityAnims[roomId] = { currentAction: 'attack', currentFrame: 0, timer: 0 };
        gameAudio.playSwordClash();
      } else if (room.kind === 'enemy') {
        const eff = getEffectivePower(sim.rawPower, sim.isPoisoned);
        const won = eff > (room.power ?? 0);
        const baseClash = getConfig('clashDurationSeconds');
        sim.clash = {
          roomId,
          progress: 0,
          duration: won ? baseClash * 1.08 : baseClash * 1.45,
          won,
          phaseIndex: 0,
          nextPhasePending: false,
          hitApplied: false,
        };
        sim.heroAnim = { currentAction: 'attack', currentFrame: 0, timer: 0 };
        sim.entityAnims[roomId] = { currentAction: 'attack', currentFrame: 0, timer: 0 };
        gameAudio.playSwordClash();
      } else if (room.kind === 'boss') {
        const phases = room.phases ?? [{ name: 'Boss', power: room.power ?? 0 }];
        const curPhase = phases[Math.min(sim.bossPhaseIdx, phases.length - 1)];
        const eff = getEffectivePower(sim.rawPower, sim.isPoisoned);
        const won = eff > curPhase.power;
        const baseClash = getConfig('clashDurationSeconds');
        sim.clash = {
          roomId,
          progress: 0,
          duration: won ? baseClash * 1.2 : baseClash * 1.55,
          won,
          phaseIndex: sim.bossPhaseIdx,
          nextPhasePending: phases.length > 1 && sim.bossPhaseIdx < phases.length - 1,
          hitApplied: false,
        };
        sim.heroAnim = { currentAction: 'attack', currentFrame: 0, timer: 0 };
        sim.entityAnims[roomId] = { currentAction: 'attack', currentFrame: 0, timer: 0 };
        gameAudio.playSwordClash();
      }

      setGameState((prev) => ({
        ...prev,
        score: levelStartScoreRef.current + sim.levelScore,
      }));
      syncHud(sim, level);
    },
    [canvasWidth, canvasHeight, spawnBurst, spawnFloat, spawnTierUpgradeCheck, syncHud],
  );

  // --- Complete Level / Save Stars & Coins ---
  const finalizeLevelWin = useCallback(
    (sim: LevelSim, level: LevelDef) => {
      const gotTreasure =
        sim.totalTreasures === 0 || sim.treasuresCollected >= sim.totalTreasures;
      const noRestart = !sim.restartedThisLevel;
      const stars = 1 + (gotTreasure ? 1 : 0) + (noRestart ? 1 : 0);
      const totalLevelCoins = sim.coinsEarned + level.clearBonusCoins;

      updateSave((prev) => {
        const prevStars = prev.starsByLevel[level.id] ?? 0;
        const prevBest = prev.bestPowerByLevel[level.id] ?? 0;
        return {
          ...prev,
          unlockedLevel: Math.max(
            prev.unlockedLevel,
            Math.min(TOTAL_LEVELS, level.id + 1),
          ),
          starsByLevel: {
            ...prev.starsByLevel,
            [level.id]: Math.max(prevStars, stars),
          },
          bestPowerByLevel: {
            ...prev.bestPowerByLevel,
            [level.id]: Math.max(prevBest, sim.rawPower),
          },
          coins: prev.coins + totalLevelCoins,
        };
      });

      setLevelResult({
        stars,
        gotTreasure,
        noRestart,
        coinsEarned: sim.coinsEarned,
        clearBonus: level.clearBonusCoins,
        finalPower: sim.rawPower,
        reasonText: '',
      });

      const finalScore = levelStartScoreRef.current + sim.levelScore + level.clearBonusCoins * 5;
      const isFinalLevel = level.id >= TOTAL_LEVELS;
      setGameState((prev) => ({
        ...prev,
        score: finalScore,
        status: isFinalLevel ? 'VICTORY' : 'LEVEL_COMPLETE',
      }));
    },
    [updateSave],
  );

  // --- Update Loop (runs via ref, zero reactive deps churn) ---
  const update = (dt: number) => {
    const sim = simRef.current;
    const level = activeLevelRef.current;
    const renderers = renderersRef.current;
    if (!renderers) return;

    sim.time += dt;

    const low = lowGraphicsRef.current;

    // Zero-allocation in-place sprite animation updates (throttled gently in Low Graphics mode)
    const heroRenderer =
      renderers[
        sim.heroTier === 4
          ? 'hero_tier4'
          : sim.heroTier === 3
            ? 'hero_tier3'
            : sim.heroTier === 2
              ? 'hero_tier2'
              : 'hero_tier1'
      ];
    const heroAnimSpeed = sim.hop || sim.clash ? 1.35 : low ? 0.65 : 1;
    heroRenderer.advanceStateInPlace(sim.heroAnim, dt, heroAnimSpeed);
    if (sim.companionRescued) {
      renderers.companion_owl.advanceStateInPlace(sim.companionAnim, dt, low ? 0.6 : 1);
    }
    const entitySpeed = low ? 0.55 : 1;
    for (let i = 0; i < level.rooms.length; i++) {
      const r = level.rooms[i];
      if (!r.sprite || sim.collapsedRoomIds.has(r.id)) continue;
      if (sim.clearedRoomIds.has(r.id) && r.kind !== 'portal' && r.kind !== 'boss') {
        continue;
      }
      const curAnim = sim.entityAnims[r.id];
      if (!curAnim) continue;
      renderers[r.sprite].advanceStateInPlace(curAnim, dt, entitySpeed);
    }

    // Update timers & particles (faster snappy recovery)
    if (sim.heroScalePop > 0) sim.heroScalePop = Math.max(0, sim.heroScalePop - dt * 4.2);
    if (sim.tierUpRingTimer > 0) sim.tierUpRingTimer = Math.max(0, sim.tierUpRingTimer - dt);
    if (sim.shakeTimer > 0) sim.shakeTimer = Math.max(0, sim.shakeTimer - dt);
    if (sim.hintTimer > 0) {
      sim.hintTimer = Math.max(0, sim.hintTimer - dt);
      if (sim.hintTimer === 0) sim.hintTargetRoomId = null;
    }

    for (let i = sim.particles.length - 1; i >= 0; i--) {
      const pt = sim.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        sim.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.kind === 'confetti' ? 240 : pt.kind === 'bubble' ? -90 : 180) * dt;
    }
    for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
      const ft = sim.floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        sim.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
    }
    for (let i = sim.slashes.length - 1; i >= 0; i--) {
      const s = sim.slashes[i];
      s.life += dt;
      if (s.life >= s.maxLife) sim.slashes.splice(i, 1);
    }
    for (const rid in sim.hurtFlashTimers) {
      const next = sim.hurtFlashTimers[rid] - dt;
      if (next <= 0) delete sim.hurtFlashTimers[rid];
      else sim.hurtFlashTimers[rid] = next;
    }
    for (let i = sim.deathGhosts.length - 1; i >= 0; i--) {
      const g = sim.deathGhosts[i];
      g.life += dt;
      if (g.life >= g.duration) sim.deathGhosts.splice(i, 1);
    }

    if (
      gameStateRef.current.status !== 'PLAYING' ||
      isGameMenuOpen ||
      isHowToPlayOpen ||
      isWorldMapOpen ||
      isShopOpen
    ) {
      return;
    }

    if (sim.hitStopTimer > 0) {
      sim.hitStopTimer = Math.max(0, sim.hitStopTimer - dt);
      return;
    }

    // 1. Hop arc animation
    if (sim.hop) {
      sim.hop.progress += dt / Math.max(0.05, sim.hop.duration);
      if (sim.hop.progress >= 1) {
        const { fromRoomId, toRoomId } = sim.hop;
        sim.hop = null;
        resolveRoomArrival(sim, level, fromRoomId, toRoomId);
        // Execute rapid queued tap immediately if we didn't enter a clash/win/loss
        if (
          !sim.clash &&
          !sim.defeatPending &&
          !sim.victoryPending &&
          sim.queuedRoomId
        ) {
          const nextId = sim.queuedRoomId;
          sim.queuedRoomId = null;
          const nextRoom = layoutRef.current.roomById.get(nextId);
          if (nextRoom) attemptMoveToRoom(nextRoom);
        }
      }
      return;
    }

    // 2. Combat clash sequence
    if (sim.clash) {
      sim.clash.progress += dt / Math.max(0.08, sim.clash.duration);
      const room = layoutRef.current.roomById.get(sim.clash.roomId);
      const p = room ? layoutRef.current.rooms.get(room.id) : null;
      const rx = p?.cx ?? canvasWidth / 2;
      const ry = p?.cy ?? canvasHeight / 2;

      if (!sim.clash.hitApplied && sim.clash.progress >= 0.42 && room) {
        sim.clash.hitApplied = true;
        sim.hitStopTimer = getConfig('hitStopSeconds');
        sim.shakeTimer = room.kind === 'boss' ? 0.18 : 0.1;
        sim.shakeIntensity = room.kind === 'boss' ? 10 : 5;
        const maxSlashes = low ? VFX_CAPS.low.maxSlashes : VFX_CAPS.normal.maxSlashes;
        if (sim.slashes.length >= maxSlashes) sim.slashes.shift();
        sim.slashes.push({
          x: rx,
          y: ry - 40,
          life: 0,
          maxLife: 0.15,
          angle: Math.random() * Math.PI * 2,
          color: sim.clash.won ? '#fef08a' : '#f87171',
        });

        if (sim.clash.won) {
          // Switch monster/boss cleanly into HURT reaction frame burst on hero strike!
          sim.entityAnims[room.id] = { currentAction: 'hurt', currentFrame: 0, timer: 0 };
          sim.hurtFlashTimers[room.id] = 0.14;
          const gain =
            room.kind === 'boss'
              ? (room.phases?.[sim.clash.phaseIndex]?.power ?? room.power ?? 0)
              : (room.power ?? 0);
          sim.rawPower += gain;
          sim.levelScore += gain * 15;
          sim.heroScalePop = 0.85;
          spawnBurst(sim, rx, ry - 40, '#fde047', room.kind === 'boss' ? 28 : 16, 'spark', 210);
          spawnFloat(sim, rx, ry - 86, `+${gain}`, '#6ee7b7', '#064e3b', 1.25);
          if (room.kind === 'boss' && sim.clash.nextPhasePending) {
            spawnFloat(
              sim,
              rx,
              ry - 122,
              `PHASE ${sim.clash.phaseIndex + 1} DOWN!`,
              '#fde047',
              '#581c87',
              1.05,
            );
          } else {
            if (room.grantsKey) {
              sim.keys += 1;
              spawnFloat(sim, rx + 26, ry - 116, '+1 KEY', '#fef08a', '#92400e', 0.95);
            }
            if (room.coins) {
              sim.coinsEarned += room.coins;
              sim.levelScore += room.coins * 2;
              spawnFloat(sim, rx - 24, ry - 116, `+${room.coins}c`, '#fde047', '#854d0e', 0.92);
            }
            if (room.isTreasure) sim.treasuresCollected += 1;
          }
          gameAudio.playMeleePunch();
          spawnTierUpgradeCheck(sim, rx, ry);
          setGameState((prev) => ({
            ...prev,
            score: levelStartScoreRef.current + sim.levelScore,
          }));
          syncHud(sim, level);
        } else {
          spawnBurst(sim, rx, ry - 36, '#ef4444', 22, 'spark', 180);
          spawnFloat(sim, rx, ry - 86, 'TOO STRONG!', '#fca5a5', '#7f1d1d', 1.2);
          gameAudio.playDefeatMotif();
        }
      }

      if (sim.clash.progress >= 1 && room) {
        const finishedClash = sim.clash;
        sim.clash = null;
        sim.heroAnim = { currentAction: 'idle', currentFrame: 0, timer: 0 };
        sim.entityAnims[room.id] = { currentAction: 'idle', currentFrame: 0, timer: 0 };

        if (!finishedClash.won) {
          const enemyP =
            room.kind === 'boss'
              ? (room.phases?.[finishedClash.phaseIndex]?.power ?? room.power ?? 0)
              : (room.power ?? 0);
          const heroEff = getEffectivePower(sim.rawPower, sim.isPoisoned);
          setLevelResult({
            stars: 0,
            gotTreasure: false,
            noRestart: false,
            coinsEarned: sim.coinsEarned,
            clearBonus: 0,
            finalPower: sim.rawPower,
            reasonText: `Your power (${heroEff}) needs to exceed ${enemyP}. Try another route or Undo!`,
          });
          sim.queuedRoomId = null;
          sim.defeatPending = true;
          sim.defeatTimer = 0.22;
          return;
        }

        if (room.kind === 'boss' && finishedClash.nextPhasePending) {
          // Immediately trigger next phase of Shadow Monarch!
          sim.bossPhaseIdx += 1;
          const nextPhase = room.phases![sim.bossPhaseIdx];
          const eff = getEffectivePower(sim.rawPower, sim.isPoisoned);
          sim.clash = {
            roomId: room.id,
            progress: 0,
            duration: getConfig('clashDurationSeconds') * 1.05,
            won: eff > nextPhase.power,
            phaseIndex: sim.bossPhaseIdx,
            nextPhasePending: sim.bossPhaseIdx < room.phases!.length - 1,
            hitApplied: false,
          };
          sim.heroAnim = { currentAction: 'attack', currentFrame: 0, timer: 0 };
          sim.entityAnims[room.id] = { currentAction: 'attack', currentFrame: 0, timer: 0 };
          gameAudio.playSwordClash();
          syncHud(sim, level);
          return;
        }

        // Spawn non-blocking DEATH animation ghost so hero can keep moving immediately!
        if (room.sprite) {
          const isBoss = room.kind === 'boss';
          const baseSize = isBoss
            ? Math.max(110, 146 * layoutRef.current.scale)
            : Math.max(76, 102 * layoutRef.current.scale);
          const footY = ry + 10 * layoutRef.current.scale;
          sim.deathGhosts.push({
            roomId: room.id,
            sprite: room.sprite,
            x: rx,
            y: footY,
            w: baseSize,
            h: isBoss ? baseSize * 1.1 : baseSize,
            isBoss,
            life: 0,
            duration: isBoss ? 0.44 : 0.28,
            tint: room.tint,
          });
        }

        sim.clearedRoomIds.add(room.id);
        if (room.kind === 'boss') {
          sim.queuedRoomId = null;
          sim.bossDefeated = true;
          sim.bossKeyClaimed = true;
          spawnBurst(sim, rx, ry - 48, '#fde047', 24, 'confetti', 260);
          spawnFloat(sim, rx, ry - 110, 'BOSS KEY!', '#fef08a', '#854d0e', 1.35);
          sim.victoryPending = true;
          sim.victoryTimer = 0.68;
          gameAudio.playLevelUpStinger();
        }
        syncHud(sim, level);

        // Fire rapid queued tap right after non-boss combat resolves
        if (
          !sim.victoryPending &&
          !sim.defeatPending &&
          sim.queuedRoomId
        ) {
          const nextId = sim.queuedRoomId;
          sim.queuedRoomId = null;
          const nextRoom = layoutRef.current.roomById.get(nextId);
          if (nextRoom) attemptMoveToRoom(nextRoom);
        }
      }
      return;
    }

    // 3. Defeat delay before modal
    if (sim.defeatPending) {
      sim.defeatTimer -= dt;
      if (sim.defeatTimer <= 0) {
        sim.defeatPending = false;
        setGameState((prev) => ({ ...prev, status: 'GAME_OVER' }));
      }
      return;
    }

    // 4. Victory celebration delay before Level Complete / Campaign Victory
    if (sim.victoryPending) {
      sim.victoryTimer -= dt;
      if (sim.victoryTimer <= 0) {
        sim.victoryPending = false;
        finalizeLevelWin(sim, level);
      }
    }
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    const low = lowGraphicsRef.current;
    const maxDpr = low ? VFX_CAPS.low.maxDpr : VFX_CAPS.normal.maxDpr;
    prepareCanvas(ctx, canvasWidth, canvasHeight, maxDpr);
    const renderers = renderersRef.current;
    if (!renderers) return;
    renderGameScene(
      ctx,
      canvasWidth,
      canvasHeight,
      activeLevelRef.current,
      layoutRef.current,
      simRef.current,
      renderers,
      saveRef.current.equippedSkin,
      getConfig('showSafeBadges'),
      assistOnRef.current,
      low,
    );
  };

  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  const drawCanvasFrame = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) drawRef.current(ctx);
  }, []);

  // Main animation loop (zero reactive game state dependencies churn)
  useEffect(() => {
    if (!isPageVisible || !assetsReady) return;
    stepperRef.current = createFixedStepper(
      getConfig('stepMs'),
      getConfig('maxSubSteps'),
    );
    let raf = 0;
    const loop = (time: number) => {
      stepperRef.current?.(time, (dt) => updateRef.current(dt));
      drawCanvasFrame();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [assetsReady, drawCanvasFrame, isPageVisible]);

  // --- Pointer Interactions on Canvas ---
  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvasWidth) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * canvasHeight) / Math.max(1, rect.height),
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasCoords(e);
    const tol = usingTouchRef.current ? 0.16 : 0.04;
    const hit = pickRoomAtPoint(
      activeLevelRef.current,
      layoutRef.current,
      simRef.current,
      pt.x,
      pt.y,
      tol,
    );
    simRef.current.hoverRoomId = hit?.id ?? null;
    e.currentTarget.style.cursor = hit ? 'pointer' : 'default';
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = toCanvasCoords(e);
    const tol =
      e.pointerType === 'touch' || e.pointerType === 'pen' ? 0.16 : 0.05;
    const hit = pickRoomAtPoint(
      activeLevelRef.current,
      layoutRef.current,
      simRef.current,
      pt.x,
      pt.y,
      tol,
    );
    if (hit) {
      attemptMoveToRoom(hit);
    }
  };

  // --- Keyboard Shortcuts (Z=Undo, R=Restart, H=Hint, M=Mute, Esc=Menu, Arrows=Move) ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();

      if (key === 'escape') {
        if (e.repeat) return;
        if (isHowToPlayOpen) {
          setIsHowToPlayOpen(false);
          return;
        }
        if (isShopOpen) {
          setIsShopOpen(false);
          return;
        }
        if (isWorldMapOpen) {
          setIsWorldMapOpen(false);
          return;
        }
        if (gameStateRef.current.status === 'START') {
          exitChat({}).catch(() => {});
          return;
        }
        if (gameStateRef.current.status === 'PLAYING') {
          setIsGameMenuOpen((prev) => !prev);
          return;
        }
        setGameState((prev) => ({ ...prev, status: 'START' }));
        return;
      }

      if (key === 'm') {
        const nextMuted = gameAudio.toggleMute();
        updateSave((prev) => ({
          ...prev,
          sfxMuted: nextMuted,
          musicMuted: nextMuted,
        }));
        return;
      }

      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpen ||
        isHowToPlayOpen ||
        isWorldMapOpen ||
        isShopOpen
      ) {
        return;
      }

      if (key === 'z') {
        triggerUndo();
      } else if (key === 'r') {
        startRun(gameStateRef.current.level, levelStartScoreRef.current, true);
      } else if (key === 'h') {
        triggerHint();
      } else if (
        ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(key)
      ) {
        const dirVec =
          key === 'arrowright' || key === 'd'
            ? { dx: 1, dy: 0 }
            : key === 'arrowleft' || key === 'a'
              ? { dx: -1, dy: 0 }
              : key === 'arrowup' || key === 'w'
                ? { dx: 0, dy: -1 }
                : { dx: 0, dy: 1 };
        const sim = simRef.current;
        const level = activeLevelRef.current;
        const curP = layoutRef.current.rooms.get(sim.currentRoomId);
        if (!curP) return;
        let best: RoomDef | null = null;
        let bestDot = 0.25;
        for (const r of level.rooms) {
          const reach = isRoomReachableFromCurrent(level, sim, r.id);
          if (!reach.reachable) continue;
          const rp = layoutRef.current.rooms.get(r.id);
          if (!rp) continue;
          const vx = rp.cx - curP.cx;
          const vy = rp.cy - curP.cy;
          const len = Math.hypot(vx, vy) || 1;
          const dot = (vx / len) * dirVec.dx + (vy / len) * dirVec.dy;
          if (dot > bestDot) {
            bestDot = dot;
            best = r;
          }
        }
        if (best) {
          e.preventDefault();
          attemptMoveToRoom(best);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isHowToPlayOpen,
    isShopOpen,
    isWorldMapOpen,
    isGameMenuOpen,
    exitChat,
    triggerUndo,
    triggerHint,
    startRun,
    attemptMoveToRoom,
    updateSave,
  ]);

  // --- Audio Props (singleton mounted tracks prevent re-fetching / re-decoding) ---
  const isVictoryScreen =
    gameState.status === 'VICTORY' || gameState.status === 'LEVEL_COMPLETE';
  const wantsMusic =
    assetsReady &&
    (gameState.status === 'PLAYING' ||
      isVictoryScreen ||
      isWorldMapOpen ||
      isShopOpen) &&
    !isGameMenuOpen;
  const isAdventurePlaying = wantsMusic && !isVictoryScreen;
  const isVictoryPlaying = wantsMusic && isVictoryScreen;

  const totalStarsEarned = Object.values(saveData.starsByLevel).reduce(
    (sum, s) => sum + s,
    0,
  );
  const currentSkin =
    HERO_SKINS.find((s) => s.id === saveData.equippedSkin) ?? HERO_SKINS[0];

  const handleBuyOrEquipSkin = (skinId: string, cost: number) => {
    if (saveData.unlockedSkins.includes(skinId)) {
      gameAudio.playConfirmSelect();
      updateSave((prev) => ({ ...prev, equippedSkin: skinId }));
      return;
    }
    if (saveData.coins >= cost) {
      gameAudio.playLevelUpStinger();
      updateSave((prev) => ({
        ...prev,
        coins: prev.coins - cost,
        unlockedSkins: [...prev.unlockedSkins, skinId],
        equippedSkin: skinId,
      }));
    } else {
      gameAudio.playErrorBuzz();
    }
  };

  return (
    <div
      className="fixed inset-0 w-screen h-screen overflow-hidden touch-none flex flex-col items-center bg-[#1e1b2e] text-white select-none"
      style={{ fontFamily: THEME.fontBody }}>
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-sky-600 via-indigo-800 to-slate-950 text-white gap-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-400 border-4 border-amber-100 flex items-center justify-center shadow-2xl animate-bounce">
            <Sparkles size={34} className="text-slate-950" />
          </div>
          <div
            className="text-2xl font-bold tracking-wide text-amber-200"
            style={{ fontFamily: THEME.fontDisplay }}>
            Key of Legends
          </div>
          <div className="text-xs font-semibold text-sky-100/90">
            Preparing your realm...
          </div>
        </div>
      )}

      <BackgroundMusic
        url={BGM_ADVENTURE_URL}
        isPlaying={isAdventurePlaying}
        isMuted={saveData.musicMuted}
      />
      {(victoryAudioMounted || isVictoryScreen) && (
        <BackgroundMusic
          url={BGM_VICTORY_URL}
          isPlaying={isVictoryPlaying}
          isMuted={saveData.musicMuted}
        />
      )}

      {/* COMPACT TOP HUD BAR (<=56px landscape, fits 360px portrait with zero overflow) */}
      <header className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1.5 bg-slate-950/80 border-b-2 border-amber-400/40 z-20 shrink-0 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
          {/* Level Pill */}
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setIsWorldMapOpen(true);
            }}
            className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-900/90 border border-indigo-400/70 text-[10px] sm:text-xs font-bold text-indigo-100 whitespace-nowrap hover:bg-indigo-800 transition-colors"
            style={{ fontFamily: THEME.fontDisplay }}>
            <span>Lv {gameState.level}/{TOTAL_LEVELS}</span>
            <span className="max-[400px]:hidden text-amber-200">
              {activeLevelDef.name}
            </span>
          </button>

          {/* Power Pill */}
          <div
            className={`flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] sm:text-xs font-extrabold whitespace-nowrap ${
              hudSnapshot.isPoisoned
                ? 'bg-purple-800 border-fuchsia-300 text-fuchsia-100'
                : 'bg-blue-900 border-amber-300 text-amber-100'
            }`}
            style={{ fontFamily: THEME.fontDisplay }}>
            <Zap size={12} className="text-amber-300 shrink-0" />
            <span>
              {hudSnapshot.isPoisoned
                ? `${hudSnapshot.effPower} (${hudSnapshot.power})`
                : hudSnapshot.power}
            </span>
          </div>

          {/* Coins Pill */}
          <div
            className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-900/90 border border-amber-300/80 text-[10px] sm:text-xs font-bold text-amber-100 whitespace-nowrap"
            style={{ fontFamily: THEME.fontDisplay }}>
            <Star size={12} className="text-amber-300 fill-amber-300 shrink-0" />
            <span>{saveData.coins + hudSnapshot.coinsEarned}</span>
          </div>

          {/* Keys Pill */}
          <div
            className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-800/90 border border-cyan-300/70 text-[10px] sm:text-xs font-bold text-cyan-100 whitespace-nowrap"
            style={{ fontFamily: THEME.fontDisplay }}>
            <KeyIcon size={12} />
            <span>{hudSnapshot.keys}</span>
          </div>

          {hudSnapshot.bossPhaseLabel && (
            <div className="max-[420px]:hidden flex items-center gap-1 px-2 py-0.5 rounded-full bg-fuchsia-900/90 border border-fuchsia-300 text-[10px] sm:text-xs font-bold text-fuchsia-100 whitespace-nowrap">
              {hudSnapshot.bossPhaseLabel}
            </div>
          )}
        </div>

        {/* Right group: compact Undo, Hint, Restart + exclusive Menu button */}
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0 shrink-0">
          {gameState.status === 'PLAYING' && (
            <>
              <button
                type="button"
                onClick={triggerUndo}
                disabled={!hudSnapshot.canUndo}
                aria-label="Undo move"
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-500 text-[10px] sm:text-xs font-bold text-white whitespace-nowrap transition-colors">
                <UndoIcon size={12} />
                <span>{hudSnapshot.undosLeft}</span>
              </button>

              <button
                type="button"
                onClick={triggerHint}
                aria-label="Companion Hint"
                className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
                  hudSnapshot.companionRescued && (!hudSnapshot.hintUsed || assistOn)
                    ? 'bg-sky-600 hover:bg-sky-500 border-sky-200 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-500 text-sky-200'
                }`}>
                <Sparkles size={12} />
                <span className="max-[400px]:hidden">Hint</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  startRun(gameState.level, levelStartScoreRef.current, true);
                }}
                aria-label="Restart level"
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-500 text-[10px] sm:text-xs font-bold text-white whitespace-nowrap transition-colors">
                <RotateCw size={12} />
              </button>
            </>
          )}

          {/* Compact Low Graphics Toggle */}
          <button
            type="button"
            onClick={toggleLowGraphics}
            aria-label={`Low Graphics ${saveData.lowGraphics ? 'On' : 'Off'}`}
            title="Toggle Low Graphics mode for smoother FPS"
            className={`shrink-0 flex items-center gap-1 px-1.5 py-1 rounded-lg border text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
              saveData.lowGraphics
                ? 'bg-emerald-500 border-emerald-200 text-slate-950'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-500 text-slate-200'
            }`}>
            <GaugeIcon size={12} />
            <span className="max-[400px]:hidden">
              {saveData.lowGraphics ? 'Low GFX: On' : 'Low GFX'}
            </span>
          </button>

          {/* Persistent Top-Right Game Menu Button */}
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setIsGameMenuOpen(true);
            }}
            aria-label="Game Menu"
            className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 border-2 border-amber-100 text-slate-950 text-[10px] sm:text-xs font-extrabold whitespace-nowrap shadow transition-colors"
            style={{ fontFamily: THEME.fontDisplay }}>
            <Menu size={14} />
            <span className="max-[400px]:hidden">Menu</span>
          </button>
        </div>
      </header>

      {/* FULL RESPONSIVE PLAYFIELD */}
      {assetsReady && (
        <div className="flex-1 w-full min-h-0 relative flex items-center justify-center bg-[#1b1930] overflow-hidden">
          <canvas
            ref={canvasRef}
            width={canvasWidth}
            height={canvasHeight}
            onPointerMove={handleCanvasPointerMove}
            onPointerDown={handleCanvasPointerDown}
            style={{
              aspectRatio: `${canvasWidth} / ${canvasHeight}`,
              width: `min(100%, calc(100vh * ${canvasWidth} / ${canvasHeight}))`,
            }}
            className="h-auto max-w-full max-h-full block touch-none"
          />

          {/* Compact non-blocking objective pill at top-center of playfield */}
          {gameState.status === 'PLAYING' && !isGameMenuOpen && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 pointer-events-none z-10 max-w-[92%]">
              <div
                className="px-3 py-1 rounded-full bg-slate-950/65 border border-amber-300/60 text-amber-100 text-[11px] sm:text-xs font-bold backdrop-blur-sm shadow-lg whitespace-nowrap overflow-hidden text-ellipsis"
                style={{ fontFamily: THEME.fontDisplay }}>
                {activeLevelDef.subtitle}
              </div>
            </div>
          )}
        </div>
      )}

      {/* START / TITLE SCREEN */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && !isWorldMapOpen && !isShopOpen && !isHowToPlayOpen && !isGameMenuOpen && (
        <MenuOverlay
          tone="neutral"
          zIndex={40}
          backdropClassName="bg-gradient-to-b from-slate-950/55 via-indigo-950/65 to-slate-950/85">
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#fff8e7] text-slate-900 border-4 border-[#1e1b2e] rounded-3xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_12px_0_#1e1b2e]">
            {/* Thematic golden crest badge */}
            <div className="[@media(max-height:450px)]:hidden flex items-center gap-2 px-3 py-1 rounded-full bg-amber-300 border-2 border-[#1e1b2e] text-xs font-extrabold uppercase tracking-wider text-slate-900 shadow-[0_3px_0_#1e1b2e]">
              <Sparkles size={14} className="text-amber-700" />
              <span>10-Biome Puzzle RPG</span>
            </div>

            <h1
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight text-center text-[#1d4ed8] drop-shadow-[0_2px_0_#fde047]"
              style={{ fontFamily: THEME.fontDisplay }}>
              Key of Legends
            </h1>

            <p className="text-xs sm:text-sm font-bold text-center text-slate-700 line-clamp-2 max-w-xs">
              Conquer isometric rooms with clever math, absorb power, unlock gates &amp; defeat bosses!
            </p>

            {/* Primary CTA always ABOVE secondary grid */}
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={initGame}
                autoFocus
                data-testid="start-button"
                className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:translate-y-0.5 text-white font-extrabold text-base sm:text-lg [@media(max-height:450px)]:text-sm border-[3px] border-[#1e1b2e] shadow-[0_4px_0_#1e1b2e] flex items-center justify-center gap-2 transition-all"
                style={{ fontFamily: THEME.fontDisplay }}>
                <Play size={20} className="fill-white" />
                <span>PLAY CAMPAIGN</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsWorldMapOpen(true);
                }}
                className="w-full min-h-[48px] px-4 py-2 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-bold text-sm sm:text-base [@media(max-height:450px)]:text-sm border-2 border-[#1e1b2e] shadow-[0_3px_0_#1e1b2e] flex items-center justify-center gap-2 transition-all"
                style={{ fontFamily: THEME.fontDisplay }}>
                <Trophy size={18} />
                <span>World Map ({totalStarsEarned}/{TOTAL_LEVELS * 3}★)</span>
              </button>
            </div>

            <div className="w-full grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsShopOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-bold text-sm border-2 border-[#1e1b2e] shadow-[0_3px_0_#1e1b2e] flex items-center justify-center gap-1.5 transition-all"
                style={{ fontFamily: THEME.fontDisplay }}>
                <Shield size={16} />
                <span>Skins ({saveData.coins}c)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-2xl bg-indigo-100 hover:bg-indigo-200 text-indigo-950 font-bold text-sm border-2 border-[#1e1b2e] shadow-[0_3px_0_#1e1b2e] flex items-center justify-center gap-1.5 transition-all"
                style={{ fontFamily: THEME.fontDisplay }}>
                <HelpCircle size={16} />
                <span>How to Play</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold text-slate-700">
              <span className="[@media(max-height:450px)]:hidden px-2 py-0.5 rounded-full bg-amber-100 border border-amber-400">
                Skin: {currentSkin.name}
              </span>
              <span className="[@media(max-height:450px)]:hidden px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-400">
                Unlocked: Lv {saveData.unlockedLevel}/{TOTAL_LEVELS}
              </span>
              <button
                type="button"
                onClick={toggleLowGraphics}
                className={`min-h-[44px] [@media(max-height:450px)]:min-h-[36px] px-3 py-1 rounded-full border-2 border-[#1e1b2e] font-extrabold text-[11px] flex items-center gap-1.5 transition-colors ${
                  saveData.lowGraphics
                    ? 'bg-emerald-500 text-white'
                    : 'bg-white hover:bg-slate-100 text-slate-800'
                }`}>
                <GaugeIcon size={13} />
                <span>Low GFX: {saveData.lowGraphics ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* GAME MENU / PAUSE OVERLAY */}
      {isGameMenuOpen && !isHowToPlayOpen && !isWorldMapOpen && !isShopOpen && (
        <MenuOverlay tone="neutral" zIndex={45}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#1e2438] text-white border-4 border-amber-400 rounded-3xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div className="w-full flex items-center justify-between gap-2">
              <h2
                className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-bold leading-tight text-amber-300"
                style={{ fontFamily: THEME.fontDisplay }}>
                Game Menu
              </h2>
              <button
                type="button"
                onClick={toggleLowGraphics}
                className={`shrink-0 min-h-[44px] px-3 py-1 rounded-xl border-2 text-xs font-extrabold flex items-center gap-1.5 transition-colors ${
                  saveData.lowGraphics
                    ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-200 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-400 text-slate-100'
                }`}>
                <GaugeIcon size={14} />
                <span>Low GFX: {saveData.lowGraphics ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {/* Only Resume is full-width */}
            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(false);
              }}
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base sm:text-lg [@media(max-height:450px)]:text-sm border-2 border-emerald-200 flex items-center justify-center gap-2 transition-colors"
              style={{ fontFamily: THEME.fontDisplay }}>
              <Play size={20} className="fill-slate-950" />
              <span>Resume</span>
            </button>

            {/* All secondary actions in 2-col grid (<=4 rows total) */}
            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(false);
                  if (gameState.status === 'PLAYING') {
                    startRun(gameState.level, levelStartScoreRef.current, true);
                  } else {
                    initGame();
                  }
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm border border-slate-400 flex items-center justify-center gap-1.5">
                <RotateCw size={16} />
                <span>Try Level Again</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsWorldMapOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white font-bold text-sm border border-indigo-400 flex items-center justify-center gap-1.5">
                <Trophy size={16} />
                <span>World Map</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const muted = gameAudio.toggleMute();
                  updateSave((prev) => ({ ...prev, sfxMuted: muted }));
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-500 flex items-center justify-center gap-1.5">
                {saveData.sfxMuted ? <VolumeX size={16} className="text-rose-400" /> : <Volume2 size={16} className="text-emerald-400" />}
                <span>SFX: {saveData.sfxMuted ? 'Off' : 'On'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  updateSave((prev) => ({ ...prev, musicMuted: !prev.musicMuted }));
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-500 flex items-center justify-center gap-1.5">
                {saveData.musicMuted ? <VolumeX size={16} className="text-rose-400" /> : <Volume2 size={16} className="text-sky-400" />}
                <span>Music: {saveData.musicMuted ? 'Off' : 'On'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setAssistOn((prev) => {
                    const next = !prev;
                    assistOnRef.current = next;
                    if (next) {
                      simRef.current.undosLeft += 2;
                    } else {
                      simRef.current.undosLeft = Math.min(
                        simRef.current.undosLeft,
                        getConfig('maxUndosPerLevel'),
                      );
                    }
                    syncHud(simRef.current, activeLevelRef.current);
                    return next;
                  });
                }}
                className={`min-h-[48px] px-3 py-2 rounded-xl font-bold text-sm border flex items-center justify-center gap-1.5 ${
                  assistOn
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-200'
                    : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-500'
                }`}>
                <Sparkles size={16} />
                <span>Assist: {assistOn ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white font-bold text-sm border border-sky-400 flex items-center justify-center gap-1.5">
                <HelpCircle size={16} />
                <span>How to Play</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsShopOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm border border-amber-300 flex items-center justify-center gap-1.5">
                <Shield size={16} />
                <span>Skins ({saveData.coins}c)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(false);
                  setIsHowToPlayOpen(false);
                  setIsWorldMapOpen(false);
                  setIsShopOpen(false);
                  setGameState((prev) => ({ ...prev, status: 'START' }));
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold text-sm border border-rose-400 flex items-center justify-center gap-1.5">
                <Home size={16} />
                <span>Quit to Menu</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* HOW TO PLAY OVERLAY */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={60} backdropClassName="bg-black/85">
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#1e2438] text-white border-4 border-sky-400 rounded-3xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl">
            <div className="w-full flex items-center justify-between">
              <h2
                className="text-2xl font-bold text-sky-300"
                style={{ fontFamily: THEME.fontDisplay }}>
                How to Play
              </h2>
              <button
                type="button"
                onClick={() => setIsHowToPlayOpen(false)}
                aria-label="Close"
                className="p-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white">
                <X size={18} />
              </button>
            </div>

            <div className="w-full flex flex-col gap-2 text-xs sm:text-sm text-slate-100 bg-slate-900/90 border border-slate-700 rounded-2xl p-3">
              <p><strong className="text-emerald-300">Tap Connected Rooms:</strong> Your hero hops along glowing paths. Beat enemies whose number is <em>lower</em> than yours to absorb their power!</p>
              <p><strong className="text-amber-300">Badges:</strong> Green = safe win. Red = too strong (defeats hero). Purple = Poison halves your power until cured by an Antidote.</p>
              <p><strong className="text-cyan-300">Special Tiles:</strong> Cyan arrows slide one way. Cracked amber tiles collapse after leaving. Shimmering tiles hide Secret Coins — tap to reveal!</p>
              <p><strong className="text-yellow-300">Keys, Owl &amp; Stars:</strong> Small Keys open golden locks. Rescue the Fairy Owl for a Hint. Earn 3 stars: Clear, All Treasure, No Restarts.</p>
              <p><strong className="text-indigo-300">Shortcuts:</strong> Arrows/WASD hop, Z = Undo (3/level), R = Restart, H = Hint, M = Mute, Esc = Menu.</p>
            </div>

            <button
              type="button"
              autoFocus
              onClick={() => setIsHowToPlayOpen(false)}
              className="w-full min-h-[48px] px-4 py-2 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-base border-2 border-sky-200"
              style={{ fontFamily: THEME.fontDisplay }}>
              Close
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* WORLD LEVEL MAP */}
      {isWorldMapOpen && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-slate-950/90">
          <div className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#fff8e7] text-slate-900 border-4 border-[#1e1b2e] rounded-3xl p-4 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl">
            <div className="w-full flex items-center justify-between">
              <div>
                <h2
                  className="text-2xl font-bold text-[#1d4ed8]"
                  style={{ fontFamily: THEME.fontDisplay }}>
                  World Map
                </h2>
                <div className="text-xs font-bold text-slate-600">
                  Stars: {totalStarsEarned} / {TOTAL_LEVELS * 3}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleLowGraphics}
                  className={`min-h-[44px] px-2.5 py-1 rounded-xl border-2 border-[#1e1b2e] text-[11px] font-extrabold flex items-center gap-1 transition-colors ${
                    saveData.lowGraphics
                      ? 'bg-emerald-500 text-white'
                      : 'bg-white hover:bg-slate-100 text-slate-900'
                  }`}>
                  <GaugeIcon size={13} />
                  <span>{saveData.lowGraphics ? 'Low GFX: ON' : 'Low GFX'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsWorldMapOpen(false)}
                  aria-label="Close World Map"
                  className="p-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 border-2 border-[#1e1b2e]">
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="w-full grid grid-cols-2 gap-2">
              {LEVELS.map((lvl) => {
                const unlocked = lvl.id <= saveData.unlockedLevel;
                const stars = saveData.starsByLevel[lvl.id] ?? 0;
                const best = saveData.bestPowerByLevel[lvl.id];
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      gameAudio.playConfirmSelect();
                      startRun(lvl.id, 0, false);
                    }}
                    className={`min-h-[60px] p-2.5 rounded-2xl border-2 border-[#1e1b2e] flex flex-col items-start justify-between text-left transition-all ${
                      unlocked
                        ? 'bg-white hover:bg-amber-100 shadow-[0_3px_0_#1e1b2e]'
                        : 'bg-slate-300/80 text-slate-500 opacity-75 cursor-not-allowed'
                    }`}>
                    <div className="w-full flex items-center justify-between">
                      <span
                        className="text-xs sm:text-sm font-extrabold"
                        style={{ fontFamily: THEME.fontDisplay }}>
                        {lvl.id}. {lvl.name}
                      </span>
                      {!unlocked && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-400 text-slate-800">
                          Locked
                        </span>
                      )}
                    </div>
                    <div className="w-full flex items-center justify-between mt-1">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            size={13}
                            className={
                              n <= stars
                                ? 'text-amber-500 fill-amber-400'
                                : 'text-slate-300'
                            }
                          />
                        ))}
                      </div>
                      {best ? (
                        <span className="text-[10px] font-bold text-indigo-700">
                          Best {best}
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-500">
                          P={lvl.startPower}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* HERO SKINS SHOP */}
      {isShopOpen && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-slate-950/90">
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#fff8e7] text-slate-900 border-4 border-[#1e1b2e] rounded-3xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl">
            <div className="w-full flex items-center justify-between">
              <div>
                <h2
                  className="text-2xl font-bold text-amber-700"
                  style={{ fontFamily: THEME.fontDisplay }}>
                  Hero Skins
                </h2>
                <div className="text-xs font-extrabold text-amber-900 flex items-center gap-1">
                  <Star size={13} className="text-amber-500 fill-amber-400" />
                  <span>{saveData.coins} Coins</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsShopOpen(false)}
                aria-label="Close Shop"
                className="p-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 border-2 border-[#1e1b2e]">
                <X size={18} />
              </button>
            </div>

            <div className="w-full grid grid-cols-2 gap-2.5">
              {HERO_SKINS.map((skin) => {
                const owned = saveData.unlockedSkins.includes(skin.id);
                const equipped = saveData.equippedSkin === skin.id;
                const canAfford = saveData.coins >= skin.cost;
                return (
                  <div
                    key={skin.id}
                    className={`p-3 rounded-2xl border-2 border-[#1e1b2e] flex flex-col items-center gap-2 ${
                      equipped ? 'bg-amber-100 ring-2 ring-amber-400' : 'bg-white'
                    }`}>
                    <div
                      className="w-12 h-12 rounded-full border-4 border-[#1e1b2e] flex items-center justify-center shadow"
                      style={{ backgroundColor: skin.ringColor }}>
                      <Shield size={24} className="text-white" />
                    </div>
                    <div
                      className="text-xs sm:text-sm font-extrabold text-center"
                      style={{ fontFamily: THEME.fontDisplay }}>
                      {skin.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBuyOrEquipSkin(skin.id, skin.cost)}
                      disabled={!owned && !canAfford}
                      className={`w-full min-h-[40px] px-2 py-1 rounded-xl border-2 border-[#1e1b2e] text-xs font-extrabold transition-colors ${
                        equipped
                          ? 'bg-emerald-500 text-white'
                          : owned
                            ? 'bg-sky-500 hover:bg-sky-400 text-white'
                            : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      }`}>
                      {equipped ? 'Equipped' : owned ? 'Equip' : `${skin.cost} Coins`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* LEVEL COMPLETE */}
      {gameState.status === 'LEVEL_COMPLETE' && !isWorldMapOpen && !isShopOpen && (
        <MenuOverlay tone="victory" zIndex={50}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#fff8e7] text-slate-900 border-4 border-[#1e1b2e] rounded-3xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold text-emerald-700 text-center"
              style={{ fontFamily: THEME.fontDisplay }}>
              Stage Cleared!
            </h2>

            <div className="flex items-center gap-2">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  size={34}
                  className={
                    n <= levelResult.stars
                      ? 'text-amber-500 fill-amber-400 drop-shadow'
                      : 'text-slate-300'
                  }
                />
              ))}
            </div>

            <div className="w-full bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-2.5 text-xs sm:text-sm font-bold flex flex-col gap-1">
              <div className="flex justify-between">
                <span>★ Clear {activeLevelDef.name}</span>
                <span className="text-emerald-700">✓</span>
              </div>
              <div className="flex justify-between">
                <span>★ All Treasure Found</span>
                <span className={levelResult.gotTreasure ? 'text-emerald-700' : 'text-slate-400'}>
                  {levelResult.gotTreasure ? '✓' : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>★ No Restarts</span>
                <span className={levelResult.noRestart ? 'text-emerald-700' : 'text-slate-400'}>
                  {levelResult.noRestart ? '✓' : '—'}
                </span>
              </div>
              <div className="border-t border-emerald-200 pt-1 mt-1 flex justify-between text-amber-800">
                <span>Final Power: {levelResult.finalPower}</span>
                <span>+{levelResult.coinsEarned + levelResult.clearBonus} Coins</span>
              </div>
            </div>

            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={() => {
                  startRun(
                    Math.min(TOTAL_LEVELS, gameState.level + 1),
                    gameState.score,
                    false,
                  );
                }}
                className="w-full min-h-[48px] px-4 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-base border-2 border-[#1e1b2e] shadow-[0_3px_0_#1e1b2e] flex items-center justify-center gap-2"
                style={{ fontFamily: THEME.fontDisplay }}>
                <Play size={18} className="fill-white" />
                <span>Next Level</span>
              </button>

              <button
                type="button"
                onClick={() => startRun(gameState.level, levelStartScoreRef.current, false)}
                className="w-full min-h-[48px] px-4 py-2 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-bold text-sm border-2 border-[#1e1b2e] shadow-[0_3px_0_#1e1b2e] flex items-center justify-center gap-1.5"
                style={{ fontFamily: THEME.fontDisplay }}>
                <RotateCw size={16} />
                <span>Replay Level</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* CAMPAIGN VICTORY */}
      {gameState.status === 'VICTORY' && !isWorldMapOpen && !isShopOpen && (
        <MenuOverlay tone="victory" zIndex={50}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#fff8e7] text-slate-900 border-4 border-[#1e1b2e] rounded-3xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl">
            <Trophy size={42} className="text-amber-500 drop-shadow" />
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold text-amber-700 text-center"
              style={{ fontFamily: THEME.fontDisplay }}>
              Legend Crowned!
            </h2>
            <p className="text-xs sm:text-sm font-bold text-center text-slate-700">
              All 3 phases of the Shadow Monarch fell! Final Power: {levelResult.finalPower} | Total Stars: {totalStarsEarned}/{TOTAL_LEVELS * 3}
            </p>
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={resetGame}
                className="w-full min-h-[48px] px-4 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-base border-2 border-[#1e1b2e] shadow-[0_3px_0_#1e1b2e] flex items-center justify-center gap-2"
                style={{ fontFamily: THEME.fontDisplay }}>
                <RotateCw size={18} />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={() => setIsWorldMapOpen(true)}
                className="w-full min-h-[48px] px-4 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm border-2 border-[#1e1b2e] shadow-[0_3px_0_#1e1b2e] flex items-center justify-center gap-1.5"
                style={{ fontFamily: THEME.fontDisplay }}>
                <Star size={16} />
                <span>World Map</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* GAME OVER / DEFEAT MODAL */}
      {gameState.status === 'GAME_OVER' && (
        <MenuOverlay tone="danger" zIndex={50}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#1e1b2e] text-white border-4 border-rose-400 rounded-3xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl">
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold text-rose-300 text-center"
              style={{ fontFamily: THEME.fontDisplay }}>
              Defeated!
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-center text-rose-100/90">
              {levelResult.reasonText || 'That foe was stronger! Try another path or undo your move.'}
            </p>
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              {hudSnapshot.canUndo && (
                <button
                  type="button"
                  autoFocus
                  onClick={triggerUndo}
                  className="w-full min-h-[48px] px-4 py-2 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-base border-2 border-sky-200 flex items-center justify-center gap-2"
                  style={{ fontFamily: THEME.fontDisplay }}>
                  <UndoIcon size={18} />
                  <span>Undo Move ({hudSnapshot.undosLeft})</span>
                </button>
              )}
              <button
                type="button"
                autoFocus={!hudSnapshot.canUndo}
                data-testid="start-button"
                onClick={() =>
                  startRun(gameStateRef.current.level, levelStartScoreRef.current, true)
                }
                className="w-full min-h-[48px] px-4 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-base border-2 border-amber-100 flex items-center justify-center gap-2"
                style={{ fontFamily: THEME.fontDisplay }}>
                <RotateCw size={18} />
                <span>Try Again</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
}
