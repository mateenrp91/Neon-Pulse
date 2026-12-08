import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createFreshSave,
  getTodayDateString,
  migrateAndValidateSave,
} from '../src/services/storage/migration.ts';
import {
  consumeRetryTicket,
  grantPulsePoints,
  markModeTutorialSeen,
  recordCompletedSession,
} from '../src/services/storage/storageService.ts';
import {
  DEFAULT_PROGRESSION_CONFIG,
  evaluateGroupUnlock,
  isStageAccessible,
} from '../src/engines/progression/stageGroupEngine.ts';
import { calculateFinalScore } from '../src/engines/scoring/scoringEngine.ts';
import { generateLevelConfig } from '../src/engines/challenge-generation/challengeGenerator.ts';
import {
  computeOverallWeeklyScore,
  getPreviousUtcWeekId,
  getUtcWeekInfo,
  normalizeModeWeeklyScore,
} from '../src/engines/leaderboard/weeklyRankingEngine.ts';
import { validateRunSubmission } from '../src/engines/leaderboard/antiCheatEngine.ts';
import { validateAndApplyRewardTransaction } from '../src/engines/ads/rewardedAdEngine.ts';
import { mergeServerSyncIntoSave } from '../src/services/sync/cloudSyncService.ts';
import {
  analyticsClient,
  stripAnalyticsPii,
} from '../src/services/analytics/analyticsClient.ts';
import { TRANSLATIONS } from '../src/utils/i18n.ts';

function collectKeyPaths(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeyPaths(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

test('Guest UUID persistence and profile defaults are preserved across migrations', () => {
  const fresh = createFreshSave();
  assert.ok(fresh.profile.anonPlayerId.length >= 16);
  assert.equal(fresh.retryTickets, 3);
  assert.equal(fresh.pulsePoints, 0);
  assert.equal(fresh.seenModeTutorials.number_rush, false);

  const migrated = migrateAndValidateSave(fresh);
  assert.equal(migrated.profile.anonPlayerId, fresh.profile.anonPlayerId);

  const afterTutorial = markModeTutorialSeen(fresh, 'color_pulse');
  assert.equal(afterTutorial.seenModeTutorials.color_pulse, true);
  assert.equal(afterTutorial.seenModeTutorials.number_rush, false);

  const legacyRecoveryGuest = migrateAndValidateSave({
    profile: { accountMode: 'recovery', linkedUid: null },
  });
  assert.equal(legacyRecoveryGuest.profile.accountMode, 'guest');

  const legacyRecoveryLinked = migrateAndValidateSave({
    profile: { accountMode: 'recovery', linkedUid: 'firebase-uid-9' },
  });
  assert.equal(legacyRecoveryLinked.profile.accountMode, 'linked');
});

test('Cloud sync merge stays monotonic without duplicating stage stars or XP', () => {
  const local = createFreshSave();
  local.profile.xp = 420;
  local.totalStars = 12;
  local.levelProgress['number_rush:easy:1'] = {
    stars: 2,
    bestScore: 1400,
    bestTime: 18000,
    bestAccuracy: 88,
    completed: true,
    attempts: 2,
    peakVelocity: 1.5,
  };

  const merged = mergeServerSyncIntoSave(local, {
    profile: {
      anonPlayerId: local.profile.anonPlayerId,
      uid: 'firebase-uid-1',
      displayName: 'نئون‌باز',
      avatar: 'sentinel',
      avatarConfig: local.profile.avatarConfig,
      xp: 310, // older lower XP on server should NOT overwrite higher local XP
      playerLevel: 3,
      totalStars: 9,
      retryTickets: 5,
      pulsePoints: 100,
      totalWins: 8,
      totalFailures: 1,
      oneStarWins: 1,
      twoStarWins: 3,
      threeStarWins: 4,
      unlockedModes: local.unlockedModes,
      unlockedStages: {
        ...local.unlockedLevels,
        number_rush: { easy: 6, medium: 2, hard: 1 },
      },
      seenModeTutorials: { ...local.seenModeTutorials, number_rush: true },
      preferences: {},
      syncVersion: local.syncVersion + 2,
    },
    levelProgress: {
      'number_rush:easy:1': {
        stars: 3,
        bestScore: 1900,
        bestTime: 15000,
        bestAccuracy: 96,
        completed: true,
        attempts: 3,
        peakVelocity: 1.8,
      },
    },
    weeklyRankHistory: [
      {
        weekId: '2026-W48',
        category: 'overall',
        rankPosition: 4,
        scoreValue: 680,
        periodStartIso: '2026-11-23T00:00:00.000Z',
        periodEndIso: '2026-11-29T23:59:59.999Z',
      },
    ],
    linkedEmail: null,
  });

  assert.equal(merged.profile.xp, 420);
  assert.equal(merged.pulsePoints, 100);
  assert.equal(merged.retryTickets, 5);
  assert.equal(merged.unlockedLevels.number_rush.easy, 6);
  assert.equal(merged.seenModeTutorials.number_rush, true);
  assert.equal(merged.levelProgress['number_rush:easy:1'].stars, 3);
  assert.equal(merged.weeklyRankHistory.length, 1);

  const onboardedLocal = {
    ...createFreshSave(),
    hasCompletedFirstRunOnboarding: true,
  };
  const zeroRemoteMerged = mergeServerSyncIntoSave(onboardedLocal, {
    profile: {
      anonPlayerId: onboardedLocal.profile.anonPlayerId,
      uid: null,
      displayName: 'بازیکن',
      avatar: 'futuristic',
      avatarConfig: onboardedLocal.profile.avatarConfig,
      xp: 0,
      playerLevel: 1,
      totalStars: 0,
      retryTickets: 3,
      pulsePoints: 0,
      totalWins: 0,
      totalFailures: 1,
      oneStarWins: 0,
      twoStarWins: 0,
      threeStarWins: 0,
      unlockedModes: onboardedLocal.unlockedModes,
      unlockedStages: onboardedLocal.unlockedLevels,
      seenModeTutorials: onboardedLocal.seenModeTutorials,
      preferences: {},
      syncVersion: onboardedLocal.syncVersion + 1,
    },
    levelProgress: {},
    weeklyRankHistory: [],
  });
  assert.equal(zeroRemoteMerged.hasCompletedFirstRunOnboarding, true);
});

test('20-stage group dual Star+XP unlock gates work and never re-lock completed stages', () => {
  const g0 = evaluateGroupUnlock(0, 0, 0, DEFAULT_PROGRESSION_CONFIG);
  assert.equal(g0.unlocked, true);

  const g1Locked = evaluateGroupUnlock(1, 5, 100, DEFAULT_PROGRESSION_CONFIG);
  assert.equal(g1Locked.unlocked, false);
  assert.ok(g1Locked.missingStars > 0);
  assert.ok(g1Locked.missingXp > 0);

  const reqStars = DEFAULT_PROGRESSION_CONFIG.groupRules[1].requiredStars;
  const reqXp = DEFAULT_PROGRESSION_CONFIG.groupRules[1].requiredXp;

  // Missing XP alone still blocks group 2
  const starsOnly = evaluateGroupUnlock(1, reqStars, 0, DEFAULT_PROGRESSION_CONFIG);
  assert.equal(starsOnly.unlocked, false);

  // Meeting both unlocks group 2
  const bothMet = evaluateGroupUnlock(1, reqStars, reqXp, DEFAULT_PROGRESSION_CONFIG);
  assert.equal(bothMet.unlocked, true);

  // Stage 21 blocked even if stage 20 finished sequentially when stars/XP insufficient
  const blocked21 = isStageAccessible({
    stageNumber: 21,
    maxSequentialUnlocked: 21,
    totalStars: 5,
    totalXp: 100,
    alreadyCompleted: false,
  });
  assert.equal(blocked21.accessible, false);

  // Completed stage in group 2 never re-locks even if requirements are unmet later
  const completed21 = isStageAccessible({
    stageNumber: 21,
    maxSequentialUnlocked: 22,
    totalStars: 0,
    totalXp: 0,
    alreadyCompleted: true,
  });
  assert.equal(completed21.accessible, true);
});

test('Deterministic 3-star scoring and duplicate stage replay XP/star guard work accurately', () => {
  const res1Star = calculateFinalScore({
    mode: 'number_rush',
    tier: 'easy',
    timeMs: 42000,
    targetTime3Star: 20000,
    correctSelections: 16,
    incorrectSelections: 4,
    missedTargets: 0,
    ruleSwitchErrors: 0,
    maxCombo: 4,
    hintPenaltyTotal: 50,
    isTimeExpired: false,
  });
  assert.equal(res1Star.stars, 1);

  const base = createFreshSave();
  base.missions = [];
  const cfg = generateLevelConfig({ mode: 'number_rush', tier: 'easy', id: 1 });
  const winPayload = {
    level: cfg,
    isDaily: false,
    timeMs: 12000,
    wrongTaps: 0,
    correctSelections: cfg.maxNumber,
    missedTargets: 0,
    ruleSwitchErrors: 0,
    accuracy: 100,
    avgResponseMs: 500,
    responseVariabilityMs: 25,
    combo: cfg.maxNumber,
    maxCombo: cfg.maxNumber,
    earnedStars: 3,
    score: 2600,
    xpEarned: 0,
    isNewBest: true,
    isTimeExpired: false,
    peakVelocity: 2.0,
    avgVelocity: 1.7,
    hintsUsed: 0,
    completedObjectives: cfg.maxNumber,
    totalObjectives: cfg.maxNumber,
  };

  const first = recordCompletedSession(base, winPayload);
  const firstXpDelta = first.enrichedResult.xpEarned;
  assert.equal(first.nextSave.totalStars, 3);

  // Replaying same 3-star stage yields 0 extra stars and capped replay XP (not full duplicate award)
  const replay = recordCompletedSession(first.nextSave, winPayload);
  assert.equal(replay.nextSave.totalStars, 3);
  assert.equal(replay.enrichedResult.isDuplicateReplay, true);
  assert.ok(replay.enrichedResult.xpEarned < firstXpDelta);
  assert.equal(replay.enrichedResult.xpEarned, 0);
});

test('Retry tickets & Failure/Success rewarded ads preserve XP/stars and apply economy cleanly', () => {
  const base = createFreshSave();
  base.profile.xp = 500;
  base.totalStars = 15;

  const t1 = consumeRetryTicket(base);
  assert.equal(t1.ok, true);
  assert.equal(t1.nextSave.retryTickets, 2);
  assert.equal(t1.nextSave.profile.xp, 500);
  assert.equal(t1.nextSave.totalStars, 15);

  // Direct Pulse Points grant never alters stars or XP
  const pulsed = grantPulsePoints(t1.nextSave, 50);
  assert.equal(pulsed.pulsePoints, 50);
  assert.equal(pulsed.totalStars, 15);
  assert.equal(pulsed.profile.xp, 500);

  const now = Date.now();
  const today = getTodayDateString(new Date(now));

  // Victory ad grants +50 Pulse Points (never modifies stars)
  const winAd = validateAndApplyRewardTransaction(
    pulsed,
    {
      status: 'completed',
      placement: 'success_pulse_points',
      transactionId: 'tx-pulse-50',
      providerName: 'test',
    },
    { nowMs: now, today }
  );
  assert.equal(winAd.accepted, true);
  assert.equal(winAd.nextSave.pulsePoints, 100);
  assert.equal(winAd.nextSave.totalStars, 15);

  // Failure continue ad grants resume without adding free stars or XP
  const failContAd = validateAndApplyRewardTransaction(
    winAd.nextSave,
    {
      status: 'completed',
      placement: 'failure_continue',
      transactionId: 'tx-cont-1',
      providerName: 'test',
    },
    { nowMs: now + 35000, today }
  );
  assert.equal(failContAd.accepted, true);
  assert.equal(failContAd.nextSave.totalStars, 15);
  assert.equal(failContAd.nextSave.profile.xp, 500);
});

test('Weekly ISO-UTC calendar, normalized overall ranking formula, and anti-cheat validation', () => {
  const wInfo = getUtcWeekInfo(Date.UTC(2026, 11, 4, 12, 0, 0));
  assert.match(wInfo.weekId, /^\d{4}-W\d{2}$/);
  assert.ok(wInfo.remainingMs >= 0);
  const prev = getPreviousUtcWeekId(Date.UTC(2026, 11, 4, 12, 0, 0));
  assert.notEqual(prev, wInfo.weekId);

  const normRush = normalizeModeWeeklyScore('number_rush', 2600);
  assert.equal(normRush, 500);

  const overall = computeOverallWeeklyScore({
    number_rush: 800,
    shadow_memory: 700,
    color_pulse: 600,
  });
  // (800+700+600)/5 + 3*25 = 420 + 75 = 495
  assert.equal(overall.overallScore, 495);
  assert.equal(overall.modesPlayedCount, 3);

  const legitimate = validateRunSubmission({
    sessionNonce: 'valid-nonce-1234',
    mode: 'number_rush',
    tier: 'easy',
    stageNumber: 1,
    score: 2100,
    timeMs: 14500,
    accuracy: 94.1,
    correctSelections: 16,
    wrongTaps: 1,
    missedTargets: 0,
    ruleSwitchErrors: 0,
    maxCombo: 12,
    hintsUsed: 0,
    starsEarned: 3,
    isVictory: true,
  });
  assert.equal(legitimate.status, 'valid');

  const impossibleSpeed = validateRunSubmission({
    sessionNonce: 'cheat-nonce-9999',
    mode: 'number_rush',
    tier: 'hard',
    stageNumber: 5,
    score: 250000,
    timeMs: 350,
    accuracy: 100,
    correctSelections: 36,
    wrongTaps: 0,
    missedTargets: 0,
    ruleSwitchErrors: 0,
    maxCombo: 36,
    hintsUsed: 0,
    starsEarned: 3,
    isVictory: true,
  });
  assert.notEqual(impossibleSpeed.status, 'valid');
  assert.ok(impossibleSpeed.reasonCodes.length > 0);
});

test('Analytics opt-in gating & normalized recursive PII stripper work strictly, and EN/FA translations match', () => {
  // Null or false consent blocks telemetry completely until explicit opt-in
  analyticsClient.configure({ anonPlayerId: 'player-uuid-1234', analyticsConsent: null });
  assert.equal(analyticsClient.isConsentEnabled(), false);
  assert.equal(analyticsClient.track('app_open'), null);

  analyticsClient.configure({ anonPlayerId: 'player-uuid-1234', analyticsConsent: false });
  assert.equal(analyticsClient.isConsentEnabled(), false);
  assert.equal(analyticsClient.track('session_start'), null);

  analyticsClient.configure({ anonPlayerId: 'player-uuid-1234', analyticsConsent: true });
  assert.equal(analyticsClient.isConsentEnabled(), true);
  const tracked = analyticsClient.track('app_open', {
    properties: { DisplayName: 'Leak', stage: 4 },
  });
  assert.ok(tracked);
  assert.equal(tracked.appVersion, '1.0.0');
  assert.equal('DisplayName' in tracked.properties, false);
  assert.equal(tracked.properties.stage, 4);
  analyticsClient.configure({ anonPlayerId: 'player-uuid-1234', analyticsConsent: null });

  const clean = stripAnalyticsPii({
    email: 'user@example.com',
    displayName: 'Ali',
    DisplayName: 'Reza',
    display_name: 'Sara',
    user_email: 'hidden@example.com',
    phone: '09120000000',
    nested: {
      phoneNumber: '+989121112233',
      access_token: 'secret-jwt',
      level: 3,
    },
    score: 1850,
    stage: 12,
    hint: '<tag>ok</tag>',
  });
  assert.equal('email' in clean, false);
  assert.equal('displayName' in clean, false);
  assert.equal('DisplayName' in clean, false);
  assert.equal('display_name' in clean, false);
  assert.equal('user_email' in clean, false);
  assert.equal('phone' in clean, false);
  const nested = clean.nested as Record<string, unknown>;
  assert.equal('phoneNumber' in nested, false);
  assert.equal('access_token' in nested, false);
  assert.equal(nested.level, 3);
  assert.equal(clean.score, 1850);
  assert.equal(clean.hint, 'tagok/tag');

  const enKeys = collectKeyPaths(TRANSLATIONS.en as unknown as Record<string, unknown>);
  const faKeys = collectKeyPaths(TRANSLATIONS.fa as unknown as Record<string, unknown>);
  assert.deepEqual(enKeys, faKeys);
});
