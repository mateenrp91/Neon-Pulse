import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Clock,
  Info,
  RefreshCw,
  Star,
  Ticket,
  Trophy,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { GameMode, UserGameSave } from '../../types/game';
import { getCopy } from '../../utils/i18n';
import {
  formatDigits,
  formatLocalDate,
  formatNumber,
  formatPlaytime,
  formatSeconds,
} from '../../utils/persian';
import { getLevelFromXp } from '../../engines/progression/progressionEngine';
import {
  fetchWeeklyLeaderboard,
  WeeklyLeaderboardResponse,
} from '../../services/api/apiClient';
import { AvatarDisplay } from '../profile/AvatarDisplay';
import { soundEngine } from '../../engines/audio/soundEngine';

interface WeeklyLeaderboardModalProps {
  save: UserGameSave;
  onClose: () => void;
}

type CategoryTab = 'overall' | GameMode;
type ModalSectionTab = 'weekly' | 'personal';

function formatRemainingCountdown(ms: number, lang: 'fa' | 'en'): string {
  const safe = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const days = Math.floor(safe / 86400_000);
  const hours = Math.floor((safe % 86400_000) / 3600_000);
  const mins = Math.floor((safe % 3600_000) / 60_000);
  if (lang === 'fa') {
    return `${formatDigits(days, 'fa')} روز و ${formatDigits(hours, 'fa')} ساعت و ${formatDigits(mins, 'fa')} دقیقه`;
  }
  return `${days}d ${hours}h ${mins}m`;
}

export const WeeklyLeaderboardModal: React.FC<WeeklyLeaderboardModalProps> = ({
  save,
  onClose,
}) => {
  const isFa = save.language === 'fa';
  const copy = getCopy(save.language);
  const xpInfo = getLevelFromXp(save.profile.xp);

  const [sectionTab, setSectionTab] = useState<ModalSectionTab>('weekly');
  const [category, setCategory] = useState<CategoryTab>('overall');
  const [selectedWeekId, setSelectedWeekId] = useState<string>('');
  const [data, setData] = useState<WeeklyLeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showFormulaInfo, setShowFormulaInfo] = useState(false);
  const [personalModeFilter, setPersonalModeFilter] = useState<'all' | GameMode>('all');

  const loadLeaderboard = async (cat: CategoryTab, weekId?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchWeeklyLeaderboard({
        category: cat,
        weekId: weekId || undefined,
        anonPlayerId: save.profile.anonPlayerId,
      });
      setData(res);
      if (!selectedWeekId) {
        setSelectedWeekId(res.selectedWeekId);
      }
    } catch {
      setErrorMsg(
        isFa
          ? 'اتصال به جدول رده‌بندی هفتگی برقرار نشد. در حالت آفلاین فقط رکوردهای شخصی نمایش داده می‌شوند.'
          : 'Unable to reach weekly rankings server. Showing offline state.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLeaderboard(category, selectedWeekId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, selectedWeekId]);

  const categoryTabs: Array<{ id: CategoryTab; label: string }> = [
    { id: 'overall', label: isFa ? 'جدول کلی هفته' : 'Overall' },
    { id: 'number_rush', label: copy.modes.number_rush.title },
    { id: 'shadow_memory', label: copy.modes.shadow_memory.title },
    { id: 'sudden_death', label: copy.modes.sudden_death.title },
    { id: 'color_pulse', label: copy.modes.color_pulse.title },
    { id: 'rule_switch', label: copy.modes.rule_switch.title },
  ];

  const personalEntries = save.leaderboard
    .filter((entry) => personalModeFilter === 'all' || entry.mode === personalModeFilter)
    .slice(0, 30);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-3xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-5 animate-stage-enter border-amber-500/45 dark:border-[#FF6A00]/45">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <AvatarDisplay
              config={save.profile.avatarConfig}
              size={44}
              reducedMotion={save.focusMode.enabled}
            />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate">
                {isFa ? 'رتبه‌بندی هفتگی و رکوردهای من' : 'Weekly Rankings & My Records'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                {isFa
                  ? 'رتبه‌بندی منصفانه و دوره‌ای هفتگی — بدون رتبه‌بندی جهانی لحظه‌ای'
                  : 'Fair ISO-UTC weekly tournament — refreshes per weekly cycle'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playNav();
              onClose();
            }}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Switcher: Weekly Online vs Personal Records */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSectionTab('weekly')}
            className={`min-h-[44px] py-2 rounded-xl border text-xs sm:text-sm font-black flex items-center justify-center gap-2 ${
              sectionTab === 'weekly'
                ? 'bg-amber-500 border-amber-500 text-slate-950'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span>{isFa ? 'جدول هفتگی آنلاین' : 'Weekly Leaderboards'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('personal')}
            className={`min-h-[44px] py-2 rounded-xl border text-xs sm:text-sm font-black flex items-center justify-center gap-2 ${
              sectionTab === 'personal'
                ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Award className="w-4 h-4 shrink-0" />
            <span>{isFa ? 'آمار و رکوردهای من' : 'Personal Stats & Records'}</span>
          </button>
        </div>

        {sectionTab === 'weekly' ? (
          <div className="space-y-4">
            {/* Week Period Banner + Selector + Refresh */}
            <div className="game-subcard p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
                  <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>
                    {data?.weekInfo
                      ? isFa
                        ? `دوره هفته: ${formatLocalDate(data.weekInfo.periodStartIso.slice(0, 10), 'fa')} تا ${formatLocalDate(data.weekInfo.periodEndIso.slice(0, 10), 'fa')}`
                        : `Week ${data.selectedWeekId}: ${data.weekInfo.periodStartIso.slice(0, 10)} → ${data.weekInfo.periodEndIso.slice(0, 10)}`
                      : isFa
                        ? 'دوره هفتگی UTC'
                        : 'Weekly Period'}
                  </span>
                </div>
                {data?.weekInfo && (
                  <div className="text-[11px] font-mono-num text-cyan-700 dark:text-[#00FFD1] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isFa
                        ? `زمان باقی‌مانده تا پایان هفته: ${formatRemainingCountdown(data.weekInfo.remainingMs ?? data.weekInfo.msRemaining ?? 0, 'fa')}`
                        : `Ends in: ${formatRemainingCountdown(data.weekInfo.remainingMs ?? data.weekInfo.msRemaining ?? 0, 'en')}`}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {data && data.availableWeeks.length > 0 && (
                  <select
                    value={selectedWeekId || data.selectedWeekId}
                    onChange={(e) => setSelectedWeekId(e.target.value)}
                    className="min-h-[38px] px-2.5 py-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono-num font-bold text-slate-800 dark:text-white"
                  >
                    {data.availableWeeks.map((wk, idx) => (
                      <option key={wk} value={wk}>
                        {idx === 0 && wk === data.weekInfo.weekId
                          ? isFa
                            ? `هفته جاری (${wk})`
                            : `Current (${wk})`
                          : wk}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => void loadLeaderboard(category, selectedWeekId)}
                  disabled={loading}
                  aria-label={isFa ? 'به‌روزرسانی' : 'Refresh'}
                  className="w-9 h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* 6 Category Tabs */}
            <div className="flex flex-wrap gap-1.5">
              {categoryTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                    category === tab.id
                      ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Formula info for Overall */}
            {category === 'overall' && (
              <div className="game-subcard p-3 space-y-1.5 border-cyan-500/35">
                <button
                  type="button"
                  onClick={() => setShowFormulaInfo((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-bold text-cyan-800 dark:text-[#00FFD1]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>
                      {isFa
                        ? 'نحوه محاسبه امتیاز جدول کلی هفته'
                        : 'How Overall Weekly Score is Calculated'}
                    </span>
                  </span>
                  <span>{showFormulaInfo ? '−' : '+'}</span>
                </button>
                {showFormulaInfo && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                    {isFa
                      ? 'در جدول کلی هفته، بهترین امتیاز هفتگی شما در هر یک از ۵ حالت به مقیاس ۰ تا ۱۰۰۰ استاندارد می‌شود تا برتری هیچ حالتی ناعادلانه نباشد؛ سپس مجموع متوازن با ضریب تنوع حالت‌ها (تا +۲۵٪ برای بازی در هر ۵ حالت) امتیاز نهایی هفته را می‌سازد.'
                      : 'Each mode’s weekly best score is normalized to a 0–1000 fair scale, averaged/weighted across your played modes with up to a +25% multi-mode bonus when competing across all 5 arenas.'}
                  </p>
                )}
              </div>
            )}

            {/* Current Player Rank Highlight */}
            {data?.currentPlayerRank && (
              <div className="game-subcard p-3.5 border-cyan-500/60 bg-cyan-500/12 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2.5 py-1 rounded-lg bg-cyan-600 dark:bg-[#00FFD1] text-white dark:text-slate-950 font-mono-num text-xs font-black shrink-0">
                    #{formatDigits(data.currentPlayerRank.rank, save.language)}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                      {isFa ? 'رتبه شما در این جدول:' : 'Your Rank:'} {save.profile.name}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono-num">
                      {isFa
                        ? `از میان ${formatDigits(data.totalParticipants, save.language)} شرکت‌کننده`
                        : `Out of ${data.totalParticipants} players`}
                    </div>
                  </div>
                </div>
                <div className="font-mono-num text-base font-black text-cyan-800 dark:text-[#00FFD1]">
                  {formatNumber(data.currentPlayerRank.score, save.language)}
                </div>
              </div>
            )}

            {/* Leaderboard Table */}
            {errorMsg ? (
              <div className="game-subcard p-6 text-center space-y-3">
                <WifiOff className="w-7 h-7 mx-auto text-amber-500" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {errorMsg}
                </p>
                <button
                  type="button"
                  onClick={() => setSectionTab('personal')}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-cyan-600 dark:bg-[#00FFD1] text-white dark:text-slate-950 font-display text-xs font-black inline-flex items-center gap-1.5"
                >
                  <Award className="w-4 h-4" />
                  <span>{isFa ? 'مشاهده رکوردهای شخصی من' : 'View My Personal Records'}</span>
                </button>
              </div>
            ) : loading ? (
              <div className="game-subcard py-10 text-center text-xs font-bold text-slate-600 dark:text-slate-300">
                {isFa ? 'در حال دریافت رتبه‌بندی هفتگی...' : 'Loading weekly rankings...'}
              </div>
            ) : !data || data.entries.length === 0 ? (
              <div className="game-subcard py-10 text-center text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isFa
                  ? 'هنوز رکوردی در این هفته و دسته‌بندی ثبت نشده است. اولین نفر باشید!'
                  : 'No verified runs recorded for this week yet. Be the first!'}
              </div>
            ) : (
              <div className="game-subcard overflow-x-auto">
                <table className="w-full text-left rtl:text-right border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/90 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      <th className="px-3 py-2.5 w-12 text-center">#</th>
                      <th className="px-3 py-2.5">{isFa ? 'بازیکن' : 'Player'}</th>
                      <th className="px-3 py-2.5 text-right rtl:text-left">
                        {copy.accuracy}
                      </th>
                      {category !== 'overall' && (
                        <th className="px-3 py-2.5 text-right rtl:text-left">
                          {copy.time}
                        </th>
                      )}
                      <th className="px-3 py-2.5 text-right rtl:text-left">
                        {copy.score}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {data.entries.map((entry) => (
                      <tr
                        key={`${entry.anonPlayerId}-${entry.rank}`}
                        className={
                          entry.isCurrentPlayer
                            ? 'bg-cyan-500/12 font-bold'
                            : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/45'
                        }
                      >
                        <td className="px-3 py-3 text-center font-mono-num font-black text-amber-600 dark:text-amber-300">
                          {formatDigits(entry.rank, save.language)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span>{entry.displayName}</span>
                            {entry.isCurrentPlayer && (
                              <span className="px-1.5 py-0.5 rounded bg-cyan-600/20 text-cyan-800 dark:text-[#00FFD1] text-[10px]">
                                {isFa ? 'شما' : 'You'}
                              </span>
                            )}
                          </div>
                          {category === 'overall' && entry.modesPlayedCount && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {isFa
                                ? `${formatDigits(entry.modesPlayedCount, 'fa')} از ۵ حالت`
                                : `${entry.modesPlayedCount}/5 modes`}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right rtl:text-left font-mono-num text-emerald-700 dark:text-[#2EF8A0]">
                          {formatDigits(entry.accuracy, save.language)}
                          {isFa ? '٪' : '%'}
                        </td>
                        {category !== 'overall' && (
                          <td className="px-3 py-3 text-right rtl:text-left font-mono-num text-slate-700 dark:text-slate-300">
                            {formatSeconds(entry.timeMs, save.language)}
                          </td>
                        )}
                        <td className="px-3 py-3 text-right rtl:text-left font-mono-num text-sm font-black text-cyan-800 dark:text-[#00FFD1]">
                          {formatNumber(entry.score, save.language)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Personal Summary Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="game-subcard p-3">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {isFa ? 'بهترین امتیاز' : 'High Score'}
                </div>
                <div className="font-mono-num text-lg font-black text-cyan-700 dark:text-[#00FFD1]">
                  {formatNumber(save.highScore, save.language)}
                </div>
              </div>
              <div className="game-subcard p-3">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {isFa ? 'پالس پوینت' : 'Pulse Points'}
                </div>
                <div className="font-mono-num text-lg font-black text-pink-600 dark:text-[#F82D97] inline-flex items-center gap-1">
                  <Zap className="w-4 h-4 shrink-0" />
                  <span>{formatNumber(save.pulsePoints, save.language)}</span>
                </div>
              </div>
              <div className="game-subcard p-3">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {isFa ? 'بلیت تلاش مجدد' : 'Retry Tickets'}
                </div>
                <div className="font-mono-num text-lg font-black text-amber-600 dark:text-amber-300 inline-flex items-center gap-1">
                  <Ticket className="w-4 h-4 shrink-0" />
                  <span>{formatDigits(save.retryTickets, save.language)}</span>
                </div>
              </div>
              <div className="game-subcard p-3">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {isFa ? 'بردها / شکست‌ها' : 'Wins / Failures'}
                </div>
                <div className="font-mono-num text-base font-black text-slate-900 dark:text-white">
                  <span className="text-emerald-600 dark:text-[#2EF8A0]">
                    {formatDigits(save.totalWins, save.language)}
                  </span>{' '}
                  /{' '}
                  <span className="text-rose-600 dark:text-rose-400">
                    {formatDigits(save.totalFailures, save.language)}
                  </span>
                </div>
              </div>
              <div className="game-subcard p-3">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {isFa ? 'تفکیک ستاره‌ها (۱★ / ۲★ / ۳★)' : '1★ / 2★ / 3★ Wins'}
                </div>
                <div className="font-mono-num text-xs font-black text-amber-600 dark:text-amber-300 mt-1 flex items-center gap-2">
                  <span>★{formatDigits(save.oneStarWins, save.language)}</span>
                  <span>★★{formatDigits(save.twoStarWins, save.language)}</span>
                  <span>★★★{formatDigits(save.threeStarWins, save.language)}</span>
                </div>
              </div>
              <div className="game-subcard p-3">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {isFa ? 'سطح و زمان کل بازی' : 'Level & Playtime'}
                </div>
                <div className="font-mono-num text-xs font-black text-slate-900 dark:text-white mt-0.5">
                  {isFa ? `سطح ${formatDigits(xpInfo.level, 'fa')}` : `Lv.${xpInfo.level}`} ·{' '}
                  {formatPlaytime(save.profile.totalPlaytimeMs, save.language)}
                </div>
              </div>
            </div>

            {/* Mode Filter Tabs */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPersonalModeFilter('all')}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold ${
                  personalModeFilter === 'all'
                    ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                }`}
              >
                {isFa ? 'همه حالت‌ها' : 'All Modes'}
              </button>
              {(Object.keys(copy.modes) as GameMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPersonalModeFilter(m)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold ${
                    personalModeFilter === m
                      ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {copy.modes[m].title}
                </button>
              ))}
            </div>

            {personalEntries.length === 0 ? (
              <div className="game-subcard py-10 text-center text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isFa
                  ? 'هنوز رکوردی ثبت نشده است. اولین مرحله را کامل کنید!'
                  : 'No records yet. Complete a stage to record your personal best!'}
              </div>
            ) : (
              <div className="game-subcard overflow-x-auto">
                <table className="w-full text-left rtl:text-right border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/90 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      <th className="px-3 py-2.5 w-10 text-center">#</th>
                      <th className="px-3 py-2.5">{isFa ? 'حالت و مرحله' : 'Mode & Stage'}</th>
                      <th className="px-3 py-2.5 text-right rtl:text-left">{copy.accuracy}</th>
                      <th className="px-3 py-2.5 text-right rtl:text-left">{copy.time}</th>
                      <th className="px-3 py-2.5 text-right rtl:text-left">{copy.score}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {personalEntries.map((entry, idx) => (
                      <tr key={entry.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/45">
                        <td className="px-3 py-3 text-center font-mono-num font-black text-amber-600 dark:text-amber-300">
                          {formatDigits(idx + 1, save.language)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {copy.modes[entry.mode].title} · {copy.tiers[entry.tier]}{' '}
                            <span className="font-mono-num">
                              #{formatDigits(entry.levelId, save.language)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatLocalDate(entry.date, save.language)} ·{' '}
                            <span className="inline-flex items-center gap-0.5 text-amber-500">
                              <Star className="w-3 h-3 fill-current" />
                              {formatDigits(entry.stars, save.language)}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right rtl:text-left font-mono-num font-bold text-emerald-700 dark:text-[#2EF8A0]">
                          {formatDigits(entry.accuracy, save.language)}
                          {isFa ? '٪' : '%'}
                        </td>
                        <td className="px-3 py-3 text-right rtl:text-left font-mono-num text-slate-700 dark:text-slate-300">
                          {formatSeconds(entry.timeMs, save.language)}
                        </td>
                        <td className="px-3 py-3 text-right rtl:text-left font-mono-num text-sm font-black text-cyan-800 dark:text-[#00FFD1]">
                          {formatNumber(entry.score, save.language)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
