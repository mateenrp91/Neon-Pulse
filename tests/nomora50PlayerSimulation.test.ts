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
