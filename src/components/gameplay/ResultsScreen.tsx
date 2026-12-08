import React, { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Grid3X3,
  HelpCircle,
  Home,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  TrendingUp,
  Tv,
  Zap,
} from 'lucide-react';
import { GamePlayState, Language, UserGameSave } from '../../types/game';
import { getCopy } from '../../utils/i18n';
import { formatDigits, formatNumber, formatSeconds } from '../../utils/persian';
import { getLevelFromXp } from '../../engines/progression/progressionEngine';
import { getLevelKey } from '../../services/storage/storageService';
import { soundEngine } from '../../engines/audio/soundEngine';

interface ResultsScreenProps {
  result: GamePlayState;
  save: UserGameSave;
  language: Language;
  freeRetryAvailable: boolean;
  onRetry: () => void;
  onContinueWithAd?: () => void;
  onNextStage?: () => void;
  onOpenStageMap?: () => void;
  onWatchRewardedAd?: () => void;
  onOpenHelp?: () => void;
  onExit: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  result,
  save,
  language,
  freeRetryAvailable,
  onRetry,
  onContinueWithAd,
  onNextStage,
  onOpenStageMap,
  onWatchRewardedAd,
  onOpenHelp,
  onExit,
}) => {
  const copy = getCopy(language);
  const isFa = language === 'fa';
  const isFailure = Boolean(result.isTimeExpired || result.isBombExploded);
  const xpInfo = getLevelFromXp(save.profile.xp);
  const xpPct = Math.min(
    100,
    Math.round((xpInfo.currentLevelXp / Math.max(1, xpInfo.nextLevelXp)) * 100)
  );

  const didLevelUp =
    typeof result.newPlayerLevel === 'number' &&
    typeof result.previousPlayerLevel === 'number' &&
    result.newPlayerLevel > result.previousPlayerLevel;

  const prevRecord =
    save.levelProgress[
      getLevelKey(result.level.mode, result.level.tier, result.level.id)
    ];

  const canRetryViaTicket = freeRetryAvailable || save.retryTickets > 0;
  const canContinueAd = Boolean(
    isFailure && onContinueWithAd && !result.usedContinueAd && result.failureSnapshot
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    if (
      !isFailure &&
      ((result.unlockedAchievementIds && result.unlockedAchievementIds.length > 0) ||
        didLevelUp)
    ) {
      const t = setTimeout(() => soundEngine.playAchievementUnlock(), 420);
      return () => clearTimeout(t);
    }
  }, [didLevelUp, isFailure, result.unlockedAchievementIds]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'r' || e.key === 'R') && canRetryViaTicket) {
        soundEngine.playButtonClick();
        onRetry();
      } else if (e.key === 'Escape') {
        soundEngine.playNav();
        onExit();
      } else if (
        (e.key === 'Enter' || e.key === ' ') &&
        onNextStage &&
        !isFailure
      ) {
        e.preventDefault();
        soundEngine.playButtonClick();
        onNextStage();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canRetryViaTicket, isFailure, onExit, onNextStage, onRetry]);

  return (
    <div className="min-h-[100dvh] w-full overflow-y-auto flex items-center justify-center p-3 sm:p-5 pt-safe pb-safe animate-stage-enter">
      <div
        className={`game-panel w-full max-w-xl flex flex-col justify-between p-4 sm:p-6 gap-3.5 sm:gap-4 ${
          isFailure
            ? 'border-rose-500/55 dark:border-[#FF0534]/55'
            : 'border-cyan-500/45 dark:border-[#00FFD1]/45'
        }`}
      >
        {/* Header Summary */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-800 dark:text-[#00FFD1] truncate">
              {copy.modes[result.level.mode].title} · {copy.tiers[result.level.tier]} ·{' '}
              {formatDigits(result.level.id, language)}
            </div>
            <h2
              className={`font-display text-lg sm:text-2xl font-black leading-tight mt-0.5 truncate ${
                isFailure
                  ? 'text-rose-700 dark:text-[#ff6b85]'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {result.isBombExploded
                ? copy.detonatedTitle
                : result.isTimeExpired
                  ? copy.timeExpiredTitle
                  : copy.stageCompleteTitle}
            </h2>
            {result.isNewBest && !isFailure && (
              <div className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                <Award className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.newPersonalBest}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenHelp && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playNav();
                  onOpenHelp();
                }}
                aria-label={copy.modeHelp}
                className="w-9 h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-cyan-700 dark:text-[#00FFD1]"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}

            <div className="flex items-center gap-1">
              {[1, 2, 3].map((s, idx) => (
                <Star
                  key={s}
                  style={{ animationDelay: `${idx * 100}ms` }}
                  className={`w-7 h-7 sm:w-8 sm:h-8 ${
                    !isFailure && s <= result.earnedStars
                      ? 'text-amber-400 fill-amber-400 animate-star-pop'
                      : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Dedicated Failure Economy Banner */}
        {isFailure && (
          <div className="game-subcard p-3.5 border-rose-500/45 bg-rose-500/8 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-[#ff7890]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {isFa
                    ? 'هیچ ستاره، سطح یا امتیاز تجربه‌ای کسر نمی‌شود.'
                    : 'Zero XP, stars, or player level deducted.'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 font-mono-num text-amber-700 dark:text-amber-300">
                <Ticket className="w-4 h-4 shrink-0" />
                <span>
                  {copy.retryTickets}: {formatDigits(save.retryTickets, language)}
                </span>
              </span>
            </div>
          </div>
        )}

        {/* Duplicate Replay Info Notice */}
        {!isFailure && result.isDuplicateReplay && (
          <div className="rounded-xl border border-cyan-500/45 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-800 dark:text-[#00FFD1] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{copy.alreadyCompletedReplayNotice}</span>
          </div>
        )}

        {/* Celebratory Level-Up Banner */}
        {didLevelUp && result.newPlayerLevel && (
          <div className="rounded-xl border border-amber-500/60 bg-amber-500/12 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-amber-800 dark:text-amber-200">
            <span className="inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />
              <span>
                {isFa
                  ? `ارتقا به سطح ${formatDigits(result.newPlayerLevel, language)}! رتبه: ${xpInfo.rankFa}`
                  : `Level Up! Reached Level ${result.newPlayerLevel} · ${xpInfo.rankEn}`}
              </span>
            </span>
          </div>
        )}

        {/* Core 4-KPI Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-2 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
          <div className="px-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {copy.score}
            </div>
            <div className="font-mono-num text-xl sm:text-2xl font-black text-cyan-800 dark:text-[#00FFD1]">
              {formatNumber(result.score, language)}
            </div>
          </div>
          <div className="px-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {copy.accuracy}
            </div>
            <div className="font-mono-num text-xl sm:text-2xl font-black text-emerald-700 dark:text-[#2EF8A0]">
              {formatDigits(result.accuracy, language)}
              {isFa ? '٪' : '%'}
            </div>
          </div>
          <div className="px-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {copy.time}
            </div>
            <div className="font-mono-num text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {formatSeconds(result.timeMs, language)}
            </div>
          </div>
          <div className="px-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {copy.xpEarned}
            </div>
            <div className="font-mono-num text-xl sm:text-2xl font-black text-violet-700 dark:text-[#e68aff]">
              +{formatDigits(result.xpEarned, language)}
            </div>
          </div>
        </div>

        {/* Compact Breakdown + Best Time */}
        <div className="px-2 py-1 space-y-2 shrink-0">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            <span>{copy.errorsBreakdown}</span>
            {prevRecord && prevRecord.bestTime > 0 && (
              <span className="font-mono-num text-cyan-700 dark:text-[#00FFD1]">
                {isFa ? 'بهترین زمان:' : 'Best:'} {formatSeconds(prevRecord.bestTime, language)}
              </span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2 text-xs">
            <div>
              <span className="text-slate-600 dark:text-slate-400 block text-[10px] truncate">
                {copy.correct}
              </span>
              <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                {formatDigits(result.correctSelections, language)}/
                {formatDigits(result.totalObjectives, language)}
              </span>
            </div>
            <div>
              <span className="text-slate-600 dark:text-slate-400 block text-[10px] truncate">
                {copy.wrong}
              </span>
              <span className="font-mono-num font-bold text-rose-700 dark:text-[#ff6b85]">
                {formatDigits(result.wrongTaps, language)}
              </span>
            </div>
            <div>
              <span className="text-slate-600 dark:text-slate-400 block text-[10px] truncate">
                {copy.switchErrors}
              </span>
              <span className="font-mono-num font-bold text-amber-700 dark:text-[#FF6A00]">
                {formatDigits(result.ruleSwitchErrors, language)}
              </span>
            </div>
            <div>
              <span className="text-slate-600 dark:text-slate-400 block text-[10px] truncate">
                {copy.avgResponse}
              </span>
              <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                {formatNumber(result.avgResponseMs, language)}{isFa ? ' م.ث' : 'ms'}
              </span>
            </div>
          </div>
        </div>

        {/* XP Progress & Optional Rewarded Ad CTAs */}
        <div className="space-y-2.5 shrink-0 px-2">
          {(result.adaptiveNoticeEn || result.adaptiveNoticeFa) && (
            <div className="flex items-center gap-2 text-[11px] sm:text-xs text-cyan-800 dark:text-[#00FFD1] font-semibold">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {isFa ? result.adaptiveNoticeFa : result.adaptiveNoticeEn}
              </span>
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              <span>
                {isFa
                  ? `سطح ${formatDigits(xpInfo.level, language)} · ${xpInfo.rankFa}`
                  : `Level ${xpInfo.level} · ${xpInfo.rankEn}`}
              </span>
              <span className="font-mono-num">
                {formatDigits(xpInfo.currentLevelXp, language)}/
                {formatDigits(xpInfo.nextLevelXp, language)} XP
              </span>
            </div>
            <div className="w-full h-2 rounded-sm bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#0284c7] via-[#00FFD1] to-[#F82D97] transition-all duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>

          {result.unlockedAchievementIds && result.unlockedAchievementIds.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-[#2EF8A0]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isFa
                  ? `${formatDigits(result.unlockedAchievementIds.length, language)} دستاورد جدید باز شد!`
                  : `${result.unlockedAchievementIds.length} new achievement unlocked!`}
              </span>
            </div>
          )}

          {result.completedMissionTitles && result.completedMissionTitles.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-orange-700 dark:text-[#FF6A00]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {isFa ? 'مأموریت تکمیل‌شده: ' : 'Mission Complete: '}
                {result.completedMissionTitles.join(' · ')}
              </span>
            </div>
          )}

          {/* Scenario 1: Victory -> Optional Watch Ad & Earn 50 Pulse Points */}
          {!isFailure && onWatchRewardedAd && (
            <div className="pt-1">
              {result.pulsePointsRewardClaimed ? (
                <div className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-emerald-500/45 bg-emerald-500/10 text-emerald-700 dark:text-[#2EF8A0] text-xs font-bold flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{copy.pulsePointsClaimed}</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playNav();
                    onWatchRewardedAd();
                  }}
                  className="w-full min-h-[46px] px-4 py-2 rounded-xl border border-pink-500/60 dark:border-[#F82D97]/65 bg-pink-500/12 text-pink-800 dark:text-[#ff8cc8] text-xs font-black flex items-center justify-center gap-2 hover:bg-pink-500/20 transition-colors"
                >
                  <Zap className="w-4 h-4 shrink-0" />
                  <span>{copy.watchAdPulse50}</span>
                </button>
              )}
            </div>
          )}

          {/* Scenario 2: Failure -> Continue exact stage via Rewarded Ad */}
          {canContinueAd && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playButtonClick();
                onContinueWithAd?.();
              }}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#7c3aed] dark:from-[#00FFD1] dark:to-[#01C4E7] text-white dark:text-slate-950 font-display text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md"
            >
              <Tv className="w-4 h-4 shrink-0" />
              <span>{copy.continueStageAd}</span>
            </button>
          )}
        </div>

        {/* Bottom Navigation & Stage Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playNav();
                onExit();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px] whitespace-nowrap"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>{copy.homeLabel}</span>
            </button>

            {onOpenStageMap && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playNav();
                  onOpenStageMap();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-cyan-500/45 bg-cyan-500/10 text-xs sm:text-sm font-bold text-cyan-800 dark:text-[#00FFD1] hover:bg-cyan-500/20 min-h-[44px] whitespace-nowrap"
              >
                <Grid3X3 className="w-4 h-4 shrink-0" />
                <span>{copy.stagesLabel}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isFailure ? (
              <button
                type="button"
                disabled={!canRetryViaTicket}
                onClick={() => {
                  soundEngine.playButtonClick();
                  onRetry();
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-black min-h-[44px] whitespace-nowrap ${
                  canRetryViaTicket
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25'
                    : 'border-slate-300 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Play className="w-4 h-4 shrink-0" />
                <span>
                  {freeRetryAvailable
                    ? `${copy.freeRetry} · ${copy.restartStage}`
                    : save.retryTickets > 0
                      ? copy.ticketRetry
                      : copy.noTicketsRemaining}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonClick();
                    onRetry();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-xs sm:text-sm font-bold text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700 min-h-[44px] whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>{copy.restartStage}</span>
                </button>

                {onNextStage && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      onNextStage();
                    }}
                    className="relative overflow-hidden arcade-cta-sheen inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#7c3aed] dark:from-[#00FFD1] dark:to-[#01C4E7] text-white dark:text-slate-950 font-display text-xs sm:text-sm font-black min-h-[44px] whitespace-nowrap shadow-md"
                  >
                    <span>{copy.nextLevel}</span>
                    <ArrowRight className={`w-4 h-4 shrink-0 ${isFa ? 'rotate-180' : ''}`} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
