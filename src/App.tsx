import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { LogOut, ShieldCheck } from 'lucide-react';
import { auth } from './lib/firebase';
import {
  AvatarConfig,
  DifficultyPlayMode,
  DifficultyTier,
  GameMode,
  GamePlayState,
  GridLayoutShape,
  LevelConfig,
  ParityRule,
  ProgressionConfigData,
  RewardedAdPlacement,
  StageSnapshot,
  UserGameSave,
} from './types/game';
import {
  consumeRetryTicket,
  getLevelKey,
  hydrateSaveFromIndexedDb,
  loadSave,
  markFirstRunOnboardingCompleted,
  persistSave,
  recordCompletedSession,
  resetAllData,
  syncDailyChallengeDay,
} from './services/storage/storageService';
import {
  generatePlayerUuid,
  getTodayDateString,
} from './services/storage/migration';
import { generateLevelConfig } from './engines/challenge-generation/challengeGenerator';
import { soundEngine } from './engines/audio/soundEngine';
import { RewardValidationOutcome } from './engines/ads/rewardedAdEngine';
import {
  DEFAULT_PROGRESSION_CONFIG,
  setActiveProgressionConfig,
} from './engines/progression/stageGroupEngine';
import {
  deleteAccountRemote,
  fetchProgressionConfig,
} from './services/api/apiClient';
import {
  flushPendingRuns,
  refreshFirebaseTokenInMemory,
  signOutCloudAccount,
  submitCompletedRunWithQueue,
  syncSaveToCloud,
} from './services/sync/cloudSyncService';
import { analyticsClient } from './services/analytics/analyticsClient';
import {
  configureNativeStatusBar,
  exitAndroidApp,
  hideNativeSplash,
  subscribeAndroidLifecycle,
} from './services/native/androidBridge';
import { ModeEnvironment } from './components/common/ModeEnvironment';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { MainDashboard } from './components/dashboard/MainDashboard';
import { GamePlayArena } from './components/gameplay/GamePlayArena';
import { ResultsScreen } from './components/gameplay/ResultsScreen';
import { AvatarCustomizerModal } from './components/profile/AvatarCustomizerModal';
import { StartScreen } from './components/screens/StartScreen';
import {
  AboutGameModal,
  PrivacyPolicyModal,
} from './components/screens/AboutPrivacyModals';
import { RewardedAdModal } from './components/ads/RewardedAdModal';
import { ModeTutorialModal } from './components/modals/ModeTutorialModal';
import { WeeklyLeaderboardModal } from './components/modals/WeeklyLeaderboardModal';
import { AccountSyncModal } from './components/modals/AccountSyncModal';
import { AdminDashboard } from './components/admin/AdminDashboard';
import {
  AchievementsModal,
  GameSetupModal,
  MissionCenterModal,
  SettingsModal,
} from './components/modals/SecondaryModals';

interface ActiveSession {
  level: LevelConfig;
  isDaily: boolean;
  sessionKey: number;
  sessionNonce: string;
  resumeSnapshot?: StageSnapshot;
  extraTimeBonusMs?: number;
  usedContinueAd: boolean;
}

interface LaunchOptions {
  isDaily?: boolean;
  forcedSeed?: string;
  forcedShape?: GridLayoutShape;
  resumeSnapshot?: StageSnapshot;
  extraTimeBonusMs?: number;
  usedContinueAd?: boolean;
  bypassTutorialCheck?: boolean;
  isRetryAttempt?: boolean;
}

interface TutorialModalState {
  mode: GameMode;
  isFirstTime: boolean;
  pendingLaunch?: {
    mode: GameMode;
    tier: DifficultyTier;
    levelId: number;
    playMode: DifficultyPlayMode;
    options?: LaunchOptions;
  };
}

interface StageRetryTracker {
  key: string;
  retryCount: number;
  freeRetryUsed: boolean;
}

export function App() {
  const [save, setSave] = useState<UserGameSave>(() => loadSave());
  const [progressionConfig, setProgressionConfig] =
    useState<ProgressionConfigData>(DEFAULT_PROGRESSION_CONFIG);
  const [isAdmin, setIsAdmin] = useState(false);

  const [showStartScreen, setShowStartScreen] = useState(true);
  const [initialStageView, setInitialStageView] = useState<{
    mode: GameMode;
    tier: DifficultyTier;
  } | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [lastResult, setLastResult] = useState<GamePlayState | null>(null);
  const [parityPolarity, setParityPolarity] = useState<ParityRule>('even');
  const [pauseSignal, setPauseSignal] = useState(0);
  const [stageRetryState, setStageRetryState] =
    useState<StageRetryTracker | null>(null);

  // Modals
  const [setupMode, setSetupMode] = useState<GameMode | null>(null);
  const [tutorialModal, setTutorialModal] =
    useState<TutorialModalState | null>(null);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [showMissionsModal, setShowMissionsModal] = useState(false);
  const [showAchievementsModal, setShowAchievementsModal] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  const [showAccountSyncModal, setShowAccountSyncModal] = useState(false);
  const [showAdminDashboard, setShowAdminDashboard] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showExitAppConfirm, setShowExitAppConfirm] = useState(false);
  const [activeRewardPlacement, setActiveRewardPlacement] =
    useState<RewardedAdPlacement | null>(null);

  const bootTrackedRef = useRef(false);

  // Keep analytics configured with latest player ID and consent preference (opt-in only)
  useEffect(() => {
    analyticsClient.configure({
      anonPlayerId: save.profile.anonPlayerId,
      analyticsConsent: save.analyticsConsent,
    });
    if (
      save.analyticsConsent === true &&
      save.profile.anonPlayerId &&
      !bootTrackedRef.current
    ) {
      bootTrackedRef.current = true;
      analyticsClient.track('app_open');
      analyticsClient.track('session_start');
    }
  }, [save.profile.anonPlayerId, save.analyticsConsent]);

  // Boot: hydrate IndexedDB, fetch progression config, start analytics lifecycle, flush runs & sync cloud
  useEffect(() => {
    let active = true;

    analyticsClient.configure({
      anonPlayerId: save.profile.anonPlayerId,
      analyticsConsent: save.analyticsConsent,
    });
    analyticsClient.startLifecycle();

    void fetchProgressionConfig()
      .then((cfg) => {
        if (!active) return;
        setActiveProgressionConfig(cfg);
        setProgressionConfig(cfg);
      })
      .catch(() => {
        // Fallback smoothly to DEFAULT_PROGRESSION_CONFIG offline
      });

    let splashHidden = false;
    const ensureSplashHidden = async () => {
      if (splashHidden) return;
      splashHidden = true;
      await hideNativeSplash();
    };
    const splashFallbackTimer = setTimeout(() => {
      void ensureSplashHidden();
    }, 3000);

    void hydrateSaveFromIndexedDb(save)
      .then(async (hydrated) => {
        if (!active) return;
        setSave(hydrated);
        await ensureSplashHidden();
        void flushPendingRuns();
        try {
          const synced = await syncSaveToCloud(hydrated);
          if (active && synced !== hydrated) {
            setSave(synced);
          }
        } catch {
          // Offline mode stays purely local
        }
      })
      .catch(async () => {
        await ensureSplashHidden();
      })
      .finally(() => {
        clearTimeout(splashFallbackTimer);
        void ensureSplashHidden();
      });

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      if (!user) {
        setIsAdmin(false);
        return;
      }
      const info = await refreshFirebaseTokenInMemory();
      if (active) {
        setIsAdmin(info.role === 'admin');
      }
    });

    const handleOnline = () => {
      void flushPendingRuns();
      void syncSaveToCloud(lifecycleRef.current.save).then((synced) => {
        if (active && synced !== lifecycleRef.current.save) {
          setSave(synced);
        }
      });
    };
    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      clearTimeout(splashFallbackTimer);
      unsubAuth();
      window.removeEventListener('online', handleOnline);
      analyticsClient.stopLifecycle();
    };
    // Run once on initial boot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync DOM theme, RTL, StatusBar, Focus Mode attributes & Audio settings
  useEffect(() => {
    const root = document.documentElement;
    if (save.appearanceMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.dir = save.language === 'fa' ? 'rtl' : 'ltr';
    root.lang = save.language;

    document.body.setAttribute('data-theme', save.currentTheme);
    document.body.setAttribute(
      'data-focus',
      save.focusMode.enabled ? 'true' : 'false'
    );
    document.body.setAttribute(
      'data-reduced-motion',
      save.focusMode.enabled && save.focusMode.animationIntensity === 'none'
        ? 'true'
        : 'false'
    );

    soundEngine.updateSettings(save.audioSettings, save.focusMode);
    void configureNativeStatusBar(save.appearanceMode);
  }, [save]);

  // Autoplay-safe Web Audio unlock on first user interaction
  useEffect(() => {
    const unlock = () => {
      soundEngine.unlockFromGesture();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Ensure menu music runs whenever on start/dashboard/results
  useEffect(() => {
    if (!activeSession && !activeRewardPlacement) {
      soundEngine.startMusic('menu');
    }
  }, [activeRewardPlacement, activeSession]);

  // Latest state ref for Android hardware back button & background/foreground lifecycle
  const lifecycleRef = useRef({
    showStartScreen,
    activeSession,
    lastResult,
    setupMode,
    tutorialModal,
    showAvatarModal,
    showMissionsModal,
    showAchievementsModal,
    showLeaderboardModal,
    showAccountSyncModal,
    showAdminDashboard,
    showSettingsModal,
    showAboutModal,
    showPrivacyModal,
    showExitAppConfirm,
    activeRewardPlacement,
    save,
  });
  lifecycleRef.current = {
    showStartScreen,
    activeSession,
    lastResult,
    setupMode,
    tutorialModal,
    showAvatarModal,
    showMissionsModal,
    showAchievementsModal,
    showLeaderboardModal,
    showAccountSyncModal,
    showAdminDashboard,
    showSettingsModal,
    showAboutModal,
    showPrivacyModal,
    showExitAppConfirm,
    activeRewardPlacement,
    save,
  };

  useEffect(() => {
    return subscribeAndroidLifecycle({
      onBackground: () => {
        soundEngine.pausePlayback();
        analyticsClient.track('app_backgrounded');
        void analyticsClient.flush();
        if (lifecycleRef.current.activeSession) {
          setPauseSignal((n) => n + 1);
        }
      },
      onForeground: () => {
        soundEngine.resumePlayback();
        analyticsClient.track('app_resumed');
        const current = lifecycleRef.current.save;
        const synced = syncDailyChallengeDay(current);
        if (synced !== current) {
          persistSave(synced);
          setSave(synced);
        }
        void flushPendingRuns();
        void syncSaveToCloud(synced).then((cloudSave) => {
          if (cloudSave !== synced) {
            setSave(cloudSave);
          }
        });
      },
      onBackButton: () => {
        const s = lifecycleRef.current;
        if (s.activeRewardPlacement) {
          setActiveRewardPlacement(null);
        } else if (s.showExitAppConfirm) {
          setShowExitAppConfirm(false);
        } else if (s.tutorialModal) {
          setTutorialModal(null);
        } else if (s.showAdminDashboard) {
          setShowAdminDashboard(false);
        } else if (s.showAccountSyncModal) {
          setShowAccountSyncModal(false);
        } else if (s.showAboutModal) {
          setShowAboutModal(false);
        } else if (s.showPrivacyModal) {
          setShowPrivacyModal(false);
        } else if (s.setupMode) {
          setSetupMode(null);
        } else if (s.showSettingsModal) {
          setShowSettingsModal(false);
        } else if (s.showLeaderboardModal) {
          setShowLeaderboardModal(false);
        } else if (s.showAchievementsModal) {
          setShowAchievementsModal(false);
        } else if (s.showMissionsModal) {
          setShowMissionsModal(false);
        } else if (s.showAvatarModal) {
          setShowAvatarModal(false);
        } else if (s.activeSession) {
          setPauseSignal((n) => n + 1);
        } else if (s.lastResult) {
          setLastResult(null);
        } else if (!s.showStartScreen) {
          setShowStartScreen(true);
        } else {
          setShowExitAppConfirm(true);
        }
      },
    });
  }, []);

  const updateSave = (patch: Partial<UserGameSave>) => {
    setSave((prev) => {
      const next: UserGameSave = {
        ...prev,
        ...patch,
        profile: {
          ...(patch.profile ?? prev.profile),
          lastActiveAt: new Date().toISOString(),
        },
        syncVersion: prev.syncVersion + 1,
      };
      persistSave(next);
      return next;
    });
  };

  const toggleFocusMode = () => {
    updateSave({
      focusMode: {
        ...save.focusMode,
        enabled: !save.focusMode.enabled,
      },
    });
  };

  const toggleMute = () => {
    updateSave({
      audioSettings: {
        ...save.audioSettings,
        muted: !save.audioSettings.muted,
      },
    });
  };

  const openModeHelp = (mode: GameMode, pauseArena = false) => {
    if (pauseArena && activeSession) {
      setPauseSignal((n) => n + 1);
    }
    analyticsClient.track('mode_help_opened', { mode });
    setTutorialModal({
      mode,
      isFirstTime: false,
    });
  };

  const launchLevel = (
    mode: GameMode,
    tier: DifficultyTier,
    levelId: number,
    playMode: DifficultyPlayMode,
    options?: LaunchOptions
  ) => {
    soundEngine.unlockFromGesture();

    // First-ever launch onboarding practice walkthrough (shown only once)
    if (!save.hasCompletedFirstRunOnboarding && !options?.bypassTutorialCheck) {
      analyticsClient.track('mode_help_opened', {
        mode,
        tier,
        stageNumber: levelId,
        properties: { firstTime: true },
      });
      setTutorialModal({
        mode,
        isFirstTime: true,
        pendingLaunch: { mode, tier, levelId, playMode, options },
      });
      return;
    }

    const adaptive = save.adaptiveState[mode];
    const level = generateLevelConfig({
      mode,
      tier,
      id: levelId,
      playMode,
      adaptiveRating: adaptive.difficultyRating,
      gameSpeed: save.gameSpeed,
      shadowPreviewOverrideMs: save.shadowPreviewOverrideMs,
      shadowDisableModifiers: save.shadowDisableModifiers,
      forcedSeed: options?.forcedSeed,
      forcedShape: options?.forcedShape,
    });

    const stageKey = `${getLevelKey(mode, tier, levelId)}${options?.isDaily ? ':daily' : ''}`;
    if (!options?.isRetryAttempt && !options?.resumeSnapshot) {
      setStageRetryState({
        key: stageKey,
        retryCount: 0,
        freeRetryUsed: false,
      });
    }

    if (!options?.isDaily) {
      updateSave({
        preferredPlayMode: {
          ...save.preferredPlayMode,
          [mode]: playMode,
        },
      });
    } else {
      const synced = syncDailyChallengeDay(save);
      if (synced.dailyChallenge.attemptsRemaining > 0) {
        updateSave({
          lastDailyMissionDate: synced.lastDailyMissionDate,
          missions: synced.missions,
          dailyChallenge: {
            ...synced.dailyChallenge,
            attemptsRemaining: synced.dailyChallenge.attemptsRemaining - 1,
          },
        });
      }
    }

    setShowStartScreen(false);
    setInitialStageView(null);
    setLastResult(null);
    setSetupMode(null);
    setShowMissionsModal(false);

    analyticsClient.track('stage_started', {
      mode,
      tier,
      stageNumber: levelId,
      properties: {
        isDaily: Boolean(options?.isDaily),
        isResumeAd: Boolean(options?.resumeSnapshot),
      },
    });

    const nextSession: ActiveSession = {
      level,
      isDaily: Boolean(options?.isDaily),
      sessionKey: Date.now(),
      sessionNonce: generatePlayerUuid(),
      resumeSnapshot: options?.resumeSnapshot,
      extraTimeBonusMs: options?.extraTimeBonusMs,
      usedContinueAd: Boolean(options?.usedContinueAd),
    };

    setActiveSession(nextSession);
  };

  const handleContinueLast = () => {
    const lastSess = save.sessionHistory[save.sessionHistory.length - 1];
    const mode: GameMode = lastSess?.mode ?? 'number_rush';
    const tier: DifficultyTier =
      save.adaptiveState[mode]?.recommendedTier ?? 'easy';
    const nextLvl = save.unlockedLevels[mode][tier];
    launchLevel(
      mode,
      tier,
      nextLvl,
      save.preferredPlayMode[mode] ?? 'adaptive'
    );
  };

  const handleStageComplete = (rawResult: GamePlayState) => {
    const active = activeSession;
    const stageKey = `${getLevelKey(
      rawResult.level.mode,
      rawResult.level.tier,
      rawResult.level.id
    )}${rawResult.isDaily ? ':daily' : ''}`;
    const retryCount =
      stageRetryState && stageRetryState.key === stageKey
        ? stageRetryState.retryCount
        : 0;

    const enrichedInput: GamePlayState = {
      ...rawResult,
      sessionNonce: active?.sessionNonce || generatePlayerUuid(),
      retryCount,
      usedContinueAd: Boolean(active?.usedContinueAd || rawResult.usedContinueAd),
    };

    const { nextSave, enrichedResult } = recordCompletedSession(
      save,
      enrichedInput
    );
    const finalizedSave = markFirstRunOnboardingCompleted(nextSave);
    setSave(finalizedSave);
    setActiveSession(null);
    setLastResult(enrichedResult);
    window.scrollTo({ top: 0, behavior: 'auto' });

    const isFailure = Boolean(
      enrichedResult.isTimeExpired || enrichedResult.isBombExploded
    );
    analyticsClient.track(isFailure ? 'stage_failed' : 'stage_completed', {
      mode: enrichedResult.level.mode,
      tier: enrichedResult.level.tier,
      stageNumber: enrichedResult.level.id,
      durationMs: enrichedResult.timeMs,
      properties: {
        score: enrichedResult.score,
        stars: enrichedResult.earnedStars,
        accuracy: enrichedResult.accuracy,
        usedContinueAd: Boolean(enrichedResult.usedContinueAd),
      },
    });

    void submitCompletedRunWithQueue(finalizedSave, enrichedResult);
    void syncSaveToCloud(finalizedSave).then((cloudSave) => {
      if (cloudSave !== finalizedSave) {
        setSave(cloudSave);
      }
    });
  };

  const handleRetryStage = () => {
    if (!lastResult) return;
    const lvl = lastResult.level;
    const isFailure = Boolean(
      lastResult.isTimeExpired || lastResult.isBombExploded
    );
    const stageKey = `${getLevelKey(lvl.mode, lvl.tier, lvl.id)}${lastResult.isDaily ? ':daily' : ''}`;

    if (isFailure) {
      const currentTracker =
        stageRetryState && stageRetryState.key === stageKey
          ? stageRetryState
          : { key: stageKey, retryCount: 0, freeRetryUsed: false };

      if (!currentTracker.freeRetryUsed) {
        setStageRetryState({
          key: stageKey,
          retryCount: currentTracker.retryCount + 1,
          freeRetryUsed: true,
        });
        analyticsClient.track('stage_retried', {
          mode: lvl.mode,
          tier: lvl.tier,
          stageNumber: lvl.id,
          properties: { type: 'free_retry' },
        });
      } else {
        const res = consumeRetryTicket(save);
        if (!res.ok) return;
        setSave(res.nextSave);
        setStageRetryState({
          key: stageKey,
          retryCount: currentTracker.retryCount + 1,
          freeRetryUsed: true,
        });
        analyticsClient.track('stage_retried', {
          mode: lvl.mode,
          tier: lvl.tier,
          stageNumber: lvl.id,
          properties: {
            type: 'ticket_retry',
            remainingTickets: res.nextSave.retryTickets,
          },
        });
      }
    }

    launchLevel(lvl.mode, lvl.tier, lvl.id, lvl.playMode, {
      isDaily: lastResult.isDaily,
      forcedSeed: lvl.seed,
      forcedShape: lvl.layoutShape,
      isRetryAttempt: true,
      bypassTutorialCheck: true,
    });
  };

  const handleSpendHint = (cost: number) => {
    updateSave({ hintTokens: Math.max(0, save.hintTokens - cost) });
  };

  const handleSaveProfile = (name: string, avatarConfig: AvatarConfig) => {
    updateSave({
      profile: {
        ...save.profile,
        name,
        avatarConfig,
        avatar: avatarConfig.design,
      },
    });
  };

  const handleRewardApplied = (outcome: RewardValidationOutcome) => {
    setSave(outcome.nextSave);
    persistSave(outcome.nextSave);

    if (
      outcome.accepted &&
      (outcome.placement === 'success_pulse_points' ||
        outcome.placement === 'post_round_xp')
    ) {
      setLastResult((prev) =>
        prev
          ? {
              ...prev,
              pulsePointsRewardClaimed: true,
              rewardedXpClaimed: true,
            }
          : prev
      );
      void syncSaveToCloud(outcome.nextSave).then((cloudSave) => {
        if (cloudSave !== outcome.nextSave) {
          setSave(cloudSave);
        }
      });
    } else if (
      outcome.accepted &&
      outcome.placement === 'failure_continue' &&
      lastResult?.failureSnapshot
    ) {
      const targetResult = lastResult;
      setActiveRewardPlacement(null);
      launchLevel(
        targetResult.level.mode,
        targetResult.level.tier,
        targetResult.level.id,
        targetResult.level.playMode,
        {
          isDaily: targetResult.isDaily,
          forcedSeed: targetResult.level.seed,
          forcedShape: targetResult.level.layoutShape,
          resumeSnapshot: targetResult.failureSnapshot,
          extraTimeBonusMs: 15000,
          usedContinueAd: true,
          bypassTutorialCheck: true,
          isRetryAttempt: true,
        }
      );
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await deleteAccountRemote(save.profile.anonPlayerId);
    } catch {
      // Proceed cleanly with local wipe if offline
    }
    const afterSignOut = await signOutCloudAccount(save);
    void afterSignOut;
    const fresh = resetAllData();
    setSave(fresh);
    setIsAdmin(false);
    setShowAdminDashboard(false);
    setShowAccountSyncModal(false);
    setShowSettingsModal(false);
    setShowPrivacyModal(false);
    setActiveSession(null);
    setLastResult(null);
    setInitialStageView(null);
    setShowStartScreen(true);
  };

  const isFa = save.language === 'fa';
  const currentResultKey = lastResult
    ? `${getLevelKey(
        lastResult.level.mode,
        lastResult.level.tier,
        lastResult.level.id
      )}${lastResult.isDaily ? ':daily' : ''}`
    : '';
  const freeRetryAvailable =
    !stageRetryState ||
    stageRetryState.key !== currentResultKey ||
    !stageRetryState.freeRetryUsed;

  return (
    <ErrorBoundary>
      <ModeEnvironment
        mode={activeSession?.level.mode ?? 'dashboard'}
        appearance={save.appearanceMode}
        focusMode={save.focusMode}
        parityPolarity={parityPolarity}
      />

      {activeSession ? (
        <GamePlayArena
          key={activeSession.sessionKey}
          level={activeSession.level}
          save={save}
          isDaily={activeSession.isDaily}
          initialSnapshot={activeSession.resumeSnapshot}
          extraTimeBonusMs={activeSession.extraTimeBonusMs}
          pauseSignal={pauseSignal}
          onSpendHintToken={handleSpendHint}
          onToggleFocusMode={toggleFocusMode}
          onToggleMute={toggleMute}
          onParityChange={setParityPolarity}
          onOpenHelp={() => openModeHelp(activeSession.level.mode, true)}
          onComplete={handleStageComplete}
          onExit={() => setActiveSession(null)}
        />
      ) : lastResult ? (
        <ResultsScreen
          result={lastResult}
          save={save}
          language={save.language}
          freeRetryAvailable={freeRetryAvailable}
          onRetry={handleRetryStage}
          onContinueWithAd={
            lastResult.failureSnapshot && !lastResult.usedContinueAd
              ? () => setActiveRewardPlacement('failure_continue')
              : undefined
          }
          onNextStage={
            !lastResult.isDaily &&
            !(lastResult.isTimeExpired || lastResult.isBombExploded) &&
            lastResult.level.id < 360
              ? () =>
                  launchLevel(
                    lastResult.level.mode,
                    lastResult.level.tier,
                    lastResult.level.id + 1,
                    lastResult.level.playMode
                  )
              : undefined
          }
          onOpenStageMap={() => {
            const target = {
              mode: lastResult.level.mode,
              tier: lastResult.level.tier,
            };
            setLastResult(null);
            setShowStartScreen(false);
            setInitialStageView(target);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onWatchRewardedAd={() =>
            setActiveRewardPlacement('success_pulse_points')
          }
          onOpenHelp={() => openModeHelp(lastResult.level.mode)}
          onExit={() => {
            setLastResult(null);
            setInitialStageView(null);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
        />
      ) : showStartScreen ? (
        <StartScreen
          save={save}
          onEnterGame={() => {
            setInitialStageView(null);
            setShowStartScreen(false);
          }}
          onQuickContinue={handleContinueLast}
          onOpenSettings={() => setShowSettingsModal(true)}
          onOpenAbout={() => setShowAboutModal(true)}
          onOpenPrivacy={() => setShowPrivacyModal(true)}
          onToggleMute={toggleMute}
        />
      ) : (
        <MainDashboard
          save={save}
          progressionConfig={progressionConfig}
          initialStageView={initialStageView}
          isAdmin={isAdmin}
          onSelectMode={(mode) => {
            analyticsClient.track('mode_selected', { mode });
            setSetupMode(mode);
          }}
          onContinueLast={handleContinueLast}
          onQuickPlay={(mode, tier, levelId, playMode) =>
            launchLevel(mode, tier, levelId, playMode)
          }
          onToggleAppearance={() =>
            updateSave({
              appearanceMode: save.appearanceMode === 'dark' ? 'light' : 'dark',
            })
          }
          onToggleMute={toggleMute}
          onOpenStartScreen={() => setShowStartScreen(true)}
          onOpenAvatarProfile={() => setShowAvatarModal(true)}
          onOpenAccountSync={() => setShowAccountSyncModal(true)}
          onOpenAdminDashboard={
            isAdmin ? () => setShowAdminDashboard(true) : undefined
          }
          onOpenModeHelp={(mode) => openModeHelp(mode)}
          onOpenMissions={() => setShowMissionsModal(true)}
          onOpenAchievements={() => setShowAchievementsModal(true)}
          onOpenLeaderboard={() => {
            analyticsClient.track('leaderboard_opened');
            setShowLeaderboardModal(true);
          }}
          onOpenSettings={() => setShowSettingsModal(true)}
          onWatchRewardedAd={(placement) => setActiveRewardPlacement(placement)}
        />
      )}

      {/* Modals */}
      {setupMode && (
        <GameSetupModal
          mode={setupMode}
          save={save}
          progressionConfig={progressionConfig}
          onStart={(m, t, id, pm) => launchLevel(m, t, id, pm)}
          onWatchRewardedAd={(placement) => setActiveRewardPlacement(placement)}
          onOpenHelp={(m) => openModeHelp(m)}
          onClose={() => setSetupMode(null)}
        />
      )}

      {tutorialModal && (
        <ModeTutorialModal
          mode={tutorialModal.mode}
          language={save.language}
          isFirstTime={tutorialModal.isFirstTime}
          onConfirmPlay={() => {
            const pending = tutorialModal.pendingLaunch;
            if (tutorialModal.isFirstTime) {
              const nextSave = markFirstRunOnboardingCompleted(save);
              setSave(nextSave);
            }
            setTutorialModal(null);
            if (pending) {
              launchLevel(
                pending.mode,
                pending.tier,
                pending.levelId,
                pending.playMode,
                {
                  ...pending.options,
                  bypassTutorialCheck: true,
                }
              );
            }
          }}
          onSkip={
            tutorialModal.isFirstTime
              ? () => {
                  const pending = tutorialModal.pendingLaunch;
                  const nextSave = markFirstRunOnboardingCompleted(save);
                  setSave(nextSave);
                  analyticsClient.track('tutorial_skipped', {
                    mode: tutorialModal.mode,
                  });
                  setTutorialModal(null);
                  if (pending) {
                    launchLevel(
                      pending.mode,
                      pending.tier,
                      pending.levelId,
                      pending.playMode,
                      {
                        ...pending.options,
                        bypassTutorialCheck: true,
                      }
                    );
                  }
                }
              : undefined
          }
          onClose={() => {
            if (tutorialModal.isFirstTime) {
              setSave(markFirstRunOnboardingCompleted(save));
            }
            setTutorialModal(null);
          }}
        />
      )}

      {showAvatarModal && (
        <AvatarCustomizerModal
          name={save.profile.name}
          config={save.profile.avatarConfig}
          unlockedCosmetics={save.unlockedCosmetics}
          language={save.language}
          onSave={handleSaveProfile}
          onClose={() => setShowAvatarModal(false)}
        />
      )}

      {showMissionsModal && (
        <MissionCenterModal
          save={save}
          onStartDaily={(mode, opts) =>
            launchLevel(mode, opts?.tier ?? 'medium', 1, 'manual', {
              isDaily: true,
              forcedSeed: opts?.seedCode ?? `DAILY-${getTodayDateString()}-${mode}`,
            })
          }
          onWatchRewardedAd={(placement) => setActiveRewardPlacement(placement)}
          onClose={() => setShowMissionsModal(false)}
        />
      )}

      {showAchievementsModal && (
        <AchievementsModal
          save={save}
          onClose={() => setShowAchievementsModal(false)}
        />
      )}

      {showLeaderboardModal && (
        <WeeklyLeaderboardModal
          save={save}
          onClose={() => setShowLeaderboardModal(false)}
        />
      )}

      {showAccountSyncModal && (
        <AccountSyncModal
          save={save}
          isAdmin={isAdmin}
          onSaveChange={(next) => setSave(next)}
          onAdminDetected={(flag) => setIsAdmin(flag)}
          onOpenAdminDashboard={() => {
            setShowAccountSyncModal(false);
            if (isAdmin) setShowAdminDashboard(true);
          }}
          onClose={() => setShowAccountSyncModal(false)}
        />
      )}

      {showAdminDashboard && isAdmin && (
        <AdminDashboard
          language={save.language}
          onConfigUpdated={(cfg) => {
            setActiveProgressionConfig(cfg);
            setProgressionConfig(cfg);
          }}
          onClose={() => setShowAdminDashboard(false)}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          save={save}
          onUpdate={updateSave}
          onResetAll={() => setSave(resetAllData())}
          onDeleteAccount={handleDeleteAccount}
          onOpenAccountSync={() => {
            setShowSettingsModal(false);
            setShowAccountSyncModal(true);
          }}
          onOpenAbout={() => setShowAboutModal(true)}
          onOpenPrivacy={() => setShowPrivacyModal(true)}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {showAboutModal && (
        <AboutGameModal
          language={save.language}
          onClose={() => setShowAboutModal(false)}
        />
      )}

      {showPrivacyModal && (
        <PrivacyPolicyModal
          language={save.language}
          analyticsConsent={save.analyticsConsent}
          onToggleAnalyticsConsent={(enabled) =>
            updateSave({ analyticsConsent: enabled })
          }
          onDeleteAccount={handleDeleteAccount}
          onClose={() => setShowPrivacyModal(false)}
        />
      )}

      {activeRewardPlacement && (
        <RewardedAdModal
          placement={activeRewardPlacement}
          save={save}
          language={save.language}
          mode={lastResult?.level.mode}
          stageNumber={lastResult?.level.id}
          onRewardApplied={handleRewardApplied}
          onClose={() => setActiveRewardPlacement(null)}
        />
      )}

      {showExitAppConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="game-panel w-full max-w-sm p-6 text-center space-y-5 animate-stage-enter border-rose-500/45">
            <div className="mx-auto w-12 h-12 rounded-2xl border border-rose-500/50 bg-rose-500/12 flex items-center justify-center text-rose-600 dark:text-[#ff6b85]">
              <LogOut className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-black text-slate-900 dark:text-white">
                {isFa ? 'خروج از نئون پالس؟' : 'Exit Neon Pulse?'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {isFa
                  ? 'تمام امتیازها و مراحل شما به‌صورت محلی ذخیره شده‌اند.'
                  : 'All scores and progress are saved locally on your device.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowExitAppConfirm(false)}
                className="min-h-[44px] py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {isFa ? 'ماندن در بازی' : 'Stay'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitAppConfirm(false);
                  void exitAndroidApp();
                }}
                className="min-h-[44px] py-2.5 rounded-xl bg-rose-600 text-white text-xs font-black"
              >
                {isFa ? 'خروج' : 'Exit App'}
              </button>
            </div>
          </div>
        </div>
      )}

      {save.analyticsConsent === null && !activeSession && (
        <aside
          role="dialog"
          aria-label={isFa ? 'رضایت ارسال آمار ناشناس' : 'Anonymous Analytics Consent'}
          className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:end-4 sm:max-w-md z-40 game-panel p-4 border-emerald-500/45 dark:border-[#2EF8A0]/45 shadow-xl space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-[#2EF8A0] shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              <div className="font-black text-slate-900 dark:text-white mb-0.5">
                {isFa ? 'بهبود مراحل با آمار کاملاً ناشناس' : 'Help Improve Stages (Optional)'}
              </div>
              {isFa
                ? 'آیا اجازه می‌دهید آمار کاملاً ناشناس مراحل (بدون نام، ایمیل یا شناسه گوشی) برای بهبود سختی بازی ارسال شود؟ پیش‌فرض غیرفعال است.'
                : 'Allow anonymous stage difficulty metrics (zero personal data)? Analytics stay off unless you opt in.'}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => updateSave({ analyticsConsent: false })}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {isFa ? 'خیر، فقط محلی' : 'Decline'}
            </button>
            <button
              type="button"
              onClick={() => updateSave({ analyticsConsent: true })}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-600 dark:bg-[#2EF8A0] text-white dark:text-slate-950 text-xs font-black"
            >
              {isFa ? 'پذیرش آمار ناشناس' : 'Allow Anonymous'}
            </button>
          </div>
        </aside>
      )}
    </ErrorBoundary>
  );
}

export default App;
