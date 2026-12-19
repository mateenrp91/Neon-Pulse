import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { Language } from '../../types/game';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ language: Language }> = ({ language }) => {
  const { isInstallable, isInstalled, isIOS, isNative, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const isFa = language === 'fa';

  // Hide inside native Android/iOS Capacitor apps or when already installed as standalone PWA
  if (isNative || isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-cyan-500/50 bg-cyan-500/12 text-cyan-800 dark:text-[#00FFD1] text-xs font-bold hover:bg-cyan-500/20 transition-colors"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{isFa ? 'نصب اپلیکیشن (PWA)' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-cyan-500/50 bg-cyan-500/12 text-cyan-800 dark:text-[#00FFD1] text-xs font-bold hover:bg-cyan-500/20 transition-colors"
        >
          <Share className="w-3.5 h-3.5 shrink-0" />
          <span>{isFa ? 'نصب روی iOS' : 'Install on iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="game-panel w-full max-w-sm p-5 space-y-4 border-cyan-500/45">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
                <h3 className="font-display text-base font-black text-slate-900 dark:text-white">
                  {isFa ? 'نصب نومورا روی آیفون و آیپد' : 'Install Nomora on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={isFa ? 'بستن' : 'Close'}
                  className="w-9 h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs leading-6 text-slate-700 dark:text-slate-200 space-y-2 list-decimal list-inside">
                <li>
                  {isFa
                    ? 'در نوار مرورگر Safari دکمه اشتراک‌گذاری (Share) را لمس کنید.'
                    : 'Tap the Share button in the Safari toolbar.'}
                </li>
                <li>
                  {isFa
                    ? 'گزینه Add to Home Screen (افزودن به صفحه اصلی) را انتخاب کنید.'
                    : 'Scroll down and tap Add to Home Screen.'}
                </li>
                <li>
                  {isFa
                    ? 'برای تکمیل نصب دکمه Add را بزنید.'
                    : 'Tap Add to launch Nomora in standalone mode.'}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {isFa ? 'متوجه شدم' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
