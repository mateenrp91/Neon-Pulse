import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bomb,
  Eye,
  EyeOff,
  Flame,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ActiveRuleSpec,
  GamePlayState,
  GridTile,
  HintType,
  LevelConfig,
  ParityRule,
  StageSnapshot,
  TileColorTag,
  UserGameSave,
} from '../../types/game';
import {
  buildBoardTiles,
  pickValidRuleForBoard,
} from '../../engines/challenge-generation/challengeGenerator';
import { clampNodesToBounds } from '../../engines/grid-layout/layoutEngine';
import {
  computeDriftedPositions,
  computeStealthOpacity,
} from '../../engines/modifiers/modifierEngine';
import {
  calculateAccuracy,
  calculateFinalScore,
  calculateStandardDeviation,
  doesTileSatisfyRule,
  HINT_CONFIG,
} from '../../engines/scoring/scoringEngine';
import { soundEngine, triggerHaptic } from '../../engines/audio/soundEngine';
import { useGameTimer } from '../../hooks/useGameTimer';
import { getCopy } from '../../utils/i18n';
import {
  formatDigits,
  formatDurationClock,
  formatShortSeconds,
} from '../../utils/persian';
import { RuleBanner } from './RuleBanner';
import { HintBar } from './HintBar';
import { BurstEvent, ParticleBurstOverlay } from './ParticleBurstOverlay';

interface GamePlayArenaProps {
  level: LevelConfig;
  save: UserGameSave;
  isDaily: boolean;
  friendChallengeCode?: string;
  initialSnapshot?: StageSnapshot;
  extraTimeBonusMs?: number;
  pauseSignal?: number;
  onSpendHintToken: (cost: number) => void;
  onToggleFocusMode: () => void;
  onToggleMute?: () => void;
  onParityChange?: (parity: ParityRule) => void;
  onOpenHelp?: () => void;
  onComplete: (result: GamePlayState) => void;
  onExit: () => void;
}

const STROOP_FA_WORDS: Record<'RED' | 'BLUE' | 'GREEN' | 'AMBER', string> = {
  RED: 'قرمز',
  BLUE: 'آبی',
  GREEN: 'سبز',
  AMBER: 'زرد',
};

type CountdownStep = 3 | 2 | 1 | 'GO' | null;

function getStroopInkClass(ink: TileColorTag | undefined): string {
  switch (ink) {
    case 'blue':
      return 'text-sky-600 dark:text-sky-300';
    case 'red':
      return 'text-rose-600 dark:text-rose-400';
    case 'emerald':
      return 'text-emerald-600 dark:text-emerald-300';
    case 'amber':
      return 'text-amber-600 dark:text-amber-300';
    default:
      return 'text-slate-600 dark:text-slate-300';
  }
}

function getShapeStrokeAndFill(
  tag: GridTile['colorTag'],
  isError: boolean,
  isLight: boolean,
  isHinted?: boolean
): {
  stroke: string;
  fillClass: string;
} {
  if (isError) {
    return { stroke: '#e11d48', fillClass: 'fill-rose-600/85' };
  }
  if (isHinted) {
    return {
      stroke: isLight ? '#d97706' : '#fde047',
      fillClass: 'fill-amber-400/90',
    };
  }
  switch (tag) {
    case 'blue':
      return {
        stroke: isLight ? '#0284c7' : '#38bdf8',
        fillClass: isLight ? 'fill-sky-500/20' : 'fill-sky-500/22',
      };
    case 'red':
      return {
        stroke: isLight ? '#e11d48' : '#fb7185',
        fillClass: isLight ? 'fill-rose-500/20' : 'fill-rose-500/22',
      };
    case 'emerald':
      return {
        stroke: isLight ? '#059669' : '#34d399',
        fillClass: isLight ? 'fill-emerald-500/20' : 'fill-emerald-500/22',
      };
    case 'amber':
      return {
        stroke: isLight ? '#d97706' : '#fbbf24',
        fillClass: isLight ? 'fill-amber-500/24' : 'fill-amber-500/24',
      };
  }
}

const TileShapeSvg: React.FC<{
  shape: GridTile['shapeTag'];
  colorTag: GridTile['colorTag'];
  isError: boolean;
  isLight: boolean;
  isHinted?: boolean;
}> = ({ shape, colorTag, isError, isLight, isHinted }) => {
  const { stroke, fillClass } = getShapeStrokeAndFill(
    colorTag,
    isError,
    isLight,
    isHinted
  );
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.2)]"
    >
      {shape === 'circle' && (
        <circle
          cx="50"
          cy="50"
          r="44"
          className={fillClass}
          stroke={stroke}
          strokeWidth="6.5"
        />
      )}
      {shape === 'square' && (
        <rect
          x="8"
          y="8"
          width="84"
          height="84"
          rx="14"
          className={fillClass}
          stroke={stroke}
          strokeWidth="6.5"
        />
      )}
      {shape === 'triangle' && (
        <polygon
          points="50,6 94,88 6,88"
          strokeLinejoin="round"
          className={fillClass}
          stroke={stroke}
          strokeWidth="6.5"
        />
      )}
      {shape === 'hexagon' && (
        <polygon
          points="50,5 91,27 91,73 50,95 9,73 9,27"
          strokeLinejoin="round"
          className={fillClass}
          stroke={stroke}
          strokeWidth="6.5"
        />
      )}
    </svg>
  );
};

export const GamePlayArena: React.FC<GamePlayArenaProps> = ({
  level,
  save,
  isDaily,
  friendChallengeCode,
  initialSnapshot,
  extraTimeBonusMs = 15000,
  pauseSignal = 0,
  onSpendHintToken,
  onToggleFocusMode,
  onToggleMute,
  onParityChange,
  onOpenHelp,
  onComplete,
  onExit,
}) => {
  const copy = getCopy(save.language);
  const isFa = save.language === 'fa';
  const isLight = save.appearanceMode === 'light';
  const reducedMotion =
    save.focusMode.enabled && save.focusMode.animationIntensity === 'none';

  const speedDriftMult =
    save.gameSpeed === 'relaxed'
      ? 0.78
      : save.gameSpeed === 'fast'
        ? 1.2
        : 0.95;
  const speedIntervalMult =
    save.gameSpeed === 'relaxed'
      ? 1.25
      : save.gameSpeed === 'fast'
        ? 0.85
        : 1.0;

  const { registerTimeout, clearAllTimers } = useGameTimer();

  const isSuddenDeath = level.mode === 'sudden_death';
  const fuseMaxMs = level.perTapFuseMs ?? 2000;
  const isReverse = Boolean(
    level.isReverseOrder ??
      (level.mode === 'number_rush' && level.modifier === 'reverse')
  );
  const effectiveTimeBombLimit = useMemo(() => {
    if (!level.timeBombLimit) return undefined;
    if (!initialSnapshot) return level.timeBombLimit;
    return Math.max(
      level.timeBombLimit + extraTimeBonusMs,
      initialSnapshot.elapsedMs + extraTimeBonusMs
    );
  }, [extraTimeBonusMs, initialSnapshot, level.timeBombLimit]);

  // Single-pass deterministic board generation on mount (or resume exact failed snapshot)
  const [initialTiles] = useState<GridTile[]>(() =>
    initialSnapshot
      ? initialSnapshot.tiles.map((t) => ({ ...t, isError: false, isHinted: false }))
      : buildBoardTiles(level)
  );
  const [tiles, setTiles] = useState<GridTile[]>(initialTiles);
  const [extraBoundsPad, setExtraBoundsPad] = useState(0);

  const immutableAnchorNodes = useMemo(
    () =>
      initialTiles.map((t, i) => ({
        index: i,
        xPercent: t.xPercent,
        yPercent: t.yPercent,
        sizePercent: t.sizePercent,
        pathOrder: i,
      })),
    [initialTiles]
  );

  // Dynamically clamped anchor nodes recalculated cleanly on viewport resize/orientation change
  const baseLayoutNodes = useMemo(
    () =>
      extraBoundsPad > 0
        ? clampNodesToBounds(immutableAnchorNodes, extraBoundsPad)
        : immutableAnchorNodes,
    [extraBoundsPad, immutableAnchorNodes]
  );

  const orderedSequence = useMemo(() => {
    const vals = initialTiles.map((t) => t.value);
    vals.sort((a, b) => (isReverse ? b - a : a - b));
    return vals;
  }, [initialTiles, isReverse]);

  const [stepIndex, setStepIndex] = useState(() => initialSnapshot?.stepIndex ?? 0);
  const expectedNumber =
    orderedSequence[stepIndex] ??
    orderedSequence[orderedSequence.length - 1] ??
    (level.numberStart ?? 1);

  const [paused, setPaused] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(() => initialSnapshot?.elapsedMs ?? 0);
  const [fuseRemainingMs, setFuseRemainingMs] = useState(fuseMaxMs);
  const [bombExploded, setBombExploded] = useState(false);
  const [combo, setCombo] = useState(() => initialSnapshot?.combo ?? 0);
  const [maxCombo, setMaxCombo] = useState(() => initialSnapshot?.maxCombo ?? 0);
  const [wrongTaps, setWrongTaps] = useState(() => initialSnapshot?.wrongTaps ?? 0);
  const [correctSelections, setCorrectSelections] = useState(
    () => initialSnapshot?.correctSelections ?? 0
  );
  const [ruleSwitchErrors, setRuleSwitchErrors] = useState(
    () => initialSnapshot?.ruleSwitchErrors ?? 0
  );
  const [hintsUsed, setHintsUsed] = useState(() => initialSnapshot?.hintsUsed ?? 0);
  const [hintPenaltyTotal, setHintPenaltyTotal] = useState(
    () => initialSnapshot?.hintPenaltyTotal ?? 0
  );
  const [hintCooldownMs, setHintCooldownMs] = useState(0);
  const [sectorHintText, setSectorHintText] = useState<string | null>(null);
  const [ruleReminderMsg, setRuleReminderMsg] = useState<string | null>(null);
  const [penaltyFlash, setPenaltyFlash] = useState(false);
  const [bursts, setBursts] = useState<BurstEvent[]>([]);

  // Shadow Memory phases (skip memorize phase when resuming in-place after failure)
  const [shadowPhase, setShadowPhase] = useState<'memorize' | 'recall'>(() =>
    level.mode === 'shadow_memory' && !initialSnapshot ? 'memorize' : 'recall'
  );
  const [memorizeRemainingMs, setMemorizeRemainingMs] = useState<number>(() =>
    initialSnapshot ? 0 : level.memoryPreviewDuration ?? 5200
  );
  const [memoryPeekActive, setMemoryPeekActive] = useState(false);

  // Color Pulse state
  const [parityRule, setParityRule] = useState<ParityRule>(
    () => initialSnapshot?.parityRule ?? 'even'
  );
  const [isShiftGrace, setIsShiftGrace] = useState(false);
  const [pulseCloakActive, setPulseCloakActive] = useState(false);

  // Rule Switch state (derived from the exact initialTiles array or snapshot)
  const [activeRule, setActiveRule] = useState<ActiveRuleSpec>(() =>
    initialSnapshot?.activeRule ??
    pickValidRuleForBoard(initialTiles, level.tier, undefined, 1)
  );
  const [previousRule, setPreviousRule] = useState<ActiveRuleSpec | null>(null);
  const [ruleStepCount, setRuleStepCount] = useState(1);

  // Dual task prompt
  const [dualTaskPrompt, setDualTaskPrompt] = useState<{
    textEn: string;
    textFa: string;
  } | null>(null);

  // Snappy 3-beat countdown (tap anywhere to start immediately)
  const [startCountdown, setStartCountdown] = useState<CountdownStep>(3);

  // DOM refs for zero-React-rerender 60fps drift animations & dynamic resize clamping
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const tileBtnRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const extraBoundsPadRef = useRef(0);
  extraBoundsPadRef.current = extraBoundsPad;

  // Mutable live refs for stable RAF loop & rapid-tap frame safety
  const finishedRef = useRef(false);
  const explodingRef = useRef(false);
  const countdownRef = useRef<CountdownStep>(3);
  countdownRef.current = startCountdown;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const tilesRef = useRef<GridTile[]>(tiles);
  tilesRef.current = tiles;
  const clearedIdsRef = useRef<Set<number>>(
    new Set(initialTiles.filter((t) => t.isCleared).map((t) => t.id))
  );
  const stepIndexRef = useRef(initialSnapshot?.stepIndex ?? 0);
  const activeRuleRef = useRef<ActiveRuleSpec>(activeRule);
  const previousRuleRef = useRef<ActiveRuleSpec | null>(previousRule);
  const ruleStepCountRef = useRef(1);
  const comboRef = useRef(initialSnapshot?.combo ?? 0);
  comboRef.current = combo;
  const parityRuleRef = useRef<ParityRule>(initialSnapshot?.parityRule ?? 'even');
  parityRuleRef.current = parityRule;
  const shadowPhaseRef = useRef(shadowPhase);
  shadowPhaseRef.current = shadowPhase;
  const memorizeRemainingRef = useRef(memorizeRemainingMs);
  const elapsedRef = useRef(initialSnapshot?.elapsedMs ?? 0);
  const fuseRemainingRef = useRef(fuseMaxMs);
  const hintCooldownRef = useRef(0);
  const lastSyncedCooldownRef = useRef(0);
  const lastFuseTickAtRef = useRef(0);
  const lastTapTimestampRef = useRef(0);
  const responseTimesRef = useRef<number[]>([]);
  const tilePositionsRef = useRef<Array<{ xPercent: number; yPercent: number }>>(
    initialTiles.map((t) => ({ xPercent: t.xPercent, yPercent: t.yPercent }))
  );
  const lastColorPulseSwitchAtRef = useRef(initialSnapshot?.elapsedMs ?? 0);
  const lastWarnSecondRef = useRef(-1);

  const statsSnapshotRef = useRef({
    correct: initialSnapshot?.correctSelections ?? 0,
    wrong: initialSnapshot?.wrongTaps ?? 0,
    switchErr: initialSnapshot?.ruleSwitchErrors ?? 0,
    maxCmb: initialSnapshot?.maxCombo ?? 0,
    hints: initialSnapshot?.hintsUsed ?? 0,
    penalty: initialSnapshot?.hintPenaltyTotal ?? 0,
  });
  statsSnapshotRef.current = {
    correct: correctSelections,
    wrong: wrongTaps,
    switchErr: ruleSwitchErrors,
    maxCmb: maxCombo,
    hints: hintsUsed,
    penalty: hintPenaltyTotal,
  };

  // Sync audio music & difficulty tier
  useEffect(() => {
    soundEngine.setDifficultyTier(level.tier);
    soundEngine.setComboIntensity(0);
    soundEngine.setUrgencyLevel(0);
    soundEngine.startMusic(level.mode);
    return () => {
      soundEngine.setComboIntensity(0);
      soundEngine.setUrgencyLevel(0);
      soundEngine.startMusic('menu');
    };
  }, [level.mode, level.tier]);

  const runStartCountdown = useCallback(() => {
    const steps: CountdownStep[] = [3, 2, 1];
    const stepIntervalMs = 950;
    const goHoldMs = 500;

    countdownRef.current = steps[0];
    setStartCountdown(steps[0]);
    soundEngine.playCountdownTick(false);

    steps.slice(1).forEach((val, idx) => {
      registerTimeout(() => {
        countdownRef.current = val;
        setStartCountdown(val);
        soundEngine.playCountdownTick(false);
      }, (idx + 1) * stepIntervalMs);
    });

    const goAt = steps.length * stepIntervalMs;
    registerTimeout(() => {
      countdownRef.current = 'GO';
      setStartCountdown('GO');
      soundEngine.playCountdownTick(true);
    }, goAt);

    registerTimeout(() => {
      countdownRef.current = null;
      setStartCountdown(null);
    }, goAt + goHoldMs);
  }, [registerTimeout]);

  const handleSkipCountdown = useCallback(() => {
    if (countdownRef.current === null) return;
    clearAllTimers();
    soundEngine.unlockFromGesture();
    soundEngine.playCountdownTick(true);
    countdownRef.current = null;
    setStartCountdown(null);
  }, [clearAllTimers]);

  useEffect(() => {
    runStartCountdown();
  }, [runStartCountdown]);

  // Sync external pause signal (Android hardware back button) & auto-pause on background/blur
  useEffect(() => {
    if (pauseSignal > 0 && !finishedRef.current && !explodingRef.current) {
      if (pausedRef.current) {
        setShowExitConfirm((prev) => !prev);
      } else {
        pausedRef.current = true;
        setPaused(true);
      }
    }
  }, [pauseSignal]);

  useEffect(() => {
    const autoPause = () => {
      if (
        (document.hidden || !document.hasFocus()) &&
        !finishedRef.current &&
        !explodingRef.current &&
        countdownRef.current === null &&
        !pausedRef.current
      ) {
        pausedRef.current = true;
        setPaused(true);
      }
    };
    const onBlur = () => {
      if (
        !finishedRef.current &&
        !explodingRef.current &&
        countdownRef.current === null &&
        !pausedRef.current
      ) {
        pausedRef.current = true;
        setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', autoPause);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', autoPause);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Keep base anchors and drifted tile positions strictly bounds-safe on viewport resize/orientation changes
  useEffect(() => {
    const recalcBoardLayout = () => {
      const el = boardContainerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const minDim = Math.min(rect.width, rect.height);
      const nextExtraPad = minDim > 0 && minDim < 360 ? 1.8 : 0;
      setExtraBoundsPad((prev) => (prev === nextExtraPad ? prev : nextExtraPad));

      const clampedAnchors =
        nextExtraPad > 0
          ? clampNodesToBounds(immutableAnchorNodes, nextExtraPad)
          : immutableAnchorNodes;
      const nextPositions = computeDriftedPositions(
        clampedAnchors,
        level.driftingPattern,
        level.driftingIntensity,
        elapsedRef.current / 1000,
        reducedMotion,
        nextExtraPad,
        speedDriftMult
      );
      tilePositionsRef.current = nextPositions;
      const curTiles = tilesRef.current;
      for (let i = 0; i < curTiles.length; i++) {
        const t = curTiles[i];
        if (t.isCleared) continue;
        const btn = tileBtnRefs.current[t.id];
        const pos = nextPositions[i];
        if (btn && pos) {
          btn.style.left = `${pos.xPercent.toFixed(2)}%`;
          btn.style.top = `${pos.yPercent.toFixed(2)}%`;
        }
      }
    };

    recalcBoardLayout();
    const ro =
      typeof ResizeObserver !== 'undefined' && boardContainerRef.current
        ? new ResizeObserver(recalcBoardLayout)
        : null;
    if (ro && boardContainerRef.current) {
      ro.observe(boardContainerRef.current);
    }
    window.addEventListener('resize', recalcBoardLayout);
    window.addEventListener('orientationchange', recalcBoardLayout);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', recalcBoardLayout);
      window.removeEventListener('orientationchange', recalcBoardLayout);
    };
  }, [immutableAnchorNodes, level.driftingIntensity, level.driftingPattern, reducedMotion, speedDriftMult]);

  // Sync Color Pulse polarity to background & adaptive audio
  useEffect(() => {
    if (level.mode === 'color_pulse') {
      soundEngine.setParityPolarity(parityRule);
      onParityChange?.(parityRule);
    }
  }, [level.mode, onParityChange, parityRule]);

  const finishStage = useCallback(
    (
      isTimeExpired: boolean,
      finalStats?: {
        correct: number;
        wrong: number;
        switchErr: number;
        maxCmb: number;
        hints: number;
        penalty: number;
        timeMs: number;
        isBombExploded?: boolean;
      }
    ) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      soundEngine.setUrgencyLevel(0);
      clearAllTimers();

      const c = finalStats?.correct ?? statsSnapshotRef.current.correct;
      const w = finalStats?.wrong ?? statsSnapshotRef.current.wrong;
      const se = finalStats?.switchErr ?? statsSnapshotRef.current.switchErr;
      const mc = finalStats?.maxCmb ?? statsSnapshotRef.current.maxCmb;
      const hu = finalStats?.hints ?? statsSnapshotRef.current.hints;
      const hp = finalStats?.penalty ?? statsSnapshotRef.current.penalty;
      const tMs = Math.max(
        100,
        Math.round(finalStats?.timeMs ?? elapsedRef.current)
      );

      const { score, accuracy, stars } = calculateFinalScore({
        mode: level.mode,
        tier: level.tier,
        timeMs: tMs,
        targetTime3Star: level.targetTime3Star,
        correctSelections: c,
        incorrectSelections: w,
        missedTargets: isTimeExpired ? Math.max(1, level.maxNumber - c) : 0,
        ruleSwitchErrors: se,
        maxCombo: mc,
        hintPenaltyTotal: hp,
        isTimeExpired,
      });

      const respList = responseTimesRef.current;
      const avgResponseMs =
        respList.length > 0
          ? Math.round(respList.reduce((a, b) => a + b, 0) / respList.length)
          : 0;
      const responseVariabilityMs = calculateStandardDeviation(respList);
      const avgVelocity =
        c > 0 ? Math.round((c / Math.max(0.5, tMs / 1000)) * 100) / 100 : 0;
      const peakVelocity =
        respList.length > 0
          ? Math.round((1000 / Math.max(180, Math.min(...respList))) * 100) / 100
          : avgVelocity;

      if (!finalStats?.isBombExploded) {
        if (isTimeExpired) {
          soundEngine.playGameOver();
        } else {
          soundEngine.playComplete(stars);
        }
        triggerHaptic(save.hapticIntensity, 'milestone');
      }

      const failureSnapshot: StageSnapshot | undefined = isTimeExpired
        ? {
            tiles: tilesRef.current.map((t) => ({
              ...t,
              isError: false,
              isHinted: false,
            })),
            elapsedMs: tMs,
            correctSelections: c,
            wrongTaps: w,
            ruleSwitchErrors: se,
            combo: comboRef.current,
            maxCombo: mc,
            stepIndex: stepIndexRef.current,
            parityRule: parityRuleRef.current,
            activeRule: activeRuleRef.current,
            hintPenaltyTotal: hp,
            hintsUsed: hu,
          }
        : undefined;

      onComplete({
        level,
        isDaily,
        friendChallengeCode,
        timeMs: tMs,
        wrongTaps: w,
        correctSelections: c,
        missedTargets: isTimeExpired ? Math.max(0, level.maxNumber - c) : 0,
        ruleSwitchErrors: se,
        accuracy,
        avgResponseMs,
        responseVariabilityMs,
        combo: comboRef.current,
        maxCombo: mc,
        earnedStars: stars,
        score,
        xpEarned: 0,
        isNewBest: false,
        isTimeExpired,
        isBombExploded: finalStats?.isBombExploded,
        peakVelocity,
        avgVelocity,
        hintsUsed: hu,
        completedObjectives: c,
        totalObjectives: level.maxNumber,
        failureSnapshot,
      });
    },
    [
      clearAllTimers,
      friendChallengeCode,
      isDaily,
      level,
      onComplete,
      save.hapticIntensity,
    ]
  );

  const triggerBombExplosion = useCallback(() => {
    if (explodingRef.current || finishedRef.current) return;
    explodingRef.current = true;
    fuseRemainingRef.current = 0;
    setFuseRemainingMs(0);
    setBombExploded(true);
    soundEngine.setUrgencyLevel(0);
    soundEngine.playBombExplosion();
    triggerHaptic(save.hapticIntensity, 'error');

    setBursts([
      { id: Date.now() + 1, xPercent: 50, yPercent: 50, color: '#f43f5e' },
      { id: Date.now() + 2, xPercent: 32, yPercent: 38, color: '#f59e0b' },
      { id: Date.now() + 3, xPercent: 68, yPercent: 62, color: '#ef4444' },
    ]);

    registerTimeout(() => {
      finishStage(true, {
        ...statsSnapshotRef.current,
        timeMs: elapsedRef.current,
        isBombExploded: true,
      });
    }, 760);
  }, [finishStage, registerTimeout, save.hapticIntensity]);

  // Unified high-performance RAF clock (throttled HUD state updates + direct DOM drift & ghost kinematics)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let lastUiSyncTs = 0;

    const tick = (now: number) => {
      try {
        const dt = Math.min(80, Math.max(0, now - lastTs));
        lastTs = now;

        if (
          !pausedRef.current &&
          !finishedRef.current &&
          !explodingRef.current &&
          countdownRef.current === null
        ) {
          if (level.mode === 'shadow_memory' && shadowPhaseRef.current === 'memorize') {
            const nextMem = Math.max(0, memorizeRemainingRef.current - dt);
            memorizeRemainingRef.current = nextMem;
            if (nextMem <= 0) {
              shadowPhaseRef.current = 'recall';
              setShadowPhase('recall');
              setMemorizeRemainingMs(0);
              soundEngine.playRuleShift();
            } else if (now - lastUiSyncTs >= 65) {
              lastUiSyncTs = now;
              setMemorizeRemainingMs(nextMem);
            }
          } else {
            elapsedRef.current += dt;

            // Sudden Death: per-tap fuse (4s Easy / 3s Medium / 2s Hard)
            if (isSuddenDeath) {
              fuseRemainingRef.current = Math.max(0, fuseRemainingRef.current - dt);

              const warnWindow = Math.min(1300, fuseMaxMs * 0.45);
              if (
                fuseRemainingRef.current < warnWindow &&
                fuseRemainingRef.current > 0
              ) {
                const urgency = 1 - fuseRemainingRef.current / warnWindow;
                soundEngine.setUrgencyLevel(urgency);
                const tickInterval =
                  fuseRemainingRef.current < warnWindow * 0.48 ? 200 : 310;
                if (now - lastFuseTickAtRef.current >= tickInterval) {
                  lastFuseTickAtRef.current = now;
                  soundEngine.playFuseTick(urgency);
                }
              } else {
                soundEngine.setUrgencyLevel(0);
              }

              if (fuseRemainingRef.current <= 0) {
                triggerBombExplosion();
                return;
              }
            }

            if (effectiveTimeBombLimit && level.playMode !== 'practice') {
              const rem = effectiveTimeBombLimit - elapsedRef.current;
              const remSec = Math.ceil(rem / 1000);
              if (remSec <= 5 && remSec > 0 && remSec !== lastWarnSecondRef.current) {
                lastWarnSecondRef.current = remSec;
                soundEngine.playTimerWarning();
                soundEngine.setUrgencyLevel((6 - remSec) / 5);
              }
              if (rem <= 0) {
                finishStage(true, {
                  ...statsSnapshotRef.current,
                  timeMs: elapsedRef.current,
                });
                return;
              }
            }

            // Color Pulse polarity switcher + memory_switch cloak (calibrated by gameSpeed)
            if (level.mode === 'color_pulse') {
              const baseSwitchMs =
                level.playMode === 'practice'
                  ? 12500
                  : level.playMode === 'relaxed'
                    ? 10500
                    : level.colorPulseVariant === 'rapid_switch'
                      ? 6000
                      : level.colorPulseVariant === 'flash_rule'
                        ? 6800
                        : level.tier === 'easy'
                          ? 9800
                          : level.tier === 'medium'
                            ? 8200
                            : 7000;
              const switchEveryMs = Math.round(baseSwitchMs * speedIntervalMult);

              if (
                elapsedRef.current - lastColorPulseSwitchAtRef.current >=
                switchEveryMs
              ) {
                lastColorPulseSwitchAtRef.current = elapsedRef.current;
                const currentTiles = tilesRef.current;
                const remaining = currentTiles.filter((t) => !t.isCleared);
                const hasEven = remaining.some((t) => t.value % 2 === 0);
                const hasOdd = remaining.some((t) => t.value % 2 !== 0);
                const currentParity = parityRuleRef.current;
                const candidateNext = currentParity === 'even' ? 'odd' : 'even';
                const nextParity: ParityRule =
                  candidateNext === 'even' && !hasEven && hasOdd
                    ? 'odd'
                    : candidateNext === 'odd' && !hasOdd && hasEven
                      ? 'even'
                      : candidateNext;

                if (nextParity !== currentParity) {
                  parityRuleRef.current = nextParity;
                  setParityRule(nextParity);
                  setIsShiftGrace(true);
                  soundEngine.playRuleShift();
                  registerTimeout(() => setIsShiftGrace(false), 1150);
                  if (level.colorPulseVariant === 'memory_switch') {
                    setPulseCloakActive(true);
                    registerTimeout(() => setPulseCloakActive(false), 850);
                  }
                }
              }
            }

            // Direct 60fps DOM updates for drifting tiles (ZERO React re-render per frame; immutable base anchors)
            if (level.driftingIntensity !== 'off' && !reducedMotion) {
              const curTiles = tilesRef.current;
              const nextPositions = computeDriftedPositions(
                baseLayoutNodes,
                level.driftingPattern,
                level.driftingIntensity,
                elapsedRef.current / 1000,
                reducedMotion,
                extraBoundsPadRef.current,
                speedDriftMult
              );
              tilePositionsRef.current = nextPositions;
              for (let i = 0; i < curTiles.length; i++) {
                const t = curTiles[i];
                if (t.isCleared) continue;
                const btn = tileBtnRefs.current[t.id];
                const pos = nextPositions[i];
                if (btn && pos) {
                  btn.style.left = `${pos.xPercent.toFixed(2)}%`;
                  btn.style.top = `${pos.yPercent.toFixed(2)}%`;
                }
              }
            }

            // Hint cooldown tracking
            if (hintCooldownRef.current > 0) {
              hintCooldownRef.current = Math.max(0, hintCooldownRef.current - dt);
            }

            // Throttled React HUD sync (~55ms interval = silky readout with zero mid-flow lag)
            if (now - lastUiSyncTs >= 55) {
              lastUiSyncTs = now;
              setElapsedMs(elapsedRef.current);
              if (isSuddenDeath) {
                setFuseRemainingMs(fuseRemainingRef.current);
              }
              if (
                hintCooldownRef.current > 0 ||
                lastSyncedCooldownRef.current > 0
              ) {
                lastSyncedCooldownRef.current = hintCooldownRef.current;
                setHintCooldownMs(hintCooldownRef.current);
              }
            }
          }
        }
      } catch (err) {
        // Safeguard runtime stability under high node counts
        console.warn('Arena tick recovered:', err);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    baseLayoutNodes,
    effectiveTimeBombLimit,
    finishStage,
    fuseMaxMs,
    isSuddenDeath,
    level.colorPulseVariant,
    level.driftingIntensity,
    level.driftingPattern,
    level.mode,
    level.playMode,
    level.tier,
    reducedMotion,
    registerTimeout,
    speedDriftMult,
    speedIntervalMult,
    triggerBombExplosion,
  ]);

  useEffect(() => {
    if (level.advancedFeature !== 'dual_task' || level.playMode === 'practice') {
      return;
    }
    const id = registerTimeout(() => {
      if (!pausedRef.current && !finishedRef.current && !explodingRef.current) {
        if (!save.disableAudioDualTask) {
          soundEngine.playDualTaskTone('high');
        }
        setDualTaskPrompt({
          textEn: 'Dual Focus Check: Stay on Pattern',
          textFa: 'چالش دوگانه: تمرکز روی الگوی اصلی',
        });
        registerTimeout(() => setDualTaskPrompt(null), 2600);
      }
    }, 6500);
    return () => clearTimeout(id);
  }, [level.advancedFeature, level.playMode, registerTimeout, save.disableAudioDualTask]);

  const handleRestart = () => {
    soundEngine.playButtonClick();
    clearAllTimers();
    finishedRef.current = false;
    explodingRef.current = false;
    elapsedRef.current = 0;
    fuseRemainingRef.current = fuseMaxMs;
    hintCooldownRef.current = 0;
    lastSyncedCooldownRef.current = 0;
    comboRef.current = 0;
    parityRuleRef.current = 'even';
    lastFuseTickAtRef.current = 0;
    lastTapTimestampRef.current = 0;
    responseTimesRef.current = [];
    lastColorPulseSwitchAtRef.current = 0;
    lastWarnSecondRef.current = -1;
    clearedIdsRef.current = new Set();
    stepIndexRef.current = 0;
    ruleStepCountRef.current = 1;
    previousRuleRef.current = null;
    soundEngine.setUrgencyLevel(0);
    soundEngine.setComboIntensity(0);

    const freshTiles = initialTiles.map((t) => ({
      ...t,
      isCleared: false,
      isError: false,
      isHinted: false,
    }));
    const firstRule = pickValidRuleForBoard(freshTiles, level.tier, undefined, 1);
    activeRuleRef.current = firstRule;
    tilesRef.current = freshTiles;

    tilePositionsRef.current = baseLayoutNodes.map((n) => ({
      xPercent: n.xPercent,
      yPercent: n.yPercent,
    }));
    for (let i = 0; i < freshTiles.length; i++) {
      const btn = tileBtnRefs.current[freshTiles[i].id];
      const anchor = baseLayoutNodes[i];
      if (btn && anchor) {
        btn.style.left = `${anchor.xPercent.toFixed(2)}%`;
        btn.style.top = `${anchor.yPercent.toFixed(2)}%`;
      }
    }
    memorizeRemainingRef.current = level.memoryPreviewDuration ?? 5200;
    shadowPhaseRef.current = level.mode === 'shadow_memory' ? 'memorize' : 'recall';

    setTiles(freshTiles);
    setStepIndex(0);
    setElapsedMs(0);
    setFuseRemainingMs(fuseMaxMs);
    setBombExploded(false);
    setCombo(0);
    setMaxCombo(0);
    setWrongTaps(0);
    setCorrectSelections(0);
    setRuleSwitchErrors(0);
    setHintsUsed(0);
    setHintPenaltyTotal(0);
    setHintCooldownMs(0);
    setBursts([]);
    setShadowPhase(shadowPhaseRef.current);
    setMemorizeRemainingMs(memorizeRemainingRef.current);
    setParityRule('even');
    setIsShiftGrace(false);
    setPulseCloakActive(false);
    setMemoryPeekActive(false);
    setSectorHintText(null);
    setRuleReminderMsg(null);
    setDualTaskPrompt(null);
    setPenaltyFlash(false);
    setShowExitConfirm(false);
    setActiveRule(firstRule);
    setPreviousRule(null);
    setRuleStepCount(1);
    setPaused(false);
    runStartCountdown();
  };

  const handleUseHint = (type: HintType) => {
    if (
      paused ||
      finishedRef.current ||
      explodingRef.current ||
      countdownRef.current !== null ||
      hintCooldownRef.current > 0
    ) {
      return;
    }
    const cfg = HINT_CONFIG[type];
    if (save.hintTokens < cfg.tokenCost) return;

    if (cfg.tokenCost > 0) {
      onSpendHintToken(cfg.tokenCost);
    }
    setHintsUsed((h) => h + 1);
    setHintPenaltyTotal((p) => p + cfg.scorePenalty);
    hintCooldownRef.current = cfg.cooldownMs;
    setHintCooldownMs(cfg.cooldownMs);
    soundEngine.playHint();

    const remaining = tiles.filter((t) => !t.isCleared);
    if (remaining.length === 0) return;

    if (type === 'target_highlight') {
      const target = remaining.find((t) =>
        level.mode === 'number_rush' ||
        level.mode === 'shadow_memory' ||
        level.mode === 'sudden_death'
          ? t.value === expectedNumber
          : level.mode === 'color_pulse'
            ? parityRule === 'even'
              ? t.value % 2 === 0
              : t.value % 2 !== 0
            : doesTileSatisfyRule(t, activeRule, remaining)
      );
      if (target) {
        setTiles((prev) =>
          prev.map((t) => (t.id === target.id ? { ...t, isHinted: true } : t))
        );
        registerTimeout(() => {
          setTiles((prev) =>
            prev.map((t) => (t.id === target.id ? { ...t, isHinted: false } : t))
          );
        }, 1800);
      }
    } else if (type === 'direction_hint') {
      const target = remaining.find((t) => t.value === expectedNumber);
      if (target) {
        const horiz =
          target.xPercent < 42
            ? isFa
              ? 'چپ'
              : 'Left'
            : target.xPercent > 58
              ? isFa
                ? 'راست'
                : 'Right'
              : isFa
                ? 'مرکز'
                : 'Center';
        const vert =
          target.yPercent < 42
            ? isFa
              ? 'بالا'
              : 'Top'
            : target.yPercent > 58
              ? isFa
                ? 'پایین'
                : 'Bottom'
              : isFa
                ? 'میانه'
                : 'Middle';
        setSectorHintText(`${vert} · ${horiz}`);
        registerTimeout(() => setSectorHintText(null), 2400);
      }
    } else if (type === 'memory_preview' && level.mode === 'shadow_memory') {
      setMemoryPeekActive(true);
      registerTimeout(() => setMemoryPeekActive(false), 1600);
    } else if (type === 'rule_reminder') {
      const msg =
        level.mode === 'color_pulse'
          ? parityRule === 'even'
            ? copy.blueEven
            : copy.redOdd
          : isFa
            ? activeRule.labelFa
            : activeRule.labelEn;
      setRuleReminderMsg(msg);
      registerTimeout(() => setRuleReminderMsg(null), 2200);
    }
  };

  const spawnBurst = (xPercent: number, yPercent: number) => {
    if (save.focusMode.enabled || reducedMotion) return;
    const color =
      level.mode === 'color_pulse'
        ? parityRule === 'even'
          ? '#0ea5e9'
          : '#f43f5e'
        : level.mode === 'sudden_death'
          ? '#f43f5e'
          : level.mode === 'rule_switch'
            ? '#10b981'
            : level.mode === 'shadow_memory'
              ? '#818cf8'
              : '#00f3ff';
    const id = Date.now() + Math.random();
    setBursts((prev) => [...prev.slice(-8), { id, xPercent, yPercent, color }]);
    registerTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 480);
  };

  const handleTileTap = (tile: GridTile, tileIdx: number) => {
    if (
      pausedRef.current ||
      finishedRef.current ||
      explodingRef.current ||
      countdownRef.current !== null ||
      tile.isCleared ||
      clearedIdsRef.current.has(tile.id)
    ) {
      return;
    }
    if (level.mode === 'shadow_memory' && shadowPhaseRef.current === 'memorize') return;

    soundEngine.unlockFromGesture();
    const pos = tilePositionsRef.current[tileIdx] ?? {
      xPercent: tile.xPercent,
      yPercent: tile.yPercent,
    };
    const remaining = tilesRef.current.filter(
      (t) => !t.isCleared && !clearedIdsRef.current.has(t.id)
    );
    const liveExpected =
      orderedSequence[stepIndexRef.current] ??
      orderedSequence[orderedSequence.length - 1] ??
      expectedNumber;
    const liveParity = parityRuleRef.current;
    const liveRule = activeRuleRef.current;

    let isValid = false;

    if (
      level.mode === 'number_rush' ||
      level.mode === 'shadow_memory' ||
      level.mode === 'sudden_death'
    ) {
      isValid = tile.value === liveExpected;
    } else if (level.mode === 'color_pulse') {
      isValid =
        liveParity === 'even' ? tile.value % 2 === 0 : tile.value % 2 !== 0;
    } else if (level.mode === 'rule_switch') {
      isValid = doesTileSatisfyRule(tile, liveRule, remaining);
    }

    if (isValid) {
      clearedIdsRef.current.add(tile.id);

      const nowElapsed = elapsedRef.current;
      if (lastTapTimestampRef.current > 0) {
        responseTimesRef.current.push(
          Math.max(120, nowElapsed - lastTapTimestampRef.current)
        );
      }
      lastTapTimestampRef.current = nowElapsed;

      const nextCombo = comboRef.current + 1;
      const nextMaxCombo = Math.max(statsSnapshotRef.current.maxCmb, nextCombo);
      const nextCorrect = statsSnapshotRef.current.correct + 1;

      comboRef.current = nextCombo;
      statsSnapshotRef.current = {
        ...statsSnapshotRef.current,
        correct: nextCorrect,
        maxCmb: nextMaxCombo,
      };
      setCombo(nextCombo);
      setMaxCombo(nextMaxCombo);
      soundEngine.setComboIntensity(nextCombo);
      setCorrectSelections(nextCorrect);
      soundEngine.playCorrect(nextCombo);
      triggerHaptic(save.hapticIntensity, 'tap');
      spawnBurst(pos.xPercent, pos.yPercent);

      // Reset per-tap bomb fuse immediately on valid tap in Sudden Death!
      if (isSuddenDeath) {
        fuseRemainingRef.current = fuseMaxMs;
        setFuseRemainingMs(fuseMaxMs);
        soundEngine.setUrgencyLevel(0);
      }

      const nextTiles = tilesRef.current.map((t) =>
        t.id === tile.id ? { ...t, isCleared: true, isHinted: false } : t
      );
      tilesRef.current = nextTiles;
      setTiles(nextTiles);

      const nextRemaining = nextTiles.filter((t) => !t.isCleared);
      if (nextRemaining.length === 0) {
        finishStage(false, {
          correct: nextCorrect,
          wrong: statsSnapshotRef.current.wrong,
          switchErr: statsSnapshotRef.current.switchErr,
          maxCmb: nextMaxCombo,
          hints: statsSnapshotRef.current.hints,
          penalty: statsSnapshotRef.current.penalty,
          timeMs: elapsedRef.current,
        });
        return;
      }

      if (
        level.mode === 'number_rush' ||
        level.mode === 'shadow_memory' ||
        level.mode === 'sudden_death'
      ) {
        const nextIdx = Math.min(orderedSequence.length - 1, stepIndexRef.current + 1);
        stepIndexRef.current = nextIdx;
        setStepIndex(nextIdx);
      } else if (level.mode === 'color_pulse') {
        const hasEven = nextRemaining.some((t) => t.value % 2 === 0);
        const hasOdd = nextRemaining.some((t) => t.value % 2 !== 0);
        if (liveParity === 'even' && !hasEven && hasOdd) {
          parityRuleRef.current = 'odd';
          setParityRule('odd');
          setIsShiftGrace(true);
          soundEngine.playRuleShift();
          registerTimeout(() => setIsShiftGrace(false), 950);
        } else if (liveParity === 'odd' && !hasOdd && hasEven) {
          parityRuleRef.current = 'even';
          setParityRule('even');
          setIsShiftGrace(true);
          soundEngine.playRuleShift();
          registerTimeout(() => setIsShiftGrace(false), 950);
        }
      } else if (level.mode === 'rule_switch') {
        const switchEvery =
          level.playMode === 'relaxed' || level.playMode === 'practice'
            ? 5
            : level.ruleSwitchCadence ?? (level.tier === 'easy' ? 5 : level.tier === 'medium' ? 4 : 3);
        const stillHasMatch = nextRemaining.some((t) =>
          doesTileSatisfyRule(t, liveRule, nextRemaining)
        );
        if (!stillHasMatch || nextCorrect % switchEvery === 0) {
          const nextStep = ruleStepCountRef.current + 1;
          const nextRule = pickValidRuleForBoard(
            nextRemaining,
            level.tier,
            liveRule.category,
            nextStep,
            liveRule.targetShape,
            liveRule.id
          );
          previousRuleRef.current = liveRule;
          activeRuleRef.current = nextRule;
          ruleStepCountRef.current = nextStep;
          setPreviousRule(liveRule);
          setActiveRule(nextRule);
          setRuleStepCount(nextStep);
          setIsShiftGrace(true);
          soundEngine.playRuleShift();
          registerTimeout(() => setIsShiftGrace(false), 1300);
        }
      }
    } else {
      const prevRuleSnapshot = previousRuleRef.current;
      const matchedOldRule =
        level.mode === 'rule_switch' &&
        prevRuleSnapshot !== null &&
        doesTileSatisfyRule(tile, prevRuleSnapshot, remaining);

      if (matchedOldRule) {
        statsSnapshotRef.current.switchErr += 1;
        setRuleSwitchErrors((e) => e + 1);
      }

      if (isSuddenDeath) {
        fuseRemainingRef.current = Math.max(0, fuseRemainingRef.current - 350);
        setFuseRemainingMs(fuseRemainingRef.current);
        setPenaltyFlash(true);
        registerTimeout(() => setPenaltyFlash(false), 650);
        if (fuseRemainingRef.current <= 0) {
          triggerBombExplosion();
          return;
        }
      } else if (level.playMode !== 'practice') {
        elapsedRef.current += 1500;
        setElapsedMs(elapsedRef.current);
        setPenaltyFlash(true);
        registerTimeout(() => setPenaltyFlash(false), 850);
      }

      comboRef.current = 0;
      statsSnapshotRef.current.wrong += 1;
      setCombo(0);
      soundEngine.setComboIntensity(0);
      setWrongTaps((w) => w + 1);
      soundEngine.playError();
      triggerHaptic(save.hapticIntensity, 'error');

      setTiles((prev) =>
        prev.map((t) => (t.id === tile.id ? { ...t, isError: true } : t))
      );
      registerTimeout(() => {
        setTiles((prev) =>
          prev.map((t) => (t.id === tile.id ? { ...t, isError: false } : t))
        );
      }, 320);
    }
  };

  const accuracyLive = useMemo(
    () => calculateAccuracy(correctSelections, wrongTaps, 0),
    [correctSelections, wrongTaps]
  );

  const velocityLive = useMemo(() => {
    if (correctSelections === 0 || elapsedMs < 400) return '0.0';
    return (correctSelections / Math.max(0.5, elapsedMs / 1000)).toFixed(1);
  }, [correctSelections, elapsedMs]);

  const timeBombRemaining = effectiveTimeBombLimit
    ? Math.max(0, effectiveTimeBombLimit - elapsedMs)
    : null;

  const isShadowHidden =
    (level.mode === 'shadow_memory' &&
      ((shadowPhase === 'recall' && !memoryPeekActive) ||
        startCountdown !== null)) ||
    (level.mode === 'color_pulse' && pulseCloakActive);

  const isSuddenDeathDanger =
    isSuddenDeath &&
    fuseRemainingMs <= Math.min(1150, fuseMaxMs * 0.42) &&
    !bombExploded;

  const remainingTiles = useMemo(() => tiles.filter((t) => !t.isCleared), [tiles]);
  const progressPct = Math.round(
    (correctSelections / Math.max(1, level.maxNumber)) * 100
  );

  const boardFrameStyle = useMemo(() => {
    if (save.focusMode.enabled) {
      return isSuddenDeathDanger
        ? 'border-rose-600 bg-slate-100 dark:bg-slate-900'
        : 'border-slate-400 dark:border-slate-700 bg-slate-100 dark:bg-slate-900';
    }
    switch (level.mode) {
      case 'sudden_death':
        return isSuddenDeathDanger
          ? 'border-rose-600 bg-rose-50/90 dark:bg-[#14070e]/90 shadow-xl dark:shadow-[0_0_32px_rgba(244,63,94,0.42)]'
          : 'border-rose-500/80 bg-slate-100/95 dark:bg-[#0d0814]/90 shadow-xl dark:shadow-[0_0_24px_rgba(244,63,94,0.2)]';
      case 'color_pulse':
        return parityRule === 'even'
          ? 'border-sky-600/80 bg-slate-100/95 dark:bg-[#060c1b]/90 shadow-xl dark:shadow-[0_0_26px_rgba(14,165,233,0.22)]'
          : 'border-rose-600/80 bg-slate-100/95 dark:bg-[#060c1b]/90 shadow-xl dark:shadow-[0_0_26px_rgba(244,63,94,0.22)]';
      case 'shadow_memory':
        return 'border-indigo-600/75 bg-slate-100/95 dark:bg-[#070b1a]/90 shadow-xl dark:shadow-[0_0_26px_rgba(129,140,248,0.2)]';
      case 'rule_switch':
        return 'border-emerald-600/75 bg-slate-100/95 dark:bg-[#060f19]/90 shadow-xl dark:shadow-[0_0_26px_rgba(16,185,129,0.2)]';
      default:
        return 'border-sky-600/75 bg-slate-100/95 dark:bg-[#050c1b]/90 shadow-xl dark:shadow-[0_0_26px_rgba(0,243,255,0.2)]';
    }
  }, [isSuddenDeathDanger, level.mode, parityRule, save.focusMode.enabled]);

  const requestExitArena = () => {
    soundEngine.playNav();
    if (correctSelections > 0 || elapsedRef.current > 1800) {
      setPaused(true);
      setShowExitConfirm(true);
    } else {
      clearAllTimers();
      onExit();
    }
  };

  return (
    <div
      className={`h-[100dvh] w-full overflow-hidden overscroll-none touch-none pt-safe pb-safe flex flex-col items-center justify-between px-3 sm:px-6 py-2.5 sm:py-4 select-none relative ${
        bombExploded && !reducedMotion ? 'animate-bomb-shake' : ''
      }`}
    >
      {/* Pulsing Crimson Adrenaline Screen Border for Sudden Death critical fuse */}
      {isSuddenDeathDanger && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-40 border-4 border-rose-500/75 shadow-[inset_0_0_65px_rgba(244,63,94,0.42)]"
        />
      )}

      {/* Compact Arcade Top Bar */}
      <header className="w-full max-w-2xl flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={requestExitArena}
            aria-label={copy.back}
            className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 flex items-center justify-center text-slate-800 dark:text-slate-100 hover:border-cyan-400 shrink-0"
          >
            <ArrowLeft className={`w-5 h-5 ${isFa ? 'rotate-180' : ''}`} />
          </button>
          <div className="min-w-0">
            <div className="font-display text-xs sm:text-sm font-black tracking-wide text-slate-900 dark:text-cyan-300 truncate flex items-center gap-1.5">
              <span>{copy.modes[level.mode].title}</span>
              <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                #{formatDigits(level.id, save.language)}
              </span>
            </div>
            <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate flex items-center gap-1.5">
              <span>
                {copy.tiers[level.tier]} · {copy.shapes[level.layoutShape]}
              </span>
              {!save.focusMode.simplifiedHud && (level.twistTagEn || level.twistTagFa) && (
                <span className="text-[10px] font-bold text-pink-600 dark:text-[#F82D97]">
                  · {isFa ? level.twistTagFa : level.twistTagEn}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenHelp && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playNav();
                pausedRef.current = true;
                setPaused(true);
                onOpenHelp();
              }}
              aria-label={copy.modeHelp}
              title={copy.modeHelp}
              className="w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 flex items-center justify-center text-cyan-700 dark:text-[#00FFD1] hover:border-cyan-400"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          )}

          {onToggleMute && (
            <button
              type="button"
              onClick={() => {
                soundEngine.unlockFromGesture();
                onToggleMute();
              }}
              aria-label="Toggle Mute"
              className="w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 flex items-center justify-center text-slate-800 dark:text-slate-100 hover:border-cyan-400"
            >
              {save.audioSettings.muted ? (
                <VolumeX className="w-4 h-4 text-rose-500" />
              ) : (
                <Volume2 className="w-4 h-4 text-cyan-600 dark:text-cyan-300" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonClick();
              onToggleFocusMode();
            }}
            title={copy.focusMode}
            className={`px-3 h-10 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
              save.focusMode.enabled
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 hover:border-cyan-400'
            }`}
          >
            {save.focusMode.enabled ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">{copy.focusMode}</span>
          </button>

          <button
            type="button"
            onClick={handleRestart}
            aria-label={copy.restart}
            className="w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 flex items-center justify-center text-slate-800 dark:text-slate-100 hover:border-cyan-400"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonClick();
              setPaused((p) => {
                const next = !p;
                if (!next) setShowExitConfirm(false);
                return next;
              });
            }}
            aria-label={paused ? copy.resume : copy.pause}
            className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 flex items-center justify-center text-slate-800 dark:text-slate-100 hover:border-cyan-400"
          >
            {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Arena Column */}
      <main className="w-full max-w-2xl flex-1 min-h-0 flex flex-col items-center justify-center gap-2 py-1.5">
        {/* Primary Game Telemetry HUD Deck */}
        <div className="w-full max-w-[540px] rounded-2xl border border-slate-300 dark:border-cyan-500/45 bg-white/95 dark:bg-[#060c1b]/88 px-3.5 sm:px-4 py-2 flex items-center justify-between gap-3 relative dark:shadow-[0_0_22px_rgba(0,243,255,0.14)]">
          {penaltyFlash && (
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-lg bg-rose-600 text-white font-mono-num text-[11px] font-black shadow-md">
              {isSuddenDeath
                ? isFa
                  ? '-۰.۳۵ ثانیه فیوز'
                  : '-0.35s FUSE'
                : isFa
                  ? '+۱.۵ ثانیه جریمه'
                  : '+1.5s PENALTY'}
            </div>
          )}

          <div>
            <div className="text-[10px] font-display font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isSuddenDeath
                ? isFa
                  ? 'فیوز بمب'
                  : 'BOMB FUSE'
                : timeBombRemaining !== null
                  ? isFa
                    ? 'زمان باقی'
                    : 'TIME LEFT'
                  : copy.time}
            </div>
            <div
              className={`font-mono-num text-xl sm:text-2xl font-black ${
                isSuddenDeath
                  ? fuseRemainingMs <= 850
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-amber-600 dark:text-amber-300'
                  : timeBombRemaining !== null && timeBombRemaining < 6000
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-900 dark:text-cyan-300'
              }`}
            >
              {isSuddenDeath
                ? formatShortSeconds(fuseRemainingMs, save.language, 2)
                : timeBombRemaining !== null
                  ? formatDurationClock(timeBombRemaining, save.language)
                  : formatDurationClock(elapsedMs, save.language)}
            </div>
          </div>

          {!save.focusMode.simplifiedHud && (
            <div className="flex items-center gap-3 sm:gap-5 text-center">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  {copy.accuracy}
                </div>
                <div className="font-mono-num text-sm sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                  {formatDigits(accuracyLive, save.language)}{isFa ? '٪' : '%'}
                </div>
              </div>
              <div className="flex flex-col items-center">
                <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Flame
                    className={`w-3 h-3 ${
                      combo >= 6
                        ? 'text-amber-500 dark:text-amber-300'
                        : 'text-cyan-500 dark:text-cyan-300'
                    }`}
                  />
                  <span>{copy.combo}</span>
                </div>
                <div
                  className={`font-mono-num text-sm sm:text-base font-extrabold transition-colors ${
                    combo >= 8
                      ? 'text-amber-500 dark:text-amber-300'
                      : combo >= 4
                        ? 'text-cyan-600 dark:text-cyan-300'
                        : 'text-sky-600 dark:text-sky-300'
                  }`}
                >
                  ×{formatDigits(Math.min(4, 1 + combo * 0.25).toFixed(2), save.language)}
                </div>
                {/* Live Visual Tap-Streak Charge Bar */}
                <div
                  aria-label={`Streak ${combo}`}
                  className="flex items-center gap-0.5 mt-0.5"
                >
                  {Array.from({ length: 6 }, (_, segIdx) => {
                    const active = combo >= (segIdx + 1) * 2;
                    return (
                      <span
                        key={segIdx}
                        className={`h-1 w-2.5 rounded-full transition-all duration-150 ${
                          active
                            ? combo >= 8
                              ? 'bg-gradient-to-r from-amber-500 to-rose-600 shadow-[0_0_8px_rgba(251,191,36,0.75)]'
                              : 'bg-sky-600 dark:bg-cyan-400 shadow-[0_0_8px_rgba(0,243,255,0.65)]'
                            : 'bg-slate-300 dark:bg-slate-800'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="hidden sm:block">
                <div className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400">
                  {isFa ? 'سرعت' : 'PACE'}
                </div>
                <div className="font-mono-num text-sm sm:text-base font-extrabold text-amber-700 dark:text-amber-300">
                  {formatDigits(velocityLive, save.language)}{isFa ? '/ث' : '/s'}
                </div>
              </div>
            </div>
          )}

          {/* Active Objective / Next Target Badge */}
          {level.mode === 'number_rush' ||
          level.mode === 'shadow_memory' ||
          level.mode === 'sudden_death' ? (
            <div className="flex flex-col items-center shrink-0">
              <div className="text-[9px] font-display font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                {isFa ? 'هدف' : 'FIND'}
              </div>
              <div
                className={`min-w-[44px] h-11 px-2 rounded-xl text-white dark:text-slate-950 font-display text-xl font-black flex items-center justify-center shadow-md ${
                  isSuddenDeath
                    ? 'bg-gradient-to-br from-rose-600 to-amber-600 dark:from-rose-500 dark:to-amber-500 dark:shadow-[0_0_16px_rgba(244,63,94,0.45)]'
                    : 'bg-gradient-to-br from-sky-600 to-blue-700 dark:from-cyan-400 dark:to-sky-500 dark:shadow-[0_0_14px_rgba(0,243,255,0.4)]'
                }`}
              >
                {formatDigits(expectedNumber, save.language)}
              </div>
            </div>
          ) : (
            <div className="text-right rtl:text-left font-mono-num shrink-0">
              <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                {isFa ? 'باقی' : 'LEFT'}
              </div>
              <div className="font-display text-xl font-black text-slate-900 dark:text-white">
                {formatDigits(remainingTiles.length, save.language)}
              </div>
            </div>
          )}
        </div>

        {/* Stage Progress Gauge */}
        <div className="w-full max-w-[540px] space-y-1">
          <div className="flex items-center justify-between text-xs font-mono-num font-bold text-slate-700 dark:text-slate-200">
            <span>
              {isFa ? 'پیشرفت مرحله:' : 'STAGE CLEAR:'}{' '}
              {formatDigits(correctSelections, save.language)} /{' '}
              {formatDigits(level.maxNumber, save.language)}
            </span>
            <span className="text-cyan-800 dark:text-[#00FFD1]">
              {formatDigits(progressPct, save.language)}{isFa ? '٪' : '%'}
            </span>
          </div>
          <div className="w-full h-2 rounded-sm bg-slate-300/80 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#0284c7] via-[#00FFD1] to-[#F82D97] transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Rule Banner (includes Sudden Death shrinking bomb fuse bar) */}
        <div className="w-full max-w-[540px]">
          <RuleBanner
            mode={level.mode}
            language={save.language}
            parityRule={parityRule}
            activeRule={activeRule}
            previousRuleLabel={
              previousRule
                ? isFa
                  ? previousRule.labelFa
                  : previousRule.labelEn
                : null
            }
            isShiftGrace={isShiftGrace}
            isReverseOrder={isReverse}
            shadowPhase={shadowPhase}
            memorizeRemainingMs={memorizeRemainingMs}
            fuseRemainingMs={fuseRemainingMs}
            fuseMaxMs={fuseMaxMs}
            dualTaskPrompt={dualTaskPrompt}
            highContrast={save.focusMode.highContrast}
          />
        </div>

        {(sectorHintText || ruleReminderMsg) && (
          <div className="text-xs font-bold text-amber-600 dark:text-amber-300">
            {sectorHintText ?? ruleReminderMsg}
          </div>
        )}

        {/* Backlit Neon Arcade Arena Cabinet */}
        <div
          ref={boardContainerRef}
          className={`relative w-full max-w-[min(92vw,56dvh,510px)] aspect-square rounded-3xl border-2 overflow-hidden transition-colors duration-200 ${boardFrameStyle}`}
        >
          {/* Crisp Arcade Corner Framing Ticks */}
          {!save.focusMode.enabled && (
            <svg
              viewBox="0 0 100 100"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full pointer-events-none z-0 opacity-45"
            >
              <path
                d="M3 10 V3 H10 M90 3 H97 V10 M3 90 V97 H10 M90 97 H97 V90"
                fill="none"
                stroke="#00FFD1"
                strokeWidth="0.8"
                strokeLinecap="round"
              />
            </svg>
          )}

          <ParticleBurstOverlay
            bursts={bursts}
            disabled={save.focusMode.enabled || reducedMotion}
          />

          {tiles.map((tile, idx) => {
            if (tile.isCleared) return null;

            const anchor = baseLayoutNodes[idx];
            const drifted = tilePositionsRef.current[idx];
            const posX = drifted ? drifted.xPercent : (anchor ? anchor.xPercent : tile.xPercent);
            const posY = drifted ? drifted.yPercent : (anchor ? anchor.yPercent : tile.yPercent);

            const isCurrentTarget =
              level.mode === 'number_rush' ||
              level.mode === 'shadow_memory' ||
              level.mode === 'sudden_death'
                ? tile.value === expectedNumber
                : level.mode === 'color_pulse'
                  ? parityRule === 'even'
                    ? tile.value % 2 === 0
                    : tile.value % 2 !== 0
                  : doesTileSatisfyRule(tile, activeRule, remainingTiles);

            const stealthOpacity = computeStealthOpacity(
              level.stealthIntensity,
              idx,
              elapsedMs / 1000,
              isCurrentTarget,
              reducedMotion
            );

            const isShapeFramed =
              level.mode === 'rule_switch' ||
              level.advancedFeature === 'target_lock';

            const tileSurfaceClass = (() => {
              if (isShapeFramed && !isShadowHidden) {
                return tile.isHinted
                  ? 'text-slate-950 dark:text-white animate-hint-ring'
                  : 'text-slate-950 dark:text-white';
              }
              if (tile.isError) {
                return 'bg-rose-600 border-rose-300 text-white shadow-[0_0_18px_rgba(244,63,94,0.65)]';
              }
              if (tile.isHinted) {
                return 'bg-amber-400 border-amber-600 dark:border-amber-200 text-slate-950 animate-hint-ring shadow-[0_0_22px_rgba(251,191,36,0.75)]';
              }
              if (isShadowHidden) {
                return 'bg-indigo-100 dark:bg-gradient-to-b dark:from-[#162144] dark:to-[#0c132b] border-indigo-400 dark:border-indigo-400/55 text-indigo-800 dark:text-indigo-300/75 hover:border-indigo-600 dark:hover:border-indigo-300';
              }
              return 'bg-gradient-to-b from-white to-slate-100 dark:from-[#121d3b] dark:to-[#090f22] border-slate-500 dark:border-[#01C4E7]/60 text-slate-950 dark:text-white hover:border-sky-600 dark:hover:border-[#00FFD1] shadow-[0_4px_10px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_0_16px_rgba(1,196,231,0.16),inset_0_1px_0_rgba(255,255,255,0.12)]';
            })();

            return (
              <button
                key={tile.id}
                ref={(el) => {
                  tileBtnRefs.current[tile.id] = el;
                }}
                type="button"
                onClick={() => handleTileTap(tile, idx)}
                style={{
                  left: `${posX}%`,
                  top: `${posY}%`,
                  width: `${tile.sizePercent}%`,
                  height: `${tile.sizePercent}%`,
                  transform: 'translate(-50%, -50%)',
                  opacity: stealthOpacity,
                }}
                className={`absolute font-display font-black flex flex-col items-center justify-center transition-transform duration-100 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isShapeFramed && !isShadowHidden
                    ? 'bg-transparent border-0'
                    : 'rounded-2xl border-2'
                } ${tileSurfaceClass} ${tile.isError ? 'animate-tile-shake' : ''}`}
              >
                {isShadowHidden ? (
                  <span className="text-sm sm:text-base font-bold opacity-75">
                    •
                  </span>
                ) : (
                  <>
                    {isShapeFramed && (
                      <TileShapeSvg
                        shape={tile.shapeTag}
                        colorTag={tile.colorTag}
                        isError={tile.isError}
                        isLight={isLight}
                        isHinted={tile.isHinted}
                      />
                    )}
                    <span
                      className={`relative z-10 text-lg sm:text-2xl font-black leading-none tracking-tight ${
                        isShapeFramed && tile.shapeTag === 'triangle' ? 'mt-3' : ''
                      }`}
                    >
                      {formatDigits(tile.value, save.language)}
                    </span>
                    {tile.stroopWord && !save.focusMode.enabled && (
                      <span
                        className={`relative z-10 text-[9px] font-black leading-none mt-0.5 tracking-wide ${getStroopInkClass(
                          tile.stroopInk
                        )}`}
                      >
                        {isFa ? STROOP_FA_WORDS[tile.stroopWord] : tile.stroopWord}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}

          {/* Snappy Skip-Ready Arcade Countdown Overlay */}
          {startCountdown !== null && !paused && !bombExploded && (
            <div
              onClick={handleSkipCountdown}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  handleSkipCountdown();
                }
              }}
              className="absolute inset-0 z-30 bg-slate-950/78 flex flex-col items-center justify-center gap-2 p-6 select-none cursor-pointer"
            >
              <div className="text-xs font-display font-extrabold uppercase tracking-[0.26em] text-cyan-300">
                {isFa ? 'آماده باش' : 'GET READY'}
              </div>
              <div
                key={String(startCountdown)}
                className={`font-display font-black leading-none tracking-tight ${
                  startCountdown === 'GO'
                    ? 'text-5xl sm:text-6xl text-emerald-400 drop-shadow-[0_0_24px_rgba(16,185,129,0.75)]'
                    : 'text-6xl sm:text-7xl text-cyan-300 drop-shadow-[0_0_26px_rgba(0,243,255,0.7)]'
                }`}
              >
                {startCountdown === 'GO'
                  ? isFa
                    ? 'شروع!'
                    : 'GO'
                  : formatDigits(startCountdown, save.language)}
              </div>
              <div className="text-xs font-semibold text-slate-200 mt-1">
                {copy.modes[level.mode].title} · {copy.tiers[level.tier]}
              </div>
              <div className="text-[11px] font-bold text-cyan-300/80 mt-2">
                {isFa ? 'برای شروع فوری ضربه بزنید' : 'Tap anywhere to start now'}
              </div>
            </div>
          )}

          {/* Sudden Death Bomb Detonation Overlay */}
          {bombExploded && (
            <div className="absolute inset-0 z-40 bg-rose-600/85 flex flex-col items-center justify-center gap-3 p-6">
              {!reducedMotion && (
                <div className="absolute w-36 h-36 rounded-full border-4 border-amber-300 animate-shockwave pointer-events-none" />
              )}
              <Bomb className="w-16 h-16 text-amber-200" />
              <div className="font-display text-3xl font-black tracking-wider text-white text-center">
                {isFa ? 'انفجار بمب!' : 'DETONATION!'}
              </div>
              <div className="text-xs font-bold text-rose-100">
                {isFa
                  ? `مهلت ${formatShortSeconds(fuseMaxMs, 'fa', 0)} به پایان رسید`
                  : `${(fuseMaxMs / 1000).toFixed(1)}s bomb fuse expired`}
              </div>
            </div>
          )}

          {/* Pause & Exit Guard Overlay */}
          {paused && !bombExploded && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-6 z-30 text-center">
              <div className="font-display text-2xl font-black text-white">
                {showExitConfirm
                  ? isFa
                    ? 'خروج از مرحله؟'
                    : 'Leave Stage?'
                  : copy.pause}
              </div>
              <p className="text-xs text-slate-300 max-w-xs">
                {showExitConfirm
                  ? isFa
                    ? 'پیشرفت این دور ثبت نخواهد شد. آیا به منوی اصلی بازمی‌گردید؟'
                    : 'Progress from this unfinished round will not be saved.'
                  : isFa
                    ? 'هر زمان آماده بودید به بازی ادامه دهید.'
                    : 'Take a breath and resume whenever ready.'}
              </p>
              {showExitConfirm ? (
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      clearAllTimers();
                      onExit();
                    }}
                    className="px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm min-h-[44px]"
                  >
                    {isFa ? 'بله، خروج به منو' : 'Leave Stage'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setShowExitConfirm(false);
                      setPaused(false);
                    }}
                    className="px-5 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm min-h-[44px]"
                  >
                    {copy.resume}
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setPaused(false);
                    }}
                    className="px-5 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm min-h-[44px]"
                  >
                    {copy.resume}
                  </button>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm min-h-[44px]"
                  >
                    {copy.restart}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowExitConfirm(true)}
                    className="px-4 py-3 rounded-xl border border-slate-600 text-slate-200 hover:bg-slate-800 font-bold text-sm min-h-[44px]"
                  >
                    {copy.exitToMenu}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Hint Economy Bar */}
        <div className="w-full max-w-[540px] pt-0.5">
          <HintBar
            mode={level.mode}
            language={save.language}
            hintTokens={save.hintTokens}
            cooldownRemainingMs={hintCooldownMs}
            onUseHint={handleUseHint}
            disabled={
              paused ||
              bombExploded ||
              startCountdown !== null ||
              (level.mode === 'shadow_memory' && shadowPhase === 'memorize')
            }
          />
        </div>
      </main>
    </div>
  );
};
