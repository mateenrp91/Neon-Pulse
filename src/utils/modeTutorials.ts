import { GameMode } from '../types/game';

export interface ModeTutorialStep {
  titleFa: string;
  titleEn: string;
  bodyFa: string;
  bodyEn: string;
}

export interface ModeTutorialSpec {
  mode: GameMode;
  headlineFa: string;
  headlineEn: string;
  objectiveFa: string;
  objectiveEn: string;
  winConditionFa: string;
  winConditionEn: string;
  failConditionFa: string;
  failConditionEn: string;
  scoringTipFa: string;
  scoringTipEn: string;
  steps: ModeTutorialStep[];
}

export const MODE_TUTORIALS: Record<GameMode, ModeTutorialSpec> = {
  number_rush: {
    mode: 'number_rush',
    headlineFa: 'آموزش شتاب اعداد نئون',
    headlineEn: 'Neon Number Rush Guide',
    objectiveFa: 'اعداد روی صفحه را با سرعت و دقت به ترتیب صعودی (یا نزولی در مراحل معکوس) لمس کنید.',
    objectiveEn: 'Tap every number tile in exact ascending order (or descending in Reverse stages).',
    winConditionFa: 'پاک‌سازی کامل تمام کاشی‌های مرحله پیش از اتمام زمان محدود (در مراحل زمان‌دار).',
    winConditionEn: 'Clear all tiles on the arena before any stage timer expires.',
    failConditionFa: 'تمام شدن زمان مرحله در سطوح زمان‌دار یا اشتباهات پیاپی که سرعت را کاهش دهد.',
    failConditionEn: 'Running out of time on timed stages. Wrong taps add a +1.5s time penalty.',
    scoringTipFa: 'دقت بالای ۹۰٪ و زنجیره کمبوی بدون خطا، شانس دریافت ۳ ستاره و امتیاز هفتگی بالا را تضمین می‌کند.',
    scoringTipEn: 'Keep accuracy above 90% and build uninterrupted combos for 3 stars and higher weekly scores.',
    steps: [
      {
        titleFa: 'عدد هدف را در بالای صفحه دنبال کنید',
        titleEn: 'Watch the Next Target Badge',
        bodyFa: 'همیشه عدد بعدی مورد نیاز در کادر «هدف» بالای صفحه نمایش داده می‌شود.',
        bodyEn: 'The FIND badge at the top always highlights the next required number.',
      },
      {
        titleFa: 'الگوهای ۱۲گانه و حرکت کاشی‌ها',
        titleEn: '12 Geometric Layouts & Motion',
        bodyFa: 'در مراحل بالاتر، چیدمان‌ها و حرکت نرم کاشی‌ها تغییر می‌کند؛ می‌توانید از راهنما در پایین صفحه کمک بگیرید.',
        bodyEn: 'Later stages feature 12 layouts and subtle drift. Hint tokens at the bottom can highlight targets.',
      },
    ],
  },
  shadow_memory: {
    mode: 'shadow_memory',
    headlineFa: 'آموزش شبکه حافظه سایه',
    headlineEn: 'Shadow Memory Grid Guide',
    objectiveFa: 'در فاز پیش‌نمایش جایگاه اعداد را به خاطر بسپارید و پس از پنهان‌شدن، آن‌ها را به ترتیب لمس کنید.',
    objectiveEn: 'Memorize tile positions during the preview phase, then tap them in order once cloaked.',
    winConditionFa: 'یادآوری و لمس صحیح تمام اعداد مخفی‌شده پیش از پایان زمان مرحله.',
    winConditionEn: 'Recall and tap all cloaked numbers in exact order before time expires.',
    failConditionFa: 'پایان زمان مرحله پیش از تکمیل تمام خانه‌ها (لمس غلط زمان مرحله را افزایش می‌دهد).',
    failConditionEn: 'Timer expiration before clearing all tiles. Wrong taps add time penalty.',
    scoringTipFa: 'بدون استفاده از راهنما و با دقت ۱۰۰٪، نشان حافظه بی‌نقص و ۳ ستاره دریافت کنید.',
    scoringTipEn: 'Finish with zero hints and 100% accuracy for 3 stars and memory mastery bonus.',
    steps: [
      {
        titleFa: 'فاز ۱: اسکن و حفظ جایگاه‌ها',
        titleEn: 'Phase 1: Memorize Positions',
        bodyFa: 'تا پایان نوار آبی پیش‌نمایش، عددهای کوچک و مسیر حرکت بین آن‌ها را در ذهن ثبت کنید.',
        bodyEn: 'Trace the sequence visually while the Memorize bar counts down.',
      },
      {
        titleFa: 'فاز ۲: یادآوری سایه',
        titleEn: 'Phase 2: Shadow Recall',
        bodyFa: 'پس از مخفی شدن اعداد، به ترتیب لمس کنید. در صورت نیاز از دکمه «نگاه کوتاه حافظه» استفاده کنید.',
        bodyEn: 'Tap the cloaked tiles in order. Use Memory Peek if you need a brief reveal.',
      },
    ],
  },
  sudden_death: {
    mode: 'sudden_death',
    headlineFa: 'آموزش مرگ ناگهانی · بمب ساعتی',
    headlineEn: 'Sudden Death · Time Bomb Guide',
    objectiveFa: 'هر عدد بعدی را پیش از صفر شدن فیوز بمب لمس کنید تا تایمر بمب دوباره پر شود!',
    objectiveEn: 'Tap each next number before the per-tap bomb fuse runs out to reset the fuse!',
    winConditionFa: 'خنثی‌سازی تمام اعداد شبکه بدون انفجار حتی یک فیوز.',
    winConditionEn: 'Clear the entire board before the per-tap bomb fuse ever hits zero.',
    failConditionFa: 'صفر شدن فیوز بمب یا از دست دادن مهلت پس از لمس غلط (-۰.۳۵ ثانیه جریمه فیوز).',
    failConditionEn: 'Fuse reaching 0s causes instant detonation. Wrong taps shave -0.35s off the fuse.',
    scoringTipFa: 'یک چشم به عدد بعدی بدوزید و همزمان عدد بعدتر را پیدا کنید تا زمان واکنش شما به حداقل برسد.',
    scoringTipEn: 'Scan one tile ahead while tapping to keep your fuse safely full.',
    steps: [
      {
        titleFa: 'تمدید فوری فیوز با هر لمس صحیح',
        titleEn: 'Every Hit Resets the Fuse',
        bodyFa: 'با هر انتخاب درست، شمارشگر بمب فوراً به مقدار کامل (بسته به سطح آسانی تا سختی) بازمی‌گردد.',
        bodyEn: 'Each valid tap instantly refills the fuse bar.',
      },
      {
        titleFa: 'مراقب خطای لمس باشید',
        titleEn: 'Avoid Wrong Taps',
        bodyFa: 'هر اشتباه فیوز را کوتاه‌تر می‌کند؛ دقت در اولویت است.',
        bodyEn: 'Mistakes cut 0.35s directly from your remaining fuse.',
      },
    ],
  },
  color_pulse: {
    mode: 'color_pulse',
    headlineFa: 'آموزش پالس رنگ · زوج و فرد',
    headlineEn: 'Color Pulse · Even & Odd Guide',
    objectiveFa: 'بر اساس رنگ و قانون فعال بالای صفحه (آبی = اعداد زوج، قرمز = اعداد فرد) کاشی‌های صحیح را انتخاب کنید.',
    objectiveEn: 'Tap tiles matching the active polarity wave: BLUE for Even numbers, RED for Odd numbers.',
    winConditionFa: 'پاک‌سازی کامل همه کاشی‌های زوج و فرد پیش از پایان زمان.',
    winConditionEn: 'Clear every tile on the board while obeying polarity flips.',
    failConditionFa: 'اتمام زمان مرحله. لمس اشتباه در زمان تغییر موج باعث کاهش دقت و جریمه زمانی می‌شود.',
    failConditionEn: 'Timer expiration. Tapping the wrong parity deducts accuracy and adds time penalty.',
    scoringTipFa: 'هنگام چشمک زدن نوار «تغییر قانون»، یک لحظه مکث کنید تا قانون جدید را دقیق ببینید.',
    scoringTipEn: 'Watch for the Rule Shift flash before tapping so you never miss a polarity flip.',
    steps: [
      {
        titleFa: 'آبی = زوج · قرمز = فرد',
        titleEn: 'BLUE = Even · RED = Odd',
        bodyFa: 'همیشه به نوار رنگی و متن راهنمای بالای صفحه توجه کنید؛ رنگ محیط نیز همزمان تغییر می‌کند.',
        bodyEn: 'Check both the color banner and label at the top; the arena border matches the active parity.',
      },
      {
        titleFa: 'تغییر خودکار موج در میانه بازی',
        titleEn: 'Live Polarity Switches',
        bodyFa: 'موج هر چند ثانیه تغییر می‌کند و در پایان مرحله اگر فقط یک نوع باقی بماند، خودکار سوئیچ می‌شود.',
        bodyEn: 'Waves flip periodically during the stage to test impulse control.',
      },
    ],
  },
  rule_switch: {
    mode: 'rule_switch',
    headlineFa: 'آموزش میدان تغییر قانون',
    headlineEn: 'Rule Switch Arena Guide',
    objectiveFa: 'در لحظه، قانون فعال (شکل، رنگ، زوج/فرد، بازه، بزرگ‌تر/کوچک‌تر یا ترتیب معکوس) را بخوانید و کاشی منطبق را لمس کنید.',
    objectiveEn: 'Read the active rule card (shape, color, parity, range, threshold, or reverse order) and tap matching tiles.',
    winConditionFa: 'پاک‌سازی همه کاشی‌های صفحه با انطباق کامل بر قوانین در حال تغییر.',
    winConditionEn: 'Clear all tiles on the board while adapting smoothly to mid-stage rule shifts.',
    failConditionFa: 'اتمام زمان مرحله. اشتباه روی قانون قبلی به‌عنوان «خطای تغییر قانون» ثبت می‌شود.',
    failConditionEn: 'Timer expiration. Tapping by the old rule counts as a rule-switch error.',
    scoringTipFa: 'صفر کردن خطاهای تغییر قانون امتیاز و رتبه شما را در جدول هفتگی این حالت به‌شدت افزایش می‌دهد.',
    scoringTipEn: 'Minimizing rule-switch errors boosts your score and weekly Rule Switch rank.',
    steps: [
      {
        titleFa: 'کادر قانون فعال و تغییر شکل‌ها',
        titleEn: 'Read Shapes, Colors & Numbers',
        bodyFa: 'کاشی‌ها شکل‌های دایره، مربع، مثلث و شش‌ضلعی با رنگ‌های مختلف دارند. قانون ممکن است شکل یا مقدار را بخواهد.',
        bodyEn: 'Tiles combine shapes (circle, square, triangle, hexagon), colors, and numbers.',
      },
      {
        titleFa: 'توجه به قانون معکوس (Reverse)',
        titleEn: 'Watch for Reverse Order',
        bodyFa: 'وقتی قانون معکوس فعال است، بزرگ‌ترین عددِ دارای شرط را لمس کنید.',
        bodyEn: 'When Reverse is active, always pick the highest valid remaining tile.',
      },
    ],
  },
};
