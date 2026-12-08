import { DifficultyTier, GameMode, GridLayoutShape } from '../../types/game';
import {
  encodeChallengeSeed,
  hashString,
} from '../challenge-generation/challengeGenerator';

export interface DynamicChallengeHighlight {
  id: string;
  date: string;
  mode: GameMode;
  tier: DifficultyTier;
  layoutShape: GridLayoutShape;
  seedCode: string;
  titleEn: string;
  titleFa: string;
  twistEn: string;
  twistFa: string;
  focusTipEn: string;
  focusTipFa: string;
  source: 'edge_ai' | 'edge_fallback' | 'local_fallback';
}

interface DailyThemeTemplate {
  mode: GameMode;
  tier: DifficultyTier;
  layoutShape: GridLayoutShape;
  titleEn: string;
  titleFa: string;
  twistEn: string;
  twistFa: string;
  focusTipEn: string;
  focusTipFa: string;
}

const DAILY_SPOTLIGHT_POOL: readonly DailyThemeTemplate[] = [
  {
    mode: 'number_rush',
    tier: 'medium',
    layoutShape: 'spiral',
    titleEn: 'Solar Spiral Sprint',
    titleFa: 'شتاب مارپیچ خورشیدی',
    twistEn: 'Follow the golden spiral inward without breaking tap rhythm.',
    twistFa: 'مسیر مارپیچ را با ریتم ثابت و بدون خطا دنبال کنید.',
    focusTipEn: 'Scan pairs ahead (next 2 numbers) to boost combo multiplier cleanly.',
    focusTipFa: 'دو عدد بعدی را همزمان زیر نظر بگیرید تا کمبو پیوسته بماند.',
  },
  {
    mode: 'shadow_memory',
    tier: 'medium',
    layoutShape: 'diamond',
    titleEn: 'Echo Lattice Recall',
    titleFa: 'یادآوری شبکه الماس',
    twistEn: 'Group numbers into visual triangles before tiles cloak into stealth.',
    twistFa: 'پیش از پنهان‌شدن کاشی‌ها، اعداد را در گروه‌های سه‌تایی بخاطر بسپارید.',
    focusTipEn: 'Pause briefly during preview and anchor numbers to corners.',
    focusTipFa: 'در زمان پیش‌نمایش، گوشه‌های شبکه را به عنوان نشانه ذهنی انتخاب کنید.',
  },
  {
    mode: 'sudden_death',
    tier: 'medium',
    layoutShape: 'vortex',
    titleEn: 'Pulse Fuse Protocol',
    titleFa: 'پروتکل فیوز پالس',
    twistEn: 'Stay calm against the 3.0s fuse — steady accuracy beats panic taps.',
    twistFa: 'در برابر مهلت ۳ ثانیه‌ای خونسرد بمانید؛ دقت بالا از عجله سریع‌تر است.',
    focusTipEn: 'Keep eyes centered between taps so the next target stands out faster.',
    focusTipFa: 'نگاه خود را در مرکز صفحه نگه دارید تا عدد بعدی سریع‌تر دیده شود.',
  },
  {
    mode: 'color_pulse',
    tier: 'medium',
    layoutShape: 'honeycomb',
    titleEn: 'Polarity Prism Shift',
    titleFa: 'تغییر قطب منشور',
    twistEn: 'Track Even (Blue) and Odd (Red) waves smoothly across honeycomb cells.',
    twistFa: 'موج اعداد زوج (آبی) و فرد (قرمز) را روی شبکه لانه‌زنبوری دنبال کنید.',
    focusTipEn: 'Read the rule banner color cue once, then sweep adjacent cells.',
    focusTipFa: 'ابتدا نشانه رنگ نوار قانون را ببینید و سپس خانه‌های مجاور را پاک کنید.',
  },
  {
    mode: 'rule_switch',
    tier: 'medium',
    layoutShape: 'hourglass',
    titleEn: 'Adaptive Shape Logic',
    titleFa: 'منطق تغییر شکل هوشمند',
    twistEn: 'Anticipate shape, range, and parity transitions mid-stage.',
    twistFa: 'برای تغییر لحظه‌ای شکل، بازه و زوج/فرد در میانه مرحله آماده باشید.',
    focusTipEn: 'Take a 0.3s beat after each RULE SHIFT sound before your next tap.',
    focusTipFa: 'پس از صدای تغییر قانون، یک لحظه مکث کوتاه از خطای تبدیل جلوگیری می‌کند.',
  },
  {
    mode: 'number_rush',
    tier: 'hard',
    layoutShape: 'star',
    titleEn: 'Nova Constellation Trial',
    titleFa: 'آزمون صورت فلکی نوا',
    twistEn: 'Trace wide radial jumps across outer star clusters with zero misses.',
    twistFa: 'پرش‌های شعاعی بین بازوهای ستاره‌ای را بدون خطا دنبال کنید.',
    focusTipEn: 'Use Focus Mode anytime if you prefer a calm high-contrast board.',
    focusTipFa: 'هر زمان نیاز داشتید برای وضوح بیشتر حالت آرام را فعال کنید.',
  },
] as const;

export function sanitizeGeneratedCopy(raw: unknown, maxLen = 110): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[<>`]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function generateFallbackDynamicContent(
  dateStr: string,
  preferredMode?: GameMode,
  source: DynamicChallengeHighlight['source'] = 'edge_fallback'
): DynamicChallengeHighlight {
  const safeDate =
    /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? dateStr
      : new Date().toISOString().split('T')[0];

  const pool = preferredMode
    ? DAILY_SPOTLIGHT_POOL.filter((item) => item.mode === preferredMode)
    : DAILY_SPOTLIGHT_POOL;
  const activePool = pool.length > 0 ? pool : DAILY_SPOTLIGHT_POOL;

  const hash = hashString(`${safeDate}-${preferredMode ?? 'daily'}`);
  const picked = activePool[hash % activePool.length];
  const seedNonce = 1000 + (hash % 8999);

  return {
    id: `daily-${safeDate}-${picked.mode}`,
    date: safeDate,
    mode: picked.mode,
    tier: picked.tier,
    layoutShape: picked.layoutShape,
    seedCode: encodeChallengeSeed({
      mode: picked.mode,
      tier: picked.tier,
      layoutShape: picked.layoutShape,
      seedNonce,
    }),
    titleEn: picked.titleEn,
    titleFa: picked.titleFa,
    twistEn: picked.twistEn,
    twistFa: picked.twistFa,
    focusTipEn: picked.focusTipEn,
    focusTipFa: picked.focusTipFa,
    source,
  };
}
