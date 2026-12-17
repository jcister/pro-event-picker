import { Camera, Compass, Eye, Flag } from 'lucide-react';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { DrawState, Participant, RaceCameraMode, RaceThemeType } from '../types/raffle';
import { Race3DEngine, RaceFrameSnapshot } from '../three/raceEngine';
import { hexToRgba } from '../utils/storage';

export interface ReindeerRaceHandle {
  startRace: () => void;
  resetTrack: () => void;
}

interface ReindeerRaceCanvasProps {
  participants: Participant[];
  paletteId: string;
  raceDurationSeconds: number;
  drawState: DrawState;
  raceTheme?: RaceThemeType;
  bgBase?: string;
  bgMid?: string;
  primaryColor?: string;
  goldColor?: string;
  accentSoft?: string;
  controlsHidden?: boolean;
  onRaceStart: () => void;
  onPhotoFinish: () => void;
  onWinnerSelected: (winner: Participant) => void;
}

const CAMERA_OPTIONS: { id: RaceCameraMode; label: string }[] = [
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'follow', label: 'Follow Lead' },
  { id: 'aerial', label: 'Aerial Map' },
  { id: 'finish', label: 'Finish Cam' },
];

export const ReindeerRaceCanvas = forwardRef<ReindeerRaceHandle, ReindeerRaceCanvasProps>(
  function ReindeerRaceCanvas(
    {
      participants,
      paletteId,
      raceDurationSeconds,
      drawState,
      raceTheme = 'reindeer',
      bgBase = '#12090E',
      bgMid = '#2A101D',
      primaryColor = '#B51A3E',
      goldColor = '#E5C17B',
      accentSoft = '#F2A7BE',
      controlsHidden = false,
      onRaceStart,
      onPhotoFinish,
      onWinnerSelected,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const engineRef = useRef<Race3DEngine | null>(null);

    // Store callbacks in refs so React prop updates never tear down the WebGL scene
    const callbacksRef = useRef({ onRaceStart, onPhotoFinish, onWinnerSelected });
    callbacksRef.current = { onRaceStart, onPhotoFinish, onWinnerSelected };

    const [cameraMode, setCameraMode] = useState<RaceCameraMode>('broadcast');
    const [hud, setHud] = useState<RaceFrameSnapshot>({
      progressPct: 0,
      leaderTags: [],
      top3: [],
      minimapDots: [],
    });

    // Mount WebGL 3D scene exactly once inside isolated container
    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;

      const engine = new Race3DEngine(
        mount,
        {
          raceTheme,
          paletteId,
          primaryColor,
          goldColor,
          bgBase,
          bgMid,
          accentSoft,
        },
        {
          onFrameHud: (snap) => setHud(snap),
          onPhotoFinish: () => callbacksRef.current.onPhotoFinish(),
          onWinnerSelected: (winner) => callbacksRef.current.onWinnerSelected(winner),
        }
      );

      engineRef.current = engine;
      engine.setParticipants(participants);

      const observer = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        if (rect && rect.width > 0 && rect.height > 0) {
          engine.resize(rect.width, rect.height);
        }
      });
      observer.observe(mount);

      return () => {
        observer.disconnect();
        engine.dispose();
        engineRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Sync participants list smoothly without recreating renderer
    useEffect(() => {
      engineRef.current?.setParticipants(participants);
    }, [participants]);

    // Sync theme, palette, and 3D racer character smoothly
    useEffect(() => {
      engineRef.current?.updateConfig({
        raceTheme,
        paletteId,
        primaryColor,
        goldColor,
        bgBase,
        bgMid,
        accentSoft,
      });
    }, [raceTheme, paletteId, primaryColor, goldColor, bgBase, bgMid, accentSoft]);

    // Sync broadcast camera angle
    useEffect(() => {
      engineRef.current?.setCameraMode(cameraMode);
    }, [cameraMode]);

    const startRace = useCallback(() => {
      if (drawState !== 'IDLE' || participants.length === 0) return;
      const started = engineRef.current?.startRace(raceDurationSeconds);
      if (started) {
        callbacksRef.current.onRaceStart();
      }
    }, [drawState, participants.length, raceDurationSeconds]);

    const resetTrack = useCallback(() => {
      engineRef.current?.resetTrack();
    }, []);

    useImperativeHandle(ref, () => ({ startRace, resetTrack }), [startRace, resetTrack]);

    const courseTitle =
      raceTheme === 'ducks'
        ? '3D VILLAGE RIVER DUCK RACE'
        : raceTheme === 'comets'
          ? '3D GRAND STARLIGHT COURSE'
          : '3D ALPINE VILLAGE REINDEER RACE';

    return (
      <div className="flex flex-col items-center w-full max-w-[960px] mx-auto min-h-0">
        {/* 3D WebGL Broadcast Viewport */}
        <div
          style={{ borderColor: hexToRgba(accentSoft, 0.22) }}
          className={`relative w-full rounded-2xl overflow-hidden border shadow-[0_24px_60px_rgba(0,0,0,0.55)] bg-[#0D0810] ${
            controlsHidden
              ? 'h-[380px] sm:h-[480px] lg:h-[min(58dvh,620px)] lg:min-h-[280px]'
              : 'h-[340px] sm:h-[420px] lg:h-[min(48dvh,500px)] lg:min-h-[260px]'
          }`}
        >
          {/* Isolated WebGL Canvas Mount (click to start when idle) */}
          <div
            ref={mountRef}
            onClick={() => {
              if (drawState === 'IDLE' && participants.length > 0) {
                startRace();
              }
            }}
            className={`w-full h-full ${
              drawState === 'IDLE' && participants.length > 0 ? 'cursor-pointer' : 'cursor-default'
            }`}
            aria-label={courseTitle}
          />

          {/* Top-Left Minimal Course Spec Label (solid rgba, zero backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-3.5 left-3.5 flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#120A12]/88 border border-white/12 text-[11px]">
            <span style={{ color: goldColor }} className="font-semibold tracking-wider">
              {courseTitle}
            </span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#FAF6F7]/90">
              {participants.length} Live 3D Racers
            </span>
          </div>

          {/* Photo Finish Broadcast Banner */}
          {drawState === 'PHOTO_FINISH' && (
            <div
              style={{
                backgroundColor: hexToRgba(primaryColor, 0.94),
                borderColor: hexToRgba(goldColor, 0.7),
              }}
              className="pointer-events-none absolute top-3.5 right-3.5 px-3.5 py-1.5 rounded-lg border text-xs font-mono font-bold tracking-widest text-[#FAF6F7] shadow-lg"
            >
              PHOTO FINISH
            </div>
          )}

          {/* Live 3D-Projected Floating Leader Callout Tags (Top 5 Frontrunners) */}
          {participants.length > 0 && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {hud.leaderTags.map((tag) => {
                if (!tag.visible) return null;
                const isFirst = tag.rank === 1;
                return (
                  <div
                    key={tag.id}
                    style={{
                      transform: `translate3d(${Math.round(tag.x)}px, ${Math.round(tag.y)}px, 0) translate(-50%, -100%)`,
                      borderColor: isFirst ? goldColor : 'rgba(255,255,255,0.22)',
                      backgroundColor: isFirst
                        ? 'rgba(20, 10, 18, 0.94)'
                        : 'rgba(16, 10, 16, 0.84)',
                    }}
                    className="absolute top-0 left-0 flex items-center gap-1.5 px-2.5 py-1 rounded-md border shadow-md whitespace-nowrap transition-transform duration-75 will-change-transform"
                  >
                    <span
                      style={{ color: isFirst ? goldColor : '#C9AEB7' }}
                      className="font-mono text-[10px] font-bold tabular-nums"
                    >
                      #{tag.rank}
                    </span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: tag.color }}
                    />
                    <span
                      className={`text-[11px] leading-none max-w-[140px] truncate ${
                        isFirst ? 'font-bold text-[#FAF6F7]' : 'font-medium text-[#EADCE1]'
                      }`}
                    >
                      {tag.name}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Empty State Overlay */}
          {participants.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45">
              <p className="text-sm sm:text-base font-medium text-[#FAF6F7] px-4 py-2 rounded-lg bg-[#140A12]/90 border border-white/15">
                Import or add participants to launch the 3D Grand Race
              </p>
            </div>
          )}

          {/* Unified Compact Bottom Broadcast Dock: Live Full-Crowd Minimap + Camera Angles */}
          <div className="absolute bottom-3 left-3 right-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 px-3 py-2 rounded-xl bg-[#110910]/90 border border-white/14">
            {/* Live Course Map showing ALL racers streaming Start -> Finish */}
            <div className="flex-1 min-w-0 flex items-center gap-2.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#C9AEB7] shrink-0">
                START
              </span>
              <div className="relative flex-1 h-5 rounded-md bg-black/60 border border-white/12 overflow-hidden">
                {/* 25 / 50 / 75 distance ticks */}
                {[25, 50, 75].map((pct) => (
                  <div
                    key={pct}
                    style={{ left: `${pct}%` }}
                    className="absolute top-0 bottom-0 w-px bg-white/10"
                  />
                ))}
                {/* All active crowd dots plotted live */}
                {hud.minimapDots.map((dot, idx) => (
                  <span
                    key={idx}
                    style={{
                      left: `${Math.max(1.5, Math.min(98.5, dot.progress * 100))}%`,
                      top: `${16 + dot.laneNorm * 68}%`,
                      backgroundColor: dot.isLeader ? goldColor : dot.color,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
                      dot.isLeader
                        ? 'w-2.5 h-2.5 ring-2 ring-white/80 z-10'
                        : 'w-1.5 h-1.5 opacity-80'
                    }`}
                  />
                ))}
              </div>
              <span
                style={{ color: goldColor }}
                className="text-[10px] font-mono uppercase tracking-wider font-semibold shrink-0 flex items-center gap-1"
              >
                <Flag className="w-3 h-3" />
                {hud.progressPct}%
              </span>
            </div>

            {/* Broadcast Camera Switcher (hidden in Clean LED Projection Mode) */}
            {!controlsHidden && (
              <div className="flex items-center gap-1 shrink-0 border-t sm:border-t-0 sm:border-l border-white/12 pt-1.5 sm:pt-0 sm:pl-2.5 overflow-x-auto">
                {CAMERA_OPTIONS.map((cam) => {
                  const active = cameraMode === cam.id;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCameraMode(cam.id);
                      }}
                      style={active ? { backgroundColor: primaryColor } : undefined}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'text-[#FAF6F7]'
                          : 'text-[#C9AEB7] hover:text-[#FAF6F7] hover:bg-white/10'
                      }`}
                    >
                      {cam.id === 'broadcast' && <Camera className="w-3 h-3" />}
                      {cam.id === 'aerial' && <Compass className="w-3 h-3" />}
                      {cam.id === 'follow' && <Eye className="w-3 h-3" />}
                      {cam.id === 'finish' && <Flag className="w-3 h-3" />}
                      {cam.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Enlarged LED-Friendly Live Frontrunner Banner directly below the 3D Stage */}
        <div
          style={{
            backgroundColor: hexToRgba(bgBase, 0.78),
            borderColor:
              drawState === 'RUNNING' || drawState === 'PHOTO_FINISH'
                ? hexToRgba(goldColor, 0.5)
                : hexToRgba(accentSoft, 0.18),
          }}
          className="shrink-0 mt-3 lg:mt-2.5 w-full px-4 py-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span
              style={{ color: goldColor }}
              className="text-xs font-semibold uppercase tracking-wider whitespace-nowrap"
            >
              {drawState === 'IDLE' ? 'Starting Pack' : 'Live Leaders'}
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <p className="text-sm sm:text-base lg:text-lg font-serif font-semibold text-[#FAF6F7] truncate">
              {hud.top3.length > 0
                ? hud.top3.map((s, idx) => `${idx + 1}. ${s.name}`).join('   /   ')
                : 'No active participants'}
            </p>
          </div>

          <span className="font-mono text-xs tabular-nums text-[#C9AEB7] whitespace-nowrap shrink-0">
            All {participants.length} racing
          </span>
        </div>
      </div>
    );
  }
);
