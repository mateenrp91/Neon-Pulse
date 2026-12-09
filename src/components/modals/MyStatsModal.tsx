import React from 'react';
import { BarChart3, Star, Trophy, X, Zap } from 'lucide-react';
import { UserGameSave } from '../../types/game';
import { getLevelFromXp } from '../../engines/progression/progressionEngine';
import { formatDigits, formatNumber } from '../../utils/persian';

export const MyStatsModal: React.FC<{ save: UserGameSave; onClose: () => void }> = ({ save, onClose }) => {
  const isFa = save.language === 'fa';
  const level = getLevelFromXp(save.profile.xp);
  const pct = Math.min(100, Math.round((level.currentLevelXp / Math.max(1, level.nextLevelXp)) * 100));
  const stats = [
    { label: isFa ? 'سطح فعلی' : 'Current level', value: formatDigits(level.level, save.language), icon: <Trophy className="w-4 h-4" /> },
    { label: isFa ? 'کل تجربه کسب‌شده' : 'Total XP earned', value: formatNumber(save.profile.xp, save.language), icon: <Zap className="w-4 h-4" /> },
    { label: isFa ? 'بازی‌های انجام‌شده' : 'Games played', value: formatNumber(save.totalGamesPlayed, save.language), icon: <BarChart3 className="w-4 h-4" /> },
    { label: isFa ? 'مجموع ستاره‌ها' : 'Total stars', value: formatNumber(save.totalStars, save.language), icon: <Star className="w-4 h-4" /> },
    { label: isFa ? 'بهترین امتیاز' : 'Best score', value: formatNumber(save.highScore, save.language), icon: <Trophy className="w-4 h-4" /> },
    { label: isFa ? 'پالس پوینت' : 'Pulse Points', value: formatNumber(save.pulsePoints, save.language), icon: <Zap className="w-4 h-4" /> },
  ];
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 animate-stage-enter border-cyan-500/45 dark:border-[#00FFD1]/45">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2"><BarChart3 className="w-5 h-5 text-cyan-600 dark:text-[#00FFD1]" /><h2 className="font-display text-lg font-black">{isFa ? 'آمار من' : 'My Stats'}</h2></div>
          <button type="button" onClick={onClose} aria-label={isFa ? 'بستن' : 'Close'} className="w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 flex items-center justify-center"><X className="w-4 h-4" /></button>
        </div>
        <div className="game-subcard p-4 space-y-3">
          <div className="flex items-center justify-between gap-2"><span className="font-bold">{isFa ? `پیشرفت سطح ${formatDigits(level.level, save.language)}` : `Level ${level.level} progress`}</span><span className="font-mono-num font-black text-cyan-700 dark:text-[#00FFD1]">{formatDigits(pct, save.language)}٪</span></div>
          <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-950 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-[#00FFD1] to-pink-500 transition-all duration-500" style={{ width: `${pct}%` }} /></div>
          <div className="flex justify-between text-xs font-mono-num text-slate-600 dark:text-slate-300"><span>{formatNumber(level.currentLevelXp, save.language)} XP</span><span>{formatNumber(level.nextLevelXp, save.language)} XP</span></div>
          <p className="text-xs text-slate-600 dark:text-slate-300">{isFa ? 'با تکمیل نوار تجربه، سطح بعدی برای شما باز می‌شود. XP از بازی‌ها و فعالیت‌های ثبت‌شده به دست می‌آید.' : 'Fill the XP bar to reach your next level. XP is earned through completed gameplay and recorded activities.'}</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {stats.map((item) => <div key={item.label} className="game-subcard p-3 space-y-2"><div className="text-cyan-700 dark:text-[#00FFD1]">{item.icon}</div><div className="text-[11px] text-slate-600 dark:text-slate-400">{item.label}</div><div className="font-mono-num text-lg font-black text-slate-900 dark:text-white">{item.value}</div></div>)}
        </div>
        <button type="button" onClick={onClose} className="w-full min-h-[44px] rounded-xl bg-cyan-600 dark:bg-[#00FFD1] text-white dark:text-slate-950 font-black">{isFa ? 'بازگشت به بازی' : 'Back to game'}</button>
      </div>
    </div>
  );
};
