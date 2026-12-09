import React, { useId, useState } from 'react';
import { AvatarCharacterDesign, AvatarConfig } from '../../types/game';

import heroShinobi from '../../assets/images/hero_avatar_shinobi_1795459464653.jpg';
import heroMecha from '../../assets/images/hero_avatar_mecha_1795459464420.jpg';
import heroKitsune from '../../assets/images/hero_avatar_kitsune_1795459464949.jpg';
import heroAce from '../../assets/images/hero_avatar_ace_1795459465334.jpg';
import heroViper from '../../assets/images/hero_avatar_viper_1795459466653.jpg';
import heroValkyrie from '../../assets/images/hero_avatar_valkyrie_1795459466327.jpg';

const AVATAR_ARTWORK: Record<AvatarCharacterDesign, string> = {
  futuristic: heroShinobi,
  robot: heroMecha,
  abstract: heroKitsune,
  explorer: heroAce,
  scholar: heroViper,
  sentinel: heroValkyrie,
};

interface AvatarDisplayProps {
  config: AvatarConfig;
  size?: number;
  className?: string;
  reducedMotion?: boolean;
}

export const AvatarDisplay: React.FC<AvatarDisplayProps> = ({
  config,
  size = 56,
  className = '',
  reducedMotion = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);

  const primary = config.primaryColor || '#00FFD1';
  const secondary = config.secondaryColor || '#F82D97';
  const portraitSrc = AVATAR_ARTWORK[config.design] ?? heroShinobi;

  const frameStroke = (() => {
    switch (config.frame) {
      case 'circuit':
        return primary;
      case 'pulse':
        return secondary;
      case 'diamond':
        return '#38bdf8';
      case 'elite':
        return '#f59e0b';
      default:
        return primary;
    }
  })();

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden bg-slate-950 select-none ring-1 ring-white/10 ${
        config.frame === 'diamond' ? 'rounded-xl' : 'rounded-2xl'
      } ${className}`}
      style={{
        width: size,
        height: size,
        border: `2px solid ${frameStroke}`,
        boxShadow:
          reducedMotion || config.frame === 'clean'
            ? undefined
            : `0 0 22px ${frameStroke}88, 0 0 42px ${secondary}33, inset 0 0 16px ${primary}44`,
      }}
    >
      {/* Bespoke Neon Game Hero Illustration with Graceful SVG Fallback */}
      {!imgFailed ? (
        <img
          src={portraitSrc}
          alt={config.design}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top scale-[1.08] saturate-[1.18] contrast-[1.08]"
          draggable={false}
        />
      ) : (
        <svg viewBox="0 0 100 100" className="w-full h-full" aria-label={config.design}>
          <defs>
            <linearGradient id={`fbGrad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#090e1f" />
              <stop offset="55%" stopColor={primary} stopOpacity="0.35" />
              <stop offset="100%" stopColor={secondary} stopOpacity="0.38" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" fill={`url(#fbGrad-${uid})`} />
          <circle cx="50" cy="40" r="18" fill={primary} fillOpacity="0.82" />
          <path d="M22 94 C26 68, 74 68, 78 94 Z" fill={secondary} fillOpacity="0.82" />
        </svg>
      )}

      {/* Subtle Bottom Rim Vignette + Color Mood Tint */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `linear-gradient(180deg, transparent 58%, rgba(4, 7, 18, 0.55) 100%), radial-gradient(circle at 85% 15%, ${secondary}22, transparent 48%)`,
        }}
      />

      {/* Crisp Neon Frame & Accessory SVG Overlay */}
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        {(config.frame === 'circuit' || config.frame === 'elite') && (
          <path
            d="M6 18 V6 H18 M82 6 H94 V18 M6 82 V94 H18 M82 94 H94 V82"
            fill="none"
            stroke={frameStroke}
            strokeWidth="3"
            strokeLinecap="round"
          />
        )}

        {config.frame === 'diamond' && (
          <polygon
            points="50,3 97,50 50,97 3,50"
            fill="none"
            stroke={frameStroke}
            strokeOpacity="0.7"
            strokeWidth="2"
          />
        )}

        {config.accessory === 'crown' && (
          <path
            d="M34 19 L39 7 L45 14 L50 5 L55 14 L61 7 L66 19 Z"
            fill="#fbbf24"
            stroke="#0f172a"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        )}

        {config.accessory === 'halo' && (
          <ellipse
            cx="50"
            cy="10"
            rx="19"
            ry="4"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="2.6"
          />
        )}

        {config.accessory === 'antenna' && (
          <g>
            <line
              x1="78"
              y1="26"
              x2="86"
              y2="9"
              stroke={primary}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle cx="86" cy="9" r="3.8" fill={secondary} stroke="#ffffff" strokeWidth="1.2" />
          </g>
        )}

        {config.accessory === 'visor' && (
          <path
            d="M26 39 H74"
            stroke={primary}
            strokeOpacity="0.65"
            strokeWidth="2.2"
            strokeDasharray="6 4"
            strokeLinecap="round"
          />
        )}

        {config.accessory === 'glasses' && (
          <g stroke={secondary} strokeWidth="2" fill="none" strokeOpacity="0.85">
            <rect x="10" y="76" width="14" height="8" rx="2" />
            <rect x="27" y="76" width="14" height="8" rx="2" />
            <line x1="24" y1="80" x2="27" y2="80" />
          </g>
        )}

        {config.accessory === 'headphones' && (
          <g>
            <rect x="5" y="34" width="6" height="18" rx="3" fill={primary} stroke="#0f172a" strokeWidth="1.3" />
            <rect x="89" y="34" width="6" height="18" rx="3" fill={primary} stroke="#0f172a" strokeWidth="1.3" />
          </g>
        )}
      </svg>
    </div>
  );
};
