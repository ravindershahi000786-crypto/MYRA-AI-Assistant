import { useEffect, useRef } from 'react';
import type { LiveSessionStatus } from '../types';

interface AcousticOrbProps {
  status: LiveSessionStatus;
  inputLevel: number;
  outputLevel: number;
  muted: boolean;
  isDark: boolean;
}

/**
 * Minimalist concentric acoustic ring visualizer driven by real audio RMS levels.
 */
export function AcousticOrb({
  status,
  inputLevel,
  outputLevel,
  muted,
  isDark,
}: AcousticOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    status,
    inputLevel,
    outputLevel,
    muted,
    isDark,
  });

  useEffect(() => {
    stateRef.current = { status, inputLevel, outputLevel, muted, isDark };
  }, [status, inputLevel, outputLevel, muted, isDark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    let smoothLevel = 0;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const render = () => {
      const { status: st, inputLevel: inLvl, outputLevel: outLvl, muted: isMuted, isDark: dark } =
        stateRef.current;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = 240;
      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;

      const targetLevel =
        st === 'speaking'
          ? Math.max(0.18, outLvl)
          : st === 'listening' && !isMuted
            ? Math.max(0.06, inLvl)
            : st === 'connecting'
              ? 0.14
              : 0.02;

      smoothLevel += (targetLevel - smoothLevel) * 0.16;
      if (!prefersReducedMotion) {
        phase += st === 'speaking' ? 0.055 : st === 'listening' ? 0.03 : 0.015;
      }

      // Color selection: Forest Teal when listening/idle, Warm Amber when MYRA speaks, Slate when muted/error
      const primaryRgb =
        st === 'speaking'
          ? dark
            ? '245, 158, 11'
            : '180, 83, 9'
          : st === 'error'
            ? '220, 38, 38'
            : isMuted
              ? dark
                ? '113, 113, 122'
                : '161, 161, 170'
              : dark
                ? '45, 212, 191'
                : '15, 118, 110';

      // Outer subtle harmonic rings
      const ringCount = 3;
      for (let r = 0; r < ringCount; r++) {
        const baseRadius = 56 + r * 19 + smoothLevel * (22 + r * 10);
        const alpha = Math.max(0.05, 0.24 - r * 0.065 + smoothLevel * 0.14);

        ctx.beginPath();
        const points = 96;
        for (let i = 0; i <= points; i++) {
          const angle = (i / points) * Math.PI * 2;
          const wave =
            st === 'idle' || st === 'error'
              ? 0
              : Math.sin(angle * (3 + r) + phase * (1 + r * 0.35)) *
                  (2.5 + smoothLevel * 10) +
                Math.cos(angle * 2 - phase * 0.8) * (1.5 + smoothLevel * 5);
          const radius = baseRadius + wave;
          const x = cx + Math.cos(angle) * radius;
          const y = cy + Math.sin(angle) * radius;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = `rgba(${primaryRgb}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = r === 0 ? 2 : 1.25;
        ctx.stroke();
      }

      // Inner solid acoustic core
      const coreRadius = 42 + smoothLevel * 8;
      const grad = ctx.createRadialGradient(
        cx,
        cy,
        4,
        cx,
        cy,
        coreRadius
      );
      grad.addColorStop(0, `rgba(${primaryRgb}, 0.28)`);
      grad.addColorStop(1, `rgba(${primaryRgb}, 0.06)`);

      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = `rgba(${primaryRgb}, 0.65)`;
      ctx.lineWidth = 1.75;
      ctx.stroke();

      // Center delicate equalizer bars driven by live amplitude
      const barCount = 5;
      const barWidth = 3.5;
      const barGap = 5.5;
      const totalWidth = barCount * barWidth + (barCount - 1) * barGap;
      const startX = cx - totalWidth / 2;

      for (let b = 0; b < barCount; b++) {
        const distFromCenter = Math.abs(b - 2);
        const factor = 1 - distFromCenter * 0.22;
        const dynamicH =
          st === 'idle' || isMuted
            ? 8 + factor * 6
            : 10 +
              factor *
                (14 +
                  smoothLevel * 32 * (0.65 + 0.35 * Math.sin(phase * 2.2 + b * 1.1)));
        const x = startX + b * (barWidth + barGap);
        const y = cy - dynamicH / 2;

        ctx.fillStyle = `rgba(${primaryRgb}, 0.92)`;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, dynamicH, 2);
        ctx.fill();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative flex items-center justify-center">
      <canvas
        ref={canvasRef}
        style={{ width: 240, height: 240 }}
        aria-label="MYRA live audio level indicator"
        className="block select-none"
      />
    </div>
  );
}
