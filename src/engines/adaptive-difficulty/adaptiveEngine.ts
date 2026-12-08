import {
  DifficultyTier,
  GameMode,
  ModeAdaptiveState,
  SessionTelemetry,
} from '../../types/game';

export function createInitialAdaptiveState(): Record<GameMode, ModeAdaptiveState> {
  const base = (reasonEn: string, reasonFa: string): ModeAdaptiveState => ({
    difficultyRating: 2.5,
    recommendedTier: 'easy',
    recentAccuracies: [],
    recentAvgResponseMs: [],
    recentRuleSwitchErrorRates: [],
    lastAdjustmentReasonEn: reasonEn,
    lastAdjustmentReasonFa: reasonFa,
    sessionsTracked: 0,
  });

  return {
    number_rush: base(
      'Calibrating baseline visual scan speed and accuracy.',
      'در حال تنظیم پایه سرعت اسکن بصری و دقت.'
    ),
    shadow_memory: base(
      'Starting with comfortable preview windows for working memory.',
      'شروع با زمان پیش‌نمایش مناسب برای حافظه کاری.'
    ),
    sudden_death: base(
      'Tracking rapid 2-second fuse reactions and target accuracy.',
      'ارزیابی واکنش سریع با مهلت ۲ ثانیه‌ای و دقت هدف.'
    ),
    color_pulse: base(
      'Evaluating response control under color-parity shifts.',
      'در حال ارزیابی کنترل واکنش هنگام تغییر رنگ و زوج/فرد.'
    ),
    rule_switch: base(
      'Establishing baseline cognitive flexibility across rule shifts.',
      'تنظیم پایه انعطاف‌پذیری شناختی هنگام تغییر قوانین.'
    ),
  };
}

function tierFromRating(rating: number): DifficultyTier {
  if (rating < 4.0) return 'easy';
  if (rating < 7.2) return 'medium';
  return 'hard';
}

/**
 * Updates the Neuro Adaptive Engine independently for the played mode
 * using multi-session trends rather than harsh single-mistake swings.
 */
export function evaluateAdaptiveProgression(
  prevState: ModeAdaptiveState,
  telemetry: SessionTelemetry
): {
  nextState: ModeAdaptiveState;
  noticeEn: string;
  noticeFa: string;
} {
  const accNorm = Math.max(0, Math.min(1, telemetry.accuracy / 100));
  const switchErrorRate =
    telemetry.correctSelections > 0
      ? telemetry.ruleSwitchErrors / telemetry.correctSelections
      : 0;

  const recentAccuracies = [...prevState.recentAccuracies, accNorm].slice(-6);
  const recentAvgResponseMs = [
    ...prevState.recentAvgResponseMs,
    telemetry.avgResponseMs || 900,
  ].slice(-6);
  const recentRuleSwitchErrorRates = [
    ...prevState.recentRuleSwitchErrorRates,
    switchErrorRate,
  ].slice(-6);

  const avgAcc =
    recentAccuracies.reduce((a, b) => a + b, 0) / recentAccuracies.length;
  const avgResp =
    recentAvgResponseMs.reduce((a, b) => a + b, 0) / recentAvgResponseMs.length;
  const avgSwitchErr =
    recentRuleSwitchErrorRates.reduce((a, b) => a + b, 0) /
    recentRuleSwitchErrorRates.length;

  let delta = 0;
  let reasonEn =
    'Steady pace maintained. Difficulty holds steady for optimal flow.';
  let reasonFa =
    'ریتم پایدار حفظ شد. سطح دشواری برای تمرکز بهینه ثابت می‌ماند.';

  if (telemetry.isTimeExpired || avgAcc < 0.72) {
    delta = -0.65;
    reasonEn =
      'Accuracy dipped below 72% — easing speed and visual load to rebuild confidence.';
    reasonFa =
      'دقت به زیر ۷۲٪ رسید — کاهش ملایم سرعت و پیچیدگی برای تقویت تسلط.';
  } else if (
    recentAccuracies.length >= 2 &&
    avgAcc >= 0.92 &&
    avgResp < 950 &&
    telemetry.hintsUsed === 0 &&
    avgSwitchErr < 0.12
  ) {
    delta = 0.55;
    reasonEn =
      'High accuracy (92%+) with crisp response times — stepping up challenge complexity.';
    reasonFa =
      'دقت بالا (۹۲٪+) با واکنش سریع — افزایش تدریجی چالش مرحله.';
  } else if (avgAcc >= 0.86 && telemetry.responseVariabilityMs < 380) {
    delta = 0.25;
    reasonEn =
      'Consistent response rhythm detected — gently advancing challenge pacing.';
    reasonFa =
      'ثبات ریتم پاسخ‌دهی ثبت شد — افزایش ملایم ریتم چالش.';
  } else if (avgSwitchErr > 0.22) {
    delta = -0.35;
    reasonEn =
      'Rule-transition errors elevated — lengthening transition clarity.';
    reasonFa =
      'خطاهای تغییر قانون افزایش یافت — افزایش وضوح و زمان انتقال قانون.';
  }

  const nextRating = Math.max(
    1.0,
    Math.min(10.0, Math.round((prevState.difficultyRating + delta) * 100) / 100)
  );
  const recommendedTier = tierFromRating(nextRating);

  const nextState: ModeAdaptiveState = {
    difficultyRating: nextRating,
    recommendedTier,
    recentAccuracies,
    recentAvgResponseMs,
    recentRuleSwitchErrorRates,
    lastAdjustmentReasonEn: reasonEn,
    lastAdjustmentReasonFa: reasonFa,
    sessionsTracked: prevState.sessionsTracked + 1,
  };

  return {
    nextState,
    noticeEn: reasonEn,
    noticeFa: reasonFa,
  };
}

/**
 * Computes adaptive preview duration (ms) for Shadow Memory based on rating.
 */
export function getAdaptiveShadowPreviewMs(
  rating: number,
  tileCount: number,
  playMode: 'manual' | 'adaptive' | 'practice' | 'relaxed'
): number {
  if (playMode === 'practice') return 5500 + tileCount * 220;
  if (playMode === 'relaxed') return 4800 + tileCount * 180;
  const base = 3200 + tileCount * 160;
  const ratingAdjustment = (rating - 3) * 180;
  return Math.max(2400, Math.min(7200, Math.round(base - ratingAdjustment)));
}
