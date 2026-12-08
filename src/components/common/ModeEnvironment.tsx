import React, { useEffect, useRef, useState } from 'react';
import {
  AppearanceMode,
  FocusModeSettings,
  GameMode,
  ParityRule,
} from '../../types/game';

import neonArcadeVoid from '../../assets/images/neon_arcade_void_1794585594641.jpg';

interface ModeEnvironmentProps {
  mode: GameMode | 'dashboard';
  appearance: AppearanceMode;
  focusMode: FocusModeSettings;
  parityPolarity?: ParityRule;
}

function getModePaletteRgb(
  mode: GameMode | 'dashboard',
  parityPolarity: ParityRule
): { primary: string; secondary: string; tertiary: string } {
  switch (mode) {
    case 'shadow_memory':
      return { primary: '139, 0, 255', secondary: '197, 1, 226', tertiary: '1, 196, 231' };
    case 'sudden_death':
      return { primary: '255, 5, 52', secondary: '255, 106, 0', tertiary: '248, 45, 151' };
    case 'color_pulse':
      return parityPolarity === 'even'
        ? { primary: '1, 196, 231', secondary: '46, 248, 160', tertiary: '0, 255, 209' }
        : { primary: '248, 45, 151', secondary: '197, 1, 226', tertiary: '255, 5, 52' };
    case 'rule_switch':
      return { primary: '46, 248, 160', secondary: '0, 255, 209', tertiary: '1, 196, 231' };
    case 'number_rush':
      return { primary: '1, 196, 231', secondary: '0, 255, 209', tertiary: '248, 45, 151' };
    default:
      return { primary: '0, 255, 209', secondary: '248, 45, 151', tertiary: '197, 1, 226' };
  }
}

interface NeonParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  colorSlot: 0 | 1 | 2;
}

interface InteractiveSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  r: number;
  colorSlot: 0 | 1 | 2;
}

/**
 * Dual-Stage Mode Environment:
 * - Menu ('dashboard'): Neon Arcade Portal backdrop with interactive neon particles
 * - In-Game (mode !== 'dashboard'): Dedicated distraction-free Tactical Grid Arena
 *   with crisp geometric lattice & subtle mode-colored peripheral aura (zero cluttered photos behind tiles!)
 */
export const ModeEnvironment: React.FC<ModeEnvironmentProps> = ({
  mode,
  appearance,
  focusMode,
  parityPolarity = 'even',
}) => {
  const isDark = appearance === 'dark';
  const isInGame = mode !== 'dashboard';
  const [imgFailed, setImgFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const shouldAnimateDashboardCanvas =
    !isInGame &&
    !focusMode.enabled &&
    focusMode.visualDistractions !== 'off' &&
    focusMode.backgroundMovement &&
    focusMode.animationIntensity !== 'none';

  useEffect(() => {
    if (!shouldAnimateDashboardCanvas) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let timeSec = 0;

    const pointer = { x: width * 0.5, y: height * 0.45, active: false };

    const particles: NeonParticle[] = Array.from({ length: 44 }, (_, i) => {
      const angle = (i * 137.5 * Math.PI) / 180;
      const speed = 16 + (i % 5) * 8;
      return {
        x: (((i * 73 + 17) % 100) / 100) * width,
        y: (((i * 41 + 29) % 100) / 100) * height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 6,
        r: 1.7 + (i % 4) * 0.85,
        phase: i * 0.52,
        colorSlot: (i % 3) as 0 | 1 | 2,
      };
    });

    const sparks: InteractiveSpark[] = [];

    const spawnPointerSparks = (px: number, py: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.45;
        const speed = 55 + Math.random() * 130;
        sparks.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.3,
          r: 1.8 + Math.random() * 2.0,
          colorSlot: (i % 3) as 0 | 1 | 2,
        });
      }
      if (sparks.length > 80) {
        sparks.splice(0, sparks.length - 80);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      spawnPointerSparks(e.clientX, e.clientY, 8);
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const prevW = width || 1;
      const prevH = height || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      for (const p of particles) {
        p.x = (p.x / prevW) * width;
        p.y = (p.y / prevH) * height;
      }
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const palette = getModePaletteRgb(mode, parityPolarity);
    const colors = [palette.primary, palette.secondary, palette.tertiary];
    const linkDist = Math.min(130, Math.max(85, Math.min(width, height) * 0.15));
    let lastTs = performance.now();

    const draw = (now: number) => {
      const dtMs = Math.min(48, Math.max(0, now - lastTs));
      const dt = dtMs * 0.001;
      lastTs = now;
      timeSec += dt;

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.44;
      const gCenter = ctx.createRadialGradient(
        cx + Math.sin(timeSec * 0.35) * 60,
        cy + Math.cos(timeSec * 0.25) * 40,
        0,
        cx,
        cy,
        Math.max(width, height) * 0.62
      );
      gCenter.addColorStop(0, `rgba(${palette.primary}, ${isDark ? 0.14 : 0.06})`);
      gCenter.addColorStop(0.55, `rgba(${palette.secondary}, ${isDark ? 0.07 : 0.03})`);
      gCenter.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gCenter;
      ctx.fillRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (pointer.active) {
          const dx = pointer.x - p.x;
          const dy = pointer.y - p.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 900 && distSq < 44000) {
            const dist = Math.sqrt(distSq);
            p.vx += (dx / dist) * 22 * dt;
            p.vy += (dy / dist) * 22 * dt;
          }
        }

        const speed = Math.hypot(p.vx, p.vy);
        if (speed > 56) {
          p.vx *= 56 / speed;
          p.vy *= 56 / speed;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (p.x < -16) p.x = width + 16;
        if (p.x > width + 16) p.x = -16;
        if (p.y < -16) p.y = height + 16;
        if (p.y > height + 16) p.y = -16;

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const alpha = (1 - dist / linkDist) * (isDark ? 0.2 : 0.09);
            ctx.strokeStyle = `rgba(${colors[p.colorSlot]}, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }

        const twinkle = 0.55 + 0.45 * Math.sin(timeSec * 2.2 + p.phase);
        const rgb = colors[p.colorSlot];

        ctx.fillStyle = `rgba(${rgb}, ${(isDark ? 0.2 : 0.08) * twinkle})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(${rgb}, ${(isDark ? 0.88 : 0.42) * twinkle})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.94;
        s.vy *= 0.94;
        const progress = s.life / s.maxLife;
        const alpha = (1 - progress) * (isDark ? 0.9 : 0.55);
        const rgb = colors[s.colorSlot];

        ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (1 - progress * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [isDark, mode, parityPolarity, shouldAnimateDashboardCanvas]);

  if (focusMode.enabled) {
    return (
      <div
        aria-hidden="true"
        className={`fixed inset-0 -z-10 transition-colors duration-200 ${
          isDark
            ? focusMode.highContrast
              ? 'bg-[#03050a]'
              : 'bg-[#0b101b]'
            : focusMode.highContrast
              ? 'bg-white'
              : 'bg-[#f4f7fb]'
        }`}
      />
    );
  }

  // Dedicated Clean In-Game Arena Background (distinct from Menu!)
  if (isInGame) {
    const palette = getModePaletteRgb(mode, parityPolarity);
    return (
      <div
        aria-hidden="true"
        className={`fixed inset-0 -z-10 overflow-hidden pointer-events-none ${
          isDark ? 'bg-[#030713]' : 'bg-[#e8eef7]'
        }`}
      >
        {/* Crisp Tactical Perspective Grid Lattice */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDark
              ? `linear-gradient(to right, rgba(${palette.primary}, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(${palette.primary}, 0.08) 1px, transparent 1px)`
              : `linear-gradient(to right, rgba(15, 23, 42, 0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.055) 1px, transparent 1px)`,
            backgroundSize: '44px 44px',
          }}
        />
        {/* Peripheral Mode-Tinted Ambient Arena Glow (keeps center crystal clear for tiles) */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDark
              ? `radial-gradient(circle at 12% 15%, rgba(${palette.primary}, 0.22), transparent 44%), radial-gradient(circle at 88% 85%, rgba(${palette.secondary}, 0.20), transparent 46%), radial-gradient(circle at 50% 50%, rgba(3, 7, 19, 0.45), rgba(2, 4, 11, 0.86) 82%)`
              : `radial-gradient(circle at 15% 15%, rgba(${palette.primary}, 0.14), transparent 45%), radial-gradient(circle at 85% 85%, rgba(${palette.secondary}, 0.12), transparent 45%), linear-gradient(180deg, rgba(241, 245, 249, 0.45) 0%, rgba(226, 232, 240, 0.72) 100%)`,
          }}
        />
      </div>
    );
  }

  // Main Menu Backdrop
  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 -z-10 overflow-hidden pointer-events-none ${
        isDark ? 'bg-[#040712]' : 'bg-[#eef2f8]'
      }`}
    >
      {!imgFailed && (
        <img
          src={neonArcadeVoid}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover object-center transition-opacity duration-500 ${
            isDark ? 'opacity-72' : 'opacity-10'
          }`}
        />
      )}

      <div
        className="absolute inset-0"
        style={{
          backgroundImage: isDark
            ? 'radial-gradient(circle at 50% 42%, rgba(4,7,18,0.34), rgba(3,5,14,0.82) 84%)'
            : 'linear-gradient(180deg, rgba(241,245,249,0.86) 0%, rgba(232,238,248,0.95) 100%)',
        }}
      />

      {shouldAnimateDashboardCanvas && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
      )}
    </div>
  );
};
