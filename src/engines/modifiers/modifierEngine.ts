import {
  DriftingIntensity,
  DriftingPattern,
  LayoutNode,
  StealthIntensity,
} from '../../types/game';

export interface DriftedPosition {
  xPercent: number;
  yPercent: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getAmplitudePercent(intensity: DriftingIntensity, tileSize: number): number {
  const maxSafe = Math.max(0.9, tileSize * 0.16);
  switch (intensity) {
    case 'off':
      return 0;
    case 'gentle':
      return Math.min(1.4, maxSafe * 0.55);
    case 'moderate':
      return Math.min(2.0, maxSafe * 0.8);
    case 'dynamic':
      return Math.min(2.6, maxSafe * 1.0);
  }
}

function getSpeedRadPerSec(intensity: DriftingIntensity, speedMultiplier = 1): number {
  const safeMult = Number.isFinite(speedMultiplier) ? Math.max(0.4, Math.min(1.8, speedMultiplier)) : 1;
  switch (intensity) {
    case 'off':
      return 0;
    case 'gentle':
      return 0.42 * safeMult;
    case 'moderate':
      return 0.62 * safeMult;
    case 'dynamic':
      return 0.84 * safeMult;
  }
}

export interface DriftOffset {
  dxPercent: number;
  dyPercent: number;
}

export function computeDriftOffsetPercent(
  idx: number,
  pattern: DriftingPattern,
  intensity: DriftingIntensity,
  elapsedSec: number,
  tileSize: number,
  speedMultiplier = 1
): DriftOffset {
  const safeElapsed = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const amp = getAmplitudePercent(intensity, tileSize);
  const speed = getSpeedRadPerSec(intensity, speedMultiplier);
  const phase = idx * 0.65;
  const t = safeElapsed * speed + phase;

  switch (pattern) {
    case 'horizontal':
      return { dxPercent: Math.sin(t) * amp * (idx % 2 === 0 ? 1 : -1), dyPercent: 0 };
    case 'vertical':
      return { dxPercent: 0, dyPercent: Math.sin(t) * amp * (idx % 2 === 0 ? 1 : -1) };
    case 'diagonal':
      return {
        dxPercent: Math.sin(t) * amp * 0.75,
        dyPercent: Math.sin(t) * amp * 0.75 * (idx % 2 === 0 ? 1 : -1),
      };
    case 'circular':
      return { dxPercent: Math.cos(t) * amp, dyPercent: Math.sin(t) * amp };
    case 'orbital': {
      const ringDir = idx % 2 === 0 ? 1 : -1;
      return {
        dxPercent: Math.cos(t * ringDir) * amp * 0.85,
        dyPercent: Math.sin(t * ringDir) * amp * 0.85,
      };
    }
    case 'controlled_random':
      return {
        dxPercent: Math.sin(t * 0.85 + idx * 1.1) * amp * 0.85,
        dyPercent: Math.cos(t * 1.15 + idx * 1.7) * amp * 0.85,
      };
    case 'alternating': {
      const cycle = Math.floor(safeElapsed / 4.8) % 2;
      return cycle === 0
        ? { dxPercent: Math.sin(t) * amp, dyPercent: 0 }
        : { dxPercent: 0, dyPercent: Math.sin(t) * amp };
    }
  }
}

/**
 * Computes smooth, unhurried drifting coordinates derived cleanly from immutable base anchors,
 * enforcing bounds clamping and minimum pairwise separation so tiles never overlap or clip on resize.
 */
export function computeDriftedPositions(
  baseNodes: LayoutNode[],
  pattern: DriftingPattern,
  intensity: DriftingIntensity,
  elapsedSec: number,
  reducedMotion: boolean,
  extraBoundsPad = 0,
  speedMultiplier = 1
): DriftedPosition[] {
  if (baseNodes.length === 0) return [];
  const tileSize = baseNodes[0].sizePercent ?? 14;
  const pad = Math.min(24, Math.max(tileSize * 0.56 + 1.5, 7.2) + Math.max(0, extraBoundsPad));

  if (intensity === 'off' || reducedMotion) {
    return baseNodes.map((n) => ({
      xPercent: clamp(n.xPercent, pad, 100 - pad),
      yPercent: clamp(n.yPercent, pad, 100 - pad),
    }));
  }

  const positions = baseNodes.map((node, idx) => {
    const { dxPercent, dyPercent } = computeDriftOffsetPercent(
      idx,
      pattern,
      intensity,
      elapsedSec,
      tileSize,
      speedMultiplier
    );
    return {
      xPercent: clamp(node.xPercent + dxPercent, pad, 100 - pad),
      yPercent: clamp(node.yPercent + dyPercent, pad, 100 - pad),
    };
  });

  // Lightweight pairwise separation guard so dynamic drift never collides adjacent tiles
  const minDist = tileSize * 1.04;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const dx = positions[j].xPercent - positions[i].xPercent;
        const dy = positions[j].yPercent - positions[i].yPercent;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.001 && dist < minDist) {
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          positions[i].xPercent = clamp(positions[i].xPercent - nx * push, pad, 100 - pad);
          positions[i].yPercent = clamp(positions[i].yPercent - ny * push, pad, 100 - pad);
          positions[j].xPercent = clamp(positions[j].xPercent + nx * push, pad, 100 - pad);
          positions[j].yPercent = clamp(positions[j].yPercent + ny * push, pad, 100 - pad);
        }
      }
    }
  }

  return positions;
}

/**
 * High-legibility Stealth opacity curves: keeps core numbers crisp and fair.
 */
export function computeStealthOpacity(
  intensity: StealthIntensity,
  tileIndex: number,
  elapsedSec: number,
  isTarget: boolean,
  reducedMotion: boolean
): number {
  if (intensity === 'off') return 1;
  if (reducedMotion) {
    return isTarget ? 0.94 : intensity === 'high' ? 0.65 : 0.78;
  }

  const wave = (Math.sin(elapsedSec * 1.25 + tileIndex * 0.85) + 1) / 2;

  switch (intensity) {
    case 'low':
      return isTarget ? 0.72 + wave * 0.28 : 0.62 + wave * 0.38;
    case 'medium':
      return isTarget ? 0.64 + wave * 0.36 : 0.52 + wave * 0.45;
    case 'high':
      return isTarget ? 0.58 + wave * 0.42 : 0.46 + wave * 0.48;
  }
}
