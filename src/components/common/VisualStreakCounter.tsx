import React from 'react';
import { Calendar, Flame, Trophy } from 'lucide-react';
import { DailyChallengeState, Language } from '../../types/game';
import { formatDigits } from '../../utils/persian';

interface VisualStreakCounterProps {
  dailyChallenge: DailyChallengeState;
  language: Language;
  reducedMotion?: boolean;
  onOpenDaily: () => void;
}

/**
 * Integrated Neon Arcade Streak Module:
 * - Zero nested bordered subcards inside parent container
 * - Crisp 7-day neon equalizer meter + direct Daily Challenge trigger
 */
export const VisualStreakCounter: React.FC<VisualStreakCounterProps> = ({
  dailyChallenge,
  language,
  reducedMotion = false,
  onOpenDaily,
}) => {
  const isFa = language === 'fa';
  const streak = dailyChallenge.streak;
  const bestStreak = Math.max(dailyChallenge.bestStreak, streak);
  const completedToday = Boolean(
    dailyChallenge.completedRush ||
      dailyChallenge.completedShadow ||
      dailyChallenge.completedSuddenDeath ||
      dailyChallenge.completedColorPulse ||
      dailyChallenge.completedRuleSwitch
  );

  const slots = 7;
  const rawHistory = dailyChallenge.streakHistory ?? [];
  const bars: Array<{ active: boolean; isToday: boolean; heightPct: number }> =
    Array.from({ length: slots }, (_, idx) => {
      const fromEnd = slots - 1 - idx;
      const isToday = idx === slots - 1;
      let active = false;
      if (rawHistory.length > 0) {
        const histIdx = rawHistory.length - 1 - fromEnd;
        active = histIdx >= 0 ? Boolean(rawHistory[histIdx]) : false;
      } else {
        active = fromEnd < streak;
      }
      if (isToday && completedToday) active = true;
      const heightPct = active ? 52 + ((idx + 1) / slots) * 48 : 24;
      return { active, isToday, heightPct };
    });

  return (
    <button
      type="button"
      onClick={onOpenDaily}
      className="game-panel w-full h-auto p-3 sm:p-3.5 flex flex-col justify-between gap-2 text-left rtl:text-right border-orange-500/45 dark:border-[#FF6A00]/45 hover:-translate-y-0.5 hover:border-orange-500 dark:hover:border-[#00FFD1] transition-all duration-150 group"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition-transform duration-150 ${
              streak > 0
                ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-[#FF6A00] dark:shadow-[0_0_16px_rgba(255,106,0,0.4)]'
                : 'border-pink-500/45 bg-rose-50 dark:bg-[#1a0918] text-pink-700 dark:text-[#F82D97]'
            } ${!reducedMotion ? 'group-hover:scale-105' : ''}`}
          >
            <Flame className="w-5 h-5" />
          </div>

          <div className="min-w-0">
            <div className="text-[11px] font-display font-bold tracking-wider uppercase text-pink-700 dark:text-[#F82D97]">
              {isFa ? 'زنجیره روزانه' : 'Daily Streak'}
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="font-mono-num text-2xl font-black text-slate-900 dark:text-white leading-none">
                {formatDigits(streak, language)}
              </span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isFa ? 'روز متوالی' : streak === 1 ? 'Day' : 'Days'}
              </span>
            </div>
          </div>
        </div>

        <div className="text-right rtl:text-left shrink-0 space-y-1 font-mono-num text-xs">
          <div className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-[#FF6A00]">
            <Trophy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
            <span>
              {isFa
                ? `بهترین ${formatDigits(bestStreak, language)} روز`
                : `Best ${bestStreak}d`}
            </span>
          </div>
          <div className="font-semibold text-cyan-800 dark:text-[#00FFD1] flex items-center justify-end rtl:justify-start gap-1">
            <Calendar className="w-3 h-3" />
            <span>
              {formatDigits(dailyChallenge.attemptsRemaining, language)}/{formatDigits(5, language)}
            </span>
          </div>
        </div>
      </div>

      {/* Unboxed 7-Day Neon Equalizer Meter (Hairline separator only, zero nested border box) */}
      <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800/80">
        <div
          aria-label={isFa ? 'نمودار زنجیره ۷ روزه' : '7-day visual streak chart'}
          className="h-6 flex items-end gap-1.5 px-1"
        >
          {bars.map((bar, idx) => (
            <div
              key={idx}
              className="flex-1 h-full flex flex-col justify-end items-center"
            >
              <div
                style={{ height: `${bar.heightPct}%` }}
                className={`w-full rounded-sm transition-all duration-300 ${
                  bar.active
                    ? 'bg-gradient-to-t from-[#F82D97] via-[#FF6A00] to-[#00FFD1] shadow-[0_0_10px_rgba(248,45,151,0.42)]'
                    : bar.isToday
                      ? 'bg-pink-500/20 border border-dashed border-pink-600 dark:border-[#00FFD1]'
                      : 'bg-slate-200 dark:bg-slate-800'
                }`}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
          <span className="truncate">
            {completedToday
              ? isFa
                ? 'چالش امروز تکمیل شد'
                : 'Daily Bonus Secured'
              : isFa
                ? 'چالش روزانه آماده بازی'
                : 'Daily Run Ready'}
          </span>
          <span className="font-display font-black text-cyan-800 dark:text-[#00FFD1] shrink-0 ml-2 rtl:ml-0 rtl:mr-2">
            {isFa ? 'شروع ←' : 'Play →'}
          </span>
        </div>
      </div>
    </button>
  );
};
