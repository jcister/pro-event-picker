import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { DrawState, Participant } from '../types/raffle';
import { holidayAudio } from '../utils/audio';
import { getSampleIconUrl } from '../utils/sampleIcons';
import {
  getContrastingInk,
  getSegmentColor,
  hexToRgba,
  secureRandom,
  secureRandomInt,
} from '../utils/storage';

const TWO_PI = Math.PI * 2;
const POINTER_ANGLE = -Math.PI / 2; // 12 o'clock

export interface SpinWheelHandle {
  spin: () => void;
}

interface SpinWheelCanvasProps {
  participants: Participant[];
  paletteId: string;
  spinDurationSeconds: number;
  drawState: DrawState;
  logoUrl?: string;
  primaryColor?: string;
  goldColor?: string;
  accentSoft?: string;
  bgBase?: string;
  expanded?: boolean;
  onSpinStart: () => void;
  onWinnerSelected: (winner: Participant) => void;
}

function getSegmentIndexAtPointer(rotation: number, count: number): number {
  if (count <= 0) return -1;
  const sliceAngle = TWO_PI / count;
  const relative = (((POINTER_ANGLE - rotation) % TWO_PI) + TWO_PI) % TWO_PI;
  return Math.floor(relative / sliceAngle) % count;
}

function truncateTextToFit(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 2 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export const SpinWheelCanvas = forwardRef<SpinWheelHandle, SpinWheelCanvasProps>(
  function SpinWheelCanvas(
    {
      participants,
      paletteId,
      spinDurationSeconds,
      drawState,
      logoUrl,
      primaryColor = '#B51A3E',
      goldColor = '#E5C17B',
      accentSoft = '#F2A7BE',
      bgBase = '#12090E',
      expanded = false,
      onSpinStart,
      onWinnerSelected,
    },
    ref
  ) {
    const resolvedLogoUrl = logoUrl || getSampleIconUrl(undefined);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const sealImgRef = useRef<HTMLImageElement | null>(null);
    const [sealVersion, setSealVersion] = useState(0);

    // Live animation state stored in refs for zero-jank 60fps canvas rendering
    const rotationRef = useRef<number>(0);
    const pointerBounceRef = useRef<number>(0);
    const pointerBounceVelRef = useRef<number>(0);
    const isSpinningRef = useRef<boolean>(false);
    const animFrameRef = useRef<number | null>(null);
    const lightPhaseRef = useRef<number>(0);
    const lastSegmentIdxRef = useRef<number>(-1);

    const [highlightedEntry, setHighlightedEntry] = useState<Participant | null>(
      participants[0] ?? null
    );
    const [canvasSize, setCanvasSize] = useState<number>(540);

    // Load active logo/seal dynamically whenever logoUrl changes
    useEffect(() => {
      let cancelled = false;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        sealImgRef.current = img;
        setSealVersion((v) => v + 1);
      };
      img.onerror = () => {
        if (cancelled) return;
        sealImgRef.current = null;
        setSealVersion((v) => v + 1);
      };
      img.src = resolvedLogoUrl;
      return () => {
        cancelled = true;
      };
    }, [resolvedLogoUrl]);

    // Keep highlighted entry synchronized when roster changes while idle
    useEffect(() => {
      if (!isSpinningRef.current) {
        if (participants.length === 0) {
          setHighlightedEntry(null);
        } else {
          const idx = getSegmentIndexAtPointer(rotationRef.current, participants.length);
          setHighlightedEntry(participants[idx] ?? participants[0]);
        }
      }
    }, [participants]);

    // Responsive high-DPI sizing via ResizeObserver
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const updateSize = () => {
        const rect = container.getBoundingClientRect();
        const available = Math.min(rect.width, rect.height > 200 ? rect.height : rect.width);
        const maxDim = expanded ? 700 : 600;
        const clamped = Math.max(220, Math.min(maxDim, Math.floor(available)));
        setCanvasSize(clamped);
      };

      updateSize();
      const observer = new ResizeObserver(updateSize);
      observer.observe(container);
      return () => observer.disconnect();
    }, [expanded]);

    // Core canvas renderer
    const drawWheel = useCallback(
      (rotation: number, pointerDeflection: number, lightPhase: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const size = canvasSize;
        if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
          canvas.width = size * dpr;
          canvas.height = size * dpr;
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, size, size);

        const cx = size / 2;
        const cy = size / 2 + 8; // Slight downward offset to give the 12 o'clock pointer crown room
        const outerRadius = size * 0.445;
        const wheelRadius = outerRadius - 14;
        const hubRadius = Math.max(44, wheelRadius * 0.215);

        // 1. Soft atmospheric stage halo behind the wheel
        const halo = ctx.createRadialGradient(cx, cy, wheelRadius * 0.65, cx, cy, outerRadius + 24);
        halo.addColorStop(0, hexToRgba(primaryColor, 0.3));
        halo.addColorStop(0.65, hexToRgba(goldColor, 0.1));
        halo.addColorStop(1, hexToRgba(bgBase, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, outerRadius + 24, 0, TWO_PI);
        ctx.fill();

        // 2. Formal brushed champagne-gold outer bezel
        const bezelGrad = ctx.createLinearGradient(cx - outerRadius, cy - outerRadius, cx + outerRadius, cy + outerRadius);
        bezelGrad.addColorStop(0, '#F0D59C');
        bezelGrad.addColorStop(0.28, '#9A7437');
        bezelGrad.addColorStop(0.55, goldColor);
        bezelGrad.addColorStop(0.82, '#6E4F22');
        bezelGrad.addColorStop(1, '#D8B36A');

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 8;
        ctx.fillStyle = bezelGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, outerRadius, 0, TWO_PI);
        ctx.fill();
        ctx.restore();

        // Inner dark velvet rim channel
        ctx.fillStyle = bgBase;
        ctx.beginPath();
        ctx.arc(cx, cy, outerRadius - 4, 0, TWO_PI);
        ctx.fill();

        // Subtle warm gala fairy bulbs along the outer bezel channel
        const bulbCount = 24;
        for (let i = 0; i < bulbCount; i++) {
          const a = (i / bulbCount) * TWO_PI;
          const bx = cx + Math.cos(a) * (outerRadius - 8.5);
          const by = cy + Math.sin(a) * (outerRadius - 8.5);
          const pulse = 0.55 + 0.45 * Math.sin(lightPhase + i * 0.85);
          const isWarmGold = i % 2 === 0;

          ctx.fillStyle = isWarmGold
            ? hexToRgba(goldColor, 0.45 + pulse * 0.55)
            : hexToRgba(accentSoft, 0.35 + pulse * 0.55);
          ctx.beginPath();
          ctx.arc(bx, by, 2.3, 0, TWO_PI);
          ctx.fill();
        }

        // Thin inner gold border ring around slices
        ctx.strokeStyle = hexToRgba(goldColor, 0.65);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, wheelRadius + 1, 0, TWO_PI);
        ctx.stroke();

        // 3. Draw Wheel Segments
        const count = participants.length;
        if (count === 0) {
          ctx.fillStyle = bgBase;
          ctx.beginPath();
          ctx.arc(cx, cy, wheelRadius, 0, TWO_PI);
          ctx.fill();

          ctx.fillStyle = '#C9AEB7';
          ctx.font = `500 15px ${cssFont('--font-sans')}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Add or import participants to spin', cx, cy + hubRadius + 40);
        } else {
          const sliceAngle = TWO_PI / count;
          const activeIndex = getSegmentIndexAtPointer(rotation, count);

          // Dynamic typography scale for 2 to 200+ participants
          const fontSize =
            count <= 8
              ? 15
              : count <= 16
                ? 13
                : count <= 28
                  ? 11.5
                  : count <= 48
                    ? 9.8
                    : count <= 80
                      ? 8.2
                      : 7;

          const showLabels = count <= 110;
          const textInnerR = hubRadius + 16;
          const textOuterR = wheelRadius - 18;
          const maxTextWidth = Math.max(40, textOuterR - textInnerR);

          for (let i = 0; i < count; i++) {
            const startAngle = rotation + i * sliceAngle;
            const endAngle = startAngle + sliceAngle;
            const midAngle = startAngle + sliceAngle / 2;
            const fillHex = getSegmentColor(participants[i], i, paletteId);

            // Slice fill with gentle satin depth
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, wheelRadius, startAngle, endAngle);
            ctx.closePath();

            ctx.fillStyle = fillHex;
            ctx.fill();

            // Subtle silk radial highlight
            const sheen = ctx.createRadialGradient(cx, cy, hubRadius, cx, cy, wheelRadius);
            sheen.addColorStop(0, 'rgba(0, 0, 0, 0.24)');
            sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
            sheen.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
            ctx.fillStyle = sheen;
            ctx.fill();

            // Subtle highlight glow for the slice currently under the pointer
            if (i === activeIndex && (isSpinningRef.current || drawState === 'CELEBRATING')) {
              ctx.fillStyle = count > 100 ? 'rgba(245, 222, 168, 0.52)' : 'rgba(255, 245, 224, 0.16)';
              ctx.fill();
            }

            // Crisp hairline divider between slices (starts outside hub for dense rosters to avoid crowding)
            ctx.strokeStyle =
              count > 140
                ? 'rgba(229, 193, 123, 0.14)'
                : count > 60
                  ? 'rgba(229, 193, 123, 0.24)'
                  : 'rgba(229, 193, 123, 0.42)';
            ctx.lineWidth = count > 140 ? 0.45 : count > 60 ? 0.65 : 1.1;
            const dividerStartR = count > 100 ? hubRadius + 6 : 0;
            ctx.beginPath();
            ctx.moveTo(
              cx + Math.cos(startAngle) * dividerStartR,
              cy + Math.sin(startAngle) * dividerStartR
            );
            ctx.lineTo(
              cx + Math.cos(startAngle) * wheelRadius,
              cy + Math.sin(startAngle) * wheelRadius
            );
            ctx.stroke();

            // Participant Label
            if (showLabels) {
              const ink = getContrastingInk(fillHex);
              ctx.save();
              ctx.translate(cx, cy);
              ctx.rotate(midAngle);

              ctx.fillStyle = ink;
              ctx.font = `600 ${fontSize}px ${cssFont('--font-sans')}`;
              ctx.textAlign = 'right';
              ctx.textBaseline = 'middle';

              const label = truncateTextToFit(ctx, participants[i].name, maxTextWidth);
              ctx.fillText(label, textOuterR, count <= 14 ? -5 : 0);

              if (count <= 14 && participants[i].department) {
                ctx.font = `400 ${Math.max(9.5, fontSize - 3.5)}px ${cssFont('--font-sans')}`;
                ctx.fillStyle = ink === '#FAF6F7' ? 'rgba(250, 246, 247, 0.72)' : 'rgba(27, 13, 20, 0.68)';
                const deptLabel = truncateTextToFit(ctx, participants[i].department, maxTextWidth - 8);
                ctx.fillText(deptLabel, textOuterR, 9);
              }

              ctx.restore();
            }
          }

          // 4. Brass Rim Pegs at segment boundaries (capped visually for very large pools)
          const pegStep = count > 48 ? Math.ceil(count / 36) : 1;
          for (let i = 0; i < count; i += pegStep) {
            const angle = rotation + i * sliceAngle;
            const px = cx + Math.cos(angle) * (wheelRadius - 4);
            const py = cy + Math.sin(angle) * (wheelRadius - 4);

            ctx.fillStyle = '#F5DCA4';
            ctx.beginPath();
            ctx.arc(px, py, count > 36 ? 2.2 : 3.2, 0, TWO_PI);
            ctx.fill();

            ctx.strokeStyle = '#5B3E16';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        // 5. Center Medallion Hub with Official UIC Seal
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 4;

        // Outer gold medallion ring
        const hubRingGrad = ctx.createLinearGradient(
          cx - hubRadius,
          cy - hubRadius,
          cx + hubRadius,
          cy + hubRadius
        );
        hubRingGrad.addColorStop(0, '#F5DDA4');
        hubRingGrad.addColorStop(0.5, '#C89B4C');
        hubRingGrad.addColorStop(1, '#F2D492');

        ctx.fillStyle = hubRingGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, hubRadius + 5, 0, TWO_PI);
        ctx.fill();
        ctx.restore();

        // Warm porcelain ivory circular field so crimson UIC seal pops with crystal clarity
        const ivoryGrad = ctx.createRadialGradient(
          cx - hubRadius * 0.2,
          cy - hubRadius * 0.2,
          4,
          cx,
          cy,
          hubRadius
        );
        ivoryGrad.addColorStop(0, '#FFFFFF');
        ivoryGrad.addColorStop(0.85, '#FAF4F5');
        ivoryGrad.addColorStop(1, '#EADCE0');

        ctx.fillStyle = ivoryGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, hubRadius, 0, TWO_PI);
        ctx.fill();

        // Draw uploaded logo/seal accurately circular (preserving natural aspect ratio)
        if (sealImgRef.current && sealVersion > 0) {
          const img = sealImgRef.current;
          const natW = img.naturalWidth || 1;
          const natH = img.naturalHeight || 1;
          const pad = 3.5;
          const imgRadius = hubRadius - pad;
          const targetDiameter = imgRadius * 2;
          // Fit the smaller dimension so square icons or the circular seal fill the medallion evenly with zero stretch
          const scale = targetDiameter / Math.min(natW, natH);
          const drawW = natW * scale;
          const drawH = natH * scale;

          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, imgRadius, 0, TWO_PI);
          ctx.clip();
          ctx.drawImage(
            img,
            cx - drawW / 2,
            cy - drawH / 2,
            drawW,
            drawH
          );
          ctx.restore();
        } else {
          ctx.fillStyle = primaryColor;
          ctx.font = `700 22px ${cssFont('--font-serif')}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', cx, cy);
        }

        // Subtle inner accent filigree ring inside medallion
        ctx.strokeStyle = hexToRgba(primaryColor, 0.28);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, hubRadius - 1.5, 0, TWO_PI);
        ctx.stroke();

        // 6. Sculpted Physical Top Clapper Pointer (12 o'clock) with spring deflection
        const pointerAnchorX = cx;
        const pointerAnchorY = cy - outerRadius + 3;

        ctx.save();
        ctx.translate(pointerAnchorX, pointerAnchorY);
        ctx.rotate(pointerDeflection);

        ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;

        // Pointer body (formal crest pennant shape pointing straight down onto the rim)
        ctx.beginPath();
        ctx.moveTo(0, 34); // Sharp tip resting over the wheel rim
        ctx.lineTo(-14, 4);
        ctx.quadraticCurveTo(-15, -10, 0, -11);
        ctx.quadraticCurveTo(15, -10, 14, 4);
        ctx.closePath();

        const ptrGrad = ctx.createLinearGradient(-12, -10, 12, 30);
        ptrGrad.addColorStop(0, '#F5DDA4');
        ptrGrad.addColorStop(0.45, '#D4A553');
        ptrGrad.addColorStop(1, '#9E732F');
        ctx.fillStyle = ptrGrad;
        ctx.fill();

        // Theme enamel inlay inside pointer
        ctx.beginPath();
        ctx.moveTo(0, 26);
        ctx.lineTo(-8.5, 4);
        ctx.quadraticCurveTo(-9, -4, 0, -5);
        ctx.quadraticCurveTo(9, -4, 8.5, 4);
        ctx.closePath();
        ctx.fillStyle = primaryColor;
        ctx.fill();

        // Brass pivot rivet
        ctx.beginPath();
        ctx.arc(0, 1, 3.6, 0, TWO_PI);
        ctx.fillStyle = '#FAF3E0';
        ctx.fill();

        ctx.restore();
        ctx.restore();
      },
      [canvasSize, participants, paletteId, sealVersion, drawState, primaryColor, goldColor, accentSoft, bgBase]
    );

    // Gentle idle ambient shimmer loop (also updates immediately on prop changes)
    useEffect(() => {
      if (isSpinningRef.current) return;
      drawWheel(rotationRef.current, pointerBounceRef.current, lightPhaseRef.current);

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) return;

      let frameId = 0;
      let lastTime = performance.now();
      const idleTick = (now: number) => {
        if (isSpinningRef.current) return;
        const dt = (now - lastTime) / 1000;
        lastTime = now;
        lightPhaseRef.current += dt * 1.4;
        drawWheel(rotationRef.current, 0, lightPhaseRef.current);
        frameId = requestAnimationFrame(idleTick);
      };
      frameId = requestAnimationFrame(idleTick);

      return () => cancelAnimationFrame(frameId);
    }, [drawWheel]);

    // Trigger physics-based spin
    const spin = useCallback(() => {
      if (isSpinningRef.current || drawState !== 'IDLE' || participants.length === 0) return;

      holidayAudio.unlock();
      holidayAudio.playSpinLaunch();
      onSpinStart();

      isSpinningRef.current = true;
      const count = participants.length;
      const sliceAngle = TWO_PI / count;

      // Cryptographically fair uniform winner selection (1/N exact odds)
      const winnerIndex = secureRandomInt(count);
      // Safe offset strictly inside the winner slice (never ambiguously straddling a brass pin)
      const safeMargin = 0.16;
      const offsetInSlice = safeMargin + secureRandom() * (1 - safeMargin * 2);

      // Compute exact target rotation (mod 2π) so winnerIndex lands squarely under 12 o'clock pointer
      const desiredFinalMod =
        (((POINTER_ANGLE - (winnerIndex + offsetInSlice) * sliceAngle) % TWO_PI) + TWO_PI) % TWO_PI;
      const startRotation = rotationRef.current;
      const currentMod = ((startRotation % TWO_PI) + TWO_PI) % TWO_PI;
      const deltaToTarget = ((desiredFinalMod - currentMod) + TWO_PI) % TWO_PI;

      // 6 to 9 full energetic rotations scaled gently by configured duration
      const durationMs = Math.max(3500, Math.min(14000, spinDurationSeconds * 1000));
      const fullTurns = Math.max(5, Math.round(spinDurationSeconds * 1.05)) + secureRandomInt(3);
      const totalAngularDistance = fullTurns * TWO_PI + deltaToTarget;

      const startTime = performance.now();
      let prevTime = startTime;
      lastSegmentIdxRef.current = getSegmentIndexAtPointer(startRotation, count);

      const animate = (now: number) => {
        const elapsed = now - startTime;
        const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
        prevTime = now;

        const t = Math.min(1, elapsed / durationMs);

        // Smooth physical viscous-drag curve: gentle launch + natural asymptotic deceleration
        const easedProgress = 1 - Math.pow(1 - t, 4.2);
        const currentRotation = startRotation + totalAngularDistance * easedProgress;
        rotationRef.current = currentRotation;

        // Instantaneous normalized speed (derivative of 1 - (1-t)^4.2 is 4.2*(1-t)^3.2)
        const normalizedSpeed = Math.pow(1 - t, 3.2);

        // Detect exact brass peg crossing under pointer
        const currentIdx = getSegmentIndexAtPointer(currentRotation, count);
        if (currentIdx !== lastSegmentIdxRef.current && currentIdx >= 0) {
          lastSegmentIdxRef.current = currentIdx;
          setHighlightedEntry(participants[currentIdx]);

          // Physical clapper impulse deflection (kicks backward against spin direction)
          const kickStrength = 0.24 + normalizedSpeed * 0.34;
          pointerBounceRef.current = -Math.min(0.52, kickStrength);
          pointerBounceVelRef.current = 0;

          holidayAudio.playWheelTick(normalizedSpeed);
        }

        // Critically damped spring physics for the pointer clapper returning to 0 rad
        const stiffness = 195;
        const damping = 18;
        const accel = -stiffness * pointerBounceRef.current - damping * pointerBounceVelRef.current;
        pointerBounceVelRef.current += accel * dt;
        pointerBounceRef.current += pointerBounceVelRef.current * dt;

        // Accelerate bezel light shimmer gently while spinning
        lightPhaseRef.current += dt * (2.2 + normalizedSpeed * 9);

        drawWheel(currentRotation, pointerBounceRef.current, lightPhaseRef.current);

        if (t < 1) {
          animFrameRef.current = requestAnimationFrame(animate);
        } else {
          // Settle pointer smoothly to rest
          pointerBounceRef.current = 0;
          pointerBounceVelRef.current = 0;
          rotationRef.current = startRotation + totalAngularDistance;
          isSpinningRef.current = false;

          const resolvedIdx = getSegmentIndexAtPointer(rotationRef.current, count);
          const resolvedWinner = participants[resolvedIdx] ?? participants[winnerIndex];
          setHighlightedEntry(resolvedWinner);
          drawWheel(rotationRef.current, 0, lightPhaseRef.current);

          onWinnerSelected(resolvedWinner);
        }
      };

      animFrameRef.current = requestAnimationFrame(animate);
    }, [drawState, participants, spinDurationSeconds, onSpinStart, onWinnerSelected, drawWheel]);

    useImperativeHandle(ref, () => ({ spin }), [spin]);

    useEffect(() => {
      return () => {
        if (animFrameRef.current !== null) {
          cancelAnimationFrame(animFrameRef.current);
        }
      };
    }, []);

    // Allow clicking directly on the wheel to launch a spin (works even in clean LED projection mode)
    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (drawState !== 'IDLE' || participants.length === 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left - canvasSize / 2;
      const y = e.clientY - rect.top - (canvasSize / 2 + 8);
      const dist = Math.hypot(x, y);
      if (dist <= canvasSize * 0.45) {
        spin();
      }
    };

    return (
      <div className="flex flex-col items-center justify-center w-full min-h-0">
        <div
          ref={containerRef}
          style={{
            maxWidth: expanded
              ? 'min(700px, max(240px, 58dvh))'
              : 'min(600px, max(240px, 48dvh))',
          }}
          className="relative flex items-center justify-center w-full aspect-square"
        >
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            style={{ width: canvasSize, height: canvasSize }}
            className={`block select-none ${
              drawState === 'IDLE' && participants.length > 0 ? 'cursor-pointer' : 'cursor-default'
            }`}
            aria-label="Event Raffle Spin Wheel"
          />
        </div>

        {/* Auditorium LED big-screen live name readout directly under wheel */}
        <div
          style={{
            backgroundColor:
              drawState === 'RUNNING'
                ? hexToRgba(bgBase, 0.86)
                : hexToRgba(bgBase, 0.72),
            borderColor:
              drawState === 'RUNNING'
                ? hexToRgba(goldColor, 0.55)
                : hexToRgba(accentSoft, 0.2),
            boxShadow:
              drawState === 'RUNNING'
                ? `0 12px 42px ${hexToRgba(primaryColor, 0.34)}`
                : undefined,
          }}
          className={`shrink-0 w-full max-w-[820px] px-5 py-2.5 xl:py-3 rounded-2xl border flex flex-col items-center justify-center text-center transition-colors backdrop-blur-md ${
            expanded
              ? 'mt-3 min-h-[82px] sm:min-h-[96px]'
              : 'mt-2.5 min-h-[76px] sm:min-h-[86px]'
          }`}
        >
          {highlightedEntry ? (
            <>
              <p className="w-full font-serif text-2xl sm:text-3xl lg:text-3xl xl:text-4xl font-bold leading-tight text-[var(--text-main)] tracking-tight truncate drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
                {highlightedEntry.name}
              </p>
              <p
                style={{ color: goldColor }}
                className="mt-1 w-full text-xs sm:text-sm lg:text-base xl:text-lg font-medium tracking-wide truncate"
              >
                {highlightedEntry.department}
              </p>
            </>
          ) : (
            <p className="text-base sm:text-lg text-[#C9AEB7]">
              Import or add entries to begin the draw
            </p>
          )}
        </div>
      </div>
    );
  }
);

function cssFont(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'sans-serif';
}
