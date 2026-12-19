import { sendAnalyticsBatchRemote } from '../api/apiClient';
import { generatePlayerUuid } from '../storage/migration';

const ANALYTICS_QUEUE_KEY = 'neon_pulse_analytics_queue_v1';

export type AnalyticsEventName =
  | 'app_open'
  | 'session_start'
  | 'session_end'
  | 'mode_selected'
  | 'mode_help_opened'
  | 'stage_started'
  | 'stage_completed'
  | 'stage_failed'
  | 'stage_retried'
  | 'ad_prompt_shown'
  | 'ad_started'
  | 'ad_completed'
  | 'ad_skipped'
  | 'ad_dismissed'
  | 'ad_reward_granted'
  | 'ad_reward_failed'
  | 'stage_continued_via_ad'
  | 'pulse_points_earned_via_ad'
  | 'tutorial_skipped'
  | 'account_linked'
  | 'leaderboard_opened'
  | 'screen_viewed'
  | 'app_backgrounded'
  | 'app_resumed';

export interface QueuedAnalyticsEvent {
  eventId: string;
  anonPlayerId: string;
  sessionId: string;
  eventName: AnalyticsEventName;
  mode?: string;
  tier?: string;
  stageNumber?: number;
  screenName?: string;
  platform: string;
  appVersion: string;
  durationMs?: number;
  properties: Record<string, unknown>;
  clientTimestamp: string;
}

const PII_KEYS = new Set([
  'email',
  'emailaddress',
  'name',
  'displayname',
  'fullname',
  'firstname',
  'lastname',
  'username',
  'phone',
  'phonenumber',
  'mobile',
  'mobilenumber',
  'ip',
  'ipaddress',
  'address',
  'token',
  'idtoken',
  'accesstoken',
  'refreshtoken',
  'password',
  'secret',
  'uid',
  'userid',
  'playerid',
  'anonplayerid',
]);

const PII_KEY_SUBSTRINGS = [
  'email',
  'phone',
  'mobile',
  'password',
  'secret',
  'token',
  'ipaddress',
];

function isSensitivePiiKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!normalized) return false;
  if (PII_KEYS.has(normalized)) return true;
  return PII_KEY_SUBSTRINGS.some((sub) => normalized.includes(sub));
}

function sanitizePiiValue(val: unknown, depth = 0): unknown {
  if (depth > 3) return undefined;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[<>]/g, '').trim().slice(0, 64);
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      return '[redacted]';
    }
    return cleaned;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  if (typeof val === 'boolean') {
    return val;
  }
  if (Array.isArray(val)) {
    return val
      .slice(0, 12)
      .map((item) => sanitizePiiValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }
  if (val && typeof val === 'object') {
    const nested: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (isSensitivePiiKey(k)) continue;
      const sanitized = sanitizePiiValue(v, depth + 1);
      if (sanitized !== undefined) {
        nested[k] = sanitized;
      }
    }
    return nested;
  }
  return undefined;
}

export function stripAnalyticsPii(
  raw?: Record<string, unknown>
): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (isSensitivePiiKey(k)) continue;
    const sanitized = sanitizePiiValue(v, 0);
    if (sanitized !== undefined) {
      clean[k] = sanitized;
    }
  }
  return clean;
}

function readQueue(): QueuedAnalyticsEvent[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(ANALYTICS_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-150) : [];
  } catch {
    return [];
  }
}

function writeQueue(events: QueuedAnalyticsEvent[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      ANALYTICS_QUEUE_KEY,
      JSON.stringify(events.slice(-150))
    );
  } catch {
    // Ignore storage errors
  }
}

class AnalyticsClient {
  private sessionId = generatePlayerUuid();
  private consentEnabled = false;
  private anonPlayerId = '';
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private flushing = false;

  public configure(opts: {
    anonPlayerId: string;
    analyticsConsent: boolean | null;
  }) {
    this.anonPlayerId = opts.anonPlayerId;
    this.consentEnabled = opts.analyticsConsent === true;
    if (!this.consentEnabled) {
      writeQueue([]);
    }
  }

  public isConsentEnabled(): boolean {
    return this.consentEnabled;
  }

  public startLifecycle() {
    if (typeof window === 'undefined' || this.flushTimer) return;
    this.flushTimer = setInterval(() => {
      void this.flush();
    }, 15_000);
    window.addEventListener('online', this.handleOnline);
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  public stopLifecycle() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
      document.removeEventListener('visibilitychange', this.handleVisibility);
    }
  }

  private handleOnline = () => {
    void this.flush();
  };

  private handleVisibility = () => {
    if (document.hidden) {
      void this.flush();
    }
  };

  public track(
    eventName: AnalyticsEventName,
    details?: {
      mode?: string;
      tier?: string;
      stageNumber?: number;
      screenName?: string;
      durationMs?: number;
      properties?: Record<string, unknown>;
    }
  ): QueuedAnalyticsEvent | null {
    if (!this.consentEnabled || !this.anonPlayerId) return null;

    const cap =
      typeof window !== 'undefined'
        ? (
            window as unknown as {
              Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
            }
          ).Capacitor
        : undefined;
    const platform = cap?.isNativePlatform?.()
      ? cap.getPlatform?.() === 'ios'
        ? 'ios'
        : 'android'
      : 'web';

    const ev: QueuedAnalyticsEvent = {
      eventId: generatePlayerUuid(),
      anonPlayerId: this.anonPlayerId,
      sessionId: this.sessionId,
      eventName,
      mode: details?.mode,
      tier: details?.tier,
      stageNumber: details?.stageNumber,
      screenName: details?.screenName,
      platform,
      appVersion: '1.0.0',
      durationMs: details?.durationMs,
      properties: stripAnalyticsPii(details?.properties),
      clientTimestamp: new Date().toISOString(),
    };

    const current = readQueue();
    writeQueue([...current, ev]);

    if (current.length + 1 >= 10) {
      void this.flush();
    }
    return ev;
  }

  public async flush(): Promise<number> {
    if (this.flushing || !this.consentEnabled) return 0;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;
    const queue = readQueue();
    if (queue.length === 0) return 0;

    this.flushing = true;
    try {
      const batch = queue.slice(0, 40);
      await sendAnalyticsBatchRemote(batch);
      const sentIds = new Set(batch.map((b) => b.eventId));
      const remaining = readQueue().filter((item) => !sentIds.has(item.eventId));
      writeQueue(remaining);
      return batch.length;
    } catch {
      return 0;
    } finally {
      this.flushing = false;
    }
  }
}

export const analyticsClient = new AnalyticsClient();
