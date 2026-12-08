import React from 'react';
import {
  ActiveRuleSpec,
  GameMode,
  Language,
  ParityRule,
  TileColorTag,
} from '../../types/game';
import {
  ArrowDownWideNarrow,
  ArrowRight,
  ArrowUpNarrowWide,
  Circle,
  Hexagon,
  Palette,
  RotateCcw,
  Sparkles,
  Square,
  Triangle,
} from 'lucide-react';
import { formatDigits, formatShortSeconds } from '../../utils/persian';

interface RuleBannerProps {
  mode: GameMode;
  language: Language;
  parityRule?: ParityRule;
  activeRule?: ActiveRuleSpec;
  previousRuleLabel?: string | null;
  isShiftGrace?: boolean;
  isReverseOrder?: boolean;
  shadowPhase?: 'memorize' | 'recall';
  memorizeRemainingMs?: number;
  fuseRemainingMs?: number;
  fuseMaxMs?: number;
  dualTaskPrompt?: { textEn: string; textFa: string } | null;
  highContrast?: boolean;
}

const ShapeIcon: React.FC<{ shape?: string; className?: string }> = ({
  shape,
  className = 'w-5 h-5',
}) => {
  switch (shape) {
    case 'square':
      return <Square className={className} />;
    case 'triangle':
      return <Triangle className={className} />;
    case 'hexagon':
      return <Hexagon className={className} />;
    default:
      return <Circle className={className} />;
  }
};

function getColorBadgeClass(color?: TileColorTag): string {
  switch (color) {
    case 'blue':
      return 'bg-sky-600 text-white';
    case 'red':
      return 'bg-rose-600 text-white';
    case 'emerald':
      return 'bg-emerald-600 text-white';
    case 'amber':
      return 'bg-amber-600 text-white';
    default:
      return 'bg-emerald-600 text-white';
  }
}

export const RuleBanner: React.FC<RuleBannerProps> = ({
  mode,
  language,
  parityRule = 'even',
  activeRule,
  previousRuleLabel,
  isShiftGrace = false,
  isReverseOrder = false,
  shadowPhase = 'recall',
  memorizeRemainingMs = 0,
  fuseRemainingMs = 2000,
  fuseMaxMs = 2000,
  dualTaskPrompt,
  highContrast = false,
}) => {
  const isFa = language === 'fa';

  if (mode === 'sudden_death') {
    const pct = Math.max(0, Math.min(100, (fuseRemainingMs / Math.max(1, fuseMaxMs)) * 100));
    const fuseSecsLabel = formatDigits((fuseMaxMs / 1000).toFixed(0), language);
    const isCritical = fuseRemainingMs <= Math.min(1150, fuseMaxMs * 0.42);
    return (
      <div
        className={`w-full rounded-2xl border-2 px-4 py-2.5 space-y-2 transition-colors duration-150 ${
          isCritical
            ? 'bg-rose-100 dark:bg-rose-600/20 border-rose-600 dark:border-rose-500 text-rose-950 dark:text-rose-100'
            : 'bg-white dark:bg-[#0d1224] border-amber-500/80 text-slate-900 dark:text-slate-100'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs sm:text-sm font-display font-extrabold">
            {isFa
              ? `بمب ${fuseSecsLabel} ثانیه‌ای · هر لمس صحیح فیوز را ریست می‌کند`
              : `SUDDEN DEATH · ${fuseSecsLabel}.0s PER TARGET`}
          </div>
          <span
            className={`font-mono-num text-sm sm:text-base font-black shrink-0 ${
              isCritical
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            {formatShortSeconds(fuseRemainingMs, language, 2)}
          </span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full transition-none ${
              isCritical
                ? 'bg-rose-600 dark:bg-rose-500'
                : pct < 65
                  ? 'bg-amber-600 dark:bg-amber-500'
                  : 'bg-emerald-600 dark:bg-emerald-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  }

  if (mode === 'color_pulse') {
    const isBlue = parityRule === 'even';
    return (
      <div
        className={`w-full rounded-2xl border-2 px-4 py-3 flex items-center justify-between gap-3 transition-colors duration-200 ${
          isBlue
            ? 'bg-sky-50 dark:bg-sky-600/15 border-sky-600 dark:border-sky-500/60 text-sky-950 dark:text-sky-100'
            : 'bg-rose-50 dark:bg-rose-600/15 border-rose-600 dark:border-rose-500/60 text-rose-950 dark:text-rose-100'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-white shadow-sm ${
              isBlue ? 'bg-sky-600' : 'bg-rose-600'
            }`}
          >
            {isBlue ? <Circle className="w-5 h-5" /> : <Triangle className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-80">
              {isFa ? 'قانون فعال پالس رنگ' : 'ACTIVE COLOR PULSE RULE'}
            </div>
            <div className="text-base sm:text-lg font-extrabold tracking-tight truncate">
              {isBlue
                ? isFa
                  ? 'آبی · اعداد زوج را لمس کنید'
                  : 'BLUE · TAP EVEN NUMBERS'
                : isFa
                  ? 'قرمز · اعداد فرد را لمس کنید'
                  : 'RED · TAP ODD NUMBERS'}
            </div>
          </div>
        </div>
        {isShiftGrace && (
          <span className="text-xs font-bold uppercase tracking-wider shrink-0 px-2.5 py-1 rounded-lg bg-slate-900 text-white dark:bg-white/20">
            {isFa ? 'تغییر جدید' : 'SHIFTED'}
          </span>
        )}
      </div>
    );
  }

  if (mode === 'rule_switch' && activeRule) {
    const renderRuleEmblem = () => {
      if (activeRule.category === 'reverse_rule' || activeRule.isReversed) {
        return <RotateCcw className="w-5 h-5" />;
      }
      if (activeRule.targetShape) {
        return <ShapeIcon shape={activeRule.targetShape} className="w-5 h-5" />;
      }
      if (activeRule.category === 'ascending') {
        return <ArrowUpNarrowWide className="w-5 h-5" />;
      }
      if (activeRule.category === 'descending') {
        return <ArrowDownWideNarrow className="w-5 h-5" />;
      }
      if (activeRule.category === 'color_match') {
        return <Palette className="w-5 h-5" />;
      }
      if (activeRule.category === 'even') {
        return <span className="font-mono-num text-xs font-black">{formatDigits('2n', language)}</span>;
      }
      if (activeRule.category === 'odd') {
        return <span className="font-mono-num text-xs font-black">{formatDigits('2n+1', language)}</span>;
      }
      if (activeRule.category === 'greater_than') {
        return (
          <span className="font-mono-num text-xs font-black">
            &gt;{formatDigits(activeRule.threshold ?? 0, language)}
          </span>
        );
      }
      if (activeRule.category === 'smaller_than') {
        return (
          <span className="font-mono-num text-xs font-black">
            &lt;{formatDigits(activeRule.threshold ?? 0, language)}
          </span>
        );
      }
      if (activeRule.category === 'outside_range') {
        return (
          <span className="font-mono-num text-[11px] font-black">
            !{formatDigits(`${activeRule.rangeMin}-${activeRule.rangeMax}`, language)}
          </span>
        );
      }
      if (
        activeRule.category === 'in_range' &&
        activeRule.rangeMin !== undefined &&
        activeRule.rangeMax !== undefined
      ) {
        return (
          <span className="font-mono-num text-[11px] font-black">
            {formatDigits(`${activeRule.rangeMin}-${activeRule.rangeMax}`, language)}
          </span>
        );
      }
      return <Sparkles className="w-5 h-5" />;
    };

    const emblemBg =
      activeRule.category === 'reverse_rule' || activeRule.isReversed
        ? 'bg-pink-600 text-white'
        : activeRule.targetColor
          ? getColorBadgeClass(activeRule.targetColor)
          : 'bg-emerald-600 text-white';

    return (
      <div
        className={`w-full rounded-2xl border-2 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors duration-200 ${
          isShiftGrace
            ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-600 dark:border-amber-400 text-amber-950 dark:text-amber-100'
            : highContrast
              ? 'bg-white dark:bg-slate-900 border-slate-900 dark:border-slate-400 text-slate-950 dark:text-white'
              : 'bg-emerald-50 dark:bg-[#061816] border-emerald-600 dark:border-emerald-500/60 text-slate-950 dark:text-slate-100'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${emblemBg}`}
          >
            {renderRuleEmblem()}
          </div>
          <div className="min-w-0">
            {previousRuleLabel && isShiftGrace ? (
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 truncate">
                <span className="line-through opacity-75">
                  {formatDigits(previousRuleLabel, language)}
                </span>
                <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isFa ? 'rotate-180' : ''}`} />
                <span>{isFa ? 'دستور بعدی' : 'NEXT ORDER'}</span>
              </div>
            ) : (
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                {isFa ? 'قانون فعال' : 'CURRENT RULE'}
              </div>
            )}
            <div className="text-base sm:text-lg font-extrabold tracking-tight truncate">
              {formatDigits(isFa ? activeRule.labelFa : activeRule.labelEn, language)}
            </div>
          </div>
        </div>
        {(activeRule.subLabelEn || activeRule.subLabelFa) && (
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
            {formatDigits((isFa ? activeRule.subLabelFa : activeRule.subLabelEn) ?? '', language)}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'shadow_memory') {
    return (
      <div
        className={`w-full rounded-2xl border-2 px-4 py-3 flex items-center justify-between gap-3 ${
          shadowPhase === 'memorize'
            ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-600 dark:border-indigo-400/70 text-indigo-950 dark:text-indigo-100'
            : 'bg-white dark:bg-[#0d1328] border-slate-400 dark:border-slate-700 text-slate-900 dark:text-slate-100'
        }`}
      >
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider opacity-80">
            {shadowPhase === 'memorize'
              ? isFa
                ? 'فاز حفظ کردن'
                : 'MEMORIZE PHASE'
              : isFa
                ? 'فاز یادآوری'
                : 'RECALL PHASE'}
          </div>
          <div className="text-sm sm:text-base font-bold">
            {shadowPhase === 'memorize'
              ? isFa
                ? 'جایگاه اعداد را با آرامش به خاطر بسپارید'
                : 'Study tile positions cleanly before cloaking'
              : isReverseOrder
                ? isFa
                  ? 'کاشی‌های پنهان را به ترتیب نزولی (بزرگ به کوچک) لمس کنید'
                  : 'Tap hidden tiles in REVERSE descending sequence'
                : isFa
                  ? 'کاشی‌های پنهان را به ترتیب صعودی لمس کنید'
                  : 'Tap hidden tiles in ascending sequence'}
          </div>
        </div>
        {shadowPhase === 'memorize' && (
          <div className="font-mono-num text-xl font-extrabold text-indigo-700 dark:text-indigo-300 shrink-0">
            {formatShortSeconds(memorizeRemainingMs, language, 1)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full rounded-2xl border-2 border-slate-300 dark:border-cyan-500/40 bg-white dark:bg-[#081022] px-4 py-2.5 flex items-center justify-between gap-3">
      <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
        {isReverseOrder
          ? isFa
            ? 'ترتیب نزولی · از بزرگ‌ترین به کوچک‌ترین عدد لمس کنید'
            : 'Reverse Scan · Tap from highest down to lowest'
          : isFa
            ? 'ترتیب صعودی · بدون راهنمای پیش‌فرض اعداد را پیدا کنید'
            : 'Ascending Scan · Locate and tap next numbers cleanly'}
      </div>
      {dualTaskPrompt && (
        <div className="text-xs font-bold text-amber-700 dark:text-amber-400 shrink-0">
          {isFa ? dualTaskPrompt.textFa : dualTaskPrompt.textEn}
        </div>
      )}
    </div>
  );
};
