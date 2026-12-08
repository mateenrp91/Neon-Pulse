import type {
  ActiveRuleSpec,
  DifficultyStarThreshold,
  DifficultyTier,
  GameMode,
  GridTile,
  HintType,
} from '../../types/game.ts';
import { getActiveProgressionConfig } from '../progression/stageGroupEngine.ts';

export const HINT_CONFIG: Record<
  HintType,
  { tokenCost: number; scorePenalty: number; cooldownMs: number }
> = {
  target_highlight: { tokenCost: 1, scorePenalty: 120, cooldownMs: 4000 },
  direction_hint: { tokenCost: 1, scorePenalty: 75, cooldownMs: 3000 },
  memory_preview: { tokenCost: 1, scorePenalty: 150, cooldownMs: 5500 },
  rule_reminder: { tokenCost: 0, scorePenalty: 0, cooldownMs: 2000 },
};

/**
 * Evaluates whether tapping `tile` matches the active rule in Color Pulse or Rule Switch.
 */
export function doesTileSatisfyRule(
  tile: GridTile,
  rule: ActiveRuleSpec,
  remainingTiles: GridTile[]
): boolean {
  if (tile.isCleared || remainingTiles.length === 0) return false;
  const reversed = Boolean(rule.isReversed);

  switch (rule.category) {
    case 'even':
      return reversed ? tile.value % 2 !== 0 : tile.value % 2 === 0;
    case 'odd':
      return reversed ? tile.value % 2 === 0 : tile.value % 2 !== 0;
    case 'greater_than':
      return reversed
        ? tile.value <= (rule.threshold ?? 0)
        : tile.value > (rule.threshold ?? 0);
    case 'smaller_than':
      return reversed
        ? tile.value >= (rule.threshold ?? 99)
        : tile.value < (rule.threshold ?? 99);
    case 'in_range': {
      const inside =
        tile.value >= (rule.rangeMin ?? 1) &&
        tile.value <= (rule.rangeMax ?? 99);
      return reversed ? !inside : inside;
    }
    case 'outside_range': {
      const outside =
        tile.value < (rule.rangeMin ?? 1) ||
        tile.value > (rule.rangeMax ?? 99);
      return reversed ? !outside : outside;
    }
    case 'ascending': {
      const targetVal = reversed
        ? Math.max(...remainingTiles.map((t) => t.value))
        : Math.min(...remainingTiles.map((t) => t.value));
      return tile.value === targetVal;
    }
    case 'descending': {
      const targetVal = reversed
        ? Math.min(...remainingTiles.map((t) => t.value))
        : Math.max(...remainingTiles.map((t) => t.value));
      return tile.value === targetVal;
    }
    case 'color_match': {
      const matchesColor = tile.colorTag === (rule.targetColor ?? 'blue');
      return reversed ? !matchesColor : matchesColor;
    }
    case 'shape_match': {
      const matchesShape = tile.shapeTag === (rule.targetShape ?? 'circle');
      return reversed ? !matchesShape : matchesShape;
    }
    case 'combined_logic': {
      const matchesTile = (candidate: GridTile) => {
        const colorOk = rule.targetColor
          ? candidate.colorTag === rule.targetColor
          : true;
        const shapeOk = rule.targetShape
          ? candidate.shapeTag === rule.targetShape
          : true;
        const parityOk = rule.requireParity
          ? rule.requireParity === 'even'
            ? candidate.value % 2 === 0
            : candidate.value % 2 !== 0
          : rule.threshold !== undefined
            ? candidate.value > rule.threshold
            : true;
        return colorOk && shapeOk && parityOk;
      };
      if (!matchesTile(tile)) return false;
      if (!reversed) return true;
      const eligible = remainingTiles.filter(matchesTile);
      if (eligible.length === 0) return false;
      const targetVal = Math.max(...eligible.map((t) => t.value));
      return tile.value === targetVal;
    }
    case 'reverse_rule': {
      const matchesSubset = (candidate: GridTile) => {
        if (rule.targetColor && candidate.colorTag !== rule.targetColor) {
          return false;
        }
        if (rule.targetShape && candidate.shapeTag !== rule.targetShape) {
          return false;
        }
        if (rule.requireParity) {
          const isEven = candidate.value % 2 === 0;
          if (rule.requireParity === 'even' ? !isEven : isEven) {
            return false;
          }
        }
        if (rule.threshold !== undefined && candidate.value <= rule.threshold) {
          return false;
        }
        if (
          rule.rangeMin !== undefined &&
          rule.rangeMax !== undefined &&
          (candidate.value < rule.rangeMin || candidate.value > rule.rangeMax)
        ) {
          return false;
        }
        return true;
      };

      const eligible = remainingTiles.filter(matchesSubset);
      if (eligible.length === 0 || !matchesSubset(tile)) return false;

      const targetVal =
        rule.isReversed === false
          ? Math.min(...eligible.map((t) => t.value))
          : Math.max(...eligible.map((t) => t.value));
      return tile.value === targetVal;
    }
    case 'memory_rule':
      return rule.threshold !== undefined
        ? tile.value % 2 === rule.threshold % 2
        : tile.value % 2 === 0;
  }
}

export function calculateAccuracy(
  correctSelections: number,
  incorrectSelections: number,
  missedTargets = 0
): number {
  const denom = correctSelections + incorrectSelections + missedTargets;
  if (denom <= 0) return 100;
  return Math.round((correctSelections / denom) * 1000) / 10;
}

export function calculateStandardDeviation(values: number[]): number {
  if (values.length <= 1) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / values.length;
  return Math.round(Math.sqrt(variance));
}

export interface ScoreBreakdownInput {
  mode: GameMode;
  tier: DifficultyTier;
  timeMs: number;
  targetTime3Star: number;
  correctSelections: number;
  incorrectSelections: number;
  missedTargets: number;
  ruleSwitchErrors: number;
  maxCombo: number;
  hintPenaltyTotal: number;
  isTimeExpired: boolean;
}

export function getStarThresholdForModeTier(
  mode: GameMode,
  tier: DifficultyTier
): DifficultyStarThreshold {
  const cfg = getActiveProgressionConfig();
  return cfg.starThresholds[mode][tier];
}

export function evaluateDeterministicStars(params: {
  mode: GameMode;
  tier: DifficultyTier;
  score: number;
  accuracy: number;
  timeMs: number;
  targetTime3Star: number;
  isVictory: boolean;
}): number {
  if (!params.isVictory) return 0;
  const threshold = getStarThresholdForModeTier(params.mode, params.tier);
  if (params.score < threshold.minCompletionScore) {
    return 1;
  }

  let stars = 1;
  if (
    params.score >= threshold.twoStarScore &&
    params.accuracy >= threshold.twoStarAccuracy &&
    params.timeMs <= params.targetTime3Star * 1.45
  ) {
    stars = 2;
  }
  if (
    params.score >= threshold.threeStarScore &&
    params.accuracy >= threshold.threeStarAccuracy &&
    params.timeMs <= params.targetTime3Star
  ) {
    stars = 3;
  }
  return stars;
}

export function calculateFinalScore(input: ScoreBreakdownInput): {
  score: number;
  accuracy: number;
  stars: number;
} {
  const accuracy = calculateAccuracy(
    input.correctSelections,
    input.incorrectSelections,
    input.missedTargets
  );

  if (input.isTimeExpired) {
    const partial = Math.max(
      50,
      Math.round(input.correctSelections * 35 * (accuracy / 100) - input.hintPenaltyTotal)
    );
    return { score: partial, accuracy, stars: 0 };
  }

  const tierMultiplier =
    input.tier === 'hard' ? 1.5 : input.tier === 'medium' ? 1.25 : 1.0;

  const basePoints = input.correctSelections * 85 * tierMultiplier;
  const accuracyMultiplier = 0.45 + (accuracy / 100) * 0.75; // 0.45x .. 1.20x
  const speedRatio = Math.max(
    0,
    1 - input.timeMs / Math.max(1000, input.targetTime3Star * 2.2)
  );
  const speedBonus = Math.round(speedRatio * 650 * tierMultiplier);
  const comboBonus = Math.round(input.maxCombo * 28);
  const switchPenalty = input.ruleSwitchErrors * 55;

  const rawScore =
    basePoints * accuracyMultiplier +
    speedBonus +
    comboBonus -
    switchPenalty -
    input.hintPenaltyTotal;

  const score = Math.max(100, Math.round(rawScore));

  const stars = evaluateDeterministicStars({
    mode: input.mode,
    tier: input.tier,
    score,
    accuracy,
    timeMs: input.timeMs,
    targetTime3Star: input.targetTime3Star,
    isVictory: true,
  });

  return { score, accuracy, stars };
}
