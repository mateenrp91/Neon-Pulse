import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMaxTheoreticalScore,
  sanitizeCallsign,
  validateScoreSubmission,
} from '../src/engines/edge/scoreValidation.ts';
import { generateFallbackDynamicContent } from '../src/engines/edge/dynamicContent.ts';
import { generateLevelConfig } from '../src/engines/challenge-generation/challengeGenerator.ts';
import { calculateFinalScore } from '../src/engines/scoring/scoringEngine.ts';
import {
  isEdgeApiConfigured,
  submitEdgeScore,
} from '../src/services/edge/edgeClient.ts';
import {
  handleEdgeRequest,
  resetEdgeWorkerTestState,
} from '../edge/worker.ts';
import { DifficultyTier, GameMode } from '../src/types/game.ts';

test('Edge score validation accepts valid scores and rejects tampering or PII', () => {
  const validPayload = {
    callsign: '  Nova_7  ',
    mode: 'number_rush',
    tier: 'easy',
    levelId: 4,
    score: 1850,
    accuracy: 100,
    timeMs: 9400,
    correctSelections: 16,
    wrongTaps: 0,
    ruleSwitchErrors: 0,
    maxCombo: 16,
    hintsUsed: 0,
    earnedStars: 3,
    isTimeExpired: false,
    sessionId: 'sess_test_1',
  };

  const okRes = validateScoreSubmission(validPayload);
  assert.equal(okRes.valid, true);
  assert.equal(okRes.normalized?.callsign, 'Nova_7');

  const piiRes = validateScoreSubmission({
    ...validPayload,
    email: 'player@example.com',
  });
  assert.equal(piiRes.valid, false);
  assert.equal(piiRes.code, 'PII_REJECTED');

  const impossibleFast = validateScoreSubmission({
    ...validPayload,
    timeMs: 250,
  });
  assert.equal(impossibleFast.valid, false);
  assert.equal(impossibleFast.code, 'IMPLAUSIBLE_TIME');

  const maxScore = computeMaxTheoreticalScore({
    tier: 'easy',
    correctSelections: 16,
    maxCombo: 16,
    isTimeExpired: false,
  });
  const tamperedScore = validateScoreSubmission({
    ...validPayload,
    score: maxScore + 500,
  });
  assert.equal(tamperedScore.valid, false);
  assert.equal(tamperedScore.code, 'IMPLAUSIBLE_SCORE');

  const badAcc = validateScoreSubmission({
    ...validPayload,
    accuracy: 100,
    wrongTaps: 6,
  });
  assert.equal(badAcc.valid, false);
  assert.equal(badAcc.code, 'INCONSISTENT_ACCURACY');

  const nanInput = validateScoreSubmission({
    ...validPayload,
    score: Number.NaN,
  });
  assert.equal(nanInput.valid, false);

  assert.equal(sanitizeCallsign('   <script>x</script>  '), 'Operative');
  assert.equal(sanitizeCallsign('  Runner  '), 'Runner');
});

test('ArvanCloud Edge Worker serves health, leaderboard submit/query, dedup, and dynamic content', async () => {
  resetEdgeWorkerTestState();

  const healthRes = await handleEdgeRequest(
    new Request('https://edge.local/api/health', { method: 'GET' })
  );
  assert.equal(healthRes.status, 200);
  const healthJson = (await healthRes.json()) as {
    ok: boolean;
    dbConfigured: boolean;
  };
  assert.equal(healthJson.ok, true);
  assert.equal(healthJson.dbConfigured, false);

  const submitBody = {
    callsign: 'SkyPulse',
    mode: 'color_pulse',
    tier: 'medium',
    levelId: 2,
    score: 2150,
    accuracy: 91.7,
    timeMs: 18500,
    correctSelections: 22,
    wrongTaps: 2,
    ruleSwitchErrors: 0,
    maxCombo: 11,
    hintsUsed: 0,
    earnedStars: 2,
    isTimeExpired: false,
    sessionId: 'edge-sess-1',
  };

  const postRes = await handleEdgeRequest(
    new Request('https://edge.local/api/leaderboard/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'arvan-client-ip': '198.51.100.10',
      },
      body: JSON.stringify(submitBody),
    })
  );
  assert.equal(postRes.status, 200);
  const postJson = (await postRes.json()) as {
    ok: boolean;
    status: string;
    rank: number;
  };
  assert.equal(postJson.ok, true);
  assert.equal(postJson.status, 'edge_verified');
  assert.equal(postJson.rank, 1);

  // Duplicate submission immediately rejected with 409
  const dupRes = await handleEdgeRequest(
    new Request('https://edge.local/api/leaderboard/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'arvan-client-ip': '198.51.100.10',
      },
      body: JSON.stringify(submitBody),
    })
  );
  assert.equal(dupRes.status, 409);

  // Query mode-filtered leaderboard
  const boardRes = await handleEdgeRequest(
    new Request('https://edge.local/api/leaderboard?mode=color_pulse&limit=10')
  );
  assert.equal(boardRes.status, 200);
  const boardJson = (await boardRes.json()) as {
    entries: Array<{ callsign: string; mode: string }>;
  };
  assert.equal(boardJson.entries.length, 1);
  assert.equal(boardJson.entries[0].callsign, 'SkyPulse');

  // Query weekly leaderboard endpoint and verify weekInfo.remainingMs contract
  const weeklyRes = await handleEdgeRequest(
    new Request('https://edge.local/api/leaderboards/weekly?category=overall')
  );
  assert.equal(weeklyRes.status, 200);
  const weeklyJson = (await weeklyRes.json()) as {
    weekInfo: { weekId: string; remainingMs: number };
    entries: unknown[];
  };
  assert.match(weeklyJson.weekInfo.weekId, /^\d{4}-W\d{2}$/);
  assert.equal(typeof weeklyJson.weekInfo.remainingMs, 'number');
  assert.ok(Number.isFinite(weeklyJson.weekInfo.remainingMs));
  assert.ok(weeklyJson.weekInfo.remainingMs >= 0);

  // Dynamic daily content deterministic fallback works offline
  const dynRes = await handleEdgeRequest(
    new Request('https://edge.local/api/dynamic-content?date=2026-12-03')
  );
  assert.equal(dynRes.status, 200);
  const dynJson = (await dynRes.json()) as {
    content: { seedCode: string; titleEn: string; titleFa: string };
  };
  assert.ok(dynJson.content.seedCode.startsWith('NP2-'));
  assert.ok(dynJson.content.titleEn.length > 0);
  assert.ok(dynJson.content.titleFa.length > 0);

  const localFallback = generateFallbackDynamicContent('2026-12-03', 'rule_switch', 'local_fallback');
  assert.equal(localFallback.mode, 'rule_switch');
  assert.equal(localFallback.source, 'local_fallback');
});

test('Client score calculation aligns with Edge Worker validation across all 5 modes and 3 tiers', async () => {
  resetEdgeWorkerTestState();
  const modes: GameMode[] = [
    'number_rush',
    'shadow_memory',
    'sudden_death',
    'color_pulse',
    'rule_switch',
  ];
  const tiers: DifficultyTier[] = ['easy', 'medium', 'hard'];
  const stageIds = [1, 15, 180, 360];

  for (const mode of modes) {
    for (const tier of tiers) {
      for (const id of stageIds) {
        const lvl = generateLevelConfig({ mode, tier, id });

        // 1. Peak 3-star legitimate clear
        const fastTimeMs = Math.max(800, Math.round(lvl.maxNumber * 450));
        const fastScore = calculateFinalScore({
          mode,
          tier,
          timeMs: fastTimeMs,
          targetTime3Star: lvl.targetTime3Star,
          correctSelections: lvl.maxNumber,
          incorrectSelections: 0,
          missedTargets: 0,
          ruleSwitchErrors: 0,
          maxCombo: lvl.maxNumber,
          hintPenaltyTotal: 0,
          isTimeExpired: false,
        });

        const fastCheck = validateScoreSubmission({
          callsign: 'ParityTester',
          mode,
          tier,
          levelId: id,
          score: fastScore.score,
          accuracy: fastScore.accuracy,
          timeMs: fastTimeMs,
          correctSelections: lvl.maxNumber,
          wrongTaps: 0,
          ruleSwitchErrors: 0,
          maxCombo: lvl.maxNumber,
          hintsUsed: 0,
          earnedStars: fastScore.stars,
          isTimeExpired: false,
        });
        assert.equal(
          fastCheck.valid,
          true,
          `Peak 3-star failed Edge validation for ${mode}/${tier}#${id}: ${fastCheck.code} - ${fastCheck.reason}`
        );

        // 2. Imperfect slow clear with wrong taps & hint penalty
        const slowTimeMs = Math.round(lvl.targetTime3Star * 1.9);
        const slowScore = calculateFinalScore({
          mode,
          tier,
          timeMs: slowTimeMs,
          targetTime3Star: lvl.targetTime3Star,
          correctSelections: lvl.maxNumber,
          incorrectSelections: 4,
          missedTargets: 0,
          ruleSwitchErrors: mode === 'rule_switch' ? 2 : 0,
          maxCombo: 5,
          hintPenaltyTotal: 120,
          isTimeExpired: false,
        });

        const slowCheck = validateScoreSubmission({
          callsign: 'ParityTester',
          mode,
          tier,
          levelId: id,
          score: slowScore.score,
          accuracy: slowScore.accuracy,
          timeMs: slowTimeMs,
          correctSelections: lvl.maxNumber,
          wrongTaps: 4,
          ruleSwitchErrors: mode === 'rule_switch' ? 2 : 0,
          maxCombo: 5,
          hintsUsed: 1,
          earnedStars: slowScore.stars,
          isTimeExpired: false,
        });
        assert.equal(
          slowCheck.valid,
          true,
          `Imperfect clear failed Edge validation for ${mode}/${tier}#${id}: ${slowCheck.code} - ${slowCheck.reason}`
        );

        // 3. Time-expired partial score
        const partialCorrect = Math.max(0, Math.floor(lvl.maxNumber / 2));
        const expiredScore = calculateFinalScore({
          mode,
          tier,
          timeMs: 12000,
          targetTime3Star: lvl.targetTime3Star,
          correctSelections: partialCorrect,
          incorrectSelections: 2,
          missedTargets: Math.max(1, lvl.maxNumber - partialCorrect),
          ruleSwitchErrors: 0,
          maxCombo: partialCorrect,
          hintPenaltyTotal: 0,
          isTimeExpired: true,
        });
        const expiredCheck = validateScoreSubmission({
          callsign: 'ParityTester',
          mode,
          tier,
          levelId: id,
          score: expiredScore.score,
          accuracy: expiredScore.accuracy,
          timeMs: 12000,
          correctSelections: partialCorrect,
          wrongTaps: 2,
          ruleSwitchErrors: 0,
          maxCombo: partialCorrect,
          hintsUsed: 0,
          earnedStars: expiredScore.stars,
          isTimeExpired: true,
        });
        assert.equal(
          expiredCheck.valid,
          true,
          `Time-expired partial failed Edge validation for ${mode}/${tier}#${id}: ${expiredCheck.code} - ${expiredCheck.reason}`
        );
      }
    }
  }

  // Verify unconfigured local standalone mode reports standalone fallback reason cleanly
  assert.equal(isEdgeApiConfigured(), false);
  const standaloneRes = await submitEdgeScore({
    callsign: 'SoloPlayer',
    mode: 'number_rush',
    tier: 'easy',
    levelId: 1,
    score: 1400,
    accuracy: 100,
    timeMs: 9000,
    correctSelections: 16,
    wrongTaps: 0,
    ruleSwitchErrors: 0,
    maxCombo: 16,
    hintsUsed: 0,
    earnedStars: 3,
    isTimeExpired: false,
  });
  assert.equal(standaloneRes.status, 'local_fallback');
  assert.equal(standaloneRes.configured, false);
  assert.equal(standaloneRes.fallbackReason, 'standalone');
});

