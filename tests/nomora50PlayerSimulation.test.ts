import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBoardTiles,
  generateLevelConfig,
  pickValidRuleForBoard,
} from '../src/engines/challenge-generation/challengeGenerator.ts';
import {
  calculateAccuracy,
  calculateFinalScore,
  doesTileSatisfyRule,
} from '../src/engines/scoring/scoringEngine.ts';
import {
  computeDriftedPositions,
  computeStealthOpacity,
} from '../src/engines/modifiers/modifierEngine.ts';
import {
  createInitialAdaptiveState,
  evaluateAdaptiveProgression,
} from '../src/engines/adaptive-difficulty/adaptiveEngine.ts';
import type {
  DifficultyTier,
  GameMode,
  SessionTelemetry,
} from '../src/types/game.ts';

import { validateScoreSubmission } from '../src/engines/edge/scoreValidation.ts';
import { validateRunSubmission } from '../src/engines/leaderboard/antiCheatEngine.ts';
import { validateAndApplyRewardTransaction } from '../src/engines/ads/rewardedAdEngine.ts';
import { createFreshSave } from '../src/services/storage/migration.ts';

const modes: GameMode[] = [
  'number_rush',
  'shadow_memory',
  'sudden_death',
  'color_pulse',
  'rule_switch',
];
const tiers: DifficultyTier[] = ['easy', 'medium', 'hard'];
const PLAYERS = 50;
const LEVELS_PER_MODE_TIER = 5;

test('50 independent players complete deterministic simulations across every Nomora mode and difficulty', () => {
  let simulatedSessions = 0;
  let simulatedRuleTransitions = 0;
  const playerIds = new Set<string>();

  for (let player = 1; player <= PLAYERS; player++) {
    const playerId = `qa-player-${String(player).padStart(2, '0')}`;
    playerIds.add(playerId);
    const adaptive = createInitialAdaptiveState();

    for (const mode of modes) {
      for (const tier of tiers) {
        for (let levelId = 1; levelId <= LEVELS_PER_MODE_TIER; levelId++) {
          const seed = `${playerId}:${mode}:${tier}:${levelId}`;
          const level = generateLevelConfig({
            mode,
            tier,
            id: levelId,
            playMode: 'adaptive',
            gameSpeed: 'balanced',
            adaptiveRating: adaptive[mode].difficultyRating,
            forcedSeed: seed,
          });
          const tiles = buildBoardTiles(level);

          assert.ok(tiles.length > 0, `${seed}: board must not be empty`);
          assert.equal(tiles.length, level.maxNumber, `${seed}: tile count`);
          assert.equal(new Set(tiles.map((tile) => tile.id)).size, tiles.length, `${seed}: unique tile ids`);
          assert.equal(new Set(tiles.map((tile) => tile.value)).size, tiles.length, `${seed}: unique values`);

          for (const tile of tiles) {
            assert.ok(Number.isFinite(tile.value), `${seed}: finite tile value`);
            assert.ok(tile.xPercent >= 0 && tile.xPercent <= 100, `${seed}: x bounds`);
            assert.ok(tile.yPercent >= 0 && tile.yPercent <= 100, `${seed}: y bounds`);
          }

          const drifted = computeDriftedPositions(
            tiles.map((tile, index) => ({
              index,
              xPercent: tile.xPercent,
              yPercent: tile.yPercent,
              sizePercent: tile.sizePercent,
              pathOrder: index,
            })),
            level.driftingPattern,
            level.driftingIntensity,
            12.5,
            false,
          );
          assert.equal(drifted.length, tiles.length, `${seed}: drift positions`);
          for (const point of drifted) {
            assert.ok(point.xPercent >= 0 && point.xPercent <= 100, `${seed}: drift x bounds`);
            assert.ok(point.yPercent >= 0 && point.yPercent <= 100, `${seed}: drift y bounds`);
          }
          for (let i = 0; i < Math.min(tiles.length, 8); i++) {
            const opacity = computeStealthOpacity(level.stealthIntensity, i, 12.5, i === 0, false);
            assert.ok(opacity >= 0 && opacity <= 1, `${seed}: stealth opacity`);
          }

          let correct = 0;
          let wrong = 0;
          let ruleErrors = 0;
          let remaining = [...tiles];

          if (mode === 'rule_switch' || mode === 'color_pulse') {
            let previousCategory: ReturnType<typeof pickValidRuleForBoard>['category'] | undefined;
            let previousShape: typeof tiles[number]['shapeTag'] | undefined;
            for (let step = 1; step <= tiles.length && remaining.length > 0; step++) {
              const rule = pickValidRuleForBoard(remaining, tier, previousCategory, step, previousShape);
              const eligible = remaining.filter((tile) => doesTileSatisfyRule(tile, rule, remaining));
              assert.ok(eligible.length > 0, `${seed}: rule ${rule.category} must have at least one valid target at step ${step}`);
              const chosen = eligible[0];
              assert.equal(doesTileSatisfyRule(chosen, rule, remaining), true);
              remaining = remaining.filter((tile) => tile.id !== chosen.id);
              correct++;
              previousCategory = rule.category;
              previousShape = chosen.shapeTag;
              simulatedRuleTransitions++;
            }
            assert.equal(remaining.length, 0, `${seed}: all rule targets should be consumable`);
          } else {
            const ordered = [...tiles].sort((a, b) => a.value - b.value);
            const sequence = level.isReverseOrder ? ordered.reverse() : ordered;
            for (const expected of sequence) {
              const selected = remaining.find((tile) => tile.id === expected.id);
              assert.ok(selected, `${seed}: expected sequence tile exists`);
              remaining = remaining.filter((tile) => tile.id !== selected.id);
              correct++;
            }
            assert.equal(remaining.length, 0, `${seed}: number sequence clears board`);
          }

          const accuracy = calculateAccuracy(correct, wrong, 0);
          assert.equal(accuracy, 100, `${seed}: perfect simulation accuracy`);
          const score = calculateFinalScore({
            mode,
            tier,
            timeMs: Math.max(1000, Math.round(level.targetTime3Star * 0.72)),
            targetTime3Star: level.targetTime3Star,
            correctSelections: correct,
            incorrectSelections: wrong,
            missedTargets: 0,
            ruleSwitchErrors: ruleErrors,
            maxCombo: correct,
            hintPenaltyTotal: 0,
            isTimeExpired: false,
          });
          assert.ok(Number.isFinite(score.score) && score.score > 0, `${seed}: valid score`);
          assert.ok(score.stars >= 0 && score.stars <= 3, `${seed}: valid stars`);

          if (mode === 'sudden_death') {
            assert.ok((level.perTapFuseMs ?? 0) > 0, `${seed}: sudden-death fuse`);
          }
          if (mode === 'shadow_memory') {
            assert.ok((level.memoryPreviewDuration ?? 0) > 0, `${seed}: memory preview duration`);
          }
          if (mode === 'color_pulse') {
            assert.ok(Boolean(level.colorPulseVariant), `${seed}: color pulse variant`);
          }

          const telemetry: SessionTelemetry = {
            id: seed,
            timestamp: 1_800_000_000_000 + simulatedSessions,
            date: '2026-12-10',
            mode,
            tier,
            playMode: 'adaptive',
            levelId,
            score: score.score,
            xpEarned: 100,
            timeMs: Math.max(1000, Math.round(level.targetTime3Star * 0.72)),
            accuracy,
            correctSelections: correct,
            incorrectSelections: wrong,
            missedTargets: 0,
            ruleSwitchErrors: ruleErrors,
            avgResponseMs: 650,
            responseVariabilityMs: 120,
            maxCombo: correct,
            peakVelocity: 1.5,
            hintsUsed: 0,
            earnedStars: score.stars,
            isTimeExpired: false,
            completedObjectives: correct,
            totalObjectives: tiles.length,
          };
          const progression = evaluateAdaptiveProgression(adaptive[mode], telemetry);
          assert.ok(progression.nextState.difficultyRating >= 1 && progression.nextState.difficultyRating <= 10, `${seed}: adaptive rating bounds`);
          assert.equal(progression.nextState.sessionsTracked, adaptive[mode].sessionsTracked + 1);
          adaptive[mode] = progression.nextState;
          simulatedSessions++;
        }
      }
    }
  }

  assert.equal(playerIds.size, PLAYERS, 'all 50 player identities must be independent');
  assert.equal(simulatedSessions, PLAYERS * modes.length * tiers.length * LEVELS_PER_MODE_TIER);
  assert.ok(simulatedRuleTransitions > 0, 'rule transitions must be exercised');
  console.log(JSON.stringify({
    players: playerIds.size,
    modes: modes.length,
    difficultyTiers: tiers.length,
    levelsPerModeTier: LEVELS_PER_MODE_TIER,
    simulatedSessions,
    simulatedRuleTransitions,
    result: 'PASS',
  }, null, 2));
});


test('50 players exercise wins, timeouts, anti-cheat rejection, and rewarded-ad transaction safety', () => {
  let acceptedWins = 0;
  let acceptedTimeouts = 0;
  let rejectedTampering = 0;
  let grantedRewards = 0;
  let rejectedDuplicateRewards = 0;

  for (let player = 1; player <= PLAYERS; player++) {
    const playerId = `qa-player-${String(player).padStart(2, '0')}`;
    let save = createFreshSave();

    for (const mode of modes) {
      for (const tier of tiers) {
        const level = generateLevelConfig({
          mode,
          tier,
          id: ((player - 1) % 5) + 1,
          playMode: 'adaptive',
          forcedSeed: `${playerId}:scenario:${mode}:${tier}`,
        });
        const tileCount = level.maxNumber;
        const completionTime = Math.max(3000, tileCount * 220);
        const win = calculateFinalScore({
          mode,
          tier,
          timeMs: completionTime,
          targetTime3Star: level.targetTime3Star,
          correctSelections: tileCount,
          incorrectSelections: 0,
          missedTargets: 0,
          ruleSwitchErrors: 0,
          maxCombo: tileCount,
          hintPenaltyTotal: 0,
          isTimeExpired: false,
        });
        const scoreCheck = validateScoreSubmission({
          callsign: playerId,
          mode,
          tier,
          levelId: level.id,
          score: win.score,
          accuracy: win.accuracy,
          timeMs: completionTime,
          correctSelections: tileCount,
          wrongTaps: 0,
          ruleSwitchErrors: 0,
          maxCombo: tileCount,
          hintsUsed: 0,
          earnedStars: win.stars,
          isTimeExpired: false,
          sessionId: `${playerId}-${mode}-${tier}-win`,
        });
        assert.equal(scoreCheck.valid, true, `valid win should pass score validation: ${playerId}/${mode}/${tier} ${scoreCheck.reason ?? ''}`);

        const runCheck = validateRunSubmission({
          sessionNonce: `${playerId}-nonce-${mode}-${tier}`,
          mode,
          tier,
          stageNumber: level.id,
          score: win.score,
          timeMs: completionTime,
          accuracy: 100,
          correctSelections: tileCount,
          wrongTaps: 0,
          missedTargets: 0,
          ruleSwitchErrors: 0,
          maxCombo: tileCount,
          hintsUsed: 0,
          starsEarned: win.stars,
          isVictory: true,
        });
        assert.notEqual(runCheck.status, 'rejected', `valid win should not be rejected: ${playerId}/${mode}/${tier}`);
        acceptedWins++;

        const partial = Math.max(1, Math.floor(tileCount / 2));
        const timeout = calculateFinalScore({
          mode,
          tier,
          timeMs: Math.round(level.targetTime3Star * 1.4),
          targetTime3Star: level.targetTime3Star,
          correctSelections: partial,
          incorrectSelections: 2,
          missedTargets: tileCount - partial,
          ruleSwitchErrors: 0,
          maxCombo: partial,
          hintPenaltyTotal: 75,
          isTimeExpired: true,
        });
        assert.equal(timeout.stars, 0, 'timed-out sessions must not award stars');
        const timeoutCheck = validateScoreSubmission({
          callsign: playerId,
          mode,
          tier,
          levelId: level.id,
          score: timeout.score,
          accuracy: timeout.accuracy,
          timeMs: Math.round(level.targetTime3Star * 1.4),
          correctSelections: partial,
          wrongTaps: 2,
          ruleSwitchErrors: 0,
          maxCombo: partial,
          hintsUsed: 1,
          earnedStars: 0,
          isTimeExpired: true,
          sessionId: `${playerId}-${mode}-${tier}-timeout`,
        });
        assert.equal(timeoutCheck.valid, true, `valid timeout result should pass: ${playerId}/${mode}/${tier} ${timeoutCheck.reason ?? ''}`);

        const timeoutRunCheck = validateRunSubmission({
          sessionNonce: `${playerId}-timeout-${mode}-${tier}`,
          mode,
          tier,
          stageNumber: level.id,
          score: timeout.score,
          timeMs: Math.round(level.targetTime3Star * 1.4),
          accuracy: timeout.accuracy,
          correctSelections: partial,
          wrongTaps: 2,
          missedTargets: tileCount - partial,
          ruleSwitchErrors: 0,
          maxCombo: partial,
          hintsUsed: 1,
          starsEarned: 0,
          isVictory: false,
        });
        assert.notEqual(timeoutRunCheck.status, 'rejected', `timeout should not be rejected: ${playerId}/${mode}/${tier}`);
        acceptedTimeouts++;

        const tampered = validateScoreSubmission({
          callsign: playerId,
          mode,
          tier,
          levelId: level.id,
          score: 50000,
          accuracy: 100,
          timeMs: 100,
          correctSelections: tileCount,
          wrongTaps: 0,
          maxCombo: tileCount,
          hintsUsed: 0,
          earnedStars: 3,
          isTimeExpired: false,
        });
        assert.equal(tampered.valid, false, 'impossible score/time combination must be rejected');
        rejectedTampering++;
      }
    }

    const txId = `reward-${playerId}-0001`;
    const granted = validateAndApplyRewardTransaction(
      save,
      {
        status: 'completed',
        placement: 'success_pulse_points',
        providerName: 'test-adapter',
        transactionId: txId,
      },
      { nowMs: 1_800_000_000_000 + player, today: '2026-12-10', config: { cooldownMs: 0 } },
    );
    assert.equal(granted.accepted, true, `completed ad should grant once for ${playerId}`);
    assert.equal(granted.nextSave.pulsePoints, save.pulsePoints + 50);
    grantedRewards++;
    save = granted.nextSave;

    const duplicate = validateAndApplyRewardTransaction(
      save,
      {
        status: 'completed',
        placement: 'success_pulse_points',
        providerName: 'test-adapter',
        transactionId: txId,
      },
      { nowMs: 1_800_000_000_100 + player, today: '2026-12-10', config: { cooldownMs: 0 } },
    );
    assert.equal(duplicate.accepted, false, 'duplicate ad transaction must not grant twice');
    assert.equal(duplicate.reasonCode, 'DUPLICATE_TRANSACTION');
    rejectedDuplicateRewards++;

    const skipped = validateAndApplyRewardTransaction(
      save,
      {
        status: 'skipped',
        placement: 'hint_tokens',
        providerName: 'test-adapter',
        transactionId: `skip-${playerId}`,
      },
      { nowMs: 1_800_000_000_200 + player, today: '2026-12-10', config: { cooldownMs: 0 } },
    );
    assert.equal(skipped.accepted, false, 'skipped ad must not grant rewards');
    assert.equal(skipped.nextSave.hintTokens, save.hintTokens);
  }

  assert.equal(acceptedWins, PLAYERS * modes.length * tiers.length);
  assert.equal(acceptedTimeouts, PLAYERS * modes.length * tiers.length);
  assert.equal(rejectedTampering, PLAYERS * modes.length * tiers.length);
  assert.equal(grantedRewards, PLAYERS);
  assert.equal(rejectedDuplicateRewards, PLAYERS);
  console.log(JSON.stringify({
    players: PLAYERS,
    validatedWins: acceptedWins,
    validatedTimeouts: acceptedTimeouts,
    rejectedTamperedScores: rejectedTampering,
    grantedAdRewards: grantedRewards,
    duplicateRewardsBlocked: rejectedDuplicateRewards,
    result: 'PASS',
  }, null, 2));
});
