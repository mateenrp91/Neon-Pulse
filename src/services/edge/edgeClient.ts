import {
  DynamicChallengeHighlight,
  generateFallbackDynamicContent,
} from '../../engines/edge/dynamicContent';
import {
  EdgeLeaderboardEntry,
  EdgeVerificationStatus,
  ScoreSubmissionPayload,
} from '../../engines/edge/scoreValidation';
import { GameMode, LeaderboardEntry } from '../../types/game';

export interface EdgeLeaderboardResponse {
  online: false;
  configured: false;
  source: 'local_fallback';
  fallbackReason: 'standalone';
  entries: EdgeLeaderboardEntry[];
  updatedAt: string;
}

export interface EdgeScoreSubmitResult {
  status: EdgeVerificationStatus;
  configured: false;
  fallbackReason: 'standalone';
  rank: number | null;
  reason: string;
}

const ANON_SESSION_KEY = 'neon_pulse_anon_edge_session_v1';

/** Online leaderboard services are intentionally disabled in this standalone build. */
export function isEdgeApiConfigured(): boolean {
  return false;
}

export function getOrCreateAnonSessionId(): string {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const existing = window.sessionStorage.getItem(ANON_SESSION_KEY);
      if (existing) return existing;
      const fresh = `np_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem(ANON_SESSION_KEY, fresh);
      return fresh;
    }
  } catch {
    // Storage may be unavailable in private or restricted browser contexts.
  }
  return `np_mem_${Date.now().toString(36)}`;
}

export function mapLocalEntriesToEdgeFormat(
  localEntries: LeaderboardEntry[],
  modeFilter: 'all' | GameMode,
  limit = 25
): EdgeLeaderboardEntry[] {
  return localEntries
    .filter((entry) => modeFilter === 'all' || entry.mode === modeFilter)
    .sort((a, b) => b.score - a.score || a.timeMs - b.timeMs)
    .slice(0, Math.max(1, limit))
    .map((entry) => ({
      id: entry.id,
      callsign: entry.name,
      mode: entry.mode,
      tier: entry.tier,
      levelId: entry.levelId,
      score: entry.score,
      accuracy: entry.accuracy,
      timeMs: entry.timeMs,
      stars: entry.stars,
      verified: Boolean(entry.edgeVerified),
      createdAt: entry.date,
    }));
}

export async function fetchEdgeLeaderboard(
  modeFilter: 'all' | GameMode,
  limit = 25,
  localFallbackEntries: LeaderboardEntry[] = []
): Promise<EdgeLeaderboardResponse> {
  return {
    online: false,
    configured: false,
    source: 'local_fallback',
    fallbackReason: 'standalone',
    entries: mapLocalEntriesToEdgeFormat(localFallbackEntries, modeFilter, limit),
    updatedAt: new Date().toISOString(),
  };
}

export async function submitEdgeScore(
  _payload: ScoreSubmissionPayload
): Promise<EdgeScoreSubmitResult> {
  return {
    status: 'local_fallback',
    configured: false,
    fallbackReason: 'standalone',
    rank: null,
    reason: 'Standalone mode: your score remains on this device.',
  };
}

export async function fetchDynamicEdgeContent(
  dateStr: string,
  preferredMode?: GameMode
): Promise<DynamicChallengeHighlight> {
  return generateFallbackDynamicContent(dateStr, preferredMode, 'local_fallback');
}

export async function requestDailyEdgeChallenge(
  mode: GameMode | undefined,
  dateStr: string
): Promise<DynamicChallengeHighlight> {
  return generateFallbackDynamicContent(dateStr, mode, 'local_fallback');
}
