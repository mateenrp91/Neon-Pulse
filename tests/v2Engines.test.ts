import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampNodesToBounds,
  generateLayoutNodes,
  getMinimumPairDistancePercent,
} from '../src/engines/grid-layout/layoutEngine.ts';
import {
  computeDriftedPositions,
  computeStealthOpacity,
} from '../src/engines/modifiers/modifierEngine.ts';
import {
  buildBoardTiles,
  decodeChallengeSeed,
  encodeChallengeSeed,
  generateLevelConfig,
  pickValidRuleForBoard,
} from '../src/engines/challenge-generation/challengeGenerator.ts';
import {
  calculateAccuracy,
  calculateFinalScore,
  doesTileSatisfyRule,
} from '../src/engines/scoring/scoringEngine.ts';
import {
  createInitialAdaptiveState,
  evaluateAdaptiveProgression,
} from '../src/engines/adaptive-difficulty/adaptiveEngine.ts';
import {
  calculateXpEarned,
  getCareerXpFromCompletedStages,
  getLevelFromXp,
  MAX_CAREER_XP,
  MAX_PLAYER_LEVEL,
  xpForFirstClear,
} from '../src/engines/progression/progressionEngine.ts';
import {
  createFreshSave,
  migrateAndValidateSave,
  sanitizeName,
} from '../src/services/storage/migration.ts';
import {
  recordCompletedSession,
  syncDailyChallengeDay,
} from '../src/services/storage/storageService.ts';
import { TRANSLATIONS } from '../src/utils/i18n.ts';
import {
  getBracketIndexForStage,
  getStagesInBracket,
  STAGE_BRACKETS,
} from '../src/utils/stageBrackets.ts';
import { ActiveRuleSpec, GridLayoutShape, SessionTelemetry } from '../src/types/game.ts';

test('Layout Engine generates distinct non-overlapping coordinates for all 8 shapes', () => {
  const shapes: GridLayoutShape[] = [
    'square',
    'honeycomb',
    'diamond',
    'circular',
    'spiral',
    'star',
    'labyrinth',
    'zigzag',
  ];

  const centroids = new Set<string>();
  for (const shape of shapes) {
    const nodes = generateLayoutNodes(shape, 16);
    assert.equal(nodes.length, 16);
    const minDist = getMinimumPairDistancePercent(nodes);
    assert.ok(
      minDist >= nodes[0].sizePercent * 0.9,
      `Expected non-overlapping distance for ${shape}, got ${minDist}`
    );
    const sig = nodes
      .slice(0, 4)
      .map((n) => `${Math.round(n.xPercent)},${Math.round(n.yPercent)}`)
      .join('|');
    centroids.add(sig);
  }
  assert.ok(centroids.size >= 6, 'Shapes must produce visually distinct patterns');
});

test('Nomora career XP reaches level 1000 only after all unique campaign stages', () => {
  assert.equal(MAX_PLAYER_LEVEL, 1000);
  assert.equal(xpForFirstClear('easy'), 90);
  assert.equal(xpForFirstClear('medium'), 100);
  assert.equal(xpForFirstClear('hard'), 110);

  const progress: Record<string, { completed: boolean }> = {};
  const modes = ['number_rush', 'shadow_memory', 'sudden_death', 'color_pulse', 'rule_switch'];
  const tiers = ['easy', 'medium', 'hard'];
  for (const mode of modes) {
    for (const tier of tiers) {
      for (let stage = 1; stage <= 360; stage++) {
        progress[`${mode}:${tier}:${stage}`] = { completed: true };
      }
    }
  }

  assert.equal(getCareerXpFromCompletedStages(progress), MAX_CAREER_XP);
  assert.equal(getLevelFromXp(MAX_CAREER_XP).level, 1000);

  const partial = { ...progress };
  delete partial['rule_switch:hard:360'];
  assert.equal(getLevelFromXp(getCareerXpFromCompletedStages(partial)).level, 999);
  assert.equal(getCareerXpFromCompletedStages({
    'number_rush:easy:1': { completed: true },
    'number_rush:easy:1:duplicate': { completed: true },
    'unknown_mode:hard:2': { completed: true },
    'number_rush:hard:999': { completed: true },
  }), 90);
});

test('Drifting & Stealth modifiers respect bounds and reduced-motion safety', () => {
  const nodes = generateLayoutNodes('circular', 12);
  const drifted = computeDriftedPositions(nodes, 'orbital', 'dynamic', 2.4, false);
  assert.equal(drifted.length, 12);
  for (const pos of drifted) {
    assert.ok(pos.xPercent > 0 && pos.xPercent < 100);
    assert.ok(pos.yPercent > 0 && pos.yPercent < 100);
  }

  const staticDrift = computeDriftedPositions(nodes, 'orbital', 'dynamic', 2.4, true);
  assert.deepEqual(
    staticDrift[0],
    { xPercent: nodes[0].xPercent, yPercent: nodes[0].yPercent }
  );

  const targetOpacity = computeStealthOpacity('high', 2, 1.5, true, false);
  assert.ok(targetOpacity >= 0.25, 'Target remains visible enough to be fair');
});

test('Challenge generator creates non-repetitive stages and valid deterministic seed codes', () => {
  const l1 = generateLevelConfig({ mode: 'number_rush', tier: 'medium', id: 1 });
  const l2 = generateLevelConfig({ mode: 'number_rush', tier: 'medium', id: 2 });
  assert.notEqual(l1.layoutShape, l2.layoutShape);

  const code = encodeChallengeSeed({
    mode: 'rule_switch',
    tier: 'hard',
    layoutShape: 'spiral',
    seedNonce: 4219,
  });
  const decoded = decodeChallengeSeed(code);
  assert.ok(decoded !== null);
  assert.equal(decoded?.mode, 'rule_switch');
  assert.equal(decoded?.tier, 'hard');
  assert.equal(decoded?.layoutShape, 'spiral');
  assert.equal(decoded?.seedNonce, 4219);
});

test('Rule Switch always generates solvable rules matching remaining tiles', () => {
  const cfg = generateLevelConfig({ mode: 'rule_switch', tier: 'hard', id: 5 });
  const tiles = buildBoardTiles(cfg);
  const rule = pickValidRuleForBoard(tiles, 'hard', undefined, 3);
  const matches = tiles.filter((t) => doesTileSatisfyRule(t, rule, tiles));
  assert.ok(matches.length >= 1, 'Rule must match at least one remaining tile');
});

test('Accuracy-weighted scoring and XP/Adaptive progression behave accurately', () => {
  assert.equal(calculateAccuracy(18, 2, 0), 90);

  const highAccScore = calculateFinalScore({
    mode: 'color_pulse',
    tier: 'medium',
    timeMs: 14000,
    targetTime3Star: 20000,
    correctSelections: 20,
    incorrectSelections: 0,
    missedTargets: 0,
    ruleSwitchErrors: 0,
    maxCombo: 20,
    hintPenaltyTotal: 0,
    isTimeExpired: false,
  });

  const lowAccScore = calculateFinalScore({
    mode: 'color_pulse',
    tier: 'medium',
    timeMs: 14000,
    targetTime3Star: 20000,
    correctSelections: 15,
    incorrectSelections: 10,
    missedTargets: 0,
    ruleSwitchErrors: 2,
    maxCombo: 4,
    hintPenaltyTotal: 120,
    isTimeExpired: false,
  });

  assert.ok(highAccScore.score > lowAccScore.score);
  assert.equal(highAccScore.stars, 3);

  const xp = calculateXpEarned({
    score: highAccScore.score,
    accuracy: highAccScore.accuracy,
    earnedStars: 3,
    isDaily: true,
    isTimeExpired: false,
  });
  assert.ok(xp > 100);
  const lvl = getLevelFromXp(xp * 10);
  assert.ok(lvl.level >= 2);

  const adaptive0 = createInitialAdaptiveState().rule_switch;
  const mockTelemetry: SessionTelemetry = {
    id: 't1',
    timestamp: Date.now(),
    date: '2026-11-12',
    mode: 'rule_switch',
    tier: 'easy',
    playMode: 'adaptive',
    levelId: 1,
    score: 1200,
    xpEarned: 90,
    timeMs: 15000,
    accuracy: 60,
    correctSelections: 12,
    incorrectSelections: 8,
    missedTargets: 0,
    ruleSwitchErrors: 3,
    avgResponseMs: 1100,
    responseVariabilityMs: 420,
    maxCombo: 3,
    peakVelocity: 1.5,
    hintsUsed: 1,
    earnedStars: 1,
    isTimeExpired: false,
    completedObjectives: 12,
    totalObjectives: 16,
  };
  const evalLow = evaluateAdaptiveProgression(adaptive0, mockTelemetry);
  assert.ok(
    evalLow.nextState.difficultyRating < adaptive0.difficultyRating,
    'Adaptive engine should ease difficulty after <72% accuracy'
  );
});

test('Storage V5->V6 migration strips fabricated global records & sanitizes corrupted fields', () => {
  const migrated = migrateAndValidateSave({
    schemaVersion: 5,
    language: 'fa',
    appearanceMode: 'light',
    soundVolume: 0.5,
    soundEnabled: true,
    profile: { name: '<script>alert(1)</script>Ali', xp: -999, playerLevel: 999 },
    unlockedLevels: {
      rush: { easy: 12, medium: 4, hard: 2 },
      shadow: { easy: 3, medium: 1, hard: 1 },
    },
    leaderboard: [
      { id: 'fake-bot', name: 'TAKUMI_X', score: 99999, isLocalPlayer: false },
      { id: 'real-1', name: 'Ali', score: 2100, isLocalPlayer: true },
    ],
  });

  assert.equal(migrated.schemaVersion, 8);
  assert.equal(migrated.language, 'fa');
  assert.equal(migrated.appearanceMode, 'light');
  assert.equal(migrated.unlockedLevels.number_rush.easy, 12);
  assert.equal(migrated.unlockedLevels.shadow_memory.easy, 3);
  assert.equal(migrated.leaderboard.length, 1);
  assert.equal(migrated.leaderboard[0].id, 'real-1');
  assert.ok(!migrated.profile.name.includes('<'));
  assert.equal(migrated.profile.xp, 0);
  assert.equal(migrated.audioSettings.enabled, true);
  assert.equal(migrated.audioSettings.sfxVolume, 0.5);
  assert.ok(migrated.audioSettings.menuMusicVolume > 0);
  assert.ok(migrated.audioSettings.gameplayMusicVolume > 0);

  const fresh = createFreshSave();
  assert.equal(fresh.schemaVersion, 8);
  assert.equal(fresh.language, 'fa');
  assert.equal(fresh.gameSpeed, 'relaxed');
  assert.equal(fresh.leaderboard.length, 0);
  assert.equal(fresh.unlockedLevels.sudden_death.easy, 1);

  assert.equal(sanitizeName(' Hero '), 'Hero');
  assert.equal(sanitizeName('   <b>Hero</b>  '), 'bHero/b');
  assert.equal(sanitizeName('   '), 'Operative');
  assert.equal(sanitizeName('<<<>>>'), 'Operative');
  assert.equal(sanitizeName(null), 'Operative');
  assert.equal(sanitizeName(42), 'Operative');
  assert.equal(sanitizeName('CyberneticOperative99999'), 'CyberneticOperative9');
  assert.ok(!sanitizeName('<script>alert(1)</script>Ali').includes('<'));
});

test('Sudden Death mode enforces 4s/3s/2s per-tap fuses by tier with valid SD seed', () => {
  const easySd = generateLevelConfig({ mode: 'sudden_death', tier: 'easy', id: 1 });
  const medSd = generateLevelConfig({ mode: 'sudden_death', tier: 'medium', id: 3 });
  const hardSd = generateLevelConfig({ mode: 'sudden_death', tier: 'hard', id: 5 });
  assert.equal(easySd.perTapFuseMs, 4000);
  assert.equal(medSd.perTapFuseMs, 3000);
  assert.equal(hardSd.perTapFuseMs, 2000);
  assert.equal(medSd.timeBombLimit, undefined);
  assert.equal(medSd.stealthIntensity, 'off');

  const sdCode = encodeChallengeSeed({
    mode: 'sudden_death',
    tier: 'hard',
    layoutShape: 'honeycomb',
    seedNonce: 7712,
  });
  const decoded = decodeChallengeSeed(sdCode);
  assert.ok(decoded !== null);
  assert.equal(decoded?.mode, 'sudden_death');
  assert.equal(decoded?.tier, 'hard');
  assert.equal(decoded?.layoutShape, 'honeycomb');
  assert.equal(decoded?.seedNonce, 7712);
});

test('Sequential number spacing scales by tier: Easy stays beside neighbors, Hard scatters wide', () => {
  const measureAverageStepDistance = (tier: 'easy' | 'medium' | 'hard') => {
    const cfg = generateLevelConfig({ mode: 'number_rush', tier, id: 4 });
    const tiles = buildBoardTiles(cfg);
    const ordered = [...tiles].sort((a, b) => a.value - b.value);
    let total = 0;
    for (let i = 1; i < ordered.length; i++) {
      total += Math.hypot(
        ordered[i].xPercent - ordered[i - 1].xPercent,
        ordered[i].yPercent - ordered[i - 1].yPercent
      );
    }
    return total / (ordered.length - 1);
  };

  const easyAvg = measureAverageStepDistance('easy');
  const medAvg = measureAverageStepDistance('medium');
  const hardAvg = measureAverageStepDistance('hard');

  assert.ok(
    easyAvg < medAvg && medAvg < hardAvg,
    `Expected easy(${easyAvg.toFixed(1)}) < medium(${medAvg.toFixed(1)}) < hard(${hardAvg.toFixed(1)})`
  );
});

test('Shadow Memory uses 8 (Easy), 9 (Medium), and 12 (Hard) centered tiles without huge edge gaps', () => {
  const expectedCounts = { easy: 8, medium: 9, hard: 12 } as const;
  for (const tier of ['easy', 'medium', 'hard'] as const) {
    const cfg = generateLevelConfig({
      mode: 'shadow_memory',
      tier,
      id: 2,
    });
    assert.equal(cfg.maxNumber, expectedCounts[tier]);
    const tiles = buildBoardTiles(cfg);
    assert.equal(tiles.length, expectedCounts[tier]);
    const xs = tiles.map((t) => t.xPercent);
    const ys = tiles.map((t) => t.yPercent);
    assert.ok(Math.min(...xs) >= 12 && Math.max(...xs) <= 88);
    assert.ok(Math.min(...ys) >= 12 && Math.max(...ys) <= 88);
  }
});

test('All 12 layout shapes have non-overlapping nodes and Medium/Hard modes produce rich structural diversity', () => {
  const all12: GridLayoutShape[] = [
    'square',
    'honeycomb',
    'diamond',
    'circular',
    'spiral',
    'star',
    'labyrinth',
    'zigzag',
    'cross',
    'clusters',
    'vortex',
    'hourglass',
  ];

  for (const shape of all12) {
    const nodes = generateLayoutNodes(shape, 16);
    assert.equal(nodes.length, 16);
    const minDist = getMinimumPairDistancePercent(nodes);
    assert.ok(
      minDist >= nodes[0].sizePercent * 0.85,
      `Shape ${shape} overlapped: minDist=${minDist}`
    );
  }

  // Verify Hard stages across all 5 modes yield distinct shapes/modifiers/twists across consecutive levels
  const modes = [
    'number_rush',
    'shadow_memory',
    'sudden_death',
    'color_pulse',
    'rule_switch',
  ] as const;

  for (const mode of modes) {
    const shapesSeen = new Set<GridLayoutShape>();
    for (let id = 1; id <= 8; id++) {
      const cfg = generateLevelConfig({ mode, tier: 'hard', id });
      shapesSeen.add(cfg.layoutShape);
      const tiles = buildBoardTiles(cfg);
      assert.equal(tiles.length, cfg.maxNumber);
      // Verify step/start math produces strictly spaced values
      const sortedVals = tiles.map((t) => t.value).sort((a, b) => a - b);
      const start = cfg.numberStart ?? 1;
      const step = cfg.numberStep ?? 1;
      assert.equal(sortedVals[0], start);
      if (sortedVals.length > 1) {
        assert.equal(sortedVals[1] - sortedVals[0], step);
      }
      if (mode === 'rule_switch') {
        for (let stepSeed = 1; stepSeed <= 10; stepSeed++) {
          const rule = pickValidRuleForBoard(tiles, 'hard', undefined, stepSeed);
          const matching = tiles.filter((t) => doesTileSatisfyRule(t, rule, tiles));
          assert.ok(
            matching.length >= 1,
            `Rule ${rule.id} had 0 matches on hard level ${id}`
          );
        }
      }
    }
    assert.ok(
      shapesSeen.size >= 5,
      `Mode ${mode} hard stages should cycle across many shapes, got ${shapesSeen.size}`
    );
  }
});

test('reverse_rule accurately inverts selection order globally and within rule subsets', () => {
  const cfg = generateLevelConfig({ mode: 'rule_switch', tier: 'hard', id: 4 });
  const tiles = buildBoardTiles(cfg);
  const sample = tiles.slice(0, 6).map((t, idx) => ({
    ...t,
    value: (idx + 1) * 3, // 3, 6, 9, 12, 15, 18
    colorTag: (idx % 2 === 0 ? 'blue' : 'red') as 'blue' | 'red',
    shapeTag: 'circle' as const,
  }));

  const globalRevRule: ActiveRuleSpec = {
    id: 'rev-global',
    category: 'reverse_rule',
    isReversed: true,
    labelEn: 'REVERSE ORDER · Tap LARGEST number',
    labelFa: 'ترتیب معکوس',
  };
  const globalMatches = sample.filter((t) =>
    doesTileSatisfyRule(t, globalRevRule, sample)
  );
  assert.equal(globalMatches.length, 1);
  assert.equal(globalMatches[0].value, 18);

  const evenRevRule: ActiveRuleSpec = {
    id: 'rev-even',
    category: 'reverse_rule',
    requireParity: 'even',
    isReversed: true,
    labelEn: 'REVERSE · Tap LARGEST EVEN number',
    labelFa: 'معکوس زوج',
  };
  const evenMatches = sample.filter((t) =>
    doesTileSatisfyRule(t, evenRevRule, sample)
  );
  assert.equal(evenMatches.length, 1);
  assert.equal(evenMatches[0].value, 18);

  const oddRevRule: ActiveRuleSpec = {
    id: 'rev-odd',
    category: 'reverse_rule',
    requireParity: 'odd',
    isReversed: true,
    labelEn: 'REVERSE · Tap LARGEST ODD number',
    labelFa: 'معکوس فرد',
  };
  const oddMatches = sample.filter((t) =>
    doesTileSatisfyRule(t, oddRevRule, sample)
  );
  assert.equal(oddMatches.length, 1);
  assert.equal(oddMatches[0].value, 15);

  const invertedAsc: ActiveRuleSpec = {
    id: 'asc-inv',
    category: 'ascending',
    isReversed: true,
    labelEn: 'Inverted ascending',
    labelFa: 'صعودی معکوس',
  };
  const invMatches = sample.filter((t) =>
    doesTileSatisfyRule(t, invertedAsc, sample)
  );
  assert.equal(invMatches.length, 1);
  assert.equal(invMatches[0].value, 18);
});

test('Rule Switch endgame (<= 4 remaining tiles) always produces non-empty non-vacuous solvable rules', () => {
  for (const tier of ['easy', 'medium', 'hard'] as const) {
    const cfg = generateLevelConfig({ mode: 'rule_switch', tier, id: 7 });
    const fullBoard = buildBoardTiles(cfg);

    for (const remainingCount of [4, 3, 2, 1]) {
      const subset = fullBoard.slice(0, remainingCount);
      let prevCat = undefined;
      let prevId = undefined;
      for (let step = 1; step <= 6; step++) {
        const rule = pickValidRuleForBoard(
          subset,
          tier,
          prevCat,
          step,
          undefined,
          prevId
        );
        const matches = subset.filter((t) =>
          doesTileSatisfyRule(t, rule, subset)
        );
        assert.ok(
          matches.length >= 1,
          `Rule ${rule.id} (${rule.category}) matched 0 tiles on ${remainingCount}-tile ${tier} endgame`
        );
        if (remainingCount >= 2) {
          assert.ok(
            matches.length < remainingCount,
            `Rule ${rule.id} matched all ${remainingCount} endgame tiles trivially`
          );
        }
        prevCat = rule.category;
        prevId = rule.id;
      }
    }
  }
});

test('Resize bounds clamping & drifted positions remain non-overlapping and inside arena bounds', () => {
  const nodes = generateLayoutNodes('star', 25);
  const tightened = clampNodesToBounds(nodes, 2.0);
  const drifted = computeDriftedPositions(tightened, 'circular', 'dynamic', 5.5, false, 2.0);
  assert.equal(drifted.length, 25);
  for (const p of drifted) {
    assert.ok(p.xPercent >= 8 && p.xPercent <= 92);
    assert.ok(p.yPercent >= 8 && p.yPercent <= 92);
  }
});

test('Persian localization reflects 12 layouts and matches English translation keys', () => {
  assert.ok(TRANSLATIONS.fa.modes.number_rush.desc.includes('۱۲'));
  assert.ok(!TRANSLATIONS.fa.modes.number_rush.desc.includes('۸'));
  assert.deepEqual(
    Object.keys(TRANSLATIONS.en).sort(),
    Object.keys(TRANSLATIONS.fa).sort()
  );
  assert.deepEqual(
    Object.keys(TRANSLATIONS.en.shapes).sort(),
    Object.keys(TRANSLATIONS.fa.shapes).sort()
  );
  assert.equal(Object.keys(TRANSLATIONS.fa.shapes).length, 12);
});

test('Unified 360-stage bracket helpers cover 18 groups of 20 stages cleanly', () => {
  assert.equal(STAGE_BRACKETS.length, 18);
  assert.equal(STAGE_BRACKETS[0].start, 1);
  assert.equal(STAGE_BRACKETS[17].end, 360);
  assert.equal(getBracketIndexForStage(1), 0);
  assert.equal(getBracketIndexForStage(20), 0);
  assert.equal(getBracketIndexForStage(21), 1);
  assert.equal(getBracketIndexForStage(360), 17);
  const lastBracket = getStagesInBracket(17);
  assert.equal(lastBracket.length, 20);
  assert.equal(lastBracket[0], 341);
  assert.equal(lastBracket[19], 360);
});

test('Daily challenge day rollover and multi-mode/tier completion state update atomically', () => {
  const base = createFreshSave();
  const staleSave = {
    ...base,
    dailyChallenge: {
      ...base.dailyChallenge,
      date: '2026-01-01',
      completedRush: true,
      completedSuddenDeath: true,
      attemptsRemaining: 1,
      streak: 3,
      bestStreak: 3,
    },
  };

  const rolled = syncDailyChallengeDay(staleSave, '2026-12-03');
  assert.equal(rolled.dailyChallenge.date, '2026-12-03');
  assert.equal(rolled.dailyChallenge.completedRush, false);
  assert.equal(rolled.dailyChallenge.completedSuddenDeath, false);
  assert.equal(rolled.dailyChallenge.attemptsRemaining, 5);
  assert.equal(rolled.dailyChallenge.streak, 3);

  const sdCfg = generateLevelConfig({ mode: 'sudden_death', tier: 'hard', id: 1 });
  const { nextSave } = recordCompletedSession(rolled, {
    level: sdCfg,
    isDaily: true,
    timeMs: 18500,
    wrongTaps: 1,
    correctSelections: sdCfg.maxNumber,
    missedTargets: 0,
    ruleSwitchErrors: 0,
    accuracy: 97.3,
    avgResponseMs: 510,
    responseVariabilityMs: 80,
    combo: 15,
    maxCombo: 15,
    earnedStars: 3,
    score: 4800,
    xpEarned: 0,
    isNewBest: false,
    isTimeExpired: false,
    peakVelocity: 2.1,
    avgVelocity: 1.9,
    hintsUsed: 0,
    completedObjectives: sdCfg.maxNumber,
    totalObjectives: sdCfg.maxNumber,
  });

  assert.equal(nextSave.dailyChallenge.completedSuddenDeath, true);
  assert.equal(nextSave.dailyChallenge.streak, 4);
  assert.equal(nextSave.dailyChallenge.bestStreak, 4);
});



