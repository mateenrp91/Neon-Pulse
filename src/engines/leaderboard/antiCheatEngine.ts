import type { DifficultyTier, GameMode } from '../../types/game.ts';
import { calculateAccuracy } from '../scoring/scoringEngine.ts';

export interface RunSubmissionPayload {
  sessionNonce: string;
  mode: GameMode;
  tier: DifficultyTier;
  stageNumber: number;
  score: number;
  timeMs: number;
  accuracy: number;
  correctSelections: number;
  wrongTaps: number;
  missedTargets: number;
  ruleSwitchErrors: number;
  maxCombo: number;
  hintsUsed: number;
  starsEarned: number;
  isVictory: boolean;
  isDaily?: boolean;
  usedContinueAd?: boolean;
  retryCount?: number;
}

export interface RunValidationResult {
  status: 'valid' | 'flagged' | 'rejected';
  reasonCodes: string[];
  sanitizedScore: number;
  sanitizedStars: number;
}

const VALID_MODES: readonly GameMode[] = [
  'number_rush',
  'shadow_memory',
  'sudden_death',
  'color_pulse',
  'rule_switch',
];

const VALID_TIERS: readonly DifficultyTier[] = ['easy', 'medium', 'hard'];

const MAX_TILES_BY_MODE_TIER: Record<GameMode, Record<DifficultyTier, number>> = {
  number_rush: { easy: 16, medium: 25, hard: 36 },
  shadow_memory: { easy: 8, medium: 9, hard: 12 },
  sudden_death: { easy: 16, medium: 25, hard: 36 },
  color_pulse: { easy: 16, medium: 25, hard: 30 },
  rule_switch: { easy: 16, medium: 25, hard: 30 },
};

/**
 * Validates game run payloads server-side for plausibility, mathematical consistency,
 * reaction-speed physical bounds, and anti-cheat anomaly flagging.
 */
export function validateRunSubmission(
  payload: RunSubmissionPayload
): RunValidationResult {
  const reasonCodes: string[] = [];

  if (!payload.sessionNonce || payload.sessionNonce.trim().length < 6) {
    return {
      status: 'rejected',
      reasonCodes: ['MISSING_SESSION_NONCE'],
      sanitizedScore: 0,
      sanitizedStars: 0,
    };
  }

  if (!VALID_MODES.includes(payload.mode) || !VALID_TIERS.includes(payload.tier)) {
    return {
      status: 'rejected',
      reasonCodes: ['INVALID_MODE_OR_TIER'],
      sanitizedScore: 0,
      sanitizedStars: 0,
    };
  }

  if (
    !Number.isFinite(payload.stageNumber) ||
    payload.stageNumber < 1 ||
    payload.stageNumber > 360
  ) {
    return {
      status: 'rejected',
      reasonCodes: ['INVALID_STAGE_NUMBER'],
      sanitizedScore: 0,
      sanitizedStars: 0,
    };
  }

  if (
    !Number.isFinite(payload.score) ||
    payload.score < 0 ||
    !Number.isFinite(payload.timeMs) ||
    payload.timeMs < 100 ||
    payload.correctSelections < 0 ||
    payload.wrongTaps < 0 ||
    payload.missedTargets < 0 ||
    payload.ruleSwitchErrors < 0
  ) {
    return {
      status: 'rejected',
      reasonCodes: ['NEGATIVE_OR_NAN_METRICS'],
      sanitizedScore: 0,
      sanitizedStars: 0,
    };
  }

  const maxTiles = MAX_TILES_BY_MODE_TIER[payload.mode][payload.tier];
  if (payload.correctSelections > maxTiles + 2) {
    return {
      status: 'rejected',
      reasonCodes: ['EXCESSIVE_CORRECT_SELECTIONS'],
      sanitizedScore: 0,
      sanitizedStars: 0,
    };
  }

  // Consistency check on accuracy
  const expectedAccuracy = calculateAccuracy(
    payload.correctSelections,
    payload.wrongTaps,
    payload.missedTargets
  );
  if (Math.abs(payload.accuracy - expectedAccuracy) > 2.5) {
    reasonCodes.push('ACCURACY_MISMATCH');
  }

  // Reaction speed plausibility check (minimum physical human tap duration ~95ms per target, <130ms flagged)
  const minHumanMs = Math.max(400, payload.correctSelections * 95);
  const suspectFastMs = Math.max(600, payload.correctSelections * 130);

  if (payload.isVictory && payload.correctSelections >= 4 && payload.timeMs < minHumanMs) {
    return {
      status: 'rejected',
      reasonCodes: ['IMPOSSIBLE_COMPLETION_SPEED'],
      sanitizedScore: 0,
      sanitizedStars: 0,
    };
  }

  const tierMult = payload.tier === 'hard' ? 1.5 : payload.tier === 'medium' ? 1.25 : 1.0;
  // Theoretical max ceiling with headroom
  const theoreticalMaxScore = Math.round(
    (maxTiles * 85 * tierMult * 1.25 + 650 * tierMult + maxTiles * 30) * 1.25
  );

  if (payload.score > theoreticalMaxScore) {
    return {
      status: 'rejected',
      reasonCodes: ['SCORE_EXCEEDS_THEORETICAL_MAX'],
      sanitizedScore: 0,
      sanitizedStars: 0,
    };
  }

  // Victory with continued ad must NOT grant stars artificially above 1★ if ad-saved or keep server-clamped stars 0..3
  const clampedStars = payload.isVictory
    ? Math.max(1, Math.min(3, Math.round(payload.starsEarned)))
    : 0;

  if (payload.isVictory && payload.correctSelections >= 4 && payload.timeMs < suspectFastMs) {
    reasonCodes.push('SUSPICIOUS_FAST_CLEAR');
  }
  if (reasonCodes.length > 0) {
    return {
      status: 'flagged',
      reasonCodes,
      sanitizedScore: Math.round(payload.score),
      sanitizedStars: clampedStars,
    };
  }

  return {
    status: 'valid',
    reasonCodes: [],
    sanitizedScore: Math.round(payload.score),
    sanitizedStars: clampedStars,
  };
}
