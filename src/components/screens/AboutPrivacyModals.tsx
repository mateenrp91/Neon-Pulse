import React, { useState } from 'react';
import {
  Cloud,
  Info,
  Mail,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Language } from '../../types/game';
import { getCopy } from '../../utils/i18n';
import { formatDigits } from '../../utils/persian';

export const AboutGameModal: React.FC<{
  language: Language;
  onClose: () => void;
}> = ({ language, onClose }) => {
  const isFa = language === 'fa';
  const copy = getCopy(language);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 animate-stage-enter border-cyan-500/45 dark:border-[#00FFD1]/45">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Info className="w-5 h-5 text-cyan-600 dark:text-[#00FFD1]" />
            <h2 className="font-display text-lg font-black text-slate-900 dark:text-white">{copy.aboutGame}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label={isFa ? 'بستن' : 'Close'} className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          <div className="game-subcard p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img src="/nomora-logo.webp" alt="Nomora" className="w-14 h-14 rounded-xl object-contain bg-slate-950" />
              <div>
                <div className="font-display font-black text-xl tracking-wide text-slate-900 dark:text-white">{isFa ? 'نومورا' : 'NOMORA'}</div>
                <div className="text-xs text-slate-600 dark:text-slate-400">{isFa ? 'بازی تمرکز، حافظه و واکنش' : 'Focus, Memory & Reflex Arcade'}</div>
              </div>
            </div>
            <div className="font-mono-num text-xs font-black text-cyan-700 dark:text-[#00FFD1] shrink-0">{isFa ? `نسخه ${formatDigits('1.0.0', 'fa')}` : 'v1.0.0'}</div>
          </div>

          <p>{isFa
            ? 'نومورا یک تجربه آرکید تک‌نفره برای تمرین توجه، حافظه کاری، سرعت پردازش و واکنش دقیق است. پنج سبک بازی متفاوت، بازیکن را با چالش‌هایی کوتاه و متنوع روبه‌رو می‌کند؛ از پیدا کردن ترتیب اعداد و به‌خاطر سپردن جایگاه‌ها تا تشخیص الگوها و سازگاری با تغییر قوانین.'
            : 'Nomora is a single-player arcade experience built around attention, working memory, processing speed and accurate responses. Five distinct game modes offer short, varied challenges—from number sequencing and spatial recall to pattern recognition and adapting to changing rules.'}</p>

          <div className="game-subcard p-4 space-y-2">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><Sparkles className="w-4 h-4 text-cyan-600 dark:text-[#00FFD1]" /><span>{isFa ? 'در نومورا چه چیزی تمرین می‌شود؟' : 'What can you practise?'}</span></div>
            <ul className="space-y-1.5 list-disc list-inside text-xs text-slate-700 dark:text-slate-300">
              <li>{isFa ? 'توجه انتخابی و اسکن دیداری برای پیدا کردن هدف در میان محرک‌ها' : 'Selective attention and visual scanning to find targets among distractions.'}</li>
              <li>{isFa ? 'حافظه کاری و یادآوری ترتیب یا جایگاه اعداد' : 'Working memory and recall of number sequences or positions.'}</li>
              <li>{isFa ? 'کنترل پاسخ، انعطاف‌پذیری شناختی و سازگاری با تغییر قانون' : 'Response control, cognitive flexibility and adapting to rule changes.'}</li>
              <li>{isFa ? 'پیشرفت مرحله‌ای با XP، سطح‌ها، رکوردها و آمار عملکرد' : 'Progress tracking through XP, levels, records and performance stats.'}</li>
            </ul>
          </div>

          <div className="game-subcard p-4 space-y-2">
            <div className="font-bold text-slate-900 dark:text-white">{isFa ? 'نومورا و ADHD' : 'Nomora and ADHD'}</div>
            <p>{isFa
              ? 'تمرین‌های کوتاه نومورا ممکن است برای برخی افراد دارای ADHD به‌عنوان فعالیت مکمل و بازی‌محور جهت تمرین توجه و حافظه کاری مفید باشند. تجربه و نتیجه برای هر فرد متفاوت است. نومورا ابزار تشخیص، درمان یا جایگزین توصیه متخصص نیست.'
              : 'Nomora’s short, game-based activities may serve as a supplementary way for some people with ADHD to practise attention and working memory. Individual experiences vary. Nomora is not a diagnostic or treatment tool and does not replace professional care.'}</p>
          </div>

          <div className="game-subcard p-4 space-y-2">
            <div className="font-bold text-slate-900 dark:text-white">{isFa ? 'طراحی برای تجربه بهتر' : 'Designed for a better experience'}</div>
            <p>{isFa
              ? 'می‌توانید سرعت و ریتم بازی را متناسب با ترجیح خود تنظیم کنید، در حالت تمرینی بدون فشار بازی کنید و با فعال‌کردن تنظیمات تمرکز، جلوه‌های حرکتی را کاهش دهید. بازی برای استفاده کوتاه و مرحله‌ای طراحی شده است؛ هر زمان که خواستید استراحت کنید.'
              : 'Adjust the pace to your preference, use Practice mode without pressure, and reduce motion with Focus settings. Nomora is designed for short sessions—take a break whenever you need one.'}</p>
          </div>

          <div className="game-subcard p-4 space-y-1.5 text-xs">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2"><Mail className="w-4 h-4 text-pink-600 dark:text-[#F82D97]" /><span>{isFa ? 'توسعه‌دهنده و پشتیبانی' : 'Developer & Support'}</span></div>
            <p className="text-slate-600 dark:text-slate-300">{isFa ? 'در صورت هر گونه پیشنهاد و انتقاد با ایمیل زیر پیام بدید. ساخته شده توسط کایروگیم (متین).' : 'For any suggestions or feedback, email us below. Made by KairoGame (Matin).'}</p>
            <a href="mailto:kairoos.ir@gmail.com" className="text-cyan-700 dark:text-[#00FFD1] underline break-all">kairoos.ir@gmail.com</a>
          </div>
        </div>

        <button type="button" onClick={onClose} className="w-full min-h-[44px] py-2.5 rounded-xl bg-cyan-600 dark:bg-[#00FFD1] text-white dark:text-slate-950 font-display text-sm font-black">{isFa ? 'بستن' : 'Close'}</button>
      </div>
    </div>
  );
};

export const PrivacyPolicyModal: React.FC<{
  language: Language;
  analyticsConsent?: boolean | null;
  onToggleAnalyticsConsent?: (enabled: boolean) => void;
  onDeleteAccount?: () => Promise<void> | void;
  onClose: () => void;
}> = ({
  language,
  analyticsConsent = false,
  onToggleAnalyticsConsent,
  onDeleteAccount,
  onClose,
}) => {
  const isFa = language === 'fa';
  const copy = getCopy(language);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 animate-stage-enter border-emerald-500/45 dark:border-[#2EF8A0]/45">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-[#2EF8A0]" />
            <h2 className="font-display text-lg font-black text-slate-900 dark:text-white">
              {copy.privacyPolicy}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          <div className="game-subcard p-4 space-y-1.5">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Cloud className="w-4 h-4 text-cyan-600 dark:text-[#00FFD1]" />
              <span>
                {isFa
                  ? 'شناسه ناشناس بازیکن و همگام‌سازی اختیاری ابری'
                  : 'Anonymous Player ID & Optional Cloud Sync'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isFa
                ? 'پروفایل شما با یک شناسه یکتای ناشناس (UUID) ساخته می‌شود تا بتوانید بدون نیاز به ثبت‌نام بازی کنید. در صورت تمایل، می‌توانید پیشرفت خود را با ورود اختیاری حساب گوگل همگام‌سازی کنید تا اطلاعات شما هنگام تغییر دستگاه حفظ شود.'
                : 'Your profile uses a random anonymous UUID so you can play immediately without registration. Optionally link your Google account via native Google Sign-In to sync progress across devices.'}
            </p>
          </div>

          <div className="game-subcard p-4 space-y-1.5">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-600 dark:text-[#2EF8A0]" />
              <span>
                {isFa
                  ? 'آمار ناشناس عملکرد (صرفاً با رضایت شما) و رتبه‌بندی هفتگی'
                  : 'Opt-In Anonymous Telemetry & Weekly Rankings'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isFa
                ? 'برنامه هیچ دسترسی به مخاطبین، موقعیت مکانی، پیامک، دوربین یا شناسه‌های سخت‌افزاری گوشی ندارد. ارسال آمار ناشناس گیم‌پلی به‌صورت پیش‌فرض غیرفعال است و تنها در صورت تأیید صریح شما فعال می‌شود؛ داده‌ها فاقد اطلاعات هویتی هستند.'
                : 'The app never accesses contacts, location, camera, SMS, or hardware IMEI. Anonymous gameplay telemetry is disabled by default until you explicitly opt in, and never includes personal identifiers.'}
            </p>
          </div>

          <div className="game-subcard p-4 space-y-1.5">
            <div className="font-bold text-slate-900 dark:text-white">
              {isFa ? 'تبلیغات جایزه‌دار غیرشخصی‌سازی‌شده' : 'Non-Personalized Rewarded Ads'}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isFa
                ? 'تبلیغات فقط با انتخاب آگاهانه شما نمایش داده می‌شوند (برای ادامه مرحله پس از شکست یا دریافت ۵۰ پالس پوینت در پایان مرحله) و بدون ردیابی تبلیغاتی شخصی عمل می‌کنند.'
                : 'Ads appear strictly on user tap (either to continue a failed stage or earn +50 Pulse Points on victory) with non-personalized privacy flags.'}
            </p>
          </div>

          {onToggleAnalyticsConsent && (
            <label className="game-subcard p-3.5 flex items-center justify-between gap-3 text-xs font-bold cursor-pointer">
              <span className="text-slate-800 dark:text-slate-100">
                {isFa
                  ? 'ارسال آمار ناشناس گیم‌پلی برای بهبود مراحل'
                  : 'Share anonymous gameplay analytics to improve stages'}
              </span>
              <input
                type="checkbox"
                checked={analyticsConsent === true}
                onChange={(e) => onToggleAnalyticsConsent(e.target.checked)}
              />
            </label>
          )}

          {onDeleteAccount && (
            <div className="game-subcard p-3.5 border-rose-500/40 space-y-2">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-rose-500/50 text-rose-700 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{copy.deleteAccountLabel}</span>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDelete(false);
                      void onDeleteAccount();
                    }}
                    className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-black"
                  >
                    {isFa ? 'تأیید حذف دائمی حساب و داده‌ها' : 'Confirm Permanent Deletion'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
                  >
                    {isFa ? 'انصراف' : 'Cancel'}
                  </button>
                </div>
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isFa
              ? 'پرسش‌های حریم خصوصی و درخواست حذف اطلاعات: support@neonpulse.ir'
              : 'Privacy inquiries: support@neonpulse.ir'}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 rounded-xl bg-emerald-600 dark:bg-[#2EF8A0] text-white dark:text-slate-950 font-display text-sm font-black"
        >
          {isFa ? 'متوجه شدم' : 'Understood'}
        </button>
      </div>
    </div>
  );
};
