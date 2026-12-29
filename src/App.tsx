import {
  Maximize2,
  Minimize2,
  Play,
  RotateCw,
  Shuffle,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AmbientSnowCanvas } from './components/AmbientSnowCanvas';
import { ConfettiCanvas } from './components/ConfettiCanvas';
import { InstallPwaBanner } from './components/InstallPwaBanner';
import { ManagementDrawer } from './components/ManagementDrawer';
import { ReindeerRaceCanvas, ReindeerRaceHandle } from './components/ReindeerRaceCanvas';
import { OnboardingModal } from './components/OnboardingModal';
import { PlacementModal } from './components/PlacementModal';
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
import { BODY_FONTS, HEADING_FONTS, SCRIPT_FONTS, findFont, loadGoogleFont } from './utils/fonts';
import { isLightColor } from './utils/occasions';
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
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [controlsHidden, setControlsHidden] = useState(false);
  const [autoHidden, setAutoHidden] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);
  const [raceTheater, setRaceTheater] = useState(false);
  const [batch, setBatch] = useState<{ total: number; picked: string[] } | null>(null);
  const [autoNext, setAutoNext] = useState(false);
  const [placementIds, setPlacementIds] = useState<string[] | null>(null);
  const raceRankingRef = useRef<Participant[] | null>(null);
  const autoHiddenRef = useRef(false);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('pro_event_picker_onboarded_v1');
    } catch {
      return false;
    }
  });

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
      const isLight = preset.isLight ?? isLightColor(preset.bgBase);
      return {
        ...preset,
        isLight,
        textMain: preset.textMain ?? (isLight ? '#0F172A' : '#FAF6F7'),
        textMuted: preset.textMuted ?? (isLight ? '#475569' : '#C9AEB7'),
      };
    }
    const bgGlow = settings.customBgGlow || preset.bgGlow;
    const bgBase = settings.customBgBase || preset.bgBase;
    const primary = settings.customPrimary || preset.primary;
    const isLight = isLightColor(bgBase);
    const bgMid = blendHex(bgBase, bgGlow, 0.42);
    const surface = isLight ? '#FFFFFF' : blendHex(bgBase, bgGlow, 0.16);
    const primaryHover = blendHex(primary, isLight ? '#000000' : '#FFFFFF', 0.14);
    const accentSoft = blendHex(primary, isLight ? '#0F172A' : '#FFFFFF', isLight ? 0.32 : 0.56);

    return {
      ...preset,
      isLight,
      bgGlow,
      bgMid,
      bgBase,
      surface,
      primary,
      primaryHover,
      accentSoft,
      gold: isLight ? '#B45309' : preset.gold,
      textMain: isLight ? '#0F172A' : '#FAF6F7',
      textMuted: isLight ? '#475569' : '#C9AEB7',
      confettiColors: [preset.gold, '#F8E3AE', primary, accentSoft, '#FAF6F7', bgGlow],
    };
  }, [
    settings.themeId,
    settings.useCustomBackground,
    settings.customBgGlow,
    settings.customBgBase,
    settings.customPrimary,
  ]);

  // Apply dynamic typography, text color, and light/dark mode globally (root, so modals/portals inherit)
  useEffect(() => {
    const h = findFont(HEADING_FONTS, settings.fontHeading);
    const b = findFont(BODY_FONTS, settings.fontBody);
    const sc = findFont(SCRIPT_FONTS, settings.fontScript);
    [h, b, sc].forEach(loadGoogleFont);
    const root = document.documentElement;
    root.style.setProperty('--font-serif', h.stack);
    root.style.setProperty('--font-sans', b.stack);
    root.style.setProperty('--font-script', sc.stack);
    root.style.setProperty('--text-main', settings.textColor || resolvedTheme.textMain);
    root.style.setProperty('--text-muted', resolvedTheme.textMuted);
    root.style.fontSize = `${Math.round(16 * (settings.textScale || 1))}px`;
    root.classList.toggle('theme-light', Boolean(resolvedTheme.isLight));
  }, [
    settings.fontHeading,
    settings.fontBody,
    settings.fontScript,
    settings.textColor,
    settings.textScale,
    resolvedTheme.isLight,
    resolvedTheme.textMain,
    resolvedTheme.textMuted,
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

  // Pool for the current draw: in a multi-winner batch, already-picked people are excluded
  const poolForDraw = useMemo(
    () => (batch ? activeParticipants.filter((p) => !batch.picked.includes(p.id)) : activeParticipants),
    [activeParticipants, batch]
  );

  const isBusy = drawState === 'RUNNING' || drawState === 'PHOTO_FINISH';

  // Auto-hide side navigation / controls while a draw is running, restore when finished
  useEffect(() => {
    if (drawState === 'RUNNING' || drawState === 'PHOTO_FINISH') {
      setMobileDrawerOpen(false);
      if (!controlsHidden) {
        autoHiddenRef.current = true;
        setAutoHidden(true);
        setControlsHidden(true);
      }
    } else if (drawState === 'IDLE' && autoHiddenRef.current && !batch && !autoNext) {
      autoHiddenRef.current = false;
      setAutoHidden(false);
      setControlsHidden(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawState, batch, autoNext]);

  // Close mobile management drawer with Escape key
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [mobileDrawerOpen]);

  const isManualCleanMode = controlsHidden && !autoHidden;

  const placementRecords = useMemo(
    () =>
      placementIds
        ? (placementIds.map((id) => winners.find((w) => w.id === id)).filter(Boolean) as WinnerRecord[])
        : [],
    [placementIds, winners]
  );

  const handleRaceFinished = useCallback((ranking: Participant[]) => {
    raceRankingRef.current = ranking;
  }, []);

  const closePlacements = (removeFromPool: boolean) => {
    const recs = placementRecords;
    if (removeFromPool) {
      const ids = new Set(recs.filter((w) => w.status !== 'absent_voided').map((w) => w.participantId));
      setParticipants((prev) => prev.filter((p) => !ids.has(p.id)));
      setWinners((prev) => prev.map((w) => (ids.has(w.participantId) && recs.some((r) => r.id === w.id) ? { ...w, removedFromPool: true } : w)));
    }
    setPlacementIds(null);
    setDrawState('IDLE');
    raceRef.current?.resetTrack();
  };

  const handlePrimaryDraw = useCallback(() => {
    if (drawState !== 'IDLE' || poolForDraw.length === 0) return;
    if (drawMode === 'wheel') {
      wheelRef.current?.spin();
    } else {
      raceRef.current?.startRace();
    }
  }, [drawState, poolForDraw.length, drawMode]);

  // Auto-start the next draw of a multi-winner batch after the previous winner is confirmed
  useEffect(() => {
    if (!autoNext || drawState !== 'IDLE') return;
    const t = window.setTimeout(() => {
      setAutoNext(false);
      if (poolForDraw.length === 0) {
        setBatch(null);
        return;
      }
      handlePrimaryDraw();
    }, 800);
    return () => window.clearTimeout(t);
  }, [autoNext, drawState, poolForDraw.length, handlePrimaryDraw]);

  const continueBatch = (forceMore = false) => {
    if (batch && (forceMore || batch.picked.length < batch.total)) setAutoNext(true);
    else setBatch(null);
  };

  const handleEndBatch = () => {
    setBatch(null);
    setAutoNext(false);
    setCurrentWinner(null);
    setDrawState('IDLE');
    if (drawMode === 'reindeer') raceRef.current?.resetTrack();
  };

  // Keyboard shortcuts: Space launches draw, H toggles clean projection mode (hides all controls)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pendingImport || currentWinner || placementIds || showOnboarding) return;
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
  }, [handlePrimaryDraw, pendingImport, currentWinner, placementIds, showOnboarding, drawState]);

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

      // One race, many winners: the finishing order IS the placement list (no re-racing)
      const ranking = raceRankingRef.current;
      raceRankingRef.current = null;
      if (drawMode === 'reindeer' && settings.winnerCount > 1 && ranking && ranking.length > 0) {
        const count = Math.min(settings.winnerCount, ranking.length);
        const now = new Date().toISOString();
        const records: WinnerRecord[] = ranking.slice(0, count).map((p, idx) => ({
          id: createId('win'),
          drawNumber: nextDrawNumber + (count - 1 - idx),
          participantId: p.id,
          name: p.name,
          department: p.department,
          mode: drawMode,
          celebrationMessage: interpolateCelebrationMessage(settings.messageTemplate, p.name, p.department, settings.messageTemplateNoDept),
          drawnAt: now,
          removedFromPool: false,
        }));
        setWinners((prev) => [...records, ...prev]);
        setPlacementIds(records.map((r) => r.id));
        setCurrentWinner(null);
        setDrawState('CELEBRATING');
        return;
      }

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

      const total = batch ? batch.total : Math.min(settings.winnerCount || 1, activeParticipants.length);
      if (total > 1) {
        setBatch({ total, picked: [...(batch?.picked ?? []), winner.id] });
      } else {
        setBatch(null);
      }
      setWinners((prev) => [record, ...prev]);
      setCurrentWinner(record);
      setDrawState('CELEBRATING');
    },
    [winners, drawMode, settings.messageTemplate, settings.messageTemplateNoDept, settings.winnerCount, batch, activeParticipants.length]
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
    continueBatch();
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
    continueBatch();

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
    const voidedPid = currentWinner.participantId;
    if (batch) {
      setBatch({ ...batch, picked: batch.picked.filter((id) => id !== voidedPid) });
      continueBatch(true);
    }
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
      : settings.raceTheme === 'cars' || settings.raceTheme === 'comets' ? '3D Car Race' : settings.raceTheme === 'marbles' ? '3D Marble Race' : '3D Reindeer Race';

  const quickRaceThemes: { id: RaceThemeType; label: string }[] = [
    { id: 'reindeer', label: 'Reindeer' },
    { id: 'ducks', label: 'Rubber Ducks' },
    { id: 'cars', label: 'Car Race' },
    { id: 'marbles', label: 'Marble Run' },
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
      className="min-h-screen stage-viewport-lock gala-stage-bg text-[var(--text-main)] relative flex flex-col"
    >
      {/* Dynamic Ambient Stage Effects Layer (Sparkles / Snow / Petals / Off) */}
      <AmbientSnowCanvas
        effect={raceTheater ? 'none' : settings.ambientEffect}
        accentColor={resolvedTheme.accentSoft}
        goldColor={resolvedTheme.gold}
      />

      {/* Celebratory Theme-Matched Confetti Layer (renders above winner modal) */}
      <ConfettiCanvas
        active={drawState === 'CELEBRATING'}
        burstKey={currentWinner?.id ?? placementIds?.[0]}
        colors={resolvedTheme.confettiColors}
      />

      {/* Mobile & Tablet Top Utility Bar (non-overlapping on < lg when controls are visible, drawer closed, and not in 3D theater) */}
      {!controlsHidden && !mobileDrawerOpen && !raceTheater && (
        <div className="relative z-20 lg:hidden w-full max-w-[1440px] mx-auto px-4 sm:px-6 pt-3 pb-1 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl bg-black/35 hover:bg-black/50 border border-white/15 text-xs font-semibold text-[var(--text-main)] backdrop-blur-md transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--stage-gold)]" />
            <span>Manage</span>
            <span className="font-mono text-[11px] text-[var(--stage-gold)]">
              ({activeParticipants.length})
            </span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleBrowserFullscreen}
              title={isBrowserFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-label={isBrowserFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="w-10 h-10 rounded-full bg-black/45 hover:bg-black/65 border border-[var(--stage-gold)]/40 text-[var(--stage-gold)] flex items-center justify-center shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--stage-gold)]"
            >
              {isBrowserFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                autoHiddenRef.current = false;
                setAutoHidden(false);
                setControlsHidden(true);
              }}
              title="Hide all buttons, navigation, and panels for LED stage display (H)"
              aria-label="Hide all buttons, navigation, and management panel"
              aria-pressed={controlsHidden}
              className="w-10 h-10 rounded-full p-0.5 bg-gradient-to-br from-[#F5DDA4] via-[#C99C4E] to-[#7D5620] shadow-md transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--stage-gold)]"
            >
              <span className="w-full h-full rounded-full bg-[#FAF6F7] flex items-center justify-center overflow-hidden p-0.5">
                <img
                  src={activeLogoUrl}
                  alt="Event Emblem — Hide stage controls"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover rounded-full"
                />
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Floating Side Emblem Control: always visible on lg+, and visible on mobile/tablet when controls are hidden (hidden in 3D theater fullscreen) */}
      {!raceTheater && (
      <div
        className={`fixed top-3 right-3 sm:top-6 sm:right-6 z-30 flex-col items-center gap-2.5 ${
          controlsHidden ? 'flex' : 'hidden lg:flex'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            autoHiddenRef.current = false;
            setAutoHidden(false);
            setControlsHidden((prev) => !prev);
          }}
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
          className={`group relative w-11 h-11 sm:w-13 sm:h-13 rounded-full p-0.5 bg-gradient-to-br from-[#F5DDA4] via-[#C99C4E] to-[#7D5620] shadow-[0_8px_28px_rgba(0,0,0,0.6)] transition-all duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--stage-gold)] ${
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
      )}

      {/* Main Content Workspace */}
      <main
        id="stage"
        className={`relative ${mobileDrawerOpen || raceTheater ? 'z-40' : 'z-10'} flex-1 lg:min-h-0 w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-2 pb-4 sm:py-4 flex flex-col justify-center`}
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
                  className={`mt-0.5 font-serif leading-[1.08] font-semibold tracking-tight text-[var(--text-main)] [text-wrap:balance] ${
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
              <div className="shrink-0 mt-3 lg:mt-2.5 w-full flex flex-wrap items-center justify-center gap-2">
                <div className="inline-flex max-w-full overflow-x-auto items-center p-1 rounded-xl bg-black/35 border border-white/14 backdrop-blur-md">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setDrawMode('wheel')}
                    className={`min-h-[38px] sm:min-h-[36px] px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                      drawMode === 'wheel'
                        ? 'gala-primary-btn shadow-sm'
                        : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
                    }`}
                  >
                    Spin the Wheel
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setDrawMode('reindeer')}
                    className={`min-h-[38px] sm:min-h-[36px] px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                      drawMode === 'reindeer'
                        ? 'gala-primary-btn shadow-sm'
                        : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {raceModeLabel}
                  </button>
                </div>

                {/* Quick 3D Racer & World Switcher when in 3D Race Mode */}
                {drawMode === 'reindeer' && (
                  <div className="inline-flex max-w-full overflow-x-auto items-center p-1 rounded-xl bg-black/35 border border-white/14 backdrop-blur-md">
                    {quickRaceThemes.map((rt) => (
                      <button
                        key={rt.id}
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setSettings((prev) => ({ ...prev, raceTheme: rt.id }))
                        }
                        className={`min-h-[34px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                          settings.raceTheme === rt.id
                            ? 'bg-white/14 text-[var(--stage-gold)]'
                            : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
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
                  participants={poolForDraw}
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
                  participants={poolForDraw}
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
                  hideBroadcastControls={isManualCleanMode}
                  onTheaterChange={setRaceTheater}
                  winnerCount={settings.winnerCount}
                  onRaceFinished={handleRaceFinished}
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
                    disabled={isBusy || poolForDraw.length === 0}
                    onClick={handlePrimaryDraw}
                    style={{
                      boxShadow: resolvedTheme.isLight
                        ? '0 4px 14px rgba(15, 23, 42, 0.16)'
                        : `0 12px 34px ${hexToRgba(resolvedTheme.primary, 0.45)}`,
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

                  <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-black/35 border border-white/14 text-xs text-[#C9AEB7]" title="How many winners to pick in one go (drawn one by one)">
                    <span>Winners</span>
                    <button type="button" aria-label="Fewer winners" disabled={isBusy || !!batch || settings.winnerCount <= 1} onClick={() => setSettings((p) => ({ ...p, winnerCount: Math.max(1, p.winnerCount - 1) }))} className="w-8 h-8 sm:w-7 sm:h-7 rounded-md hover:bg-white/10 disabled:opacity-35 flex items-center justify-center text-sm">−</button>
                    <input type="number" min={1} max={Math.max(1, activeParticipants.length)} aria-label="Number of winners" disabled={isBusy || !!batch} value={settings.winnerCount} onChange={(e) => { const v = Math.floor(Number(e.target.value)); setSettings((p) => ({ ...p, winnerCount: Math.min(Math.max(1, activeParticipants.length), Math.max(1, Number.isFinite(v) ? v : 1)) })); }} className="w-10 text-center bg-transparent font-mono text-[var(--text-main)] focus:outline-none" />
                    <button type="button" aria-label="More winners" disabled={isBusy || !!batch || settings.winnerCount >= activeParticipants.length} onClick={() => setSettings((p) => ({ ...p, winnerCount: Math.min(Math.max(1, activeParticipants.length), p.winnerCount + 1) }))} className="w-8 h-8 sm:w-7 sm:h-7 rounded-md hover:bg-white/10 disabled:opacity-35 flex items-center justify-center text-sm">+</button>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-black/35 border border-white/14 backdrop-blur-md max-w-full">
                    <button
                      type="button"
                      disabled={isBusy || participants.length < 2}
                      onClick={handleShuffleRoster}
                      title="Shuffle active participant order"
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-2 rounded-lg text-xs font-medium text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/5 disabled:opacity-35 transition-colors whitespace-nowrap"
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
                      className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        settings.soundEnabled
                          ? 'text-[var(--stage-gold)] hover:bg-white/5'
                          : 'text-[#C9AEB7]/60 hover:text-[var(--text-main)] hover:bg-white/5'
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
                      className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        settings.ambientEffect !== 'none'
                          ? 'text-[var(--stage-accent-soft)] hover:bg-white/5'
                          : 'text-[#C9AEB7]/60 hover:text-[var(--text-main)] hover:bg-white/5'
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

                <p className="hidden lg:block mt-2 lg:mt-1.5 text-[11px] text-[#C9AEB7]/65 text-center">
                  Press <span className="font-mono text-[var(--text-main)]/85">Space</span> to draw
                  <span className="mx-2" aria-hidden="true">·</span>
                  Click the emblem on the top-right (or press{' '}
                  <span className="font-mono text-[var(--text-main)]/85">H</span>) to hide all controls
                </p>
              </div>
            )}
          </section>

          {/* MANAGEMENT & CUSTOMIZATION PANEL: permanent sidebar on lg+, clean slide-over drawer only on < lg (no bottom duplication) */}
          {!controlsHidden && (
            <div
              className={
                mobileDrawerOpen
                  ? 'fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm lg:static lg:z-auto lg:block lg:bg-transparent lg:backdrop-blur-none lg:col-span-4 lg:h-full lg:min-h-0'
                  : 'hidden lg:block lg:col-span-4 w-full lg:h-full lg:min-h-0'
              }
              onClick={
                mobileDrawerOpen
                  ? (e) => {
                      if (e.target === e.currentTarget) setMobileDrawerOpen(false);
                    }
                  : undefined
              }
            >
              <div
                className={
                  mobileDrawerOpen
                    ? 'relative w-full max-w-md h-full p-2.5 sm:p-4 flex flex-col lg:max-w-none lg:p-0'
                    : 'w-full h-full'
                }
              >
                {mobileDrawerOpen && (
                  <div className="lg:hidden flex items-center justify-between px-3.5 py-2 mb-2 rounded-xl gala-panel text-xs font-semibold text-[var(--text-main)] shrink-0">
                    <span>Event Studio &amp; Roster</span>
                    <button
                      type="button"
                      onClick={() => setMobileDrawerOpen(false)}
                      aria-label="Close management panel"
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-[var(--text-main)] transition-colors"
                    >
                      <span>Done</span>
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
                <div className={mobileDrawerOpen ? 'flex-1 min-h-0' : 'h-full'}>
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
                onOpenOnboarding={() => setShowOnboarding(true)}
              />
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Quiet Dynamic Footer (hidden in Clean LED Projection Mode) */}
      {!controlsHidden && (
        <footer className={`relative z-10 shrink-0 border-t gala-hairline py-3 lg:py-2.5 px-5 sm:px-8 ${raceTheater ? 'hidden' : ''}`}>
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
          batchIndex={batch ? batch.picked.length : 1}
          batchTotal={batch ? batch.total : 1}
          onEndBatch={handleEndBatch}
        />
      )}

      {drawState === 'CELEBRATING' && placementIds && placementRecords.length > 0 && (
        <PlacementModal
          placements={placementRecords}
          heading={settings.congratsHeading.trim() || 'Final Placements'}
          primaryColor={resolvedTheme.primary}
          accentSoft={resolvedTheme.accentSoft}
          goldColor={resolvedTheme.gold}
          bgMid={resolvedTheme.bgMid}
          bgBase={resolvedTheme.bgBase}
          onKeepAll={() => closePlacements(false)}
          onRemoveAll={() => closePlacements(true)}
          onToggleVoid={handleToggleWinnerVoidStatus}
        />
      )}

      {/* First-Run Quick Setup Wizard */}
      {showOnboarding && (
        <OnboardingModal
          onSelectOccasion={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
          onComplete={({ participants: imported, drawMode: nextMode, winnerCount }) => {
            if (imported && imported.length > 0) {
              setParticipants(imported);
            }
            if (nextMode) setDrawMode(nextMode);
            if (winnerCount) setSettings((prev) => ({ ...prev, winnerCount }));
            try {
              localStorage.setItem('pro_event_picker_onboarded_v1', '1');
            } catch {
              // ignore
            }
            setShowOnboarding(false);
          }}
          onSkip={() => {
            try {
              localStorage.setItem('pro_event_picker_onboarded_v1', '1');
            } catch {
              // ignore
            }
            setShowOnboarding(false);
          }}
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

      {/* Non-intrusive PWA Install Banner */}
      <InstallPwaBanner
        hidden={controlsHidden || raceTheater || showOnboarding || Boolean(pendingImport)}
      />
    </div>
  );
}
