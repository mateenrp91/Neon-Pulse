import { GameMode } from '../src/types/game';
import {
  EdgeLeaderboardEntry,
  VALID_GAME_MODES,
  validateScoreSubmission,
} from '../src/engines/edge/scoreValidation';
import {
  DynamicChallengeHighlight,
  generateFallbackDynamicContent,
  sanitizeGeneratedCopy,
} from '../src/engines/edge/dynamicContent';
import { getUtcWeekInfo } from '../src/engines/leaderboard/weeklyRankingEngine';

/**
 * ArvanCloud Edge Worker / Serverless Function for Neon Pulse: Number Rush
 *
 * Endpoints:
 *   GET  /api/health
 *   GET  /api/leaderboard?mode=all|<mode>&limit=25
 *   GET  /api/leaderboards/weekly?category=overall|<mode>
 *   POST /api/leaderboard/submit
 *   POST /api/runs/submit
 *   GET  /api/dynamic-content?date=YYYY-MM-DD
 *   POST /api/challenges/daily
 *
 * Environment Variables (set cleanly in ArvanCloud Edge Dashboard, never in frontend):
 *   ARVAN_DB_URL     - HTTPS endpoint for ArvanCloud Managed Database / SQL gateway
 *   ARVAN_DB_TOKEN   - Secret bearer token for ArvanCloud Database
 *   EDGE_AI_ENDPOINT - Optional HTTPS OpenAI-compatible AIaaS endpoint
 *   EDGE_AI_API_KEY  - Optional AIaaS secret API key
 *   EDGE_AI_MODEL    - Optional model identifier (default: gpt-4o-mini)
 *   ALLOWED_ORIGIN   - Optional CORS origin override (default: *)
 */
export interface EdgeEnv {
  ARVAN_DB_URL?: string;
  ARVAN_DB_TOKEN?: string;
  EDGE_AI_ENDPOINT?: string;
  EDGE_AI_API_KEY?: string;
  EDGE_AI_MODEL?: string;
  ALLOWED_ORIGIN?: string;
}

const MAX_BODY_BYTES = 8192;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_SUBMISSIONS = 12;
const DEDUP_WINDOW_MS = 10_000;
const MAX_MEMORY_ENTRIES = 250;

// Bounded Edge-worker instance memory stores (ephemeral fallback & abuse guard)
const memoryLeaderboard: EdgeLeaderboardEntry[] = [];
const rateBuckets = new Map<string, number[]>();
const dedupFingerprints = new Map<string, number>();
const aiContentCache = new Map<
  string,
  { expiresAt: number; data: DynamicChallengeHighlight }
>();

function isSafeHttpsUrl(raw?: string): raw is string {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function buildCorsHeaders(env: EdgeEnv, isMutation = false): HeadersInit {
  const origin = env.ALLOWED_ORIGIN?.trim() || '*';
  return {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': isMutation ? 'no-store' : 'public, max-age=120',
  };
}

function jsonResponse(
  payload: unknown,
  status: number,
  env: EdgeEnv,
  isMutation = false,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...buildCorsHeaders(env, isMutation),
      ...(extraHeaders ?? {}),
    },
  });
}

function getClientFingerprint(request: Request, sessionId: string): string {
  const cfIp =
    request.headers.get('arvan-client-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('cf-connecting-ip') ??
    'edge-client';
  // Lightweight non-reversible hash so raw IPs are never stored in memory keys
  let hash = 2166136261;
  const raw = `${cfIp}:${sessionId}`;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `k_${(hash >>> 0).toString(36)}`;
}

function checkRateLimit(clientKey: string, now: number): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const existing = (rateBuckets.get(clientKey) ?? []).filter(
    (ts) => now - ts < RATE_WINDOW_MS
  );
  if (existing.length >= RATE_MAX_SUBMISSIONS) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000)
    );
    rateBuckets.set(clientKey, existing);
    return { allowed: false, retryAfterSec };
  }
  existing.push(now);
  rateBuckets.set(clientKey, existing);
  if (rateBuckets.size > 2000) {
    const firstKey = rateBuckets.keys().next().value;
    if (firstKey) rateBuckets.delete(firstKey);
  }
  return { allowed: true, retryAfterSec: 0 };
}

function checkDuplicateSubmission(fingerprint: string, now: number): boolean {
  const prevTs = dedupFingerprints.get(fingerprint);
  if (prevTs !== undefined && now - prevTs < DEDUP_WINDOW_MS) {
    return true;
  }
  dedupFingerprints.set(fingerprint, now);
  if (dedupFingerprints.size > 2000) {
    const firstKey = dedupFingerprints.keys().next().value;
    if (firstKey) dedupFingerprints.delete(firstKey);
  }
  return false;
}

async function queryArvanDbLeaderboard(
  env: EdgeEnv,
  modeFilter: 'all' | GameMode,
  limit: number
): Promise<EdgeLeaderboardEntry[] | null> {
  if (!isSafeHttpsUrl(env.ARVAN_DB_URL) || !env.ARVAN_DB_TOKEN) {
    return null;
  }

  try {
    const baseUrl = env.ARVAN_DB_URL.replace(/\/+$/, '');
    const queryUrl = new URL(`${baseUrl}/leaderboard`);
    if (modeFilter !== 'all') {
      queryUrl.searchParams.set('mode', modeFilter);
    }
    queryUrl.searchParams.set('limit', String(limit));

    const res = await fetch(queryUrl.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${env.ARVAN_DB_TOKEN}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as { entries?: unknown[] };
    if (!Array.isArray(data?.entries)) return null;

    return data.entries
      .filter((item): item is EdgeLeaderboardEntry => {
        if (!item || typeof item !== 'object') return false;
        const r = item as Record<string, unknown>;
        return (
          typeof r.id === 'string' &&
          typeof r.callsign === 'string' &&
          typeof r.score === 'number' &&
          typeof r.mode === 'string' &&
          VALID_GAME_MODES.includes(r.mode as GameMode)
        );
      })
      .slice(0, limit);
  } catch {
    return null;
  }
}

async function insertArvanDbEntry(
  env: EdgeEnv,
  entry: EdgeLeaderboardEntry
): Promise<{ stored: boolean; rank?: number }> {
  if (!isSafeHttpsUrl(env.ARVAN_DB_URL) || !env.ARVAN_DB_TOKEN) {
    return { stored: false };
  }

  try {
    const baseUrl = env.ARVAN_DB_URL.replace(/\/+$/, '');
    const res = await fetch(`${baseUrl}/leaderboard`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.ARVAN_DB_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: entry.id,
        callsign: entry.callsign,
        mode: entry.mode,
        tier: entry.tier,
        levelId: entry.levelId,
        score: entry.score,
        accuracy: entry.accuracy,
        timeMs: entry.timeMs,
        stars: entry.stars,
        verified: true,
        createdAt: entry.createdAt,
      }),
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) return { stored: false };
    const data = (await res.json()) as { rank?: unknown };
    return {
      stored: true,
      rank: typeof data?.rank === 'number' ? data.rank : undefined,
    };
  } catch {
    return { stored: false };
  }
}

async function generateEdgeAiSpotlight(
  env: EdgeEnv,
  dateStr: string,
  preferredMode?: GameMode
): Promise<DynamicChallengeHighlight> {
  const base = generateFallbackDynamicContent(
    dateStr,
    preferredMode,
    'edge_fallback'
  );
  if (!isSafeHttpsUrl(env.EDGE_AI_ENDPOINT) || !env.EDGE_AI_API_KEY) {
    return base;
  }

  const cacheKey = `${dateStr}:${preferredMode ?? 'auto'}`;
  const cached = aiContentCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  try {
    const res = await fetch(env.EDGE_AI_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.EDGE_AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.EDGE_AI_MODEL || 'gpt-4o-mini',
        temperature: 0.7,
        max_tokens: 240,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You generate concise, uplifting, zero-violence arcade puzzle daily challenge copy for a clean focus & speed game ("Neon Pulse"). Output strict JSON with keys: titleEn, titleFa, twistEn, twistFa, focusTipEn, focusTipFa. Never include HTML, URLs, ads, politics, or sensitive content.',
          },
          {
            role: 'user',
            content: `Date: ${dateStr}, Mode: ${base.mode}, Shape: ${base.layoutShape}, Tier: ${base.tier}.`,
          },
        ],
      }),
      signal: AbortSignal.timeout(3500),
    });

    if (!res.ok) return base;
    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawJson = payload?.choices?.[0]?.message?.content;
    if (!rawJson) return base;

    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const titleEn = sanitizeGeneratedCopy(parsed.titleEn, 48) || base.titleEn;
    const titleFa = sanitizeGeneratedCopy(parsed.titleFa, 60) || base.titleFa;
    const twistEn = sanitizeGeneratedCopy(parsed.twistEn, 110) || base.twistEn;
    const twistFa = sanitizeGeneratedCopy(parsed.twistFa, 120) || base.twistFa;
    const focusTipEn =
      sanitizeGeneratedCopy(parsed.focusTipEn, 110) || base.focusTipEn;
    const focusTipFa =
      sanitizeGeneratedCopy(parsed.focusTipFa, 120) || base.focusTipFa;

    const enriched: DynamicChallengeHighlight = {
      ...base,
      titleEn,
      titleFa,
      twistEn,
      twistFa,
      focusTipEn,
      focusTipFa,
      source: 'edge_ai',
    };

    aiContentCache.set(cacheKey, {
      expiresAt: Date.now() + 60 * 60 * 1000,
      data: enriched,
    });
    return enriched;
  } catch {
    return base;
  }
}

export async function handleEdgeRequest(
  request: Request,
  env: EdgeEnv = {}
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(env, true),
    });
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'GET' && path === '/api/health') {
    return jsonResponse(
      {
        ok: true,
        service: 'neon-pulse-edge',
        timestamp: new Date().toISOString(),
        dbConfigured:
          isSafeHttpsUrl(env.ARVAN_DB_URL) && Boolean(env.ARVAN_DB_TOKEN),
        aiConfigured:
          isSafeHttpsUrl(env.EDGE_AI_ENDPOINT) && Boolean(env.EDGE_AI_API_KEY),
      },
      200,
      env,
      true
    );
  }

  if (
    request.method === 'GET' &&
    (path === '/api/leaderboard' || path === '/api/leaderboards/weekly')
  ) {
    const rawMode =
      url.searchParams.get('mode') ??
      url.searchParams.get('category') ??
      'all';
    const normalizedMode = rawMode === 'overall' ? 'all' : rawMode;
    const modeFilter: 'all' | GameMode = VALID_GAME_MODES.includes(
      normalizedMode as GameMode
    )
      ? (normalizedMode as GameMode)
      : 'all';
    const rawLimit = Number(url.searchParams.get('limit') ?? 25);
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(50, Math.round(rawLimit)))
      : 25;

    const dbEntries = await queryArvanDbLeaderboard(env, modeFilter, limit);
    const resolvedSource = dbEntries !== null ? 'arvan_db' : 'edge_memory';
    const entries =
      dbEntries ??
      memoryLeaderboard
        .filter((e) => modeFilter === 'all' || e.mode === modeFilter)
        .sort((a, b) => b.score - a.score || a.timeMs - b.timeMs)
        .slice(0, limit);

    if (path === '/api/leaderboards/weekly') {
      const weekInfo = getUtcWeekInfo();
      const anonPlayerId = url.searchParams.get('anonPlayerId') ?? '';
      const mapped = entries.map((e, idx) => ({
        rank: idx + 1,
        anonPlayerId: e.id,
        displayName: e.callsign,
        avatar: 'futuristic',
        score: e.score,
        timeMs: e.timeMs,
        accuracy: e.accuracy,
        isCurrentPlayer: Boolean(anonPlayerId && e.id === anonPlayerId),
      }));
      return jsonResponse(
        {
          ok: true,
          source: resolvedSource,
          weekInfo,
          selectedWeekId: weekInfo.weekId,
          availableWeeks: [weekInfo.weekId],
          entries: mapped,
          totalParticipants: mapped.length,
          currentPlayerRank: mapped.find((m) => m.isCurrentPlayer) ?? null,
          updatedAt: new Date().toISOString(),
        },
        200,
        env,
        true
      );
    }

    return jsonResponse(
      {
        ok: true,
        source: resolvedSource,
        entries,
        updatedAt: new Date().toISOString(),
      },
      200,
      env,
      true
    );
  }

  if (
    request.method === 'POST' &&
    (path === '/api/leaderboard/submit' || path === '/api/runs/submit')
  ) {
    const contentLength = Number(request.headers.get('content-length') ?? 0);
    if (contentLength > MAX_BODY_BYTES) {
      return jsonResponse(
        { ok: false, status: 'rejected', code: 'PAYLOAD_TOO_LARGE' },
        413,
        env,
        true
      );
    }

    let rawText = '';
    try {
      rawText = await request.text();
    } catch {
      return jsonResponse(
        { ok: false, status: 'rejected', code: 'INVALID_BODY' },
        400,
        env,
        true
      );
    }

    if (rawText.length > MAX_BODY_BYTES) {
      return jsonResponse(
        { ok: false, status: 'rejected', code: 'PAYLOAD_TOO_LARGE' },
        413,
        env,
        true
      );
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawText);
    } catch {
      return jsonResponse(
        { ok: false, status: 'rejected', code: 'INVALID_JSON' },
        400,
        env,
        true
      );
    }

    let normalizedCandidate: unknown = parsedBody;
    if (
      parsedBody &&
      typeof parsedBody === 'object' &&
      'run' in parsedBody &&
      (parsedBody as Record<string, unknown>).run &&
      typeof (parsedBody as Record<string, unknown>).run === 'object'
    ) {
      const outer = parsedBody as Record<string, unknown>;
      const inner = outer.run as Record<string, unknown>;
      normalizedCandidate = {
        callsign: outer.displayName ?? outer.callsign ?? 'Operative',
        mode: inner.mode,
        tier: inner.tier,
        levelId: inner.stageNumber ?? inner.levelId,
        score: inner.score,
        accuracy: inner.accuracy,
        timeMs: inner.timeMs,
        correctSelections: inner.correctSelections,
        wrongTaps: inner.wrongTaps ?? 0,
        ruleSwitchErrors: inner.ruleSwitchErrors ?? 0,
        maxCombo: inner.maxCombo ?? 0,
        hintsUsed: inner.hintsUsed ?? 0,
        earnedStars: inner.starsEarned ?? inner.earnedStars ?? 0,
        isTimeExpired: inner.isVictory === false,
        sessionId:
          typeof inner.sessionNonce === 'string'
            ? inner.sessionNonce
            : typeof outer.anonPlayerId === 'string'
              ? outer.anonPlayerId
              : undefined,
      };
    }

    const validation = validateScoreSubmission(normalizedCandidate);
    if (!validation.valid || !validation.normalized) {
      return jsonResponse(
        {
          ok: false,
          accepted: false,
          duplicate: false,
          validationStatus: 'rejected',
          reasonCodes: [validation.code ?? 'INVALID_PAYLOAD'],
          status: 'rejected',
          code: validation.code ?? 'INVALID_PAYLOAD',
          reason: validation.reason ?? 'Score validation failed.',
        },
        422,
        env,
        true
      );
    }

    const norm = validation.normalized;
    const now = Date.now();
    const clientKey = getClientFingerprint(request, norm.sessionId);

    const rate = checkRateLimit(clientKey, now);
    if (!rate.allowed) {
      return jsonResponse(
        {
          ok: false,
          accepted: false,
          status: 'rejected',
          code: 'RATE_LIMITED',
          reason: 'Too many score submissions. Please wait briefly.',
        },
        429,
        env,
        true,
        { 'Retry-After': String(rate.retryAfterSec) }
      );
    }

    const dedupKey = `${clientKey}:${norm.mode}:${norm.tier}:${norm.levelId}:${norm.score}:${norm.timeMs}`;
    if (checkDuplicateSubmission(dedupKey, now)) {
      return jsonResponse(
        {
          ok: false,
          accepted: false,
          duplicate: true,
          status: 'rejected',
          code: 'DUPLICATE_SUBMISSION',
          reason: 'Duplicate score submission detected.',
        },
        409,
        env,
        true
      );
    }

    const weekId = getUtcWeekInfo(new Date(now)).weekId;
    const entry: EdgeLeaderboardEntry = {
      id: `edge-${now}-${Math.random().toString(36).slice(2, 7)}`,
      callsign: norm.callsign,
      mode: norm.mode,
      tier: norm.tier,
      levelId: norm.levelId,
      score: norm.score,
      accuracy: norm.accuracy,
      timeMs: norm.timeMs,
      stars: norm.earnedStars,
      verified: true,
      createdAt: new Date(now).toISOString(),
    };

    const dbInsert = await insertArvanDbEntry(env, entry);
    if (dbInsert.stored) {
      return jsonResponse(
        {
          ok: true,
          accepted: true,
          duplicate: false,
          validationStatus: 'valid',
          reasonCodes: [],
          weekId,
          status: 'edge_verified',
          storage: 'arvan_db',
          entry,
          rank: dbInsert.rank ?? null,
        },
        200,
        env,
        true
      );
    }

    memoryLeaderboard.push(entry);
    memoryLeaderboard.sort((a, b) => b.score - a.score || a.timeMs - b.timeMs);
    if (memoryLeaderboard.length > MAX_MEMORY_ENTRIES) {
      memoryLeaderboard.length = MAX_MEMORY_ENTRIES;
    }
    const rank = memoryLeaderboard.findIndex((e) => e.id === entry.id) + 1;

    return jsonResponse(
      {
        ok: true,
        accepted: true,
        duplicate: false,
        validationStatus: 'valid',
        reasonCodes: [],
        weekId,
        status: 'edge_verified',
        storage: 'edge_memory',
        entry,
        rank: rank > 0 ? rank : null,
      },
      200,
      env,
      true
    );
  }

  if (request.method === 'GET' && path === '/api/dynamic-content') {
    const dateParam =
      url.searchParams.get('date') ?? new Date().toISOString().split('T')[0];
    const modeParam = url.searchParams.get('mode');
    const validMode = VALID_GAME_MODES.includes(modeParam as GameMode)
      ? (modeParam as GameMode)
      : undefined;

    const content = await generateEdgeAiSpotlight(env, dateParam, validMode);
    return jsonResponse(
      {
        ok: true,
        content,
      },
      200,
      env,
      false
    );
  }

  if (request.method === 'POST' && path === '/api/challenges/daily') {
    let bodyObj: Record<string, unknown> = {};
    try {
      const text = await request.text();
      if (text && text.length <= MAX_BODY_BYTES) {
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === 'object') {
          bodyObj = parsed as Record<string, unknown>;
        }
      }
    } catch {
      bodyObj = {};
    }

    const modeParam = bodyObj.mode;
    const validMode = VALID_GAME_MODES.includes(modeParam as GameMode)
      ? (modeParam as GameMode)
      : undefined;
    const dateStr =
      typeof bodyObj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(bodyObj.date)
        ? bodyObj.date
        : new Date().toISOString().split('T')[0];

    const challenge = await generateEdgeAiSpotlight(env, dateStr, validMode);
    return jsonResponse(
      {
        ok: true,
        challenge,
      },
      200,
      env,
      true
    );
  }

  return jsonResponse({ ok: false, error: 'Not Found' }, 404, env, true);
}

export function resetEdgeWorkerTestState(): void {
  memoryLeaderboard.length = 0;
  rateBuckets.clear();
  dedupFingerprints.clear();
  aiContentCache.clear();
}

export default {
  fetch: handleEdgeRequest,
};
