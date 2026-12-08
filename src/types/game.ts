export type GameMode =
  | 'number_rush'
  | 'shadow_memory'
  | 'sudden_death'
  | 'color_pulse'
  | 'rule_switch';

export type DifficultyTier = 'easy' | 'medium' | 'hard';

export type DifficultyPlayMode = 'manual' | 'adaptive' | 'practice' | 'relaxed';

export type GridLayoutShape =
  | 'square'
  | 'honeycomb'
  | 'diamond'
  | 'circular'
  | 'spiral'
  | 'star'
  | 'labyrinth'
  | 'zigzag'
  | 'cross'
  | 'clusters'
  | 'vortex'
  | 'hourglass';

export type StageModifier =
  | 'normal'
  | 'reverse'
  | 'stealth'
  | 'drifting'
  | 'timebomb';

export type StealthIntensity = 'off' | 'low' | 'medium' | 'high';

export type DriftingPattern =
  | 'horizontal'
  | 'vertical'
  | 'diagonal'
  | 'circular'
  | 'orbital'
  | 'controlled_random'
  | 'alternating';

export type DriftingIntensity = 'off' | 'gentle' | 'moderate' | 'dynamic';

export type HintType =
  | 'target_highlight'
  | 'direction_hint'
  | 'memory_preview'
  | 'rule_reminder';

export type ColorPulseVariant =
  | 'color_pulse'
  | 'flash_rule'
  | 'rapid_switch'
  | 'moving_targets'
  | 'combo_challenge'
  | 'precision_mode'
  | 'time_attack'
  | 'memory_switch';

export type ParityRule = 'even' | 'odd';

export type RuleSwitchCategory =
  | 'even'
  | 'odd'
  | 'greater_than'
  | 'smaller_than'
  | 'in_range'
  | 'outside_range'
  | 'ascending'
  | 'descending'
  | 'color_match'
  | 'shape_match'
  | 'combined_logic'
  | 'reverse_rule'
  | 'memory_rule';

export type TileShape = 'circle' | 'square' | 'triangle' | 'hexagon';
export type TileColorTag = 'blue' | 'red' | 'emerald' | 'amber';

export interface ActiveRuleSpec {
  id: string;
  category: RuleSwitchCategory;
  labelEn: string;
  labelFa: string;
  subLabelEn?: string;
  subLabelFa?: string;
  threshold?: number;
  rangeMin?: number;
  rangeMax?: number;
  targetColor?: TileColorTag;
  targetShape?: TileShape;
  requireParity?: ParityRule;
  isMemoryHidden?: boolean;
  isReversed?: boolean;
}

export type AdvancedChallengeFeature =
  | 'none'
  | 'dual_task'
  | 'target_lock'
  | 'sequence_memory'
  | 'stroop_conflict';

export type CyberTheme = 'cyan' | 'magenta' | 'matrix' | 'gold' | 'vapor';
export type Language = 'en' | 'fa';
export type AppearanceMode = 'dark' | 'light';
export type HapticIntensity = 'off' | 'soft' | 'medium' | 'strong';
export type OperativeGender = 'male' | 'female' | 'cyborg';
export type MedalTier = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';
export type AccountMode = 'guest' | 'linked';

export type AvatarCharacterDesign =
  | 'futuristic'
  | 'robot'
  | 'abstract'
  | 'explorer'
  | 'scholar'
  | 'sentinel';

export type AvatarAccessory =
  | 'none'
  | 'visor'
  | 'halo'
  | 'antenna'
  | 'headphones'
  | 'glasses'
  | 'crown';

export type AvatarFrame = 'clean' | 'circuit' | 'pulse' | 'diamond' | 'elite';

export type ProfileBackground = 'slate' | 'grid' | 'horizon' | 'prism';

export interface AvatarConfig {
  design: AvatarCharacterDesign;
  primaryColor: string;
  secondaryColor: string;
  accessory: AvatarAccessory;
  frame: AvatarFrame;
  background: ProfileBackground;
  animated: boolean;
}

export interface PlayerProfile {
  anonPlayerId: string;
  name: string;
  gender: OperativeGender;
  avatar: string;
  avatarConfig: AvatarConfig;
  title: string;
  xp: number;
  playerLevel: number;
  totalPlaytimeMs: number;
  accountMode: AccountMode;
  linkedUid: string | null;
  linkedEmail: string | null;
  registeredAt: string;
  lastActiveAt: string;
}

export interface FocusModeSettings {
  enabled: boolean;
  animationIntensity: 'none' | 'minimal' | 'standard';
  backgroundMovement: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  visualDistractions: 'off' | 'low' | 'medium';
  highContrast: boolean;
  transitionEffects: boolean;
  simplifiedHud: boolean;
}

export interface AudioSettings {
  enabled: boolean;
  masterVolume: number;
  musicVolume: number;
  menuMusicVolume: number;
  gameplayMusicVolume: number;
  sfxVolume: number;
  muted: boolean;
  musicTheme: 'auto' | 'ambient' | 'focus' | 'energetic' | 'silent';
}

export interface ModeAdaptiveState {
  difficultyRating: number;
  recommendedTier: DifficultyTier;
  recentAccuracies: number[];
  recentAvgResponseMs: number[];
  recentRuleSwitchErrorRates: number[];
  lastAdjustmentReasonEn: string;
  lastAdjustmentReasonFa: string;
  sessionsTracked: number;
}

export interface SessionTelemetry {
  id: string;
  timestamp: number;
  date: string;
  mode: GameMode;
  tier: DifficultyTier;
  playMode: DifficultyPlayMode;
  levelId: number;
  score: number;
  xpEarned: number;
  timeMs: number;
  accuracy: number;
  correctSelections: number;
  incorrectSelections: number;
  missedTargets: number;
  ruleSwitchErrors: number;
  avgResponseMs: number;
  responseVariabilityMs: number;
  maxCombo: number;
  peakVelocity: number;
  hintsUsed: number;
  earnedStars: number;
  isTimeExpired: boolean;
  completedObjectives: number;
  totalObjectives: number;
  retryCount?: number;
  usedContinueAd?: boolean;
}

export interface Achievement {
  id: string;
  modeScope: GameMode | 'global';
  medalTier: MedalTier;
  titleEn: string;
  titleFa: string;
  descEn: string;
  descFa: string;
  icon: string;
  unlocked: boolean;
  unlockedAt?: string;
  progress: number;
  maxProgress: number;
  rewardUnlock?: string;
}

export interface MissionItem {
  id: string;
  period: 'daily' | 'weekly';
  mode: GameMode | 'any';
  titleEn: string;
  titleFa: string;
  target: number;
  progress: number;
  xpReward: number;
  hintReward: number;
  completed: boolean;
}

export interface LayoutNode {
  index: number;
  xPercent: number;
  yPercent: number;
  sizePercent: number;
  pathOrder: number;
  isWall?: boolean;
}

export interface LevelConfig {
  id: number;
  seed: string;
  tier: DifficultyTier;
  mode: GameMode;
  playMode: DifficultyPlayMode;
  gridSize: 4 | 5 | 6;
  layoutShape: GridLayoutShape;
  maxNumber: number;
  numberStart?: number;
  numberStep?: number;
  isReverseOrder?: boolean;
  modifier: StageModifier;
  stealthIntensity: StealthIntensity;
  driftingPattern: DriftingPattern;
  driftingIntensity: DriftingIntensity;
  targetTime3Star: number;
  targetTime2Star: number;
  timeBombLimit?: number;
  perTapFuseMs?: number;
  memoryPreviewDuration?: number;
  colorPulseVariant?: ColorPulseVariant;
  ruleSwitchAllowMulti?: boolean;
  ruleSwitchCadence?: number;
  advancedFeature: AdvancedChallengeFeature;
  disableModifiers?: boolean;
  isMilestone?: boolean;
  twistTagEn?: string;
  twistTagFa?: string;
  objectiveEn: string;
  objectiveFa: string;
  name: string;
}

export interface GridTile {
  id: number;
  value: number;
  isCleared: boolean;
  isError: boolean;
  isHinted?: boolean;
  colorTag: TileColorTag;
  shapeTag: TileShape;
  stroopWord?: 'RED' | 'BLUE' | 'GREEN' | 'AMBER';
  stroopInk?: TileColorTag;
  sequenceOrder?: number;
  xPercent: number;
  yPercent: number;
  sizePercent: number;
}

export interface LevelProgress {
  stars: number;
  bestTime: number;
  bestScore: number;
  bestAccuracy: number;
  completed: boolean;
  peakVelocity?: number;
  attempts?: number;
}

export interface DailyChallengeState {
  date: string;
  completedRush: boolean;
  completedShadow: boolean;
  completedSuddenDeath?: boolean;
  completedColorPulse: boolean;
  completedRuleSwitch: boolean;
  attemptsRemaining: number;
  lastRegenTime: number;
  rushBestTime: number;
  shadowBestTime: number;
  streak: number;
  bestStreak: number;
  streakHistory: boolean[];
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  timeMs: number;
  accuracy: number;
  mode: GameMode;
  tier: DifficultyTier;
  levelId: number;
  stars: number;
  date: string;
  rankTitle: string;
  avatar: string;
  velocity: number;
  isLocalPlayer: boolean;
  edgeVerified?: boolean;
  category: 'personal_best' | 'daily' | 'weekly' | 'campaign';
}

export interface WeeklyRankHistoryItem {
  weekId: string;
  category: string;
  rankPosition: number;
  scoreValue: number;
  periodStartIso: string;
  periodEndIso: string;
}

export interface StageGroupRule {
  groupIndex: number;
  startStage: number;
  endStage: number;
  requiredStars: number;
  requiredXp: number;
}

export interface DifficultyStarThreshold {
  minCompletionScore: number;
  oneStarScore: number;
  twoStarScore: number;
  threeStarScore: number;
  twoStarAccuracy: number;
  threeStarAccuracy: number;
}

export interface ProgressionConfigData {
  configKey: string;
  groupSize: number;
  groupRules: StageGroupRule[];
  starThresholds: Record<GameMode, Record<DifficultyTier, DifficultyStarThreshold>>;
}

export interface StageSnapshot {
  tiles: GridTile[];
  elapsedMs: number;
  correctSelections: number;
  wrongTaps: number;
  ruleSwitchErrors: number;
  combo: number;
  maxCombo: number;
  stepIndex: number;
  parityRule: ParityRule;
  activeRule: ActiveRuleSpec;
  hintPenaltyTotal: number;
  hintsUsed: number;
}

export type GameSpeedPreset = 'relaxed' | 'balanced' | 'fast';

export type RewardedAdPlacement =
  | 'success_pulse_points'
  | 'failure_continue'
  | 'extra_daily_attempt'
  | 'hint_tokens'
  | 'post_round_xp'
  | 'neon_boost';

export interface RewardedAdState {
  claimedTransactionIds: string[];
  dailyAdsWatched: number;
  lastAdDate: string;
  lastAdAt: number;
  consentAccepted: boolean;
  tempBoostUntil: number;
}

export interface FriendChallengeRecord {
  id: string;
  code: string;
  mode: GameMode;
  tier: DifficultyTier;
  layoutShape: GridLayoutShape;
  challengerName: string;
  challengerScore: number;
  challengerTimeMs: number;
  challengerAccuracy: number;
  myScore?: number;
  myTimeMs?: number;
  myAccuracy?: number;
  createdAt: string;
}

export interface UserGameSave {
  schemaVersion: number;
  hasSeenOnboarding: boolean;
  hasCompletedFirstRunOnboarding: boolean;
  profile: PlayerProfile;
  language: Language;
  appearanceMode: AppearanceMode;
  gameSpeed: GameSpeedPreset;
  hapticIntensity: HapticIntensity;
  audioSettings: AudioSettings;
  focusMode: FocusModeSettings;
  currentTheme: CyberTheme;
  unlockedThemes: CyberTheme[];
  unlockedCosmetics: string[];
  hintTokens: number;
  retryTickets: number;
  pulsePoints: number;
  totalWins: number;
  totalFailures: number;
  oneStarWins: number;
  twoStarWins: number;
  threeStarWins: number;
  unlockedModes: Record<GameMode, boolean>;
  seenModeTutorials: Record<GameMode, boolean>;
  analyticsConsent: boolean | null;
  adaptiveDifficultyEnabled: boolean;
  adaptiveState: Record<GameMode, ModeAdaptiveState>;
  preferredPlayMode: Record<GameMode, DifficultyPlayMode>;
  shadowPreviewOverrideMs: number | null;
  shadowDisableModifiers: boolean;
  disableAudioDualTask: boolean;
  unlockedLevels: Record<GameMode, Record<DifficultyTier, number>>;
  levelProgress: Record<string, LevelProgress>;
  totalStars: number;
  highScore: number;
  totalGamesPlayed: number;
  totalChallengesCompleted: number;
  perfectClears: number;
  peakOverallVelocity: number;
  achievements: Record<string, Achievement>;
  missions: MissionItem[];
  claimedMissionIds: string[];
  lastDailyMissionDate: string;
  lastWeeklyMissionWeek: string;
  dailyChallenge: DailyChallengeState;
  sessionHistory: SessionTelemetry[];
  leaderboard: LeaderboardEntry[];
  weeklyRankHistory: WeeklyRankHistoryItem[];
  friendChallenges: FriendChallengeRecord[];
  rewardedAdState: RewardedAdState;
  privacyLocalOnlyAck: boolean;
  syncVersion: number;
}

export interface GamePlayState {
  level: LevelConfig;
  isDaily: boolean;
  isGhostChallenge?: boolean;
  ghostTargetTimeMs?: number;
  friendChallengeCode?: string;
  sessionNonce?: string;
  retryCount?: number;
  usedContinueAd?: boolean;
  usedFreeRetry?: boolean;
  timeMs: number;
  wrongTaps: number;
  correctSelections: number;
  missedTargets: number;
  ruleSwitchErrors: number;
  accuracy: number;
  avgResponseMs: number;
  responseVariabilityMs: number;
  combo: number;
  maxCombo: number;
  earnedStars: number;
  starsDelta?: number;
  score: number;
  xpEarned: number;
  isDuplicateReplay?: boolean;
  previousPlayerLevel?: number;
  newPlayerLevel?: number;
  isNewBest: boolean;
  isTimeExpired: boolean;
  isBombExploded?: boolean;
  peakVelocity: number;
  avgVelocity: number;
  hintsUsed: number;
  completedObjectives: number;
  totalObjectives: number;
  adaptiveNoticeEn?: string;
  adaptiveNoticeFa?: string;
  unlockedAchievementIds?: string[];
  unlockedCosmeticIds?: string[];
  completedMissionTitles?: string[];
  rewardedXpClaimed?: boolean;
  pulsePointsRewardClaimed?: boolean;
  failureSnapshot?: StageSnapshot;
}
