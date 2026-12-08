import {
  AccountMode,
  AppearanceMode,
  AudioSettings,
  AvatarConfig,
  CyberTheme,
  DifficultyTier,
  FocusModeSettings,
  GameMode,
  GameSpeedPreset,
  HapticIntensity,
  Language,
  RewardedAdState,
  UserGameSave,
  WeeklyRankHistoryItem,
} from '../../types/game';
import { createInitialAdaptiveState } from '../../engines/adaptive-difficulty/adaptiveEngine';
import {
  createInitialAchievements,
  generateDailyMissions,
  generateWeeklyMissions,
} from '../../engines/progression/progressionEngine';

export const CURRENT_SCHEMA_VERSION = 8;
export const STORAGE_KEY_V8 = 'neon_pulse_save_v8';
export const STORAGE_KEY_V7 = 'neon_pulse_save_v7';
export const STORAGE_KEY_V6 = 'neon_pulse_save_v6';
export const LEGACY_KEYS = [
  'neon_pulse_save_v7',
  'neon_pulse_save_v6',
  'neon_pulse_save_v5',
  'neon_pulse_save_v4',
];

const ALL_MODES: GameMode[] = [
  'number_rush',
  'shadow_memory',
  'sudden_death',
  'color_pulse',
  'rule_switch',
];

export function generatePlayerUuid(): string {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
      return globalThis.crypto.randomUUID();
    }
  } catch {
    // Fallback below
  }
  const s4 = () =>
    Math.floor((1 + Math.random()) * 0x10000)
      .toString(16)
      .substring(1);
  return `${s4()}${s4()}-${s4()}-4${s4().slice(1)}-a${s4().slice(1)}-${s4()}${s4()}${s4()}`;
}

/**
 * Returns YYYY-MM-DD in the player's LOCAL calendar timezone (crucial for Iran UTC+3:30).
 */
export function getTodayDateString(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekKey(now = new Date()): string {
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now.getTime() - startOfYear.getTime()) / 86400000);
  const week = Math.ceil((days + startOfYear.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${week}`;
}

export function sanitizeName(raw: unknown, defaultFallback = 'Operative'): string {
  if (typeof raw !== 'string') return defaultFallback;
  const cleaned = raw.replace(/[<>]/g, '').trim().slice(0, 20);
  return cleaned.length > 0 ? cleaned : defaultFallback;
}

export function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, val));
}

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  design: 'futuristic',
  primaryColor: '#00f3ff',
  secondaryColor: '#6366f1',
  accessory: 'none',
  frame: 'clean',
  background: 'slate',
  animated: true,
};

export const DEFAULT_FOCUS_SETTINGS: FocusModeSettings = {
  enabled: false,
  animationIntensity: 'standard',
  backgroundMovement: true,
  musicEnabled: true,
  sfxEnabled: true,
  visualDistractions: 'medium',
  highContrast: false,
  transitionEffects: true,
  simplifiedHud: false,
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  enabled: true,
  masterVolume: 0.85,
  musicVolume: 0.55,
  menuMusicVolume: 0.85,
  gameplayMusicVolume: 0.8,
  sfxVolume: 0.85,
  muted: false,
  musicTheme: 'auto',
};

export function createDefaultRewardedAdState(today = getTodayDateString()): RewardedAdState {
  return {
    claimedTransactionIds: [],
    dailyAdsWatched: 0,
    lastAdDate: today,
    lastAdAt: 0,
    consentAccepted: false,
    tempBoostUntil: 0,
  };
}

export function createFreshSave(): UserGameSave {
  const today = getTodayDateString();
  const week = getWeekKey();
  const nowIso = new Date().toISOString();

  const unlockedLevels: Record<GameMode, Record<DifficultyTier, number>> = {
    number_rush: { easy: 1, medium: 1, hard: 1 },
    shadow_memory: { easy: 1, medium: 1, hard: 1 },
    sudden_death: { easy: 1, medium: 1, hard: 1 },
    color_pulse: { easy: 1, medium: 1, hard: 1 },
    rule_switch: { easy: 1, medium: 1, hard: 1 },
  };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    hasSeenOnboarding: true,
    hasCompletedFirstRunOnboarding: false,
    profile: {
      anonPlayerId: generatePlayerUuid(),
      name: 'بازیکن',
      gender: 'cyborg',
      avatar: 'futuristic',
      avatarConfig: { ...DEFAULT_AVATAR_CONFIG },
      title: 'تازه‌وارد',
      xp: 0,
      playerLevel: 1,
      totalPlaytimeMs: 0,
      accountMode: 'guest',
      linkedUid: null,
      linkedEmail: null,
      registeredAt: nowIso,
      lastActiveAt: nowIso,
    },
    language: 'fa',
    appearanceMode: 'dark',
    gameSpeed: 'relaxed',
    hapticIntensity: 'medium',
    audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
    focusMode: { ...DEFAULT_FOCUS_SETTINGS },
    currentTheme: 'cyan',
    unlockedThemes: ['cyan', 'magenta'],
    unlockedCosmetics: ['frame:clean', 'accessory:none', 'bg:slate'],
    hintTokens: 5,
    retryTickets: 3,
    pulsePoints: 0,
    totalWins: 0,
    totalFailures: 0,
    oneStarWins: 0,
    twoStarWins: 0,
    threeStarWins: 0,
    unlockedModes: {
      number_rush: true,
      shadow_memory: true,
      sudden_death: true,
      color_pulse: true,
      rule_switch: true,
    },
    seenModeTutorials: {
      number_rush: false,
      shadow_memory: false,
      sudden_death: false,
      color_pulse: false,
      rule_switch: false,
    },
    analyticsConsent: null,
    adaptiveDifficultyEnabled: true,
    adaptiveState: createInitialAdaptiveState(),
    preferredPlayMode: {
      number_rush: 'adaptive',
      shadow_memory: 'adaptive',
      sudden_death: 'manual',
      color_pulse: 'adaptive',
      rule_switch: 'adaptive',
    },
    shadowPreviewOverrideMs: null,
    shadowDisableModifiers: false,
    disableAudioDualTask: false,
    unlockedLevels,
    levelProgress: {},
    totalStars: 0,
    highScore: 0,
    totalGamesPlayed: 0,
    totalChallengesCompleted: 0,
    perfectClears: 0,
    peakOverallVelocity: 0,
    achievements: createInitialAchievements(),
    missions: [...generateDailyMissions(today), ...generateWeeklyMissions(week)],
    claimedMissionIds: [],
    lastDailyMissionDate: today,
    lastWeeklyMissionWeek: week,
    dailyChallenge: {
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
      streak: 0,
      bestStreak: 0,
      streakHistory: [],
    },
    sessionHistory: [],
    leaderboard: [],
    weeklyRankHistory: [],
    friendChallenges: [],
    rewardedAdState: createDefaultRewardedAdState(today),
    privacyLocalOnlyAck: true,
    syncVersion: 1,
  };
}

/**
 * Migrates v4/v5/v6/v7 saves or recovers partial/corrupt JSON into a valid v8 save.
 */
export function migrateAndValidateSave(raw: unknown): UserGameSave {
  const base = createFreshSave();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const lang: Language = obj.language === 'en' ? 'en' : 'fa';
  const appearance: AppearanceMode = obj.appearanceMode === 'light' ? 'light' : 'dark';
  const validSpeeds: GameSpeedPreset[] = ['relaxed', 'balanced', 'fast'];
  const gameSpeed: GameSpeedPreset = validSpeeds.includes(obj.gameSpeed as GameSpeedPreset)
    ? (obj.gameSpeed as GameSpeedPreset)
    : 'relaxed';

  const validHaptics: HapticIntensity[] = ['off', 'soft', 'medium', 'strong'];
  const haptic: HapticIntensity = validHaptics.includes(obj.hapticIntensity as HapticIntensity)
    ? (obj.hapticIntensity as HapticIntensity)
    : 'medium';

  const validThemes: CyberTheme[] = ['cyan', 'magenta', 'matrix', 'gold', 'vapor'];
  const currentTheme: CyberTheme = validThemes.includes(obj.currentTheme as CyberTheme)
    ? (obj.currentTheme as CyberTheme)
    : 'cyan';

  const rawProfile = (obj.profile && typeof obj.profile === 'object'
    ? obj.profile
    : {}) as Record<string, unknown>;

  const rawAvatarCfg = (rawProfile.avatarConfig &&
  typeof rawProfile.avatarConfig === 'object'
    ? rawProfile.avatarConfig
    : {}) as Record<string, unknown>;

  const rawUnlocked = (obj.unlockedLevels && typeof obj.unlockedLevels === 'object'
    ? obj.unlockedLevels
    : {}) as Record<string, unknown>;

  const unlockedLevels = { ...base.unlockedLevels };
  for (const mode of ALL_MODES) {
    const modeObj = rawUnlocked[mode];
    if (modeObj && typeof modeObj === 'object') {
      const mRec = modeObj as Record<string, unknown>;
      unlockedLevels[mode] = {
        easy: Math.round(clampNumber(mRec.easy, 1, 360, 1)),
        medium: Math.round(clampNumber(mRec.medium, 1, 360, 1)),
        hard: Math.round(clampNumber(mRec.hard, 1, 360, 1)),
      };
    }
  }
  if (rawUnlocked.rush && typeof rawUnlocked.rush === 'object') {
    const legacyRush = rawUnlocked.rush as Record<string, unknown>;
    unlockedLevels.number_rush = {
      easy: Math.round(clampNumber(legacyRush.easy, 1, 360, 1)),
      medium: Math.round(clampNumber(legacyRush.medium, 1, 360, 1)),
      hard: Math.round(clampNumber(legacyRush.hard, 1, 360, 1)),
    };
  }
  if (rawUnlocked.shadow && typeof rawUnlocked.shadow === 'object') {
    const legacyShadow = rawUnlocked.shadow as Record<string, unknown>;
    unlockedLevels.shadow_memory = {
      easy: Math.round(clampNumber(legacyShadow.easy, 1, 360, 1)),
      medium: Math.round(clampNumber(legacyShadow.medium, 1, 360, 1)),
      hard: Math.round(clampNumber(legacyShadow.hard, 1, 360, 1)),
    };
  }

  const rawLb = Array.isArray(obj.leaderboard) ? obj.leaderboard : [];
  const safeLeaderboard = rawLb
    .filter(
      (e): e is UserGameSave['leaderboard'][number] =>
        !!e &&
        typeof e === 'object' &&
        (e as Record<string, unknown>).isLocalPlayer === true &&
        typeof (e as Record<string, unknown>).score === 'number'
    )
    .map((e) => ({
      ...e,
      edgeVerified: undefined,
    }));

  const rawAudio = (obj.audioSettings && typeof obj.audioSettings === 'object'
    ? obj.audioSettings
    : {}) as Record<string, unknown>;

  const legacyVol = typeof obj.soundVolume === 'number' ? obj.soundVolume : undefined;

  const rawFocus = (obj.focusMode && typeof obj.focusMode === 'object'
    ? obj.focusMode
    : {}) as Record<string, unknown>;

  const rawDaily = (obj.dailyChallenge && typeof obj.dailyChallenge === 'object'
    ? obj.dailyChallenge
    : {}) as Record<string, unknown>;

  const today = getTodayDateString();
  const week = getWeekKey();
  const isNewDay = rawDaily.date !== today;

  const existingAchievements = (obj.achievements && typeof obj.achievements === 'object'
    ? obj.achievements
    : {}) as Record<string, Partial<UserGameSave['achievements'][string]>>;

  const mergedAchievements = { ...base.achievements };
  for (const key of Object.keys(mergedAchievements)) {
    const prev = existingAchievements[key];
    if (prev && typeof prev === 'object') {
      mergedAchievements[key] = {
        ...mergedAchievements[key],
        unlocked: Boolean(prev.unlocked),
        unlockedAt: typeof prev.unlockedAt === 'string' ? prev.unlockedAt : undefined,
        progress: clampNumber(
          prev.progress,
          0,
          mergedAchievements[key].maxProgress,
          0
        ),
      };
    }
  }

  const savedMissions = Array.isArray(obj.missions) ? obj.missions : [];
  const dailyMissions =
    obj.lastDailyMissionDate === today && savedMissions.some((m: { period?: string }) => m.period === 'daily')
      ? savedMissions.filter((m: { period?: string }) => m.period === 'daily')
      : generateDailyMissions(today);
  const weeklyMissions =
    obj.lastWeeklyMissionWeek === week && savedMissions.some((m: { period?: string }) => m.period === 'weekly')
      ? savedMissions.filter((m: { period?: string }) => m.period === 'weekly')
      : generateWeeklyMissions(week);

  const rawAds = (obj.rewardedAdState && typeof obj.rewardedAdState === 'object'
    ? obj.rewardedAdState
    : {}) as Record<string, unknown>;
  const isAdNewDay = rawAds.lastAdDate !== today;

  const defaultName = lang === 'fa' ? 'بازیکن' : 'Operative';
  const defaultTitle = lang === 'fa' ? 'تازه‌وارد' : 'Newcomer';

  const claimedMissionIds = Array.isArray(obj.claimedMissionIds)
    ? obj.claimedMissionIds.filter((id): id is string => typeof id === 'string').slice(-100)
    : [];
  for (const m of [...dailyMissions, ...weeklyMissions]) {
    if (m.completed && !claimedMissionIds.includes(m.id)) {
      claimedMissionIds.push(m.id);
    }
  }

  const validAccountModes: AccountMode[] = ['guest', 'linked'];
  const accountMode: AccountMode = validAccountModes.includes(rawProfile.accountMode as AccountMode)
    ? (rawProfile.accountMode as AccountMode)
    : typeof rawProfile.linkedUid === 'string' && rawProfile.linkedUid.trim().length > 0
      ? 'linked'
      : 'guest';

  const anonPlayerId =
    typeof rawProfile.anonPlayerId === 'string' && rawProfile.anonPlayerId.trim().length >= 8
      ? rawProfile.anonPlayerId.trim().slice(0, 64)
      : base.profile.anonPlayerId;

  const registeredAt =
    typeof rawProfile.registeredAt === 'string' && !Number.isNaN(Date.parse(rawProfile.registeredAt))
      ? rawProfile.registeredAt
      : base.profile.registeredAt;
  const lastActiveAt =
    typeof rawProfile.lastActiveAt === 'string' && !Number.isNaN(Date.parse(rawProfile.lastActiveAt))
      ? rawProfile.lastActiveAt
      : new Date().toISOString();

  const rawUnlockedModes = (obj.unlockedModes && typeof obj.unlockedModes === 'object'
    ? obj.unlockedModes
    : {}) as Record<string, unknown>;
  const unlockedModes = { ...base.unlockedModes };
  for (const mode of ALL_MODES) {
    if (typeof rawUnlockedModes[mode] === 'boolean') {
      unlockedModes[mode] = rawUnlockedModes[mode] as boolean;
    }
  }

  const rawSeenTutorials = (obj.seenModeTutorials && typeof obj.seenModeTutorials === 'object'
    ? obj.seenModeTutorials
    : {}) as Record<string, unknown>;
  const seenModeTutorials = { ...base.seenModeTutorials };
  for (const mode of ALL_MODES) {
    if (typeof rawSeenTutorials[mode] === 'boolean') {
      seenModeTutorials[mode] = rawSeenTutorials[mode] as boolean;
    }
  }

  const weeklyRankHistory = Array.isArray(obj.weeklyRankHistory)
    ? (obj.weeklyRankHistory as WeeklyRankHistoryItem[]).filter(
        (w) => w && typeof w === 'object' && typeof w.weekId === 'string'
      ).slice(0, 30)
    : [];

  return {
    ...base,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    hasSeenOnboarding:
      typeof obj.hasSeenOnboarding === 'boolean'
        ? obj.hasSeenOnboarding
        : true,
    hasCompletedFirstRunOnboarding:
      typeof obj.hasCompletedFirstRunOnboarding === 'boolean'
        ? obj.hasCompletedFirstRunOnboarding
        : typeof obj.totalGamesPlayed === 'number' && obj.totalGamesPlayed > 0,
    profile: {
      anonPlayerId,
      name: sanitizeName(rawProfile.name, defaultName),
      gender:
        rawProfile.gender === 'male' ||
        rawProfile.gender === 'female' ||
        rawProfile.gender === 'cyborg'
          ? rawProfile.gender
          : 'cyborg',
      avatar:
        typeof rawProfile.avatar === 'string'
          ? rawProfile.avatar.slice(0, 24)
          : 'futuristic',
      avatarConfig: {
        ...DEFAULT_AVATAR_CONFIG,
        ...rawAvatarCfg,
      } as AvatarConfig,
      title:
        typeof rawProfile.title === 'string'
          ? sanitizeName(rawProfile.title, defaultTitle)
          : defaultTitle,
      xp: Math.round(clampNumber(rawProfile.xp, 0, 10_000_000, 0)),
      playerLevel: Math.round(clampNumber(rawProfile.playerLevel, 1, 99, 1)),
      totalPlaytimeMs: Math.round(
        clampNumber(rawProfile.totalPlaytimeMs, 0, 10_000_000_000, 0)
      ),
      accountMode,
      linkedUid: typeof rawProfile.linkedUid === 'string' ? rawProfile.linkedUid : null,
      linkedEmail: typeof rawProfile.linkedEmail === 'string' ? rawProfile.linkedEmail : null,
      registeredAt,
      lastActiveAt,
    },
    language: lang,
    appearanceMode: appearance,
    gameSpeed,
    hapticIntensity: haptic,
    audioSettings: {
      enabled: typeof rawAudio.enabled === 'boolean' ? rawAudio.enabled : true,
      masterVolume: clampNumber(
        rawAudio.masterVolume ?? legacyVol,
        0,
        1,
        base.audioSettings.masterVolume
      ),
      musicVolume: clampNumber(
        rawAudio.musicVolume,
        0,
        1,
        base.audioSettings.musicVolume
      ),
      menuMusicVolume: clampNumber(
        rawAudio.menuMusicVolume,
        0,
        1,
        base.audioSettings.menuMusicVolume
      ),
      gameplayMusicVolume: clampNumber(
        rawAudio.gameplayMusicVolume,
        0,
        1,
        base.audioSettings.gameplayMusicVolume
      ),
      sfxVolume: clampNumber(
        rawAudio.sfxVolume ?? legacyVol,
        0,
        1,
        base.audioSettings.sfxVolume
      ),
      muted: typeof rawAudio.muted === 'boolean' ? rawAudio.muted : obj.soundEnabled === false,
      musicTheme:
        rawAudio.musicTheme === 'ambient' ||
        rawAudio.musicTheme === 'focus' ||
        rawAudio.musicTheme === 'energetic' ||
        rawAudio.musicTheme === 'silent' ||
        rawAudio.musicTheme === 'auto'
          ? rawAudio.musicTheme
          : 'auto',
    },
    focusMode: {
      ...DEFAULT_FOCUS_SETTINGS,
      ...rawFocus,
    } as FocusModeSettings,
    currentTheme,
    unlockedThemes: Array.isArray(obj.unlockedThemes)
      ? (obj.unlockedThemes.filter((t) =>
          validThemes.includes(t as CyberTheme)
        ) as CyberTheme[])
      : base.unlockedThemes,
    unlockedCosmetics: Array.isArray(obj.unlockedCosmetics)
      ? obj.unlockedCosmetics.filter((c): c is string => typeof c === 'string')
      : base.unlockedCosmetics,
    hintTokens: Math.round(clampNumber(obj.hintTokens, 0, 999, 5)),
    retryTickets: Math.round(clampNumber(obj.retryTickets, 0, 999, 3)),
    pulsePoints: Math.round(clampNumber(obj.pulsePoints, 0, 100_000_000, 0)),
    totalWins: Math.round(clampNumber(obj.totalWins, 0, 1_000_000, 0)),
    totalFailures: Math.round(clampNumber(obj.totalFailures, 0, 1_000_000, 0)),
    oneStarWins: Math.round(clampNumber(obj.oneStarWins, 0, 1_000_000, 0)),
    twoStarWins: Math.round(clampNumber(obj.twoStarWins, 0, 1_000_000, 0)),
    threeStarWins: Math.round(clampNumber(obj.threeStarWins, 0, 1_000_000, 0)),
    unlockedModes,
    seenModeTutorials,
    analyticsConsent:
      typeof obj.analyticsConsent === 'boolean' ? obj.analyticsConsent : null,
    adaptiveDifficultyEnabled:
      typeof obj.adaptiveDifficultyEnabled === 'boolean'
        ? obj.adaptiveDifficultyEnabled
        : true,
    adaptiveState:
      obj.adaptiveState && typeof obj.adaptiveState === 'object'
        ? { ...base.adaptiveState, ...(obj.adaptiveState as UserGameSave['adaptiveState']) }
        : base.adaptiveState,
    preferredPlayMode:
      obj.preferredPlayMode && typeof obj.preferredPlayMode === 'object'
        ? {
            ...base.preferredPlayMode,
            ...(obj.preferredPlayMode as UserGameSave['preferredPlayMode']),
          }
        : base.preferredPlayMode,
    shadowPreviewOverrideMs:
      typeof obj.shadowPreviewOverrideMs === 'number'
        ? clampNumber(obj.shadowPreviewOverrideMs, 1500, 12000, 4500)
        : null,
    shadowDisableModifiers: Boolean(obj.shadowDisableModifiers),
    disableAudioDualTask: Boolean(obj.disableAudioDualTask),
    unlockedLevels,
    levelProgress:
      obj.levelProgress && typeof obj.levelProgress === 'object'
        ? (obj.levelProgress as UserGameSave['levelProgress'])
        : {},
    totalStars: Math.round(clampNumber(obj.totalStars, 0, 100000, 0)),
    highScore: Math.round(clampNumber(obj.highScore, 0, 100_000_000, 0)),
    totalGamesPlayed: Math.round(clampNumber(obj.totalGamesPlayed, 0, 1_000_000, 0)),
    totalChallengesCompleted: Math.round(
      clampNumber(obj.totalChallengesCompleted, 0, 1_000_000, 0)
    ),
    perfectClears: Math.round(clampNumber(obj.perfectClears, 0, 1_000_000, 0)),
    peakOverallVelocity: clampNumber(obj.peakOverallVelocity, 0, 50, 0),
    achievements: mergedAchievements,
    missions: [...dailyMissions, ...weeklyMissions],
    claimedMissionIds,
    lastDailyMissionDate: today,
    lastWeeklyMissionWeek: week,
    dailyChallenge: {
      date: today,
      completedRush: isNewDay ? false : Boolean(rawDaily.completedRush),
      completedShadow: isNewDay ? false : Boolean(rawDaily.completedShadow),
      completedSuddenDeath: isNewDay ? false : Boolean(rawDaily.completedSuddenDeath),
      completedColorPulse: isNewDay ? false : Boolean(rawDaily.completedColorPulse),
      completedRuleSwitch: isNewDay ? false : Boolean(rawDaily.completedRuleSwitch),
      attemptsRemaining: isNewDay
        ? 5
        : Math.round(clampNumber(rawDaily.attemptsRemaining, 0, 6, 5)),
      lastRegenTime:
        typeof rawDaily.lastRegenTime === 'number'
          ? rawDaily.lastRegenTime
          : Date.now(),
      rushBestTime: isNewDay ? 0 : clampNumber(rawDaily.rushBestTime, 0, 3_600_000, 0),
      shadowBestTime: isNewDay ? 0 : clampNumber(rawDaily.shadowBestTime, 0, 3_600_000, 0),
      streak: Math.round(clampNumber(rawDaily.streak, 0, 3650, 0)),
      bestStreak: Math.round(clampNumber(rawDaily.bestStreak, 0, 3650, 0)),
      streakHistory: Array.isArray(rawDaily.streakHistory)
        ? rawDaily.streakHistory.slice(-14).map(Boolean)
        : [],
    },
    sessionHistory: Array.isArray(obj.sessionHistory)
      ? obj.sessionHistory.slice(-120)
      : [],
    leaderboard: safeLeaderboard,
    weeklyRankHistory,
    friendChallenges: [],
    rewardedAdState: {
      claimedTransactionIds: Array.isArray(rawAds.claimedTransactionIds)
        ? rawAds.claimedTransactionIds.filter((id): id is string => typeof id === 'string').slice(-100)
        : [],
      dailyAdsWatched: isAdNewDay
        ? 0
        : Math.round(clampNumber(rawAds.dailyAdsWatched, 0, 20, 0)),
      lastAdDate: today,
      lastAdAt: clampNumber(rawAds.lastAdAt, 0, 99_999_999_999_999, 0),
      consentAccepted: Boolean(rawAds.consentAccepted),
      tempBoostUntil: clampNumber(rawAds.tempBoostUntil, 0, 99_999_999_999_999, 0),
    },
    privacyLocalOnlyAck:
      typeof obj.privacyLocalOnlyAck === 'boolean' ? obj.privacyLocalOnlyAck : true,
    syncVersion: Math.round(clampNumber(obj.syncVersion, 1, 10_000_000, 1)),
  };
}
