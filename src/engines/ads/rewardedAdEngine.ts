import { RewardedAdPlacement, UserGameSave } from '../../types/game';
import { getLevelFromXp } from '../progression/progressionEngine';
import { getTodayDateString } from '../../services/storage/migration';

export type RewardedAdShowStatus = 'completed' | 'skipped' | 'failed' | 'offline';

export interface RewardedAdShowResult {
  status: RewardedAdShowStatus;
  placement: RewardedAdPlacement;
  transactionId?: string;
  providerName: string;
  errorCode?: string;
}

export interface RewardedAdConfig {
  testMode: boolean;
  providerEnabled: boolean;
  tagForChildDirectedTreatment: boolean;
  nonPersonalizedAdsOnly: boolean;
  maxDailyRewards: number;
  cooldownMs: number;
}

export interface RewardedAdAdapter {
  readonly providerName: string;
  isAvailable(): boolean;
  loadRewardedAd(placement: RewardedAdPlacement): Promise<{ loaded: boolean; errorReason?: string }>;
  showRewardedAd(
    placement: RewardedAdPlacement,
    options?: { simulateOutcome?: RewardedAdShowStatus; transactionId?: string }
  ): Promise<RewardedAdShowResult>;
}

export const DEFAULT_AD_CONFIG: RewardedAdConfig = {
  testMode: false,
  providerEnabled: true,
  tagForChildDirectedTreatment: true,
  nonPersonalizedAdsOnly: true,
  maxDailyRewards: 8,
  cooldownMs: 10_000,
};

export interface RewardValidationOutcome {
  accepted: boolean;
  reasonCode:
    | 'REWARD_GRANTED'
    | 'AD_NOT_COMPLETED'
    | 'MISSING_TRANSACTION_ID'
    | 'DUPLICATE_TRANSACTION'
    | 'DAILY_CAP_REACHED'
    | 'COOLDOWN_ACTIVE'
    | 'OFFLINE';
  nextSave: UserGameSave;
  rewardSummaryFa: string;
  rewardSummaryEn: string;
  transactionId?: string;
  placement: RewardedAdPlacement;
}

export function getPlacementRewardMeta(placement: RewardedAdPlacement): {
  titleFa: string;
  titleEn: string;
  rewardLabelFa: string;
  rewardLabelEn: string;
} {
  switch (placement) {
    case 'success_pulse_points':
      return {
        titleFa: 'تماشای تبلیغ و دریافت ۵۰ امتیاز',
        titleEn: 'Watch Ad & Earn 50 Pulse Points',
        rewardLabelFa: '+۵۰ پالس پوینت (بدون تغییر ستاره)',
        rewardLabelEn: '+50 Pulse Points',
      };
    case 'failure_continue':
      return {
        titleFa: 'ادامه مرحله با مشاهده تبلیغ',
        titleEn: 'Continue Stage via Rewarded Ad',
        rewardLabelFa: 'ادامه همین مرحله با زمان اضافه',
        rewardLabelEn: 'Resume Stage With Bonus Time',
      };
    case 'extra_daily_attempt':
      return {
        titleFa: 'فرصت اضافه چالش روزانه',
        titleEn: 'Extra Daily Attempt',
        rewardLabelFa: '+۱ شانس چالش روزانه',
        rewardLabelEn: '+1 Daily Attempt',
      };
    case 'hint_tokens':
      return {
        titleFa: 'دریافت توکن راهنما',
        titleEn: 'Bonus Hint Tokens',
        rewardLabelFa: '+۲ توکن راهنما',
        rewardLabelEn: '+2 Hint Tokens',
      };
    case 'post_round_xp':
      return {
        titleFa: 'پاداش تجربه پایان مرحله',
        titleEn: 'Post-Round XP Bonus',
        rewardLabelFa: '+۵۰ امتیاز تجربه (XP)',
        rewardLabelEn: '+50 Bonus XP',
      };
    case 'neon_boost':
      return {
        titleFa: 'تقویت نئون (۱۵ دقیقه)',
        titleEn: '15m Neon XP Boost',
        rewardLabelFa: '+۲۵٪ امتیاز تجربه تا ۱۵ دقیقه',
        rewardLabelEn: '+25% XP for 15 Minutes',
      };
  }
}

export function validateAndApplyRewardTransaction(
  save: UserGameSave,
  result: RewardedAdShowResult,
  options?: {
    nowMs?: number;
    today?: string;
    config?: Partial<RewardedAdConfig>;
  }
): RewardValidationOutcome {
  const now = options?.nowMs ?? Date.now();
  const today = options?.today ?? getTodayDateString(new Date(now));
  const cfg = { ...DEFAULT_AD_CONFIG, ...(options?.config ?? {}) };

  if (result.status === 'offline') {
    return {
      accepted: false,
      reasonCode: 'OFFLINE',
      nextSave: save,
      rewardSummaryFa: 'اتصال اینترنت برقرار نیست. لطفاً آنلاین شوید و دوباره امتحان کنید.',
      rewardSummaryEn: 'You are offline. Connect to the internet to watch a rewarded ad.',
      placement: result.placement,
    };
  }

  if (result.status !== 'completed') {
    return {
      accepted: false,
      reasonCode: 'AD_NOT_COMPLETED',
      nextSave: save,
      rewardSummaryFa:
        result.status === 'skipped'
          ? 'تبلیغ پیش از پایان بسته شد و پاداشی ثبت نشد.'
          : 'نمایش تبلیغ با خطا مواجه شد. بعداً دوباره تلاش کنید.',
      rewardSummaryEn:
        result.status === 'skipped'
          ? 'Ad was closed early. No reward was granted.'
          : 'Ad failed to load or complete. Please try again later.',
      placement: result.placement,
    };
  }

  const txId = result.transactionId?.trim();
  if (!txId || txId.length < 6) {
    return {
      accepted: false,
      reasonCode: 'MISSING_TRANSACTION_ID',
      nextSave: save,
      rewardSummaryFa: 'تراکنش تبلیغ نامعتبر است.',
      rewardSummaryEn: 'Invalid reward transaction token.',
      placement: result.placement,
    };
  }

  const prevAdState = save.rewardedAdState ?? {
    claimedTransactionIds: [],
    dailyAdsWatched: 0,
    lastAdDate: today,
    lastAdAt: 0,
    consentAccepted: false,
    tempBoostUntil: 0,
  };

  if (prevAdState.claimedTransactionIds.includes(txId)) {
    return {
      accepted: false,
      reasonCode: 'DUPLICATE_TRANSACTION',
      nextSave: save,
      rewardSummaryFa: 'این پاداش قبلاً دریافت شده است.',
      rewardSummaryEn: 'Duplicate reward transaction blocked.',
      transactionId: txId,
      placement: result.placement,
    };
  }

  const dailyCount =
    prevAdState.lastAdDate === today ? prevAdState.dailyAdsWatched : 0;
  if (dailyCount >= cfg.maxDailyRewards) {
    return {
      accepted: false,
      reasonCode: 'DAILY_CAP_REACHED',
      nextSave: save,
      rewardSummaryFa: 'سقف روزانه دریافت پاداش تبلیغ پر شده است.',
      rewardSummaryEn: 'Daily rewarded ad limit reached.',
      transactionId: txId,
      placement: result.placement,
    };
  }

  if (prevAdState.lastAdAt > 0 && now - prevAdState.lastAdAt < cfg.cooldownMs) {
    return {
      accepted: false,
      reasonCode: 'COOLDOWN_ACTIVE',
      nextSave: save,
      rewardSummaryFa: 'لطفاً چند ثانیه صبر کنید و سپس دوباره تلاش کنید.',
      rewardSummaryEn: 'Please wait a few seconds before watching another ad.',
      transactionId: txId,
      placement: result.placement,
    };
  }

  let nextSave: UserGameSave = {
    ...save,
    rewardedAdState: {
      ...prevAdState,
      claimedTransactionIds: [...prevAdState.claimedTransactionIds, txId].slice(-100),
      dailyAdsWatched: dailyCount + 1,
      lastAdDate: today,
      lastAdAt: now,
      consentAccepted: true,
    },
    syncVersion: (save.syncVersion ?? 1) + 1,
  };

  let rewardSummaryFa = 'تبلیغ با موفقیت تکمیل شد. پاداش شما اضافه شد.';
  let rewardSummaryEn = 'Ad completed! Reward has been added.';

  switch (result.placement) {
    case 'success_pulse_points':
      nextSave = {
        ...nextSave,
        pulsePoints: (nextSave.pulsePoints ?? 0) + 50,
      };
      rewardSummaryFa = 'تبلیغ کامل شد! ۵۰ پالس پوینت به حساب شما اضافه شد.';
      rewardSummaryEn = 'Reward added: +50 Pulse Points.';
      break;

    case 'failure_continue':
      // Grants permission to resume stage in-place without granting free XP or stars
      rewardSummaryFa = 'تبلیغ کامل شد! اکنون می‌توانید مرحله را از ادامه قبلی دنبال کنید.';
      rewardSummaryEn = 'Reward ready: Resuming current stage from where you left off.';
      break;

    case 'extra_daily_attempt':
      nextSave = {
        ...nextSave,
        dailyChallenge: {
          ...nextSave.dailyChallenge,
          attemptsRemaining: Math.min(6, nextSave.dailyChallenge.attemptsRemaining + 1),
        },
      };
      rewardSummaryFa = 'تبلیغ با موفقیت تکمیل شد. ۱ شانس جدید چالش روزانه اضافه شد.';
      rewardSummaryEn = 'Reward added: +1 Daily Challenge attempt.';
      break;

    case 'hint_tokens':
      nextSave = {
        ...nextSave,
        hintTokens: Math.min(99, nextSave.hintTokens + 2),
      };
      rewardSummaryFa = 'تبلیغ با موفقیت تکمیل شد. ۲ توکن راهنما اضافه شد.';
      rewardSummaryEn = 'Reward added: +2 Hint Tokens.';
      break;

    case 'post_round_xp': {
      const nextXp = nextSave.profile.xp + 50;
      const lvl = getLevelFromXp(nextXp);
      nextSave = {
        ...nextSave,
        profile: {
          ...nextSave.profile,
          xp: nextXp,
          playerLevel: lvl.level,
          title: nextSave.language === 'fa' ? lvl.rankFa : lvl.rankEn,
        },
      };
      rewardSummaryFa = 'تبلیغ با موفقیت تکمیل شد. ۵۰ امتیاز تجربه (XP) اضافه شد.';
      rewardSummaryEn = 'Reward added: +50 XP.';
      break;
    }

    case 'neon_boost':
      nextSave = {
        ...nextSave,
        rewardedAdState: {
          ...nextSave.rewardedAdState,
          tempBoostUntil: now + 15 * 60 * 1000,
        },
      };
      rewardSummaryFa = 'تبلیغ با موفقیت تکمیل شد. تقویت ۲۵٪ امتیاز تجربه برای ۱۵ دقیقه فعال شد.';
      rewardSummaryEn = 'Reward added: +25% XP boost active for 15 minutes.';
      break;
  }

  return {
    accepted: true,
    reasonCode: 'REWARD_GRANTED',
    nextSave,
    rewardSummaryFa,
    rewardSummaryEn,
    transactionId: txId,
    placement: result.placement,
  };
}
