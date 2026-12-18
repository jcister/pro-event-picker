import {
  Maximize2,
  Minimize2,
  Play,
  RotateCw,
  Shuffle,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AmbientSnowCanvas } from './components/AmbientSnowCanvas';
import { ConfettiCanvas } from './components/ConfettiCanvas';
import { ManagementDrawer } from './components/ManagementDrawer';
import { ReindeerRaceCanvas, ReindeerRaceHandle } from './components/ReindeerRaceCanvas';
import { SpinWheelCanvas, SpinWheelHandle } from './components/SpinWheelCanvas';
import { SpreadsheetImportModal } from './components/SpreadsheetImportModal';
import { WinnerCelebrationModal } from './components/WinnerCelebrationModal';
import {
  AmbientEffectType,
  CelebrationSettings,
  CustomEventPreset,
  DrawMode,
  DrawState,
  DrawerTab,
  ParsedSpreadsheetData,
  Participant,
  RaceThemeType,
  RaffleSessionRecord,
  SAMPLE_PARTICIPANTS,
  WinnerRecord,
} from './types/raffle';
import { holidayAudio } from './utils/audio';
import {
  deleteCustomPreset,
  deleteSessionRecord,
  extractPresetSettings,
  loadCustomPresets,
  loadSessionHistory,
  saveCustomPreset,
  saveSessionRecord,
} from './utils/offlineDb';
import { getSampleIconUrl } from './utils/sampleIcons';
import { normalizeParticipantName, parseSpreadsheetFile } from './utils/spreadsheet';
import {
  createId,
  getStageTheme,
  hexToRgba,
  interpolateCelebrationMessage,
  loadParticipants,
  loadSettings,
  loadWinners,
  saveParticipants,
  saveSettings,
  saveWinners,
  secureRandomInt,
} from './utils/storage';

const AMBIENT_CYCLE: AmbientEffectType[] = ['sparkles', 'snow', 'petals', 'none'];

const AMBIENT_LABELS: Record<AmbientEffectType, string> = {
  sparkles: 'Sparkles',
  snow: 'Snow',
  petals: 'Petals',
  none: 'Effects Off',
};

function blendHex(hexA: string, hexB: string, ratio: number): string {
  const cleanA = hexA.replace('#', '');
  const cleanB = hexB.replace('#', '');
  if (cleanA.length !== 6 || cleanB.length !== 6) return hexA;
  const r = Math.round(
    parseInt(cleanA.slice(0, 2), 16) * (1 - ratio) + parseInt(cleanB.slice(0, 2), 16) * ratio
  );
  const g = Math.round(
    parseInt(cleanA.slice(2, 4), 16) * (1 - ratio) + parseInt(cleanB.slice(2, 4), 16) * ratio
  );
  const b = Math.round(
    parseInt(cleanA.slice(4, 6), 16) * (1 - ratio) + parseInt(cleanB.slice(4, 6), 16) * ratio
  );
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

export default function App() {
  const [participants, setParticipants] = useState<Participant[]>(() => loadParticipants());
  const [winners, setWinners] = useState<WinnerRecord[]>(() => loadWinners());
  const [settings, setSettings] = useState<CelebrationSettings>(() => loadSettings());

  const [drawMode, setDrawMode] = useState<DrawMode>('wheel');
  const [drawState, setDrawState] = useState<DrawState>('IDLE');
  const [activeDrawerTab, setActiveDrawerTab] = useState<DrawerTab>('participants');
  const [controlsHidden, setControlsHidden] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);

  const [currentWinner, setCurrentWinner] = useState<WinnerRecord | null>(null);
  const [pendingImport, setPendingImport] = useState<ParsedSpreadsheetData | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [customPresets, setCustomPresets] = useState<CustomEventPreset[]>([]);
  const [sessionHistory, setSessionHistory] = useState<RaffleSessionRecord[]>([]);

  const wheelRef = useRef<SpinWheelHandle | null>(null);
  const raceRef = useRef<ReindeerRaceHandle | null>(null);

  // Hydrate offline-first presets & raffle session history from IndexedDB
  useEffect(() => {
    let active = true;
    void Promise.all([loadCustomPresets(), loadSessionHistory()]).then(
      ([loadedPresets, loadedSessions]) => {
        if (!active) return;
        setCustomPresets(loadedPresets);
        setSessionHistory(loadedSessions);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  // Sync audio engine configuration
  useEffect(() => {
    holidayAudio.configure(settings.soundEnabled, settings.volume);
  }, [settings.soundEnabled, settings.volume]);

  // Dynamically reflect active event/organization title in browser tab
  useEffect(() => {
    const parts = [settings.institutionTitle.trim(), settings.eventHeading.trim()].filter(Boolean);
    if (parts.length > 0) {
      document.title = parts.join(' — ');
    }
  }, [settings.institutionTitle, settings.eventHeading]);

  // Auto-save to localStorage
  useEffect(() => {
    saveParticipants(participants);
  }, [participants]);

  useEffect(() => {
    saveWinners(winners);
  }, [winners]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const activeParticipants = useMemo(
    () => participants.filter((p) => p.active),
    [participants]
  );

  // Resolve full active stage theme (preset or custom gradient & accent colors)
  const resolvedTheme = useMemo(() => {
    const preset = getStageTheme(settings.themeId);
    if (!settings.useCustomBackground) {
      return preset;
    }
    const bgGlow = settings.customBgGlow || preset.bgGlow;
    const bgBase = settings.customBgBase || preset.bgBase;
    const primary = settings.customPrimary || preset.primary;
    const bgMid = blendHex(bgBase, bgGlow, 0.42);
    const surface = blendHex(bgBase, bgGlow, 0.16);
    const primaryHover = blendHex(primary, '#FFFFFF', 0.14);
    const accentSoft = blendHex(primary, '#FFFFFF', 0.56);

    return {
      ...preset,
      bgGlow,
      bgMid,
      bgBase,
      surface,
      primary,
      primaryHover,
      accentSoft,
      confettiColors: [preset.gold, '#F8E3AE', primary, accentSoft, '#FAF6F7', bgGlow],
    };
  }, [
    settings.themeId,
    settings.useCustomBackground,
    settings.customBgGlow,
    settings.customBgBase,
    settings.customPrimary,
  ]);

  const stageThemeVars = useMemo(
    () =>
      ({
        '--stage-glow': resolvedTheme.bgGlow,
        '--stage-mid': resolvedTheme.bgMid,
        '--stage-base': resolvedTheme.bgBase,
        '--stage-surface': resolvedTheme.surface,
        '--stage-primary': resolvedTheme.primary,
        '--stage-primary-hover': resolvedTheme.primaryHover,
        '--stage-accent-soft': resolvedTheme.accentSoft,
        '--stage-gold': resolvedTheme.gold,
      }) as CSSProperties,
    [resolvedTheme]
  );

  const isBusy = drawState === 'RUNNING' || drawState === 'PHOTO_FINISH';

  const handlePrimaryDraw = useCallback(() => {
    if (drawState !== 'IDLE' || activeParticipants.length === 0) return;
    if (drawMode === 'wheel') {
      wheelRef.current?.spin();
    } else {
      raceRef.current?.startRace();
    }
  }, [drawState, activeParticipants.length, drawMode]);

  // Keyboard shortcuts: Space launches draw, H toggles clean projection mode (hides all controls)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pendingImport || currentWinner) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;

      if (e.code === 'Space' && drawState === 'IDLE') {
        e.preventDefault();
        handlePrimaryDraw();
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setControlsHidden((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrimaryDraw, pendingImport, currentWinner, drawState]);

  // Keep browser fullscreen button state synced if user presses Escape
  useEffect(() => {
    const onFsChange = () => {
      setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleWinnerSelected = useCallback(
    (winner: Participant) => {
      holidayAudio.playWinnerFanfare();

      const nextDrawNumber =
        winners.length > 0 ? Math.max(...winners.map((w) => w.drawNumber)) + 1 : 1;

      const record: WinnerRecord = {
        id: createId('win'),
        drawNumber: nextDrawNumber,
        participantId: winner.id,
        name: winner.name,
        department: winner.department,
        mode: drawMode,
        celebrationMessage: interpolateCelebrationMessage(
          settings.messageTemplate,
          winner.name,
          winner.department,
          settings.messageTemplateNoDept
        ),
        drawnAt: new Date().toISOString(),
        removedFromPool: false,
      };

      setWinners((prev) => [record, ...prev]);
      setCurrentWinner(record);
      setDrawState('CELEBRATING');
    },
    [winners, drawMode, settings.messageTemplate, settings.messageTemplateNoDept]
  );

  const handleUpdateCurrentWinnerMessage = (nextMessage: string) => {
    if (!currentWinner) return;
    const trimmed = nextMessage.trim();
    if (!trimmed) return;
    const targetWinId = currentWinner.id;
    setCurrentWinner((prev) => (prev ? { ...prev, celebrationMessage: trimmed } : prev));
    setWinners((prev) =>
      prev.map((w) => (w.id === targetWinId ? { ...w, celebrationMessage: trimmed } : w))
    );
  };

  const handleKeepWinnerInPool = () => {
    setCurrentWinner(null);
    setDrawState('IDLE');
    if (drawMode === 'reindeer') {
      raceRef.current?.resetTrack();
    }
  };

  const handleRemoveCurrentWinnerFromPool = () => {
    if (!currentWinner) return;
    const targetPid = currentWinner.participantId;
    const targetWinId = currentWinner.id;

    setParticipants((prev) => prev.filter((p) => p.id !== targetPid));
    setWinners((prev) =>
      prev.map((w) =>
        w.id === targetWinId || w.participantId === targetPid
          ? { ...w, removedFromPool: true }
          : w
      )
    );

    setCurrentWinner(null);
    setDrawState('IDLE');
    if (drawMode === 'reindeer') {
      raceRef.current?.resetTrack();
    }
  };

  const handleVoidCurrentWinnerDraw = () => {
    if (!currentWinner) return;
    const targetWinId = currentWinner.id;
    setWinners((prev) =>
      prev.map((w) =>
        w.id === targetWinId ? { ...w, status: 'absent_voided', removedFromPool: false } : w
      )
    );
    setCurrentWinner(null);
    setDrawState('IDLE');
    if (drawMode === 'reindeer') {
      raceRef.current?.resetTrack();
    }
  };

  const handleRemoveWinnerFromPoolById = (participantId: string, winnerRecordId: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== participantId));
    setWinners((prev) =>
      prev.map((w) =>
        w.id === winnerRecordId || w.participantId === participantId
          ? { ...w, removedFromPool: true }
          : w
      )
    );
  };

  const handleReturnWinnerToPool = (winner: WinnerRecord) => {
    const targetNorm = normalizeParticipantName(winner.name);
    setParticipants((prev) => {
      const existingIdx = prev.findIndex(
        (p) => p.id === winner.participantId || normalizeParticipantName(p.name) === targetNorm
      );
      if (existingIdx >= 0) {
        return prev.map((p, idx) => (idx === existingIdx ? { ...p, active: true } : p));
      }
      return [
        {
          id: winner.participantId || createId('entry'),
          name: winner.name,
          department: winner.department,
          active: true,
        },
        ...prev,
      ];
    });

    setWinners((prev) =>
      prev.map((w) =>
        w.id === winner.id || w.participantId === winner.participantId
          ? { ...w, removedFromPool: false }
          : w
      )
    );
  };

  const handleToggleWinnerVoidStatus = (winnerRecordId: string) => {
    setWinners((prev) =>
      prev.map((w) =>
        w.id === winnerRecordId
          ? { ...w, status: w.status === 'absent_voided' ? 'confirmed' : 'absent_voided' }
          : w
      )
    );
  };

  const handleDeleteWinnerRecord = (winnerRecordId: string) => {
    setWinners((prev) => prev.filter((w) => w.id !== winnerRecordId));
  };

  const handleShuffleRoster = () => {
    if (isBusy || participants.length < 2) return;
    setParticipants((prev) => {
      const next = prev.slice();
      for (let i = next.length - 1; i > 0; i--) {
        const j = secureRandomInt(i + 1);
        const tmp = next[i];
        next[i] = next[j];
        next[j] = tmp;
      }
      return next;
    });
  };

  const handleCycleAmbientEffect = () => {
    setSettings((prev) => {
      const idx = AMBIENT_CYCLE.indexOf(prev.ambientEffect);
      const next = AMBIENT_CYCLE[(idx + 1) % AMBIENT_CYCLE.length];
      return { ...prev, ambientEffect: next };
    });
  };

  const handleFileSelected = async (file: File) => {
    setImportError(null);
    try {
      const parsed = await parseSpreadsheetFile(file);
      setPendingImport(parsed);
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Could not read that spreadsheet. Please upload a valid .xlsx, .xls, or .csv file.'
      );
    }
  };

  const handleConfirmImport = (imported: Participant[], mode: 'replace' | 'append') => {
    if (mode === 'replace') {
      setParticipants(imported);
    } else {
      setParticipants((prev) => [...prev, ...imported]);
    }
    setPendingImport(null);
  };

  // Custom Event Preset CRUD (IndexedDB offline store)
  const handleSaveCustomPreset = async (name: string, includeLogo: boolean) => {
    const now = new Date().toISOString();
    const nextPreset: CustomEventPreset = {
      id: createId('preset'),
      name,
      createdAt: now,
      updatedAt: now,
      includeLogo,
      settings: extractPresetSettings(settings, includeLogo),
    };
    await saveCustomPreset(nextPreset);
    setCustomPresets((prev) => [nextPreset, ...prev]);
  };

  const handleUpdateCustomPreset = async (id: string) => {
    const existing = customPresets.find((p) => p.id === id);
    if (!existing) return;
    const updated: CustomEventPreset = {
      ...existing,
      updatedAt: new Date().toISOString(),
      settings: extractPresetSettings(settings, existing.includeLogo),
    };
    await saveCustomPreset(updated);
    setCustomPresets((prev) => [updated, ...prev.filter((p) => p.id !== id)]);
  };

  const handleDeleteCustomPreset = async (id: string) => {
    await deleteCustomPreset(id);
    setCustomPresets((prev) => prev.filter((p) => p.id !== id));
  };

  const handleImportCustomPresets = async (imported: CustomEventPreset[]) => {
    for (const preset of imported) {
      await saveCustomPreset(preset);
    }
    setCustomPresets((prev) => [...imported, ...prev]);
  };

  // Raffle Session History Archive CRUD (IndexedDB offline store)
  const handleSaveSessionRecord = async (name: string) => {
    const record: RaffleSessionRecord = {
      id: createId('session'),
      name,
      institutionTitle: settings.institutionTitle,
      eventHeading: settings.eventHeading,
      savedAt: new Date().toISOString(),
      participants: participants.map((p) => ({ ...p })),
      winners: winners.map((w) => ({ ...w })),
    };
    await saveSessionRecord(record);
    setSessionHistory((prev) => [record, ...prev]);
  };

  const handleRestoreSessionRecord = (session: RaffleSessionRecord) => {
    if (isBusy) return;
    setParticipants(session.participants.map((p) => ({ ...p })));
    setWinners(session.winners.map((w) => ({ ...w })));
  };

  const handleDeleteSessionRecord = async (id: string) => {
    await deleteSessionRecord(id);
    setSessionHistory((prev) => prev.filter((s) => s.id !== id));
  };

  const handleImportSessionRecords = async (imported: RaffleSessionRecord[]) => {
    for (const session of imported) {
      await saveSessionRecord(session);
    }
    setSessionHistory((prev) => [...imported, ...prev]);
  };

  const toggleBrowserFullscreen = () => {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const activeLogoUrl = settings.logoDataUrl || getSampleIconUrl(settings.selectedIconId);

  const raceModeLabel =
    settings.raceTheme === 'ducks'
      ? '3D Duck Race'
      : settings.raceTheme === 'comets'
        ? '3D Starlight Race'
        : '3D Reindeer Race';

  const quickRaceThemes: { id: RaceThemeType; label: string }[] = [
    { id: 'reindeer', label: 'Reindeer' },
    { id: 'ducks', label: 'Rubber Ducks' },
    { id: 'comets', label: 'Starlight' },
  ];

  const headingParts = useMemo(() => {
    const trimmed = settings.eventHeading.trim();
    if (!trimmed) return { leading: '', accent: '' };
    const words = trimmed.split(/\s+/);
    if (words.length === 1) return { leading: words[0], accent: '' };
    return {
      leading: words.slice(0, -1).join(' '),
      accent: words[words.length - 1],
    };
  }, [settings.eventHeading]);

  return (
    <div
      style={stageThemeVars}
      className="min-h-screen lg:h-dvh lg:overflow-hidden gala-stage-bg text-[#FAF6F7] relative flex flex-col"
    >
      {/* Dynamic Ambient Stage Effects Layer (Sparkles / Snow / Petals / Off) */}
      <AmbientSnowCanvas
        effect={settings.ambientEffect}
        accentColor={resolvedTheme.accentSoft}
        goldColor={resolvedTheme.gold}
      />

      {/* Celebratory Theme-Matched Confetti Layer (renders above winner modal) */}
      <ConfettiCanvas
        active={drawState === 'CELEBRATING'}
        burstKey={currentWinner?.id}
        colors={resolvedTheme.confettiColors}
      />

      {/* Floating Side Emblem Control: toggles hiding/showing all buttons, navigation, participants panel, and stage toolbar */}
      <div className="fixed top-4 right-4 sm:top-6 sm:right-6 z-30 flex flex-col items-center gap-2.5">
        <button
          type="button"
          onClick={() => setControlsHidden((prev) => !prev)}
          title={
            controlsHidden
              ? 'Show controls, navigation, and management panel (H)'
              : 'Hide all buttons, navigation, and panels for LED stage display (H)'
          }
          aria-label={
            controlsHidden
              ? 'Show controls and management panel'
              : 'Hide all buttons, navigation, and management panel'
          }
          aria-pressed={controlsHidden}
          className={`group relative w-12 h-12 sm:w-13 sm:h-13 rounded-full p-0.5 bg-gradient-to-br from-[#F5DDA4] via-[#C99C4E] to-[#7D5620] shadow-[0_8px_28px_rgba(0,0,0,0.6)] transition-all duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--stage-gold)] ${
            controlsHidden ? 'opacity-50 hover:opacity-100' : 'opacity-100'
          }`}
        >
          <span className="w-full h-full rounded-full bg-[#FAF6F7] flex items-center justify-center overflow-hidden p-0.5">
            <img
              src={activeLogoUrl}
              alt="Event Emblem — Toggle stage controls"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-full"
            />
          </span>
        </button>

        {!controlsHidden && (
          <button
            type="button"
            onClick={toggleBrowserFullscreen}
            title={isBrowserFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            aria-label={isBrowserFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="w-10 h-10 rounded-full bg-black/45 hover:bg-black/65 border border-[var(--stage-gold)]/35 text-[var(--stage-gold)] flex items-center justify-center shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--stage-gold)]"
          >
            {isBrowserFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Main Content Workspace */}
      <main
        id="stage"
        className="relative z-10 flex-1 lg:min-h-0 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 lg:py-4 flex flex-col justify-center"
      >
        <div
          className={`grid gap-6 lg:gap-7 items-start lg:h-full lg:min-h-0 lg:items-stretch ${
            controlsHidden ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
          }`}
        >
          {/* PRIMARY STAGE ARENA */}
          <section
            className={`${
              controlsHidden ? 'max-w-5xl mx-auto w-full' : 'lg:col-span-8'
            } flex flex-col items-center lg:h-full lg:min-h-0 lg:justify-center`}
          >
            {/* Prominent Dynamic Event Headline Lockup */}
            <div className="shrink-0 text-center max-w-4xl mx-auto px-4 sm:px-6">
              {settings.institutionTitle.trim() && (
                <p
                  className={`font-script text-[var(--stage-gold)] leading-tight tracking-wide drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] ${
                    controlsHidden
                      ? 'text-3xl sm:text-5xl lg:text-[clamp(2.25rem,4.8vh,4.25rem)]'
                      : 'text-2xl sm:text-4xl lg:text-[clamp(1.85rem,3.6vh,3.25rem)]'
                  }`}
                >
                  {settings.institutionTitle}
                </p>
              )}

              {settings.eventHeading.trim() && (
                <h1
                  className={`mt-0.5 font-serif leading-[1.08] font-semibold tracking-tight text-[#FAF6F7] [text-wrap:balance] ${
                    controlsHidden
                      ? 'text-3xl sm:text-5xl lg:text-[clamp(2.5rem,5.8vh,4.75rem)]'
                      : 'text-2xl sm:text-4xl lg:text-[clamp(2rem,4.4vh,3.75rem)]'
                  }`}
                >
                  {headingParts.leading}
                  {headingParts.accent && (
                    <>
                      {' '}
                      <span className="italic text-[var(--stage-accent-soft)] font-medium">
                        {headingParts.accent}
                      </span>
                    </>
                  )}
                </h1>
              )}

              {settings.eventSubtitle.trim() && (
                <p
                  className={`mt-1 text-[#C9AEB7] ${
                    controlsHidden
                      ? 'text-sm sm:text-base lg:text-[clamp(0.95rem,2vh,1.35rem)]'
                      : 'text-xs sm:text-sm lg:text-[clamp(0.8rem,1.65vh,1.1rem)]'
                  }`}
                >
                  {settings.eventSubtitle}
                </p>
              )}
            </div>

            {/* Interactive Draw Mode Switcher (hidden in Clean LED Projection Mode) */}
            {!controlsHidden && (
              <div className="shrink-0 mt-3 lg:mt-2.5 flex flex-wrap items-center justify-center gap-2">
                <div className="inline-flex items-center p-1 rounded-xl bg-black/35 border border-white/14 backdrop-blur-md">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setDrawMode('wheel')}
                    className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                      drawMode === 'wheel'
                        ? 'gala-primary-btn shadow-sm'
                        : 'text-[#C9AEB7] hover:text-[#FAF6F7]'
                    }`}
                  >
                    Spin the Wheel
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setDrawMode('reindeer')}
                    className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                      drawMode === 'reindeer'
                        ? 'gala-primary-btn shadow-sm'
                        : 'text-[#C9AEB7] hover:text-[#FAF6F7]'
                    }`}
                  >
                    {raceModeLabel}
                  </button>
                </div>

                {/* Quick 3D Racer & World Switcher when in 3D Race Mode */}
                {drawMode === 'reindeer' && (
                  <div className="inline-flex items-center p-1 rounded-xl bg-black/35 border border-white/14 backdrop-blur-md">
                    {quickRaceThemes.map((rt) => (
                      <button
                        key={rt.id}
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setSettings((prev) => ({ ...prev, raceTheme: rt.id }))
                        }
                        className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                          settings.raceTheme === rt.id
                            ? 'bg-white/14 text-[var(--stage-gold)]'
                            : 'text-[#C9AEB7] hover:text-[#FAF6F7]'
                        }`}
                      >
                        {rt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Active Interactive Canvas */}
            <div
              className={`${
                controlsHidden ? 'mt-3 sm:mt-4' : 'mt-2.5 lg:mt-2'
              } w-full shrink min-h-0 flex items-center justify-center`}
            >
              {drawMode === 'wheel' ? (
                <SpinWheelCanvas
                  ref={wheelRef}
                  participants={activeParticipants}
                  paletteId={settings.paletteId}
                  spinDurationSeconds={settings.spinDurationSeconds}
                  drawState={drawState}
                  logoUrl={activeLogoUrl}
                  primaryColor={resolvedTheme.primary}
                  goldColor={resolvedTheme.gold}
                  accentSoft={resolvedTheme.accentSoft}
                  bgBase={resolvedTheme.bgBase}
                  expanded={controlsHidden}
                  onSpinStart={() => setDrawState('RUNNING')}
                  onWinnerSelected={handleWinnerSelected}
                />
              ) : (
                <ReindeerRaceCanvas
                  ref={raceRef}
                  participants={activeParticipants}
                  paletteId={settings.paletteId}
                  raceDurationSeconds={settings.raceDurationSeconds}
                  drawState={drawState}
                  raceTheme={settings.raceTheme}
                  bgBase={resolvedTheme.bgBase}
                  bgMid={resolvedTheme.bgMid}
                  primaryColor={resolvedTheme.primary}
                  goldColor={resolvedTheme.gold}
                  accentSoft={resolvedTheme.accentSoft}
                  controlsHidden={controlsHidden}
                  onRaceStart={() => setDrawState('RUNNING')}
                  onPhotoFinish={() => setDrawState('PHOTO_FINISH')}
                  onWinnerSelected={handleWinnerSelected}
                />
              )}
            </div>

            {/* Primary Draw Action & Shuffle / Sound / Effects Toolbar (hidden in Clean LED Projection Mode) */}
            {!controlsHidden && (
              <div className="shrink-0 w-full flex flex-col items-center">
                <div className="mt-3 lg:mt-2.5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={isBusy || activeParticipants.length === 0}
                    onClick={handlePrimaryDraw}
                    style={{
                      boxShadow: `0 12px 34px ${hexToRgba(resolvedTheme.primary, 0.45)}`,
                    }}
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-2.5 lg:py-3 rounded-xl gala-primary-btn active:scale-[0.99] disabled:opacity-40 text-sm sm:text-base font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--stage-gold)]"
                  >
                    {drawMode === 'wheel' ? (
                      <>
                        <RotateCw className={`w-4 h-4 ${isBusy ? 'animate-spin' : ''}`} />
                        {isBusy ? 'Spinning Wheel…' : 'Spin the Wheel'}
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        {drawState === 'PHOTO_FINISH'
                          ? 'Photo Finish…'
                          : isBusy
                            ? '3D Race in Progress…'
                            : `Start ${raceModeLabel}`}
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/35 border border-white/14 backdrop-blur-md">
                    <button
                      type="button"
                      disabled={isBusy || participants.length < 2}
                      onClick={handleShuffleRoster}
                      title="Shuffle active participant order"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#C9AEB7] hover:text-[#FAF6F7] hover:bg-white/5 disabled:opacity-35 transition-colors whitespace-nowrap"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Shuffle
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                      }
                      title={settings.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        settings.soundEnabled
                          ? 'text-[var(--stage-gold)] hover:bg-white/5'
                          : 'text-[#C9AEB7]/60 hover:text-[#FAF6F7] hover:bg-white/5'
                      }`}
                    >
                      {settings.soundEnabled ? (
                        <Volume2 className="w-3.5 h-3.5" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" />
                      )}
                      Sound
                    </button>

                    <button
                      type="button"
                      onClick={handleCycleAmbientEffect}
                      title="Cycle stage ambient effect (Sparkles, Snow, Petals, Off)"
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        settings.ambientEffect !== 'none'
                          ? 'text-[var(--stage-accent-soft)] hover:bg-white/5'
                          : 'text-[#C9AEB7]/60 hover:text-[#FAF6F7] hover:bg-white/5'
                      }`}
                    >
                      {settings.ambientEffect === 'snow' ? (
                        <Snowflake className="w-3.5 h-3.5" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {AMBIENT_LABELS[settings.ambientEffect]}
                    </button>
                  </div>
                </div>

                <p className="mt-2 lg:mt-1.5 text-[11px] text-[#C9AEB7]/65 text-center">
                  Press <span className="font-mono text-[#FAF6F7]/85">Space</span> to draw
                  <span className="mx-2" aria-hidden="true">·</span>
                  Click the emblem on the top-right (or press{' '}
                  <span className="font-mono text-[#FAF6F7]/85">H</span>) to hide all controls
                </p>
              </div>
            )}
          </section>

          {/* COLLAPSIBLE MANAGEMENT & CUSTOMIZATION PANEL (hidden in Clean LED Projection Mode) */}
          {!controlsHidden && (
            <div className="lg:col-span-4 w-full lg:h-full lg:min-h-0">
              <ManagementDrawer
                activeTab={activeDrawerTab}
                onTabChange={setActiveDrawerTab}
                participants={participants}
                winners={winners}
                settings={settings}
                isBusy={isBusy}
                importError={importError}
                onClearImportError={() => setImportError(null)}
                onFileSelected={handleFileSelected}
                onAddParticipant={(name, department) =>
                  setParticipants((prev) => [
                    ...prev,
                    { id: createId('entry'), name, department, active: true },
                  ])
                }
                onBulkAddParticipants={(entries) =>
                  setParticipants((prev) => [...prev, ...entries])
                }
                onUpdateParticipant={(id, patch) =>
                  setParticipants((prev) =>
                    prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
                  )
                }
                onDeleteParticipant={(id) =>
                  setParticipants((prev) => prev.filter((item) => item.id !== id))
                }
                onRestoreSampleRoster={() => setParticipants(SAMPLE_PARTICIPANTS)}
                onClearAllParticipants={() => setParticipants([])}
                onRemoveWinnerFromPoolById={handleRemoveWinnerFromPoolById}
                onReturnWinnerToPool={handleReturnWinnerToPool}
                onToggleWinnerVoidStatus={handleToggleWinnerVoidStatus}
                onDeleteWinnerRecord={handleDeleteWinnerRecord}
                onClearWinnersLog={() => setWinners([])}
                customPresets={customPresets}
                sessionHistory={sessionHistory}
                onSaveCustomPreset={handleSaveCustomPreset}
                onUpdateCustomPreset={handleUpdateCustomPreset}
                onDeleteCustomPreset={handleDeleteCustomPreset}
                onImportCustomPresets={handleImportCustomPresets}
                onSaveSessionRecord={handleSaveSessionRecord}
                onRestoreSessionRecord={handleRestoreSessionRecord}
                onDeleteSessionRecord={handleDeleteSessionRecord}
                onImportSessionRecords={handleImportSessionRecords}
                onUpdateSettings={(patch) =>
                  setSettings((prev) => ({ ...prev, ...patch }))
                }
              />
            </div>
          )}
        </div>
      </main>

      {/* Quiet Dynamic Footer (hidden in Clean LED Projection Mode) */}
      {!controlsHidden && (
        <footer className="relative z-10 shrink-0 border-t gala-hairline py-3 lg:py-2.5 px-5 sm:px-8">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#C9AEB7]/75">
            <p className="font-serif italic text-[#EADCE1]/85">
              {settings.footerMotto.trim() || 'Live Event Raffle & Celebration Stage'}
            </p>
            <p>
              {[settings.institutionTitle.trim(), settings.eventHeading.trim()]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </footer>
      )}

      {/* Winner Celebration Modal */}
      {drawState === 'CELEBRATING' && currentWinner && (
        <WinnerCelebrationModal
          winner={currentWinner}
          logoUrl={activeLogoUrl}
          congratsHeading={settings.congratsHeading}
          raceTheme={settings.raceTheme}
          primaryColor={resolvedTheme.primary}
          accentSoft={resolvedTheme.accentSoft}
          goldColor={resolvedTheme.gold}
          bgMid={resolvedTheme.bgMid}
          bgBase={resolvedTheme.bgBase}
          onKeepInPool={handleKeepWinnerInPool}
          onRemoveFromPool={handleRemoveCurrentWinnerFromPool}
          onVoidAbsentDraw={handleVoidCurrentWinnerDraw}
          onUpdateMessage={handleUpdateCurrentWinnerMessage}
        />
      )}

      {/* Spreadsheet Auto-Detection Import Modal */}
      {pendingImport && (
        <SpreadsheetImportModal
          data={pendingImport}
          existingParticipants={participants}
          onConfirmImport={handleConfirmImport}
          onCancel={() => setPendingImport(null)}
        />
      )}
    </div>
  );
}
