import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { createServer as createViteServer } from 'vite';
import {
  checkDatabaseHealth,
  claimServerRewardTransaction,
  deletePlayerAccountAndData,
  getActiveProgressionConfig,
  getAdminAnalyticsOverview,
  getFlaggedRunsForAdmin,
  getWeeklyLeaderboardData,
  ingestAnalyticsBatch,
  linkGuestToFirebaseAccount,
  reviewFlaggedRun,
  saveProgressionConfig,
  submitValidatedRun,
  syncPlayerProfile,
} from './src/db/repository.ts';
import {
  type AuthenticatedRequest,
  optionalAuth,
  requireAdmin,
  requireFirebaseAuth,
  validateAuthEnvironment,
} from './src/middleware/auth.ts';
import { isDatabaseConfigured } from './src/db/index.ts';
import { DEFAULT_PROGRESSION_CONFIG } from './src/engines/progression/stageGroupEngine.ts';
import { getUtcWeekInfo } from './src/engines/leaderboard/weeklyRankingEngine.ts';
import type { GameMode, ProgressionConfigData, RewardedAdPlacement } from './src/types/game.ts';

const PORT = Number(process.env.PORT || 3000);

const VALID_AD_PLACEMENTS = new Set<RewardedAdPlacement>([
  'success_pulse_points',
  'failure_continue',
  'extra_daily_attempt',
  'hint_tokens',
  'post_round_xp',
  'neon_boost',
]);

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return false;
  if (
    origin.startsWith('http://localhost') ||
    origin.startsWith('https://localhost') ||
    origin.startsWith('http://127.0.0.1') ||
    origin.startsWith('capacitor://localhost') ||
    origin.includes('.run.app')
  ) {
    return true;
  }
  const extraOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return extraOrigins.includes(origin);
}

async function bootstrap() {
  validateAuthEnvironment();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  const generalApiLimiter = rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again shortly.' },
  });

  const writeApiLimiter = rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Write rate limit exceeded, please slow down.' },
  });

  // Security headers + Capacitor / configurable CORS origins
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const origin = req.headers.origin;
    if (isOriginAllowed(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin!);
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.use('/api', generalApiLimiter);

  app.get('/api/health', async (_req, res) => {
    if (!isDatabaseConfigured) {
      res.json({ ok: true, db: 'mock', utcWeek: getUtcWeekInfo() });
      return;
    }
    try {
      await checkDatabaseHealth();
      res.json({ ok: true, db: 'connected', utcWeek: getUtcWeekInfo() });
    } catch (err) {
      console.error('GET /api/health DB probe failed:', err);
      res.status(503).json({
        ok: false,
        db: 'disconnected',
        error: 'Database health check failed',
      });
    }
  });

  app.get('/api/config/progression', async (_req, res) => {
    if (!isDatabaseConfigured) {
      res.json(DEFAULT_PROGRESSION_CONFIG);
      return;
    }
    try {
      const cfg = await getActiveProgressionConfig();
      res.json(cfg);
    } catch (err) {
      console.error('GET /api/config/progression error:', err);
      res.status(500).json({ error: 'Failed to load progression config' });
    }
  });

  app.post('/api/profile/sync', writeApiLimiter, optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body;
      if (!body || typeof body.anonPlayerId !== 'string' || body.anonPlayerId.trim().length < 6) {
        res.status(400).json({ error: 'Valid anonPlayerId is required' });
        return;
      }
      if (!isDatabaseConfigured) {
        res.json({
          profile: {
            ...body,
            uid: req.user?.uid ?? null,
            syncVersion: (Number(body.syncVersion) || 1) + 1,
          },
          levelProgress: body.levelProgress ?? {},
          weeklyRankHistory: [],
        });
        return;
      }
      const result = await syncPlayerProfile(body, req.user?.uid);
      res.json(result);
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN_LINKED_PROFILE') {
        res.status(403).json({ error: 'Authentication required to access this linked profile' });
        return;
      }
      console.error('POST /api/profile/sync error:', err);
      res.status(500).json({ error: 'Failed to sync player profile' });
    }
  });

  app.post('/api/profile/link', writeApiLimiter, requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || `${uid}@firebase.local`;
      const body = req.body;
      if (!body || typeof body.anonPlayerId !== 'string' || body.anonPlayerId.trim().length < 6) {
        res.status(400).json({ error: 'Valid anonPlayerId payload is required' });
        return;
      }
      if (!isDatabaseConfigured) {
        res.json({
          profile: {
            ...body,
            uid,
            syncVersion: (Number(body.syncVersion) || 1) + 1,
          },
          levelProgress: body.levelProgress ?? {},
          weeklyRankHistory: [],
          linkedEmail: email,
          role: req.userRole ?? 'player',
        });
        return;
      }
      const merged = await linkGuestToFirebaseAccount(uid, email, body);
      res.json({
        ...merged,
        linkedEmail: email,
        role: req.userRole ?? 'player',
      });
    } catch (err) {
      console.error('POST /api/profile/link error:', err);
      res.status(500).json({ error: 'Failed to link cloud account' });
    }
  });

  app.get('/api/auth/me', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
    res.json({
      uid: req.user!.uid,
      email: req.user!.email ?? null,
      role: req.userRole ?? 'player',
    });
  });

  app.delete('/api/profile', writeApiLimiter, optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const rawAnon =
        typeof req.body?.anonPlayerId === 'string'
          ? req.body.anonPlayerId.trim()
          : typeof req.query.anonPlayerId === 'string'
            ? req.query.anonPlayerId.trim()
            : undefined;
      const anonPlayerId = rawAnon && rawAnon.length >= 6 ? rawAnon : undefined;

      if (!req.user?.uid && !anonPlayerId) {
        res.status(400).json({ error: 'Valid anonPlayerId or authentication required' });
        return;
      }

      if (!isDatabaseConfigured) {
        res.json({ deleted: true });
        return;
      }

      await deletePlayerAccountAndData({
        uid: req.user?.uid,
        anonPlayerId,
      });
      res.json({ deleted: true });
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN_LINKED_PROFILE') {
        res.status(403).json({ error: 'Google Sign-In required to delete a linked profile' });
        return;
      }
      console.error('DELETE /api/profile error:', err);
      res.status(500).json({ error: 'Failed to delete player data' });
    }
  });

  app.post(['/api/runs/submit', '/api/leaderboard/submit'], writeApiLimiter, optionalAuth, async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      let anonPlayerId = typeof body.anonPlayerId === 'string' ? body.anonPlayerId.trim() : '';
      const displayName =
        typeof body.displayName === 'string'
          ? body.displayName
          : typeof body.callsign === 'string'
            ? body.callsign
            : 'بازیکن';
      const avatar = typeof body.avatar === 'string' ? body.avatar : 'futuristic';
      let run = body.run as Parameters<typeof submitValidatedRun>[0]['run'] | undefined;

      if (!run && typeof body.mode === 'string' && typeof body.score === 'number') {
        anonPlayerId =
          anonPlayerId ||
          (typeof body.sessionId === 'string' && body.sessionId.trim().length >= 6
            ? body.sessionId.trim()
            : `edge-${Date.now()}`);
        run = {
          sessionNonce:
            typeof body.sessionId === 'string' && body.sessionId.trim()
              ? body.sessionId.trim()
              : `edge-${Date.now()}`,
          mode: body.mode as GameMode,
          tier: body.tier as 'easy' | 'medium' | 'hard',
          stageNumber: Number(body.levelId ?? body.stageNumber ?? 1),
          score: Number(body.score),
          starsEarned: Number(body.earnedStars ?? body.starsEarned ?? 0),
          timeMs: Number(body.timeMs ?? 0),
          accuracy: Number(body.accuracy ?? 0),
          wrongTaps: Number(body.wrongTaps ?? 0),
          correctSelections: Number(body.correctSelections ?? 0),
          missedTargets: Number(body.missedTargets ?? 0),
          ruleSwitchErrors: Number(body.ruleSwitchErrors ?? 0),
          maxCombo: Number(body.maxCombo ?? 0),
          hintsUsed: Number(body.hintsUsed ?? 0),
          isVictory: body.isTimeExpired !== true,
          isDaily: false,
        };
      }

      if (!anonPlayerId || anonPlayerId.length < 6 || !run) {
        res.status(400).json({ error: 'Invalid run payload' });
        return;
      }
      if (!isDatabaseConfigured) {
        res.json({
          accepted: true,
          duplicate: false,
          validationStatus: 'valid',
          reasonCodes: [],
          weekId: getUtcWeekInfo().weekId,
          ok: true,
          status: 'edge_verified',
        });
        return;
      }
      const result = await submitValidatedRun({
        anonPlayerId,
        displayName,
        avatar,
        run,
      });
      if (result.validationStatus === 'rejected') {
        res.status(422).json({
          ...result,
          ok: false,
          status: 'rejected',
          reason: result.reasonCodes?.[0] ?? 'Validation rejected',
        });
        return;
      }
      res.json({
        ...result,
        ok: true,
        status: 'edge_verified',
      });
    } catch (err) {
      console.error('POST /api/runs/submit error:', err);
      res.status(500).json({ error: 'Failed to process game run' });
    }
  });

  app.post('/api/rewards/claim', writeApiLimiter, optionalAuth, async (req, res) => {
    try {
      const { anonPlayerId, transactionId, placement, stageNumber, mode } = req.body ?? {};
      if (
        typeof anonPlayerId !== 'string' ||
        anonPlayerId.trim().length < 6 ||
        typeof transactionId !== 'string' ||
        transactionId.trim().length < 6 ||
        typeof placement !== 'string' ||
        !VALID_AD_PLACEMENTS.has(placement as RewardedAdPlacement)
      ) {
        res.status(400).json({ error: 'Invalid or missing reward claim fields' });
        return;
      }

      if (
        stageNumber !== undefined &&
        (!Number.isInteger(stageNumber) || stageNumber < 1 || stageNumber > 360)
      ) {
        res.status(400).json({ error: 'Invalid stageNumber' });
        return;
      }

      if (!isDatabaseConfigured) {
        const pulseDelta = placement === 'success_pulse_points' ? 50 : 0;
        res.json({
          accepted: true,
          reasonCode: 'REWARD_GRANTED_MOCK',
          pulsePointsDelta: pulseDelta,
          pulsePoints: pulseDelta,
        });
        return;
      }

      const outcome = await claimServerRewardTransaction({
        anonPlayerId: anonPlayerId.trim(),
        transactionId: transactionId.trim(),
        placement,
        stageNumber,
        mode: typeof mode === 'string' ? mode.slice(0, 32) : undefined,
      });
      res.json(outcome);
    } catch (err) {
      console.error('POST /api/rewards/claim error:', err);
      res.status(500).json({ error: 'Failed to verify reward transaction' });
    }
  });

  app.get(['/api/leaderboards/weekly', '/api/leaderboard'], async (req, res) => {
    try {
      const rawCat = String(req.query.category || req.query.mode || 'overall');
      const categoryParam = rawCat === 'all' ? 'overall' : rawCat;
      const validCategories = new Set([
        'overall',
        'number_rush',
        'shadow_memory',
        'sudden_death',
        'color_pulse',
        'rule_switch',
      ]);
      const category = (
        validCategories.has(categoryParam) ? categoryParam : 'overall'
      ) as 'overall' | GameMode;
      const weekId =
        typeof req.query.weekId === 'string' && req.query.weekId.trim()
          ? req.query.weekId.trim()
          : undefined;
      const anonPlayerId =
        typeof req.query.anonPlayerId === 'string' ? req.query.anonPlayerId.trim() : undefined;

      if (!isDatabaseConfigured) {
        const currentWeek = getUtcWeekInfo();
        res.json({
          weekInfo: currentWeek,
          selectedWeekId: weekId || currentWeek.weekId,
          availableWeeks: [currentWeek.weekId],
          entries: [],
          totalParticipants: 0,
          currentPlayerRank: null,
          ok: true,
          source: 'in_memory_mock',
          updatedAt: new Date().toISOString(),
        });
        return;
      }

      const data = await getWeeklyLeaderboardData({ category, weekId, anonPlayerId });
      res.json({
        ...data,
        ok: true,
        source: 'postgres_db',
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('GET /api/leaderboards/weekly error:', err);
      res.status(500).json({ error: 'Failed to load weekly leaderboard' });
    }
  });

  app.post('/api/analytics/batch', writeApiLimiter, async (req, res) => {
    try {
      const events = Array.isArray(req.body?.events) ? req.body.events : [];
      if (events.length === 0) {
        res.json({ accepted: 0 });
        return;
      }
      if (!isDatabaseConfigured) {
        res.json({ accepted: events.length });
        return;
      }
      const outcome = await ingestAnalyticsBatch(events);
      res.json(outcome);
    } catch (err) {
      console.error('POST /api/analytics/batch error:', err);
      res.status(500).json({ error: 'Failed to ingest analytics' });
    }
  });

  // Administrator Dashboard Protected Endpoints
  app.get(
    '/api/admin/analytics',
    requireFirebaseAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const days = req.query.days ? Number(req.query.days) : 30;
        const mode = typeof req.query.mode === 'string' ? req.query.mode : 'all';
        const tier = typeof req.query.tier === 'string' ? req.query.tier : 'all';
        const data = await getAdminAnalyticsOverview({ days, mode, tier });
        res.json(data);
      } catch (err) {
        console.error('GET /api/admin/analytics error:', err);
        res.status(500).json({ error: 'Failed to fetch admin analytics' });
      }
    }
  );

  app.get(
    '/api/admin/flagged-runs',
    requireFirebaseAuth,
    requireAdmin,
    async (_req, res) => {
      try {
        const runs = await getFlaggedRunsForAdmin();
        res.json({ runs });
      } catch (err) {
        console.error('GET /api/admin/flagged-runs error:', err);
        res.status(500).json({ error: 'Failed to fetch flagged runs' });
      }
    }
  );

  app.post(
    '/api/admin/flagged-runs/:id/review',
    requireFirebaseAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res) => {
      try {
        const id = Number(req.params.id);
        const action = req.body?.action === 'approve' ? 'approve' : 'reject';
        if (!Number.isFinite(id) || id <= 0) {
          res.status(400).json({ error: 'Invalid session ID' });
          return;
        }
        const updated = await reviewFlaggedRun(
          id,
          action,
          req.user?.email || req.user?.uid || 'admin'
        );
        res.json({ updated });
      } catch (err) {
        console.error('POST /api/admin/flagged-runs/:id/review error:', err);
        res.status(500).json({ error: 'Failed to review flagged run' });
      }
    }
  );

  app.put(
    '/api/admin/config/progression',
    requireFirebaseAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res) => {
      try {
        const cfg = req.body as ProgressionConfigData;
        if (!cfg || !Array.isArray(cfg.groupRules) || !cfg.starThresholds) {
          res.status(400).json({ error: 'Invalid progression config body' });
          return;
        }
        const saved = await saveProgressionConfig(
          cfg,
          req.user?.email || req.user?.uid || 'admin'
        );
        res.json(saved);
      } catch (err) {
        console.error('PUT /api/admin/config/progression error:', err);
        res.status(500).json({ error: 'Failed to update progression config' });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Neon Pulse server running on port ${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
