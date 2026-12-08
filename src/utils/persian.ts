import { Language } from '../types/game';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatDigits(input: string | number, language: Language): string {
  return language === 'fa' ? toPersianDigits(input) : String(input);
}

export function formatNumber(
  value: number,
  language: Language,
  maximumFractionDigits = 0
): string {
  const safe = Number.isFinite(value) ? value : 0;
  try {
    return new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US', {
      maximumFractionDigits,
    }).format(safe);
  } catch {
    const fixed = maximumFractionDigits > 0 ? safe.toFixed(maximumFractionDigits) : Math.round(safe).toString();
    return formatDigits(fixed, language);
  }
}

export function formatSeconds(
  ms: number,
  language: Language,
  decimals = 2
): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const secs = (safeMs / 1000).toFixed(decimals);
  return language === 'fa' ? `${toPersianDigits(secs)} ثانیه` : `${secs}s`;
}

export function formatShortSeconds(
  ms: number,
  language: Language,
  decimals = 2
): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const secs = (safeMs / 1000).toFixed(decimals);
  return language === 'fa' ? `${toPersianDigits(secs)} ث` : `${secs}s`;
}

export function formatDurationClock(ms: number, language: Language): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalTenths = Math.floor(safeMs / 100);
  const tenths = totalTenths % 10;
  const totalSecs = Math.floor(totalTenths / 10);
  const secs = totalSecs % 60;
  const mins = Math.floor(totalSecs / 60);
  const raw = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  return language === 'fa' ? toPersianDigits(raw) : `${raw}s`;
}

export function formatPlaytime(ms: number, language: Language): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalMinutes = Math.floor(safeMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (language === 'fa') {
    if (hours > 0) {
      return `${toPersianDigits(hours)} ساعت و ${toPersianDigits(mins)} دقیقه`;
    }
    return `${toPersianDigits(totalMinutes)} دقیقه`;
  }
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  return `${totalMinutes}m`;
}

export function formatLocalDate(
  dateInput: string | number | Date,
  language: Language
): string {
  try {
    const dt =
      typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
        ? new Date(`${dateInput}T12:00:00`)
        : new Date(dateInput);
    if (Number.isNaN(dt.getTime())) {
      return formatDigits(String(dateInput), language);
    }
    if (language === 'fa') {
      return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(dt);
    }
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(dt);
  } catch {
    return formatDigits(String(dateInput), language);
  }
}
