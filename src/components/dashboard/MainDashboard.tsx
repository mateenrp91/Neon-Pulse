import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  BarChart3,
  Bomb,
  Brain,
  ChevronRight,
  Cloud,
  Flame,
  Gauge,
  HelpCircle,
  Home,
  Lock,
  Moon,
  Play,
  RefreshCw,
  Settings,
  Sparkles,
  Star,
  Sun,
  Ticket,
  Trophy,
  Tv,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  DifficultyPlayMode,
  DifficultyTier,
  GameMode,
  ProgressionConfigData,
  RewardedAdPlacement,
  UserGameSave,
} from '../../types/game';
import { getCopy } from '../../utils/i18n';
import { formatDigits, formatNumber } from '../../utils/persian';
import { getLevelFromXp } from '../../engines/progression/progressionEngine';
import { getLevelKey } from '../../services/storage/storageService';
import {
  evaluateGroupUnlock,
  isStageAccessible,
} from '../../engines/progression/stageGroupEngine';
import { AvatarDisplay } from '../profile/AvatarDisplay';
import { VisualStreakCounter } from '../common/VisualStreakCounter';
import { soundEngine } from '../../engines/audio/soundEngine';
import {
  getBracketIndexForStage,
  getStagesInBracket,
  STAGE_BRACKETS,
} from '../../utils/stageBrackets';

import modeNumberRushImg from '../../assets/images/mode_number_rush_1794515687357.jpg';
import modeShadowMemoryImg from '../../assets/images/mode_shadow_memory_1794515687537.jpg';
import modeSuddenDeathImg from '../../assets/images/mode_sudden_death_arena_1795459467337.jpg';
import modeColorPulseImg from '../../assets/images/mode_color_pulse_1794515687926.jpg';
import modeRuleSwitchImg from '../../assets/images/mode_rule_switch_1794515688927.jpg';

interface MainDashboardProps {
  save: UserGameSave;
  progressionConfig: ProgressionConfigData;
  initialStageView?: { mode: GameMode; tier: DifficultyTier } | null;
  isAdmin?: boolean;
  onSelectMode: (mode: GameMode) => void;
  onContinueLast: () => void;
  onQuickPlay?: (
    mode: GameMode,
    tier: DifficultyTier,
    levelId: number,
    playMode: DifficultyPlayMode
  ) => void;
  onToggleAppearance?: () => void;
  onToggleMute: () => void;
  onOpenStartScreen?: () => void;
  onOpenAvatarProfile: () => void;
  onOpenAccountSync: () => void;
  onOpenAdminDashboard?: () => void;
  onOpenModeHelp: (mode: GameMode) => void;
  onOpenMissions: () => void;
  onOpenAchievements: () => void;
  onOpenLeaderboard: () => void;
  onOpenSettings: () => void;
  onWatchRewardedAd?: (placement: RewardedAdPlacement) => void;
}

interface ModeCardMeta {
  mode: GameMode;
  artSrc: string;
  icon: React.ReactNode;
  borderAccent: string;
  rimBar: string;
  iconBoxClass: string;
  accentText: string;
  progressFill: string;
  fallbackGrad: string;
  gridSpanClass: string;
}

const ALL_FIVE_MODES: ModeCardMeta[] = [
  {
    mode: 'number_rush',
    artSrc: modeNumberRushImg,
    icon: <Zap className="w-5 h-5" />,
    borderAccent:
      'border-cyan-500/45 dark:border-[#00FFD1]/45 hover:border-cyan-600 dark:hover:border-[#00FFD1] dark:hover:shadow-[0_0_24px_rgba(0,255,209,0.22)]',
    rimBar: 'from-[#0284c7] via-[#00FFD1] to-[#01C4E7]',
    iconBoxClass:
      'bg-cyan-500/18 border-cyan-500/70 text-cyan-800 dark:text-[#00FFD1]',
    accentText: 'text-cyan-950 dark:text-[#00FFD1]',
    progressFill: 'from-[#0284c7] to-[#00FFD1]',
    fallbackGrad: 'from-cyan-950 via-slate-950 to-sky-900',
    gridSpanClass: 'lg:col-span-3',
  },
  {
    mode: 'shadow_memory',
    artSrc: modeShadowMemoryImg,
    icon: <Brain className="w-5 h-5" />,
    borderAccent:
      'border-violet-500/45 dark:border-[#C501E2]/45 hover:border-violet-600 dark:hover:border-[#C501E2] dark:hover:shadow-[0_0_24px_rgba(197,1,226,0.22)]',
    rimBar: 'from-[#7c3aed] via-[#C501E2] to-[#F82D97]',
    iconBoxClass:
      'bg-violet-500/18 border-violet-500/70 text-violet-800 dark:text-[#e68aff]',
    accentText: 'text-violet-950 dark:text-[#eb9eff]',
    progressFill: 'from-[#7c3aed] to-[#F82D97]',
    fallbackGrad: 'from-indigo-950 via-slate-950 to-purple-900',
    gridSpanClass: 'lg:col-span-3',
  },
  {
    mode: 'sudden_death',
    artSrc: modeSuddenDeathImg,
    icon: <Bomb className="w-5 h-5" />,
    borderAccent:
      'border-rose-500/45 dark:border-[#FF0534]/45 hover:border-rose-600 dark:hover:border-[#FF0534] dark:hover:shadow-[0_0_24px_rgba(255,5,52,0.22)]',
    rimBar: 'from-[#e11d48] via-[#FF0534] to-[#FF6A00]',
    iconBoxClass:
      'bg-rose-500/18 border-rose-500/70 text-rose-800 dark:text-[#ff6b85]',
    accentText: 'text-rose-950 dark:text-[#ff7890]',
    progressFill: 'from-[#e11d48] to-[#FF6A00]',
    fallbackGrad: 'from-rose-950 via-slate-950 to-orange-950',
    gridSpanClass: 'lg:col-span-2',
  },
  {
    mode: 'color_pulse',
    artSrc: modeColorPulseImg,
    icon: <Activity className="w-5 h-5" />,
    borderAccent:
      'border-pink-500/45 dark:border-[#F82D97]/45 hover:border-pink-600 dark:hover:border-[#F82D97] dark:hover:shadow-[0_0_24px_rgba(248,45,151,0.22)]',
    rimBar: 'from-[#db2777] via-[#F82D97] to-[#01C4E7]',
    iconBoxClass:
      'bg-pink-500/18 border-pink-500/70 text-pink-800 dark:text-[#F82D97]',
    accentText: 'text-pink-950 dark:text-[#ff74bc]',
    progressFill: 'from-[#db2777] to-[#01C4E7]',
    fallbackGrad: 'from-fuchsia-950 via-slate-950 to-sky-950',
    gridSpanClass: 'lg:col-span-2',
  },
  {
    mode: 'rule_switch',
    artSrc: modeRuleSwitchImg,
    icon: <RefreshCw className="w-5 h-5" />,
    borderAccent:
      'border-emerald-500/45 dark:border-[#2EF8A0]/45 hover:border-emerald-600 dark:hover:border-[#2EF8A0] dark:hover:shadow-[0_0_24px_rgba(46,248,160,0.22)]',
    rimBar: 'from-[#059669] via-[#2EF8A0] to-[#01C4E7]',
    iconBoxClass:
      'bg-emerald-500/18 border-emerald-500/70 text-emerald-800 dark:text-[#2EF8A0]',
    accentText: 'text-emerald-950 dark:text-[#2EF8A0]',
    progressFill: 'from-[#059669] to-[#01C4E7]',
    fallbackGrad: 'from-emerald-950 via-slate-950 to-cyan-950',
    gridSpanClass: 'sm:col-span-2 lg:col-span-2',
  },
];

export const MainDashboard: React.FC<MainDashboardProps> = ({
  save,
  progressionConfig,
  initialStageView,
  isAdmin = false,
  onContinueLast,
  onQuickPlay,
  onToggleAppearance,
  onToggleMute,
  onOpenStartScreen,
  onOpenAvatarProfile,
  onOpenAccountSync,
  onOpenAdminDashboard,
  onOpenModeHelp,
  onOpenMissions,
  onOpenAchievements,
  onOpenLeaderboard,
  onOpenSettings,
  onWatchRewardedAd,
}) => {
  const isFa = save.language === 'fa';
  const copy = getCopy(save.language);
  const xpInfo = getLevelFromXp(save.profile.xp);
  const xpPct = Math.min(
    100,
    Math.round((xpInfo.currentLevelXp / Math.max(1, xpInfo.nextLevelXp)) * 100)
  );
  const unlockedAchievementCount = Object.values(save.achievements).filter(
    (a) => a.unlocked
  ).length;

  const [selectedMode, setSelectedMode] = useState<GameMode | null>(
    () => initialStageView?.mode ?? null
  );
  const [selectedTier, setSelectedTier] = useState<DifficultyTier | null>(
    () => initialStageView?.tier ?? null
  );
  const [rangeIndex, setRangeIndex] = useState(() =>
    initialStageView
      ? getBracketIndexForStage(
          save.unlockedLevels[initialStageView.mode][initialStageView.tier]
        )
      : 0
  );
  const [failedModeArt, setFailedModeArt] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialStageView) {
      setSelectedMode(initialStageView.mode);
      setSelectedTier(initialStageView.tier);
      setRangeIndex(
        getBracketIndexForStage(
          save.unlockedLevels[initialStageView.mode][initialStageView.tier]
        )
      );
    }
  }, [initialStageView, save.unlockedLevels]);

  const isAudioMuted = save.audioSettings.muted || !save.audioSettings.enabled;
  const boostRemainingMs = Math.max(
    0,
    (save.rewardedAdState?.tempBoostUntil ?? 0) - Date.now()
  );
  const boostRemainingMins = Math.ceil(boostRemainingMs / 60000);

  // Continue target preview metadata
  const lastSess = save.sessionHistory[save.sessionHistory.length - 1];
  const continueMode: GameMode = lastSess?.mode ?? 'number_rush';
  const continueTier: DifficultyTier =
    save.adaptiveState[continueMode]?.recommendedTier ?? 'easy';
  const continueLvl = save.unlockedLevels[continueMode][continueTier];

  const handleChooseTier = (mode: GameMode, tier: DifficultyTier) => {
    soundEngine.unlockFromGesture();
    soundEngine.playNav();
    const frontier = save.unlockedLevels[mode][tier];
    setRangeIndex(getBracketIndexForStage(frontier));
    setSelectedTier(tier);
  };

  const launchExactLevel = (
    mode: GameMode,
    tier: DifficultyTier,
    levelId: number
  ) => {
    soundEngine.unlockFromGesture();
    soundEngine.playButtonClick();
    const playStyle = save.preferredPlayMode[mode] ?? 'adaptive';
    setSelectedMode(null);
    setSelectedTier(null);
    if (onQuickPlay) {
      onQuickPlay(mode, tier, levelId, playStyle);
    } else {
      onContinueLast();
    }
  };

  const handleNav = (fn: () => void) => {
    soundEngine.unlockFromGesture();
    soundEngine.playNav();
    fn();
  };

  const getTierSpecLabel = (mode: GameMode, tier: DifficultyTier) => {
    if (mode === 'sudden_death') {
      const fuseMap: Record<typeof save.gameSpeed, [string, string, string]> = {
        relaxed: ['5.0', '4.0', '3.0'],
        balanced: ['4.0', '3.0', '2.0'],
        fast: ['3.5', '2.6', '1.8'],
      };
      const secs = fuseMap[save.gameSpeed];
      if (tier === 'easy') {
        return isFa
          ? `۴×۴ · فیوز ${formatDigits(secs[0], 'fa')} ثانیه`
          : `4×4 · ${secs[0]}s Fuse`;
      }
      if (tier === 'medium') {
        return isFa
          ? `۵×۵ · فیوز ${formatDigits(secs[1], 'fa')} ثانیه`
          : `5×5 · ${secs[1]}s Fuse`;
      }
      return isFa
        ? `۶×۶ · فیوز ${formatDigits(secs[2], 'fa')} ثانیه`
        : `6×6 · ${secs[2]}s Fuse`;
    }
    if (mode === 'shadow_memory') {
      if (tier === 'easy') return isFa ? 'اعداد ۱ تا ۸' : 'Numbers 1–8';
      if (tier === 'medium') return isFa ? 'اعداد ۱ تا ۹' : 'Numbers 1–9';
      return isFa ? 'اعداد ۱ تا ۱۲' : 'Numbers 1–12';
    }
    if (tier === 'easy') return isFa ? '۴×۴ · اعداد نزدیک' : '4×4 · Neighbor Path';
    if (tier === 'medium') return isFa ? '۵×۵ · متعادل' : '5×5 · Balanced';
    return isFa ? '۶×۶ · پراکنده سخت' : '6×6 · Wide Scatter';
  };

  const levelNumbers = getStagesInBracket(rangeIndex);

  // Level Ring Math
  const ringRadius = 35;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - xpPct / 100);

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden flex flex-col items-center justify-between pt-safe animate-stage-enter">
      {/* Top Arcade Header */}
      <header className="w-full max-w-5xl px-4 sm:px-6 pt-3 sm:pt-4 flex items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => handleNav(onOpenAvatarProfile)}
          className="game-panel min-h-[50px] px-3 py-1.5 flex items-center gap-3 hover:border-cyan-500 dark:hover:border-[#00FFD1] transition-all max-w-[62%] sm:max-w-none"
        >
          <AvatarDisplay
            config={save.profile.avatarConfig}
            size={36}
            reducedMotion={save.focusMode.enabled}
          />
          <div className="text-left rtl:text-right leading-tight min-w-0">
            <div className="font-display text-xs sm:text-sm font-black tracking-wide text-slate-900 dark:text-white truncate">
              {save.profile.name}
            </div>
            <div className="text-[11px] font-mono-num text-cyan-800 dark:text-[#00FFD1] font-bold truncate">
              {isFa
                ? `سطح ${formatDigits(xpInfo.level, save.language)}`
                : `Lv.${xpInfo.level}`}{' '}
              · {formatDigits(save.totalStars, save.language)}★
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && onOpenAdminDashboard && (
            <button
              type="button"
              onClick={() => handleNav(onOpenAdminDashboard)}
              aria-label="Admin Console"
              title="Admin Console"
              className="game-panel h-11 px-3 flex items-center justify-center gap-1.5 border-amber-500/65 text-amber-700 dark:text-amber-300 font-display text-xs font-extrabold hover:border-amber-400 transition-all whitespace-nowrap"
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline">{isFa ? 'پنل ادمین' : 'Admin'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNav(onOpenAccountSync)}
            aria-label={copy.accountSync}
            title={copy.accountSync}
            className={`game-panel h-11 px-3 flex items-center justify-center gap-1.5 font-display text-xs font-extrabold transition-all whitespace-nowrap ${
              save.profile.accountMode !== 'guest'
                ? 'border-emerald-500/60 text-emerald-700 dark:text-[#2EF8A0]'
                : 'border-cyan-500/45 text-cyan-800 dark:text-[#00FFD1]'
            }`}
          >
            <Cloud className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">
              {save.profile.accountMode === 'linked'
                ? isFa
                  ? 'ابری متصل'
                  : 'Synced'
                : isFa
                  ? 'حساب کاربری'
                  : 'Account'}
            </span>
          </button>

          {onToggleAppearance && (
            <button
              type="button"
              onClick={() => {
                soundEngine.unlockFromGesture();
                soundEngine.playNav();
                onToggleAppearance();
              }}
              aria-label={isFa ? 'تغییر تم روشن/تاریک' : 'Toggle Light/Dark Theme'}
              className="game-panel w-11 h-11 flex items-center justify-center text-orange-600 dark:text-[#FF6A00] hover:border-orange-500 transition-all"
            >
              {save.appearanceMode === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.unlockFromGesture();
              onToggleMute();
            }}
            aria-label={
              isAudioMuted
                ? isFa
                  ? 'فعال کردن صدا'
                  : 'Unmute Audio'
                : isFa
                  ? 'بی‌صدا'
                  : 'Mute Audio'
            }
            className={`game-panel w-11 sm:w-auto h-11 sm:px-3 flex items-center justify-center gap-1.5 font-display text-xs font-extrabold transition-all whitespace-nowrap ${
              isAudioMuted
                ? 'border-rose-500/65 text-rose-700 dark:text-[#ff6b85]'
                : 'border-cyan-500/60 text-cyan-800 dark:text-[#00FFD1]'
            }`}
          >
            {isAudioMuted ? (
              <VolumeX className="w-4 h-4 shrink-0" />
            ) : (
              <Volume2 className="w-4 h-4 shrink-0" />
            )}
            <span className="hidden lg:inline">
              {isAudioMuted ? (isFa ? 'بی‌صدا' : 'Muted') : isFa ? 'صدا' : 'Audio'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNav(onOpenSettings)}
            aria-label={copy.settings}
            className="game-panel h-11 px-3 flex items-center justify-center gap-1.5 text-slate-900 dark:text-white font-display text-xs font-extrabold hover:border-cyan-500 dark:hover:border-[#00FFD1] transition-all whitespace-nowrap"
          >
            <Settings className="w-4 h-4 text-cyan-700 dark:text-[#00FFD1] shrink-0" />
            <span className="hidden lg:inline">{copy.settings}</span>
          </button>
        </div>
      </header>

      {/* Main Game Menu Stage */}
      <main className="w-full max-w-5xl flex-1 flex flex-col justify-center gap-4 sm:gap-5 px-4 sm:px-6 py-3 sm:py-4">
        {selectedMode === null && (
          <>
            {/* Top Arcade Command Deck: Title Banner + Continue CTA + Daily Streak */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-8 game-panel p-5 sm:p-6 flex flex-col justify-between gap-4 border-cyan-500/45 dark:border-[#01C4E7]/45 relative overflow-hidden">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="text-xs font-bold text-purple-700 dark:text-[#F82D97] flex flex-wrap items-center gap-2 font-mono-num">
                      <span>{isFa ? xpInfo.rankFa : xpInfo.rankEn}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-cyan-800 dark:text-[#00FFD1]">
                        {isFa
                          ? `بهترین امتیاز ${formatNumber(save.highScore, save.language)}`
                          : `High Score ${formatNumber(save.highScore, save.language)}`}
                      </span>
                    </div>

                    <h1
                      className={`font-display text-3xl sm:text-5xl font-black tracking-tight leading-none ${
                        !save.focusMode.enabled
                          ? 'dark:drop-shadow-[0_0_24px_rgba(0,255,209,0.42)]'
                          : ''
                      }`}
                    >
                      {isFa ? (
                        <span className="text-cyan-700 dark:text-[#00FFD1]">نئون پالس</span>
                      ) : (
                        <>
                          <span className="text-cyan-700 dark:text-[#00FFD1]">NEON</span>{' '}
                          <span className="text-pink-700 dark:text-[#F82D97]">PULSE</span>
                        </>
                      )}
                    </h1>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-lg font-medium">
                      {copy.appSubtitle}
                    </p>
                  </div>

                  {/* Level Gauge */}
                  <div className="relative w-20 h-20 sm:w-22 sm:h-22 shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 92 92" className="w-full h-full -rotate-90">
                      <circle
                        cx="46"
                        cy="46"
                        r={ringRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="4"
                        strokeDasharray="3 4"
                        className="text-slate-300 dark:text-slate-700"
                      />
                      <circle
                        cx="46"
                        cy="46"
                        r={ringRadius}
                        fill="none"
                        stroke="url(#arcadeLevelGrad)"
                        strokeWidth="5.5"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                      />
                      <defs>
                        <linearGradient id="arcadeLevelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#00FFD1" />
                          <stop offset="50%" stopColor="#01C4E7" />
                          <stop offset="100%" stopColor="#F82D97" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[9px] font-display font-bold tracking-widest text-slate-600 dark:text-[#00FFD1]">
                        {isFa ? 'سطح' : 'LVL'}
                      </span>
                      <span className="font-mono-num text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-none">
                        {formatDigits(xpInfo.level, save.language)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Arcade Quick-Continue Action + Clean XP Bar */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlockFromGesture();
                      soundEngine.playButtonClick();
                      onContinueLast();
                    }}
                    className="relative overflow-hidden arcade-cta-sheen min-h-[48px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#7c3aed] dark:from-[#00FFD1] dark:to-[#01C4E7] text-white dark:text-slate-950 font-display text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md dark:shadow-[0_0_22px_rgba(0,255,209,0.34)] hover:brightness-110 active:scale-[0.98] transition-all shrink-0"
                  >
                    <Play className="w-4 h-4 fill-current shrink-0" />
                    <span>
                      {copy.continuePlaying} · {copy.modes[continueMode].title.split('·')[0].trim()} #
                      {formatDigits(continueLvl, save.language)}
                    </span>
                  </button>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono-num font-bold text-slate-700 dark:text-slate-200">
                      <span className="truncate">
                        {isFa
                          ? `تجربه سطح ${formatDigits(xpInfo.level, save.language)}`
                          : `Rank XP · Lv.${xpInfo.level}`}
                      </span>
                      <span className="text-cyan-800 dark:text-[#00FFD1] shrink-0">
                        {formatDigits(xpInfo.currentLevelXp, save.language)} /{' '}
                        {formatDigits(xpInfo.nextLevelXp, save.language)} XP
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-sm bg-slate-200 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#0284c7] via-[#00FFD1] to-[#F82D97] transition-all duration-300"
                        style={{ width: `${xpPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4">
                <VisualStreakCounter
                  dailyChallenge={save.dailyChallenge}
                  language={save.language}
                  reducedMotion={save.focusMode.enabled}
                  onOpenDaily={() => handleNav(onOpenMissions)}
                />
              </div>
            </section>

            {/* Economy, Speed & Optional Rewarded Boost Bar */}
            <section className="game-panel px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 border-cyan-500/35 dark:border-[#00FFD1]/35">
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                <span className="inline-flex items-center gap-1 font-mono-num text-pink-700 dark:text-[#ff8cc8]">
                  <Zap className="w-4 h-4 shrink-0" />
                  <span>
                    {copy.pulsePoints}: {formatNumber(save.pulsePoints, save.language)}
                  </span>
                </span>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono-num text-amber-700 dark:text-amber-300">
                  <Ticket className="w-4 h-4 shrink-0" />
                  <span>
                    {copy.retryTickets}: {formatDigits(save.retryTickets, save.language)}
                  </span>
                </span>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => handleNav(onOpenSettings)}
                  className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-cyan-700 dark:hover:text-[#00FFD1] min-h-[38px]"
                >
                  <Gauge className="w-4 h-4 text-cyan-600 dark:text-[#00FFD1] shrink-0" />
                  <span>
                    {copy.speeds[save.gameSpeed]}
                  </span>
                </button>
                <span className="text-slate-400 hidden sm:inline" aria-hidden="true">·</span>
                <span className="font-mono-num text-cyan-700 dark:text-[#00FFD1] hidden sm:inline">
                  {isFa
                    ? `راهنما: ${formatDigits(save.hintTokens, save.language)}`
                    : `Hints: ${save.hintTokens}`}
                </span>
              </div>

              {onWatchRewardedAd && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playNav();
                      onWatchRewardedAd('hint_tokens');
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-amber-500/55 bg-amber-500/12 text-amber-800 dark:text-amber-300 text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{isFa ? '+۲ راهنما (تبلیغ)' : '+2 Hints (Ad)'}</span>
                  </button>

                  {boostRemainingMs > 0 ? (
                    <span className="min-h-[38px] px-3 py-1.5 rounded-xl border border-emerald-500/55 bg-emerald-500/12 text-emerald-700 dark:text-[#2EF8A0] text-xs font-black inline-flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isFa
                          ? `تقویت +۲۵٪ XP فعال (${formatDigits(boostRemainingMins, save.language)} د)`
                          : `+25% XP Active (${boostRemainingMins}m)`}
                      </span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playNav();
                        onWatchRewardedAd('neon_boost');
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-cyan-500/55 bg-cyan-500/12 text-cyan-800 dark:text-[#00FFD1] text-xs font-black inline-flex items-center gap-1.5"
                    >
                      <Tv className="w-3.5 h-3.5 shrink-0" />
                      <span>{isFa ? 'تقویت +۲۵٪ XP (تبلیغ)' : '+25% XP Boost (Ad)'}</span>
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* 5 Real-Game Illustrated Arcade Mode Showcase Tiles */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-[#00FFD1] tracking-wide uppercase">
                  {isFa ? 'انتخاب میدان بازی' : 'Select Arcade Mode'}
                </h2>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 font-mono-num">
                  {isFa
                    ? `${formatDigits(5, save.language)} میدان · ${formatDigits(360, save.language)} مرحله در هر سطح`
                    : '5 Arenas · 360 Stages Each'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
                {ALL_FIVE_MODES.map((item) => {
                  const info = copy.modes[item.mode];
                  const unlockedTotal =
                    save.unlockedLevels[item.mode].easy +
                    save.unlockedLevels[item.mode].medium +
                    save.unlockedLevels[item.mode].hard;
                  const masteryPct = Math.min(
                    100,
                    Math.round((unlockedTotal / 1080) * 100)
                  );
                  const artFailed = Boolean(failedModeArt[item.mode]);

                  return (
                    <div
                      key={item.mode}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        soundEngine.unlockFromGesture();
                        soundEngine.playNav();
                        setSelectedMode(item.mode);
                        setSelectedTier(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          soundEngine.unlockFromGesture();
                          soundEngine.playNav();
                          setSelectedMode(item.mode);
                          setSelectedTier(null);
                        }
                      }}
                      className={`game-panel group relative overflow-hidden p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-h-[144px] sm:min-h-[154px] text-left rtl:text-right transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer ${item.gridSpanClass} ${item.borderAccent}`}
                    >
                      {!artFailed ? (
                        <img
                          src={item.artSrc}
                          alt=""
                          aria-hidden="true"
                          onError={() =>
                            setFailedModeArt((prev) => ({ ...prev, [item.mode]: true }))
                          }
                          className="absolute inset-0 w-full h-full object-cover object-center opacity-22 dark:opacity-55 transition-transform duration-300 group-hover:scale-105"
                          draggable={false}
                        />
                      ) : (
                        <div
                          aria-hidden="true"
                          className={`absolute inset-0 bg-gradient-to-br ${item.fallbackGrad} opacity-15 dark:opacity-60`}
                        />
                      )}

                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/85 to-white/68 dark:from-[#040814]/95 dark:via-[#060b1c]/78 dark:to-[#070d20]/42 pointer-events-none"
                      />

                      <div
                        aria-hidden="true"
                        className={`absolute top-0 left-0 right-0 h-[2.5px] bg-gradient-to-r ${item.rimBar} opacity-85`}
                      />

                      <div className="relative z-10 flex items-start justify-between gap-2 w-full">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div
                            className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${item.iconBoxClass}`}
                          >
                            {item.icon}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div
                              className={`font-display text-sm sm:text-base font-black tracking-tight truncate ${item.accentText}`}
                            >
                              {info.title}
                            </div>
                            <div className="text-xs text-slate-700 dark:text-slate-200 line-clamp-1 mt-0.5 font-semibold">
                              {info.short}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              soundEngine.playNav();
                              onOpenModeHelp(item.mode);
                            }}
                            aria-label={`${copy.modeHelp}: ${info.title}`}
                            title={copy.modeHelp}
                            className="w-8 h-8 rounded-lg border border-slate-300/80 dark:border-slate-700 bg-white/85 dark:bg-slate-900/85 flex items-center justify-center text-cyan-700 dark:text-[#00FFD1] hover:border-cyan-500"
                          >
                            <HelpCircle className="w-4 h-4" />
                          </button>
                          <ChevronRight
                            className={`w-4 h-4 text-slate-500 dark:text-slate-300 group-hover:text-cyan-700 dark:group-hover:text-[#00FFD1] transition-transform duration-150 group-hover:translate-x-0.5 shrink-0 ${
                              isFa ? 'rotate-180 group-hover:-translate-x-0.5' : ''
                            }`}
                          />
                        </div>
                      </div>

                      <div className="relative z-10 w-full space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-mono-num font-bold text-slate-700 dark:text-slate-300">
                          <span>
                            {isFa
                              ? `${formatDigits(unlockedTotal, save.language)} مرحله باز`
                              : `${unlockedTotal} / 1080 Stages`}
                          </span>
                          <span>
                            {formatDigits(masteryPct, save.language)}
                            {isFa ? '٪' : '%'}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-sm bg-slate-200/90 dark:bg-slate-950/90 overflow-hidden">
                          <div
                            className={`h-full bg-gradient-to-r ${item.progressFill}`}
                            style={{ width: `${Math.max(4, masteryPct)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* View 2: Easy / Medium / Hard Arena Selector */}
        {selectedMode !== null && selectedTier === null && (
          <section className="game-panel p-5 sm:p-6 space-y-5 animate-stage-enter border-cyan-500/45 dark:border-[#01C4E7]/45">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playNav();
                    setSelectedMode(null);
                  }}
                  aria-label={copy.back}
                  className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-800 dark:text-[#00FFD1] hover:border-cyan-500 shrink-0"
                >
                  <ArrowLeft className={`w-5 h-5 ${isFa ? 'rotate-180' : ''}`} />
                </button>
                <div className="min-w-0">
                  <h2 className="font-display text-lg sm:text-2xl font-black text-slate-900 dark:text-white truncate">
                    {copy.modes[selectedMode].title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    {isFa
                      ? 'سطح دشواری را برای نمایش بسته‌های ۲۰مرحله‌ای انتخاب کنید:'
                      : 'Choose difficulty tier to browse 20-stage groups:'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleNav(() => onOpenModeHelp(selectedMode))}
                aria-label={copy.modeHelp}
                className="min-h-[42px] px-3 py-2 rounded-xl border border-cyan-500/45 bg-cyan-500/10 text-cyan-800 dark:text-[#00FFD1] text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                <HelpCircle className="w-4 h-4" />
                <span className="hidden sm:inline">{copy.modeHelp}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {(
                [
                  {
                    tier: 'easy' as DifficultyTier,
                    cardClass:
                      'border-emerald-500/60 hover:border-emerald-600 dark:border-[#2EF8A0]/55 hover:bg-emerald-500/10',
                    stripeColor: 'bg-emerald-600 dark:bg-[#2EF8A0]',
                    textColor: 'text-emerald-900 dark:text-[#2EF8A0]',
                  },
                  {
                    tier: 'medium' as DifficultyTier,
                    cardClass:
                      'border-amber-500/60 hover:border-amber-600 dark:border-[#FF6A00]/55 hover:bg-amber-500/10',
                    stripeColor: 'bg-amber-600 dark:bg-[#FF6A00]',
                    textColor: 'text-amber-900 dark:text-[#FF6A00]',
                  },
                  {
                    tier: 'hard' as DifficultyTier,
                    cardClass:
                      'border-rose-500/60 hover:border-rose-600 dark:border-[#FF0534]/55 hover:bg-rose-500/10',
                    stripeColor: 'bg-rose-600 dark:bg-[#FF0534]',
                    textColor: 'text-rose-900 dark:text-[#ff6b85]',
                  },
                ]
              ).map((item) => {
                const maxUnlocked = save.unlockedLevels[selectedMode][item.tier];
                return (
                  <button
                    key={item.tier}
                    type="button"
                    onClick={() => handleChooseTier(selectedMode, item.tier)}
                    className={`relative overflow-hidden rounded-2xl border-2 bg-slate-50 dark:bg-[#0b1124] p-5 flex flex-col items-start justify-center gap-2 text-left rtl:text-right min-h-[136px] transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] ${item.cardClass}`}
                  >
                    <div
                      aria-hidden="true"
                      className={`absolute top-0 bottom-0 left-0 rtl:left-auto rtl:right-0 w-1.5 ${item.stripeColor}`}
                    />
                    <div className={`font-display text-lg font-black uppercase tracking-wider ${item.textColor}`}>
                      {copy.tiers[item.tier]}
                    </div>
                    <div className="font-mono-num text-sm font-extrabold text-slate-800 dark:text-slate-100">
                      {getTierSpecLabel(selectedMode, item.tier)}
                    </div>
                    <div className="text-xs font-mono-num font-semibold text-slate-600 dark:text-slate-400">
                      {isFa
                        ? `باز شده: ${formatDigits(maxUnlocked, save.language)} / ${formatDigits(360, save.language)}`
                        : `Unlocked ${maxUnlocked} / 360`}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* View 3: Full 360-Stage Selector (18 Groups of 20 with Dual Star+XP Unlock Gates) */}
        {selectedMode !== null && selectedTier !== null && (() => {
          const activeGroupStatus = evaluateGroupUnlock(
            rangeIndex,
            save.totalStars,
            save.profile.xp,
            progressionConfig
          );

          return (
            <section className="game-panel p-4 sm:p-6 space-y-4 animate-stage-enter border-cyan-500/45 dark:border-[#01C4E7]/45">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playNav();
                      setSelectedTier(null);
                    }}
                    aria-label={copy.back}
                    className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-800 dark:text-[#F82D97] hover:border-pink-500 shrink-0"
                  >
                    <ArrowLeft className={`w-5 h-5 ${isFa ? 'rotate-180' : ''}`} />
                  </button>
                  <div className="min-w-0">
                    <h2 className="font-display text-base sm:text-xl font-black text-slate-900 dark:text-white truncate">
                      {copy.modes[selectedMode].title} · {copy.tiers[selectedTier]}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {isFa
                        ? 'بسته‌های ۲۰مرحله‌ای: بازگشایی بر اساس مجموع ستاره و امتیاز تجربه (XP)'
                        : '18 groups of 20 stages unlocked via total Stars & XP:'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleNav(() => onOpenModeHelp(selectedMode))}
                    aria-label={copy.modeHelp}
                    className="w-11 h-11 rounded-xl border border-cyan-500/45 bg-cyan-500/10 flex items-center justify-center text-cyan-800 dark:text-[#00FFD1]"
                  >
                    <HelpCircle className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      launchExactLevel(
                        selectedMode,
                        selectedTier,
                        save.unlockedLevels[selectedMode][selectedTier]
                      )
                    }
                    className="relative overflow-hidden arcade-cta-sheen min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#7c3aed] dark:from-[#00FFD1] dark:to-[#01C4E7] text-white dark:text-slate-950 font-display text-xs font-black flex items-center gap-1.5 shadow-md hover:brightness-110 active:scale-95 shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>
                      {isFa
                        ? `مرحله #${formatDigits(save.unlockedLevels[selectedMode][selectedTier], save.language)}`
                        : `Play #${save.unlockedLevels[selectedMode][selectedTier]}`}
                    </span>
                  </button>
                </div>
              </div>

              {/* 18 Groups of 20 Chapter Range Tabs */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 max-h-36 overflow-y-auto pr-1">
                {STAGE_BRACKETS.map((r, idx) => {
                  const gStatus = evaluateGroupUnlock(
                    idx,
                    save.totalStars,
                    save.profile.xp,
                    progressionConfig
                  );
                  return (
                    <button
                      key={r.label}
                      type="button"
                      onClick={() => {
                        soundEngine.playNav();
                        setRangeIndex(idx);
                      }}
                      className={`min-h-[38px] py-1.5 px-2 rounded-xl border text-xs font-mono-num font-bold transition-colors inline-flex items-center justify-center gap-1 ${
                        rangeIndex === idx
                          ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                          : gStatus.unlocked
                            ? 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-cyan-500'
                            : 'border-slate-300/70 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 text-slate-500'
                      }`}
                    >
                      {!gStatus.unlocked && <Lock className="w-3 h-3 shrink-0 opacity-75" />}
                      <span>{formatDigits(r.label, save.language)}</span>
                    </button>
                  );
                })}
              </div>

              {/* Dual Unlock Gate Notice (Stars + XP) */}
              {!activeGroupStatus.unlocked && (
                <div className="game-subcard p-3.5 border-amber-500/45 bg-amber-500/8 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-black text-amber-800 dark:text-amber-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>
                        {isFa
                          ? `برای باز شدن مراحل ${formatDigits(activeGroupStatus.startStage, 'fa')}–${formatDigits(activeGroupStatus.endStage, 'fa')} نیاز به ${formatDigits(activeGroupStatus.requiredStars, 'fa')} ستاره و ${formatNumber(activeGroupStatus.requiredXp, 'fa')} XP دارید`
                          : `Unlock Stages ${activeGroupStatus.startStage}–${activeGroupStatus.endStage}: Requires ${activeGroupStatus.requiredStars}★ & ${activeGroupStatus.requiredXp} XP`}
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono-num text-[11px] font-bold">
                        <span className="text-amber-700 dark:text-amber-300">
                          ★ {formatDigits(save.totalStars, save.language)} /{' '}
                          {formatDigits(activeGroupStatus.requiredStars, save.language)}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">
                          {activeGroupStatus.missingStars > 0
                            ? isFa
                              ? `باقی‌مانده: ${formatDigits(activeGroupStatus.missingStars, 'fa')} ستاره`
                              : `${activeGroupStatus.missingStars} stars needed`
                            : isFa
                              ? 'ستاره تکمیل ✓'
                              : 'Stars Met ✓'}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-amber-500 transition-all"
                          style={{ width: `${activeGroupStatus.starProgressPct}%` }}
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono-num text-[11px] font-bold">
                        <span className="text-cyan-700 dark:text-[#00FFD1]">
                          XP {formatNumber(save.profile.xp, save.language)} /{' '}
                          {formatNumber(activeGroupStatus.requiredXp, save.language)}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">
                          {activeGroupStatus.missingXp > 0
                            ? isFa
                              ? `باقی‌مانده: ${formatNumber(activeGroupStatus.missingXp, 'fa')} XP`
                              : `${activeGroupStatus.missingXp} XP needed`
                            : isFa
                              ? 'تجربه تکمیل ✓'
                              : 'XP Met ✓'}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-cyan-500 dark:bg-[#00FFD1] transition-all"
                          style={{ width: `${activeGroupStatus.xpProgressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Scrollable 20-Stage Matrix */}
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 max-h-[44vh] overflow-y-auto pr-1 py-1">
                {levelNumbers.map((lvl) => {
                  const maxUnlocked = save.unlockedLevels[selectedMode][selectedTier];
                  const lp = save.levelProgress[getLevelKey(selectedMode, selectedTier, lvl)];
                  const access = isStageAccessible({
                    stageNumber: lvl,
                    maxSequentialUnlocked: maxUnlocked,
                    totalStars: save.totalStars,
                    totalXp: save.profile.xp,
                    alreadyCompleted: Boolean(lp?.completed),
                    config: progressionConfig,
                  });
                  const isUnlocked = access.accessible;
                  const isFrontier = lvl === maxUnlocked;

                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={!isUnlocked}
                      onClick={() => launchExactLevel(selectedMode, selectedTier, lvl)}
                      className={`min-h-[52px] rounded-xl border font-mono-num text-xs font-extrabold flex flex-col items-center justify-center gap-0.5 transition-all ${
                        !isUnlocked
                          ? 'opacity-40 cursor-not-allowed border-slate-300 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 text-slate-500'
                          : isFrontier
                            ? 'border-cyan-600 dark:border-[#00FFD1] bg-cyan-500/15 text-cyan-800 dark:text-[#00FFD1] hover:scale-105'
                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:border-cyan-500 hover:scale-105'
                      }`}
                    >
                      <span>{formatDigits(lvl, save.language)}</span>
                      {!isUnlocked ? (
                        <Lock className="w-3 h-3 opacity-70" />
                      ) : lp && lp.stars > 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-600 dark:text-amber-300">
                          <Star className="w-2.5 h-2.5 fill-current" />
                          {formatDigits(lp.stars, save.language)}
                        </span>
                      ) : isFrontier ? (
                        <span className="text-[9px] font-display text-cyan-700 dark:text-[#00FFD1] uppercase">
                          {isFa ? 'جدید' : 'PLAY'}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })()}
      </main>

      {/* Mobile-First Thumb-Zone Bottom Navigation Bar */}
      <nav
        aria-label={isFa ? 'نوار ناوبری اصلی' : 'Primary navigation'}
        className="sticky bottom-0 z-30 w-full max-w-5xl px-3 sm:px-6 pb-nav-safe pt-2"
      >
        <div className="game-panel px-2 py-1.5 grid grid-cols-5 gap-1.5 border-cyan-500/35 dark:border-[#00FFD1]/30 backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlockFromGesture();
              soundEngine.playNav();
              if (selectedMode !== null) {
                setSelectedMode(null);
                setSelectedTier(null);
              } else if (onOpenStartScreen) {
                onOpenStartScreen();
              }
            }}
            className="min-h-[48px] px-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-cyan-700 dark:text-[#00FFD1] hover:bg-cyan-500/10 transition-colors"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-full">
              {selectedMode !== null
                ? isFa
                  ? 'حالت‌ها'
                  : 'Modes'
                : isFa
                  ? 'شروع'
                  : 'Home'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNav(onOpenMissions)}
            className="min-h-[48px] px-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-orange-700 dark:text-[#FF6A00] hover:bg-orange-500/10 transition-colors"
          >
            <Flame className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-full">{copy.missions}</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav(onOpenLeaderboard)}
            className="min-h-[48px] px-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 transition-colors"
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-full">{copy.ranks}</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav(onOpenAchievements)}
            className="min-h-[48px] px-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-pink-700 dark:text-[#ff8cc8] hover:bg-pink-500/10 transition-colors"
          >
            <Award className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-full">
              {isFa
                ? `${copy.achievements} (${formatDigits(unlockedAchievementCount, save.language)})`
                : `Awards (${unlockedAchievementCount})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNav(onOpenSettings)}
            className="min-h-[48px] px-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-500/10 transition-colors"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-full">{copy.settings}</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
