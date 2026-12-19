import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { AppearanceMode, HapticIntensity } from '../../types/game';

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function isNativeIos(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
  } catch {
    return false;
  }
}

export async function configureNativeStatusBar(appearance: AppearanceMode): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({
      style: appearance === 'dark' ? Style.Dark : Style.Light,
    });
    if (isNativeAndroid()) {
      await StatusBar.setBackgroundColor({
        color: appearance === 'dark' ? '#050814' : '#eef5ff',
      });
    }
  } catch {
    // Web / unsupported browser ignores status bar plugin cleanly
  }
}

export async function hideNativeSplash(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await SplashScreen.hide({ fadeOutDuration: 220 });
  } catch {
    // Ignore on web
  }
}

export function triggerNativeHaptic(
  intensity: HapticIntensity,
  pattern: 'tap' | 'error' | 'milestone' = 'tap'
): boolean {
  if (intensity === 'off' || !Capacitor.isNativePlatform()) {
    return false;
  }
  try {
    if (pattern === 'error') {
      void Haptics.notification({ type: NotificationType.Error }).catch(() => {});
    } else if (pattern === 'milestone') {
      void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    } else {
      const style =
        intensity === 'soft'
          ? ImpactStyle.Light
          : intensity === 'medium'
            ? ImpactStyle.Medium
            : ImpactStyle.Heavy;
      void Haptics.impact({ style }).catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export function subscribeAndroidLifecycle(handlers: {
  onBackButton: () => void;
  onBackground: () => void;
  onForeground: () => void;
}): () => void {
  const cleanups: Array<() => void> = [];

  const handleVisibility = () => {
    if (document.hidden) {
      handlers.onBackground();
    } else {
      handlers.onForeground();
    }
  };
  const handleBlur = () => handlers.onBackground();

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('blur', handleBlur);
  cleanups.push(() => {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('blur', handleBlur);
  });

  if (Capacitor.isNativePlatform()) {
    const backListenerPromise = CapApp.addListener('backButton', () => {
      handlers.onBackButton();
    });
    const stateListenerPromise = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        handlers.onForeground();
      } else {
        handlers.onBackground();
      }
    });

    cleanups.push(() => {
      void backListenerPromise.then((h) => h.remove()).catch(() => {});
      void stateListenerPromise.then((h) => h.remove()).catch(() => {});
    });
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

export async function exitAndroidApp(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await CapApp.exitApp();
  } catch {
    // Ignore on non-native webviews or iOS
  }
}
