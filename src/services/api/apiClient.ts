import {
  AvatarConfig,
  DifficultyTier,
  GameMode,
  LevelProgress,
  ProgressionConfigData,
  UserGameSave,
  WeeklyRankHistoryItem,
} from '../../types/game';
import { RunSubmissionPayload } from '../../engines/leaderboard/antiCheatEngine';

import { isNativeAndroid, isNativeIos } from '../native/androidBridge';

const RAW_API_BASE =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_API_BASE_URL) ||
  '';
const API_BASE = RAW_API_BASE.trim().replace(/\/+$/, '');

export class OfflineBackendError extends Error {
  public readonly isOffline = true;
  constructor(message = 'Backend unavailable offline') {
    super(message);
    this.name = 'OfflineBackendError';
  }
}

export function isBackendConfiguredForRuntime(): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  if ((isNativeAndroid() || isNativeIos()) && !API_BASE) {
    return false;
  }
  return true;
}

let inMemoryFirebaseIdToken: string | null = null;

export function setAuthTokensInMemory(opts: {
  firebaseIdToken?: string | null;
}) {
  if ('firebaseIdToken' in opts) {
    inMemoryFirebaseIdToken = opts.firebaseIdToken ?? null;
  }
}

export function getInMemoryTokens() {
  return {
    firebaseIdToken: inMemoryFirebaseIdToken,
  };
}

function buildHeaders(includeAuth = true): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (includeAuth && inMemoryFirebaseIdToken) {
    headers.Authorization = `Bearer ${inMemoryFirebaseIdToken}`;
  }
  return headers;
}

async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 8000
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new OfflineBackendError('Device is offline');
  }
  if ((isNativeAndroid() || isNativeIos()) && !API_BASE) {
    throw new OfflineBackendError('Standalone native offline mode');
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        ...buildHeaders(true),
        ...(init.headers as Record<string, string> | undefined),
      },
      signal: controller?.signal,
    });
    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    const text = await res.text();
    if (text && !contentType.includes('application/json')) {
      throw new OfflineBackendError('Backend endpoint unavailable');
    }
    let data: Record<string, unknown> = {};
    if (text) {
      try {
        data = JSON.parse(text) as Record<string, unknown>;
      } catch {
        throw new OfflineBackendError('Invalid JSON response from backend');
      }
    }
    if (!res.ok) {
      const msg = (data && typeof data.error === 'string' && data.error) || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return data as T;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface ProfileSyncResponse {
  profile: {
    anonPlayerId: string;
    uid?: string | null;
    displayName: string;
    avatar: string;
    avatarConfig: AvatarConfig;
    xp: number;
    playerLevel: number;
    totalStars: number;
    retryTickets: number;
    pulsePoints: number;
    totalWins: number;
    totalFailures: number;
    oneStarWins: number;
    twoStarWins: number;
    threeStarWins: number;
    unlockedModes: Record<GameMode, boolean>;
    unlockedStages: Record<GameMode, Record<DifficultyTier, number>>;
    seenModeTutorials: Record<GameMode, boolean>;
    preferences: Record<string, unknown>;
    syncVersion: number;
    registeredAt?: string;
    lastActiveAt?: string;
  };
  levelProgress: Record<string, LevelProgress>;
  weeklyRankHistory: WeeklyRankHistoryItem[];
  linkedEmail?: string | null;
  role?: 'player' | 'admin';
}

export function buildSyncPayloadFromSave(save: UserGameSave) {
  return {
    anonPlayerId: save.profile.anonPlayerId,
    displayName: save.profile.name,
    avatar: save.profile.avatar,
    avatarConfig: save.profile.avatarConfig,
    xp: save.profile.xp,
    playerLevel: save.profile.playerLevel,
    totalStars: save.totalStars,
    retryTickets: save.retryTickets,
    pulsePoints: save.pulsePoints,
    totalWins: save.totalWins,
    totalFailures: save.totalFailures,
    oneStarWins: save.oneStarWins,
    twoStarWins: save.twoStarWins,
    threeStarWins: save.threeStarWins,
    unlockedModes: save.unlockedModes,
    unlockedStages: save.unlockedLevels,
    seenModeTutorials: save.seenModeTutorials,
    preferences: {
      language: save.language,
      appearanceMode: save.appearanceMode,
      gameSpeed: save.gameSpeed,
      hapticIntensity: save.hapticIntensity,
      analyticsConsent: save.analyticsConsent,
    },
    levelProgress: save.levelProgress,
    syncVersion: save.syncVersion,
  };
}

export async function fetchProgressionConfig(): Promise<ProgressionConfigData> {
  return apiFetch<ProgressionConfigData>('/api/config/progression', { method: 'GET' });
}

export async function syncProfileRemote(save: UserGameSave): Promise<ProfileSyncResponse> {
  return apiFetch<ProfileSyncResponse>('/api/profile/sync', {
    method: 'POST',
    body: JSON.stringify(buildSyncPayloadFromSave(save)),
  });
}

export async function linkAccountRemote(save: UserGameSave): Promise<ProfileSyncResponse> {
  return apiFetch<ProfileSyncResponse>('/api/profile/link', {
    method: 'POST',
    body: JSON.stringify(buildSyncPayloadFromSave(save)),
  });
}

export async function fetchAuthMe(): Promise<{
  uid: string;
  email: string | null;
  role: 'player' | 'admin';
}> {
  return apiFetch('/api/auth/me', { method: 'GET' });
}

export async function deleteAccountRemote(anonPlayerId: string): Promise<{ deleted: boolean }> {
  return apiFetch('/api/profile', {
    method: 'DELETE',
    body: JSON.stringify({ anonPlayerId }),
  });
}

export async function submitRunRemote(params: {
  anonPlayerId: string;
  displayName: string;
  avatar: string;
  run: RunSubmissionPayload;
}): Promise<{
  accepted: boolean;
  duplicate: boolean;
  validationStatus: 'valid' | 'flagged' | 'rejected';
  reasonCodes: string[];
  weekId: string;
}> {
  return apiFetch('/api/runs/submit', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function claimRewardRemote(params: {
  anonPlayerId: string;
  transactionId: string;
  placement: string;
  stageNumber?: number;
  mode?: string;
}): Promise<{
  accepted: boolean;
  reasonCode: string;
  pulsePointsDelta?: number;
  pulsePoints: number;
}> {
  return apiFetch('/api/rewards/claim', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export interface WeeklyLeaderboardResponse {
  weekInfo: {
    weekId: string;
    periodStartIso: string;
    periodEndIso: string;
    remainingMs: number;
    msRemaining?: number;
  };
  selectedWeekId: string;
  availableWeeks: string[];
  entries: Array<{
    rank: number;
    anonPlayerId: string;
    displayName: string;
    avatar: string;
    score: number;
    timeMs: number;
    accuracy: number;
    modesPlayedCount?: number;
    isCurrentPlayer: boolean;
  }>;
  totalParticipants: number;
  currentPlayerRank: {
    rank: number;
    anonPlayerId: string;
    displayName: string;
    avatar: string;
    score: number;
    timeMs: number;
    accuracy: number;
    modesPlayedCount?: number;
    isCurrentPlayer: boolean;
  } | null;
}

export async function fetchWeeklyLeaderboard(params: {
  category: 'overall' | GameMode;
  weekId?: string;
  anonPlayerId?: string;
}): Promise<WeeklyLeaderboardResponse> {
  const qs = new URLSearchParams({ category: params.category });
  if (params.weekId) qs.set('weekId', params.weekId);
  if (params.anonPlayerId) qs.set('anonPlayerId', params.anonPlayerId);
  return apiFetch<WeeklyLeaderboardResponse>(`/api/leaderboards/weekly?${qs.toString()}`, {
    method: 'GET',
  });
}

export async function sendAnalyticsBatchRemote(events: unknown[]): Promise<{ accepted: number }> {
  return apiFetch('/api/analytics/batch', {
    method: 'POST',
    body: JSON.stringify({ events }),
  });
}

export interface AdminAnalyticsResponse {
  overview: {
    totalPlayers: number;
    dau: number;
    mau: number;
    totalRuns: number;
    victories: number;
    failures: number;
    winRatePct: number;
    avgSessionMs: number;
    flaggedCount: number;
    totalAnalyticsEvents: number;
  };
  modes: Array<{
    mode: string;
    plays: number;
    wins: number;
    failures: number;
    avgScore: number;
    avgTimeMs: number;
    completionRatePct: number;
    retries: number;
    continueAds: number;
    avgStars: number;
  }>;
  stages: Array<{
    key: string;
    mode: string;
    tier: string;
    stageNumber: number;
    plays: number;
    wins: number;
    failures: number;
    retries: number;
    avgTimeMs: number;
    failureRatePct: number;
    oneStar: number;
    twoStar: number;
    threeStar: number;
  }>;
  progression: {
    avgXp: number;
    avgStars: number;
    groupDistribution: Array<{ groupIndex: number; label: string; playersCount: number }>;
  };
  advertising: {
    adPrompted: number;
    adStarted: number;
    adCompleted: number;
    adDismissed: number;
    successPulseAdClaims: number;
    failureContinueAdClaims: number;
    totalPulsePointsAwarded: number;
    completionRatePct: number;
  };
  retention: {
    d1: { eligible: number; retained: number; ratePct: number };
    d7: { eligible: number; retained: number; ratePct: number };
    d30: { eligible: number; retained: number; ratePct: number };
  };
  navigation: {
    helpOpenedCount: number;
    dropOffsAfterTutorial: number;
    screens: Array<{ screen: string; views: number; avgDurationMs: number }>;
  };
}

export async function fetchAdminAnalytics(params: {
  days?: number;
  mode?: string;
  tier?: string;
}): Promise<AdminAnalyticsResponse> {
  const qs = new URLSearchParams();
  if (params.days) qs.set('days', String(params.days));
  if (params.mode) qs.set('mode', params.mode);
  if (params.tier) qs.set('tier', params.tier);
  return apiFetch<AdminAnalyticsResponse>(`/api/admin/analytics?${qs.toString()}`, {
    method: 'GET',
  });
}

export interface FlaggedRunItem {
  id: number;
  sessionNonce: string;
  profileId: number;
  mode: string;
  tier: string;
  stageNumber: number;
  score: number;
  starsEarned: number;
  timeMs: number;
  accuracy: number;
  validationStatus: string;
  validationNotes: string | null;
  createdAt: string;
}

export async function fetchFlaggedRuns(): Promise<{ runs: FlaggedRunItem[] }> {
  return apiFetch('/api/admin/flagged-runs', { method: 'GET' });
}

export async function reviewFlaggedRunRemote(
  id: number,
  action: 'approve' | 'reject'
): Promise<{ updated: FlaggedRunItem }> {
  return apiFetch(`/api/admin/flagged-runs/${id}/review`, {
    method: 'POST',
    body: JSON.stringify({ action }),
  });
}

export async function updateProgressionConfigRemote(
  cfg: ProgressionConfigData
): Promise<ProgressionConfigData> {
  return apiFetch('/api/admin/config/progression', {
    method: 'PUT',
    body: JSON.stringify(cfg),
  });
}
