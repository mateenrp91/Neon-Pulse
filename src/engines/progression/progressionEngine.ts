import {
  Achievement,
  GamePlayState,
  MissionItem,
  UserGameSave,
} from '../../types/game';

export const RANK_TITLES: Array<{
  minLevel: number;
  en: string;
  fa: string;
}> = [
  { minLevel: 1, en: 'Newcomer', fa: 'تازه‌وارد' },
  { minLevel: 5, en: 'Initiate', fa: 'نوآموز' },
  { minLevel: 12, en: 'Focus Cadet', fa: 'دانش‌پژوه تمرکز' },
  { minLevel: 20, en: 'Neural Striker', fa: 'تکاور عصبی' },
  { minLevel: 30, en: 'Precision Tactician', fa: 'تاکتیسین دقت' },
  { minLevel: 40, en: 'Cognition Master', fa: 'استاد شناختی' },
  { minLevel: 50, en: 'Elite Synthesizer', fa: 'نخبه ترکیبی' },
];

export const MAX_PLAYER_LEVEL = 1000;
export const TOTAL_CORE_STAGES = 5 * 3 * 360;
export const MAX_CAREER_XP = TOTAL_CORE_STAGES * 100;
export const XP_PER_LEVEL = MAX_CAREER_XP / (MAX_PLAYER_LEVEL - 1);

export function xpForFirstClear(tier: 'easy' | 'medium' | 'hard'): number {
  return tier === 'easy' ? 90 : tier === 'medium' ? 100 : 110;
}

export function getCareerXpFromCompletedStages(
  levelProgress: Record<string, { completed: boolean }>
): number {
  let xp = 0;
  const validModes = new Set([
    'number_rush',
    'shadow_memory',
    'sudden_death',
    'color_pulse',
    'rule_switch',
  ]);
  for (const [key, progress] of Object.entries(levelProgress)) {
    if (!progress?.completed) continue;
    const parts = key.split(':');
    if (parts.length !== 3) continue;
    const [mode, tier, rawId] = parts;
    const stageId = Number(rawId);
    if (
      !validModes.has(mode) ||
      !Number.isInteger(stageId) ||
      stageId < 1 ||
      stageId > 360 ||
      (tier !== 'easy' && tier !== 'medium' && tier !== 'hard')
    ) continue;
    xp += xpForFirstClear(tier);
  }
  return Math.min(MAX_CAREER_XP, xp);
}

export function xpRequiredForLevel(_level: number): number {
  return XP_PER_LEVEL;
}

export function getLevelFromXp(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  rankEn: string;
  rankFa: string;
} {
  const safeXp = Math.max(0, Math.min(MAX_CAREER_XP, Math.floor(totalXp)));
  const level = Math.min(
    MAX_PLAYER_LEVEL,
    1 + Math.floor(safeXp / XP_PER_LEVEL)
  );
  const currentLevelXp =
    level === MAX_PLAYER_LEVEL ? 0 : safeXp % XP_PER_LEVEL;
  const rank =
    [...RANK_TITLES].reverse().find((r) => level >= r.minLevel) ??
    RANK_TITLES[0];

  return {
    level,
    currentLevelXp,
    nextLevelXp: Math.ceil(XP_PER_LEVEL),
    rankEn: rank.en,
    rankFa: rank.fa,
  };
}

export function calculateXpEarned(result: {
  score: number;
  accuracy: number;
  earnedStars: number;
  isDaily: boolean;
  isTimeExpired: boolean;
}): number {
  if (result.isTimeExpired) {
    return Math.max(15, Math.round(result.score * 0.08));
  }
  const base = 35 + Math.round(result.score * 0.045);
  const accuracyBonus = result.accuracy >= 92 ? 25 : result.accuracy >= 82 ? 12 : 0;
  const starBonus = result.earnedStars * 15;
  const dailyBonus = result.isDaily ? 45 : 0;
  return base + accuracyBonus + starBonus + dailyBonus;
}

export function createInitialAchievements(): Record<string, Achievement> {
  const list: Achievement[] = [
    // Number Rush
    {
      id: 'nr_first_clear',
      modeScope: 'number_rush',
      medalTier: 'bronze',
      titleEn: 'First Scan',
      titleFa: 'نخستین اسکن',
      descEn: 'Complete any Number Rush stage.',
      descFa: 'یک مرحله شتاب اعداد را کامل کنید.',
      icon: 'Zap',
      unlocked: false,
      progress: 0,
      maxProgress: 1,
      rewardUnlock: 'frame:circuit',
    },
    {
      id: 'nr_accuracy_95',
      modeScope: 'number_rush',
      medalTier: 'silver',
      titleEn: 'Sharp Eye',
      titleFa: 'چشم تیزبین',
      descEn: 'Clear Number Rush with 95%+ accuracy.',
      descFa: 'شتاب اعداد را با دقت بالای ۹۵٪ کامل کنید.',
      icon: 'Target',
      unlocked: false,
      progress: 0,
      maxProgress: 1,
    },
    {
      id: 'nr_hard_clear',
      modeScope: 'number_rush',
      medalTier: 'gold',
      titleEn: 'Grid Commander',
      titleFa: 'فرمانده شبکه',
      descEn: 'Complete 5 Hard Number Rush stages.',
      descFa: '۵ مرحله سخت شتاب اعداد را کامل کنید.',
      icon: 'Award',
      unlocked: false,
      progress: 0,
      maxProgress: 5,
      rewardUnlock: 'accessory:visor',
    },
    // Sudden Death
    {
      id: 'sd_first_defusal',
      modeScope: 'sudden_death',
      medalTier: 'gold',
      titleEn: 'Bomb Defuser',
      titleFa: 'خنثی‌ساز بمب',
      descEn: 'Clear a Sudden Death stage beating every 2-second fuse.',
      descFa: 'یک مرحله مرگ ناگهانی را پیش از انفجار بمب ۲ ثانیه‌ای تمام کنید.',
      icon: 'Flame',
      unlocked: false,
      progress: 0,
      maxProgress: 1,
    },
    // Shadow Memory
    {
      id: 'sm_first_recall',
      modeScope: 'shadow_memory',
      medalTier: 'bronze',
      titleEn: 'Recall Spark',
      titleFa: 'جرقه حافظه',
      descEn: 'Complete a Shadow Memory challenge.',
      descFa: 'یک مرحله حافظه سایه را کامل کنید.',
      icon: 'Brain',
      unlocked: false,
      progress: 0,
      maxProgress: 1,
    },
    {
      id: 'sm_flawless',
      modeScope: 'shadow_memory',
      medalTier: 'gold',
      titleEn: 'Eidetic Echo',
      titleFa: 'پژواک بی‌نقص',
      descEn: 'Finish Shadow Memory with 100% accuracy and 0 hints.',
      descFa: 'حافظه سایه را با دقت ۱۰۰٪ و بدون راهنما تمام کنید.',
      icon: 'Sparkles',
      unlocked: false,
      progress: 0,
      maxProgress: 1,
      rewardUnlock: 'accessory:halo',
    },
    {
      id: 'sm_ten_clears',
      modeScope: 'shadow_memory',
      medalTier: 'platinum',
      titleEn: 'Deep Vault',
      titleFa: 'خزانه عمیق',
      descEn: 'Complete 10 Shadow Memory stages.',
      descFa: '۱۰ مرحله حافظه سایه را به پایان برسانید.',
      icon: 'ShieldCheck',
      unlocked: false,
      progress: 0,
      maxProgress: 10,
      rewardUnlock: 'bg:horizon',
    },
    // Color Pulse
    {
      id: 'cp_first',
      modeScope: 'color_pulse',
      medalTier: 'bronze',
      titleEn: 'Parity Pulse',
      titleFa: 'نبض زوج و فرد',
      descEn: 'Complete a Color Pulse challenge.',
      descFa: 'یک چالش پالس رنگ را کامل کنید.',
      icon: 'Activity',
      unlocked: false,
      progress: 0,
      maxProgress: 1,
    },
    {
      id: 'cp_precision',
      modeScope: 'color_pulse',
      medalTier: 'silver',
      titleEn: 'Impulse Control',
      titleFa: 'کنترل تکانه',
      descEn: 'Finish Color Pulse with 92%+ accuracy.',
      descFa: 'پالس رنگ را با دقت ۹۲٪ یا بیشتر تمام کنید.',
      icon: 'Crosshair',
      unlocked: false,
      progress: 0,
      maxProgress: 1,
      rewardUnlock: 'frame:pulse',
    },
    {
      id: 'cp_combo_12',
      modeScope: 'color_pulse',
      medalTier: 'gold',
      titleEn: 'Rhythm Sync',
      titleFa: 'همگام با ریتم',
      descEn: 'Reach a 12+ combo inside Color Pulse.',
      descFa: 'در پالس رنگ به کمبوی ۱۲ یا بیشتر برسید.',
      icon: 'Flame',
      unlocked: false,
      progress: 0,
      maxProgress: 1,
    },
    // Rule Switch
    {
      id: 'rs_first',
      modeScope: 'rule_switch',
      medalTier: 'bronze',
      titleEn: 'Agile Mind',
      titleFa: 'ذهن چابک',
      descEn: 'Complete a Rule Switch stage.',
      descFa: 'یک مرحله تغییر قانون را کامل کنید.',
      icon: 'RefreshCw',
      unlocked: false,
      progress: 0,
      maxProgress: 1,
    },
    {
      id: 'rs_clean_shift',
      modeScope: 'rule_switch',
      medalTier: 'gold',
      titleEn: 'Zero Friction',
      titleFa: 'انتقال بی‌اصطکاک',
      descEn: 'Finish Rule Switch with 0 rule-switch errors.',
      descFa: 'تغییر قانون را بدون حتی یک خطای انتقال تمام کنید.',
      icon: 'CheckCircle',
      unlocked: false,
      progress: 0,
      maxProgress: 1,
      rewardUnlock: 'accessory:crown',
    },
    {
      id: 'rs_master_10',
      modeScope: 'rule_switch',
      medalTier: 'diamond',
      titleEn: 'Flex Architect',
      titleFa: 'معمار انعطاف',
      descEn: 'Complete 10 Rule Switch stages.',
      descFa: '۱۰ مرحله تغییر قانون را کامل کنید.',
      icon: 'Crown',
      unlocked: false,
      progress: 0,
      maxProgress: 10,
      rewardUnlock: 'theme:vapor',
    },
    // Global Progression
    {
      id: 'global_quad_master',
      modeScope: 'global',
      medalTier: 'platinum',
      titleEn: 'Quad Synergy',
      titleFa: 'هم‌افزایی چهارگانه',
      descEn: 'Complete at least one stage in 4 different game modes.',
      descFa: 'در حداقل ۴ حالت مختلف بازی یک مرحله را کامل کنید.',
      icon: 'Compass',
      unlocked: false,
      progress: 0,
      maxProgress: 4,
      rewardUnlock: 'frame:diamond',
    },
    {
      id: 'global_streak_5',
      modeScope: 'global',
      medalTier: 'silver',
      titleEn: 'Steady Habit',
      titleFa: 'عادت پایدار',
      descEn: 'Reach a 5-day Daily Challenge streak.',
      descFa: 'به زنجیره ۵ روزه چالش روزانه برسید.',
      icon: 'Calendar',
      unlocked: false,
      progress: 0,
      maxProgress: 5,
      rewardUnlock: 'theme:gold',
    },
    {
      id: 'global_stars_50',
      modeScope: 'global',
      medalTier: 'gold',
      titleEn: 'Star Collector',
      titleFa: 'گردآورنده ستاره',
      descEn: 'Earn 50 total stars across all modes.',
      descFa: 'در مجموع ۵۰ ستاره در تمام حالت‌ها کسب کنید.',
      icon: 'Star',
      unlocked: false,
      progress: 0,
      maxProgress: 50,
      rewardUnlock: 'theme:matrix',
    },
    {
      id: 'global_level_15',
      modeScope: 'global',
      medalTier: 'diamond',
      titleEn: 'Elite Neuro',
      titleFa: 'نخبه عصبی',
      descEn: 'Reach Player Level 15.',
      descFa: 'به سطح بازیکن ۱۵ برسید.',
      icon: 'Trophy',
      unlocked: false,
      progress: 0,
      maxProgress: 15,
      rewardUnlock: 'frame:elite',
    },
  ];

  return Object.fromEntries(list.map((a) => [a.id, a]));
}

export function generateDailyMissions(dateStr: string): MissionItem[] {
  return [
    {
      id: `daily-play-2-${dateStr}`,
      period: 'daily',
      mode: 'any',
      titleEn: 'Complete 2 rounds in any mode',
      titleFa: '۲ مرحله در هر حالتی را کامل کنید',
      target: 2,
      progress: 0,
      xpReward: 90,
      hintReward: 1,
      completed: false,
    },
    {
      id: `daily-acc-88-${dateStr}`,
      period: 'daily',
      mode: 'color_pulse',
      titleEn: 'Finish Color Pulse or Rule Switch with 88%+ accuracy',
      titleFa: 'پالس رنگ یا تغییر قانون را با دقت ۸۸٪+ تمام کنید',
      target: 1,
      progress: 0,
      xpReward: 120,
      hintReward: 1,
      completed: false,
    },
    {
      id: `daily-shadow-${dateStr}`,
      period: 'daily',
      mode: 'shadow_memory',
      titleEn: 'Complete 1 Shadow Memory recall stage',
      titleFa: '۱ مرحله حافظه سایه را کامل کنید',
      target: 1,
      progress: 0,
      xpReward: 100,
      hintReward: 1,
      completed: false,
    },
  ];
}

export function generateWeeklyMissions(weekKey: string): MissionItem[] {
  return [
    {
      id: `weekly-10-rounds-${weekKey}`,
      period: 'weekly',
      mode: 'any',
      titleEn: 'Complete 10 training rounds this week',
      titleFa: 'این هفته ۱۰ مرحله تمرینی کامل کنید',
      target: 10,
      progress: 0,
      xpReward: 320,
      hintReward: 3,
      completed: false,
    },
    {
      id: `weekly-ruleswitch-3-${weekKey}`,
      period: 'weekly',
      mode: 'rule_switch',
      titleEn: 'Clear 3 Rule Switch challenges',
      titleFa: '۳ چالش تغییر قانون را کامل کنید',
      target: 3,
      progress: 0,
      xpReward: 260,
      hintReward: 2,
      completed: false,
    },
  ];
}

export function evaluatePostGameProgression(
  save: UserGameSave,
  result: GamePlayState,
  todayStr?: string
): {
  updatedAchievements: Record<string, Achievement>;
  newlyUnlockedIds: string[];
  updatedMissions: MissionItem[];
  updatedClaimedMissionIds: string[];
  completedMissionTitles: string[];
  bonusMissionXp: number;
  bonusHints: number;
  newCosmetics: string[];
  unlockedThemes: UserGameSave['unlockedThemes'];
} {
  const updatedAchievements: Record<string, Achievement> = {
    ...save.achievements,
  };
  const newlyUnlockedIds: string[] = [];
  const newCosmetics: string[] = [];
  const unlockedThemes = [...save.unlockedThemes];
  const nowDate = new Date();
  const nowStr =
    todayStr ??
    `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;

  const markProgress = (id: string, nextVal: number, additive = false) => {
    const a = updatedAchievements[id];
    if (!a || a.unlocked) return;
    const progress = Math.min(a.maxProgress, additive ? a.progress + nextVal : Math.max(a.progress, nextVal));
    const unlocked = progress >= a.maxProgress;
    updatedAchievements[id] = {
      ...a,
      progress,
      unlocked,
      unlockedAt: unlocked ? nowStr : undefined,
    };
    if (unlocked) {
      newlyUnlockedIds.push(id);
      if (a.rewardUnlock) {
        if (a.rewardUnlock.startsWith('theme:')) {
          const themeId = a.rewardUnlock.replace('theme:', '') as UserGameSave['currentTheme'];
          if (!unlockedThemes.includes(themeId)) {
            unlockedThemes.push(themeId);
          }
        } else if (!save.unlockedCosmetics.includes(a.rewardUnlock)) {
          newCosmetics.push(a.rewardUnlock);
        }
      }
    }
  };

  if (!result.isTimeExpired) {
    if (result.level.mode === 'number_rush') {
      markProgress('nr_first_clear', 1);
      if (result.accuracy >= 95) markProgress('nr_accuracy_95', 1);
      if (result.level.tier === 'hard') markProgress('nr_hard_clear', 1, true);
    }
    if (result.level.mode === 'sudden_death') {
      markProgress('sd_first_defusal', 1);
    }
    if (result.level.mode === 'shadow_memory') {
      markProgress('sm_first_recall', 1);
      if (result.accuracy >= 100 && result.hintsUsed === 0) {
        markProgress('sm_flawless', 1);
      }
      markProgress('sm_ten_clears', 1, true);
    }
    if (result.level.mode === 'color_pulse') {
      markProgress('cp_first', 1);
      if (result.accuracy >= 92) markProgress('cp_precision', 1);
      if (result.maxCombo >= 12) markProgress('cp_combo_12', 1);
    }
    if (result.level.mode === 'rule_switch') {
      markProgress('rs_first', 1);
      if (result.ruleSwitchErrors === 0) markProgress('rs_clean_shift', 1);
      markProgress('rs_master_10', 1, true);
    }

    const modesCompleted = new Set(
      save.sessionHistory
        .filter((s) => !s.isTimeExpired)
        .map((s) => s.mode)
        .concat([result.level.mode])
    );
    markProgress('global_quad_master', modesCompleted.size);
  }

  markProgress('global_streak_5', save.dailyChallenge.streak);
  markProgress('global_stars_50', save.totalStars + result.earnedStars);
  markProgress('global_level_15', save.profile.playerLevel);

  // Missions update with duplicate reward prevention
  let bonusMissionXp = 0;
  let bonusHints = 0;
  const updatedClaimedMissionIds = [...(save.claimedMissionIds ?? [])];
  const completedMissionTitles: string[] = [];

  const updatedMissions = save.missions.map((m) => {
    if (m.completed || result.isTimeExpired) return m;
    let inc = 0;
    if (m.id.startsWith('daily-play-2') || m.id.startsWith('weekly-10-rounds')) {
      inc = 1;
    } else if (
      m.id.startsWith('daily-acc-88') &&
      (result.level.mode === 'color_pulse' || result.level.mode === 'rule_switch') &&
      result.accuracy >= 88
    ) {
      inc = 1;
    } else if (m.id.startsWith('daily-shadow') && result.level.mode === 'shadow_memory') {
      inc = 1;
    } else if (m.id.startsWith('weekly-ruleswitch') && result.level.mode === 'rule_switch') {
      inc = 1;
    }

    if (inc === 0) return m;
    const progress = Math.min(m.target, m.progress + inc);
    const completed = progress >= m.target;
    if (completed && !updatedClaimedMissionIds.includes(m.id)) {
      updatedClaimedMissionIds.push(m.id);
      bonusMissionXp += m.xpReward;
      bonusHints += m.hintReward;
      completedMissionTitles.push(save.language === 'fa' ? m.titleFa : m.titleEn);
    }
    return { ...m, progress, completed };
  });

  return {
    updatedAchievements,
    newlyUnlockedIds,
    updatedMissions,
    updatedClaimedMissionIds: updatedClaimedMissionIds.slice(-100),
    completedMissionTitles,
    bonusMissionXp,
    bonusHints,
    newCosmetics,
    unlockedThemes,
  };
}
