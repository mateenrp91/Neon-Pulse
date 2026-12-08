import React, { useState } from 'react';
import { Award, Info, Play, Settings, ShieldCheck, Star, Volume2, VolumeX, Zap } from 'lucide-react';
import { UserGameSave } from '../../types/game';
import { getCopy } from '../../utils/i18n';
import { formatDigits, formatNumber } from '../../utils/persian';
import { getLevelFromXp } from '../../engines/progression/progressionEngine';
import { soundEngine } from '../../engines/audio/soundEngine';

import neonIconArt from '../../assets/images/neon_pulse_icon_1796394299681.jpg';
import neonSplashArt from '../../assets/images/neon_pulse_splash_1796394300057.jpg';

interface StartScreenProps {
  save: UserGameSave;
  onEnterGame: () => void;
  onQuickContinue: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
  onOpenPrivacy: () => void;
  onToggleMute: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  save,
  onEnterGame,
  onQuickContinue,
  onOpenSettings,
  onOpenAbout,
  onOpenPrivacy,
  onToggleMute,
}) => {
  const isFa = save.language === 'fa';
  const copy = getCopy(save.language);
  const xpInfo = getLevelFromXp(save.profile.xp);
  const [heroArtFailed, setHeroArtFailed] = useState(false);
  const [iconArtFailed, setIconArtFailed] = useState(false);

  const isReturning = save.totalGamesPlayed > 0;
  const isMuted = save.audioSettings.muted || !save.audioSettings.enabled;

  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center justify-between px-4 sm:px-6 pt-safe pb-safe py-5 relative overflow-hidden">
      {/* Top Quick Controls Bar */}
      <header className="w-full max-w-md flex items-center justify-between gap-2 z-10">
        <button
          type="button"
          onClick={() => {
            soundEngine.unlockFromGesture();
            onToggleMute();
          }}
          aria-label={isMuted ? (isFa ? 'روشن کردن صدا' : 'Unmute') : isFa ? 'بی‌صدا' : 'Mute'}
          className="game-panel min-h-[44px] px-3.5 flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-[#00FFD1]"
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4 text-rose-500" />
          ) : (
            <Volume2 className="w-4 h-4 text-cyan-600 dark:text-[#00FFD1]" />
          )}
          <span>{isMuted ? (isFa ? 'بی‌صدا' : 'Muted') : isFa ? 'صدا' : 'Audio'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.unlockFromGesture();
            soundEngine.playNav();
            onOpenSettings();
          }}
          className="game-panel min-h-[44px] px-3.5 flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-white"
        >
          <Settings className="w-4 h-4 text-cyan-600 dark:text-[#00FFD1]" />
          <span>{copy.settings}</span>
        </button>
      </header>

      {/* Center Neon Hero Showcase */}
      <main className="w-full max-w-md flex-1 flex flex-col items-center justify-center gap-5 py-4 z-10">
        <div className="game-panel w-full p-5 sm:p-6 text-center space-y-5 relative overflow-hidden border-cyan-500/45 dark:border-[#00FFD1]/45">
          {!heroArtFailed ? (
            <img
              src={neonSplashArt}
              alt=""
              aria-hidden="true"
              onError={() => setHeroArtFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-20 dark:opacity-35 pointer-events-none"
              draggable={false}
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-br from-cyan-950 via-slate-950 to-fuchsia-950 opacity-30 pointer-events-none"
            />
          )}

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-white/75 via-white/88 to-white/96 dark:from-[#040816]/60 dark:via-[#060b1c]/82 dark:to-[#040814]/95 pointer-events-none"
          />

          <div className="relative z-10 space-y-4">
            {/* Emblem */}
            <div className="mx-auto w-24 h-24 rounded-3xl border-2 border-cyan-500/65 dark:border-[#00FFD1]/75 p-1 bg-slate-950 shadow-[0_0_28px_rgba(0,255,209,0.28)] overflow-hidden flex items-center justify-center">
              {!iconArtFailed ? (
                <img
                  src={neonIconArt}
                  alt={copy.appTitle}
                  onError={() => setIconArtFailed(true)}
                  className="w-full h-full object-cover rounded-2xl"
                  draggable={false}
                />
              ) : (
                <Zap className="w-11 h-11 text-[#00FFD1]" />
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold tracking-wider text-pink-700 dark:text-[#F82D97]">
                {isFa ? 'نسخه آفلاین تک‌نفره اندروید' : 'Offline Single-Player Arcade'}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                {copy.appTitle}
              </h1>
              <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                {copy.appSubtitle}
              </p>
            </div>

            {isReturning && (
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200 dark:border-slate-800/80 text-center">
                <div>
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    {isFa ? 'سطح' : 'Level'}
                  </div>
                  <div className="font-mono-num text-base font-black text-cyan-700 dark:text-[#00FFD1]">
                    {formatDigits(xpInfo.level, save.language)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    {isFa ? 'ستاره‌ها' : 'Stars'}
                  </div>
                  <div className="font-mono-num text-base font-black text-amber-600 dark:text-amber-300 inline-flex items-center justify-center gap-0.5">
                    <span>{formatDigits(save.totalStars, save.language)}</span>
                    <Star className="w-3.5 h-3.5 fill-current" />
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    {isFa ? 'بهترین امتیاز' : 'Best Score'}
                  </div>
                  <div className="font-mono-num text-base font-black text-slate-900 dark:text-white">
                    {formatNumber(save.highScore, save.language)}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlockFromGesture();
                  soundEngine.playButtonClick();
                  onEnterGame();
                }}
                className="relative overflow-hidden arcade-cta-sheen w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-[#0284c7] to-[#7c3aed] dark:from-[#00FFD1] dark:to-[#01C4E7] text-white dark:text-slate-950 font-display text-base font-black flex items-center justify-center gap-2 shadow-lg dark:shadow-[0_0_26px_rgba(0,255,209,0.35)] hover:brightness-110 active:scale-[0.98] transition-all"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {isReturning
                    ? isFa
                      ? 'ورود به منوی اصلی'
                      : 'Enter Main Menu'
                    : copy.startScreenCta}
                </span>
              </button>

              {isReturning && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlockFromGesture();
                    soundEngine.playButtonClick();
                    onQuickContinue();
                  }}
                  className="w-full min-h-[46px] rounded-xl border border-cyan-500/60 dark:border-[#00FFD1]/55 bg-cyan-500/10 text-cyan-800 dark:text-[#00FFD1] font-display text-xs sm:text-sm font-black flex items-center justify-center gap-2"
                >
                  <Award className="w-4 h-4" />
                  <span>{copy.continuePlaying}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Legal & About Links */}
      <footer className="w-full max-w-md flex items-center justify-center gap-4 text-xs font-bold z-10">
        <button
          type="button"
          onClick={() => {
            soundEngine.playNav();
            onOpenAbout();
          }}
          className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-cyan-700 dark:hover:text-[#00FFD1]"
        >
          <Info className="w-4 h-4" />
          <span>{copy.aboutGame}</span>
        </button>
        <span className="text-slate-400" aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => {
            soundEngine.playNav();
            onOpenPrivacy();
          }}
          className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-cyan-700 dark:hover:text-[#00FFD1]"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>{copy.privacyPolicy}</span>
        </button>
      </footer>
    </div>
  );
};
