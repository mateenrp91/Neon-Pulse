import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Tv,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  Language,
  ProgressionConfigData,
} from '../../types/game';
import {
  AdminAnalyticsResponse,
  fetchAdminAnalytics,
  fetchFlaggedRuns,
  FlaggedRunItem,
  reviewFlaggedRunRemote,
  updateProgressionConfigRemote,
} from '../../services/api/apiClient';
import {
  getActiveProgressionConfig,
  setActiveProgressionConfig,
} from '../../engines/progression/stageGroupEngine';
import { formatDigits, formatNumber, formatSeconds } from '../../utils/persian';
import { getCopy } from '../../utils/i18n';

interface AdminDashboardProps {
  language: Language;
  onConfigUpdated: (cfg: ProgressionConfigData) => void;
  onClose: () => void;
}

type AdminTab = 'overview' | 'modes_stages' | 'progression_ads' | 'config' | 'flagged';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  language,
  onConfigUpdated,
  onClose,
}) => {
  const isFa = language === 'fa';
  const copy = getCopy(language);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [days, setDays] = useState(30);
  const [modeFilter, setModeFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');

  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null);
  const [flaggedRuns, setFlaggedRuns] = useState<FlaggedRunItem[]>([]);
  const [editableConfig, setEditableConfig] = useState<ProgressionConfigData>(() =>
    JSON.parse(JSON.stringify(getActiveProgressionConfig()))
  );
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [analyticsRes, flaggedRes] = await Promise.all([
        fetchAdminAnalytics({ days, mode: modeFilter, tier: tierFilter }),
        fetchFlaggedRuns(),
      ]);
      setAnalytics(analyticsRes);
      setFlaggedRuns(flaggedRes.runs);
    } catch (err: unknown) {
      setErrorMessage(
        (err as { message?: string })?.message ||
          (isFa ? 'دسترسی مدیر یا ارتباط با سرور برقرار نشد.' : 'Failed to load admin analytics.')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, modeFilter, tierFilter]);

  const handleReviewRun = async (id: number, action: 'approve' | 'reject') => {
    setErrorMessage(null);
    try {
      await reviewFlaggedRunRemote(id, action);
      setFlaggedRuns((prev) => prev.filter((r) => r.id !== id));
      setStatusMessage(
        isFa
          ? action === 'approve'
            ? 'رکورد مشکوک تأیید شد.'
            : 'رکورد مشکوک رد و از رتبه‌بندی حذف شد.'
          : `Run #${id} ${action}d.`
      );
    } catch {
      setErrorMessage(isFa ? 'خطا در ثبت بررسی.' : 'Review action failed.');
    }
  };

  const handleSaveConfig = async () => {
    setLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const saved = await updateProgressionConfigRemote(editableConfig);
      setActiveProgressionConfig(saved);
      onConfigUpdated(saved);
      setStatusMessage(
        isFa
          ? 'تنظیمات گروه‌های ۲۰مرحله‌ای و آستانه ستاره‌ها در پایگاه‌داده ذخیره شد.'
          : 'Progression thresholds saved to PostgreSQL.'
      );
    } catch {
      setErrorMessage(isFa ? 'ذخیره تنظیمات پیشرفت ناموفق بود.' : 'Failed to save config.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-5">
      <div className="w-full max-w-6xl h-[92vh] rounded-2xl border border-slate-700 bg-slate-950 text-slate-100 flex flex-col overflow-hidden shadow-2xl">
        {/* Top SaaS Bar */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/45 flex items-center justify-center text-amber-300">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-white">
                {isFa ? 'پنل تحلیل و مدیریت نئون پالس' : 'Neon Pulse Admin Analytics Console'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isFa
                  ? 'آمار واقعی پایگاه‌داده PostgreSQL · بدون داده شخصی کاربر'
                  : 'Live PostgreSQL telemetry · Role-protected & PII-free'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="h-9 px-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold"
            >
              <option value={7}>{isFa ? '۷ روز اخیر' : 'Last 7d'}</option>
              <option value={30}>{isFa ? '۳۰ روز اخیر' : 'Last 30d'}</option>
              <option value={90}>{isFa ? '۹۰ روز اخیر' : 'Last 90d'}</option>
            </select>

            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold"
            >
              <option value="all">{isFa ? 'همه حالت‌ها' : 'All Modes'}</option>
              {Object.keys(copy.modes).map((m) => (
                <option key={m} value={m}>
                  {copy.modes[m as keyof typeof copy.modes].title}
                </option>
              ))}
            </select>

            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold"
            >
              <option value="all">{isFa ? 'همه سطوح' : 'All Tiers'}</option>
              <option value="easy">{copy.easy}</option>
              <option value="medium">{copy.medium}</option>
              <option value="hard">{copy.hard}</option>
            </select>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="h-9 px-3 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 hover:border-cyan-500"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isFa ? 'بروزرسانی' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={isFa ? 'بستن' : 'Close'}
              className="w-9 h-9 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center hover:border-rose-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Sub Navigation */}
        <nav className="px-4 sm:px-6 py-2 border-b border-slate-800 bg-slate-900/50 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'overview', labelFa: 'نمای کلی', labelEn: 'Overview' },
              { id: 'modes_stages', labelFa: 'حالت‌ها و مراحل', labelEn: 'Modes & Stages' },
              { id: 'progression_ads', labelFa: 'پیشرفت، ماندگاری و تبلیغات', labelEn: 'Retention & Ads' },
              { id: 'config', labelFa: 'ویرایش گروه‌های ۲۰تایی و ستاره‌ها', labelEn: 'Thresholds Editor' },
              {
                id: 'flagged',
                labelFa: `رکوردهای مشکوک (${formatDigits(flaggedRuns.length, 'fa')})`,
                labelEn: `Flagged (${flaggedRuns.length})`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                tab === t.id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {isFa ? t.labelFa : t.labelEn}
            </button>
          ))}
        </nav>

        {/* Body */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {errorMessage && (
            <div className="rounded-xl border border-rose-500/50 bg-rose-500/12 px-4 py-3 text-xs font-bold text-rose-300 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {statusMessage && (
            <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/12 px-4 py-3 text-xs font-bold text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {tab === 'overview' && analytics && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  {
                    label: isFa ? 'کل بازیکنان' : 'Total Players',
                    val: formatNumber(analytics.overview.totalPlayers, language),
                    icon: <Users className="w-4 h-4 text-cyan-400" />,
                  },
                  {
                    label: isFa ? 'فعال روزانه (DAU)' : 'DAU',
                    val: formatNumber(analytics.overview.dau, language),
                    icon: <Activity className="w-4 h-4 text-emerald-400" />,
                  },
                  {
                    label: isFa ? 'فعال بازه (MAU)' : 'Active in Window',
                    val: formatNumber(analytics.overview.mau, language),
                    icon: <Users className="w-4 h-4 text-indigo-400" />,
                  },
                  {
                    label: isFa ? 'کل اجراهای بازی' : 'Total Runs',
                    val: formatNumber(analytics.overview.totalRuns, language),
                    icon: <BarChart3 className="w-4 h-4 text-amber-400" />,
                  },
                  {
                    label: isFa ? 'نرخ برد' : 'Win Rate',
                    val: `${formatDigits(analytics.overview.winRatePct, language)}${isFa ? '٪' : '%'}`,
                    icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
                  },
                  {
                    label: isFa ? 'میانگین زمان هر دست' : 'Avg Session Time',
                    val: formatSeconds(analytics.overview.avgSessionMs, language),
                    icon: <Activity className="w-4 h-4 text-sky-400" />,
                  },
                  {
                    label: isFa ? 'رکوردهای مشکوک' : 'Flagged Runs',
                    val: formatNumber(analytics.overview.flaggedCount, language),
                    icon: <ShieldAlert className="w-4 h-4 text-rose-400" />,
                  },
                  {
                    label: isFa ? 'کل رویدادهای آنالیتیکس' : 'Analytics Events',
                    val: formatNumber(analytics.overview.totalAnalyticsEvents, language),
                    icon: <Sliders className="w-4 h-4 text-purple-400" />,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{kpi.label}</span>
                      {kpi.icon}
                    </div>
                    <div className="font-mono-num text-xl font-black text-white">{kpi.val}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'modes_stages' && analytics && (
            <div className="space-y-6">
              <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-x-auto">
                <div className="px-4 py-3 border-b border-slate-800 font-bold text-xs text-cyan-300">
                  {isFa ? 'عملکرد ۵ حالت بازی' : '5 Game Modes Performance'}
                </div>
                <table className="w-full text-xs text-left rtl:text-right border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="px-3 py-2.5">{isFa ? 'حالت' : 'Mode'}</th>
                      <th className="px-3 py-2.5">{isFa ? 'اجرا' : 'Plays'}</th>
                      <th className="px-3 py-2.5">{isFa ? 'برد' : 'Wins'}</th>
                      <th className="px-3 py-2.5">{isFa ? 'نرخ تکمیل' : 'Win %'}</th>
                      <th className="px-3 py-2.5">{isFa ? 'میانگین امتیاز' : 'Avg Score'}</th>
                      <th className="px-3 py-2.5">{isFa ? 'میانگین ستاره' : 'Avg ★'}</th>
                      <th className="px-3 py-2.5">{isFa ? 'ادامه با تبلیغ' : 'Ad Continue'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 font-mono-num">
                    {analytics.modes.map((m) => (
                      <tr key={m.mode}>
                        <td className="px-3 py-2.5 font-sans font-bold text-white">
                          {copy.modes[m.mode as keyof typeof copy.modes]?.title ?? m.mode}
                        </td>
                        <td className="px-3 py-2.5">{formatNumber(m.plays, language)}</td>
                        <td className="px-3 py-2.5 text-emerald-400">{formatNumber(m.wins, language)}</td>
                        <td className="px-3 py-2.5">{formatDigits(m.completionRatePct, language)}%</td>
                        <td className="px-3 py-2.5 text-cyan-300">{formatNumber(m.avgScore, language)}</td>
                        <td className="px-3 py-2.5 text-amber-300">{formatDigits(m.avgStars, language)}</td>
                        <td className="px-3 py-2.5">{formatNumber(m.continueAds, language)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900 overflow-x-auto">
                <div className="px-4 py-3 border-b border-slate-800 font-bold text-xs text-amber-300">
                  {isFa ? 'سخت‌ترین و پرچالش‌ترین مراحل (مرتب‌سازی بر اساس تعداد اجرا و خطا)' : 'Stage Analytics'}
                </div>
                <table className="w-full text-xs text-left rtl:text-right border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="px-3 py-2.5">{isFa ? 'مرحله' : 'Stage'}</th>
                      <th className="px-3 py-2.5">{isFa ? 'تلاش' : 'Plays'}</th>
                      <th className="px-3 py-2.5">{isFa ? 'نرخ شکست' : 'Fail %'}</th>
                      <th className="px-3 py-2.5">{isFa ? 'میانگین زمان' : 'Avg Time'}</th>
                      <th className="px-3 py-2.5">{isFa ? 'توزیع ۱★ / ۲★ / ۳★' : '1★ / 2★ / 3★'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 font-mono-num">
                    {analytics.stages.slice(0, 30).map((st) => (
                      <tr key={st.key}>
                        <td className="px-3 py-2.5 font-sans font-bold text-white">
                          {copy.modes[st.mode as keyof typeof copy.modes]?.title ?? st.mode} ·{' '}
                          {copy.tiers[st.tier as keyof typeof copy.tiers] ?? st.tier} #{formatDigits(st.stageNumber, language)}
                        </td>
                        <td className="px-3 py-2.5">{formatNumber(st.plays, language)}</td>
                        <td className="px-3 py-2.5 text-rose-400">{formatDigits(st.failureRatePct, language)}%</td>
                        <td className="px-3 py-2.5">{formatSeconds(st.avgTimeMs, language)}</td>
                        <td className="px-3 py-2.5 text-amber-300">
                          {formatDigits(st.oneStar, language)} / {formatDigits(st.twoStar, language)} / {formatDigits(st.threeStar, language)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'progression_ads' && analytics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Retention */}
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3">
                <div className="text-xs font-black text-emerald-300">
                  {isFa ? 'نرخ بازگشت بازیکنان (Retention Cohorts)' : 'Retention Cohorts (D1 / D7 / D30)'}
                </div>
                <div className="grid grid-cols-3 gap-2 font-mono-num">
                  {[
                    { k: 'D1', v: analytics.retention.d1 },
                    { k: 'D7', v: analytics.retention.d7 },
                    { k: 'D30', v: analytics.retention.d30 },
                  ].map((c) => (
                    <div key={c.k} className="rounded-lg bg-slate-950 p-3 border border-slate-800">
                      <div className="text-[11px] text-slate-400">{c.k}</div>
                      <div className="text-lg font-black text-white">
                        {formatDigits(c.v.ratePct, language)}%
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {formatDigits(c.v.retained, language)}/{formatDigits(c.v.eligible, language)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Advertising */}
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3">
                <div className="text-xs font-black text-pink-300 flex items-center gap-1.5">
                  <Tv className="w-4 h-4" />
                  <span>{isFa ? 'گزارش تبلیغات جایزه‌دار و پالس پوینت' : 'Rewarded Ads & Pulse Points'}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono-num text-xs">
                  <div className="rounded-lg bg-slate-950 p-2.5 border border-slate-800">
                    <div className="text-slate-400">{isFa ? 'شروع تبلیغ' : 'Started'}</div>
                    <div className="font-black text-base">{formatNumber(analytics.advertising.adStarted, language)}</div>
                  </div>
                  <div className="rounded-lg bg-slate-950 p-2.5 border border-slate-800">
                    <div className="text-slate-400">{isFa ? 'تکمیل موفق' : 'Completed'}</div>
                    <div className="font-black text-base text-emerald-400">{formatNumber(analytics.advertising.adCompleted, language)}</div>
                  </div>
                  <div className="rounded-lg bg-slate-950 p-2.5 border border-slate-800">
                    <div className="text-slate-400">{isFa ? 'نرخ تکمیل' : 'Completion %'}</div>
                    <div className="font-black text-base text-cyan-300">{formatDigits(analytics.advertising.completionRatePct, language)}%</div>
                  </div>
                  <div className="rounded-lg bg-slate-950 p-2.5 border border-slate-800">
                    <div className="text-slate-400">{isFa ? 'تبلیغ ۵۰ امتیاز برد' : 'Success +50 Ads'}</div>
                    <div className="font-black text-base text-amber-300">{formatNumber(analytics.advertising.successPulseAdClaims, language)}</div>
                  </div>
                  <div className="rounded-lg bg-slate-950 p-2.5 border border-slate-800">
                    <div className="text-slate-400">{isFa ? 'ادامه پس از باخت' : 'Failure Continue'}</div>
                    <div className="font-black text-base text-pink-400">{formatNumber(analytics.advertising.failureContinueAdClaims, language)}</div>
                  </div>
                  <div className="rounded-lg bg-slate-950 p-2.5 border border-slate-800">
                    <div className="text-slate-400">{isFa ? 'کل پالس پوینت' : 'Total Pulse Pts'}</div>
                    <div className="font-black text-base text-white">{formatNumber(analytics.advertising.totalPulsePointsAwarded, language)}</div>
                  </div>
                </div>
              </div>

              {/* Navigation & Help Funnel */}
              <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-cyan-300">
                    {isFa ? 'ناوبری صفحات و استفاده از راهنما' : 'Screen Navigation & Tutorial Usage'}
                  </span>
                  <span className="text-xs font-mono-num text-slate-300">
                    {isFa
                      ? `باز شدن راهنما: ${formatNumber(analytics.navigation.helpOpenedCount, 'fa')} · رد کردن آموزش: ${formatNumber(analytics.navigation.dropOffsAfterTutorial, 'fa')}`
                      : `Help Opened: ${analytics.navigation.helpOpenedCount} · Skipped: ${analytics.navigation.dropOffsAfterTutorial}`}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-num">
                  {analytics.navigation.screens.map((sc) => (
                    <div key={sc.screen} className="rounded-lg bg-slate-950 p-2.5 border border-slate-800">
                      <div className="font-sans font-bold text-slate-200 truncate">{sc.screen}</div>
                      <div className="text-cyan-400 font-black mt-0.5">
                        {formatNumber(sc.views, language)} {isFa ? 'بازدید' : 'views'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'config' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-white">
                    {isFa ? 'تنظیمات قفل گروه‌های ۲۰مرحله‌ای (ستاره + XP)' : '20-Stage Group Dual Unlock Gates'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {isFa
                      ? 'تغییرات مستقیماً روی کلاینت همه بازیکنان اعمال می‌شود.'
                      : 'Updates synchronize live to all client progression gates.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  disabled={loading}
                  className="min-h-[40px] px-4 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>{isFa ? 'ذخیره در پایگاه‌داده' : 'Save Config'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {editableConfig.groupRules.map((g, idx) => (
                  <div
                    key={g.groupIndex}
                    className="rounded-xl border border-slate-800 bg-slate-900 p-3 space-y-2 text-xs"
                  >
                    <div className="font-mono-num font-black text-cyan-300">
                      {isFa
                        ? `گروه ${formatDigits(idx + 1, 'fa')}: مراحل ${formatDigits(g.startStage, 'fa')} تا ${formatDigits(g.endStage, 'fa')}`
                        : `Group ${idx + 1}: Stages ${g.startStage}–${g.endStage}`}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">{isFa ? 'ستاره لازم' : 'Req Stars'}</span>
                        <input
                          type="number"
                          min={0}
                          value={g.requiredStars}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setEditableConfig((prev) => ({
                              ...prev,
                              groupRules: prev.groupRules.map((item) =>
                                item.groupIndex === g.groupIndex
                                  ? { ...item, requiredStars: val }
                                  : item
                              ),
                            }));
                          }}
                          className="w-full h-8 px-2 rounded-lg bg-slate-950 border border-slate-700 font-mono-num text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">{isFa ? 'XP لازم' : 'Req XP'}</span>
                        <input
                          type="number"
                          min={0}
                          value={g.requiredXp}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setEditableConfig((prev) => ({
                              ...prev,
                              groupRules: prev.groupRules.map((item) =>
                                item.groupIndex === g.groupIndex
                                  ? { ...item, requiredXp: val }
                                  : item
                              ),
                            }));
                          }}
                          className="w-full h-8 px-2 rounded-lg bg-slate-950 border border-slate-700 font-mono-num text-white"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'flagged' && (
            <div className="space-y-3">
              {flaggedRuns.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-xs text-slate-400">
                  <ShieldCheck className="w-7 h-7 mx-auto mb-2 text-emerald-400" />
                  {isFa ? 'هیچ رکورد مشکوکی در انتظار بررسی نیست.' : 'No flagged runs awaiting review.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {flaggedRuns.map((run) => (
                    <div
                      key={run.id}
                      className="rounded-xl border border-rose-500/40 bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="font-bold text-white">
                          #{run.id} · {run.mode} ({run.tier}) Stage #{run.stageNumber}
                        </div>
                        <div className="font-mono-num text-slate-300">
                          Score: {run.score} · Time: {run.timeMs}ms · Acc: {run.accuracy}%
                        </div>
                        <div className="text-rose-300 font-mono-num">
                          Flags: {run.validationNotes || 'PLASIBILITY_REVIEW'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleReviewRun(run.id, 'approve')}
                          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isFa ? 'تأیید' : 'Approve'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReviewRun(run.id, 'reject')}
                          className="min-h-[38px] px-3 rounded-lg bg-rose-600 text-white font-bold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{isFa ? 'رد' : 'Reject'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
