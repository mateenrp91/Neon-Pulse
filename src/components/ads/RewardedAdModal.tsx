import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Play,
  ShieldCheck,
  Sparkles,
  Tv,
  WifiOff,
  X,
} from 'lucide-react';
import { GameMode, Language, RewardedAdPlacement, UserGameSave } from '../../types/game';
import {
  getPlacementRewardMeta,
  RewardValidationOutcome,
} from '../../engines/ads/rewardedAdEngine';
import { adService } from '../../services/ads/adService';
import { claimRewardRemote } from '../../services/api/apiClient';
import { analyticsClient } from '../../services/analytics/analyticsClient';
import { formatDigits } from '../../utils/persian';
import { soundEngine } from '../../engines/audio/soundEngine';

interface RewardedAdModalProps {
  placement: RewardedAdPlacement;
  save: UserGameSave;
  language: Language;
  mode?: GameMode;
  stageNumber?: number;
  onRewardApplied: (outcome: RewardValidationOutcome) => void;
  onClose: () => void;
}

type ModalPhase = 'confirm' | 'playing' | 'result';

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  placement,
  save,
  language,
  mode,
  stageNumber,
  onRewardApplied,
  onClose,
}) => {
  const isFa = language === 'fa';
  const meta = getPlacementRewardMeta(placement);
  const cfg = adService.getConfig();

  const [phase, setPhase] = useState<ModalPhase>('confirm');
  const [countdown, setCountdown] = useState(5);
  const [outcomeMsg, setOutcomeMsg] = useState<string>('');
  const [accepted, setAccepted] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' && navigator.onLine === false
  );

  useEffect(() => {
    analyticsClient.track('ad_prompt_shown', {
      mode,
      stageNumber,
      properties: { placement },
    });
  }, [mode, placement, stageNumber]);

  useEffect(() => {
    const syncNet = () =>
      setIsOffline(typeof navigator !== 'undefined' && navigator.onLine === false);
    window.addEventListener('online', syncNet);
    window.addEventListener('offline', syncNet);
    return () => {
      window.removeEventListener('online', syncNet);
      window.removeEventListener('offline', syncNet);
    };
  }, []);

  const syncServerRewardClaim = (res: RewardValidationOutcome) => {
    if (!res.accepted || !res.transactionId) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    void claimRewardRemote({
      anonPlayerId: save.profile.anonPlayerId,
      transactionId: res.transactionId,
      placement,
      stageNumber,
      mode,
    }).catch(() => {
      // Offline / transient network errors are tolerated gracefully; local reward already applied
    });
  };

  const isTestMode = adService.isTestMode();
  const isAdReady = adService.isAdReady();

  const applyAdOutcome = (res: RewardValidationOutcome) => {
    setAccepted(res.accepted);
    setOutcomeMsg(isFa ? res.rewardSummaryFa : res.rewardSummaryEn);
    setPhase('result');
    if (res.accepted) {
      analyticsClient.track('ad_completed', {
        mode,
        stageNumber,
        properties: { placement },
      });
      analyticsClient.track('ad_reward_granted', {
        mode,
        stageNumber,
        properties: { placement, reasonCode: res.reasonCode },
      });
      if (placement === 'success_pulse_points') {
        analyticsClient.track('pulse_points_earned_via_ad', {
          mode,
          stageNumber,
          properties: { delta: 50 },
        });
      } else if (placement === 'failure_continue') {
        analyticsClient.track('stage_continued_via_ad', {
          mode,
          stageNumber,
        });
      }
      soundEngine.playAchievementUnlock();
      syncServerRewardClaim(res);
      onRewardApplied(res);
    } else {
      analyticsClient.track('ad_reward_failed', {
        mode,
        stageNumber,
        properties: { placement, reasonCode: res.reasonCode },
      });
      soundEngine.playError();
    }
  };

  useEffect(() => {
    if (phase !== 'playing' || !isTestMode) return;
    if (countdown <= 0) {
      let cancelled = false;
      void adService
        .requestRewardedAd(save, placement, { simulateOutcome: 'completed' })
        .then((res) => {
          if (cancelled) return;
          applyAdOutcome(res);
        });
      return () => {
        cancelled = true;
      };
    }

    const t = setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown, isFa, isTestMode, onRewardApplied, phase, placement, save]);

  const handleStartWatch = () => {
    soundEngine.playButtonClick();
    if (isOffline) {
      analyticsClient.track('ad_reward_failed', {
        mode,
        stageNumber,
        properties: { placement, reasonCode: 'OFFLINE' },
      });
      void adService
        .requestRewardedAd(save, placement)
        .then((res) => {
          setAccepted(false);
          setOutcomeMsg(isFa ? res.rewardSummaryFa : res.rewardSummaryEn);
          setPhase('result');
        });
      return;
    }

    if (!isTestMode) {
      analyticsClient.track('ad_started', {
        mode,
        stageNumber,
        properties: { placement },
      });
      void adService.requestRewardedAd(save, placement).then((res) => {
        applyAdOutcome(res);
      });
      return;
    }

    analyticsClient.track('ad_started', {
      mode,
      stageNumber,
      properties: { placement },
    });
    soundEngine.pausePlayback();
    setCountdown(5);
    setPhase('playing');
  };

  const handleSkipEarly = () => {
    soundEngine.playError();
    soundEngine.resumePlayback();
    analyticsClient.track('ad_skipped', {
      mode,
      stageNumber,
      properties: { placement },
    });
    void adService
      .requestRewardedAd(save, placement, isTestMode ? { simulateOutcome: 'skipped' } : undefined)
      .then((res) => {
        setAccepted(false);
        setOutcomeMsg(isFa ? res.rewardSummaryFa : res.rewardSummaryEn);
        setPhase('result');
      });
  };

  const handleClose = () => {
    if (phase === 'confirm') {
      analyticsClient.track('ad_dismissed', {
        mode,
        stageNumber,
        properties: { placement },
      });
    }
    soundEngine.resumePlayback();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/82 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="game-panel w-full max-w-md p-5 sm:p-6 space-y-5 animate-stage-enter border-cyan-500/50 dark:border-[#00FFD1]/50">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl border border-cyan-500/50 bg-cyan-500/15 flex items-center justify-center text-cyan-700 dark:text-[#00FFD1] shrink-0">
              <Tv className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                {isFa ? meta.titleFa : meta.titleEn}
              </h2>
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-[#2EF8A0]">
                {isFa ? meta.rewardLabelFa : meta.rewardLabelEn}
              </div>
            </div>
          </div>
          {phase !== 'playing' && (
            <button
              type="button"
              onClick={handleClose}
              aria-label={isFa ? 'بستن' : 'Close'}
              className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {phase === 'confirm' && (
          <div className="space-y-4">
            <div className="game-subcard p-4 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              <div className="flex items-center gap-2 font-bold text-cyan-800 dark:text-[#00FFD1]">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {isFa
                    ? 'تبلیغ اختیاری جایزه‌دار (بدون تبلیغ اجباری)'
                    : 'Optional Rewarded Ad (Never Forced)'}
                </span>
              </div>
              <p>
                {isFa
                  ? `با مشاهده کامل این تبلیغ ویدیویی، پاداش «${meta.rewardLabelFa}» فوراً اعمال می‌شود.`
                  : `Watch the full rewarded video to receive: ${meta.rewardLabelEn}.`}
              </p>
              <div className="flex items-start gap-1.5 pt-1 text-[11px] text-slate-600 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#2EF8A0] shrink-0 mt-0.5" />
                <span>
                  {isFa
                    ? 'تبلیغات غیرشخصی‌سازی‌شده با رعایت کامل حریم خصوصی نمایش داده می‌شوند.'
                    : 'Non-personalized privacy-safe ads only.'}
                </span>
              </div>
            </div>

            {isOffline && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-500/60 bg-amber-500/12 px-3 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>
                  {isFa
                    ? 'اینترنت قطع است. برای دریافت پاداش تبلیغ باید به اینترنت متصل باشید.'
                    : 'Offline detected. Internet is required for rewarded ads.'}
                </span>
              </div>
            )}

            {!isOffline && !isTestMode && !isAdReady && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-500/60 bg-amber-500/12 px-3 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {isFa
                    ? 'سرویس تبلیغات ویدیویی در این نسخه هنوز به شبکه تبلیغاتی متصل نشده است؛ پاداش رایگان بدون تایید تبلیغ اعمال نمی‌شود.'
                    : 'No native rewarded ad SDK is active in this build; rewards require verified ad completion.'}
                </span>
              </div>
            )}

            {cfg.testMode && (
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 text-center">
                {isFa
                  ? 'حالت تست QA تبلیغ جایزه‌دار فعال است (غیرفعال در بیلد انتشار).'
                  : 'QA Test Ad Mode active (disabled in production release builds).'}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200"
              >
                {isFa ? 'انصراف' : 'Not Now'}
              </button>
              <button
                type="button"
                onClick={handleStartWatch}
                disabled={isOffline || (!isTestMode && !isAdReady)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#7c3aed] dark:from-[#00FFD1] dark:to-[#01C4E7] text-white dark:text-slate-950 font-display text-xs sm:text-sm font-black inline-flex items-center gap-2 shadow-md disabled:opacity-50"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isFa ? 'مشاهده تبلیغ و دریافت پاداش' : 'Watch Ad & Claim'}</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'playing' && (
          <div className="space-y-4 text-center py-3">
            <div className="mx-auto w-20 h-20 rounded-2xl border-2 border-cyan-500 bg-cyan-500/12 flex flex-col items-center justify-center">
              <span className="font-mono-num text-3xl font-black text-cyan-700 dark:text-[#00FFD1]">
                {formatDigits(countdown, language)}
              </span>
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                {isFa ? 'ثانیه' : 'sec'}
              </span>
            </div>
            <div className="space-y-1">
              <div className="text-sm font-black text-slate-900 dark:text-white">
                {isFa ? 'در حال پخش تبلیغ جایزه‌دار...' : 'Rewarded Ad in Progress...'}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {isFa
                  ? 'لطفاً تا پایان شمارشگر صبر کنید تا پاداش ثبت شود.'
                  : 'Wait until completion to receive your reward.'}
              </p>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#00FFD1] to-[#F82D97] transition-all duration-1000"
                style={{ width: `${Math.round(((5 - countdown) / 5) * 100)}%` }}
              />
            </div>
            <button
              type="button"
              onClick={handleSkipEarly}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-rose-500/45 text-xs font-bold text-rose-700 dark:text-rose-400"
            >
              {isFa ? 'بستن زودهنگام (بدون پاداش)' : 'Skip Early (No Reward)'}
            </button>
          </div>
        )}

        {phase === 'result' && (
          <div className="space-y-4 text-center py-2">
            <div className="flex justify-center">
              {accepted ? (
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/60 flex items-center justify-center text-emerald-600 dark:text-[#2EF8A0]">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/60 flex items-center justify-center text-amber-600 dark:text-amber-300">
                  <AlertTriangle className="w-8 h-8" />
                </div>
              )}
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-white leading-relaxed">
              {outcomeMsg}
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-cyan-600 dark:bg-[#00FFD1] text-white dark:text-slate-950 font-display text-sm font-black"
            >
              {isFa ? 'تأیید و ادامه' : 'Confirm & Continue'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
