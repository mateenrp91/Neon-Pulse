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
  online: boolean;
  configured: boolean;
  source: 'arvan_db' | 'edge_memory' | 'local_fallback';
  fallbackReason?: 'standalone' | 'offline';
  entries: EdgeLeaderboardEntry[];
  updatedAt: string;
}

export interface EdgeScoreSubmitResult {
  status: EdgeVerificationStatus;
  configured: boolean;
  fallbackReason?: 'standalone' | 'offline';
  rank: number | null;
  reason?: string;
}

const ANON_SESSION_KEY = 'neon_pulse_anon_edge_session_v1';

function getEdgeBaseUrl(): string {
  try {
    const metaEnv = (
      import.meta as unknown as { env?: Record<string, string | undefined> }
    )?.env;
    const raw = metaEnv?.VITE_EDGE_API_URL?.trim() ?? '';
    return raw.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function isEdgeApiConfigured(): boolean {
  return Boolean(getEdgeBaseUrl());
}

function buildApiUrl(path: string): string {
  const base = getEdgeBaseUrl();
  return base ? `${base}${path}` : path;
}

export function getOrCreateAnonSessionId(): string {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const existing = window.sessionStorage.getItem(ANON_SESSION_KEY);
      if (existing) return existing;
      const fresh = `np_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      window.sessionStorage.setItem(ANON_SESSION_KEY, fresh);
      return fresh;
    }
  } catch {
    // Ignore restricted storage contexts
  }
  return `np_mem_${Date.now().toString(36)}`;
}

async function fetchJsonSafely<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 2600
): Promise<T | null> {
  if (typeof fetch !== 'function') return null;

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller !== null
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const res = await fetch(url, {
      ...init,
      signal: controller?.signal,
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return null;
    }
    const data = (await res.json()) as T;
    if (!res.ok) {
      return data;
    }
    return data;
  } catch {
    return null;
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

export function mapLocalEntriesToEdgeFormat(
  localEntries: LeaderboardEntry[],
  modeFilter: 'all' | GameMode,
  limit = 25
): EdgeLeaderboardEntry[] {
  return localEntries
    .filter((e) => modeFilter === 'all' || e.mode === modeFilter)
    .sort((a, b) => b.score - a.score || a.timeMs - b.timeMs)
    .slice(0, limit)
    .map((e) => ({
      id: e.id,
      callsign: e.name,
      mode: e.mode,
      tier: e.tier,
      levelId: e.levelId,
      score: e.score,
      accuracy: e.accuracy,
      timeMs: e.timeMs,
      stars: e.stars,
      verified: Boolean(e.edgeVerified),
      createdAt: e.date,
    }));
}

export async function fetchEdgeLeaderboard(
  modeFilter: 'all' | GameMode,
  limit = 25,
  localFallbackEntries: LeaderboardEntry[] = []
): Promise<EdgeLeaderboardResponse> {
  const configured = isEdgeApiConfigured();
  const params = new URLSearchParams({
    mode: modeFilter,
    limit: String(limit),
  });
  const url = buildApiUrl(`/api/leaderboard?${params.toString()}`);
  const data = await fetchJsonSafely<{
    ok?: boolean;
    source?: 'arvan_db' | 'edge_memory';
    entries?: EdgeLeaderboardEntry[];
    updatedAt?: string;
  }>(url, { method: 'GET' });

  if (data?.ok && Array.isArray(data.entries)) {
    return {
      online: true,
      configured: true,
      source: data.source ?? 'edge_memory',
      entries: data.entries,
      updatedAt: data.updatedAt ?? new Date().toISOString(),
    };
  }

  return {
    online: false,
    configured,
    source: 'local_fallback',
    fallbackReason: configured ? 'offline' : 'standalone',
    entries: mapLocalEntriesToEdgeFormat(localFallbackEntries, modeFilter, limit),
    updatedAt: new Date().toISOString(),
  };
}

export async function submitEdgeScore(
  payload: ScoreSubmissionPayload
): Promise<EdgeScoreSubmitResult> {
  const configured = isEdgeApiConfigured();
  const url = buildApiUrl('/api/leaderboard/submit');
  const enrichedPayload: ScoreSubmissionPayload = {
    ...payload,
    sessionId: payload.sessionId ?? getOrCreateAnonSessionId(),
  };

  const data = await fetchJsonSafely<{
    ok?: boolean;
    status?: EdgeVerificationStatus;
    rank?: number | null;
    reason?: string;
  }>(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(enrichedPayload),
    },
    3200
  );

  if (!data) {
    return {
      status: 'local_fallback',
      configured,
      fallbackReason: configured ? 'offline' : 'standalone',
      rank: null,
      reason: configured
        ? 'Edge server unreachable — saved locally (ready to sync).'
        : 'Saved locally in Standalone Mode.',
    };
  }

  if (data.ok && data.status === 'edge_verified') {
    return {
      status: 'edge_verified',
      configured: true,
      rank: typeof data.rank === 'number' ? data.rank : null,
    };
  }

  if (data.status === 'rejected') {
    return {
      status: 'rejected',
      configured: true,
      rank: null,
      reason: data.reason,
    };
  }

  return {
    status: 'local_fallback',
    configured,
    fallbackReason: configured ? 'offline' : 'standalone',
    rank: null,
  };
}

export async function fetchDynamicEdgeContent(
  dateStr: string,
  preferredMode?: GameMode
): Promise<DynamicChallengeHighlight> {
  const params = new URLSearchParams({ date: dateStr });
  if (preferredMode) {
    params.set('mode', preferredMode);
  }
  const url = buildApiUrl(`/api/dynamic-content?${params.toString()}`);

  const data = await fetchJsonSafely<{
    ok?: boolean;
    content?: DynamicChallengeHighlight;
  }>(url, { method: 'GET' });

  if (data?.ok && data.content && data.content.titleEn) {
    return data.content;
  }

  return generateFallbackDynamicContent(
    dateStr,
    preferredMode,
    'local_fallback'
  );
}

export async function requestDailyEdgeChallenge(
  mode: GameMode | undefined,
  dateStr: string
): Promise<DynamicChallengeHighlight> {
  const url = buildApiUrl('/api/challenges/daily');
  const data = await fetchJsonSafely<{
    ok?: boolean;
    challenge?: DynamicChallengeHighlight;
  }>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, date: dateStr }),
  });

  if (data?.ok && data.challenge && data.challenge.titleEn) {
    return data.challenge;
  }

  return generateFallbackDynamicContent(dateStr, mode, 'local_fallback');
}
