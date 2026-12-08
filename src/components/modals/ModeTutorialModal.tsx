import React from 'react';
import { BookOpen, CheckCircle2, Play, Sparkles, Trophy, AlertTriangle, X } from 'lucide-react';
import { GameMode, Language } from '../../types/game';
import { MODE_TUTORIALS } from '../../utils/modeTutorials';
import { getCopy } from '../../utils/i18n';
import { formatDigits } from '../../utils/persian';
import { soundEngine } from '../../engines/audio/soundEngine';

interface ModeTutorialModalProps {
  mode: GameMode;
  language: Language;
  isFirstTime: boolean;
  onConfirmPlay: () => void;
  onSkip?: () => void;
  onClose: () => void;
}

export const ModeTutorialModal: React.FC<ModeTutorialModalProps> = ({
  mode,
  language,
  isFirstTime,
  onConfirmPlay,
  onSkip,
  onClose,
}) => {
  const isFa = language === 'fa';
  const copy = getCopy(language);
  const spec = MODE_TUTORIALS[mode];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 animate-stage-enter border-cyan-500/55 dark:border-[#00FFD1]/55">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl border border-cyan-500/55 bg-cyan-500/15 flex items-center justify-center text-cyan-700 dark:text-[#00FFD1] shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-cyan-700 dark:text-[#00FFD1]">
                {isFirstTime
                  ? isFa
                    ? 'آشنایی اولیه · اجرای آزمایشی (فقط یک‌بار)'
                    : 'First-Run Practice Guide (Shown Once)'
                  : isFa
                    ? 'راهنمای بازی'
                    : 'How To Play'}
              </div>
              <h2 className="font-display text-lg font-black text-slate-900 dark:text-white truncate">
                {isFa ? spec.headlineFa : spec.headlineEn}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playNav();
              onClose();
            }}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Core Objective */}
        <div className="game-subcard p-4 space-y-2 border-cyan-500/35">
          <div className="text-xs font-black text-cyan-800 dark:text-[#00FFD1] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{isFa ? 'روش بازی:' : 'Core Mechanic:'}</span>
          </div>
          <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
            {isFa ? spec.objectiveFa : spec.objectiveEn}
          </p>
        </div>

        {/* Step-by-Step Tips */}
        <div className="space-y-2.5">
          {spec.steps.map((step, idx) => (
            <div
              key={step.titleEn}
              className="game-subcard p-3.5 flex items-start gap-3"
            >
              <span className="w-6 h-6 rounded-lg bg-cyan-600 dark:bg-[#00FFD1] text-white dark:text-slate-950 font-mono-num text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                {formatDigits(idx + 1, language)}
              </span>
              <div className="space-y-0.5">
                <div className="text-xs font-black text-slate-900 dark:text-white">
                  {isFa ? step.titleFa : step.titleEn}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isFa ? step.bodyFa : step.bodyEn}
                </p>
              </div>
            </div>
          ))}
        </div>

        {!isFirstTime && (
          <>
            {/* Win / Lose & Star Tip (shown only when manually opening Help) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="game-subcard p-3 space-y-1 border-emerald-500/40">
                <div className="font-black text-emerald-700 dark:text-[#2EF8A0] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{isFa ? 'شرط پیروزی' : 'How You Win'}</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isFa ? spec.winConditionFa : spec.winConditionEn}
                </p>
              </div>
              <div className="game-subcard p-3 space-y-1 border-rose-500/40">
                <div className="font-black text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{isFa ? 'شرط شکست' : 'Failure Condition'}</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isFa ? spec.failConditionFa : spec.failConditionEn}
                </p>
              </div>
            </div>

            <div className="game-subcard p-3 text-xs flex items-start gap-2 border-amber-500/40 bg-amber-500/8">
              <Trophy className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
              <p className="text-slate-700 dark:text-amber-100 leading-relaxed font-medium">
                {isFa ? spec.scoringTipFa : spec.scoringTipEn}
              </p>
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          {onSkip && isFirstTime ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playNav();
                onSkip();
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300"
            >
              {isFa ? 'رد کردن و شروع' : 'Skip & Start'}
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {copy.modes[mode].title}
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonClick();
              onConfirmPlay();
            }}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#7c3aed] dark:from-[#00FFD1] dark:to-[#01C4E7] text-white dark:text-slate-950 font-display text-xs sm:text-sm font-black inline-flex items-center gap-2 shadow-md"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {isFirstTime
                ? isFa
                  ? 'شروع اولین مرحله'
                  : 'Start First Stage'
                : isFa
                  ? 'بازگشت به بازی'
                  : 'Back to Game'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
