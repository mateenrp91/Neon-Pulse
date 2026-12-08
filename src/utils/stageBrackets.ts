import {
  DEFAULT_PROGRESSION_CONFIG,
  STAGE_GROUP_SIZE,
  TOTAL_STAGE_GROUPS,
  TOTAL_STAGES_PER_TIER,
} from '../engines/progression/stageGroupEngine';

export interface StageBracket {
  index: number;
  label: string;
  start: number;
  end: number;
  requiredStars: number;
  requiredXp: number;
}

export const TOTAL_STAGES = TOTAL_STAGES_PER_TIER;
export const STAGE_BRACKET_SIZE = STAGE_GROUP_SIZE;

export const STAGE_BRACKETS: readonly StageBracket[] = DEFAULT_PROGRESSION_CONFIG.groupRules.map(
  (g) => ({
    index: g.groupIndex,
    label: `${g.startStage}–${g.endStage}`,
    start: g.startStage,
    end: g.endStage,
    requiredStars: g.requiredStars,
    requiredXp: g.requiredXp,
  })
);

export function clampStageId(stageId: number): number {
  if (!Number.isFinite(stageId)) return 1;
  return Math.max(1, Math.min(TOTAL_STAGES, Math.floor(stageId)));
}

export function getBracketIndexForStage(stageId: number): number {
  const safe = clampStageId(stageId);
  return Math.min(
    TOTAL_STAGE_GROUPS - 1,
    Math.max(0, Math.floor((safe - 1) / STAGE_BRACKET_SIZE))
  );
}

export function getStagesInBracket(bracketIndex: number): number[] {
  const safeIdx = Math.max(0, Math.min(STAGE_BRACKETS.length - 1, Math.floor(bracketIndex)));
  const range = STAGE_BRACKETS[safeIdx];
  return Array.from(
    { length: range.end - range.start + 1 },
    (_, i) => range.start + i
  );
}
