import React from 'react';
import { Eye, Compass, HelpCircle, Sparkles } from 'lucide-react';
import { GameMode, HintType, Language } from '../../types/game';
import { HINT_CONFIG } from '../../engines/scoring/scoringEngine';
import { formatDigits, formatShortSeconds } from '../../utils/persian';

interface HintBarProps {
  mode: GameMode;
  language: Language;
  hintTokens: number;
  cooldownRemainingMs: number;
  onUseHint: (type: HintType) => void;
  disabled?: boolean;
}

export const HintBar: React.FC<HintBarProps> = ({
  mode,
  language,
  hintTokens,
  cooldownRemainingMs,
  onUseHint,
  disabled = false,
}) => {
  const isFa = language === 'fa';
  const onCooldown = cooldownRemainingMs > 0;

  const buttons: Array<{
    type: HintType;
    label: string;
    icon: React.ReactNode;
    visible: boolean;
  }> = [
    {
      type: 'target_highlight',
      label: isFa ? 'نمایش هدف' : 'Target',
      icon: <Sparkles className="w-3.5 h-3.5" />,
      visible: mode !== 'shadow_memory',
    },
    {
      type: 'direction_hint',
      label: isFa ? 'جهت' : 'Sector',
      icon: <Compass className="w-3.5 h-3.5" />,
      visible: mode === 'number_rush' || mode === 'shadow_memory' || mode === 'sudden_death',
    },
    {
      type: 'memory_preview',
      label: isFa ? 'نگاه کوتاه' : 'Peek',
      icon: <Eye className="w-3.5 h-3.5" />,
      visible: mode === 'shadow_memory',
    },
    {
      type: 'rule_reminder',
      label: isFa ? 'یادآور قانون' : 'Rule Info',
      icon: <HelpCircle className="w-3.5 h-3.5" />,
      visible: mode === 'color_pulse' || mode === 'rule_switch',
    },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 w-full">
      <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
        <span>{isFa ? 'توکن راهنما:' : 'Hint Tokens:'}</span>
        <span className="font-mono-num font-black text-slate-950 dark:text-white">
          {formatDigits(hintTokens, language)}
        </span>
        {onCooldown && (
          <span className="font-mono-num text-amber-700 dark:text-amber-400">
            · {formatShortSeconds(cooldownRemainingMs, language, 1)}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {buttons
          .filter((b) => b.visible)
          .map((btn) => {
            const cfg = HINT_CONFIG[btn.type];
            const cantAfford = hintTokens < cfg.tokenCost;
            const isDisabled = disabled || onCooldown || cantAfford;
            return (
              <button
                key={btn.type}
                type="button"
                disabled={isDisabled}
                onClick={() => onUseHint(btn.type)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition-colors min-h-[40px] ${
                  isDisabled
                    ? 'opacity-45 cursor-not-allowed border-slate-300 dark:border-slate-800 bg-slate-200 dark:bg-slate-900 text-slate-600 dark:text-slate-500'
                    : 'border-slate-400 dark:border-cyan-500/45 bg-white dark:bg-[#091228] hover:border-sky-600 dark:hover:border-cyan-300 text-slate-900 dark:text-slate-100 shadow-sm'
                }`}
              >
                {btn.icon}
                <span>{btn.label}</span>
                {cfg.scorePenalty > 0 && (
                  <span className="font-mono-num text-[11px] opacity-75">
                    -{formatDigits(cfg.scorePenalty, language)}
                  </span>
                )}
              </button>
            );
          })}
      </div>
    </div>
  );
};
