import React from 'react';

export interface BurstEvent {
  id: number;
  xPercent: number;
  yPercent: number;
  color: string;
}

interface ParticleBurstOverlayProps {
  bursts: BurstEvent[];
  disabled?: boolean;
}

const SPARK_VECTORS = [
  { px: '0px', py: '-46px', size: 'w-2.5 h-2.5' },
  { px: '34px', py: '-34px', size: 'w-2 h-2' },
  { px: '48px', py: '0px', size: 'w-2.5 h-2.5' },
  { px: '32px', py: '32px', size: 'w-2 h-2' },
  { px: '0px', py: '48px', size: 'w-2.5 h-2.5' },
  { px: '-34px', py: '34px', size: 'w-2 h-2' },
  { px: '-48px', py: '0px', size: 'w-2.5 h-2.5' },
  { px: '-32px', py: '-32px', size: 'w-2 h-2' },
];

/**
 * Dynamic multi-shard neon particle burst overlay for gameplay tile hits.
 * Uses GPU compositor transforms only and mutes cleanly in Focus Mode / Reduced Motion.
 */
export const ParticleBurstOverlay: React.FC<ParticleBurstOverlayProps> = ({
  bursts,
  disabled = false,
}) => {
  if (disabled || bursts.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none overflow-hidden z-10"
    >
      {bursts.map((b) => (
        <React.Fragment key={b.id}>
          {/* Shockwave Pulse Ring */}
          <div
            style={{
              left: `${b.xPercent}%`,
              top: `${b.yPercent}%`,
              borderColor: b.color,
              boxShadow: `0 0 22px ${b.color}`,
            }}
            className="absolute w-16 h-16 rounded-full border-2 animate-burst-ring"
          />

          {/* 8 Radial Neon Spark Shards */}
          {SPARK_VECTORS.map((vec, idx) => (
            <span
              key={idx}
              style={
                {
                  left: `${b.xPercent}%`,
                  top: `${b.yPercent}%`,
                  backgroundColor: b.color,
                  boxShadow: `0 0 12px ${b.color}, 0 0 22px ${b.color}`,
                  '--px': vec.px,
                  '--py': vec.py,
                } as React.CSSProperties
              }
              className={`absolute rounded-full animate-neon-spark ${vec.size}`}
            />
          ))}
        </React.Fragment>
      ))}
    </div>
  );
};
