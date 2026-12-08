import React, { useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Cloud,
  EyeOff,
  Flame,
  Gauge,
  HelpCircle,
  Info,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AppearanceMode,
  AudioSettings,
  DifficultyPlayMode,
  DifficultyTier,
  FocusModeSettings,
  GameMode,
  GameSpeedPreset,
  HapticIntensity,
  Language,
  ProgressionConfigData,
  RewardedAdPlacement,
  UserGameSave,
} from '../../types/game';
import { getCopy } from '../../utils/i18n';
import {
  formatDigits,
  formatNumber,
} from '../../utils/persian';
import { getLevelKey } from '../../services/storage/storageService';
import {
  evaluateGroupUnlock,
  isStageAccessible,
} from '../../engines/progression/stageGroupEngine';
import {
  getBracketIndexForStage,
  getStagesInBracket,
  STAGE_BRACKETS,
} from '../../utils/stageBrackets';

/* -------------------------------------------------------------------------- */
/*                               1. SETTINGS MODAL                            */
/* -------------------------------------------------------------------------- */
interface SettingsModalProps {
  save: UserGameSave;
  onUpdate: (patch: Partial<UserGameSave>) => void;
  onResetAll: () => void;
  onDeleteAccount?: () => Promise<void> | void;
  onOpenAccountSync?: () => void;
  onOpenAbout?: () => void;
  onOpenPrivacy?: () => void;
  onClose: () => void;
}

const HAPTIC_LABELS: Record<HapticIntensity, { en: string; fa: string }> = {
  off: { en: 'Off', fa: 'خاموش' },
  soft: { en: 'Soft', fa: 'ملایم' },
  medium: { en: 'Medium', fa: 'متوسط' },
  strong: { en: 'Strong', fa: 'قوی' },
};

const SPEED_DESC: Record<GameSpeedPreset, { en: string; fa: string }> = {
  relaxed: {
    en: 'More reaction time & gentler tile drift (Recommended)',
    fa: 'زمان بیشتر، حرکت نرم‌تر کاشی‌ها و تجربه راحت (پیشنهادی)',
  },
  balanced: {
    en: 'Classic Neon Pulse pacing',
    fa: 'سرعت استاندارد و متعادل نئون پالس',
  },
  fast: {
    en: 'Brisk arcade cadence for reflex masters',
    fa: 'ریتم تند آرکید برای چالش واکنش سریع',
  },
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  save,
  onUpdate,
  onResetAll,
  onDeleteAccount,
  onOpenAccountSync,
  onOpenAbout,
  onOpenPrivacy,
  onClose,
}) => {
  const isFa = save.language === 'fa';
  const copy = getCopy(save.language);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  const patchFocus = (partial: Partial<FocusModeSettings>) => {
    onUpdate({ focusMode: { ...save.focusMode, ...partial } });
  };

  const patchAudio = (partial: Partial<AudioSettings>) => {
    onUpdate({ audioSettings: { ...save.audioSettings, ...partial } });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-6 animate-stage-enter border-cyan-500/45 dark:border-[#01C4E7]/45">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <h2 className="font-display text-lg sm:text-xl font-black text-slate-900 dark:text-white">
            {copy.settings}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-cyan-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Language & Appearance */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {isFa ? 'زبان برنامه' : 'Language'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['fa', 'en'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onUpdate({ language: lang })}
                  className={`min-h-[44px] py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                    save.language === lang
                      ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {lang === 'fa' ? 'فارسی (پیش‌فرض)' : 'English'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {isFa ? 'تم ظاهری' : 'Appearance'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['dark', 'light'] as AppearanceMode[]).map((ap) => (
                <button
                  key={ap}
                  type="button"
                  onClick={() => onUpdate({ appearanceMode: ap })}
                  className={`min-h-[44px] py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                    save.appearanceMode === ap
                      ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {ap === 'dark' ? (isFa ? 'تاریک نئون' : 'Dark') : isFa ? 'روشن' : 'Light'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Game Speed Selector */}
        <div className="game-subcard p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Gauge className="w-4 h-4 text-cyan-600 dark:text-[#00FFD1]" />
            <span>{copy.gameSpeedLabel}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['relaxed', 'balanced', 'fast'] as GameSpeedPreset[]).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => onUpdate({ gameSpeed: sp })}
                className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs font-bold transition-colors ${
                  save.gameSpeed === sp
                    ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                }`}
              >
                {copy.speeds[sp]}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            {isFa ? SPEED_DESC[save.gameSpeed].fa : SPEED_DESC[save.gameSpeed].en}
          </p>
        </div>

        {/* Focus Mode Granular Controls */}
        <div className="game-subcard p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <EyeOff className="w-4 h-4 text-emerald-600 dark:text-[#2EF8A0]" />
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {copy.focusMode}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  {copy.focusHint}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => patchFocus({ enabled: !save.focusMode.enabled })}
              className={`min-h-[44px] px-4 py-1.5 rounded-xl text-xs font-bold ${
                save.focusMode.enabled
                  ? 'bg-emerald-600 dark:bg-[#2EF8A0] text-white dark:text-slate-950'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
              }`}
            >
              {save.focusMode.enabled ? (isFa ? 'فعال' : 'ON') : isFa ? 'خاموش' : 'OFF'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200">
            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-h-[44px]">
              <span>{isFa ? 'کاهش کامل حرکت' : 'Zero Motion / Animations'}</span>
              <input
                type="checkbox"
                checked={save.focusMode.animationIntensity === 'none'}
                onChange={(e) =>
                  patchFocus({
                    animationIntensity: e.target.checked ? 'none' : 'standard',
                  })
                }
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-h-[44px]">
              <span>{isFa ? 'رابط ساده‌شده بازی' : 'Simplified HUD'}</span>
              <input
                type="checkbox"
                checked={save.focusMode.simplifiedHud}
                onChange={(e) => patchFocus({ simplifiedHud: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-h-[44px]">
              <span>{isFa ? 'کنتراست بالا' : 'High Contrast Board'}</span>
              <input
                type="checkbox"
                checked={save.focusMode.highContrast}
                onChange={(e) => patchFocus({ highContrast: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-h-[44px]">
              <span>{isFa ? 'قطع موسیقی در حالت تمرکز' : 'Mute Music in Focus'}</span>
              <input
                type="checkbox"
                checked={!save.focusMode.musicEnabled}
                onChange={(e) => patchFocus({ musicEnabled: !e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-h-[44px]">
              <span>{isFa ? 'قطع افکت صدا در حالت تمرکز' : 'Mute SFX in Focus'}</span>
              <input
                type="checkbox"
                checked={!save.focusMode.sfxEnabled}
                onChange={(e) => patchFocus({ sfxEnabled: !e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-h-[44px]">
              <span>{isFa ? 'انیمیشن انتقال بین مراحل' : 'Stage Transition Effects'}</span>
              <input
                type="checkbox"
                checked={save.focusMode.transitionEffects}
                onChange={(e) => patchFocus({ transitionEffects: e.target.checked })}
              />
            </label>
          </div>
        </div>

        {/* Complete Audio Mixer */}
        <div className="game-subcard p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              {save.audioSettings.muted || !save.audioSettings.enabled ? (
                <VolumeX className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-cyan-600 dark:text-[#00FFD1]" />
              )}
              <span>{isFa ? 'تنظیمات کامل صدا و موسیقی' : 'Audio & Music Controls'}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => patchAudio({ enabled: !save.audioSettings.enabled })}
                className={`min-h-[44px] px-3 py-1 rounded-xl text-xs font-bold ${
                  save.audioSettings.enabled
                    ? 'bg-emerald-600 dark:bg-[#2EF8A0] text-white dark:text-slate-950'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {save.audioSettings.enabled
                  ? isFa ? 'صدا روشن' : 'Audio On'
                  : isFa ? 'صدا خاموش' : 'Audio Off'}
              </button>
              <button
                type="button"
                onClick={() => patchAudio({ muted: !save.audioSettings.muted })}
                className={`min-h-[44px] px-3 py-1 rounded-xl text-xs font-bold ${
                  save.audioSettings.muted
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                }`}
              >
                {save.audioSettings.muted ? (isFa ? 'بی‌صدا' : 'Muted') : isFa ? 'فعال' : 'Unmuted'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs text-slate-800 dark:text-slate-200">
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>{isFa ? 'صدای کل' : 'Master Volume'}</span>
                <span className="font-mono-num">
                  {formatDigits(Math.round(save.audioSettings.masterVolume * 100), save.language)}
                  {isFa ? '٪' : '%'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={save.audioSettings.masterVolume}
                onChange={(e) => patchAudio({ masterVolume: Number(e.target.value) })}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>{isFa ? 'موسیقی پس‌زمینه' : 'Background Music'}</span>
                <span className="font-mono-num">
                  {formatDigits(Math.round(save.audioSettings.musicVolume * 100), save.language)}
                  {isFa ? '٪' : '%'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={save.audioSettings.musicVolume}
                onChange={(e) => patchAudio({ musicVolume: Number(e.target.value) })}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>{isFa ? 'موسیقی منو' : 'Menu Music'}</span>
                <span className="font-mono-num">
                  {formatDigits(Math.round(save.audioSettings.menuMusicVolume * 100), save.language)}
                  {isFa ? '٪' : '%'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={save.audioSettings.menuMusicVolume}
                onChange={(e) => patchAudio({ menuMusicVolume: Number(e.target.value) })}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>{isFa ? 'موسیقی حین بازی' : 'Gameplay Music'}</span>
                <span className="font-mono-num">
                  {formatDigits(Math.round(save.audioSettings.gameplayMusicVolume * 100), save.language)}
                  {isFa ? '٪' : '%'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={save.audioSettings.gameplayMusicVolume}
                onChange={(e) => patchAudio({ gameplayMusicVolume: Number(e.target.value) })}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>{isFa ? 'افکت‌های صوتی' : 'Sound Effects'}</span>
                <span className="font-mono-num">
                  {formatDigits(Math.round(save.audioSettings.sfxVolume * 100), save.language)}
                  {isFa ? '٪' : '%'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={save.audioSettings.sfxVolume}
                onChange={(e) => patchAudio({ sfxVolume: Number(e.target.value) })}
                className="w-full"
              />
            </label>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {isFa ? 'سبک موسیقی' : 'Music Vibe'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-xs">
              {(
                [
                  { id: 'auto', en: 'Auto', fa: 'خودکار' },
                  { id: 'ambient', en: 'Chillwave', fa: 'آرام' },
                  { id: 'energetic', en: 'Arcade', fa: 'پرانرژی' },
                  { id: 'focus', en: 'Deep Focus', fa: 'تمرکز' },
                  { id: 'silent', en: 'Silent', fa: 'بی‌صدا' },
                ] as const
              ).map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => patchAudio({ musicTheme: theme.id })}
                  className={`min-h-[44px] py-2 px-2 rounded-xl border font-bold transition-colors ${
                    save.audioSettings.musicTheme === theme.id
                      ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {isFa ? theme.fa : theme.en}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Haptic & Shadow Preferences */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2">
            <div className="font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {isFa ? 'شدت ویبره لمسی' : 'Haptic Feedback'}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(['off', 'soft', 'medium', 'strong'] as HapticIntensity[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => onUpdate({ hapticIntensity: h })}
                  className={`min-h-[44px] py-2 rounded-xl border font-bold ${
                    save.hapticIntensity === h
                      ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                      : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {isFa ? HAPTIC_LABELS[h].fa : HAPTIC_LABELS[h].en}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {isFa ? 'زمان نمایش حافظه سایه' : 'Shadow Preview Speed'}
            </div>
            <select
              value={save.shadowPreviewOverrideMs ?? 'adaptive'}
              onChange={(e) =>
                onUpdate({
                  shadowPreviewOverrideMs:
                    e.target.value === 'adaptive' ? null : Number(e.target.value),
                })
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-semibold"
            >
              <option value="adaptive">
                {isFa ? 'تطبیقی هوشمند (پیشنهادی)' : 'Adaptive (Recommended)'}
              </option>
              <option value={3000}>
                {isFa ? `${formatDigits('3.0', 'fa')} ثانیه` : '3.0s'}
              </option>
              <option value={4500}>
                {isFa ? `${formatDigits('4.5', 'fa')} ثانیه` : '4.5s'}
              </option>
              <option value={6500}>
                {isFa ? `${formatDigits('6.5', 'fa')} ثانیه` : '6.5s'}
              </option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-slate-800 dark:text-slate-200">
          <label className="flex items-center gap-2 min-h-[40px]">
            <input
              type="checkbox"
              checked={save.shadowDisableModifiers}
              onChange={(e) => onUpdate({ shadowDisableModifiers: e.target.checked })}
            />
            <span>{isFa ? 'حذف مودیفایرهای اضافه در حافظه سایه' : 'Disable extra modifiers in Shadow Memory'}</span>
          </label>
          <label className="flex items-center gap-2 min-h-[40px]">
            <input
              type="checkbox"
              checked={save.disableAudioDualTask}
              onChange={(e) => onUpdate({ disableAudioDualTask: e.target.checked })}
            />
            <span>{isFa ? 'خاموش کردن اعلان صوتی چالش دوگانه' : 'Mute Dual-Task audio prompts'}</span>
          </label>
        </div>

        {/* Account Cloud Sync, Privacy Consent & App Info */}
        <div className="game-subcard p-4 space-y-3">
          <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Cloud className="w-4 h-4 text-cyan-600 dark:text-[#00FFD1]" />
            <span>
              {isFa
                ? 'حساب ابری، حریم خصوصی و اطلاعات برنامه'
                : 'Cloud Sync, Privacy & App Info'}
            </span>
          </div>

          <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 min-h-[44px] cursor-pointer">
            <span className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-cyan-600 dark:text-[#00FFD1] shrink-0" />
              <span>{copy.analyticsConsentLabel}</span>
            </span>
            <input
              type="checkbox"
              checked={save.analyticsConsent === true}
              onChange={(e) => onUpdate({ analyticsConsent: e.target.checked })}
            />
          </label>

          <div className="flex flex-wrap gap-2">
            {onOpenAccountSync && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccountSync();
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-cyan-500/50 bg-cyan-500/10 text-cyan-800 dark:text-[#00FFD1] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>{copy.accountSync}</span>
              </button>
            )}

            {onOpenAbout && (
              <button
                type="button"
                onClick={onOpenAbout}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Info className="w-3.5 h-3.5" />
                <span>{copy.aboutGame}</span>
              </button>
            )}

            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#2EF8A0]" />
                <span>{copy.privacyPolicy}</span>
              </button>
            )}
          </div>
        </div>

        {/* Local Storage Reset & Full Account Deletion */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-600 dark:text-slate-400">
              {isFa
                ? 'پیشرفت شما روی دستگاه ذخیره می‌شود و در صورت اتصال حساب با سرور همگام می‌گردد.'
                : 'Progress saves locally and optionally syncs with your cloud profile.'}
            </span>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-amber-500/50 text-amber-700 dark:text-amber-300 text-xs font-bold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isFa ? 'بازنشانی پیشرفت محلی' : 'Reset Local Data'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setConfirmReset(false);
                  }}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold"
                >
                  {isFa ? 'تأیید بازنشانی' : 'Confirm Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200"
                >
                  {isFa ? 'لغو' : 'Cancel'}
                </button>
              </div>
            )}
          </div>

          {onDeleteAccount && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/70">
              <span className="text-[11px] text-rose-700 dark:text-rose-400 font-semibold">
                {isFa
                  ? 'حذف دائمی پروفایل ابری و تمام رکوردهای ثبت‌شده'
                  : 'Permanently delete cloud profile and all local records'}
              </span>
              {!confirmDeleteAccount ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAccount(true)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-rose-500/55 text-rose-700 dark:text-rose-400 text-xs font-bold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{copy.deleteAccountLabel}</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteAccount(false);
                      void onDeleteAccount();
                    }}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
                  >
                    {isFa ? 'تأیید حذف کامل حساب' : 'Delete Everything'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAccount(false)}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
                  >
                    {isFa ? 'لغو' : 'Cancel'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                              2. MISSIONS MODAL                             */
/* -------------------------------------------------------------------------- */
export const MissionCenterModal: React.FC<{
  save: UserGameSave;
  onStartDaily: (mode: GameMode, options?: { tier?: DifficultyTier; seedCode?: string }) => void;
  onWatchRewardedAd?: (placement: RewardedAdPlacement) => void;
  onClose: () => void;
}> = ({ save, onStartDaily, onWatchRewardedAd, onClose }) => {
  const isFa = save.language === 'fa';
  const copy = getCopy(save.language);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-6 animate-stage-enter border-orange-500/45 dark:border-[#FF6A00]/45">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              {copy.missions} {isFa ? 'و' : '&'} {copy.dailyChallenge}
            </h2>
            <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2 mt-0.5 font-mono-num">
              <Flame className="w-3.5 h-3.5 text-orange-600 dark:text-[#FF6A00]" />
              <span>
                {isFa
                  ? `زنجیره روزانه: ${formatDigits(save.dailyChallenge.streak, save.language)} روز · شانس باقی‌مانده: ${formatDigits(save.dailyChallenge.attemptsRemaining, save.language)}/${formatDigits(5, save.language)}`
                  : `Daily Streak: ${save.dailyChallenge.streak}d · Attempts: ${save.dailyChallenge.attemptsRemaining}/5`}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-orange-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Optional Rewarded Ad for Extra Daily Attempt */}
        {onWatchRewardedAd && save.dailyChallenge.attemptsRemaining < 5 && (
          <button
            type="button"
            onClick={() => onWatchRewardedAd('extra_daily_attempt')}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-orange-500/60 bg-orange-500/12 text-orange-800 dark:text-[#FF6A00] text-xs font-black flex items-center justify-center gap-2 hover:bg-orange-500/20"
          >
            <Tv className="w-4 h-4 shrink-0" />
            <span>
              {isFa
                ? 'تماشای تبلیغ جایزه‌دار (+۱ شانس چالش روزانه)'
                : 'Watch Rewarded Ad (+1 Daily Challenge Attempt)'}
            </span>
          </button>
        )}

        {/* Daily Mode Quick Play */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {(
            [
              { mode: 'number_rush' as GameMode, done: save.dailyChallenge.completedRush },
              { mode: 'shadow_memory' as GameMode, done: save.dailyChallenge.completedShadow },
              {
                mode: 'sudden_death' as GameMode,
                done: Boolean(save.dailyChallenge.completedSuddenDeath),
              },
              { mode: 'color_pulse' as GameMode, done: save.dailyChallenge.completedColorPulse },
              { mode: 'rule_switch' as GameMode, done: save.dailyChallenge.completedRuleSwitch },
            ]
          ).map((item) => (
            <button
              key={item.mode}
              type="button"
              disabled={save.dailyChallenge.attemptsRemaining <= 0}
              onClick={() => onStartDaily(item.mode)}
              className="game-subcard p-3.5 text-left rtl:text-right hover:border-cyan-500 dark:hover:border-[#00FFD1] transition-colors disabled:opacity-45 min-h-[76px]"
            >
              <div className="flex items-center justify-between mb-1.5">
                <Play className="w-4 h-4 text-cyan-700 dark:text-[#00FFD1]" />
                {item.done && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#2EF8A0]" />
                )}
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                {copy.modes[item.mode].title}
              </div>
            </button>
          ))}
        </div>

        {/* Missions List */}
        <div className="space-y-3">
          {save.missions.map((m) => {
            const pct = Math.round((m.progress / Math.max(1, m.target)) * 100);
            return (
              <div key={m.id} className="game-subcard p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <div className="flex items-center gap-2 min-w-0">
                    {m.completed && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#2EF8A0] shrink-0" />
                    )}
                    <span className="truncate">{isFa ? m.titleFa : m.titleEn}</span>
                  </div>
                  <span className="font-mono-num text-xs text-cyan-700 dark:text-[#00FFD1] shrink-0">
                    +{formatDigits(m.xpReward, save.language)} XP · +
                    {formatDigits(m.hintReward, save.language)} {isFa ? 'راهنما' : 'Hint'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full ${
                        m.completed
                          ? 'bg-emerald-500 dark:bg-[#2EF8A0]'
                          : 'bg-cyan-600 dark:bg-[#01C4E7]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-xs font-bold text-slate-700 dark:text-slate-200">
                    {formatDigits(m.progress, save.language)}/{formatDigits(m.target, save.language)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                            3. ACHIEVEMENTS MODAL                           */
/* -------------------------------------------------------------------------- */
const MEDAL_LABELS_FA: Record<string, string> = {
  bronze: 'برنز',
  silver: 'نقره‌ای',
  gold: 'طلایی',
  platinum: 'پلاتینیوم',
  diamond: 'الماس',
};

function formatRewardUnlockLabel(reward: string, language: Language): string {
  if (language !== 'fa') return reward;
  const map: Record<string, string> = {
    'theme:matrix': 'تم ماتریکس',
    'theme:magenta': 'تم سرخابی نئون',
    'theme:gold': 'تم طلایی',
    'theme:vapor': 'تم ویپور ویو',
    'frame:circuit': 'قاب مدار',
    'frame:pulse': 'قاب پالس',
    'frame:diamond': 'قاب الماس',
    'frame:elite': 'قاب نخبگان',
    'accessory:visor': 'نشان ویزور',
    'accessory:halo': 'نشان هاله',
    'accessory:crown': 'تاج قهرمان',
    'bg:horizon': 'پس‌زمینه افق',
  };
  return map[reward] ?? reward;
}

export const AchievementsModal: React.FC<{
  save: UserGameSave;
  onClose: () => void;
}> = ({ save, onClose }) => {
  const isFa = save.language === 'fa';
  const copy = getCopy(save.language);
  const list = Object.values(save.achievements);
  const unlockedCount = list.filter((a) => a.unlocked).length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 animate-stage-enter border-pink-500/45 dark:border-[#F82D97]/45">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <h2 className="font-display text-lg sm:text-xl font-black text-slate-900 dark:text-white">
            {copy.achievements} ({formatDigits(unlockedCount, save.language)}/
            {formatDigits(list.length, save.language)})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-pink-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {list.map((a) => {
            const scopeLabel =
              a.modeScope === 'global'
                ? isFa
                  ? 'عمومی'
                  : 'Global'
                : copy.modes[a.modeScope].title;
            const medalLabel = isFa ? MEDAL_LABELS_FA[a.medalTier] ?? a.medalTier : a.medalTier;
            return (
              <div
                key={a.id}
                className={`game-subcard p-4 space-y-2 ${
                  a.unlocked
                    ? 'border-emerald-500/55 dark:border-[#2EF8A0]/55 bg-emerald-500/10'
                    : 'opacity-85'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase text-pink-700 dark:text-[#F82D97]">
                      {scopeLabel} · {medalLabel}
                    </div>
                    <div className="font-bold text-sm text-slate-900 dark:text-white">
                      {isFa ? a.titleFa : a.titleEn}
                    </div>
                  </div>
                  {a.unlocked ? (
                    <Trophy className="w-5 h-5 text-amber-500 dark:text-amber-300 shrink-0" />
                  ) : (
                    <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {isFa ? a.descFa : a.descEn}
                </p>
                <div className="flex items-center justify-between text-xs font-mono-num text-slate-600 dark:text-slate-400">
                  <span>
                    {formatDigits(a.progress, save.language)}/
                    {formatDigits(a.maxProgress, save.language)}
                  </span>
                  {a.rewardUnlock && (
                    <span className="text-cyan-700 dark:text-[#00FFD1] font-semibold">
                      {formatRewardUnlockLabel(a.rewardUnlock, save.language)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                            4. GAME SETUP MODAL                             */
/* -------------------------------------------------------------------------- */
export const GameSetupModal: React.FC<{
  mode: GameMode;
  save: UserGameSave;
  progressionConfig: ProgressionConfigData;
  onStart: (
    mode: GameMode,
    tier: DifficultyTier,
    levelId: number,
    playMode: DifficultyPlayMode
  ) => void;
  onWatchRewardedAd?: (placement: RewardedAdPlacement) => void;
  onOpenHelp?: (mode: GameMode) => void;
  onClose: () => void;
}> = ({
  mode,
  save,
  progressionConfig,
  onStart,
  onWatchRewardedAd,
  onOpenHelp,
  onClose,
}) => {
  const isFa = save.language === 'fa';
  const copy = getCopy(save.language);
  const adaptive = save.adaptiveState[mode];

  const [tier, setTier] = useState<DifficultyTier>(adaptive.recommendedTier);
  const playMode: DifficultyPlayMode = save.preferredPlayMode[mode] ?? 'adaptive';
  const maxUnlocked = save.unlockedLevels[mode][tier];
  const [selectedLevel, setSelectedLevel] = useState<number>(maxUnlocked);
  const [rangeIndex, setRangeIndex] = useState<number>(() =>
    getBracketIndexForStage(maxUnlocked)
  );

  const visibleLevels = getStagesInBracket(rangeIndex);
  const activeGroupStatus = evaluateGroupUnlock(
    rangeIndex,
    save.totalStars,
    save.profile.xp,
    progressionConfig
  );

  const selectedLp = save.levelProgress[getLevelKey(mode, tier, selectedLevel)];
  const selectedAccess = isStageAccessible({
    stageNumber: selectedLevel,
    maxSequentialUnlocked: maxUnlocked,
    totalStars: save.totalStars,
    totalXp: save.profile.xp,
    alreadyCompleted: Boolean(selectedLp?.completed),
    config: progressionConfig,
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 animate-stage-enter border-cyan-500/45 dark:border-[#01C4E7]/45">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate">
              {copy.modes[mode].title}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenHelp && (
              <button
                type="button"
                onClick={() => onOpenHelp(mode)}
                aria-label={copy.modeHelp}
                className="w-10 h-10 rounded-xl border border-cyan-500/45 bg-cyan-500/10 flex items-center justify-center text-cyan-700 dark:text-[#00FFD1]"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isFa ? 'بستن' : 'Close'}
              className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Speed & Hint Tokens Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs game-subcard px-3.5 py-2.5">
          <div className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
            <Gauge className="w-4 h-4 text-cyan-600 dark:text-[#00FFD1]" />
            <span>
              {copy.gameSpeedLabel}: {copy.speeds[save.gameSpeed]}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono-num font-bold text-amber-700 dark:text-amber-300">
              {isFa
                ? `توکن راهنما: ${formatDigits(save.hintTokens, save.language)}`
                : `Hint Tokens: ${save.hintTokens}`}
            </span>
            {onWatchRewardedAd && (
              <button
                type="button"
                onClick={() => onWatchRewardedAd('hint_tokens')}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-cyan-500/50 bg-cyan-500/12 text-cyan-800 dark:text-[#00FFD1] text-[11px] font-black inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                <span>{isFa ? '+۲ با تبلیغ' : '+2 Ad'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Tier Selection */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            {copy.selectTier}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['easy', 'medium', 'hard'] as DifficultyTier[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  const nextUnlocked = save.unlockedLevels[mode][t];
                  setTier(t);
                  setSelectedLevel(nextUnlocked);
                  setRangeIndex(getBracketIndexForStage(nextUnlocked));
                }}
                className={`min-h-[44px] py-2.5 rounded-xl border text-xs font-bold ${
                  tier === t
                    ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {copy.tiers[t]}
              </button>
            ))}
          </div>
        </div>

        {/* Unified 360-Stage 18x20 Group & Matrix Selector */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            <span>
              {isFa ? 'بسته‌های ۲۰ مرحله‌ای (۱ تا ۳۶۰)' : '20-Stage Groups (1–360)'}
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedLevel(maxUnlocked);
                setRangeIndex(getBracketIndexForStage(maxUnlocked));
              }}
              className="font-mono-num text-cyan-700 dark:text-[#00FFD1] hover:underline"
            >
              {isFa
                ? `پرش به آخرین مرحله باز: #${formatDigits(maxUnlocked, save.language)}`
                : `Jump to Latest Unlocked: #${maxUnlocked}`}
            </button>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 max-h-32 overflow-y-auto pr-1">
            {STAGE_BRACKETS.map((r) => {
              const gStatus = evaluateGroupUnlock(
                r.index,
                save.totalStars,
                save.profile.xp,
                progressionConfig
              );
              return (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => setRangeIndex(r.index)}
                  className={`min-h-[36px] py-1 px-1.5 rounded-xl border text-[11px] font-mono-num font-bold transition-colors inline-flex items-center justify-center gap-1 ${
                    rangeIndex === r.index
                      ? 'bg-cyan-600 dark:bg-[#00FFD1] border-cyan-600 dark:border-[#00FFD1] text-white dark:text-slate-950'
                      : gStatus.unlocked
                        ? 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-cyan-500'
                        : 'border-slate-300/70 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 text-slate-500'
                  }`}
                >
                  {!gStatus.unlocked && <Lock className="w-2.5 h-2.5 shrink-0 opacity-75" />}
                  <span>{formatDigits(r.label, save.language)}</span>
                </button>
              );
            })}
          </div>

          {/* Dual Star + XP Gate Banner for Locked 20-Stage Group */}
          {!activeGroupStatus.unlocked && (
            <div className="game-subcard p-3.5 border-amber-500/45 bg-amber-500/8 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 font-black text-amber-800 dark:text-amber-300">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  {isFa
                    ? `بسته مراحل ${formatDigits(activeGroupStatus.startStage, 'fa')}–${formatDigits(activeGroupStatus.endStage, 'fa')} قفل است`
                    : `Stages ${activeGroupStatus.startStage}–${activeGroupStatus.endStage} Locked`}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="flex justify-between font-mono-num text-[11px] font-bold">
                    <span className="text-amber-700 dark:text-amber-300">
                      ★ {formatDigits(save.totalStars, save.language)} /{' '}
                      {formatDigits(activeGroupStatus.requiredStars, save.language)}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {activeGroupStatus.missingStars > 0
                        ? isFa
                          ? `${formatDigits(activeGroupStatus.missingStars, 'fa')} ستاره مانده`
                          : `${activeGroupStatus.missingStars} stars left`
                        : isFa
                          ? 'تکمیل ✓'
                          : 'Met ✓'}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-500"
                      style={{ width: `${activeGroupStatus.starProgressPct}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between font-mono-num text-[11px] font-bold">
                    <span className="text-cyan-700 dark:text-[#00FFD1]">
                      XP {formatNumber(save.profile.xp, save.language)} /{' '}
                      {formatNumber(activeGroupStatus.requiredXp, save.language)}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {activeGroupStatus.missingXp > 0
                        ? isFa
                          ? `${formatNumber(activeGroupStatus.missingXp, 'fa')} XP مانده`
                          : `${activeGroupStatus.missingXp} XP left`
                        : isFa
                          ? 'تکمیل ✓'
                          : 'Met ✓'}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-cyan-500 dark:bg-[#00FFD1]"
                      style={{ width: `${activeGroupStatus.xpProgressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 max-h-52 overflow-y-auto p-1">
            {visibleLevels.map((lvl) => {
              const lp = save.levelProgress[getLevelKey(mode, tier, lvl)];
              const access = isStageAccessible({
                stageNumber: lvl,
                maxSequentialUnlocked: maxUnlocked,
                totalStars: save.totalStars,
                totalXp: save.profile.xp,
                alreadyCompleted: Boolean(lp?.completed),
                config: progressionConfig,
              });
              const unlocked = access.accessible;
              const isFrontier = lvl === maxUnlocked;

              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => setSelectedLevel(lvl)}
                  className={`min-h-[46px] py-1.5 rounded-xl border font-mono-num text-xs font-bold flex flex-col items-center justify-center gap-0.5 ${
                    !unlocked
                      ? 'opacity-40 cursor-not-allowed border-slate-300 dark:border-slate-800 text-slate-500'
                      : selectedLevel === lvl
                        ? 'border-cyan-600 dark:border-[#00FFD1] bg-cyan-500/18 text-cyan-800 dark:text-[#00FFD1]'
                        : isFrontier
                          ? 'border-cyan-500/60 dark:border-[#00FFD1]/60 text-slate-900 dark:text-white'
                          : 'border-slate-300 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span>{formatDigits(lvl, save.language)}</span>
                  {!unlocked ? (
                    <Lock className="w-2.5 h-2.5 opacity-70" />
                  ) : lp && lp.stars > 0 ? (
                    <span className="inline-flex items-center text-[10px] text-amber-600 dark:text-amber-300">
                      <Star className="w-2.5 h-2.5 fill-current" />
                      {formatDigits(lp.stars, save.language)}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={!selectedAccess.accessible}
          onClick={() => onStart(mode, tier, selectedLevel, playMode)}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#7c3aed] dark:from-[#00FFD1] dark:to-[#01C4E7] text-white dark:text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 min-h-[48px] disabled:opacity-45"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>
            {copy.playNow} · #{formatDigits(selectedLevel, save.language)}
          </span>
        </button>
      </div>
    </div>
  );
};

