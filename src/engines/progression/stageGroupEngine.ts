import type {
  DifficultyStarThreshold,
  DifficultyTier,
  GameMode,
  ProgressionConfigData,
  StageGroupRule,
} from '../../types/game.ts';

export const TOTAL_STAGES_PER_TIER = 360;
export const STAGE_GROUP_SIZE = 20;
export const TOTAL_STAGE_GROUPS = TOTAL_STAGES_PER_TIER / STAGE_GROUP_SIZE; // 18 groups of 20

export function createDefaultGroupRules(): StageGroupRule[] {
  return Array.from({ length: TOTAL_STAGE_GROUPS }, (_, idx) => {
    const startStage = idx * STAGE_GROUP_SIZE + 1;
    const endStage = (idx + 1) * STAGE_GROUP_SIZE;
    if (idx === 0) {
      return {
        groupIndex: 0,
        startStage,
        endStage,
        requiredStars: 0,
        requiredXp: 0,
      };
    }
    // Progressive dual unlock thresholds: Stars + XP
    const requiredStars = Math.round(idx * 16 + Math.pow(idx, 1.35) * 4);
    const requiredXp = Math.round(idx * 320 + Math.pow(idx, 1.45) * 140);
    return {
      groupIndex: idx,
      startStage,
      endStage,
      requiredStars,
      requiredXp,
    };
  });
}

function makeThresholds(
  baseMin: number,
  base2: number,
  base3: number
): Record<DifficultyTier, DifficultyStarThreshold> {
  return {
    easy: {
      minCompletionScore: baseMin,
      oneStarScore: baseMin,
      twoStarScore: base2,
      threeStarScore: base3,
      twoStarAccuracy: 78,
      threeStarAccuracy: 90,
    },
    medium: {
      minCompletionScore: Math.round(baseMin * 1.25),
      oneStarScore: Math.round(baseMin * 1.25),
      twoStarScore: Math.round(base2 * 1.35),
      threeStarScore: Math.round(base3 * 1.35),
      twoStarAccuracy: 78,
      threeStarAccuracy: 90,
    },
    hard: {
      minCompletionScore: Math.round(baseMin * 1.5),
      oneStarScore: Math.round(baseMin * 1.5),
      twoStarScore: Math.round(base2 * 1.65),
      threeStarScore: Math.round(base3 * 1.65),
      twoStarAccuracy: 78,
      threeStarAccuracy: 90,
    },
  };
}

export const DEFAULT_PROGRESSION_CONFIG: ProgressionConfigData = {
  configKey: 'default',
  groupSize: STAGE_GROUP_SIZE,
  groupRules: createDefaultGroupRules(),
  starThresholds: {
    number_rush: makeThresholds(100, 1050, 1550),
    shadow_memory: makeThresholds(100, 620, 920),
    sudden_death: makeThresholds(100, 1100, 1650),
    color_pulse: makeThresholds(100, 1000, 1500),
    rule_switch: makeThresholds(100, 1000, 1500),
  },
};

let activeProgressionConfig: ProgressionConfigData = DEFAULT_PROGRESSION_CONFIG;

export function setActiveProgressionConfig(cfg: ProgressionConfigData): void {
  if (
    cfg &&
    Array.isArray(cfg.groupRules) &&
    cfg.groupRules.length > 0 &&
    cfg.starThresholds
  ) {
    activeProgressionConfig = cfg;
  }
}

export function getActiveProgressionConfig(): ProgressionConfigData {
  return activeProgressionConfig;
}

export function getGroupIndexForStage(
  stageNumber: number,
  groupSize = STAGE_GROUP_SIZE
): number {
  const safe = Math.max(1, Math.min(TOTAL_STAGES_PER_TIER, Math.floor(stageNumber)));
  return Math.min(TOTAL_STAGE_GROUPS - 1, Math.floor((safe - 1) / groupSize));
}

export function getStagesInGroup(
  groupIndex: number,
  groupSize = STAGE_GROUP_SIZE
): number[] {
  const safeIdx = Math.max(0, Math.min(TOTAL_STAGE_GROUPS - 1, Math.floor(groupIndex)));
  const start = safeIdx * groupSize + 1;
  const end = Math.min(TOTAL_STAGES_PER_TIER, (safeIdx + 1) * groupSize);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

export interface GroupUnlockStatus {
  groupIndex: number;
  startStage: number;
  endStage: number;
  unlocked: boolean;
  requiredStars: number;
  requiredXp: number;
  currentStars: number;
  currentXp: number;
  missingStars: number;
  missingXp: number;
  starProgressPct: number;
  xpProgressPct: number;
}

export function evaluateGroupUnlock(
  groupIndex: number,
  totalStars: number,
  totalXp: number,
  config: ProgressionConfigData = activeProgressionConfig
): GroupUnlockStatus {
  const rule =
    config.groupRules.find((g) => g.groupIndex === groupIndex) ??
    DEFAULT_PROGRESSION_CONFIG.groupRules[groupIndex] ??
    {
      groupIndex,
      startStage: groupIndex * STAGE_GROUP_SIZE + 1,
      endStage: (groupIndex + 1) * STAGE_GROUP_SIZE,
      requiredStars: 0,
      requiredXp: 0,
    };

  const missingStars = Math.max(0, rule.requiredStars - totalStars);
  const missingXp = Math.max(0, rule.requiredXp - totalXp);
  const unlocked = missingStars === 0 && missingXp === 0;

  return {
    groupIndex: rule.groupIndex,
    startStage: rule.startStage,
    endStage: rule.endStage,
    unlocked,
    requiredStars: rule.requiredStars,
    requiredXp: rule.requiredXp,
    currentStars: totalStars,
    currentXp: totalXp,
    missingStars,
    missingXp,
    starProgressPct:
      rule.requiredStars <= 0
        ? 100
        : Math.min(100, Math.round((totalStars / rule.requiredStars) * 100)),
    xpProgressPct:
      rule.requiredXp <= 0
        ? 100
        : Math.min(100, Math.round((totalXp / rule.requiredXp) * 100)),
  };
}

export function isStageAccessible(params: {
  stageNumber: number;
  maxSequentialUnlocked: number;
  totalStars: number;
  totalXp: number;
  alreadyCompleted?: boolean;
  config?: ProgressionConfigData;
}): { accessible: boolean; groupStatus: GroupUnlockStatus } {
  const {
    stageNumber,
    maxSequentialUnlocked,
    totalStars,
    totalXp,
    alreadyCompleted = false,
    config = activeProgressionConfig,
  } = params;
  const groupIdx = getGroupIndexForStage(stageNumber, config.groupSize);
  const groupStatus = evaluateGroupUnlock(groupIdx, totalStars, totalXp, config);

  // Never re-lock previously completed/unlocked stages
  if (alreadyCompleted || stageNumber <= maxSequentialUnlocked) {
    return {
      accessible: groupStatus.unlocked || alreadyCompleted || stageNumber <= 20 || stageNumber < maxSequentialUnlocked,
      groupStatus,
    };
  }

  return {
    accessible: groupStatus.unlocked && stageNumber <= maxSequentialUnlocked,
    groupStatus,
  };
}

export function computeHighestPlayableStage(params: {
  maxSequentialUnlocked: number;
  totalStars: number;
  totalXp: number;
  config?: ProgressionConfigData;
}): number {
  const { maxSequentialUnlocked, totalStars, totalXp, config = activeProgressionConfig } = params;
  let highestUnlockedGroupEnd = 20;
  for (const rule of config.groupRules) {
    const status = evaluateGroupUnlock(rule.groupIndex, totalStars, totalXp, config);
    if (status.unlocked) {
      highestUnlockedGroupEnd = Math.max(highestUnlockedGroupEnd, rule.endStage);
    } else {
      break;
    }
  }
  return Math.min(
    TOTAL_STAGES_PER_TIER,
    Math.min(Math.max(1, maxSequentialUnlocked), highestUnlockedGroupEnd)
  );
}
