import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  analyticsEvents,
  gameSessions,
  playerProfiles,
  progressionConfig,
  rewardTransactions,
  stageProgress,
  users,
  weeklyArchives,
  weeklyLeaderboardEntries,
} from './schema.ts';
import {
  DEFAULT_PROGRESSION_CONFIG,
} from '../engines/progression/stageGroupEngine.ts';
import {
  ALL_GAME_MODES,
  computeOverallWeeklyScore,
  getPreviousUtcWeekId,
  getUtcWeekInfo,
  normalizeModeWeeklyScore,
} from '../engines/leaderboard/weeklyRankingEngine.ts';
import {
  type RunSubmissionPayload,
  validateRunSubmission,
} from '../engines/leaderboard/antiCheatEngine.ts';
import { isAdminEmail } from '../middleware/auth.ts';
import type {
  AvatarConfig,
  DifficultyTier,
  GameMode,
  LevelProgress,
  ProgressionConfigData,
} from '../types/game.ts';

function sanitizeDisplayName(raw: unknown): string {
  if (typeof raw !== 'string') return 'بازیکن';
  const cleaned = raw.replace(/[<>]/g, '').trim().slice(0, 24);
  return cleaned.length > 0 ? cleaned : 'بازیکن';
}

export async function checkDatabaseHealth(): Promise<boolean> {
  await db.execute(sql`SELECT 1`);
  return true;
}

export async function getOrCreateUserRecord(
  uid: string,
  email: string,
  displayName?: string
) {
  try {
    const role = isAdminEmail(email) ? 'admin' : 'player';
    const cleanName = sanitizeDisplayName(displayName || email.split('@')[0]);
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    const finalRole =
      existing[0]?.role === 'admin' || role === 'admin' ? 'admin' : 'player';

    const rows = await db
      .insert(users)
      .values({
        uid,
        email,
        role: finalRole,
        displayName: cleanName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          role: finalRole,
          updatedAt: new Date(),
        },
      })
      .returning();
    return rows[0];
  } catch (err) {
    throw new Error('Failed to upsert user record', { cause: err });
  }
}

export async function getActiveProgressionConfig(): Promise<ProgressionConfigData> {
  try {
    const rows = await db
      .select()
      .from(progressionConfig)
      .where(eq(progressionConfig.configKey, 'default'))
      .limit(1);

    if (rows.length > 0) {
      return {
        configKey: rows[0].configKey,
        groupSize: rows[0].groupSize,
        groupRules: rows[0].groupRules as ProgressionConfigData['groupRules'],
        starThresholds: rows[0].starThresholds as ProgressionConfigData['starThresholds'],
      };
    }

    const inserted = await db
      .insert(progressionConfig)
      .values({
        configKey: 'default',
        groupSize: DEFAULT_PROGRESSION_CONFIG.groupSize,
        groupRules: DEFAULT_PROGRESSION_CONFIG.groupRules,
        starThresholds: DEFAULT_PROGRESSION_CONFIG.starThresholds,
        updatedBy: 'system',
      })
      .onConflictDoNothing({ target: progressionConfig.configKey })
      .returning();

    if (inserted.length > 0) {
      return {
        configKey: inserted[0].configKey,
        groupSize: inserted[0].groupSize,
        groupRules: inserted[0].groupRules as ProgressionConfigData['groupRules'],
        starThresholds: inserted[0].starThresholds as ProgressionConfigData['starThresholds'],
      };
    }

    return DEFAULT_PROGRESSION_CONFIG;
  } catch (err) {
    throw new Error('Failed to load progression config', { cause: err });
  }
}

export async function saveProgressionConfig(
  cfg: ProgressionConfigData,
  adminEmail: string
): Promise<ProgressionConfigData> {
  try {
    const rows = await db
      .insert(progressionConfig)
      .values({
        configKey: 'default',
        groupSize: Math.max(5, Math.min(40, Math.round(cfg.groupSize || 20))),
        groupRules: cfg.groupRules,
        starThresholds: cfg.starThresholds,
        updatedBy: adminEmail,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: progressionConfig.configKey,
        set: {
          groupSize: Math.max(5, Math.min(40, Math.round(cfg.groupSize || 20))),
          groupRules: cfg.groupRules,
          starThresholds: cfg.starThresholds,
          updatedBy: adminEmail,
          updatedAt: new Date(),
        },
      })
      .returning();

    return {
      configKey: rows[0].configKey,
      groupSize: rows[0].groupSize,
      groupRules: rows[0].groupRules as ProgressionConfigData['groupRules'],
      starThresholds: rows[0].starThresholds as ProgressionConfigData['starThresholds'],
    };
  } catch (err) {
    throw new Error('Failed to save progression config', { cause: err });
  }
}

export interface ProfileSyncPayload {
  anonPlayerId: string;
  displayName: string;
  avatar: string;
  avatarConfig: AvatarConfig;
  xp: number;
  playerLevel: number;
  totalStars: number;
  retryTickets: number;
  pulsePoints: number;
  totalWins: number;
  totalFailures: number;
  oneStarWins: number;
  twoStarWins: number;
  threeStarWins: number;
  unlockedModes: Record<GameMode, boolean>;
  unlockedStages: Record<GameMode, Record<DifficultyTier, number>>;
  seenModeTutorials: Record<GameMode, boolean>;
  preferences: Record<string, unknown>;
  levelProgress: Record<string, LevelProgress>;
  syncVersion: number;
}

function mergeUnlockedStages(
  a: Record<GameMode, Record<DifficultyTier, number>>,
  b: Record<GameMode, Record<DifficultyTier, number>>
): Record<GameMode, Record<DifficultyTier, number>> {
  const result = {} as Record<GameMode, Record<DifficultyTier, number>>;
  for (const mode of ALL_GAME_MODES) {
    result[mode] = {
      easy: Math.max(1, a?.[mode]?.easy ?? 1, b?.[mode]?.easy ?? 1),
      medium: Math.max(1, a?.[mode]?.medium ?? 1, b?.[mode]?.medium ?? 1),
      hard: Math.max(1, a?.[mode]?.hard ?? 1, b?.[mode]?.hard ?? 1),
    };
  }
  return result;
}

function mergeSeenTutorials(
  a: Record<GameMode, boolean>,
  b: Record<GameMode, boolean>
): Record<GameMode, boolean> {
  const result = {} as Record<GameMode, boolean>;
  for (const mode of ALL_GAME_MODES) {
    result[mode] = Boolean(a?.[mode] || b?.[mode]);
  }
  return result;
}

function mergeUnlockedModes(
  a: Record<GameMode, boolean>,
  b: Record<GameMode, boolean>
): Record<GameMode, boolean> {
  const result = {} as Record<GameMode, boolean>;
  for (const mode of ALL_GAME_MODES) {
    result[mode] = Boolean((a?.[mode] ?? true) || (b?.[mode] ?? true));
  }
  return result;
}

export async function syncPlayerProfile(
  payload: ProfileSyncPayload,
  authenticatedUid?: string
) {
  try {
    return await db.transaction(async (tx) => {
      let existingRows = authenticatedUid
        ? await tx
            .select()
            .from(playerProfiles)
            .where(eq(playerProfiles.uid, authenticatedUid))
            .limit(1)
        : [];

      if (existingRows.length === 0) {
        existingRows = await tx
          .select()
          .from(playerProfiles)
          .where(eq(playerProfiles.anonPlayerId, payload.anonPlayerId))
          .limit(1);
      }

      const cleanName = sanitizeDisplayName(payload.displayName);
      const prev = existingRows[0];

      if (prev && prev.uid && prev.uid !== authenticatedUid) {
        throw new Error('FORBIDDEN_LINKED_PROFILE');
      }

      let profileRow;
      if (!prev) {
        const inserted = await tx
          .insert(playerProfiles)
          .values({
            anonPlayerId: payload.anonPlayerId,
            uid: authenticatedUid ?? null,
            displayName: cleanName,
            avatar: payload.avatar.slice(0, 24),
            avatarConfig: payload.avatarConfig,
            xp: Math.max(0, Math.round(payload.xp)),
            playerLevel: Math.max(1, Math.round(payload.playerLevel)),
            totalStars: Math.max(0, Math.round(payload.totalStars)),
            retryTickets: Math.max(0, Math.round(payload.retryTickets)),
            pulsePoints: Math.max(0, Math.round(payload.pulsePoints)),
            totalWins: Math.max(0, Math.round(payload.totalWins)),
            totalFailures: Math.max(0, Math.round(payload.totalFailures)),
            oneStarWins: Math.max(0, Math.round(payload.oneStarWins)),
            twoStarWins: Math.max(0, Math.round(payload.twoStarWins)),
            threeStarWins: Math.max(0, Math.round(payload.threeStarWins)),
            unlockedModes: mergeUnlockedModes(payload.unlockedModes, payload.unlockedModes),
            unlockedStages: mergeUnlockedStages(payload.unlockedStages, payload.unlockedStages),
            seenModeTutorials: mergeSeenTutorials(
              payload.seenModeTutorials,
              payload.seenModeTutorials
            ),
            preferences: payload.preferences ?? {},
            syncVersion: Math.max(1, payload.syncVersion || 1),
          })
          .returning();
        profileRow = inserted[0];
      } else {
        const mergedStages = mergeUnlockedStages(
          prev.unlockedStages as Record<GameMode, Record<DifficultyTier, number>>,
          payload.unlockedStages
        );
        const mergedModes = mergeUnlockedModes(
          prev.unlockedModes as Record<GameMode, boolean>,
          payload.unlockedModes
        );
        const mergedTutorials = mergeSeenTutorials(
          prev.seenModeTutorials as Record<GameMode, boolean>,
          payload.seenModeTutorials
        );

        const nextSyncVersion = Math.max(prev.syncVersion, payload.syncVersion || 1) + 1;

        const updated = await tx
          .update(playerProfiles)
          .set({
            uid: prev.uid ?? authenticatedUid ?? null,
            displayName: cleanName || prev.displayName,
            avatar: payload.avatar.slice(0, 24) || prev.avatar,
            avatarConfig: payload.avatarConfig ?? prev.avatarConfig,
            xp: Math.max(prev.xp, Math.round(payload.xp)),
            playerLevel: Math.max(prev.playerLevel, Math.round(payload.playerLevel)),
            totalStars: Math.max(prev.totalStars, Math.round(payload.totalStars)),
            retryTickets:
              payload.syncVersion >= prev.syncVersion
                ? Math.max(0, Math.round(payload.retryTickets))
                : prev.retryTickets,
            pulsePoints: Math.max(prev.pulsePoints, Math.round(payload.pulsePoints)),
            totalWins: Math.max(prev.totalWins, Math.round(payload.totalWins)),
            totalFailures: Math.max(prev.totalFailures, Math.round(payload.totalFailures)),
            oneStarWins: Math.max(prev.oneStarWins, Math.round(payload.oneStarWins)),
            twoStarWins: Math.max(prev.twoStarWins, Math.round(payload.twoStarWins)),
            threeStarWins: Math.max(prev.threeStarWins, Math.round(payload.threeStarWins)),
            unlockedModes: mergedModes,
            unlockedStages: mergedStages,
            seenModeTutorials: mergedTutorials,
            preferences: {
              ...(prev.preferences as Record<string, unknown>),
              ...(payload.preferences ?? {}),
            },
            syncVersion: nextSyncVersion,
            lastActiveAt: new Date(),
          })
          .where(eq(playerProfiles.id, prev.id))
          .returning();
        profileRow = updated[0];
      }

      // Upsert stageProgress entries cleanly (monotonic max stars/bestScore, min bestTime)
      for (const [key, lp] of Object.entries(payload.levelProgress ?? {})) {
        const [mode, tier, stageStr] = key.split(':');
        const stageNumber = Number(stageStr);
        if (
          !mode ||
          !tier ||
          !Number.isFinite(stageNumber) ||
          stageNumber < 1 ||
          stageNumber > 360
        ) {
          continue;
        }
        await tx
          .insert(stageProgress)
          .values({
            profileId: profileRow.id,
            mode,
            tier,
            stageNumber,
            stars: Math.max(0, Math.min(3, Math.round(lp.stars || 0))),
            bestScore: Math.max(0, Math.round(lp.bestScore || 0)),
            bestTimeMs: Math.max(0, Math.round(lp.bestTime || 0)),
            bestAccuracy: Math.max(0, Math.min(100, Number(lp.bestAccuracy || 0))),
            completed: Boolean(lp.completed),
            attempts: Math.max(1, Math.round(lp.attempts || 1)),
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [
              stageProgress.profileId,
              stageProgress.mode,
              stageProgress.tier,
              stageProgress.stageNumber,
            ],
            set: {
              stars: sql`GREATEST(${stageProgress.stars}, ${Math.max(0, Math.min(3, Math.round(lp.stars || 0)))})`,
              bestScore: sql`GREATEST(${stageProgress.bestScore}, ${Math.max(0, Math.round(lp.bestScore || 0))})`,
              bestTimeMs: sql`CASE WHEN ${stageProgress.bestTimeMs} = 0 THEN ${Math.max(0, Math.round(lp.bestTime || 0))} WHEN ${Math.max(0, Math.round(lp.bestTime || 0))} = 0 THEN ${stageProgress.bestTimeMs} ELSE LEAST(${stageProgress.bestTimeMs}, ${Math.max(0, Math.round(lp.bestTime || 0))}) END`,
              bestAccuracy: sql`GREATEST(${stageProgress.bestAccuracy}, ${Math.max(0, Math.min(100, Number(lp.bestAccuracy || 0)))})`,
              completed: sql`${stageProgress.completed} OR ${Boolean(lp.completed)}`,
              attempts: sql`GREATEST(${stageProgress.attempts}, ${Math.max(1, Math.round(lp.attempts || 1))})`,
              updatedAt: new Date(),
            },
          });
      }

      const stagesRows = await tx
        .select()
        .from(stageProgress)
        .where(eq(stageProgress.profileId, profileRow.id));

      const mergedLevelProgress: Record<string, LevelProgress> = {};
      let recalculatedTotalStars = 0;
      for (const row of stagesRows) {
        mergedLevelProgress[`${row.mode}:${row.tier}:${row.stageNumber}`] = {
          stars: row.stars,
          bestScore: row.bestScore,
          bestTime: row.bestTimeMs,
          bestAccuracy: row.bestAccuracy,
          completed: row.completed,
          attempts: row.attempts,
        };
        recalculatedTotalStars += row.stars;
      }

      if (recalculatedTotalStars > profileRow.totalStars) {
        const [recalcRow] = await tx
          .update(playerProfiles)
          .set({ totalStars: recalculatedTotalStars })
          .where(eq(playerProfiles.id, profileRow.id))
          .returning();
        profileRow = recalcRow;
      }

      const archives = await tx
        .select()
        .from(weeklyArchives)
        .where(eq(weeklyArchives.profileId, profileRow.id))
        .orderBy(desc(weeklyArchives.weekId))
        .limit(20);

      return {
        profile: profileRow,
        levelProgress: mergedLevelProgress,
        weeklyRankHistory: archives.map((a) => ({
          weekId: a.weekId,
          category: a.category,
          rankPosition: a.rankPosition,
          scoreValue: a.scoreValue,
          periodStartIso: a.periodStartIso,
          periodEndIso: a.periodEndIso,
        })),
      };
    });
  } catch (err) {
    throw new Error('Failed to sync player profile', { cause: err });
  }
}

export async function linkGuestToFirebaseAccount(
  uid: string,
  email: string,
  guestPayload: ProfileSyncPayload
) {
  try {
    await getOrCreateUserRecord(uid, email, guestPayload.displayName);

    return await db.transaction(async (tx) => {
      const [cloudProfile] = await tx
        .select()
        .from(playerProfiles)
        .where(eq(playerProfiles.uid, uid))
        .limit(1);

      const [guestProfile] = await tx
        .select()
        .from(playerProfiles)
        .where(eq(playerProfiles.anonPlayerId, guestPayload.anonPlayerId))
        .limit(1);

      // Case 1: Cloud profile already exists AND differs from guest profile -> merge guest into canonical cloud profile without creating duplicate!
      if (cloudProfile && guestProfile && cloudProfile.id !== guestProfile.id) {
        const guestStages = await tx
          .select()
          .from(stageProgress)
          .where(eq(stageProgress.profileId, guestProfile.id));

        for (const gs of guestStages) {
          await tx
            .insert(stageProgress)
            .values({
              profileId: cloudProfile.id,
              mode: gs.mode,
              tier: gs.tier,
              stageNumber: gs.stageNumber,
              stars: gs.stars,
              bestScore: gs.bestScore,
              bestTimeMs: gs.bestTimeMs,
              bestAccuracy: gs.bestAccuracy,
              completed: gs.completed,
              attempts: gs.attempts,
            })
            .onConflictDoUpdate({
              target: [
                stageProgress.profileId,
                stageProgress.mode,
                stageProgress.tier,
                stageProgress.stageNumber,
              ],
              set: {
                stars: sql`GREATEST(${stageProgress.stars}, ${gs.stars})`,
                bestScore: sql`GREATEST(${stageProgress.bestScore}, ${gs.bestScore})`,
                bestTimeMs: sql`CASE WHEN ${stageProgress.bestTimeMs} = 0 THEN ${gs.bestTimeMs} WHEN ${gs.bestTimeMs} = 0 THEN ${stageProgress.bestTimeMs} ELSE LEAST(${stageProgress.bestTimeMs}, ${gs.bestTimeMs}) END`,
                bestAccuracy: sql`GREATEST(${stageProgress.bestAccuracy}, ${gs.bestAccuracy})`,
                completed: sql`${stageProgress.completed} OR ${gs.completed}`,
              },
            });
        }

        // Re-assign gameSessions & rewardTransactions to canonical profile, then remove obsolete guest duplicate row
        await tx
          .update(gameSessions)
          .set({ profileId: cloudProfile.id })
          .where(eq(gameSessions.profileId, guestProfile.id));
        await tx
          .update(rewardTransactions)
          .set({ profileId: cloudProfile.id })
          .where(eq(rewardTransactions.profileId, guestProfile.id));

        await tx
          .update(playerProfiles)
          .set({
            xp: Math.max(cloudProfile.xp, guestProfile.xp, guestPayload.xp),
            playerLevel: Math.max(
              cloudProfile.playerLevel,
              guestProfile.playerLevel,
              guestPayload.playerLevel
            ),
            pulsePoints: Math.max(cloudProfile.pulsePoints, guestProfile.pulsePoints, guestPayload.pulsePoints),
            retryTickets: Math.max(cloudProfile.retryTickets, guestProfile.retryTickets),
            totalWins: Math.max(cloudProfile.totalWins, guestProfile.totalWins, guestPayload.totalWins),
            totalFailures: Math.max(cloudProfile.totalFailures, guestProfile.totalFailures),
            oneStarWins: Math.max(cloudProfile.oneStarWins, guestProfile.oneStarWins),
            twoStarWins: Math.max(cloudProfile.twoStarWins, guestProfile.twoStarWins),
            threeStarWins: Math.max(cloudProfile.threeStarWins, guestProfile.threeStarWins),
            unlockedStages: mergeUnlockedStages(
              cloudProfile.unlockedStages as Record<GameMode, Record<DifficultyTier, number>>,
              mergeUnlockedStages(
                guestProfile.unlockedStages as Record<GameMode, Record<DifficultyTier, number>>,
                guestPayload.unlockedStages
              )
            ),
            seenModeTutorials: mergeSeenTutorials(
              cloudProfile.seenModeTutorials as Record<GameMode, boolean>,
              guestPayload.seenModeTutorials
            ),
            syncVersion: cloudProfile.syncVersion + 1,
            lastActiveAt: new Date(),
          })
          .where(eq(playerProfiles.id, cloudProfile.id));

        await tx.delete(playerProfiles).where(eq(playerProfiles.id, guestProfile.id));
      }

      // Finish syncing remaining payload onto canonical UID profile
      return await syncPlayerProfile(guestPayload, uid);
    });
  } catch (err) {
    throw new Error('Failed to link guest profile to Google account', { cause: err });
  }
}

export async function submitValidatedRun(params: {
  anonPlayerId: string;
  displayName: string;
  avatar: string;
  run: RunSubmissionPayload;
}) {
  try {
    const validation = validateRunSubmission(params.run);
    const weekInfo = getUtcWeekInfo();

    return await db.transaction(async (tx) => {
      let [profile] = await tx
        .select()
        .from(playerProfiles)
        .where(eq(playerProfiles.anonPlayerId, params.anonPlayerId))
        .limit(1);

      if (!profile) {
        const [created] = await tx
          .insert(playerProfiles)
          .values({
            anonPlayerId: params.anonPlayerId,
            displayName: sanitizeDisplayName(params.displayName),
            avatar: params.avatar.slice(0, 24),
            avatarConfig: {
              design: 'futuristic',
              primaryColor: '#00f3ff',
              secondaryColor: '#6366f1',
              accessory: 'none',
              frame: 'clean',
              background: 'slate',
              animated: true,
            },
            unlockedModes: {
              number_rush: true,
              shadow_memory: true,
              sudden_death: true,
              color_pulse: true,
              rule_switch: true,
            },
            unlockedStages: {
              number_rush: { easy: 1, medium: 1, hard: 1 },
              shadow_memory: { easy: 1, medium: 1, hard: 1 },
              sudden_death: { easy: 1, medium: 1, hard: 1 },
              color_pulse: { easy: 1, medium: 1, hard: 1 },
              rule_switch: { easy: 1, medium: 1, hard: 1 },
            },
            seenModeTutorials: {
              number_rush: false,
              shadow_memory: false,
              sudden_death: false,
              color_pulse: false,
              rule_switch: false,
            },
            preferences: {},
          })
          .returning();
        profile = created;
      }

      // Check duplicate session nonce
      const existingSession = await tx
        .select({ id: gameSessions.id, validationStatus: gameSessions.validationStatus })
        .from(gameSessions)
        .where(eq(gameSessions.sessionNonce, params.run.sessionNonce))
        .limit(1);

      if (existingSession.length > 0) {
        return {
          accepted: false,
          duplicate: true,
          validationStatus: existingSession[0].validationStatus as 'valid' | 'flagged' | 'rejected',
          reasonCodes: ['DUPLICATE_SESSION_NONCE'],
          weekId: weekInfo.weekId,
        };
      }

      // Simple per-player rate check (reject bursts > 10 runs in 15s)
      const fifteenSecsAgo = new Date(Date.now() - 15_000);
      const recentCountRows = await tx
        .select({ cnt: sql<number>`count(*)::int` })
        .from(gameSessions)
        .where(
          and(
            eq(gameSessions.profileId, profile.id),
            gte(gameSessions.createdAt, fifteenSecsAgo)
          )
        );
      const recentCount = recentCountRows[0]?.cnt ?? 0;

      const finalStatus =
        recentCount >= 10 && validation.status !== 'rejected'
          ? 'flagged'
          : validation.status;
      const reasonNotes =
        recentCount >= 10
          ? [...validation.reasonCodes, 'RATE_LIMIT_BURST'].join(',')
          : validation.reasonCodes.join(',');

      await tx.insert(gameSessions).values({
        sessionNonce: params.run.sessionNonce,
        profileId: profile.id,
        mode: params.run.mode,
        tier: params.run.tier,
        stageNumber: params.run.stageNumber,
        score: validation.sanitizedScore,
        starsEarned: validation.sanitizedStars,
        timeMs: Math.round(params.run.timeMs),
        accuracy: params.run.accuracy,
        wrongTaps: Math.round(params.run.wrongTaps),
        correctSelections: Math.round(params.run.correctSelections),
        retryCount: Math.round(params.run.retryCount ?? 0),
        usedContinueAd: Boolean(params.run.usedContinueAd),
        isVictory: Boolean(params.run.isVictory),
        isDaily: Boolean(params.run.isDaily),
        validationStatus: finalStatus,
        validationNotes: reasonNotes || null,
      });

      if (finalStatus === 'rejected') {
        return {
          accepted: false,
          duplicate: false,
          validationStatus: 'rejected' as const,
          reasonCodes: validation.reasonCodes,
          weekId: weekInfo.weekId,
        };
      }

      // Update weekly leaderboard entry ONLY when victory is verified valid
      if (params.run.isVictory && finalStatus === 'valid') {
        const cleanName = sanitizeDisplayName(params.displayName);
        const [existingWeekly] = await tx
          .select()
          .from(weeklyLeaderboardEntries)
          .where(
            and(
              eq(weeklyLeaderboardEntries.weekId, weekInfo.weekId),
              eq(weeklyLeaderboardEntries.mode, params.run.mode),
              eq(weeklyLeaderboardEntries.profileId, profile.id)
            )
          )
          .limit(1);

        const nextBestScore = Math.max(
          existingWeekly?.bestScore ?? 0,
          validation.sanitizedScore
        );
        const nextBestTime =
          existingWeekly && existingWeekly.bestTimeMs > 0
            ? Math.min(existingWeekly.bestTimeMs, Math.round(params.run.timeMs))
            : Math.round(params.run.timeMs);
        const nextBestAcc = Math.max(
          existingWeekly?.bestAccuracy ?? 0,
          params.run.accuracy
        );
        const normalized = normalizeModeWeeklyScore(params.run.mode, nextBestScore);

        await tx
          .insert(weeklyLeaderboardEntries)
          .values({
            weekId: weekInfo.weekId,
            mode: params.run.mode,
            profileId: profile.id,
            anonPlayerId: profile.anonPlayerId,
            displayName: cleanName,
            avatar: params.avatar.slice(0, 24),
            bestScore: nextBestScore,
            bestTimeMs: nextBestTime,
            bestAccuracy: nextBestAcc,
            normalizedScore: normalized,
            gamesCount: 1,
            flagged: false,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [
              weeklyLeaderboardEntries.weekId,
              weeklyLeaderboardEntries.mode,
              weeklyLeaderboardEntries.profileId,
            ],
            set: {
              displayName: cleanName,
              avatar: params.avatar.slice(0, 24),
              bestScore: nextBestScore,
              bestTimeMs: nextBestTime,
              bestAccuracy: nextBestAcc,
              normalizedScore: normalized,
              gamesCount: sql`${weeklyLeaderboardEntries.gamesCount} + 1`,
              updatedAt: new Date(),
            },
          });
      }

      return {
        accepted: true,
        duplicate: false,
        validationStatus: finalStatus,
        reasonCodes: validation.reasonCodes,
        weekId: weekInfo.weekId,
      };
    });
  } catch (err) {
    throw new Error('Failed to submit validated run', { cause: err });
  }
}

export async function archiveWeekIfNeeded(weekId: string) {
  const existing = await db
    .select({ id: weeklyArchives.id })
    .from(weeklyArchives)
    .where(eq(weeklyArchives.weekId, weekId))
    .limit(1);
  if (existing.length > 0) return;

  const entries = await db
    .select()
    .from(weeklyLeaderboardEntries)
    .where(
      and(
        eq(weeklyLeaderboardEntries.weekId, weekId),
        eq(weeklyLeaderboardEntries.flagged, false)
      )
    );
  if (entries.length === 0) return;

  // Approximate start/end ISO for the given weekId
  const currentInfo = getUtcWeekInfo();
  const periodStartIso = currentInfo.periodStartIso;
  const periodEndIso = currentInfo.periodEndIso;

  const byPlayer = new Map<
    number,
    {
      profileId: number;
      anonPlayerId: string;
      displayName: string;
      modeScores: Partial<Record<GameMode, number>>;
    }
  >();

  for (const e of entries) {
    const rec = byPlayer.get(e.profileId) ?? {
      profileId: e.profileId,
      anonPlayerId: e.anonPlayerId,
      displayName: e.displayName,
      modeScores: {},
    };
    rec.modeScores[e.mode as GameMode] = e.normalizedScore;
    byPlayer.set(e.profileId, rec);
  }

  const overallSorted = Array.from(byPlayer.values())
    .map((p) => ({
      ...p,
      overall: computeOverallWeeklyScore(p.modeScores).overallScore,
    }))
    .sort((a, b) => b.overall - a.overall);

  const archiveRows = overallSorted.slice(0, 100).map((p, idx) => ({
    weekId,
    category: 'overall',
    profileId: p.profileId,
    anonPlayerId: p.anonPlayerId,
    displayName: p.displayName,
    rankPosition: idx + 1,
    scoreValue: p.overall,
    periodStartIso,
    periodEndIso,
  }));

  if (archiveRows.length > 0) {
    await db
      .insert(weeklyArchives)
      .values(archiveRows)
      .onConflictDoNothing({
        target: [
          weeklyArchives.weekId,
          weeklyArchives.category,
          weeklyArchives.profileId,
        ],
      });
  }
}

export async function getWeeklyLeaderboardData(params: {
  category: 'overall' | GameMode;
  weekId?: string;
  anonPlayerId?: string;
}) {
  try {
    const currentWeek = getUtcWeekInfo();
    const targetWeekId = params.weekId || currentWeek.weekId;
    const prevWeekId = getPreviousUtcWeekId();

    // Ensure previous week is snapshotted into weekly_archives cleanly if entries exist
    await archiveWeekIfNeeded(prevWeekId);

    const rows = await db
      .select()
      .from(weeklyLeaderboardEntries)
      .where(
        and(
          eq(weeklyLeaderboardEntries.weekId, targetWeekId),
          eq(weeklyLeaderboardEntries.flagged, false)
        )
      );

    let rankedEntries: Array<{
      rank: number;
      anonPlayerId: string;
      displayName: string;
      avatar: string;
      score: number;
      timeMs: number;
      accuracy: number;
      modesPlayedCount?: number;
      isCurrentPlayer: boolean;
    }> = [];

    if (params.category === 'overall') {
      const grouped = new Map<
        string,
        {
          anonPlayerId: string;
          displayName: string;
          avatar: string;
          modeScores: Partial<Record<GameMode, number>>;
          totalAccuracy: number;
          entriesCount: number;
        }
      >();

      for (const r of rows) {
        const cur = grouped.get(r.anonPlayerId) ?? {
          anonPlayerId: r.anonPlayerId,
          displayName: r.displayName,
          avatar: r.avatar,
          modeScores: {},
          totalAccuracy: 0,
          entriesCount: 0,
        };
        cur.modeScores[r.mode as GameMode] = r.normalizedScore;
        cur.totalAccuracy += r.bestAccuracy;
        cur.entriesCount += 1;
        grouped.set(r.anonPlayerId, cur);
      }

      rankedEntries = Array.from(grouped.values())
        .map((p) => {
          const calc = computeOverallWeeklyScore(p.modeScores);
          return {
            rank: 0,
            anonPlayerId: p.anonPlayerId,
            displayName: p.displayName,
            avatar: p.avatar,
            score: calc.overallScore,
            timeMs: 0,
            accuracy:
              p.entriesCount > 0
                ? Math.round((p.totalAccuracy / p.entriesCount) * 10) / 10
                : 0,
            modesPlayedCount: calc.modesPlayedCount,
            isCurrentPlayer: p.anonPlayerId === params.anonPlayerId,
          };
        })
        .sort((a, b) => b.score - a.score)
        .map((e, i) => ({ ...e, rank: i + 1 }));
    } else {
      rankedEntries = rows
        .filter((r) => r.mode === params.category)
        .sort((a, b) => b.bestScore - a.bestScore || a.bestTimeMs - b.bestTimeMs)
        .map((r, i) => ({
          rank: i + 1,
          anonPlayerId: r.anonPlayerId,
          displayName: r.displayName,
          avatar: r.avatar,
          score: r.bestScore,
          timeMs: r.bestTimeMs,
          accuracy: r.bestAccuracy,
          isCurrentPlayer: r.anonPlayerId === params.anonPlayerId,
        }));
    }

    const currentPlayerEntry = params.anonPlayerId
      ? rankedEntries.find((e) => e.anonPlayerId === params.anonPlayerId) ?? null
      : null;

    const weekIdsRows = await db
      .selectDistinct({ weekId: weeklyLeaderboardEntries.weekId })
      .from(weeklyLeaderboardEntries)
      .orderBy(desc(weeklyLeaderboardEntries.weekId))
      .limit(8);

    const availableWeeks = Array.from(
      new Set([currentWeek.weekId, prevWeekId, ...weekIdsRows.map((w) => w.weekId)])
    ).sort((a, b) => b.localeCompare(a));

    return {
      weekInfo: currentWeek,
      selectedWeekId: targetWeekId,
      availableWeeks,
      entries: rankedEntries.slice(0, 50),
      totalParticipants: rankedEntries.length,
      currentPlayerRank: currentPlayerEntry,
    };
  } catch (err) {
    throw new Error('Failed to load weekly leaderboard', { cause: err });
  }
}

export async function claimServerRewardTransaction(params: {
  anonPlayerId: string;
  transactionId: string;
  placement: string;
  stageNumber?: number;
  mode?: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [profile] = await tx
        .select()
        .from(playerProfiles)
        .where(eq(playerProfiles.anonPlayerId, params.anonPlayerId))
        .limit(1);

      if (!profile) {
        return { accepted: false, reasonCode: 'PROFILE_NOT_FOUND', pulsePoints: 0 };
      }

      const [existingTx] = await tx
        .select()
        .from(rewardTransactions)
        .where(eq(rewardTransactions.transactionId, params.transactionId))
        .limit(1);

      if (existingTx) {
        return {
          accepted: false,
          reasonCode: 'DUPLICATE_TRANSACTION',
          pulsePoints: profile.pulsePoints,
        };
      }

      const pulseDelta = params.placement === 'success_pulse_points' ? 50 : 0;

      await tx.insert(rewardTransactions).values({
        transactionId: params.transactionId,
        profileId: profile.id,
        placement: params.placement,
        pulsePointsDelta: pulseDelta,
        stageNumber: params.stageNumber ?? null,
        mode: params.mode ?? null,
      });

      let nextPulsePoints = profile.pulsePoints;
      if (pulseDelta > 0) {
        const [updated] = await tx
          .update(playerProfiles)
          .set({
            pulsePoints: sql`${playerProfiles.pulsePoints} + ${pulseDelta}`,
            lastActiveAt: new Date(),
          })
          .where(eq(playerProfiles.id, profile.id))
          .returning();
        nextPulsePoints = updated.pulsePoints;
      }

      return {
        accepted: true,
        reasonCode: 'REWARD_GRANTED',
        pulsePointsDelta: pulseDelta,
        pulsePoints: nextPulsePoints,
      };
    });
  } catch (err) {
    throw new Error('Failed to claim reward transaction', { cause: err });
  }
}

const FORBIDDEN_ANALYTICS_KEYS = new Set([
  'email',
  'emailaddress',
  'name',
  'displayname',
  'fullname',
  'firstname',
  'lastname',
  'username',
  'phone',
  'phonenumber',
  'mobile',
  'mobilenumber',
  'ip',
  'ipaddress',
  'address',
  'token',
  'idtoken',
  'accesstoken',
  'refreshtoken',
  'password',
  'secret',
  'uid',
  'userid',
  'playerid',
  'anonplayerid',
]);

const FORBIDDEN_KEY_SUBSTRINGS = [
  'email',
  'phone',
  'mobile',
  'password',
  'secret',
  'token',
  'ipaddress',
];

function isSensitiveAnalyticsKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!normalized) return false;
  if (FORBIDDEN_ANALYTICS_KEYS.has(normalized)) return true;
  return FORBIDDEN_KEY_SUBSTRINGS.some((sub) => normalized.includes(sub));
}

function sanitizeAnalyticsValue(val: unknown, depth = 0): unknown {
  if (depth > 3) return undefined;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[<>]/g, '').trim().slice(0, 64);
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      return '[redacted]';
    }
    return cleaned;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.round(val * 100) / 100;
  }
  if (typeof val === 'boolean') {
    return val;
  }
  if (Array.isArray(val)) {
    return val
      .slice(0, 12)
      .map((item) => sanitizeAnalyticsValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }
  if (val && typeof val === 'object') {
    const nested: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (isSensitiveAnalyticsKey(k)) continue;
      const sanitized = sanitizeAnalyticsValue(v, depth + 1);
      if (sanitized !== undefined) {
        nested[k] = sanitized;
      }
    }
    return nested;
  }
  return undefined;
}

export function sanitizeAnalyticsProperties(
  props: unknown
): Record<string, unknown> {
  if (!props || typeof props !== 'object' || Array.isArray(props)) return {};
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props as Record<string, unknown>)) {
    if (isSensitiveAnalyticsKey(k)) {
      continue;
    }
    const sanitized = sanitizeAnalyticsValue(v, 0);
    if (sanitized !== undefined) {
      clean[k] = sanitized;
    }
  }
  return clean;
}

export async function ingestAnalyticsBatch(
  events: Array<{
    eventId: string;
    anonPlayerId: string;
    sessionId: string;
    eventName: string;
    mode?: string;
    tier?: string;
    stageNumber?: number;
    screenName?: string;
    platform?: string;
    appVersion?: string;
    durationMs?: number;
    properties?: Record<string, unknown>;
    clientTimestamp: string;
  }>
) {
  try {
    const safeRows = events.slice(0, 50).map((e) => ({
      eventId: String(e.eventId).slice(0, 80),
      anonPlayerId: String(e.anonPlayerId).slice(0, 64),
      sessionId: String(e.sessionId).slice(0, 64),
      eventName: String(e.eventName).slice(0, 64),
      mode: e.mode ? String(e.mode).slice(0, 32) : null,
      tier: e.tier ? String(e.tier).slice(0, 16) : null,
      stageNumber:
        typeof e.stageNumber === 'number' && Number.isFinite(e.stageNumber)
          ? Math.round(e.stageNumber)
          : null,
      screenName: e.screenName ? String(e.screenName).slice(0, 48) : null,
      platform: e.platform ? String(e.platform).slice(0, 24) : 'web',
      appVersion: e.appVersion ? String(e.appVersion).slice(0, 24) : '1.0.0',
      durationMs:
        typeof e.durationMs === 'number' && Number.isFinite(e.durationMs)
          ? Math.max(0, Math.round(e.durationMs))
          : null,
      properties: sanitizeAnalyticsProperties(e.properties),
      clientTimestamp: Number.isNaN(Date.parse(e.clientTimestamp))
        ? new Date()
        : new Date(e.clientTimestamp),
    }));

    if (safeRows.length === 0) return { accepted: 0 };

    const inserted = await db
      .insert(analyticsEvents)
      .values(safeRows)
      .onConflictDoNothing({ target: analyticsEvents.eventId })
      .returning({ id: analyticsEvents.id });

    return { accepted: inserted.length };
  } catch (err) {
    throw new Error('Failed to ingest analytics batch', { cause: err });
  }
}

export async function getAdminAnalyticsOverview(params: {
  days?: number;
  mode?: string;
  tier?: string;
}) {
  try {
    const days = Math.max(1, Math.min(90, params.days ?? 30));
    const sinceDate = new Date(Date.now() - days * 86400_000);
    const day1Ago = new Date(Date.now() - 86400_000);

    const allProfiles = await db
      .select({
        id: playerProfiles.id,
        anonPlayerId: playerProfiles.anonPlayerId,
        xp: playerProfiles.xp,
        playerLevel: playerProfiles.playerLevel,
        totalStars: playerProfiles.totalStars,
        pulsePoints: playerProfiles.pulsePoints,
        retryTickets: playerProfiles.retryTickets,
        totalWins: playerProfiles.totalWins,
        totalFailures: playerProfiles.totalFailures,
        oneStarWins: playerProfiles.oneStarWins,
        twoStarWins: playerProfiles.twoStarWins,
        threeStarWins: playerProfiles.threeStarWins,
        registeredAt: playerProfiles.registeredAt,
        lastActiveAt: playerProfiles.lastActiveAt,
      })
      .from(playerProfiles);

    const sessionConditions = [gte(gameSessions.createdAt, sinceDate)];
    if (params.mode && params.mode !== 'all') {
      sessionConditions.push(eq(gameSessions.mode, params.mode));
    }
    if (params.tier && params.tier !== 'all') {
      sessionConditions.push(eq(gameSessions.tier, params.tier));
    }

    const sessions = await db
      .select()
      .from(gameSessions)
      .where(and(...sessionConditions))
      .orderBy(desc(gameSessions.createdAt))
      .limit(5000);

    const eventRows = await db
      .select()
      .from(analyticsEvents)
      .where(gte(analyticsEvents.clientTimestamp, sinceDate))
      .orderBy(desc(analyticsEvents.clientTimestamp))
      .limit(8000);

    const rewardsRows = await db
      .select()
      .from(rewardTransactions)
      .where(gte(rewardTransactions.createdAt, sinceDate));

    const totalPlayers = allProfiles.length;
    const dauCount = allProfiles.filter((p) => p.lastActiveAt >= day1Ago).length;
    const mauCount = allProfiles.filter((p) => p.lastActiveAt >= sinceDate).length;

    const totalRuns = sessions.length;
    const victories = sessions.filter((s) => s.isVictory).length;
    const failures = totalRuns - victories;
    const flaggedCount = sessions.filter((s) => s.validationStatus === 'flagged').length;

    // Mode breakdown
    const modeStatsMap = new Map<
      string,
      {
        mode: string;
        plays: number;
        wins: number;
        failures: number;
        totalScore: number;
        totalTimeMs: number;
        retries: number;
        continueAds: number;
        starsSum: number;
      }
    >();
    for (const m of ALL_GAME_MODES) {
      modeStatsMap.set(m, {
        mode: m,
        plays: 0,
        wins: 0,
        failures: 0,
        totalScore: 0,
        totalTimeMs: 0,
        retries: 0,
        continueAds: 0,
        starsSum: 0,
      });
    }

    const stageStatsMap = new Map<
      string,
      {
        key: string;
        mode: string;
        tier: string;
        stageNumber: number;
        plays: number;
        wins: number;
        failures: number;
        retries: number;
        totalTimeMs: number;
        oneStar: number;
        twoStar: number;
        threeStar: number;
      }
    >();

    for (const s of sessions) {
      const ms = modeStatsMap.get(s.mode);
      if (ms) {
        ms.plays += 1;
        if (s.isVictory) ms.wins += 1;
        else ms.failures += 1;
        ms.totalScore += s.score;
        ms.totalTimeMs += s.timeMs;
        ms.retries += s.retryCount;
        if (s.usedContinueAd) ms.continueAds += 1;
        ms.starsSum += s.starsEarned;
      }

      const sk = `${s.mode}:${s.tier}:${s.stageNumber}`;
      const st = stageStatsMap.get(sk) ?? {
        key: sk,
        mode: s.mode,
        tier: s.tier,
        stageNumber: s.stageNumber,
        plays: 0,
        wins: 0,
        failures: 0,
        retries: 0,
        totalTimeMs: 0,
        oneStar: 0,
        twoStar: 0,
        threeStar: 0,
      };
      st.plays += 1;
      if (s.isVictory) {
        st.wins += 1;
        if (s.starsEarned === 1) st.oneStar += 1;
        if (s.starsEarned === 2) st.twoStar += 1;
        if (s.starsEarned === 3) st.threeStar += 1;
      } else {
        st.failures += 1;
      }
      st.retries += s.retryCount;
      st.totalTimeMs += s.timeMs;
      stageStatsMap.set(sk, st);
    }

    // Progression distribution across groups of 20
    const groupDistribution = Array.from({ length: 18 }, (_, idx) => ({
      groupIndex: idx,
      label: `${idx * 20 + 1}-${(idx + 1) * 20}`,
      playersCount: 0,
    }));
    const avgXp =
      totalPlayers > 0
        ? Math.round(allProfiles.reduce((a, p) => a + p.xp, 0) / totalPlayers)
        : 0;
    const avgStars =
      totalPlayers > 0
        ? Math.round((allProfiles.reduce((a, p) => a + p.totalStars, 0) / totalPlayers) * 10) / 10
        : 0;

    // Ad metrics from events & rewards
    const adPrompted = eventRows.filter((e) => e.eventName === 'ad_prompt_shown').length;
    const adStarted = eventRows.filter((e) => e.eventName === 'ad_started').length;
    const adCompleted = eventRows.filter((e) => e.eventName === 'ad_completed').length;
    const adDismissed = eventRows.filter(
      (e) => e.eventName === 'ad_skipped' || e.eventName === 'ad_dismissed'
    ).length;
    const successPulseAdClaims = rewardsRows.filter(
      (r) => r.placement === 'success_pulse_points'
    ).length;
    const failureContinueAdClaims = rewardsRows.filter(
      (r) => r.placement === 'failure_continue'
    ).length;

    // Retention cohort estimate D1/D7/D30
    const nowMs = Date.now();
    const cohortStats = (ageDays: number) => {
      const eligible = allProfiles.filter(
        (p) => nowMs - p.registeredAt.getTime() >= ageDays * 86400_000
      );
      if (eligible.length === 0) return { eligible: 0, retained: 0, ratePct: 0 };
      const retained = eligible.filter(
        (p) =>
          p.lastActiveAt.getTime() - p.registeredAt.getTime() >=
          Math.max(12 * 3600_000, ageDays * 86400_000 * 0.75)
      );
      return {
        eligible: eligible.length,
        retained: retained.length,
        ratePct: Math.round((retained.length / eligible.length) * 1000) / 10,
      };
    };

    // Navigation & screen engagement
    const screenCounts = new Map<string, { screen: string; views: number; totalDurationMs: number }>();
    const helpOpenedCount = eventRows.filter((e) => e.eventName === 'mode_help_opened').length;
    const dropOffsAfterTutorial = eventRows.filter((e) => e.eventName === 'tutorial_skipped').length;
    for (const ev of eventRows) {
      if (ev.screenName) {
        const sc = screenCounts.get(ev.screenName) ?? {
          screen: ev.screenName,
          views: 0,
          totalDurationMs: 0,
        };
        sc.views += 1;
        sc.totalDurationMs += ev.durationMs ?? 0;
        screenCounts.set(ev.screenName, sc);
      }
    }

    // Group level stats (approximate player distribution by totalStars bands)
    for (const p of allProfiles) {
      const approxGroup = Math.min(17, Math.floor(p.totalStars / 25));
      groupDistribution[approxGroup].playersCount += 1;
    }

    return {
      overview: {
        totalPlayers,
        dau: dauCount,
        mau: mauCount,
        totalRuns,
        victories,
        failures,
        winRatePct: totalRuns > 0 ? Math.round((victories / totalRuns) * 1000) / 10 : 0,
        avgSessionMs:
          totalRuns > 0
            ? Math.round(sessions.reduce((a, s) => a + s.timeMs, 0) / totalRuns)
            : 0,
        flaggedCount,
        totalAnalyticsEvents: eventRows.length,
      },
      modes: Array.from(modeStatsMap.values()).map((m) => ({
        ...m,
        avgScore: m.plays > 0 ? Math.round(m.totalScore / m.plays) : 0,
        avgTimeMs: m.plays > 0 ? Math.round(m.totalTimeMs / m.plays) : 0,
        avgStars: m.plays > 0 ? Math.round((m.starsSum / m.plays) * 10) / 10 : 0,
        completionRatePct: m.plays > 0 ? Math.round((m.wins / m.plays) * 1000) / 10 : 0,
      })),
      stages: Array.from(stageStatsMap.values())
        .map((s) => ({
          ...s,
          completionRatePct: s.plays > 0 ? Math.round((s.wins / s.plays) * 1000) / 10 : 0,
          failureRatePct: s.plays > 0 ? Math.round((s.failures / s.plays) * 1000) / 10 : 0,
          avgTimeMs: s.plays > 0 ? Math.round(s.totalTimeMs / s.plays) : 0,
        }))
        .sort((a, b) => b.plays - a.plays)
        .slice(0, 60),
      progression: {
        avgXp,
        avgStars,
        totalPulsePointsEarned: allProfiles.reduce((a, p) => a + p.pulsePoints, 0),
        oneStarTotal: allProfiles.reduce((a, p) => a + p.oneStarWins, 0),
        twoStarTotal: allProfiles.reduce((a, p) => a + p.twoStarWins, 0),
        threeStarTotal: allProfiles.reduce((a, p) => a + p.threeStarWins, 0),
        groupDistribution,
      },
      advertising: {
        adPrompted,
        adStarted,
        adCompleted,
        adDismissed,
        completionRatePct:
          adStarted > 0 ? Math.round((adCompleted / adStarted) * 1000) / 10 : 0,
        successPulseAdClaims,
        failureContinueAdClaims,
        totalPulsePointsAwarded: successPulseAdClaims * 50,
      },
      retention: {
        d1: cohortStats(1),
        d7: cohortStats(7),
        d30: cohortStats(30),
      },
      navigation: {
        screens: Array.from(screenCounts.values()).sort((a, b) => b.views - a.views),
        helpOpenedCount,
        dropOffsAfterTutorial,
      },
    };
  } catch (err) {
    throw new Error('Failed to load admin analytics overview', { cause: err });
  }
}

export async function getFlaggedRunsForAdmin() {
  try {
    const rows = await db
      .select({
        id: gameSessions.id,
        sessionNonce: gameSessions.sessionNonce,
        profileId: gameSessions.profileId,
        displayName: playerProfiles.displayName,
        anonPlayerId: playerProfiles.anonPlayerId,
        mode: gameSessions.mode,
        tier: gameSessions.tier,
        stageNumber: gameSessions.stageNumber,
        score: gameSessions.score,
        starsEarned: gameSessions.starsEarned,
        timeMs: gameSessions.timeMs,
        accuracy: gameSessions.accuracy,
        validationStatus: gameSessions.validationStatus,
        validationNotes: gameSessions.validationNotes,
        createdAt: gameSessions.createdAt,
      })
      .from(gameSessions)
      .innerJoin(playerProfiles, eq(gameSessions.profileId, playerProfiles.id))
      .where(inArray(gameSessions.validationStatus, ['flagged', 'rejected']))
      .orderBy(desc(gameSessions.createdAt))
      .limit(100);
    return rows;
  } catch (err) {
    throw new Error('Failed to list flagged runs', { cause: err });
  }
}

export async function reviewFlaggedRun(
  sessionId: number,
  action: 'approve' | 'reject',
  adminEmail: string
) {
  try {
    const nextStatus = action === 'approve' ? 'valid' : 'rejected';
    const [updated] = await db
      .update(gameSessions)
      .set({
        validationStatus: nextStatus,
        reviewedBy: adminEmail,
        reviewedAt: new Date(),
      })
      .where(eq(gameSessions.id, sessionId))
      .returning();

    if (updated && action === 'reject') {
      const weekId = getUtcWeekInfo(updated.createdAt).weekId;
      await db
        .update(weeklyLeaderboardEntries)
        .set({ flagged: true })
        .where(
          and(
            eq(weeklyLeaderboardEntries.weekId, weekId),
            eq(weeklyLeaderboardEntries.mode, updated.mode),
            eq(weeklyLeaderboardEntries.profileId, updated.profileId)
          )
        );
    }
    return updated;
  } catch (err) {
    throw new Error('Failed to review flagged run', { cause: err });
  }
}

export async function deletePlayerAccountAndData(params: {
  anonPlayerId?: string;
  uid?: string;
}) {
  try {
    if (params.uid) {
      await db.delete(playerProfiles).where(eq(playerProfiles.uid, params.uid));
      await db.delete(users).where(eq(users.uid, params.uid));
    } else if (params.anonPlayerId) {
      const [existing] = await db
        .select({ uid: playerProfiles.uid })
        .from(playerProfiles)
        .where(eq(playerProfiles.anonPlayerId, params.anonPlayerId))
        .limit(1);
      if (existing?.uid) {
        throw new Error('FORBIDDEN_LINKED_PROFILE');
      }
      await db
        .delete(playerProfiles)
        .where(eq(playerProfiles.anonPlayerId, params.anonPlayerId));
    }
    return { deleted: true };
  } catch (err) {
    if (err instanceof Error && err.message === 'FORBIDDEN_LINKED_PROFILE') {
      throw err;
    }
    throw new Error('Failed to delete account data', { cause: err });
  }
}
