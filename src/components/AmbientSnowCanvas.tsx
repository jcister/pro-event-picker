import { useEffect, useRef } from 'react';
import { AmbientEffectType } from '../types/raffle';
import { hexToRgba } from '../utils/storage';

interface AmbientSnowCanvasProps {
  effect: AmbientEffectType;
  accentColor?: string;
  goldColor?: string;
}

interface AmbientParticle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  opacity: number;
  rotation: number;
  rotSpeed: number;
  variant: 0 | 1 | 2;
}

export function AmbientSnowCanvas({
  effect,
  accentColor = '#F2A7BE',
  goldColor = '#E5C17B',
}: AmbientSnowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (effect === 'none') return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let animId = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const count =
      effect === 'petals'
        ? Math.min(44, Math.max(20, Math.floor(width / 36)))
        : Math.min(64, Math.max(28, Math.floor(width / 26)));

    const particles: AmbientParticle[] = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius:
        effect === 'sparkles'
          ? 1.1 + Math.random() * 2.4
          : effect === 'petals'
            ? 3.2 + Math.random() * 4.2
            : 0.9 + Math.random() * 2.1,
      speedY:
        effect === 'sparkles'
          ? -(10 + Math.random() * 22)
          : effect === 'petals'
            ? 22 + Math.random() * 34
            : 14 + Math.random() * 26,
      driftAmp: effect === 'petals' ? 24 + Math.random() * 34 : 12 + Math.random() * 22,
      driftFreq: 0.35 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      opacity:
        effect === 'sparkles'
          ? 0.2 + Math.random() * 0.45
          : effect === 'petals'
            ? 0.22 + Math.random() * 0.32
            : 0.14 + Math.random() * 0.32,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2.2,
      variant: (idx % 3) as 0 | 1 | 2,
    }));

    let prev = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const timeSec = now / 1000;

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.y += p.speedY * dt;
        p.rotation += p.rotSpeed * dt;
        const x = p.x + Math.sin(timeSec * p.driftFreq + p.phase) * p.driftAmp;

        if (effect === 'sparkles') {
          if (p.y < -12) {
            p.y = height + 12;
            p.x = Math.random() * width;
          }
          const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(timeSec * 1.9 + p.phase));
          const alpha = p.opacity * twinkle;
          const color =
            p.variant === 0
              ? hexToRgba(goldColor, alpha)
              : p.variant === 1
                ? hexToRgba(accentColor, alpha * 0.85)
                : `rgba(250, 246, 247, ${alpha * 0.8})`;

          // Soft bokeh glow + star core
          const glow = ctx.createRadialGradient(x, p.y, 0, x, p.y, p.radius * 3.4);
          glow.addColorStop(0, color);
          glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(x, p.y, p.radius * 3.4, 0, Math.PI * 2);
          ctx.fill();

          if (p.variant === 0) {
            ctx.strokeStyle = hexToRgba(goldColor, Math.min(1, alpha * 1.35));
            ctx.lineWidth = 0.85;
            const arm = p.radius * 1.7;
            ctx.beginPath();
            ctx.moveTo(x - arm, p.y);
            ctx.lineTo(x + arm, p.y);
            ctx.moveTo(x, p.y - arm);
            ctx.lineTo(x, p.y + arm);
            ctx.stroke();
          }
        } else if (effect === 'petals') {
          if (p.y > height + 16) {
            p.y = -16;
            p.x = Math.random() * width;
          }
          const flutter = 0.45 + 0.55 * Math.abs(Math.cos(timeSec * 2.2 + p.phase));
          ctx.save();
          ctx.translate(x, p.y);
          ctx.rotate(p.rotation);
          ctx.scale(1, flutter);
          ctx.fillStyle =
            p.variant === 0
              ? hexToRgba(accentColor, p.opacity)
              : p.variant === 1
                ? hexToRgba(goldColor, p.opacity * 0.95)
                : `rgba(250, 246, 247, ${p.opacity * 0.72})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.radius, p.radius * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          // Gentle holiday snow & warm gold dust
          if (p.y > height + 8) {
            p.y = -8;
            p.x = Math.random() * width;
          }
          ctx.fillStyle =
            p.variant === 0
              ? hexToRgba(goldColor, p.opacity * 1.15)
              : `rgba(250, 246, 247, ${p.opacity})`;
          ctx.beginPath();
          ctx.arc(x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [effect, accentColor, goldColor]);

  if (effect === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}
