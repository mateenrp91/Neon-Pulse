import React, { useMemo, useState } from 'react';
import { BarChart3, Star, Trophy, X, Zap } from 'lucide-react';
import { GameMode, UserGameSave } from '../../types/game';
import { getCopy } from '../../utils/i18n';
import { formatDigits, formatLocalDate, formatNumber, formatPlaytime, formatSeconds } from '../../utils/persian';
import { getLevelFromXp } from '../../engines/progression/progressionEngine';
import { soundEngine } from '../../engines/audio/soundEngine';

interface WeeklyLeaderboardModalProps {
  save: UserGameSave;
  onClose: () => void;
}

export const WeeklyLeaderboardModal: React.FC<WeeklyLeaderboardModalProps> = ({ save, onClose }) => {
  const isFa = save.language === 'fa';
  const copy = getCopy(save.language);
  const xpInfo = getLevelFromXp(save.profile.xp);
  const [modeFilter, setModeFilter] = useState<'all' | GameMode>('all');
  const records = useMemo(
    () => [...(save.leaderboard ?? [])]
      .filter((entry) => modeFilter === 'all' || entry.mode === modeFilter)
      .sort((a, b) => b.score - a.score || a.timeMs - b.timeMs)
      .slice(0, 40),
    [save.leaderboard, modeFilter]
  );
  const stats = [
    { label: isFa ? 'بازی‌ها' : 'Games', value: formatDigits(save.totalGamesPlayed, save.language) },
    { label: isFa ? 'بردها' : 'Wins', value: formatDigits(save.totalWins, save.language) },
    { label: isFa ? 'شکست‌ها' : 'Failures', value: formatDigits(save.totalFailures, save.language) },
    { label: isFa ? 'ستاره‌ها' : 'Stars', value: formatDigits(save.totalStars, save.language) },
    { label: isFa ? 'بهترین امتیاز' : 'High Score', value: formatNumber(save.highScore, save.language) },
    { label: isFa ? 'بهترین زنجیره' : 'Best Streak', value: formatDigits(save.dailyChallenge.bestStreak, save.language) },
    { label: isFa ? 'سطح' : 'Level', value: formatDigits(xpInfo.level, save.language) },
    { label: isFa ? 'زمان بازی' : 'Playtime', value: formatPlaytime(save.profile.totalPlaytimeMs, save.language) },
  ];
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-3xl max-h-[92dvh] overflow-y-auto overscroll-y-contain p-4 sm:p-6 space-y-5 animate-stage-enter border-cyan-500/45 dark:border-[#00FFD1]/40">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-cyan-500/12 text-cyan-700 dark:text-[#00FFD1] flex items-center justify-center"><BarChart3 className="w-5 h-5" /></div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-black text-slate-900 dark:text-white">{isFa ? 'آمار و رکوردهای من' : 'My Stats & Records'}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{isFa ? 'اطلاعات فقط روی همین دستگاه ذخیره می‌شود.' : 'Saved locally on this device only.'}</p>
            </div>
          </div>
          <button type="button" onClick={() => { soundEngine.playNav(); onClose(); }} aria-label={isFa ? 'بستن' : 'Close'} className="w-11 h-11 shrink-0 rounded-xl border border-slate-300 dark:border-slate-700 flex items-center justify-center"><X className="w-4 h-4" /></button>
        </header>
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {stats.map((item) => <div key={item.label} className="game-subcard p-3 min-w-0"><div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{item.label}</div><div className="mt-1 text-base sm:text-lg font-black font-mono-num text-cyan-700 dark:text-[#00FFD1] break-words">{item.value}</div></div>)}
          <div className="game-subcard p-3"><div className="text-[11px] text-slate-500">{isFa ? 'پالس پوینت' : 'Pulse Points'}</div><div className="mt-1 text-base font-black font-mono-num text-pink-600 dark:text-[#F82D97] flex items-center gap-1"><Zap className="w-4 h-4" />{formatNumber(save.pulsePoints, save.language)}</div></div>
          <div className="game-subcard p-3"><div className="text-[11px] text-slate-500">{isFa ? 'برد کامل' : 'Perfect Clears'}</div><div className="mt-1 text-base font-black font-mono-num text-emerald-700 dark:text-[#2EF8A0]">{formatDigits(save.perfectClears, save.language)}</div></div>
        </section>
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-display text-sm font-black text-slate-900 dark:text-white flex items-center gap-2"><Trophy className="w-4 h-4 text-amber-500" />{isFa ? 'رکوردهای ثبت‌شده' : 'Personal Records'}</h3><span className="text-[11px] text-slate-500">{isFa ? 'فقط رکوردهای همین بازیکن' : 'This player only'}</span></div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setModeFilter('all')} className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold ${modeFilter === 'all' ? 'bg-cyan-600 border-cyan-600 text-white dark:bg-[#00FFD1] dark:text-slate-950' : 'border-slate-300 dark:border-slate-700'}`}>{isFa ? 'همه حالت‌ها' : 'All Modes'}</button>
            {(Object.keys(copy.modes) as GameMode[]).map((mode) => <button key={mode} type="button" onClick={() => setModeFilter(mode)} className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold ${modeFilter === mode ? 'bg-cyan-600 border-cyan-600 text-white dark:bg-[#00FFD1] dark:text-slate-950' : 'border-slate-300 dark:border-slate-700'}`}>{copy.modes[mode].title}</button>)}
          </div>
          {records.length === 0 ? <div className="game-subcard py-10 text-center text-xs text-slate-500 dark:text-slate-400">{isFa ? 'هنوز رکوردی ثبت نشده است. اولین مرحله را کامل کن!' : 'No personal records yet. Complete your first stage!'}</div> : (
            <div className="game-subcard overflow-x-auto"><table className="w-full text-left rtl:text-right border-collapse">
              <thead><tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500"><th className="px-3 py-2.5">#</th><th className="px-3 py-2.5">{isFa ? 'حالت و مرحله' : 'Mode & Stage'}</th><th className="px-3 py-2.5">{copy.accuracy}</th><th className="px-3 py-2.5">{copy.time}</th><th className="px-3 py-2.5">{copy.score}</th></tr></thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">{records.map((entry, index) => <tr key={entry.id}><td className="px-3 py-3 font-mono-num text-amber-600">{formatDigits(index + 1, save.language)}</td><td className="px-3 py-3"><div className="font-bold text-slate-900 dark:text-white">{copy.modes[entry.mode].title} · {copy.tiers[entry.tier]} #{formatDigits(entry.levelId, save.language)}</div><div className="text-[11px] text-slate-500">{formatLocalDate(entry.date, save.language)} · <Star className="w-3 h-3 inline fill-current text-amber-500" /> {formatDigits(entry.stars, save.language)}</div></td><td className="px-3 py-3 font-mono-num text-emerald-700 dark:text-[#2EF8A0]">{formatDigits(entry.accuracy, save.language)}{isFa ? '٪' : '%'}</td><td className="px-3 py-3 font-mono-num">{formatSeconds(entry.timeMs, save.language)}</td><td className="px-3 py-3 font-mono-num font-black text-cyan-700 dark:text-[#00FFD1]">{formatNumber(entry.score, save.language)}</td></tr>)}</tbody>
            </table></div>
          )}
        </section>
      </div>
    </div>
  );
};
