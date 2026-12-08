import React, { useState } from 'react';
import {
  BarChart3,
  Check,
  Cloud,
  Copy,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { UserGameSave } from '../../types/game';
import {
  signInWithGoogleAndLink,
  signOutCloudAccount,
  syncSaveToCloud,
} from '../../services/sync/cloudSyncService';
import { analyticsClient } from '../../services/analytics/analyticsClient';
import { soundEngine } from '../../engines/audio/soundEngine';

interface AccountSyncModalProps {
  save: UserGameSave;
  isAdmin: boolean;
  onSaveChange: (nextSave: UserGameSave) => void;
  onAdminDetected: (isAdmin: boolean) => void;
  onOpenAdminDashboard: () => void;
  onClose: () => void;
}

export const AccountSyncModal: React.FC<AccountSyncModalProps> = ({
  save,
  isAdmin,
  onSaveChange,
  onAdminDetected,
  onOpenAdminDashboard,
  onClose,
}) => {
  const isFa = save.language === 'fa';
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard?.writeText(save.profile.anonPlayerId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleGoogleLink = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await signInWithGoogleAndLink(save);
    setBusy(false);
    if (res.ok && res.nextSave) {
      onSaveChange(res.nextSave);
      onAdminDetected(res.role === 'admin');
      analyticsClient.track('account_linked', { properties: { method: 'google' } });
      setStatusMsg(
        isFa
          ? 'حساب گوگل متصل شد و تمام مراحل، ستاره‌ها و امتیازها با موفقیت همگام‌سازی شدند.'
          : 'Google account linked and progress merged cleanly.'
      );
    } else if (res.cancelled) {
      setStatusMsg(
        res.errorMessage ||
          (isFa ? 'ورود با حساب گوگل لغو شد.' : 'Google Sign-In was cancelled.')
      );
    } else {
      setErrorMsg(
        res.errorMessage ||
          (isFa ? 'اتصال حساب گوگل انجام نشد.' : 'Could not sign in with Google.')
      );
    }
  };

  const handleSyncNow = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    const updated = await syncSaveToCloud(save);
    setBusy(false);
    onSaveChange(updated);
    setStatusMsg(
      isFa ? 'پروفایل و آمار با سرور همگام‌سازی شدند.' : 'Profile synced with cloud.'
    );
  };

  const handleSignOut = async () => {
    setBusy(true);
    setErrorMsg(null);
    const next = await signOutCloudAccount(save);
    onSaveChange(next);
    onAdminDetected(false);
    setBusy(false);
    setStatusMsg(
      isFa ? 'حساب گوگل جدا شد؛ بازی در حالت مهمان محلی ادامه می‌یابد.' : 'Signed out to Guest Mode.'
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 animate-stage-enter border-cyan-500/45 dark:border-[#00FFD1]/45">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-cyan-600 dark:text-[#00FFD1]" />
            <h2 className="font-display text-lg font-black text-slate-900 dark:text-white">
              {isFa ? 'حساب کاربری و همگام‌سازی ابری' : 'Player Profile & Cloud Sync'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playNav();
              onClose();
            }}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Card */}
        <div className="game-subcard p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-600 dark:text-[#2EF8A0]" />
              <span className="text-xs font-black text-slate-900 dark:text-white">
                {save.profile.accountMode === 'linked'
                  ? isFa
                    ? 'متصل به حساب گوگل'
                    : 'Linked Google Account'
                  : isFa
                    ? 'حالت مهمان (ذخیره محلی + آماده اتصال به گوگل)'
                    : 'Guest Mode (Local + Optional Google Sync)'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={busy}
              className="min-h-[34px] px-3 py-1 rounded-lg border border-cyan-500/50 bg-cyan-500/12 text-cyan-800 dark:text-[#00FFD1] text-[11px] font-black inline-flex items-center gap-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              <span>{isFa ? 'همگام‌سازی' : 'Sync'}</span>
            </button>
          </div>

          {save.profile.linkedEmail && (
            <div className="text-xs font-mono-num text-emerald-700 dark:text-[#2EF8A0]">
              {save.profile.linkedEmail}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-100 dark:bg-slate-900 px-3 py-2 text-[11px]">
            <div className="min-w-0 truncate font-mono-num text-slate-700 dark:text-slate-300">
              <span className="font-bold">{isFa ? 'شناسه بازیکن: ' : 'Player ID: '}</span>
              {save.profile.anonPlayerId}
            </div>
            <button
              type="button"
              onClick={handleCopyId}
              className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0"
            >
              {copiedId ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              <span>{copiedId ? (isFa ? 'کپی شد' : 'Copied') : isFa ? 'کپی' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Native & Web Google Sign-In / Sign Out */}
        <div className="space-y-2.5">
          {save.profile.accountMode !== 'linked' ? (
            <>
              <button
                type="button"
                onClick={handleGoogleLink}
                disabled={busy}
                className="w-full min-h-[48px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#7c3aed] dark:from-[#00FFD1] dark:to-[#01C4E7] text-white dark:text-slate-950 font-display text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {busy
                    ? isFa
                      ? 'در حال اتصال به گوگل...'
                      : 'Signing in with Google...'
                    : isFa
                      ? 'ورود با حساب گوگل و ذخیره پیشرفت ابری'
                      : 'Sign In with Google & Sync Progress'}
                </span>
              </button>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed text-center">
                {isFa
                  ? 'اتصال اختیاری است؛ پیشرفت مهمان فعلی شما هنگام ورود به حساب گوگل بدون از دست رفتن مراحل و ستاره‌ها ادغام می‌شود.'
                  : 'Linking is optional. Your current guest progress, stars, and XP merge automatically when you sign in.'}
              </p>
            </>
          ) : (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={busy}
              className="w-full min-h-[44px] py-2 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>{isFa ? 'خروج از حساب گوگل (بازگشت به مهمان)' : 'Sign Out to Guest Mode'}</span>
            </button>
          )}
        </div>

        {/* Admin Dashboard Entry (only rendered if server confirmed admin role) */}
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdminDashboard();
            }}
            className="w-full min-h-[46px] py-2.5 px-4 rounded-xl border-2 border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200 font-display text-xs sm:text-sm font-black flex items-center justify-center gap-2"
          >
            <BarChart3 className="w-4 h-4" />
            <span>{isFa ? 'ورود به پنل تحلیل و مدیریت بازی' : 'Open Admin Analytics Console'}</span>
          </button>
        )}

        {statusMsg && (
          <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/12 px-3.5 py-2.5 text-xs font-bold text-emerald-700 dark:text-[#2EF8A0]">
            {statusMsg}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/50 bg-rose-500/12 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
};
