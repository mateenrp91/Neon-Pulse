import React from 'react';
import { WifiOff } from 'lucide-react';
import { Language } from '../../types/game';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC<{ language: Language }> = ({ language }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  const isFa = language === 'fa';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-3 left-3 z-40 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-500/50 bg-slate-900/90 text-amber-300 text-[11px] font-bold shadow-lg backdrop-blur-sm pointer-events-none"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>{isFa ? 'حالت آفلاین — بازی محلی فعال است' : 'Offline Mode — Local play active'}</span>
    </div>
  );
};
