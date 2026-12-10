import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBoardTiles,
  generateLevelConfig,
  pickValidRuleForBoard,
} from '../src/engines/challenge-generation/challengeGenerator.ts';
import { doesTileSatisfyRule } from '../src/engines/scoring/scoringEngine.ts';
import {
  evaluatePostGameProgression,
  getLevelFromXp,
} from '../src/engines/progression/progressionEngine.ts';
import {
  DEFAULT_AD_CONFIG,
  validateAndApplyRewardTransaction,
} from '../src/engines/ads/rewardedAdEngine.ts';
import {
  adService,
  TestRewardedAdAdapter,
  UnconfiguredProductionAdAdapter,
} from '../src/services/ads/adService.ts';
import {
  createFreshSave,
  getTodayDateString,
  migrateAndValidateSave,
} from '../src/services/storage/migration.ts';
import * as storageService from '../src/services/storage/storageService.ts';
import {
  recordCompletedSession,
  syncDailyChallengeDay,
} from '../src/services/storage/storageService.ts';
import {
  formatDurationClock,
  formatLocalDate,
  formatPlaytime,
  toPersianDigits,
} from '../src/utils/persian.ts';
import { GameMode } from '../src/types/game.ts';

test('All 5 game modes generate solvable boards and valid rule evaluations', () => {
  const modes: GameMode[] = [
    'number_rush',
    'shadow_memory',
    'sudden_death',
    'color_pulse',
    'rule_switch',
  ];

  for (const mode of modes) {
    const cfg = generateLevelConfig({
      mode,
      tier: 'medium',
      id: 3,
      gameSpeed: 'relaxed',
    });
    const tiles = buildBoardTiles(cfg);
    assert.equal(tiles.length, cfg.maxNumber);
    if (mode === 'rule_switch') {
      const rule = pickValidRuleForBoard(tiles, 'medium', undefined, 1);
      const matches = tiles.filter((t) => doesTileSatisfyRule(t, rule, tiles));
      assert.ok(matches.length >= 1);
    }
  }
});

test('GameSpeed presets scale Sudden Death fuse, 3-star targets, and Shadow Memory preview cleanly', () => {
  const relaxedSdEasy = generateLevelConfig({
    mode: 'sudden_death',
    tier: 'easy',
    id: 1,
    gameSpeed: 'relaxed',
  });
  const relaxedSdMed = generateLevelConfig({
    mode: 'sudden_death',
    tier: 'medium',
    id: 1,
    gameSpeed: 'relaxed',
  });
  const relaxedSdHard = generateLevelConfig({
    mode: 'sudden_death',
    tier: 'hard',
    id: 1,
    gameSpeed: 'relaxed',
  });
  assert.equal(relaxedSdEasy.perTapFuseMs, 5000);
  assert.equal(relaxedSdMed.perTapFuseMs, 4000);
  assert.equal(relaxedSdHard.perTapFuseMs, 3000);

  const fastSdEasy = generateLevelConfig({
    mode: 'sudden_death',
    tier: 'easy',
    id: 1,
    gameSpeed: 'fast',
  });
  assert.equal(fastSdEasy.perTapFuseMs, 3500);

  const relaxedRush = generateLevelConfig({
    mode: 'number_rush',
    tier: 'medium',
    id: 2,
    gameSpeed: 'relaxed',
  });
  const balancedRush = generateLevelConfig({
    mode: 'number_rush',
    tier: 'medium',
    id: 2,
    gameSpeed: 'balanced',
  });
  const fastRush = generateLevelConfig({
    mode: 'number_rush',
    tier: 'medium',
    id: 2,
    gameSpeed: 'fast',
  });
  assert.ok(relaxedRush.targetTime3Star > balancedRush.targetTime3Star);
  assert.ok(balancedRush.targetTime3Star > fastRush.targetTime3Star);

  const relaxedShadow = generateLevelConfig({
    mode: 'shadow_memory',
    tier: 'medium',
    id: 2,
    gameSpeed: 'relaxed',
  });
  const fastShadow = generateLevelConfig({
    mode: 'shadow_memory',
    tier: 'medium',
    id: 2,
    gameSpeed: 'fast',
  });
  assert.ok(
    (relaxedShadow.memoryPreviewDuration ?? 0) > (fastShadow.memoryPreviewDuration ?? 0)
  );
});

test('XP leveling and mission duplicate reward protection work atomically', () => {
  const lv1 = getLevelFromXp(0);
  const lv2 = getLevelFromXp(600);
  assert.equal(lv1.level, 1);
  assert.ok(lv2.level >= 2);

  const save0 = createFreshSave();
  const rushCfg = generateLevelConfig({
    mode: 'number_rush',
    tier: 'easy',
    id: 1,
    gameSpeed: 'relaxed',
  });

  const modifiedSave = {
    ...save0,
    missions: [
      {
        id: 'daily-play-2-test',
        period: 'daily' as const,
        mode: 'any' as const,
        titleEn: 'Complete 1 stage',
        titleFa: 'تکمیل ۱ مرحله',
        target: 1,
        progress: 0,
        xpReward: 150,
        hintReward: 2,
        completed: false,
      },
    ],
  };

  const sessionPayload = {
    level: rushCfg,
    isDaily: false,
    timeMs: 14000,
    wrongTaps: 0,
    correctSelections: rushCfg.maxNumber,
    missedTargets: 0,
    ruleSwitchErrors: 0,
    accuracy: 100,
    avgResponseMs: 600,
    responseVariabilityMs: 40,
    combo: rushCfg.maxNumber,
    maxCombo: rushCfg.maxNumber,
    earnedStars: 3,
    score: 2400,
    xpEarned: 0,
    isNewBest: false,
    isTimeExpired: false,
    peakVelocity: 1.8,
    avgVelocity: 1.5,
    hintsUsed: 0,
    completedObjectives: rushCfg.maxNumber,
    totalObjectives: rushCfg.maxNumber,
  };

  const firstRun = evaluatePostGameProgression(modifiedSave, sessionPayload, getTodayDateString());
  assert.equal(firstRun.bonusMissionXp, 150);
  assert.equal(firstRun.bonusHints, 2);
  assert.ok(firstRun.updatedClaimedMissionIds.includes('daily-play-2-test'));

  // Even if the same mission were uncompleted/re-run on the same day, claimedMissionIds prevents duplicate XP/hints
  const saveAfterFirst = {
    ...modifiedSave,
    missions: [{ ...modifiedSave.missions[0], progress: 0, completed: false }],
    claimedMissionIds: firstRun.updatedClaimedMissionIds,
  };

  const secondRun = evaluatePostGameProgression(saveAfterFirst, sessionPayload, getTodayDateString());
  assert.equal(secondRun.bonusMissionXp, 0);
  assert.equal(secondRun.bonusHints, 0);
});

test('V8 profile migration preserves local progress and completely omits JSON backup exports', () => {
  assert.equal('exportSaveAsJson' in storageService, false);
  assert.equal('importSaveFromJson' in storageService, false);

  const base = createFreshSave();
  assert.equal(base.schemaVersion, 8);
  assert.equal(base.retryTickets, 3);
  assert.equal(base.pulsePoints, 0);
  assert.ok(base.profile.anonPlayerId.length >= 16);

  const rushCfg = generateLevelConfig({ mode: 'number_rush', tier: 'easy', id: 1 });
  const { nextSave } = recordCompletedSession(base, {
    level: rushCfg,
    isDaily: false,
    timeMs: 12000,
    wrongTaps: 0,
    correctSelections: rushCfg.maxNumber,
    missedTargets: 0,
    ruleSwitchErrors: 0,
    accuracy: 100,
    avgResponseMs: 550,
    responseVariabilityMs: 35,
    combo: rushCfg.maxNumber,
    maxCombo: rushCfg.maxNumber,
    earnedStars: 3,
    score: 3100,
    xpEarned: 0,
    isNewBest: true,
    isTimeExpired: false,
    peakVelocity: 1.9,
    avgVelocity: 1.6,
    hintsUsed: 0,
    completedObjectives: rushCfg.maxNumber,
    totalObjectives: rushCfg.maxNumber,
  });

  const reValidated = migrateAndValidateSave(nextSave);
  assert.equal(reValidated.highScore, nextSave.highScore);
  assert.equal(reValidated.unlockedLevels.number_rush.easy, 2);
  assert.equal(reValidated.profile.xp, nextSave.profile.xp);
  assert.equal(reValidated.totalWins, 1);
  assert.equal(reValidated.threeStarWins, 1);

  const corruptedSave = migrateAndValidateSave({
    profile: { name: '<<<Bad>>>', xp: -50 },
    gameSpeed: 'invalid_speed',
    language: 'unknown',
  });
  assert.equal(corruptedSave.language, 'fa');
  assert.equal(corruptedSave.gameSpeed, 'relaxed');
  assert.equal(corruptedSave.profile.xp, 0);
});

test('Rewarded ad engine grants rewards only on completed ads and enforces duplicates, caps, and cooldowns', async () => {
  const base = createFreshSave();
  const now = Date.now();
  const today = getTodayDateString(new Date(now));

  const offlineRes = validateAndApplyRewardTransaction(
    base,
    { status: 'offline', placement: 'hint_tokens', providerName: 'test' },
    { nowMs: now, today }
  );
  assert.equal(offlineRes.accepted, false);
  assert.equal(offlineRes.reasonCode, 'OFFLINE');
  assert.equal(offlineRes.nextSave.hintTokens, base.hintTokens);

  for (const badStatus of ['skipped', 'failed'] as const) {
    const out = validateAndApplyRewardTransaction(
      base,
      { status: badStatus, placement: 'hint_tokens', transactionId: `tx-${badStatus}`, providerName: 'test' },
      { nowMs: now, today }
    );
    assert.equal(out.accepted, false);
    assert.equal(out.reasonCode, 'AD_NOT_COMPLETED');
    assert.equal(out.nextSave.hintTokens, base.hintTokens);
  }

  const okHints = validateAndApplyRewardTransaction(
    base,
    { status: 'completed', placement: 'hint_tokens', transactionId: 'tx-hint-1', providerName: 'test' },
    { nowMs: now, today }
  );
  assert.equal(okHints.accepted, true);
  assert.equal(okHints.reasonCode, 'REWARD_GRANTED');
  assert.equal(okHints.nextSave.hintTokens, base.hintTokens + 2);
  assert.equal(okHints.nextSave.rewardedAdState.dailyAdsWatched, 1);

  const dupTx = validateAndApplyRewardTransaction(
    okHints.nextSave,
    { status: 'completed', placement: 'hint_tokens', transactionId: 'tx-hint-1', providerName: 'test' },
    { nowMs: now + DEFAULT_AD_CONFIG.cooldownMs + 1000, today }
  );
  assert.equal(dupTx.accepted, false);
  assert.equal(dupTx.reasonCode, 'DUPLICATE_TRANSACTION');

  const cooldownRes = validateAndApplyRewardTransaction(
    okHints.nextSave,
    { status: 'completed', placement: 'hint_tokens', transactionId: 'tx-hint-2', providerName: 'test' },
    { nowMs: now + 1000, today }
  );
  assert.equal(cooldownRes.accepted, false);
  assert.equal(cooldownRes.reasonCode, 'COOLDOWN_ACTIVE');

  const cappedSave = {
    ...base,
    rewardedAdState: {
      ...base.rewardedAdState,
      lastAdDate: today,
      dailyAdsWatched: DEFAULT_AD_CONFIG.maxDailyRewards,
      lastAdAt: 0,
    },
  };
  const capRes = validateAndApplyRewardTransaction(
    cappedSave,
    { status: 'completed', placement: 'hint_tokens', transactionId: 'tx-cap-1', providerName: 'test' },
    { nowMs: now, today }
  );
  assert.equal(capRes.accepted, false);
  assert.equal(capRes.reasonCode, 'DAILY_CAP_REACHED');

  // Production-safe defaults: testMode is disabled by default and unconfigured adapter never fakes rewards
  assert.equal(DEFAULT_AD_CONFIG.testMode, false);
  assert.equal(adService.isTestMode(), false);
  assert.equal(adService.isAdReady(), false);

  const blockedProdRes = await adService.requestRewardedAd(base, 'post_round_xp', {
    simulateOutcome: 'completed',
  });
  assert.equal(blockedProdRes.accepted, false);
  assert.equal(blockedProdRes.reasonCode, 'AD_NOT_COMPLETED');
  assert.equal(blockedProdRes.nextSave.profile.xp, base.profile.xp);

  // Explicit QA adapter allows validating service orchestration
  adService.setAdapter(new TestRewardedAdAdapter(), { testMode: true });
  try {
    const xpRes = await adService.requestRewardedAd(base, 'post_round_xp', {
      simulateOutcome: 'completed',
    });
    assert.equal(xpRes.accepted, true);
    assert.equal(xpRes.nextSave.profile.xp, base.profile.xp + 50);

    const boostRes = await adService.requestRewardedAd(base, 'neon_boost', {
      simulateOutcome: 'completed',
    });
    assert.equal(boostRes.accepted, true);
    assert.ok(boostRes.nextSave.rewardedAdState.tempBoostUntil > now);

    const zeroAttemptSave = syncDailyChallengeDay({
      ...base,
      dailyChallenge: { ...base.dailyChallenge, attemptsRemaining: 0 },
    });
    const attemptRes = await adService.requestRewardedAd(zeroAttemptSave, 'extra_daily_attempt', {
      simulateOutcome: 'completed',
    });
    assert.equal(attemptRes.accepted, true);
    assert.equal(attemptRes.nextSave.dailyChallenge.attemptsRemaining, 1);
  } finally {
    adService.setAdapter(new UnconfiguredProductionAdAdapter(), { testMode: false });
  }
});

test('Persian digit, clock duration, playtime, and Jalali date formatters work accurately', () => {
  assert.equal(toPersianDigits('0123456789'), '۰۱۲۳۴۵۶۷۸۹');
  assert.equal(formatDurationClock(65400, 'fa'), '۰۱:۰۵.۴');
  assert.equal(formatPlaytime(125 * 60000, 'fa'), '۲ ساعت و ۵ دقیقه');
  const jalali = formatLocalDate('2026-12-04', 'fa');
  assert.ok(jalali.length >= 4);
  assert.ok(!/[0-9]/.test(jalali), `Expected Persian digits in ${jalali}`);
});
