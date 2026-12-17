import { useEffect, useRef } from 'react';

interface ConfettiCanvasProps {
  active: boolean;
  burstKey?: string;
  colors?: string[];
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  tiltAngle: number;
  tiltSpeed: number;
  shape: 'ribbon' | 'diamond' | 'star' | 'flake';
  opacity: number;
  looping: boolean;
}

const DEFAULT_CONFETTI_COLORS = [
  '#E5C17B', // Champagne Gold
  '#F8E3AE', // Bright Gold
  '#B51A3E', // Gala Crimson
  '#F2A7BE', // Blush Rose
  '#FAF6F7', // Ivory
  '#E04D79', // Rose Accent
];

export function ConfettiCanvas({ active, burstKey, colors }: ConfettiCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paletteKey = colors?.join(',') ?? '';

  useEffect(() => {
    if (!active) return;

    const palette = colors && colors.length > 0 ? colors : DEFAULT_CONFETTI_COLORS;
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

    const pieces: ConfettiPiece[] = [];
    const shapes: ConfettiPiece['shape'][] = ['ribbon', 'ribbon', 'diamond', 'star', 'flake'];

    // 1. Immediate radial confetti pop right from the center where the Winner Modal appears!
    for (let i = 0; i < 85; i++) {
      const angle = (i / 85) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const speed = 260 + Math.random() * 540;
      pieces.push({
        x: width * 0.5 + (Math.random() - 0.5) * 60,
        y: height * 0.48 + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 140,
        width: 7 + Math.random() * 6,
        height: 11 + Math.random() * 9,
        color: palette[i % palette.length],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 11,
        tiltAngle: Math.random() * Math.PI * 2,
        tiltSpeed: 4 + Math.random() * 6,
        shape: shapes[i % shapes.length],
        opacity: 1,
        looping: false,
      });
    }

    // 2. Dual left & right stage confetti cannons firing upward around the modal
    for (let i = 0; i < 95; i++) {
      const fromLeft = i % 2 === 0;
      const angle = fromLeft
        ? -Math.PI * (0.18 + Math.random() * 0.28)
        : -Math.PI * (0.54 + Math.random() * 0.28);
      const speed = 480 + Math.random() * 580;
      pieces.push({
        x: fromLeft ? width * 0.08 : width * 0.92,
        y: height * 0.72,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        width: 6.5 + Math.random() * 6,
        height: 10 + Math.random() * 10,
        color: palette[(i + 1) % palette.length],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 10,
        tiltAngle: Math.random() * Math.PI * 2,
        tiltSpeed: 3 + Math.random() * 6,
        shape: shapes[i % shapes.length],
        opacity: 1,
        looping: false,
      });
    }

    // 3. Continuous cascading festive confetti shower while the modal remains open
    for (let i = 0; i < 85; i++) {
      pieces.push({
        x: Math.random() * width,
        y: -24 - Math.random() * height * 0.75,
        vx: (Math.random() - 0.5) * 75,
        vy: 95 + Math.random() * 145,
        width: 6 + Math.random() * 5.5,
        height: 9 + Math.random() * 9,
        color: palette[(i + 2) % palette.length],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 6,
        tiltAngle: Math.random() * Math.PI * 2,
        tiltSpeed: 2.5 + Math.random() * 5,
        shape: shapes[i % shapes.length],
        opacity: 0.94,
        looping: true,
      });
    }

    let prev = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      ctx.clearRect(0, 0, width, height);

      for (const p of pieces) {
        if (!p.looping && p.opacity <= 0.02) continue;

        // Gravity + natural fluttering air drag
        p.vy += 430 * dt;
        p.vx *= Math.pow(0.978, dt * 60);
        p.vy = Math.min(p.vy, 340);

        p.x += p.vx * dt + Math.sin(p.tiltAngle) * 32 * dt;
        p.y += p.vy * dt;
        p.rotation += p.rotationSpeed * dt;
        p.tiltAngle += p.tiltSpeed * dt;

        if (p.y > height + 30) {
          if (p.looping) {
            p.y = -20;
            p.x = Math.random() * width;
            p.vx = (Math.random() - 0.5) * 65;
            p.vy = 90 + Math.random() * 130;
          } else {
            p.opacity = 0;
            continue;
          }
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const scaleY = Math.max(0.2, Math.abs(Math.cos(p.tiltAngle)));
        ctx.scale(1, scaleY);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;

        if (p.shape === 'ribbon') {
          ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
        } else if (p.shape === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -p.height * 0.58);
          ctx.lineTo(p.width * 0.58, 0);
          ctx.lineTo(0, p.height * 0.58);
          ctx.lineTo(-p.width * 0.58, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'star') {
          const outerR = p.width * 0.65;
          const innerR = outerR * 0.45;
          ctx.beginPath();
          for (let s = 0; s < 10; s++) {
            const r = s % 2 === 0 ? outerR : innerR;
            const a = (s * Math.PI) / 5 - Math.PI / 2;
            if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.width * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [active, burstKey, paletteKey]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[60]"
    />
  );
}
