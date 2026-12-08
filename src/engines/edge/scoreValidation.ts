import { DifficultyTier, GameMode } from '../../types/game';
import { calculateAccuracy } from '../scoring/scoringEngine';

export const VALID_GAME_MODES: readonly GameMode[] = [
  'number_rush',
  'shadow_memory',
  'sudden_death',
  'color_pulse',
  'rule_switch',
] as const;

export const VALID_TIERS: readonly DifficultyTier[] = [
  'easy',
  'medium',
  'hard',
] as const;

const DISALLOWED_PII_KEYS = new Set([
  'email',
  'mail',
  'phone',
  'phonenumber',
  'mobile',
  'address',
  'street',
  'password',
  'passcode',
  'secret',
  'token',
  'auth',
  'ssn',
  'nationalid',
  'ip',
  'ipaddress',
  'birthdate',
  'dob',
  'fullname',
  'lastname',
  'firstname',
]);

const UNSAFE_TERMS = [
  'http://',
  'https://',
  'www.',
  'script',
  'onerror',
  'onload',
  'eval(',
  'drop table',
  'select *',
];

export type EdgeVerificationStatus =
  | 'edge_verified'
  | 'local_fallback'
  | 'rejected';

export interface ScoreSubmissionPayload {
  callsign: string;
  mode: GameMode;
  tier: DifficultyTier;
  levelId: number;
  score: number;
  accuracy: number;
  timeMs: number;
  correctSelections: number;
  wrongTaps: number;
  ruleSwitchErrors: number;
  maxCombo: number;
  hintsUsed: number;
  earnedStars: number;
  isTimeExpired: boolean;
  sessionId?: string;
}

export interface EdgeLeaderboardEntry {
  id: string;
  callsign: string;
  mode: GameMode;
  tier: DifficultyTier;
  levelId: number;
  score: number;
  accuracy: number;
  timeMs: number;
  stars: number;
  verified: boolean;
  createdAt: string;
}

export interface NormalizedScoreSubmission {
  callsign: string;
  mode: GameMode;
  tier: DifficultyTier;
  levelId: number;
  score: number;
  accuracy: number;
  timeMs: number;
  correctSelections: number;
  wrongTaps: number;
  ruleSwitchErrors: number;
  maxCombo: number;
  hintsUsed: number;
  earnedStars: number;
  isTimeExpired: boolean;
  sessionId: string;
}

export interface ScoreValidationResult {
  valid: boolean;
  code?:
    | 'INVALID_PAYLOAD'
    | 'PII_REJECTED'
    | 'INVALID_MODE'
    | 'INVALID_TIER'
    | 'INVALID_BOUNDS'
    | 'IMPLAUSIBLE_TIME'
    | 'IMPLAUSIBLE_SCORE'
    | 'INCONSISTENT_ACCURACY';
  reason?: string;
  normalized?: NormalizedScoreSubmission;
}

export function sanitizeCallsign(raw: unknown): string {
  if (typeof raw !== 'string') return 'Operative';
  const cleaned = raw
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 20);
  if (cleaned.length === 0) return 'Operative';
  const lower = cleaned.toLowerCase();
  if (UNSAFE_TERMS.some((term) => lower.includes(term))) {
    return 'Operative';
  }
  return cleaned;
}

export function hasDisallowedPiiFields(rawObj: Record<string, unknown>): boolean {
  for (const key of Object.keys(rawObj)) {
    if (DISALLOWED_PII_KEYS.has(key.toLowerCase())) {
      return true;
    }
  }
  return false;
}

export function getModeTileBounds(
  mode: GameMode,
  tier: DifficultyTier
): { minTiles: number; maxTiles: number } {
  if (mode === 'shadow_memory') {
    if (tier === 'easy') return { minTiles: 8, maxTiles: 8 };
    if (tier === 'medium') return { minTiles: 9, maxTiles: 9 };
    return { minTiles: 12, maxTiles: 12 };
  }
  if (mode === 'color_pulse' || mode === 'rule_switch') {
    if (tier === 'easy') return { minTiles: 16, maxTiles: 16 };
    if (tier === 'medium') return { minTiles: 20, maxTiles: 24 };
    return { minTiles: 25, maxTiles: 30 };
  }
  if (tier === 'easy') return { minTiles: 16, maxTiles: 16 };
  if (tier === 'medium') return { minTiles: 20, maxTiles: 25 };
  return { minTiles: 28, maxTiles: 36 };
}

export function computeMaxTheoreticalScore(params: {
  tier: DifficultyTier;
  correctSelections: number;
  maxCombo: number;
  isTimeExpired: boolean;
}): number {
  if (params.isTimeExpired) {
    return Math.max(100, params.correctSelections * 35 + 80);
  }
  const tierMultiplier =
    params.tier === 'hard' ? 1.5 : params.tier === 'medium' ? 1.25 : 1.0;
  const maxBasePoints = params.correctSelections * 85 * tierMultiplier * 1.2;
  const maxSpeedBonus = Math.round(650 * tierMultiplier);
  const maxComboBonus = Math.round(params.maxCombo * 28);
  return Math.ceil(maxBasePoints + maxSpeedBonus + maxComboBonus + 50);
}

export function validateScoreSubmission(raw: unknown): ScoreValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      code: 'INVALID_PAYLOAD',
      reason: 'Submission payload must be a JSON object.',
    };
  }

  const obj = raw as Record<string, unknown>;
  if (hasDisallowedPiiFields(obj)) {
    return {
      valid: false,
      code: 'PII_REJECTED',
      reason: 'Personal identifying fields are not permitted.',
    };
  }

  const mode = obj.mode;
  if (
    typeof mode !== 'string' ||
    !VALID_GAME_MODES.includes(mode as GameMode)
  ) {
    return {
      valid: false,
      code: 'INVALID_MODE',
      reason: 'Unsupported game mode.',
    };
  }

  const tier = obj.tier;
  if (
    typeof tier !== 'string' ||
    !VALID_TIERS.includes(tier as DifficultyTier)
  ) {
    return {
      valid: false,
      code: 'INVALID_TIER',
      reason: 'Unsupported difficulty tier.',
    };
  }

  const levelId = Number(obj.levelId);
  const score = Number(obj.score);
  const accuracy = Number(obj.accuracy);
  const timeMs = Number(obj.timeMs);
  const correctSelections = Number(obj.correctSelections);
  const wrongTaps = Number(obj.wrongTaps ?? 0);
  const ruleSwitchErrors = Number(obj.ruleSwitchErrors ?? 0);
  const maxCombo = Number(obj.maxCombo ?? 0);
  const hintsUsed = Number(obj.hintsUsed ?? 0);
  const earnedStars = Number(obj.earnedStars ?? 0);
  const isTimeExpired = Boolean(obj.isTimeExpired);

  const numericChecks = [
    levelId,
    score,
    accuracy,
    timeMs,
    correctSelections,
    wrongTaps,
    ruleSwitchErrors,
    maxCombo,
    hintsUsed,
    earnedStars,
  ];
  if (numericChecks.some((v) => !Number.isFinite(v))) {
    return {
      valid: false,
      code: 'INVALID_BOUNDS',
      reason: 'Numeric metrics must be finite values.',
    };
  }

  if (
    !Number.isInteger(levelId) ||
    levelId < 1 ||
    levelId > 360 ||
    !Number.isInteger(correctSelections) ||
    correctSelections < 0 ||
    wrongTaps < 0 ||
    wrongTaps > 250 ||
    ruleSwitchErrors < 0 ||
    ruleSwitchErrors > 250 ||
    maxCombo < 0 ||
    maxCombo > correctSelections ||
    hintsUsed < 0 ||
    hintsUsed > 40 ||
    !Number.isInteger(earnedStars) ||
    earnedStars < 0 ||
    earnedStars > 3 ||
    score < 0 ||
    score > 50000 ||
    accuracy < 0 ||
    accuracy > 100 ||
    timeMs < 100 ||
    timeMs > 3_600_000
  ) {
    return {
      valid: false,
      code: 'INVALID_BOUNDS',
      reason: 'Gameplay metrics fall outside allowed bounds.',
    };
  }

  const typedMode = mode as GameMode;
  const typedTier = tier as DifficultyTier;
  const { minTiles, maxTiles } = getModeTileBounds(typedMode, typedTier);

  if (correctSelections > maxTiles) {
    return {
      valid: false,
      code: 'INVALID_BOUNDS',
      reason: 'Correct selection count exceeds stage tile count.',
    };
  }

  if (!isTimeExpired && correctSelections < minTiles) {
    return {
      valid: false,
      code: 'INVALID_BOUNDS',
      reason: 'Completed stages must clear all stage tiles.',
    };
  }

  if (!isTimeExpired) {
    const minPlausibleTimeMs = Math.max(450, correctSelections * 65);
    if (timeMs < minPlausibleTimeMs) {
      return {
        valid: false,
        code: 'IMPLAUSIBLE_TIME',
        reason: 'Completion time falls below minimum human plausibility floor.',
      };
    }

    const expectedAccuracy = calculateAccuracy(
      correctSelections,
      wrongTaps,
      0
    );
    if (Math.abs(accuracy - expectedAccuracy) > 1.5) {
      return {
        valid: false,
        code: 'INCONSISTENT_ACCURACY',
        reason: 'Reported accuracy does not match tap breakdown.',
      };
    }
  } else if (earnedStars !== 0) {
    return {
      valid: false,
      code: 'INVALID_BOUNDS',
      reason: 'Expired stages cannot award completion stars.',
    };
  }

  const maxAllowedScore = computeMaxTheoreticalScore({
    tier: typedTier,
    correctSelections,
    maxCombo,
    isTimeExpired,
  });

  if (score > maxAllowedScore) {
    return {
      valid: false,
      code: 'IMPLAUSIBLE_SCORE',
      reason: 'Score exceeds theoretical maximum for this stage.',
    };
  }

  const sessionRaw =
    typeof obj.sessionId === 'string'
      ? obj.sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
      : '';

  return {
    valid: true,
    normalized: {
      callsign: sanitizeCallsign(obj.callsign),
      mode: typedMode,
      tier: typedTier,
      levelId,
      score: Math.round(score),
      accuracy: Math.round(accuracy * 10) / 10,
      timeMs: Math.round(timeMs),
      correctSelections,
      wrongTaps: Math.round(wrongTaps),
      ruleSwitchErrors: Math.round(ruleSwitchErrors),
      maxCombo: Math.round(maxCombo),
      hintsUsed: Math.round(hintsUsed),
      earnedStars,
      isTimeExpired,
      sessionId: sessionRaw || 'anon-session',
    },
  };
}
