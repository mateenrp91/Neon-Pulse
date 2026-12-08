import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  role: text('role').notNull().default('player'), // 'player' | 'admin'
  displayName: text('display_name').notNull().default('بازیکن'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const playerProfiles = pgTable('player_profiles', {
  id: serial('id').primaryKey(),
  anonPlayerId: text('anon_player_id').notNull().unique(),
  uid: text('uid')
    .references(() => users.uid, { onDelete: 'set null' })
    .unique(),
  displayName: text('display_name').notNull().default('بازیکن'),
  avatar: text('avatar').notNull().default('futuristic'),
  avatarConfig: jsonb('avatar_config').notNull(),
  xp: integer('xp').notNull().default(0),
  playerLevel: integer('player_level').notNull().default(1),
  totalStars: integer('total_stars').notNull().default(0),
  retryTickets: integer('retry_tickets').notNull().default(3),
  pulsePoints: integer('pulse_points').notNull().default(0),
  totalWins: integer('total_wins').notNull().default(0),
  totalFailures: integer('total_failures').notNull().default(0),
  oneStarWins: integer('one_star_wins').notNull().default(0),
  twoStarWins: integer('two_star_wins').notNull().default(0),
  threeStarWins: integer('three_star_wins').notNull().default(0),
  unlockedModes: jsonb('unlocked_modes').notNull(),
  unlockedStages: jsonb('unlocked_stages').notNull(),
  seenModeTutorials: jsonb('seen_mode_tutorials').notNull(),
  preferences: jsonb('preferences').notNull(),
  syncVersion: integer('sync_version').notNull().default(1),
  registeredAt: timestamp('registered_at').defaultNow().notNull(),
  lastActiveAt: timestamp('last_active_at').defaultNow().notNull(),
});

export const stageProgress = pgTable(
  'stage_progress',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => playerProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    mode: text('mode').notNull(),
    tier: text('tier').notNull(),
    stageNumber: integer('stage_number').notNull(),
    stars: integer('stars').notNull().default(0),
    bestScore: integer('best_score').notNull().default(0),
    bestTimeMs: integer('best_time_ms').notNull().default(0),
    bestAccuracy: doublePrecision('best_accuracy').notNull().default(0),
    completed: boolean('completed').notNull().default(false),
    attempts: integer('attempts').notNull().default(1),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('stage_progress_unique_idx').on(
      table.profileId,
      table.mode,
      table.tier,
      table.stageNumber
    ),
  ]
);

export const gameSessions = pgTable('game_sessions', {
  id: serial('id').primaryKey(),
  sessionNonce: text('session_nonce').notNull().unique(),
  profileId: integer('profile_id')
    .references(() => playerProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  mode: text('mode').notNull(),
  tier: text('tier').notNull(),
  stageNumber: integer('stage_number').notNull(),
  score: integer('score').notNull(),
  xpEarned: integer('xp_earned').notNull().default(0),
  starsEarned: integer('stars_earned').notNull().default(0),
  timeMs: integer('time_ms').notNull(),
  accuracy: doublePrecision('accuracy').notNull(),
  wrongTaps: integer('wrong_taps').notNull().default(0),
  correctSelections: integer('correct_selections').notNull().default(0),
  retryCount: integer('retry_count').notNull().default(0),
  usedContinueAd: boolean('used_continue_ad').notNull().default(false),
  isVictory: boolean('is_victory').notNull(),
  isDaily: boolean('is_daily').notNull().default(false),
  validationStatus: text('validation_status').notNull().default('valid'), // 'valid' | 'flagged' | 'rejected'
  validationNotes: text('validation_notes'),
  reviewedBy: text('reviewed_by'),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weeklyLeaderboardEntries = pgTable(
  'weekly_leaderboard_entries',
  {
    id: serial('id').primaryKey(),
    weekId: text('week_id').notNull(), // UTC week key e.g. '2026-W49'
    mode: text('mode').notNull(),
    profileId: integer('profile_id')
      .references(() => playerProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    anonPlayerId: text('anon_player_id').notNull(),
    displayName: text('display_name').notNull(),
    avatar: text('avatar').notNull().default('futuristic'),
    bestScore: integer('best_score').notNull(),
    bestTimeMs: integer('best_time_ms').notNull(),
    bestAccuracy: doublePrecision('best_accuracy').notNull(),
    normalizedScore: doublePrecision('normalized_score').notNull(),
    gamesCount: integer('games_count').notNull().default(1),
    flagged: boolean('flagged').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('weekly_lb_week_mode_profile_idx').on(
      table.weekId,
      table.mode,
      table.profileId
    ),
  ]
);

export const weeklyArchives = pgTable(
  'weekly_archives',
  {
    id: serial('id').primaryKey(),
    weekId: text('week_id').notNull(),
    category: text('category').notNull(), // 'overall' or mode
    profileId: integer('profile_id')
      .references(() => playerProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    anonPlayerId: text('anon_player_id').notNull(),
    displayName: text('display_name').notNull(),
    rankPosition: integer('rank_position').notNull(),
    scoreValue: integer('score_value').notNull(),
    periodStartIso: text('period_start_iso').notNull(),
    periodEndIso: text('period_end_iso').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('weekly_archives_unique_idx').on(
      table.weekId,
      table.category,
      table.profileId
    ),
  ]
);

export const progressionConfig = pgTable('progression_config', {
  id: serial('id').primaryKey(),
  configKey: text('config_key').notNull().unique(),
  groupSize: integer('group_size').notNull().default(20),
  groupRules: jsonb('group_rules').notNull(),
  starThresholds: jsonb('star_thresholds').notNull(),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const rewardTransactions = pgTable('reward_transactions', {
  id: serial('id').primaryKey(),
  transactionId: text('transaction_id').notNull().unique(),
  profileId: integer('profile_id')
    .references(() => playerProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  placement: text('placement').notNull(),
  pulsePointsDelta: integer('pulse_points_delta').notNull().default(0),
  stageNumber: integer('stage_number'),
  mode: text('mode'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const analyticsEvents = pgTable('analytics_events', {
  id: serial('id').primaryKey(),
  eventId: text('event_id').notNull().unique(),
  anonPlayerId: text('anon_player_id').notNull(),
  sessionId: text('session_id').notNull(),
  eventName: text('event_name').notNull(),
  mode: text('mode'),
  tier: text('tier'),
  stageNumber: integer('stage_number'),
  screenName: text('screen_name'),
  platform: text('platform').notNull().default('web'),
  appVersion: text('app_version').notNull().default('1.0.0'),
  durationMs: integer('duration_ms'),
  properties: jsonb('properties').notNull(),
  clientTimestamp: timestamp('client_timestamp').notNull(),
  receivedAt: timestamp('received_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one }) => ({
  profile: one(playerProfiles, {
    fields: [users.uid],
    references: [playerProfiles.uid],
  }),
}));

export const playerProfilesRelations = relations(playerProfiles, ({ one, many }) => ({
  user: one(users, {
    fields: [playerProfiles.uid],
    references: [users.uid],
  }),
  stages: many(stageProgress),
  sessions: many(gameSessions),
  weeklyEntries: many(weeklyLeaderboardEntries),
  rewards: many(rewardTransactions),
}));

export const stageProgressRelations = relations(stageProgress, ({ one }) => ({
  profile: one(playerProfiles, {
    fields: [stageProgress.profileId],
    references: [playerProfiles.id],
  }),
}));

export const gameSessionsRelations = relations(gameSessions, ({ one }) => ({
  profile: one(playerProfiles, {
    fields: [gameSessions.profileId],
    references: [playerProfiles.id],
  }),
}));
