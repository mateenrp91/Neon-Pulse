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
import type { DifficultyTier, GameMode } from '../src/types/game.ts';

test('score validation accepts valid scores and rejects tampering or personal data', () => {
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

  const valid = validateScoreSubmission(validPayload);
  assert.equal(valid.valid, true);
  assert.equal(valid.normalized?.callsign, 'Nova_7');

  const pii = validateScoreSubmission({ ...validPayload, email: 'player@example.com' });
  assert.equal(pii.valid, false);
  assert.equal(pii.code, 'PII_REJECTED');

  const impossibleFast = validateScoreSubmission({ ...validPayload, timeMs: 250 });
  assert.equal(impossibleFast.valid, false);
  assert.equal(impossibleFast.code, 'IMPLAUSIBLE_TIME');

  const maxScore = computeMaxTheoreticalScore({
    tier: 'easy',
    correctSelections: 16,
    maxCombo: 16,
    isTimeExpired: false,
  });
  const tampered = validateScoreSubmission({ ...validPayload, score: maxScore + 500 });
  assert.equal(tampered.valid, false);
  assert.equal(tampered.code, 'IMPLAUSIBLE_SCORE');

  const inconsistentAccuracy = validateScoreSubmission({
    ...validPayload,
    accuracy: 100,
    wrongTaps: 6,
  });
  assert.equal(inconsistentAccuracy.valid, false);
  assert.equal(inconsistentAccuracy.code, 'INCONSISTENT_ACCURACY');

  assert.equal(validateScoreSubmission({ ...validPayload, score: Number.NaN }).valid, false);
  assert.equal(sanitizeCallsign('   <script>x</script>  '), 'Operative');
  assert.equal(sanitizeCallsign('  Runner  '), 'Runner');
});

test('daily challenge fallback is deterministic and localized', () => {
  const first = generateFallbackDynamicContent('2026-12-03', 'rule_switch', 'local_fallback');
  const second = generateFallbackDynamicContent('2026-12-03', 'rule_switch', 'local_fallback');
  assert.deepEqual(first, second);
  assert.equal(first.mode, 'rule_switch');
  assert.equal(first.source, 'local_fallback');
  assert.ok(first.seedCode.startsWith('NP2-'));
  assert.ok(first.titleEn.length > 0);
  assert.ok(first.titleFa.length > 0);
});

test('client score calculation stays within validation bounds across all modes and tiers', () => {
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
        const level = generateLevelConfig({ mode, tier, id });
        const fastTimeMs = Math.max(800, Math.round(level.maxNumber * 450));
        const fastScore = calculateFinalScore({
          mode,
          tier,
          timeMs: fastTimeMs,
          targetTime3Star: level.targetTime3Star,
          correctSelections: level.maxNumber,
          incorrectSelections: 0,
          missedTargets: 0,
          ruleSwitchErrors: 0,
          maxCombo: level.maxNumber,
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
          correctSelections: level.maxNumber,
          wrongTaps: 0,
          ruleSwitchErrors: 0,
          maxCombo: level.maxNumber,
          hintsUsed: 0,
          earnedStars: fastScore.stars,
          isTimeExpired: false,
        });
        assert.equal(fastCheck.valid, true, `3-star score invalid for ${mode}/${tier}#${id}: ${fastCheck.reason}`);

        const slowTimeMs = Math.round(level.targetTime3Star * 1.9);
        const slowScore = calculateFinalScore({
          mode,
          tier,
          timeMs: slowTimeMs,
          targetTime3Star: level.targetTime3Star,
          correctSelections: level.maxNumber,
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
          correctSelections: level.maxNumber,
          wrongTaps: 4,
          ruleSwitchErrors: mode === 'rule_switch' ? 2 : 0,
          maxCombo: 5,
          hintsUsed: 1,
          earnedStars: slowScore.stars,
          isTimeExpired: false,
        });
        assert.equal(slowCheck.valid, true, `imperfect score invalid for ${mode}/${tier}#${id}: ${slowCheck.reason}`);

        const partialCorrect = Math.max(0, Math.floor(level.maxNumber / 2));
        const expiredScore = calculateFinalScore({
          mode,
          tier,
          timeMs: 12000,
          targetTime3Star: level.targetTime3Star,
          correctSelections: partialCorrect,
          incorrectSelections: 2,
          missedTargets: Math.max(1, level.maxNumber - partialCorrect),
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
        assert.equal(expiredCheck.valid, true, `partial score invalid for ${mode}/${tier}#${id}: ${expiredCheck.reason}`);
      }
    }
  }
});
