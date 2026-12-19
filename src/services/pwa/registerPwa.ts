import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';

export function registerPwaServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  // Native Capacitor apps serve bundled assets directly; do not register a web SW.
  try {
    if (Capacitor.isNativePlatform()) {
      return;
    }
  } catch {
    // Continue on standard web browsers if Capacitor probe fails
  }

  registerSW({
    immediate: true,
    onRegisterError(error) {
      console.warn('[PWA] Service worker registration skipped:', error);
    },
  });
}
