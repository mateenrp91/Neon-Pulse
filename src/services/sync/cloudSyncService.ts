import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../../lib/firebase';
import { GameMode, GamePlayState, UserGameSave } from '../../types/game';
import { RunSubmissionPayload } from '../../engines/leaderboard/antiCheatEngine';
import {
  fetchAuthMe,
  linkAccountRemote,
  OfflineBackendError,
  ProfileSyncResponse,
  setAuthTokensInMemory,
  submitRunRemote,
  syncProfileRemote,
} from '../api/apiClient';
import { persistSave } from '../storage/storageService';
import { isNativeAndroid, isNativeIos } from '../native/androidBridge';

const PENDING_RUNS_STORAGE_KEY = 'neon_pulse_pending_runs_v1';

interface QueuedRunItem {
  anonPlayerId: string;
  displayName: string;
  avatar: string;
  run: RunSubmissionPayload;
}

function readPendingRuns(): QueuedRunItem[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(PENDING_RUNS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

function writePendingRuns(items: QueuedRunItem[]) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      PENDING_RUNS_STORAGE_KEY,
      JSON.stringify(items.slice(-30))
    );
  } catch {
    // Ignore storage errors
  }
}

export function enqueuePendingRun(item: QueuedRunItem): QueuedRunItem[] {
  const existing = readPendingRuns();
  if (existing.some((r) => r.run.sessionNonce === item.run.sessionNonce)) {
    return existing;
  }
  const next = [...existing, item].slice(-30);
  writePendingRuns(next);
  return next;
}

export function mergeServerSyncIntoSave(
  save: UserGameSave,
  res: ProfileSyncResponse
): UserGameSave {
  const sp = res.profile;
  const mergedLevelProgress = { ...save.levelProgress };
  for (const [key, remoteLp] of Object.entries(res.levelProgress ?? {})) {
    const localLp = mergedLevelProgress[key];
    mergedLevelProgress[key] = {
      stars: Math.max(localLp?.stars ?? 0, remoteLp.stars ?? 0),
      bestScore: Math.max(localLp?.bestScore ?? 0, remoteLp.bestScore ?? 0),
      bestTime:
        localLp && localLp.bestTime > 0 && remoteLp.bestTime > 0
          ? Math.min(localLp.bestTime, remoteLp.bestTime)
          : Math.max(localLp?.bestTime ?? 0, remoteLp.bestTime ?? 0),
      bestAccuracy: Math.max(localLp?.bestAccuracy ?? 0, remoteLp.bestAccuracy ?? 0),
      completed: Boolean(localLp?.completed || remoteLp.completed),
      attempts: Math.max(localLp?.attempts ?? 1, remoteLp.attempts ?? 1),
      peakVelocity: Math.max(localLp?.peakVelocity ?? 0, remoteLp.peakVelocity ?? 0),
    };
  }

  const mergedUnlockedLevels = { ...save.unlockedLevels };
  for (const mode of Object.keys(mergedUnlockedLevels) as GameMode[]) {
    mergedUnlockedLevels[mode] = {
      easy: Math.max(
        save.unlockedLevels[mode]?.easy ?? 1,
        sp.unlockedStages?.[mode]?.easy ?? 1
      ),
      medium: Math.max(
        save.unlockedLevels[mode]?.medium ?? 1,
        sp.unlockedStages?.[mode]?.medium ?? 1
      ),
      hard: Math.max(
        save.unlockedLevels[mode]?.hard ?? 1,
        sp.unlockedStages?.[mode]?.hard ?? 1
      ),
    };
  }

  const mergedTutorials = { ...save.seenModeTutorials };
  for (const mode of Object.keys(mergedTutorials) as GameMode[]) {
    mergedTutorials[mode] = Boolean(
      save.seenModeTutorials[mode] || sp.seenModeTutorials?.[mode]
    );
  }

  const mergedUnlockedModes = { ...save.unlockedModes };
  for (const mode of Object.keys(mergedUnlockedModes) as GameMode[]) {
    mergedUnlockedModes[mode] = Boolean(
      save.unlockedModes[mode] || sp.unlockedModes?.[mode]
    );
  }

  const recalculatedStars = Object.values(mergedLevelProgress).reduce(
    (sum, lp) => sum + lp.stars,
    0
  );

  const nextSave: UserGameSave = {
    ...save,
    hasCompletedFirstRunOnboarding: Boolean(
      save.hasCompletedFirstRunOnboarding ||
        (sp.totalStars ?? 0) > 0 ||
        (sp.xp ?? 0) > 0
    ),
    profile: {
      ...save.profile,
      anonPlayerId: sp.anonPlayerId || save.profile.anonPlayerId,
      name: sp.displayName || save.profile.name,
      avatar: sp.avatar || save.profile.avatar,
      avatarConfig: sp.avatarConfig ?? save.profile.avatarConfig,
      xp: Math.max(save.profile.xp, sp.xp ?? 0),
      playerLevel: Math.max(save.profile.playerLevel, sp.playerLevel ?? 1),
      accountMode: sp.uid ? 'linked' : save.profile.accountMode,
      linkedUid: sp.uid ?? save.profile.linkedUid,
      linkedEmail: res.linkedEmail ?? save.profile.linkedEmail,
      lastActiveAt: new Date().toISOString(),
    },
    unlockedModes: mergedUnlockedModes,
    unlockedLevels: mergedUnlockedLevels,
    seenModeTutorials: mergedTutorials,
    levelProgress: mergedLevelProgress,
    totalStars: Math.max(save.totalStars, sp.totalStars ?? 0, recalculatedStars),
    retryTickets:
      res.profile.syncVersion >= save.syncVersion
        ? sp.retryTickets
        : save.retryTickets,
    pulsePoints: Math.max(save.pulsePoints, sp.pulsePoints ?? 0),
    totalWins: Math.max(save.totalWins, sp.totalWins ?? 0),
    totalFailures: Math.max(save.totalFailures, sp.totalFailures ?? 0),
    oneStarWins: Math.max(save.oneStarWins, sp.oneStarWins ?? 0),
    twoStarWins: Math.max(save.twoStarWins, sp.twoStarWins ?? 0),
    threeStarWins: Math.max(save.threeStarWins, sp.threeStarWins ?? 0),
    weeklyRankHistory: res.weeklyRankHistory ?? save.weeklyRankHistory,
    syncVersion: Math.max(save.syncVersion, sp.syncVersion ?? 1),
  };

  persistSave(nextSave);
  return nextSave;
}

export async function refreshFirebaseTokenInMemory(): Promise<{
  uid: string | null;
  email: string | null;
  role: 'player' | 'admin';
}> {
  const user = auth.currentUser;
  let token: string | null = null;

  if (user) {
    token = await user.getIdToken();
  } else if (isNativeAndroid()) {
    try {
      const nativeUser = await FirebaseAuthentication.getCurrentUser();
      if (nativeUser.user) {
        const res = await FirebaseAuthentication.getIdToken();
        token = res.token || null;
      }
    } catch {
      token = null;
    }
  }

  if (!token) {
    setAuthTokensInMemory({ firebaseIdToken: null });
    return { uid: null, email: null, role: 'player' };
  }

  setAuthTokensInMemory({ firebaseIdToken: token });
  try {
    const me = await fetchAuthMe();
    return { uid: me.uid, email: me.email, role: me.role };
  } catch {
    return {
      uid: user?.uid ?? null,
      email: user?.email ?? null,
      role: 'player',
    };
  }
}

export async function signInWithGoogleAndLink(save: UserGameSave): Promise<{
  ok: boolean;
  nextSave?: UserGameSave;
  role?: 'player' | 'admin';
  cancelled?: boolean;
  offline?: boolean;
  configError?: boolean;
  errorMessage?: string;
}> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      offline: true,
      errorMessage:
        save.language === 'fa'
          ? 'اتصال اینترنت برقرار نیست. برای اتصال حساب گوگل به اینترنت متصل شوید.'
          : 'You are offline. Connect to the internet to sign in with Google.',
    };
  }

  try {
    let firebaseIdToken: string | null = null;
    let fallbackEmail: string | null = null;

    if (isNativeAndroid()) {
      const nativeResult = await FirebaseAuthentication.signInWithGoogle();
      fallbackEmail = nativeResult.user?.email ?? null;
      const googleIdToken = nativeResult.credential?.idToken;
      if (googleIdToken) {
        const credential = GoogleAuthProvider.credential(googleIdToken);
        const cred = await signInWithCredential(auth, credential);
        firebaseIdToken = await cred.user.getIdToken();
        fallbackEmail = cred.user.email ?? fallbackEmail;
      } else {
        const tokenResult = await FirebaseAuthentication.getIdToken({ forceRefresh: true });
        firebaseIdToken = tokenResult.token;
      }
    } else {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      firebaseIdToken = await cred.user.getIdToken();
      fallbackEmail = cred.user.email ?? null;
    }

    if (!firebaseIdToken) {
      throw new Error('Missing Firebase ID token after Google Sign-In');
    }

    setAuthTokensInMemory({ firebaseIdToken });

    try {
      const linked = await linkAccountRemote(save);
      const nextSave = mergeServerSyncIntoSave(save, linked);
      return {
        ok: true,
        nextSave,
        role: linked.role ?? 'player',
      };
    } catch (syncErr: unknown) {
      if (syncErr instanceof OfflineBackendError) {
        // Standalone client signed in locally via Firebase; preserve linked state even if optional API server is offline
        const currentUser = auth.currentUser;
        if (currentUser) {
          const nextSave: UserGameSave = {
            ...save,
            profile: {
              ...save.profile,
              accountMode: 'linked',
              linkedUid: currentUser.uid,
              linkedEmail: currentUser.email ?? fallbackEmail,
              lastActiveAt: new Date().toISOString(),
            },
          };
          persistSave(nextSave);
          return { ok: true, nextSave, role: 'player' };
        }
      }
      throw syncErr;
    }
  } catch (err: unknown) {
    if (err instanceof OfflineBackendError) {
      return {
        ok: false,
        offline: true,
        errorMessage:
          save.language === 'fa'
            ? 'سرور همگام‌سازی در دسترس نیست. بازی در حالت آفلاین بدون محدودیت ادامه دارد.'
            : 'Sync server is currently offline. Local gameplay continues normally.',
      };
    }

    const code = ((err as { code?: string })?.code ?? '').toLowerCase();
    const msg = (err as { message?: string })?.message ?? 'Sign-in failed';
    const lowerMsg = msg.toLowerCase();

    const isCancelled =
      code.includes('popup-closed-by-user') ||
      code.includes('cancelled') ||
      lowerMsg.includes('cancel') ||
      lowerMsg.includes('12501') ||
      lowerMsg.includes('dismissed');

    if (isCancelled) {
      return {
        ok: false,
        cancelled: true,
        errorMessage:
          save.language === 'fa'
            ? 'ورود با حساب گوگل توسط شما لغو شد.'
            : 'Google Sign-In was cancelled.',
      };
    }

    const isConfigError =
      lowerMsg.includes('developer_error') ||
      lowerMsg.includes('10:') ||
      lowerMsg.includes('default firebaseapp') ||
      lowerMsg.includes('google-services') ||
      code.includes('operation-not-supported');

    return {
      ok: false,
      configError: isConfigError,
      errorMessage: isConfigError
        ? isNativeIos()
          ? save.language === 'fa'
            ? 'پیکربندی بومی ورود گوگل روی iOS (فایل GoogleService-Info.plist و URL Scheme) در این بیلد تکمیل نشده است.'
            : 'Native Google Sign-In on iOS is missing Firebase configuration (GoogleService-Info.plist / reversed client ID URL scheme).'
          : save.language === 'fa'
            ? 'پیکربندی بومی ورود گوگل (google-services.json / کلید امضای SHA-1) در این بیلد تکمیل نشده است.'
            : 'Native Google Sign-In is missing Firebase Android configuration (google-services.json / SHA-1).'
        : msg,
    };
  }
}

export async function signOutCloudAccount(save: UserGameSave): Promise<UserGameSave> {
  try {
    if (isNativeAndroid()) {
      await FirebaseAuthentication.signOut();
    }
    await signOut(auth);
  } catch {
    // Ignore sign-out errors if offline
  }
  setAuthTokensInMemory({ firebaseIdToken: null });
  const nextSave: UserGameSave = {
    ...save,
    profile: {
      ...save.profile,
      accountMode: 'guest',
      linkedUid: null,
      linkedEmail: null,
    },
  };
  persistSave(nextSave);
  return nextSave;
}

export async function syncSaveToCloud(save: UserGameSave): Promise<UserGameSave> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return save;
  }
  try {
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      setAuthTokensInMemory({ firebaseIdToken: token });
    } else if (isNativeAndroid()) {
      try {
        const res = await FirebaseAuthentication.getIdToken();
        if (res.token) {
          setAuthTokensInMemory({ firebaseIdToken: res.token });
        }
      } catch {
        // Ignore if not signed in natively
      }
    }
    const res = await syncProfileRemote(save);
    return mergeServerSyncIntoSave(save, res);
  } catch {
    return save;
  }
}

export async function flushPendingRuns(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const queued = readPendingRuns();
  if (queued.length === 0) return;
  const remaining: QueuedRunItem[] = [];
  for (const item of queued) {
    try {
      await submitRunRemote(item);
    } catch {
      remaining.push(item);
    }
  }
  writePendingRuns(remaining);
}

export async function submitCompletedRunWithQueue(
  save: UserGameSave,
  result: GamePlayState
): Promise<{ submitted: boolean; validationStatus?: string }> {
  const isVictory = !result.isTimeExpired && !result.isBombExploded;
  const payload: QueuedRunItem = {
    anonPlayerId: save.profile.anonPlayerId,
    displayName: save.profile.name,
    avatar: save.profile.avatar,
    run: {
      sessionNonce:
        result.sessionNonce ||
        `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      mode: result.level.mode,
      tier: result.level.tier,
      stageNumber: result.level.id,
      score: result.score,
      starsEarned: result.earnedStars,
      timeMs: result.timeMs,
      accuracy: result.accuracy,
      wrongTaps: result.wrongTaps,
      correctSelections: result.correctSelections,
      missedTargets: result.missedTargets ?? 0,
      ruleSwitchErrors: result.ruleSwitchErrors ?? 0,
      maxCombo: result.maxCombo ?? 0,
      hintsUsed: result.hintsUsed ?? 0,
      retryCount: result.retryCount ?? 0,
      usedContinueAd: Boolean(result.usedContinueAd),
      isVictory,
      isDaily: result.isDaily,
    },
  };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    enqueuePendingRun(payload);
    return { submitted: false };
  }

  try {
    await flushPendingRuns();
    const res = await submitRunRemote(payload);
    return { submitted: res.accepted, validationStatus: res.validationStatus };
  } catch {
    enqueuePendingRun(payload);
    return { submitted: false };
  }
}
