import type { GameMode } from '../../types/game.ts';

export const ALL_GAME_MODES: readonly GameMode[] = [
  'number_rush',
  'shadow_memory',
  'sudden_death',
  'color_pulse',
  'rule_switch',
];

export interface UtcWeekInfo {
  weekId: string;
  year: number;
  weekNumber: number;
  periodStartIso: string;
  periodEndIso: string;
  remainingMs: number;
}

/**
 * Computes exact ISO-8601 UTC weekly boundary (Monday 00:00:00.000Z to Sunday 23:59:59.999Z)
 * so weekly rankings and resets match deterministically across all clients and the PostgreSQL server.
 */
export function getUtcWeekInfo(nowInput: Date | number = Date.now()): UtcWeekInfo {
  const now = nowInput instanceof Date ? new Date(nowInput.getTime()) : new Date(nowInput);
  // Copy in UTC
  const d = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  // ISO day of week (Mon=1 .. Sun=7)
  const isoDay = d.getUTCDay() || 7;
  // Monday of current ISO week
  const weekStart = new Date(d.getTime());
  weekStart.setUTCDate(d.getUTCDate() - (isoDay - 1));
  weekStart.setUTCHours(0, 0, 0, 0);

  // Sunday end of current ISO week
  const weekEnd = new Date(weekStart.getTime());
  weekEnd.setUTCDate(weekStart.getUTCDate() + 6);
  weekEnd.setUTCHours(23, 59, 59, 999);

  // Thursday of ISO week determines ISO year and week number
  const thursday = new Date(weekStart.getTime());
  thursday.setUTCDate(weekStart.getUTCDate() + 3);
  const isoYear = thursday.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const diffDays = Math.floor((thursday.getTime() - yearStart.getTime()) / 86400000);
  const weekNumber = Math.floor(diffDays / 7) + 1;

  const weekId = `${isoYear}-W${String(weekNumber).padStart(2, '0')}`;
  const remainingMs = Math.max(0, weekEnd.getTime() - now.getTime());

  return {
    weekId,
    year: isoYear,
    weekNumber,
    periodStartIso: weekStart.toISOString(),
    periodEndIso: weekEnd.toISOString(),
    remainingMs,
  };
}

export function getPreviousUtcWeekId(nowInput: Date | number = Date.now()): string {
  const current = getUtcWeekInfo(nowInput);
  const prevRef = new Date(new Date(current.periodStartIso).getTime() - 24 * 3600 * 1000);
  return getUtcWeekInfo(prevRef).weekId;
}

/**
 * Mode benchmark ceilings used to normalize raw scores cleanly across all 5 distinct modes (0..1000).
 */
export const MODE_SCORE_BENCHMARKS: Record<GameMode, number> = {
  number_rush: 5200,
  shadow_memory: 2600,
  sudden_death: 5600,
  color_pulse: 4800,
  rule_switch: 4800,
};

export function normalizeModeWeeklyScore(
  mode: GameMode,
  rawScore: number,
  weekTopScoreInMode?: number
): number {
  const safeScore = Math.max(0, rawScore);
  const denom = Math.max(
    MODE_SCORE_BENCHMARKS[mode] ?? 4500,
    weekTopScoreInMode ?? 0
  );
  return Math.min(1000, Math.round((safeScore / denom) * 10000) / 10);
}

/**
 * Transparent Overall Weekly Ranking Formula:
 * Sums each player's normalized mode scores (0..1000 per mode) divided by 5,
 * plus a +25 participation consistency bonus per distinct mode played this week.
 */
export function computeOverallWeeklyScore(
  modeScores: Partial<Record<GameMode, number>>
): {
  overallScore: number;
  modesPlayedCount: number;
  breakdown: Record<GameMode, number>;
} {
  const breakdown: Record<GameMode, number> = {
    number_rush: 0,
    shadow_memory: 0,
    sudden_death: 0,
    color_pulse: 0,
    rule_switch: 0,
  };

  let sum = 0;
  let modesPlayedCount = 0;
  for (const mode of ALL_GAME_MODES) {
    const val = Math.max(0, modeScores[mode] ?? 0);
    breakdown[mode] = val;
    if (val > 0) {
      sum += val;
      modesPlayedCount += 1;
    }
  }

  const normalizedAvg = sum / ALL_GAME_MODES.length;
  const consistencyBonus = modesPlayedCount * 25;
  return {
    overallScore: Math.round(normalizedAvg + consistencyBonus),
    modesPlayedCount,
    breakdown,
  };
}
