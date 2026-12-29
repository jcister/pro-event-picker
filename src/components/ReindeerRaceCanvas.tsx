import { Camera, Compass, Eye, Flag, Maximize2, Minimize2, Play, SlidersHorizontal } from 'lucide-react';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { DrawState, Participant, RaceCameraMode, RaceThemeType } from '../types/raffle';
import { Race3DEngine, RaceEngineLike, RaceFrameSnapshot, RaceQualityMode } from '../three/raceEngine';
import { CurvedRaceEngine, SCENERY_OPTIONS, defaultScenery, isCurvedTheme } from '../three/curvedRaceEngine';
import { isLightColor } from '../utils/occasions';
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
  /** True only when the user manually enabled Clean LED Projection Mode (keeps live race controls usable during races) */
  hideBroadcastControls?: boolean;
  onTheaterChange?: (active: boolean) => void;
  winnerCount?: number;
  onRaceFinished?: (ranking: Participant[]) => void;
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
      hideBroadcastControls,
      onTheaterChange,
      winnerCount = 1,
      onRaceFinished,
      onRaceStart,
      onPhotoFinish,
      onWinnerSelected,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const engineRef = useRef<RaceEngineLike | null>(null);

    // Store callbacks in refs so React prop updates never tear down the WebGL scene
    const callbacksRef = useRef({ onRaceStart, onPhotoFinish, onWinnerSelected, onRaceFinished });
    callbacksRef.current = { onRaceStart, onPhotoFinish, onWinnerSelected, onRaceFinished };
    const curved = isCurvedTheme(raceTheme);
    const [sceneryPref, setSceneryPref] = useState<Record<string, string>>(() => {
      try { return JSON.parse(localStorage.getItem('race-scenery') || '{}'); } catch { return {}; }
    });
    const sceneryKey =
      raceTheme === 'marbles'
        ? 'marbles'
        : raceTheme === 'reindeer'
          ? 'reindeer'
          : raceTheme === 'ducks'
            ? 'ducks'
            : 'cars';
    const sceneryOptions = SCENERY_OPTIONS[sceneryKey];
    const scenery = sceneryOptions.some((o) => o.id === sceneryPref[raceTheme]) ? sceneryPref[raceTheme] : defaultScenery(raceTheme);

    const [theater, setTheater] = useState(false);
    const [theaterControlsOpen, setTheaterControlsOpen] = useState(false);
    const viewportSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
    const [quality, setQuality] = useState<RaceQualityMode>(() => {
      const saved = localStorage.getItem('race-quality');
      return saved === 'high' || saved === 'balanced' || saved === 'low' ? saved : 'auto';
    });
    const [speedMult, setSpeedMult] = useState<number>(1);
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

      const EngineCtor = curved ? CurvedRaceEngine : Race3DEngine;
      const engine: RaceEngineLike = new EngineCtor(
        mount,
        {
          raceTheme,
          paletteId,
          primaryColor,
          goldColor,
          bgBase,
          bgMid,
          accentSoft,
          scenery,
        },
        {
          onFrameHud: (snap) => setHud(snap),
          onPhotoFinish: () => callbacksRef.current.onPhotoFinish(),
          onWinnerSelected: (winner) => callbacksRef.current.onWinnerSelected(winner),
          onRaceFinished: (ranking) => callbacksRef.current.onRaceFinished?.(ranking),
        }
      );

      engineRef.current = engine;
      engine.setQuality(quality);
      engine.setPlacementCount(winnerCount);
      engine.setSpeedMultiplier(speedMult);
      engine.setCameraMode(cameraMode);
      engine.setParticipants(participants);

      const observer = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        if (rect && rect.width > 0 && rect.height > 0) {
          viewportSizeRef.current = { w: rect.width, h: rect.height };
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
    }, [curved]);

    useEffect(() => {
      engineRef.current?.setPlacementCount(winnerCount);
    }, [winnerCount]);

    useEffect(() => {
      engineRef.current?.setSpeedMultiplier(speedMult);
    }, [speedMult]);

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
        scenery,
      });
    }, [raceTheme, paletteId, primaryColor, goldColor, bgBase, bgMid, accentSoft, scenery]);

    useEffect(() => {
      engineRef.current?.setQuality(quality);
      localStorage.setItem('race-quality', quality);
    }, [quality]);

    // Theater mode = CSS full-viewport stage (+ browser fullscreen). Keeps modals/confetti visible.
    const exitTheater = useCallback(() => {
      setTheater(false);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }, []);
    const toggleTheater = useCallback(() => {
      if (theater) return exitTheater();
      setTheater(true);
      document.documentElement.requestFullscreen?.().catch(() => {});
    }, [theater, exitTheater]);
    useEffect(() => {
      onTheaterChange?.(theater);
      if (!theater) return;
      const onFs = () => { if (!document.fullscreenElement) setTheater(false); };
      const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setTheater(false); if (e.key === 'f' || e.key === 'F') exitTheater(); };
      document.addEventListener('fullscreenchange', onFs);
      window.addEventListener('keydown', onKey);
      return () => { document.removeEventListener('fullscreenchange', onFs); window.removeEventListener('keydown', onKey); };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [theater]);
    useEffect(() => () => onTheaterChange?.(false), []); // eslint-disable-line react-hooks/exhaustive-deps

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
        : raceTheme === 'cars' || raceTheme === 'comets'
          ? '3D GRAND PRIX CIRCUIT'
          : raceTheme === 'marbles'
            ? '3D MARBLE RUN'
            : '3D ALPINE VILLAGE REINDEER RACE';

    const isLightStage = isLightColor(bgBase);
    const hudGold = isLightStage ? '#FCD34D' : goldColor;
    const broadcastControlsHidden = hideBroadcastControls ?? controlsHidden;

    const renderControlsContent = (inDarkHud: boolean) => (
      <>
        <div
          className={`flex items-center gap-0.5 shrink-0 rounded-lg border p-0.5 ${
            inDarkHud
              ? 'bg-black/60 border-white/15'
              : 'bg-black/35 border-white/14'
          }`}
          onClick={(e) => e.stopPropagation()}
          role="group"
          aria-label="Live race playback speed"
          title="Change live race speed (scales remaining race duration)"
        >
          {[0.5, 1, 1.5, 2].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeedMult(s)}
              style={speedMult === s ? { backgroundColor: primaryColor } : undefined}
              className={`min-h-[30px] sm:min-h-[26px] px-2 sm:px-1.5 py-1 sm:py-0.5 rounded-md text-[11px] sm:text-[10px] font-mono font-semibold transition-colors ${
                speedMult === s
                  ? 'text-white'
                  : inDarkHud
                    ? 'text-[#CBD5E1] hover:text-white hover:bg-white/10'
                    : 'text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/10'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
          {curved && (
            <select
              value={scenery}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const next = { ...sceneryPref, [raceTheme]: e.target.value };
                setSceneryPref(next);
                localStorage.setItem('race-scenery', JSON.stringify(next));
              }}
              aria-label="Race backdrop"
              title="Backdrop / scenery"
              className={`min-h-[34px] sm:min-h-[28px] shrink-0 text-xs sm:text-[11px] rounded-lg border px-2 py-1 focus:outline-none focus:border-[var(--stage-gold)] ${
                inDarkHud
                  ? 'bg-black/60 text-[#EADCE1] border-white/15'
                  : 'bg-black/35 text-[var(--text-main)] border-white/14'
              }`}
            >
              {sceneryOptions.map((o) => (
                <option key={o.id} value={o.id} className="bg-[#1D1017]">
                  {o.label}
                </option>
              ))}
            </select>
          )}

          <select
            value={quality}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setQuality(e.target.value as RaceQualityMode)}
            aria-label="Graphics quality"
            title="Graphics quality (Auto adapts to your device)"
            className={`min-h-[34px] sm:min-h-[28px] shrink-0 text-xs sm:text-[11px] rounded-lg border px-2 py-1 focus:outline-none focus:border-[var(--stage-gold)] ${
              inDarkHud
                ? 'bg-black/60 text-[#EADCE1] border-white/15'
                : 'bg-black/35 text-[var(--text-main)] border-white/14'
            }`}
          >
            <option value="auto">Quality: Auto</option>
            <option value="high">High</option>
            <option value="balanced">Balanced</option>
            <option value="low">Low (fastest)</option>
          </select>
        </div>

        {/* Broadcast Camera Switcher (stays interactive during live races; hidden only in manual Clean LED Mode) */}
        {!broadcastControlsHidden && (
          <div
            className={`${
              inDarkHud
                ? 'flex items-center gap-1 max-w-full overflow-x-auto border-t lg:border-t-0 lg:border-l border-white/12 pt-1.5 lg:pt-0 lg:pl-2.5'
                : 'grid grid-cols-2 sm:flex sm:items-center gap-1.5 sm:gap-1 w-full sm:w-auto sm:ml-auto'
            }`}
          >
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
                  className={`inline-flex items-center justify-center gap-1 min-h-[34px] sm:min-h-[28px] px-2.5 sm:px-2 py-1 rounded-lg text-[11px] sm:text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-white shadow-sm'
                      : inDarkHud
                        ? 'text-[#CBD5E1] hover:text-white hover:bg-white/10'
                        : 'text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/10'
                  }`}
                >
                  {cam.id === 'broadcast' && <Camera className="w-3.5 h-3.5 sm:w-3 sm:h-3" />}
                  {cam.id === 'aerial' && <Compass className="w-3.5 h-3.5 sm:w-3 sm:h-3" />}
                  {cam.id === 'follow' && <Eye className="w-3.5 h-3.5 sm:w-3 sm:h-3" />}
                  {cam.id === 'finish' && <Flag className="w-3.5 h-3.5 sm:w-3 sm:h-3" />}
                  {cam.label}
                </button>
              );
            })}
          </div>
        )}
      </>
    );

    const vpW = viewportSizeRef.current.w;
    const vpH = viewportSizeRef.current.h;

    return (
      <div className="flex flex-col items-center w-full max-w-[960px] mx-auto min-h-0">
        {/* 3D WebGL Broadcast Viewport (always-dark HUD overlays for WCAG contrast over 3D canvas) */}
        <div
          style={{ borderColor: isLightStage ? 'rgba(15, 23, 42, 0.22)' : hexToRgba(accentSoft, 0.22) }}
          className={`race-hud-dark overflow-hidden border bg-[#0D0810] ${
            theater
              ? 'fixed inset-0 z-40 w-screen h-dvh rounded-none'
              : 'relative w-full rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.55)]'
          } ${
            theater
              ? ''
              : controlsHidden
              ? 'h-[360px] sm:h-[460px] lg:h-[min(58dvh,620px)] lg:min-h-[280px]'
              : 'h-[300px] sm:h-[390px] lg:h-[min(45dvh,470px)] lg:min-h-[240px]'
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

          {/* Top HUD Row: flex justify-between guarantees course badge & actions NEVER overlap on any screen */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 sm:top-3.5 sm:left-3.5 sm:right-3.5 z-20 flex items-start justify-between gap-2">
            {/* Top-Left Minimal Course Spec Label */}
            <div className="min-w-0 flex items-center gap-1.5 sm:gap-2.5 px-2.5 py-1.5 sm:px-3 rounded-lg bg-[#120A12]/90 border border-white/15 text-[10px] sm:text-[11px]">
              <span style={{ color: hudGold }} className="font-semibold tracking-wider truncate">
                {courseTitle}
              </span>
              <span className="text-white/40 shrink-0" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#FAF6F7] whitespace-nowrap shrink-0">
                {participants.length} <span className="hidden sm:inline">Live 3D </span>Racers
              </span>
            </div>

            {/* Top-Right Actions & Status */}
            <div className="pointer-events-auto shrink-0 flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-1.5">
                {theater && !broadcastControlsHidden && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTheaterControlsOpen((v) => !v);
                    }}
                    aria-label="Toggle race controls"
                    aria-expanded={theaterControlsOpen}
                    style={theaterControlsOpen ? { backgroundColor: primaryColor, borderColor: 'transparent' } : undefined}
                    className="lg:hidden min-h-[36px] px-2.5 rounded-lg bg-[#120A12]/90 border border-white/25 text-[#FAF6F7] hover:bg-white/15 inline-flex items-center gap-1.5 text-xs font-medium shadow-md"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Controls</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); toggleTheater(); }}
                  aria-label={theater ? 'Exit fullscreen race' : 'Fullscreen race'}
                  title={theater ? 'Exit fullscreen (Esc)' : 'Fullscreen race'}
                  className="min-w-[36px] min-h-[36px] px-2 rounded-lg bg-[#120A12]/90 border border-white/25 text-[#FAF6F7] hover:bg-white/15 flex items-center justify-center gap-1.5 text-xs font-medium shadow-md"
                >
                  {theater ? (
                    <>
                      <Minimize2 className="w-4 h-4" />
                      <span className="hidden sm:inline">Exit</span>
                    </>
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Photo Finish / Waiting for Remaining Winners Broadcast Banner */}
              {(drawState === 'PHOTO_FINISH' ||
                (drawState === 'RUNNING' && (hud.finishedCount ?? 0) > 0 && (hud.targetWinners ?? 1) > 1)) && (
                <div
                  style={{
                    backgroundColor: hexToRgba(primaryColor, 0.94),
                    borderColor: hexToRgba(hudGold, 0.75),
                  }}
                  className="pointer-events-none px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-lg border text-[10px] sm:text-xs font-mono font-bold tracking-widest text-white shadow-lg whitespace-nowrap"
                >
                  {(hud.finishedCount ?? 0) > 0 && (hud.targetWinners ?? 1) > 1
                    ? `${hud.finishedCount} / ${hud.targetWinners} FINISHED · WAITING FOR #${(hud.finishedCount ?? 0) + 1}`
                    : 'PHOTO FINISH'}
                </div>
              )}
            </div>
          </div>

          {/* Live 3D-Projected Floating Leader Callout Tags (Top 5 Frontrunners, clamped clear of HUD) */}
          {participants.length > 0 && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {hud.leaderTags.map((tag) => {
                if (!tag.visible) return null;
                const isFirst = tag.rank === 1;
                const clampedX = vpW > 140 ? Math.max(58, Math.min(vpW - 58, Math.round(tag.x))) : Math.round(tag.x);
                const clampedY = vpH > 140 ? Math.max(68, Math.min(vpH - 52, Math.round(tag.y))) : Math.round(tag.y);
                return (
                  <div
                    key={tag.id}
                    style={{
                      transform: `translate3d(${clampedX}px, ${clampedY}px, 0) translate(-50%, -100%)`,
                      borderColor: isFirst ? hudGold : 'rgba(255,255,255,0.28)',
                      backgroundColor: isFirst
                        ? 'rgba(15, 10, 18, 0.95)'
                        : 'rgba(15, 10, 18, 0.88)',
                    }}
                    className="absolute top-0 left-0 flex items-center gap-1 sm:gap-1.5 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-md border shadow-md whitespace-nowrap transition-transform duration-75 will-change-transform"
                  >
                    <span
                      style={{ color: isFirst ? hudGold : '#CBD5E1' }}
                      className="font-mono text-[9px] sm:text-[10px] font-bold tabular-nums"
                    >
                      #{tag.rank}
                    </span>
                    <span
                      className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0"
                      style={{ backgroundColor: tag.color }}
                    />
                    <span
                      className={`text-[10px] sm:text-[11px] leading-none max-w-[92px] sm:max-w-[140px] truncate ${
                        isFirst ? 'font-bold text-[#FAF6F7]' : 'font-medium text-[#F1F5F9]'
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
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 p-4 text-center">
              <p className="text-xs sm:text-base font-medium text-[var(--text-main)] px-4 py-2 rounded-lg bg-[#140A12]/90 border border-white/15">
                Import or add participants to launch the 3D Grand Race
              </p>
            </div>
          )}

          {/* Clear Start Race CTA in Fullscreen Theater Mode before the race starts */}
          {theater && drawState === 'IDLE' && participants.length > 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-16 sm:bottom-20 z-20 flex justify-center px-4">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  startRace();
                }}
                style={{
                  backgroundColor: primaryColor,
                  boxShadow: `0 12px 32px ${hexToRgba(primaryColor, 0.55)}`,
                }}
                className="pointer-events-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-white text-sm sm:text-base font-semibold border border-white/25 hover:brightness-110 active:scale-[0.98] transition-all"
              >
                <Play className="w-4 h-4 fill-current" />
                Start 3D Race
              </button>
            </div>
          )}

          {/* Slim Bottom Broadcast Minimap Dock (controls stay outside canvas unless in Theater fullscreen) */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:bottom-3 sm:left-3 sm:right-3 flex flex-col lg:flex-row items-stretch lg:items-center gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-[#110910]/90 border border-white/14">
            {/* Live Course Map showing ALL racers streaming Start -> Finish */}
            <div className="flex-1 min-w-0 flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#CBD5E1] shrink-0">
                START
              </span>
              <div className="relative flex-1 h-4 sm:h-5 rounded-md bg-black/60 border border-white/12 overflow-hidden">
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
                      backgroundColor: dot.isLeader ? hudGold : dot.color,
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
                style={{ color: hudGold }}
                className="text-[10px] font-mono uppercase tracking-wider font-semibold shrink-0 flex items-center gap-1"
              >
                <Flag className="w-3 h-3" />
                {hud.progressPct}%
              </span>
            </div>

            {/* In Theater Fullscreen mode: show controls inline on lg+, or collapsible on mobile/tablet */}
            {theater && (
              <div
                className={`${
                  theaterControlsOpen ? 'flex' : 'hidden lg:flex'
                } flex-wrap lg:flex-nowrap items-center gap-2 pt-1.5 lg:pt-0 border-t lg:border-t-0 border-white/12`}
              >
                {renderControlsContent(true)}
              </div>
            )}
          </div>
        </div>

        {/* Dedicated Responsive Race Broadcast Controls Bar (stays usable during live races; hidden only in manual Clean LED Mode) */}
        {!broadcastControlsHidden && !theater && (
          <div
            style={{
              backgroundColor: hexToRgba(bgBase, 0.65),
              borderColor: hexToRgba(accentSoft, 0.16),
            }}
            className="shrink-0 mt-2 w-full px-2.5 py-2 rounded-xl border flex flex-wrap items-center gap-2"
          >
            {renderControlsContent(false)}
          </div>
        )}

        {/* Enlarged LED-Friendly Live Frontrunner Banner directly below the 3D Stage */}
        <div
          style={{
            backgroundColor: hexToRgba(bgBase, 0.78),
            borderColor:
              drawState === 'RUNNING' || drawState === 'PHOTO_FINISH'
                ? hexToRgba(goldColor, 0.5)
                : hexToRgba(accentSoft, 0.18),
          }}
          className="shrink-0 mt-2 sm:mt-2.5 w-full px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-3"
        >
          <div className="flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3 min-w-0 sm:flex-1">
            <span
              style={{ color: goldColor }}
              className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider whitespace-nowrap shrink-0"
            >
              {drawState === 'IDLE' ? 'Starting Pack' : 'Live Leaders'}
            </span>
            <span className="hidden sm:inline text-white/25" aria-hidden="true">·</span>
            <p className="hidden sm:block text-base lg:text-lg font-serif font-semibold text-[var(--text-main)] truncate">
              {hud.top3.length > 0
                ? hud.top3.map((s, idx) => `${idx + 1}. ${s.name}`).join('   /   ')
                : 'No active participants'}
            </p>
            <span className="sm:hidden font-mono text-[11px] tabular-nums text-[#C9AEB7] whitespace-nowrap shrink-0">
              All {participants.length} racing
            </span>
          </div>

          <p className="sm:hidden text-sm font-serif font-semibold text-[var(--text-main)] truncate">
            {hud.top3.length > 0
              ? hud.top3.map((s, idx) => `${idx + 1}. ${s.name}`).join('  /  ')
              : 'No active participants'}
          </p>

          <span className="hidden sm:inline font-mono text-xs tabular-nums text-[#C9AEB7] whitespace-nowrap shrink-0">
            All {participants.length} racing
          </span>
        </div>
      </div>
    );
  }
);
