import {
  GameMode,
  GamePlayState,
  LeaderboardEntry,
  SessionTelemetry,
  UserGameSave,
} from '../../types/game';
import {
  createFreshSave,
  getTodayDateString,
  getWeekKey,
  LEGACY_KEYS,
  migrateAndValidateSave,
  STORAGE_KEY_V8,
} from './migration';
import {
  clearIndexedDb,
  loadSaveFromIndexedDb,
  saveToIndexedDb,
} from './indexedDbStore';
import { evaluateAdaptiveProgression } from '../../engines/adaptive-difficulty/adaptiveEngine';
import {
  calculateXpEarned,
  getCareerXpFromCompletedStages,
  evaluatePostGameProgression,
  generateDailyMissions,
  generateWeeklyMissions,
  getLevelFromXp,
} from '../../engines/progression/progressionEngine';

const REGEN_INTERVAL_MS = 15 * 60 * 1000;

function getMemoryFallback(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSave(): UserGameSave {
  const storage = getMemoryFallback();
  if (!storage) return createFreshSave();

  try {
    const rawV8 = storage.getItem(STORAGE_KEY_V8);
    if (rawV8) {
      const parsed = JSON.parse(rawV8);
      const save = regenerateDailyAttempts(migrateAndValidateSave(parsed));
      storage.setItem(STORAGE_KEY_V8, JSON.stringify(save));
      return save;
    }

    // Attempt migration from V7 / V6 / V5 / V4
    for (const legacyKey of LEGACY_KEYS) {
      const rawLegacy = storage.getItem(legacyKey);
      if (rawLegacy) {
        const parsedLegacy = JSON.parse(rawLegacy);
        const migrated = regenerateDailyAttempts(
          migrateAndValidateSave(parsedLegacy)
        );
        storage.setItem(STORAGE_KEY_V8, JSON.stringify(migrated));
        void saveToIndexedDb(migrated);
        return migrated;
      }
    }
  } catch {
    const fresh = createFreshSave();
    try {
      storage.setItem(STORAGE_KEY_V8, JSON.stringify(fresh));
    } catch {
      // Ignore quota errors
    }
    return fresh;
  }

  const fresh = createFreshSave();
  try {
    storage.setItem(STORAGE_KEY_V8, JSON.stringify(fresh));
  } catch {
    // Ignore quota errors
  }
  return fresh;
}

/**
 * Hydrates structured IndexedDB state asynchronously on startup, reconciling with localStorage
 * without overwriting newer local changes.
 */
export async function hydrateSaveFromIndexedDb(currentSave: UserGameSave): Promise<UserGameSave> {
  const dbRaw = await loadSaveFromIndexedDb();
  if (!dbRaw || typeof dbRaw !== 'object') {
    await saveToIndexedDb(currentSave);
    return currentSave;
  }
  const dbSave = regenerateDailyAttempts(migrateAndValidateSave(dbRaw));
  if (
    dbSave.syncVersion > currentSave.syncVersion ||
    dbSave.totalGamesPlayed > currentSave.totalGamesPlayed ||
    dbSave.profile.xp > currentSave.profile.xp
  ) {
    persistSave(dbSave);
    return dbSave;
  }
  await saveToIndexedDb(currentSave);
  return currentSave;
}

export function persistSave(save: UserGameSave): void {
  const storage = getMemoryFallback();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY_V8, JSON.stringify(save));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }
  void saveToIndexedDb(save);
}

export function resetAllData(): UserGameSave {
  const fresh = createFreshSave();
  const storage = getMemoryFallback();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY_V8, JSON.stringify(fresh));
      for (const key of LEGACY_KEYS) {
        storage.removeItem(key);
      }
    } catch {
      // Ignore storage errors
    }
  }
  void clearIndexedDb().then(() => saveToIndexedDb(fresh));
  return fresh;
}

export function syncDailyChallengeDay(
  save: UserGameSave,
  today = getTodayDateString(),
  week = getWeekKey()
): UserGameSave {
  const isNewDay = save.dailyChallenge.date !== today;
  const dailyMissionsOutdated = save.lastDailyMissionDate !== today;
  const weeklyMissionsOutdated = save.lastWeeklyMissionWeek !== week;

  if (!isNewDay && !dailyMissionsOutdated && !weeklyMissionsOutdated) return save;

  const currentDaily = save.missions.filter((m) => m.period === 'daily');
  const currentWeekly = save.missions.filter((m) => m.period === 'weekly');

  const nextMissions = [
    ...(dailyMissionsOutdated ? generateDailyMissions(today) : currentDaily),
    ...(weeklyMissionsOutdated ? generateWeeklyMissions(week) : currentWeekly),
  ];

  const isAdNewDay = save.rewardedAdState?.lastAdDate !== today;

  return {
    ...save,
    lastDailyMissionDate: today,
    lastWeeklyMissionWeek: week,
    missions: nextMissions,
    rewardedAdState: {
      ...save.rewardedAdState,
      dailyAdsWatched: isAdNewDay ? 0 : save.rewardedAdState?.dailyAdsWatched ?? 0,
      lastAdDate: today,
    },
    dailyChallenge: isNewDay
      ? {
          ...save.dailyChallenge,
          date: today,
          completedRush: false,
          completedShadow: false,
          completedSuddenDeath: false,
          completedColorPulse: false,
          completedRuleSwitch: false,
          attemptsRemaining: 5,
          lastRegenTime: Date.now(),
          rushBestTime: 0,
          shadowBestTime: 0,
        }
      : save.dailyChallenge,
  };
}

export function regenerateDailyAttempts(save: UserGameSave): UserGameSave {
  const synced = syncDailyChallengeDay(save);
  const now = Date.now();
  const dc = { ...synced.dailyChallenge };
  if (dc.attemptsRemaining < 5) {
    const elapsed = now - dc.lastRegenTime;
    const regained = Math.floor(elapsed / REGEN_INTERVAL_MS);
    if (regained > 0) {
      dc.attemptsRemaining = Math.min(5, dc.attemptsRemaining + regained);
      dc.lastRegenTime =
        dc.attemptsRemaining >= 5
          ? now
          : dc.lastRegenTime + regained * REGEN_INTERVAL_MS;
    }
  } else {
    dc.lastRegenTime = now;
  }
  return { ...synced, dailyChallenge: dc };
}

export function getLevelKey(
  mode: GameMode,
  tier: string,
  id: number
): string {
  return `${mode}:${tier}:${id}`;
}

export function markFirstRunOnboardingCompleted(save: UserGameSave): UserGameSave {
  if (save.hasCompletedFirstRunOnboarding && save.hasSeenOnboarding) return save;
  const nextSave: UserGameSave = {
    ...save,
    hasSeenOnboarding: true,
    hasCompletedFirstRunOnboarding: true,
    syncVersion: save.syncVersion + 1,
  };
  persistSave(nextSave);
  return nextSave;
}

export function markModeTutorialSeen(save: UserGameSave, mode: GameMode): UserGameSave {
  if (save.seenModeTutorials?.[mode]) return save;
  const nextSave: UserGameSave = {
    ...save,
    seenModeTutorials: {
      ...save.seenModeTutorials,
      [mode]: true,
    },
    syncVersion: save.syncVersion + 1,
  };
  persistSave(nextSave);
  return nextSave;
}

export function consumeRetryTicket(save: UserGameSave): {
  ok: boolean;
  nextSave: UserGameSave;
} {
  if ((save.retryTickets ?? 0) <= 0) {
    return { ok: false, nextSave: save };
  }
  const nextSave: UserGameSave = {
    ...save,
    retryTickets: Math.max(0, save.retryTickets - 1),
    profile: {
      ...save.profile,
      lastActiveAt: new Date().toISOString(),
    },
    syncVersion: save.syncVersion + 1,
  };
  persistSave(nextSave);
  return { ok: true, nextSave };
}

export function grantPulsePoints(save: UserGameSave, delta: number): UserGameSave {
  const safeDelta = Math.max(0, Math.round(delta));
  const nextSave: UserGameSave = {
    ...save,
    pulsePoints: (save.pulsePoints ?? 0) + safeDelta,
    profile: {
      ...save.profile,
      lastActiveAt: new Date().toISOString(),
    },
    syncVersion: save.syncVersion + 1,
  };
  persistSave(nextSave);
  return nextSave;
}

export function recordCompletedSession(
  rawSave: UserGameSave,
  rawResult: GamePlayState
): {
  nextSave: UserGameSave;
  enrichedResult: GamePlayState;
} {
  const today = getTodayDateString();
  const save = syncDailyChallengeDay(rawSave, today);
  const prevLevel = getLevelFromXp(save.profile.xp).level;
  const isVictory = !rawResult.isTimeExpired && !rawResult.isBombExploded;

  const key = getLevelKey(
    rawResult.level.mode,
    rawResult.level.tier,
    rawResult.level.id
  );
  const prevStageProgress = save.levelProgress[key];
  const wasAlreadyCompleted = Boolean(!rawResult.isDaily && prevStageProgress?.completed);

  let isNewBest = false;
  if (isVictory && !rawResult.isDaily) {
    if (
      !prevStageProgress ||
      rawResult.score > prevStageProgress.bestScore ||
      rawResult.timeMs < prevStageProgress.bestTime
    ) {
      isNewBest = true;
    }
  } else if (isVictory && rawResult.score > save.highScore) {
    isNewBest = true;
  }

  const starsDelta = isVictory
    ? Math.max(0, rawResult.earnedStars - (prevStageProgress?.stars ?? 0))
    : 0;

  // Duplicate replay guard: already-completed stages never award full duplicate completion XP
  let baseXp = 0;
  if (!isVictory) {
    baseXp = calculateXpEarned({
      score: rawResult.score,
      accuracy: rawResult.accuracy,
      earnedStars: 0,
      isDaily: rawResult.isDaily,
      isTimeExpired: true,
    });
  } else if (wasAlreadyCompleted) {
    baseXp = starsDelta * 25 + (isNewBest ? 15 : 0);
  } else {
    baseXp = calculateXpEarned({
      score: rawResult.score,
      accuracy: rawResult.accuracy,
      earnedStars: rawResult.earnedStars,
      isDaily: rawResult.isDaily,
      isTimeExpired: false,
    });
  }

  const boostActive =
    typeof save.rewardedAdState?.tempBoostUntil === 'number' &&
    save.rewardedAdState.tempBoostUntil > Date.now();
  const xpEarned = boostActive && baseXp > 0 ? Math.round(baseXp * 1.25) : baseXp;

  const telemetry: SessionTelemetry = {
    id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    date: today,
    mode: rawResult.level.mode,
    tier: rawResult.level.tier,
    playMode: rawResult.level.playMode,
    levelId: rawResult.level.id,
    score: rawResult.score,
    xpEarned,
    timeMs: rawResult.timeMs,
    accuracy: rawResult.accuracy,
    correctSelections: rawResult.correctSelections,
    incorrectSelections: rawResult.wrongTaps,
    missedTargets: rawResult.missedTargets,
    ruleSwitchErrors: rawResult.ruleSwitchErrors,
    avgResponseMs: rawResult.avgResponseMs,
    responseVariabilityMs: rawResult.responseVariabilityMs,
    maxCombo: rawResult.maxCombo,
    peakVelocity: rawResult.peakVelocity,
    hintsUsed: rawResult.hintsUsed,
    earnedStars: rawResult.earnedStars,
    isTimeExpired: !isVictory,
    completedObjectives: rawResult.completedObjectives,
    totalObjectives: rawResult.totalObjectives,
    retryCount: rawResult.retryCount ?? 0,
    usedContinueAd: Boolean(rawResult.usedContinueAd),
  };

  // Adaptive Engine evaluation
  const prevAdaptive = save.adaptiveState[rawResult.level.mode];
  const adaptiveEval = evaluateAdaptiveProgression(prevAdaptive, telemetry);

  // Level progress
  const nextLevelProgress = { ...save.levelProgress };
  const nextUnlocked = {
    ...save.unlockedLevels,
    [rawResult.level.mode]: { ...save.unlockedLevels[rawResult.level.mode] },
  };

  if (!rawResult.isDaily) {
    if (isVictory) {
      nextLevelProgress[key] = {
        stars: Math.max(prevStageProgress?.stars ?? 0, rawResult.earnedStars),
        bestTime:
          prevStageProgress && prevStageProgress.bestTime > 0
            ? Math.min(prevStageProgress.bestTime, rawResult.timeMs)
            : rawResult.timeMs,
        bestScore: prevStageProgress
          ? Math.max(prevStageProgress.bestScore, rawResult.score)
          : rawResult.score,
        bestAccuracy: prevStageProgress
          ? Math.max(prevStageProgress.bestAccuracy, rawResult.accuracy)
          : rawResult.accuracy,
        completed: true,
        peakVelocity: Math.max(prevStageProgress?.peakVelocity ?? 0, rawResult.peakVelocity),
        attempts: (prevStageProgress?.attempts ?? 0) + 1,
      };

      const currentMax =
        nextUnlocked[rawResult.level.mode][rawResult.level.tier];
      if (rawResult.level.id >= currentMax) {
        nextUnlocked[rawResult.level.mode][rawResult.level.tier] = Math.min(
          360,
          rawResult.level.id + 1
        );
      }
    } else {
      nextLevelProgress[key] = {
        stars: prevStageProgress?.stars ?? 0,
        bestTime: prevStageProgress?.bestTime ?? 0,
        bestScore: prevStageProgress?.bestScore ?? 0,
        bestAccuracy: prevStageProgress?.bestAccuracy ?? 0,
        completed: Boolean(prevStageProgress?.completed),
        peakVelocity: prevStageProgress?.peakVelocity ?? 0,
        attempts: (prevStageProgress?.attempts ?? 0) + 1,
      };
    }
  }

  // Daily state
  const dc = { ...save.dailyChallenge };
  if (rawResult.isDaily && isVictory) {
    const wasAnyDone = Boolean(
      dc.completedRush ||
        dc.completedShadow ||
        dc.completedSuddenDeath ||
        dc.completedColorPulse ||
        dc.completedRuleSwitch
    );

    if (rawResult.level.mode === 'number_rush') {
      dc.completedRush = true;
      dc.rushBestTime =
        dc.rushBestTime > 0
          ? Math.min(dc.rushBestTime, rawResult.timeMs)
          : rawResult.timeMs;
    } else if (rawResult.level.mode === 'shadow_memory') {
      dc.completedShadow = true;
      dc.shadowBestTime =
        dc.shadowBestTime > 0
          ? Math.min(dc.shadowBestTime, rawResult.timeMs)
          : rawResult.timeMs;
    } else if (rawResult.level.mode === 'sudden_death') {
      dc.completedSuddenDeath = true;
    } else if (rawResult.level.mode === 'color_pulse') {
      dc.completedColorPulse = true;
    } else if (rawResult.level.mode === 'rule_switch') {
      dc.completedRuleSwitch = true;
    }

    if (!wasAnyDone) {
      dc.streak += 1;
      dc.bestStreak = Math.max(dc.bestStreak, dc.streak);
      dc.streakHistory = [...dc.streakHistory, true].slice(-14);
    }
  }

  // Evaluate progression (achievements + missions) - skip duplicate mission awards on replay wins if desired, but keep missions progressive per round
  const prog = evaluatePostGameProgression(save, rawResult, today);
  // Career XP is earned only by first-clearing unique campaign stages.
  // Replays, failed attempts, daily rounds and mission bonuses cannot accelerate player levels.
  const totalXp = getCareerXpFromCompletedStages(nextLevelProgress);
  const careerXpDelta = Math.max(0, totalXp - save.profile.xp);
  telemetry.xpEarned = careerXpDelta;
  const lvlInfo = getLevelFromXp(totalXp);

  const totalStars = Object.values(nextLevelProgress).reduce(
    (sum, lp) => sum + lp.stars,
    0
  );

  const newLbEntry: LeaderboardEntry = {
    id: telemetry.id,
    name: save.profile.name,
    score: rawResult.score,
    timeMs: rawResult.timeMs,
    accuracy: rawResult.accuracy,
    mode: rawResult.level.mode,
    tier: rawResult.level.tier,
    levelId: rawResult.level.id,
    stars: rawResult.earnedStars,
    date: today,
    rankTitle: save.language === 'fa' ? lvlInfo.rankFa : lvlInfo.rankEn,
    avatar: save.profile.avatar,
    velocity: rawResult.peakVelocity,
    isLocalPlayer: true,
    category: rawResult.isDaily ? 'daily' : 'personal_best',
  };

  const nextLeaderboard = [...save.leaderboard, newLbEntry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 60);

  const nextSave: UserGameSave = {
    ...save,
    profile: {
      ...save.profile,
      xp: totalXp,
      playerLevel: lvlInfo.level,
      title: save.language === 'fa' ? lvlInfo.rankFa : lvlInfo.rankEn,
      totalPlaytimeMs: save.profile.totalPlaytimeMs + rawResult.timeMs,
      lastActiveAt: new Date().toISOString(),
    },
    hintTokens: Math.min(
      99,
      save.hintTokens +
        prog.bonusHints +
        (!wasAlreadyCompleted && rawResult.earnedStars === 3 ? 1 : 0)
    ),
    totalWins: save.totalWins + (isVictory ? 1 : 0),
    totalFailures: save.totalFailures + (isVictory ? 0 : 1),
    oneStarWins: save.oneStarWins + (isVictory && rawResult.earnedStars === 1 ? 1 : 0),
    twoStarWins: save.twoStarWins + (isVictory && rawResult.earnedStars === 2 ? 1 : 0),
    threeStarWins: save.threeStarWins + (isVictory && rawResult.earnedStars === 3 ? 1 : 0),
    adaptiveState: {
      ...save.adaptiveState,
      [rawResult.level.mode]: adaptiveEval.nextState,
    },
    unlockedLevels: nextUnlocked,
    levelProgress: nextLevelProgress,
    totalStars,
    highScore: Math.max(save.highScore, isVictory ? rawResult.score : save.highScore),
    totalGamesPlayed: save.totalGamesPlayed + 1,
    totalChallengesCompleted:
      save.totalChallengesCompleted + (isVictory && !wasAlreadyCompleted ? 1 : 0),
    perfectClears:
      save.perfectClears + (isVictory && rawResult.wrongTaps === 0 ? 1 : 0),
    peakOverallVelocity: Math.max(save.peakOverallVelocity, rawResult.peakVelocity),
    achievements: prog.updatedAchievements,
    missions: prog.updatedMissions,
    claimedMissionIds: prog.updatedClaimedMissionIds,
    unlockedCosmetics: [...save.unlockedCosmetics, ...prog.newCosmetics],
    unlockedThemes: prog.unlockedThemes,
    dailyChallenge: dc,
    sessionHistory: [...save.sessionHistory, telemetry].slice(-120),
    leaderboard: nextLeaderboard,
    friendChallenges: [],
    syncVersion: save.syncVersion + 1,
  };

  persistSave(nextSave);

  const enrichedResult: GamePlayState = {
    ...rawResult,
    starsDelta,
    isDuplicateReplay: wasAlreadyCompleted,
    xpEarned: careerXpDelta,
    previousPlayerLevel: prevLevel,
    newPlayerLevel: lvlInfo.level,
    isNewBest,
    adaptiveNoticeEn: adaptiveEval.noticeEn,
    adaptiveNoticeFa: adaptiveEval.noticeFa,
    unlockedAchievementIds: prog.newlyUnlockedIds,
    unlockedCosmeticIds: prog.newCosmetics,
    completedMissionTitles: prog.completedMissionTitles,
  };

  return { nextSave, enrichedResult };
}
