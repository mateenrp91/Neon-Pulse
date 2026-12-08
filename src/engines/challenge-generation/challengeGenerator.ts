import {
  ActiveRuleSpec,
  AdvancedChallengeFeature,
  ColorPulseVariant,
  DifficultyPlayMode,
  DifficultyTier,
  DriftingIntensity,
  DriftingPattern,
  GameMode,
  GameSpeedPreset,
  GridLayoutShape,
  GridTile,
  LevelConfig,
  RuleSwitchCategory,
  StageModifier,
  StealthIntensity,
  TileColorTag,
  TileShape,
} from '../../types/game';
import { generateLayoutNodes } from '../grid-layout/layoutEngine';
import { getAdaptiveShadowPreviewMs } from '../adaptive-difficulty/adaptiveEngine';
import { doesTileSatisfyRule } from '../scoring/scoringEngine';

const ALL_SHAPES: GridLayoutShape[] = [
  'square',
  'honeycomb',
  'diamond',
  'circular',
  'spiral',
  'star',
  'labyrinth',
  'zigzag',
  'cross',
  'clusters',
  'vortex',
  'hourglass',
];

const DRIFT_PATTERNS: DriftingPattern[] = [
  'horizontal',
  'vertical',
  'diagonal',
  'circular',
  'orbital',
  'controlled_random',
  'alternating',
];

const COLOR_PULSE_VARIANTS: ColorPulseVariant[] = [
  'color_pulse',
  'flash_rule',
  'rapid_switch',
  'moving_targets',
  'combo_challenge',
  'precision_mode',
  'time_attack',
  'memory_switch',
];

const TILE_COLORS: TileColorTag[] = ['blue', 'red', 'emerald', 'amber'];
const TILE_SHAPES: TileShape[] = ['circle', 'square', 'triangle', 'hexagon'];

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(seedStr: string): () => number {
  let t = hashString(seedStr) || 1;
  return function () {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ChallengeSeedPayload {
  mode: GameMode;
  tier: DifficultyTier;
  layoutShape: GridLayoutShape;
  seedNonce: number;
}

export function encodeChallengeSeed(payload: ChallengeSeedPayload): string {
  const modeMap: Record<GameMode, string> = {
    number_rush: 'NR',
    shadow_memory: 'SM',
    sudden_death: 'SD',
    color_pulse: 'CP',
    rule_switch: 'RS',
  };
  const tierMap: Record<DifficultyTier, string> = {
    easy: 'E',
    medium: 'M',
    hard: 'H',
  };
  const shapeIdx = ALL_SHAPES.indexOf(payload.layoutShape);
  return `NP2-${modeMap[payload.mode]}-${tierMap[payload.tier]}-${Math.max(
    0,
    shapeIdx
  )}-${payload.seedNonce.toString(36).toUpperCase()}`;
}

export function decodeChallengeSeed(
  code: string
): ChallengeSeedPayload | null {
  const clean = code.trim().toUpperCase();
  const parts = clean.split('-');
  if (parts.length !== 5 || parts[0] !== 'NP2') return null;

  const revMode: Record<string, GameMode> = {
    NR: 'number_rush',
    SM: 'shadow_memory',
    SD: 'sudden_death',
    CP: 'color_pulse',
    RS: 'rule_switch',
  };
  const revTier: Record<string, DifficultyTier> = {
    E: 'easy',
    M: 'medium',
    H: 'hard',
  };

  const mode = revMode[parts[1]];
  const tier = revTier[parts[2]];
  const shapeIdx = parseInt(parts[3], 10);
  const seedNonce = parseInt(parts[4], 36);

  if (
    !mode ||
    !tier ||
    Number.isNaN(shapeIdx) ||
    shapeIdx < 0 ||
    shapeIdx >= ALL_SHAPES.length ||
    Number.isNaN(seedNonce)
  ) {
    return null;
  }

  return {
    mode,
    tier,
    layoutShape: ALL_SHAPES[shapeIdx],
    seedNonce,
  };
}

function pickNonRepeating<T>(
  list: T[],
  rng: () => number,
  prevValue: T | undefined
): T {
  const filtered =
    prevValue !== undefined && list.length > 1
      ? list.filter((item) => item !== prevValue)
      : list;
  return filtered[Math.floor(rng() * filtered.length)];
}

function computeShapeForStage(
  mode: GameMode,
  tier: DifficultyTier,
  id: number
): GridLayoutShape {
  if (id === 1 && tier === 'easy') return 'square';
  const availableShapes: GridLayoutShape[] =
    id <= 3 && tier === 'easy'
      ? ['square', 'honeycomb', 'diamond']
      : ALL_SHAPES;
  // Orthogonal prime stride + mode offset ensures every stage transitions to a distinct arena
  const modeOffset =
    mode === 'number_rush'
      ? 0
      : mode === 'shadow_memory'
        ? 3
        : mode === 'sudden_death'
          ? 5
          : mode === 'color_pulse'
            ? 7
            : 9;
  const tierOffset = tier === 'easy' ? 0 : tier === 'medium' ? 2 : 5;
  const idx = (id * 5 + modeOffset + tierOffset) % availableShapes.length;
  return availableShapes[idx];
}

/**
 * Computes richly diverse, non-repetitive level specs for any mode, tier, and level ID (1..360).
 */
export function generateLevelConfig(params: {
  mode: GameMode;
  tier: DifficultyTier;
  id: number;
  playMode?: DifficultyPlayMode;
  gameSpeed?: GameSpeedPreset;
  adaptiveRating?: number;
  shadowPreviewOverrideMs?: number | null;
  shadowDisableModifiers?: boolean;
  forcedSeed?: string;
  forcedShape?: GridLayoutShape;
}): LevelConfig {
  const {
    mode,
    tier,
    id,
    playMode = 'manual',
    gameSpeed = 'balanced',
    adaptiveRating = 3,
    shadowPreviewOverrideMs = null,
    shadowDisableModifiers = false,
    forcedSeed,
    forcedShape,
  } = params;

  const seed = forcedSeed ?? `${mode}-${tier}-L${id}`;
  const rng = createSeededRng(seed);
  const prevRng = id > 1 ? createSeededRng(`${mode}-${tier}-L${id - 1}`) : null;

  const isMilestone = id % 10 === 0;

  // Dynamic tile counts & grid sizes calibrated per mode, tier & stage progression
  let gridSize: 4 | 5 | 6 = tier === 'easy' ? 4 : tier === 'medium' ? 5 : 6;
  let maxNumber = tier === 'easy' ? 16 : tier === 'medium' ? 25 : 36;

  if (mode === 'shadow_memory') {
    if (tier === 'easy') {
      maxNumber = 8;
      gridSize = 4;
    } else if (tier === 'medium') {
      maxNumber = 9;
      gridSize = 4;
    } else {
      maxNumber = 12;
      gridSize = 5;
    }
  } else if (mode === 'color_pulse' || mode === 'rule_switch') {
    if (tier === 'easy') {
      gridSize = 4;
      maxNumber = 16;
    } else if (tier === 'medium') {
      gridSize = 5;
      // Rotate between 20, 22, 24 tiles across medium stages
      maxNumber = 20 + (id % 3) * 2;
    } else {
      // Hard escalates between 25 and 30 tiles cleanly
      gridSize = id % 2 === 0 ? 6 : 5;
      maxNumber = 25 + (id % 4 === 0 ? 5 : id % 3);
    }
  } else if (tier === 'medium') {
    // Medium Number Rush & Sudden Death vary cleanly between 20..25 tiles
    maxNumber = id >= 3 ? 21 + ((id * 2) % 5) : 25;
  } else if (tier === 'hard') {
    // Hard Number Rush & Sudden Death vary between 28..36 tiles (always 36 on milestones & early stages)
    maxNumber = isMilestone || id <= 5 ? 36 : 28 + ((id * 3) % 9);
  }

  const layoutShape = forcedShape ?? computeShapeForStage(mode, tier, id);

  // Number sequence variety for Medium & especially Hard stages (keeps id<=4 standard 1..N)
  let numberStart = 1;
  let numberStep = 1;
  if (id >= 5 && (mode === 'number_rush' || mode === 'sudden_death' || mode === 'shadow_memory')) {
    if (tier === 'medium') {
      const seqVariant = (id + hashString(mode)) % 5;
      if (seqVariant === 1) {
        numberStart = 10;
        numberStep = 1;
      } else if (seqVariant === 2) {
        numberStart = 2;
        numberStep = 2;
      } else if (seqVariant === 3) {
        numberStart = 5;
        numberStep = 5;
      }
    } else if (tier === 'hard') {
      const seqVariant = (id + hashString(mode)) % 6;
      if (seqVariant === 1) {
        numberStart = 15;
        numberStep = 1;
      } else if (seqVariant === 2) {
        numberStart = 2;
        numberStep = 2;
      } else if (seqVariant === 3) {
        numberStart = 3;
        numberStep = 3;
      } else if (seqVariant === 4) {
        numberStart = 5;
        numberStep = 5;
      } else if (seqVariant === 5) {
        numberStart = 101;
        numberStep = 1;
      }
    }
  }

  // Color Pulse variant
  const colorPulseVariant: ColorPulseVariant | undefined =
    mode === 'color_pulse'
      ? tier === 'hard'
        ? COLOR_PULSE_VARIANTS[(id * 3) % COLOR_PULSE_VARIANTS.length]
        : COLOR_PULSE_VARIANTS[(id - 1) % COLOR_PULSE_VARIANTS.length]
      : undefined;

  // Rich modifier selection preventing consecutive duplicates
  let modifier: StageModifier = 'normal';
  const allowModifiers =
    playMode !== 'practice' &&
    !(mode === 'shadow_memory' && shadowDisableModifiers);

  if (allowModifiers && (id > 2 || tier !== 'easy')) {
    const pool: StageModifier[] =
      tier === 'easy'
        ? ['normal', 'normal', 'reverse', 'drifting']
        : tier === 'medium'
          ? ['reverse', 'drifting', 'stealth', 'timebomb', 'normal']
          : ['reverse', 'drifting', 'stealth', 'timebomb'];

    const filteredPool =
      mode === 'shadow_memory'
        ? pool.filter((m) => m !== 'stealth' && m !== 'timebomb')
        : mode === 'sudden_death'
          ? pool.filter((m) => m !== 'stealth' && m !== 'timebomb')
          : pool;

    modifier = filteredPool[Math.floor(rng() * filteredPool.length)];
    if (id > 1 && prevRng) {
      const prevModRoll = filteredPool[Math.floor(prevRng() * filteredPool.length)];
      if (prevModRoll === modifier && filteredPool.length > 1) {
        modifier = pickNonRepeating(filteredPool, rng, prevModRoll);
      }
    }
  }

  if (colorPulseVariant === 'moving_targets' && allowModifiers) {
    modifier = 'drifting';
  }
  if (colorPulseVariant === 'time_attack' && allowModifiers && tier !== 'easy') {
    modifier = 'timebomb';
  }
  if (isMilestone && modifier === 'normal' && allowModifiers && mode !== 'sudden_death') {
    modifier = tier === 'easy' ? 'reverse' : 'timebomb';
  }

  // Reverse order works across Number Rush, Shadow Memory (from id>=3), and Sudden Death (from id>=2)
  const isReverseOrder =
    modifier === 'reverse' &&
    (mode === 'number_rush' ||
      (mode === 'shadow_memory' && id >= 3) ||
      (mode === 'sudden_death' && id >= 2));

  const stealthIntensity: StealthIntensity =
    modifier === 'stealth' && mode !== 'sudden_death' && mode !== 'shadow_memory'
      ? tier === 'easy'
        ? 'low'
        : tier === 'medium'
          ? 'medium'
          : 'high'
      : 'off';

  const driftingPattern: DriftingPattern =
    DRIFT_PATTERNS[(id + Math.floor(rng() * DRIFT_PATTERNS.length)) % DRIFT_PATTERNS.length];

  const driftingIntensity: DriftingIntensity =
    modifier === 'drifting' ||
    (tier === 'hard' && mode !== 'shadow_memory' && id % 3 === 1) ||
    (mode === 'shadow_memory' && tier === 'hard' && id >= 4 && id % 3 === 0) ||
    (mode === 'color_pulse' && id % 4 === 2 && tier !== 'easy')
      ? tier === 'easy'
        ? 'gentle'
        : tier === 'medium'
          ? 'moderate'
          : 'dynamic'
      : 'off';

  // Frequent advanced feature twists across Medium and especially Hard
  let advancedFeature: AdvancedChallengeFeature = 'none';
  if (playMode !== 'practice') {
    if (tier === 'hard' && id >= 2) {
      const hardFeatures: AdvancedChallengeFeature[] =
        mode === 'rule_switch'
          ? ['stroop_conflict', 'dual_task', 'target_lock']
          : ['target_lock', 'stroop_conflict', 'dual_task', 'sequence_memory'];
      advancedFeature = hardFeatures[(id + hashString(mode)) % hardFeatures.length];
    } else if (tier === 'medium' && id >= 2 && id % 2 === 0) {
      const medFeatures: AdvancedChallengeFeature[] =
        mode === 'rule_switch'
          ? ['dual_task', 'stroop_conflict', 'target_lock']
          : ['target_lock', 'dual_task', 'sequence_memory', 'stroop_conflict'];
      advancedFeature = medFeatures[(id + hashString(mode)) % medFeatures.length];
    } else if (tier === 'easy' && id >= 5 && id % 4 === 0) {
      advancedFeature = id % 8 === 0 ? 'target_lock' : 'sequence_memory';
    }
  }

  // Calibration for comfortable mobile 3-star pacing, speed preset & bomb timers
  const speedTimeFactor =
    gameSpeed === 'relaxed' ? 1.25 : gameSpeed === 'fast' ? 0.85 : 1.0;

  const basePerTileMs =
    playMode === 'relaxed'
      ? 3300
      : playMode === 'practice'
        ? 3800
        : tier === 'easy'
          ? 2500
          : tier === 'medium'
            ? 2050
            : 1700;
  const targetTime3Star = Math.round(
    (maxNumber * basePerTileMs + 6000) * speedTimeFactor
  );
  const targetTime2Star = Math.round(targetTime3Star * 1.55);

  const perTapFuseMs =
    mode === 'sudden_death'
      ? gameSpeed === 'relaxed'
        ? tier === 'easy'
          ? 5000
          : tier === 'medium'
            ? 4000
            : 3000
        : gameSpeed === 'fast'
          ? tier === 'easy'
            ? 3500
            : tier === 'medium'
              ? 2600
              : 1800
          : tier === 'easy'
            ? 4000
            : tier === 'medium'
              ? 3000
              : 2000
      : undefined;

  const timeBombLimit =
    mode !== 'sudden_death' &&
    (modifier === 'timebomb' || colorPulseVariant === 'time_attack') &&
    (id >= 6 || tier === 'hard')
      ? Math.round(targetTime3Star * (tier === 'hard' ? 1.9 : 2.3))
      : undefined;

  // Shadow memory preview duration (comfortable default + scaled by speed preset)
  const hardPeekScale =
    mode === 'shadow_memory' && tier === 'hard' && id >= 4 && id % 3 === 2 ? 0.85 : 1;
  const speedPeekBonusMs = gameSpeed === 'relaxed' ? 950 : gameSpeed === 'fast' ? -250 : 350;
  const memoryPreviewDuration =
    mode === 'shadow_memory'
      ? shadowPreviewOverrideMs ??
        Math.round(
          Math.max(
            3600,
            (getAdaptiveShadowPreviewMs(adaptiveRating, maxNumber, playMode) +
              1200 +
              speedPeekBonusMs) *
              hardPeekScale
          )
        )
      : undefined;

  const ruleSwitchCadence =
    gameSpeed === 'relaxed'
      ? tier === 'easy'
        ? 6
        : 5
      : tier === 'easy'
        ? 5
        : tier === 'medium'
          ? 4
          : 3;

  const twist = buildTwistBadge(
    mode,
    tier,
    isReverseOrder,
    numberStart,
    numberStep,
    driftingIntensity,
    stealthIntensity,
    colorPulseVariant,
    advancedFeature
  );

  const objectivePair = buildObjectiveText(
    mode,
    tier,
    modifier,
    isReverseOrder,
    isMilestone,
    id,
    perTapFuseMs,
    colorPulseVariant
  );

  return {
    id,
    seed,
    tier,
    mode,
    playMode,
    gridSize,
    layoutShape,
    maxNumber,
    numberStart,
    numberStep,
    isReverseOrder,
    modifier,
    stealthIntensity,
    driftingPattern,
    driftingIntensity,
    targetTime3Star,
    targetTime2Star,
    timeBombLimit,
    perTapFuseMs,
    memoryPreviewDuration,
    colorPulseVariant,
    ruleSwitchAllowMulti: tier !== 'easy' && id >= 2,
    ruleSwitchCadence,
    advancedFeature,
    disableModifiers: playMode === 'practice',
    isMilestone,
    twistTagEn: twist?.en,
    twistTagFa: twist?.fa,
    objectiveEn: objectivePair.en,
    objectiveFa: objectivePair.fa,
    name: `${tier.toUpperCase()} #${id}`,
  };
}

function buildTwistBadge(
  mode: GameMode,
  tier: DifficultyTier,
  isReverseOrder: boolean,
  numberStart: number,
  numberStep: number,
  drifting: DriftingIntensity,
  stealth: StealthIntensity,
  colorPulseVariant: ColorPulseVariant | undefined,
  advancedFeature: AdvancedChallengeFeature
): { en: string; fa: string } | undefined {
  const tagsEn: string[] = [];
  const tagsFa: string[] = [];

  if (isReverseOrder) {
    tagsEn.push('Reverse Order');
    tagsFa.push('ترتیب معکوس');
  }
  if (numberStep > 1) {
    tagsEn.push(`Step ×${numberStep}`);
    tagsFa.push(`جهش ×${String(numberStep).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])}`);
  } else if (numberStart > 1) {
    tagsEn.push(`Offset ${numberStart}+`);
    tagsFa.push(`شروع از ${String(numberStart).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])}`);
  }
  if (drifting !== 'off') {
    tagsEn.push(drifting === 'dynamic' ? 'Turbo Drift' : 'Drifting');
    tagsFa.push(drifting === 'dynamic' ? 'حرکت پویا' : 'شناور');
  }
  if (stealth !== 'off') {
    tagsEn.push('Stealth Pulse');
    tagsFa.push('نور پنهان');
  }
  if (mode === 'color_pulse' && colorPulseVariant && colorPulseVariant !== 'color_pulse') {
    const labelMap: Record<ColorPulseVariant, [string, string]> = {
      color_pulse: ['Pulse', 'پالس'],
      flash_rule: ['Flash Shift', 'تغییر فلش'],
      rapid_switch: ['Rapid Shift', 'تغییر سریع'],
      moving_targets: ['Orbiting Targets', 'اهداف متحرک'],
      combo_challenge: ['Combo Rush', 'موج کمبو'],
      precision_mode: ['Stroop Trap', 'چالش دقت'],
      time_attack: ['Time Attack', 'ضد ساعت'],
      memory_switch: ['Cloak Pulse', 'حافظه پالس'],
    };
    tagsEn.push(labelMap[colorPulseVariant][0]);
    tagsFa.push(labelMap[colorPulseVariant][1]);
  }
  if (advancedFeature === 'stroop_conflict') {
    tagsEn.push('Ink Decoy');
    tagsFa.push('انحراف رنگ');
  } else if (advancedFeature === 'target_lock' && mode !== 'rule_switch') {
    tagsEn.push('Shape Frame');
    tagsFa.push('قاب هندسی');
  } else if (advancedFeature === 'dual_task') {
    tagsEn.push('Dual Check');
    tagsFa.push('تمرکز دوگانه');
  }

  if (tagsEn.length === 0 && tier === 'hard') {
    return { en: 'Wide Scatter', fa: 'پراکندگی حداکثری' };
  }
  if (tagsEn.length === 0) return undefined;

  return {
    en: tagsEn.slice(0, 2).join(' · '),
    fa: tagsFa.slice(0, 2).join(' · '),
  };
}

function buildObjectiveText(
  mode: GameMode,
  _tier: DifficultyTier,
  _modifier: StageModifier,
  isReverseOrder: boolean,
  isMilestone: boolean,
  id: number,
  perTapFuseMs?: number,
  colorPulseVariant?: ColorPulseVariant
): { en: string; fa: string } {
  if (isMilestone) {
    return {
      en: `Milestone Stage #${id}: 88%+ accuracy focus`,
      fa: `مرحله ویژه #${String(id).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])}: تمرکز بر دقت بالای ۸۸٪`,
    };
  }
  const fuseSecs = ((perTapFuseMs ?? 2000) / 1000).toFixed(1);
  const fuseSecsFa = fuseSecs.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
  switch (mode) {
    case 'number_rush':
      return isReverseOrder
        ? {
            en: 'Tap numbers in descending order accurately',
            fa: 'اعداد را با دقت به ترتیب نزولی لمس کنید',
          }
        : {
            en: 'Locate and tap numbers in ascending order',
            fa: 'اعداد را به ترتیب صعودی پیدا و لمس کنید',
          };
    case 'shadow_memory':
      return isReverseOrder
        ? {
            en: 'Memorize positions, then recall in REVERSE order',
            fa: 'جایگاه‌ها را حفظ کنید و به ترتیب معکوس بزنید',
          }
        : {
            en: 'Memorize positions before tiles cloak, then recall in order',
            fa: 'جایگاه‌ها را قبل از پنهان‌شدن به خاطر بسپارید و به ترتیب بزنید',
          };
    case 'sudden_death':
      return isReverseOrder
        ? {
            en: `Reverse Defusal: beat ${fuseSecs}s per tap from highest to lowest`,
            fa: `خنثی‌سازی معکوس: زیر ${fuseSecsFa} ثانیه از بزرگ به کوچک لمس کنید`,
          }
        : {
            en: `Beat the ${fuseSecs}s bomb fuse on every single target tap`,
            fa: `پیش از پایان ${fuseSecsFa} ثانیه هر عدد بعدی را لمس کنید تا بمب منفجر نشود`,
          };
    case 'color_pulse':
      return colorPulseVariant === 'memory_switch'
        ? {
            en: 'Track BLUE (Even) / RED (Odd) even when tiles briefly cloak',
            fa: 'روند آبی (زوج) و قرمز (فرد) را حتی هنگام پنهان‌شدن کوتاه دنبال کنید',
          }
        : {
            en: 'Follow BLUE (Even) / RED (Odd) pulse shifts cleanly',
            fa: 'مطابق تغییر پالس آبی (زوج) و قرمز (فرد) عمل کنید',
          };
    case 'rule_switch':
      return {
        en: 'Adapt smoothly whenever the active rule switches',
        fa: 'هنگام تغییر قانون فعال، با دقت و سرعت تطبیق پیدا کنید',
      };
  }
}

/**
 * Difficulty-aware deterministic tile placement:
 * - Easy: consecutive numbers stay beside/near each other along natural paths.
 * - Medium: balanced moderate spatial jumps across the board.
 * - Hard: consecutive numbers scatter maximally far apart across opposite regions of the arena.
 */
export function buildBoardTiles(level: LevelConfig): GridTile[] {
  const rng = createSeededRng(`${level.seed}-board`);
  const nodes = generateLayoutNodes(level.layoutShape, level.maxNumber);
  const count = nodes.length;
  if (count === 0) return [];

  const startNum = level.numberStart ?? 1;
  const step = level.numberStep ?? 1;

  // Map each sequential step index (0..count-1) -> chosen node index
  const assignedValueByNodeIdx = new Array<number>(count).fill(0);
  const unassigned = Array.from({ length: count }, (_, i) => i);

  const startPick = Math.floor(rng() * unassigned.length);
  let prevNodeIdx = unassigned.splice(startPick, 1)[0];
  assignedValueByNodeIdx[prevNodeIdx] = startNum;

  for (let i = 1; i < count; i++) {
    const prevNode = nodes[prevNodeIdx];
    const sorted = [...unassigned].sort((a, b) => {
      const distA = Math.hypot(
        nodes[a].xPercent - prevNode.xPercent,
        nodes[a].yPercent - prevNode.yPercent
      );
      const distB = Math.hypot(
        nodes[b].xPercent - prevNode.xPercent,
        nodes[b].yPercent - prevNode.yPercent
      );
      return distA - distB;
    });

    let chosenNodeIdx: number;
    if (level.tier === 'easy') {
      const poolSize = Math.min(2, sorted.length);
      chosenNodeIdx = sorted[Math.floor(rng() * poolSize)];
    } else if (level.tier === 'hard') {
      const farStart = Math.max(0, Math.floor(sorted.length * 0.72));
      const farSlice = sorted.slice(farStart);
      chosenNodeIdx = farSlice[Math.floor(rng() * farSlice.length)];
    } else {
      const midStart = Math.floor(sorted.length * 0.25);
      const midEnd = Math.max(midStart + 1, Math.ceil(sorted.length * 0.75));
      const midSlice = sorted.slice(midStart, midEnd);
      chosenNodeIdx = midSlice[Math.floor(rng() * midSlice.length)];
    }

    const removePos = unassigned.indexOf(chosenNodeIdx);
    if (removePos !== -1) unassigned.splice(removePos, 1);
    assignedValueByNodeIdx[chosenNodeIdx] = startNum + i * step;
    prevNodeIdx = chosenNodeIdx;
  }

  const stroopWords: Array<'RED' | 'BLUE' | 'GREEN' | 'AMBER'> = [
    'RED',
    'BLUE',
    'GREEN',
    'AMBER',
  ];

  return nodes.map((node, idx) => {
    const val = assignedValueByNodeIdx[idx] || startNum + idx * step;
    const colorTag = TILE_COLORS[(idx + Math.floor(rng() * 4)) % TILE_COLORS.length];
    const shapeTag = TILE_SHAPES[(idx + Math.floor(rng() * 4)) % TILE_SHAPES.length];
    const stroopWord = stroopWords[Math.floor(rng() * stroopWords.length)];
    const stroopInk = TILE_COLORS[Math.floor(rng() * TILE_COLORS.length)];

    return {
      id: idx,
      value: val,
      isCleared: false,
      isError: false,
      colorTag,
      shapeTag,
      stroopWord:
        level.advancedFeature === 'stroop_conflict' ? stroopWord : undefined,
      stroopInk:
        level.advancedFeature === 'stroop_conflict' ? stroopInk : undefined,
      xPercent: node.xPercent,
      yPercent: node.yPercent,
      sizePercent: node.sizePercent,
    };
  });
}

/**
 * Generates a curated sequence of non-trivial rules for Rule Switch mode
 * based on remaining board values so every active rule always has >= 1 valid tile,
 * avoids 0-match/tautological endgame rules when <= 4 tiles remain, and supports reverse_rule.
 */
export function pickValidRuleForBoard(
  remainingTiles: GridTile[],
  tier: DifficultyTier,
  prevCategory?: RuleSwitchCategory,
  stepSeed = 1,
  prevShape?: TileShape,
  prevRuleId?: string
): ActiveRuleSpec {
  if (remainingTiles.length === 0) {
    return {
      id: 'even-fallback',
      category: 'even',
      labelEn: 'Tap EVEN numbers',
      labelFa: 'اعداد زوج را لمس کنید',
    };
  }

  const values = remainingTiles.map((t) => t.value).sort((a, b) => a - b);
  const hasEven = values.some((v) => v % 2 === 0);
  const hasOdd = values.some((v) => v % 2 !== 0);
  const median = values[Math.floor(values.length / 2)];
  const minVal = values[0];
  const maxVal = values[values.length - 1];

  const shapeEn: Record<TileShape, string> = {
    circle: 'CIRCLES',
    square: 'SQUARES',
    triangle: 'TRIANGLES',
    hexagon: 'HEXAGONS',
  };
  const shapeFa: Record<TileShape, string> = {
    circle: 'دایره‌ها',
    square: 'مربع‌ها',
    triangle: 'مثلث‌ها',
    hexagon: 'شش‌ضلعی‌ها',
  };
  const shapeSingularFa: Record<TileShape, string> = {
    circle: 'دایره',
    square: 'مربع',
    triangle: 'مثلث',
    hexagon: 'شش‌ضلعی',
  };
  const colorEn: Record<TileColorTag, string> = {
    blue: 'BLUE',
    red: 'RED',
    emerald: 'GREEN',
    amber: 'AMBER',
  };
  const colorFa: Record<TileColorTag, string> = {
    blue: 'آبی',
    red: 'قرمز',
    emerald: 'سبز',
    amber: 'زرد',
  };

  const availableShapes = Array.from(
    new Set(remainingTiles.map((t) => t.shapeTag))
  );
  const rotatedShapes =
    prevShape && availableShapes.length > 1
      ? availableShapes.filter((s) => s !== prevShape)
      : availableShapes;
  const chosenShape =
    rotatedShapes[(stepSeed + remainingTiles.length) % rotatedShapes.length] ??
    remainingTiles[0].shapeTag;

  const availableColors = Array.from(
    new Set(remainingTiles.map((t) => t.colorTag))
  );
  const validColor =
    availableColors[(stepSeed + 1) % availableColors.length] ??
    remainingTiles[0].colorTag;

  const candidates: ActiveRuleSpec[] = [];

  if (availableShapes.length > 1 || remainingTiles.length === 1) {
    candidates.push({
      id: `shape-${chosenShape}-${stepSeed}`,
      category: 'shape_match',
      targetShape: chosenShape,
      labelEn: `Tap all ${shapeEn[chosenShape]} in order`,
      labelFa: `همه ${shapeFa[chosenShape]} را لمس کنید`,
      subLabelEn: `Match ${chosenShape} shapes`,
      subLabelFa: `تطبیق شکل ${shapeFa[chosenShape]}`,
    });
  }

  if (hasEven) {
    candidates.push({
      id: `even-${stepSeed}`,
      category: 'even',
      labelEn: 'Tap EVEN numbers only',
      labelFa: 'فقط اعداد زوج را لمس کنید',
      subLabelEn: 'Divisible by 2',
      subLabelFa: 'بخش‌پذیر بر ۲',
    });
  }

  if (hasOdd) {
    candidates.push({
      id: `odd-${stepSeed}`,
      category: 'odd',
      labelEn: 'Tap ODD numbers only',
      labelFa: 'فقط اعداد فرد را لمس کنید',
      subLabelEn: 'Not divisible by 2',
      subLabelFa: 'غیربخش‌پذیر بر ۲',
    });
  }

  if (values.length >= 3 && maxVal > minVal) {
    const gtThreshold = Math.max(minVal, median - 1);
    if (values.some((v) => v > gtThreshold) && values.some((v) => v <= gtThreshold)) {
      candidates.push({
        id: `gt-${gtThreshold}-${stepSeed}`,
        category: 'greater_than',
        threshold: gtThreshold,
        labelEn: `Tap numbers GREATER than ${gtThreshold}`,
        labelFa: `اعداد بزرگ‌تر از ${gtThreshold} را لمس کنید`,
        subLabelEn: `Values > ${gtThreshold}`,
        subLabelFa: `مقادیر بالای ${gtThreshold}`,
      });
    }

    const ltThreshold = Math.min(maxVal, median + 1);
    if (values.some((v) => v < ltThreshold) && values.some((v) => v >= ltThreshold)) {
      candidates.push({
        id: `lt-${ltThreshold}-${stepSeed}`,
        category: 'smaller_than',
        threshold: ltThreshold,
        labelEn: `Tap numbers SMALLER than ${ltThreshold}`,
        labelFa: `اعداد کوچک‌تر از ${ltThreshold} را لمس کنید`,
        subLabelEn: `Values < ${ltThreshold}`,
        subLabelFa: `مقادیر زیر ${ltThreshold}`,
      });
    }
  }

  if (values.length >= 4) {
    const rMin = values[Math.floor(values.length * 0.25)];
    const rMax = values[Math.floor(values.length * 0.75)];
    if (rMax > rMin && values.some((v) => v < rMin || v > rMax)) {
      candidates.push({
        id: `range-${rMin}-${rMax}-${stepSeed}`,
        category: 'in_range',
        rangeMin: rMin,
        rangeMax: rMax,
        labelEn: `Tap numbers between ${rMin} and ${rMax}`,
        labelFa: `اعداد بین ${rMin} تا ${rMax} را لمس کنید`,
        subLabelEn: 'Inclusive range match',
        subLabelFa: 'اعداد داخل این بازه',
      });

      candidates.push({
        id: `outrange-${rMin}-${rMax}-${stepSeed}`,
        category: 'outside_range',
        rangeMin: rMin,
        rangeMax: rMax,
        labelEn: `Tap numbers OUTSIDE ${rMin}–${rMax}`,
        labelFa: `اعداد خارج از بازه ${rMin} تا ${rMax} را لمس کنید`,
        subLabelEn: `< ${rMin} or > ${rMax}`,
        subLabelFa: `کمتر از ${rMin} یا بیشتر از ${rMax}`,
      });
    }
  }

  candidates.push({
    id: `asc-${stepSeed}`,
    category: 'ascending',
    labelEn: 'Tap SMALLEST remaining number',
    labelFa: 'کوچک‌ترین عدد باقی‌مانده را لمس کنید',
    subLabelEn: 'Ascending order',
    subLabelFa: 'ترتیب صعودی',
  });

  // Reversed rule option: inverts ascending target selection to descending (or subset descending)
  if (remainingTiles.length >= 2) {
    const evenCount = remainingTiles.filter((t) => t.value % 2 === 0).length;
    const oddCount = remainingTiles.filter((t) => t.value % 2 !== 0).length;
    const shapeMatches = remainingTiles.filter((t) => t.shapeTag === chosenShape);

    if (tier !== 'easy' && shapeMatches.length >= 2) {
      candidates.push({
        id: `rev-shape-${chosenShape}-${stepSeed}`,
        category: 'reverse_rule',
        targetShape: chosenShape,
        isReversed: true,
        labelEn: `REVERSE · Tap LARGEST ${shapeEn[chosenShape].slice(0, -1)}`,
        labelFa: `معکوس · بزرگ‌ترین ${shapeSingularFa[chosenShape]} را لمس کنید`,
        subLabelEn: 'Reversed order in shape',
        subLabelFa: 'ترتیب معکوس در شکل',
      });
    } else if (tier !== 'easy' && (evenCount >= 2 || oddCount >= 2)) {
      const parity = evenCount >= oddCount ? 'even' : 'odd';
      candidates.push({
        id: `rev-parity-${parity}-${stepSeed}`,
        category: 'reverse_rule',
        requireParity: parity,
        isReversed: true,
        labelEn: `REVERSE · Tap LARGEST ${parity.toUpperCase()} number`,
        labelFa: `معکوس · بزرگ‌ترین عدد ${parity === 'even' ? 'زوج' : 'فرد'} را لمس کنید`,
        subLabelEn: `Reversed ${parity} order`,
        subLabelFa: `ترتیب معکوس ${parity === 'even' ? 'زوج' : 'فرد'}`,
      });
    } else {
      candidates.push({
        id: `rev-order-${stepSeed}`,
        category: 'reverse_rule',
        isReversed: true,
        labelEn: 'REVERSE ORDER · Tap LARGEST number',
        labelFa: 'ترتیب معکوس · بزرگ‌ترین عدد را لمس کنید',
        subLabelEn: 'Inverted descending scan',
        subLabelFa: 'اسکن نزولی معکوس',
      });
    }
  }

  if (tier !== 'easy') {
    candidates.push({
      id: `desc-${stepSeed}`,
      category: 'descending',
      labelEn: 'Tap LARGEST remaining number',
      labelFa: 'بزرگ‌ترین عدد باقی‌مانده را لمس کنید',
      subLabelEn: 'Descending order',
      subLabelFa: 'ترتیب نزولی',
    });

    if (validColor && availableColors.length > 1) {
      candidates.push({
        id: `color-${validColor}-${stepSeed}`,
        category: 'color_match',
        targetColor: validColor,
        labelEn: `Tap all ${colorEn[validColor]} shapes`,
        labelFa: `همه شکل‌های ${colorFa[validColor]} را لمس کنید`,
        subLabelEn: `Color: ${colorEn[validColor]}`,
        subLabelFa: `رنگ ${colorFa[validColor]}`,
      });
    }

    const comboPairTile =
      remainingTiles.find((t) => t.shapeTag === chosenShape) ??
      remainingTiles[0];
    if (comboPairTile && remainingTiles.length > 2) {
      if (tier === 'hard' && stepSeed % 2 === 0) {
        const parity = comboPairTile.value % 2 === 0 ? 'even' : 'odd';
        candidates.push({
          id: `comboparity-${parity}-${comboPairTile.shapeTag}-${stepSeed}`,
          category: 'combined_logic',
          targetShape: comboPairTile.shapeTag,
          requireParity: parity,
          labelEn: `Tap ${parity.toUpperCase()} ${shapeEn[comboPairTile.shapeTag]}`,
          labelFa: `${shapeFa[comboPairTile.shapeTag]} ${parity === 'even' ? 'زوج' : 'فرد'} را لمس کنید`,
          subLabelEn: `${parity === 'even' ? 'Even' : 'Odd'} + ${comboPairTile.shapeTag}`,
          subLabelFa: `تطبیق همزمان ${parity === 'even' ? 'زوج' : 'فرد'} و شکل`,
        });
      } else {
        candidates.push({
          id: `combo-${comboPairTile.colorTag}-${comboPairTile.shapeTag}-${stepSeed}`,
          category: 'combined_logic',
          targetShape: comboPairTile.shapeTag,
          targetColor: comboPairTile.colorTag,
          labelEn: `Tap ${colorEn[comboPairTile.colorTag]} ${shapeEn[comboPairTile.shapeTag]}`,
          labelFa: `${shapeFa[comboPairTile.shapeTag]} ${colorFa[comboPairTile.colorTag]} را لمس کنید`,
          subLabelEn: 'Match both color & shape',
          subLabelFa: 'تطبیق همزمان رنگ و شکل',
        });
      }
    }
  }

  // Strictly guarantee every candidate yields >= 1 match on current remainingTiles
  const solvable = candidates.filter((c) => {
    const matchCount = remainingTiles.filter((t) =>
      doesTileSatisfyRule(t, c, remainingTiles)
    ).length;
    if (matchCount < 1) return false;
    // In endgame (<= 4 tiles), prevent vacuous "every remaining tile matches" rules when >= 2 tiles remain
    if (remainingTiles.length <= 4 && remainingTiles.length >= 2 && matchCount >= remainingTiles.length) {
      return false;
    }
    return true;
  });

  const basePool = solvable.length > 0 ? solvable : candidates.filter((c) =>
    remainingTiles.some((t) => doesTileSatisfyRule(t, c, remainingTiles))
  );

  const prevSignature = prevRuleId ? prevRuleId.replace(/-\d+$/, '') : undefined;
  const nonRepeating = basePool.filter((c) => {
    if (prevCategory && c.category === prevCategory) return false;
    if (prevSignature && c.id.replace(/-\d+$/, '') === prevSignature) return false;
    return true;
  });

  const finalPool =
    nonRepeating.length > 0
      ? nonRepeating
      : basePool.filter((c) => !prevCategory || c.category !== prevCategory);

  const pickedPool = finalPool.length > 0 ? finalPool : basePool;

  if (pickedPool.length > 0) {
    return pickedPool[stepSeed % pickedPool.length];
  }

  // Ultimate deterministic fallback guaranteed to match any >= 1 tile board
  return prevCategory === 'ascending'
    ? {
        id: `rev-fallback-${stepSeed}`,
        category: 'reverse_rule',
        isReversed: true,
        labelEn: 'REVERSE ORDER · Tap LARGEST number',
        labelFa: 'ترتیب معکوس · بزرگ‌ترین عدد را لمس کنید',
        subLabelEn: 'Inverted descending scan',
        subLabelFa: 'اسکن نزولی معکوس',
      }
    : {
        id: `asc-fallback-${stepSeed}`,
        category: 'ascending',
        labelEn: 'Tap SMALLEST remaining number',
        labelFa: 'کوچک‌ترین عدد باقی‌مانده را لمس کنید',
        subLabelEn: 'Ascending order',
        subLabelFa: 'ترتیب صعودی',
      };
}
