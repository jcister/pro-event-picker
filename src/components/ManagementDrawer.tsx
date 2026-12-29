import { TypographyControls } from './TypographyControls';
import {
  AlertTriangle,
  Archive,
  Check,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  ImagePlus,
  ListPlus,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Type,
  Upload,
  UserMinus,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  AmbientEffectType,
  CELEBRATION_MESSAGE_PRESETS,
  CelebrationSettings,
  CustomEventPreset,
  DEFAULT_CELEBRATION_SETTINGS,
  DrawerTab,
  Participant,
  RaceThemeType,
  RaffleSessionRecord,
  STAGE_THEME_PRESETS,
  WHEEL_PALETTE_PRESETS,
  WinnerRecord,
} from '../types/raffle';
import { holidayAudio } from '../utils/audio';
import { DEPARTMENT_LABEL_PRESETS, OCCASION_TEMPLATES } from '../utils/occasions';
import { SAMPLE_ICON_PRESETS, getSampleIconUrl } from '../utils/sampleIcons';
import {
  downloadSampleRosterTemplate,
  exportWinnersToCSV,
  exportWinnersToExcel,
  normalizeParticipantName,
} from '../utils/spreadsheet';
import {
  createId,
  getSegmentColor,
  hasDepartmentValue,
  interpolateCelebrationMessage,
  rephraseTemplateWithoutDepartment,
} from '../utils/storage';
import { HistoryPanel } from './HistoryPanel';
import { PresetLibrarySection } from './PresetLibrarySection';

type CustomizeSubTab = 'branding' | 'theme' | 'message' | 'pacing';

interface ManagementDrawerProps {
  activeTab: DrawerTab;
  onTabChange: (tab: DrawerTab) => void;
  participants: Participant[];
  winners: WinnerRecord[];
  settings: CelebrationSettings;
  isBusy: boolean;
  importError: string | null;
  onClearImportError: () => void;
  onFileSelected: (file: File) => void;
  onAddParticipant: (name: string, department: string) => void;
  onBulkAddParticipants: (entries: Participant[]) => void;
  onUpdateParticipant: (id: string, patch: Partial<Participant>) => void;
  onDeleteParticipant: (id: string) => void;
  onRestoreSampleRoster: () => void;
  onClearAllParticipants: () => void;
  onRemoveWinnerFromPoolById: (participantId: string, winnerRecordId: string) => void;
  onReturnWinnerToPool: (winner: WinnerRecord) => void;
  onToggleWinnerVoidStatus: (winnerRecordId: string) => void;
  onDeleteWinnerRecord: (winnerRecordId: string) => void;
  onClearWinnersLog: () => void;
  customPresets: CustomEventPreset[];
  sessionHistory: RaffleSessionRecord[];
  onSaveCustomPreset: (name: string, includeLogo: boolean) => Promise<void>;
  onUpdateCustomPreset: (id: string) => Promise<void>;
  onDeleteCustomPreset: (id: string) => Promise<void>;
  onImportCustomPresets: (presets: CustomEventPreset[]) => Promise<void>;
  onSaveSessionRecord: (name: string) => Promise<void>;
  onRestoreSessionRecord: (session: RaffleSessionRecord) => void;
  onDeleteSessionRecord: (id: string) => Promise<void>;
  onImportSessionRecords: (sessions: RaffleSessionRecord[]) => Promise<void>;
  onUpdateSettings: (patch: Partial<CelebrationSettings>) => void;
  onOpenOnboarding?: () => void;
}

const AMBIENT_EFFECT_OPTIONS: { id: AmbientEffectType; label: string }[] = [
  { id: 'sparkles', label: 'Sparkles' },
  { id: 'snow', label: 'Snow' },
  { id: 'petals', label: 'Petals' },
  { id: 'none', label: 'Off' },
];

const RACE_STYLE_OPTIONS: { id: RaceThemeType; label: string; hint: string }[] = [
  { id: 'reindeer', label: '3D Reindeer', hint: 'Snowy village' },
  { id: 'ducks', label: '3D Ducks', hint: 'River canal' },
  { id: 'cars', label: '3D Car Race', hint: 'Winding circuit' },
  { id: 'marbles', label: '3D Marble Run', hint: 'Downhill track' },
];

export function ManagementDrawer({
  activeTab,
  onTabChange,
  participants,
  winners,
  settings,
  isBusy,
  importError,
  onClearImportError,
  onFileSelected,
  onAddParticipant,
  onBulkAddParticipants,
  onUpdateParticipant,
  onDeleteParticipant,
  onRestoreSampleRoster,
  onClearAllParticipants,
  onRemoveWinnerFromPoolById,
  onReturnWinnerToPool,
  onToggleWinnerVoidStatus,
  onDeleteWinnerRecord,
  onClearWinnersLog,
  customPresets,
  sessionHistory,
  onSaveCustomPreset,
  onUpdateCustomPreset,
  onDeleteCustomPreset,
  onImportCustomPresets,
  onSaveSessionRecord,
  onRestoreSessionRecord,
  onDeleteSessionRecord,
  onImportSessionRecords,
  onUpdateSettings,
  onOpenOnboarding,
}: ManagementDrawerProps) {
  const deptLabel = (settings.departmentLabel ?? 'Group / Team').trim();
  const showDeptField = deptLabel.length > 0;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Customize sub-navigation for effortless editing without endless scrolling
  const [customizeSubTab, setCustomizeSubTab] = useState<CustomizeSubTab>('branding');

  // Manual entry state
  const [newName, setNewName] = useState('');
  const [newDepartment, setNewDepartment] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState('ALL');

  // Bulk paste & duplicate warning state
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [duplicateManualPending, setDuplicateManualPending] = useState<{
    name: string;
    department: string;
  } | null>(null);
  const [rosterNotice, setRosterNotice] = useState<string | null>(null);

  // Custom square logo upload validation state
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const [pendingNonSquareLogo, setPendingNonSquareLogo] = useState<{
    src: string;
    width: number;
    height: number;
  } | null>(null);

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDept, setEditDept] = useState('');

  // Inline non-destructive confirmation flags
  const [confirmClearRoster, setConfirmClearRoster] = useState(false);
  const [confirmClearWinners, setConfirmClearWinners] = useState(false);

  const activeLogoPreview = settings.logoDataUrl || getSampleIconUrl(settings.selectedIconId);

  const departments = useMemo(() => {
    const set = new Set<string>();
    participants.forEach((p) => {
      if (hasDepartmentValue(p.department)) set.add(p.department.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [participants]);

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return participants.filter((p) => {
      if (selectedDeptFilter !== 'ALL' && p.department !== selectedDeptFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) || p.department.toLowerCase().includes(q)
      );
    });
  }, [participants, searchQuery, selectedDeptFilter]);

  const activeCount = useMemo(
    () => participants.filter((p) => p.active).length,
    [participants]
  );

  const activeParticipantIds = useMemo(
    () => new Set(participants.filter((p) => p.active).map((p) => p.id)),
    [participants]
  );

  const activeNormalizedNames = useMemo(
    () =>
      new Set(
        participants.filter((p) => p.active).map((p) => normalizeParticipantName(p.name))
      ),
    [participants]
  );

  const allNormalizedNames = useMemo(
    () => new Set(participants.map((p) => normalizeParticipantName(p.name))),
    [participants]
  );

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) return;
    const dept = newDepartment.trim();

    if (allNormalizedNames.has(normalizeParticipantName(trimmedName))) {
      setDuplicateManualPending({ name: trimmedName, department: dept });
      return;
    }

    onAddParticipant(trimmedName, dept);
    setNewName('');
    setNewDepartment('');
    setDuplicateManualPending(null);
    setRosterNotice(null);
  };

  const handleConfirmManualDuplicate = () => {
    if (!duplicateManualPending) return;
    onAddParticipant(duplicateManualPending.name, duplicateManualPending.department);
    setNewName('');
    setNewDepartment('');
    setDuplicateManualPending(null);
  };

  const handleBulkPasteSubmit = () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    const seen = new Set(allNormalizedNames);
    const uniqueEntries: Participant[] = [];
    let skippedDupes = 0;

    for (const line of lines) {
      const parts = line.includes('\t') ? line.split('\t') : line.split(',');
      const name = (parts[0] ?? '').trim();
      const dept = (parts[1] ?? '').trim();
      if (!name) continue;

      const norm = normalizeParticipantName(name);
      if (seen.has(norm)) {
        skippedDupes++;
        continue;
      }
      seen.add(norm);
      uniqueEntries.push({
        id: createId('entry'),
        name,
        department: dept,
        active: true,
      });
    }

    if (uniqueEntries.length > 0) {
      onBulkAddParticipants(uniqueEntries);
    }
    setBulkText('');
    setShowBulkPaste(false);
    setRosterNotice(
      skippedDupes > 0
        ? `Added ${uniqueEntries.length} unique ${uniqueEntries.length === 1 ? 'entry' : 'entries'} · ${skippedDupes} ${skippedDupes === 1 ? 'duplicate' : 'duplicates'} skipped`
        : `Added ${uniqueEntries.length} ${uniqueEntries.length === 1 ? 'entry' : 'entries'}`
    );
  };

  const startEdit = (p: Participant) => {
    setEditingId(p.id);
    setEditName(p.name);
    setEditDept(p.department);
  };

  const commitEdit = () => {
    if (!editingId) return;
    const trimmed = editName.trim();
    if (trimmed) {
      onUpdateParticipant(editingId, {
        name: trimmed,
        department: editDept.trim(),
      });
    }
    setEditingId(null);
  };

  const previewWithDept =
    participants.find((p) => hasDepartmentValue(p.department)) ?? {
      name: 'Alex Rivera',
      department: 'Blue Team',
    };

  const previewWithoutDept =
    participants.find((p) => !hasDepartmentValue(p.department)) ?? {
      name: previewWithDept.name,
      department: '',
    };

  const noDeptParticipantCount = useMemo(
    () => participants.filter((p) => !hasDepartmentValue(p.department)).length,
    [participants]
  );

  const autoRephrasedNoDept = useMemo(
    () => rephraseTemplateWithoutDepartment(settings.messageTemplate),
    [settings.messageTemplate]
  );

  // Renders a square 512x512 PNG data URL (preserves transparency, safe for localStorage)
  const renderSquareIconDataUrl = (img: HTMLImageElement, centerCrop: boolean): string => {
    const outSize = 512;
    const canvas = document.createElement('canvas');
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return img.src;

    const natW = img.naturalWidth || outSize;
    const natH = img.naturalHeight || outSize;

    if (centerCrop) {
      const side = Math.min(natW, natH);
      const sx = (natW - side) / 2;
      const sy = (natH - side) / 2;
      ctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);
    } else {
      ctx.drawImage(img, 0, 0, outSize, outSize);
    }
    return canvas.toDataURL('image/png');
  };

  const handleLogoFileSelected = (file: File) => {
    setLogoUploadError(null);
    setPendingNonSquareLogo(null);

    if (!file.type.startsWith('image/')) {
      setLogoUploadError('Please select a valid PNG, JPG, WebP, or SVG image file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        setLogoUploadError('Could not read the selected image file.');
        return;
      }

      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (w === 0 || h === 0) {
          setLogoUploadError('The uploaded image has invalid dimensions.');
          return;
        }

        // Enforce equal square width and height (allow 1px rounding tolerance)
        if (Math.abs(w - h) > 1) {
          setPendingNonSquareLogo({ src: dataUrl, width: w, height: h });
          setLogoUploadError(
            `Uploaded image is ${w} × ${h} px. Please upload a square icon (equal width & length) or center-crop it below.`
          );
          return;
        }

        const optimized = renderSquareIconDataUrl(img, false);
        onUpdateSettings({ logoDataUrl: optimized });
      };
      img.onerror = () => {
        setLogoUploadError('Unable to decode that image. Try a standard PNG, JPG, or WebP icon.');
      };
      img.src = dataUrl;
    };
    reader.onerror = () => {
      setLogoUploadError('Failed to read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCenterCroppedLogo = () => {
    if (!pendingNonSquareLogo) return;
    const img = new Image();
    img.onload = () => {
      const optimized = renderSquareIconDataUrl(img, true);
      onUpdateSettings({ logoDataUrl: optimized });
      setPendingNonSquareLogo(null);
      setLogoUploadError(null);
    };
    img.src = pendingNonSquareLogo.src;
  };

  return (
    <aside
      aria-label="Raffle Management Panel"
      className="gala-panel rounded-2xl flex flex-col h-full min-h-[520px] lg:min-h-0 lg:h-full lg:max-h-none overflow-hidden"
    >
      {/* Clean Top Segmented Navigation */}
      <div className="p-2.5 sm:p-3 border-b gala-hairline">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-black/35 border border-white/10">
          <button
            type="button"
            onClick={() => onTabChange('participants')}
            className={`min-h-[38px] sm:min-h-[34px] px-1 sm:px-1.5 py-2 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap truncate ${
              activeTab === 'participants'
                ? 'gala-primary-btn shadow-sm'
                : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
            }`}
          >
            Entries ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => onTabChange('winners')}
            className={`min-h-[38px] sm:min-h-[34px] px-1 sm:px-1.5 py-2 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap truncate ${
              activeTab === 'winners'
                ? 'gala-primary-btn shadow-sm'
                : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
            }`}
          >
            Winners ({winners.length})
          </button>
          <button
            type="button"
            onClick={() => onTabChange('history')}
            className={`min-h-[38px] sm:min-h-[34px] px-1 sm:px-1.5 py-2 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap truncate ${
              activeTab === 'history'
                ? 'gala-primary-btn shadow-sm'
                : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
            }`}
          >
            History ({sessionHistory.length})
          </button>
          <button
            type="button"
            onClick={() => onTabChange('celebration')}
            className={`min-h-[38px] sm:min-h-[34px] px-1 sm:px-1.5 py-2 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap truncate ${
              activeTab === 'celebration'
                ? 'gala-primary-btn shadow-sm'
                : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
            }`}
          >
            Customize
          </button>
        </div>
      </div>

      {/* TAB 1: PARTICIPANTS */}
      {activeTab === 'participants' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Spreadsheet Import & Template Controls */}
          <div className="p-4 border-b gala-hairline space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onFileSelected(file);
                }
                e.target.value = '';
              }}
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-[var(--stage-gold)]/35 text-xs font-semibold text-[var(--text-main)] transition-colors whitespace-nowrap disabled:opacity-45"
              >
                <Upload className="w-3.5 h-3.5 text-[var(--stage-gold)]" />
                Import Excel / CSV
              </button>

              <button
                type="button"
                onClick={() => downloadSampleRosterTemplate(settings.eventHeading)}
                title="Download sample Excel template with Name and Department headers"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-black/30 hover:bg-white/[0.08] border border-white/12 text-xs font-medium text-[#C9AEB7] hover:text-[var(--text-main)] transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Template
              </button>
            </div>

            {importError && (
              <div className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-[#6E132B]/40 border border-[#F2A7BE]/30 text-xs text-[var(--text-main)]">
                <span>{importError}</span>
                <button
                  type="button"
                  onClick={onClearImportError}
                  aria-label="Dismiss error"
                  className="text-[#F2A7BE] hover:text-white shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Manual Add Entry Form */}
            <form onSubmit={handleManualSubmit} className="space-y-2">
              <div className={`grid grid-cols-1 ${showDeptField ? 'sm:grid-cols-2' : ''} gap-2`}>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (duplicateManualPending) setDuplicateManualPending(null);
                  }}
                  disabled={isBusy}
                  placeholder="Participant full name"
                  aria-label="Participant name"
                  className="w-full px-3 py-2 rounded-lg bg-black/35 border border-white/14 text-xs text-[var(--text-main)] placeholder:text-[#C9AEB7]/55 focus:outline-none focus:border-[var(--stage-gold)]"
                />
                {showDeptField && (
                  <input
                    type="text"
                    value={newDepartment}
                    onChange={(e) => setNewDepartment(e.target.value)}
                    disabled={isBusy}
                    placeholder={`${deptLabel} (optional)`}
                    aria-label={`Participant ${deptLabel}`}
                    className="w-full px-3 py-2 rounded-lg bg-black/35 border border-white/14 text-xs text-[var(--text-main)] placeholder:text-[#C9AEB7]/55 focus:outline-none focus:border-[var(--stage-gold)]"
                  />
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="submit"
                  disabled={isBusy || !newName.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg gala-primary-btn disabled:opacity-40 text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Entry
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setShowBulkPaste((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/5 transition-colors whitespace-nowrap"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                  {showBulkPaste ? 'Hide Bulk Paste' : 'Bulk Paste'}
                </button>
              </div>
            </form>

            {duplicateManualPending && (
              <div className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-black/45 border border-[var(--stage-gold)]/40 text-xs">
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle className="w-3.5 h-3.5 text-[var(--stage-gold)] shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <p className="text-[var(--text-main)]">
                      <span className="font-semibold">{duplicateManualPending.name}</span> is already in the roster.
                    </p>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleConfirmManualDuplicate}
                        className="text-[var(--stage-gold)] hover:brightness-110 font-semibold"
                      >
                        Add Anyway
                      </button>
                      <button
                        type="button"
                        onClick={() => setDuplicateManualPending(null)}
                        className="text-[#C9AEB7] hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {rosterNotice && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/35 border border-[var(--stage-gold)]/30 text-xs text-[var(--stage-gold)]">
                <span>{rosterNotice}</span>
                <button
                  type="button"
                  onClick={() => setRosterNotice(null)}
                  aria-label="Dismiss notice"
                  className="text-[#C9AEB7] hover:text-white shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {showBulkPaste && (
              <div className="pt-1 space-y-2">
                <textarea
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={'One entry per line (Name, Group / Team):\nAlex Rivera, Blue Team\nSam Taylor, VIP Guests'}
                  className="w-full p-2.5 rounded-lg bg-black/35 border border-white/16 text-xs text-[var(--text-main)] placeholder:text-[#C9AEB7]/50 focus:outline-none focus:border-[var(--stage-gold)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBulkPaste(false)}
                    className="px-3 py-1.5 text-xs text-[#C9AEB7] hover:text-[var(--text-main)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!bulkText.trim()}
                    onClick={handleBulkPasteSubmit}
                    className="px-3.5 py-1.5 rounded-lg gala-primary-btn disabled:opacity-40 text-xs font-semibold"
                  >
                    Add Pasted Lines
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Search & Department Filter */}
          <div className="px-4 py-3 border-b gala-hairline flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#C9AEB7]/65 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search roster…"
                aria-label="Search participants"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-black/35 border border-white/14 text-xs text-[var(--text-main)] placeholder:text-[#C9AEB7]/55 focus:outline-none focus:border-[var(--stage-gold)]"
              />
            </div>

            <select
              value={selectedDeptFilter}
              onChange={(e) => setSelectedDeptFilter(e.target.value)}
              aria-label="Filter by group or team"
              className="max-w-[140px] px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/14 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--stage-gold)]"
            >
              <option value="ALL">All Groups</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Scrollable Roster Rows */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06] px-2">
            {filteredParticipants.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <p className="text-sm text-[var(--text-main)] font-medium">No matching participants</p>
                <p className="text-xs text-[#C9AEB7]">
                  Import an Excel/CSV file, add entries manually, or clear your filter.
                </p>
              </div>
            ) : (
              filteredParticipants.map((p) => {
                const overallIdx = participants.findIndex((item) => item.id === p.id);
                const resolvedColor = getSegmentColor(p, Math.max(0, overallIdx), settings.paletteId);
                const isEditing = editingId === p.id;

                return (
                  <div
                    key={p.id}
                    className={`py-2.5 px-2 flex items-center justify-between gap-2 rounded-lg transition-colors hover:bg-white/[0.03] ${
                      !p.active ? 'opacity-45' : ''
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex-1 flex flex-col gap-1.5 pr-1">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-2 py-1 rounded bg-black/45 border border-[var(--stage-gold)]/50 text-xs text-[var(--text-main)]"
                        />
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editDept}
                            onChange={(e) => setEditDept(e.target.value)}
                            placeholder={deptLabel || 'Group / Team'}
                            aria-label={`Edit ${deptLabel || 'Group'}`}
                            className="flex-1 px-2 py-1 rounded bg-black/45 border border-white/15 text-xs text-[#C9AEB7]"
                          />
                          <button
                            type="button"
                            onClick={commitEdit}
                            aria-label="Save changes"
                            className="p-1.5 rounded gala-primary-btn"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel edit"
                            className="p-1.5 rounded bg-white/10 text-[#C9AEB7]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {/* Interactive custom segment color swatch */}
                          <label
                            title="Customize segment color"
                            className="relative w-6 h-6 sm:w-4 sm:h-4 rounded-full shrink-0 cursor-pointer border border-white/25 overflow-hidden"
                            style={{ backgroundColor: resolvedColor }}
                          >
                            <input
                              type="color"
                              disabled={isBusy}
                              value={resolvedColor}
                              onChange={(e) =>
                                onUpdateParticipant(p.id, { color: e.target.value })
                              }
                              aria-label={`Segment color for ${p.name}`}
                              className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                            />
                          </label>

                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[var(--text-main)] truncate">
                              {p.name}
                            </p>
                            {hasDepartmentValue(p.department) && (
                              <p className="text-[11px] text-[#C9AEB7] truncate">
                                {p.department}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 sm:gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              onUpdateParticipant(p.id, { active: !p.active })
                            }
                            title={p.active ? 'Temporarily exclude from draw' : 'Include in draw'}
                            aria-label={p.active ? `Exclude ${p.name}` : `Include ${p.name}`}
                            className="min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 p-2 sm:p-1.5 rounded-md flex items-center justify-center text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/5 transition-colors disabled:opacity-35"
                          >
                            {p.active ? (
                              <Eye className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            ) : (
                              <EyeOff className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startEdit(p)}
                            title="Edit entry"
                            aria-label={`Edit ${p.name}`}
                            className="min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 p-2 sm:p-1.5 rounded-md flex items-center justify-center text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/5 transition-colors disabled:opacity-35"
                          >
                            <Edit3 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onDeleteParticipant(p.id)}
                            title="Remove from roster"
                            aria-label={`Delete ${p.name}`}
                            className="min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 p-2 sm:p-1.5 rounded-md flex items-center justify-center text-[#C9AEB7] hover:text-[var(--stage-accent-soft)] hover:bg-white/5 transition-colors disabled:opacity-35"
                          >
                            <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Quiet Roster Footer Controls */}
          <div className="px-4 py-3 border-t gala-hairline bg-black/25 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setConfirmClearRoster(false);
                onRestoreSampleRoster();
              }}
              className="inline-flex items-center gap-1.5 text-[#C9AEB7] hover:text-[var(--text-main)] transition-colors whitespace-nowrap disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Load Sample (5)
            </button>

            {confirmClearRoster ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllParticipants();
                    setConfirmClearRoster(false);
                  }}
                  className="text-[var(--stage-accent-soft)] font-semibold hover:underline whitespace-nowrap"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearRoster(false)}
                  className="text-[#C9AEB7] hover:text-white whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isBusy || participants.length === 0}
                onClick={() => setConfirmClearRoster(true)}
                className="text-[#C9AEB7] hover:text-[var(--stage-accent-soft)] transition-colors whitespace-nowrap disabled:opacity-35"
              >
                Clear All
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: WINNERS LOG & SPREADSHEET EXPORT */}
      {activeTab === 'winners' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-4 border-b gala-hairline space-y-3">
            <div className="flex items-center justify-between text-xs text-[#C9AEB7]">
              <span>Official Winners Log</span>
              <span className="font-mono tabular-nums text-[var(--stage-gold)]">
                {winners.length} {winners.length === 1 ? 'winner' : 'winners'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={winners.length === 0}
                onClick={() => exportWinnersToExcel(winners, settings.eventHeading)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg gala-primary-btn disabled:opacity-35 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export Excel
              </button>
              <button
                type="button"
                disabled={winners.length === 0}
                onClick={() => exportWinnersToCSV(winners, settings.eventHeading)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-[var(--stage-gold)]/30 disabled:opacity-35 text-xs font-semibold text-[var(--text-main)] transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[var(--stage-gold)]" />
                Export CSV
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.08] px-4">
            {winners.length === 0 ? (
              <div className="py-14 text-center space-y-2">
                <p className="font-serif text-lg text-[var(--text-main)]">No winners drawn yet</p>
                <p className="text-xs text-[#C9AEB7] max-w-[240px] mx-auto leading-relaxed">
                  Spin the wheel or launch a race to record winners and export spreadsheets here.
                </p>
              </div>
            ) : (
              winners.map((w) => {
                const stillActiveInPool =
                  activeParticipantIds.has(w.participantId) ||
                  activeNormalizedNames.has(normalizeParticipantName(w.name));
                const isVoided = w.status === 'absent_voided';

                return (
                  <div key={w.id} className="py-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[var(--stage-gold)]">
                          <span>Draw #{w.drawNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C9AEB7]">
                            {w.mode === 'wheel'
                              ? 'Wheel'
                              : settings.raceTheme === 'ducks'
                                ? '3D Duck Race'
                                : settings.raceTheme === 'cars' || settings.raceTheme === 'comets' ? '3D Car Race' : settings.raceTheme === 'marbles' ? '3D Marble Race' : '3D Reindeer Race'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C9AEB7]">
                            {new Date(w.drawnAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {isVoided && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[var(--stage-accent-soft)]">Absent / Voided</span>
                            </>
                          )}
                        </div>
                        <p
                          className={`mt-1 text-sm font-semibold truncate ${
                            isVoided ? 'text-[#C9AEB7] line-through' : 'text-[var(--text-main)]'
                          }`}
                        >
                          {w.name}
                        </p>
                        {hasDepartmentValue(w.department) && (
                          <p className="text-xs text-[#C9AEB7] truncate">{w.department}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDeleteWinnerRecord(w.id)}
                        title="Remove entry from Winners Log"
                        aria-label={`Remove ${w.name} from winners log`}
                        className="p-1.5 rounded-md text-[#C9AEB7]/65 hover:text-[var(--stage-accent-soft)] hover:bg-white/5 transition-colors shrink-0 disabled:opacity-35"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
                      <span className="text-[#C9AEB7]/80">
                        {stillActiveInPool ? 'In active pool' : 'Removed from pool'}
                      </span>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onToggleWinnerVoidStatus(w.id)}
                          className="text-[#C9AEB7] hover:text-[var(--text-main)] font-medium transition-colors whitespace-nowrap disabled:opacity-40"
                        >
                          {isVoided ? 'Restore Confirmed' : 'Mark Absent / Void'}
                        </button>

                        {stillActiveInPool ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onRemoveWinnerFromPoolById(w.participantId, w.id)}
                            className="inline-flex items-center gap-1 text-[var(--stage-accent-soft)] hover:text-white font-medium transition-colors whitespace-nowrap disabled:opacity-40"
                          >
                            <UserMinus className="w-3 h-3" />
                            Remove
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onReturnWinnerToPool(w)}
                            className="inline-flex items-center gap-1 text-[var(--stage-gold)] hover:brightness-110 font-semibold transition-colors whitespace-nowrap disabled:opacity-40"
                          >
                            <UserPlus className="w-3 h-3" />
                            Return to Pool
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="px-4 py-3 border-t gala-hairline bg-black/25 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => onTabChange('history')}
              className="inline-flex items-center gap-1.5 text-[var(--stage-gold)] hover:brightness-110 font-medium transition-colors whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" />
              Save to History
            </button>
            {confirmClearWinners ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearWinnersLog();
                    setConfirmClearWinners(false);
                  }}
                  className="text-[var(--stage-accent-soft)] font-semibold hover:underline"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearWinners(false)}
                  className="text-[#C9AEB7] hover:text-white"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={winners.length === 0}
                onClick={() => setConfirmClearWinners(true)}
                className="text-[#C9AEB7] hover:text-[var(--stage-accent-soft)] disabled:opacity-35 transition-colors"
              >
                Clear Log
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: OFFLINE RAFFLE SESSION HISTORY & BACKUPS */}
      {activeTab === 'history' && (
        <HistoryPanel
          sessions={sessionHistory}
          currentParticipants={participants}
          currentWinners={winners}
          settings={settings}
          isBusy={isBusy}
          onSaveSession={onSaveSessionRecord}
          onRestoreSession={onRestoreSessionRecord}
          onDeleteSession={onDeleteSessionRecord}
          onImportSessions={onImportSessionRecords}
        />
      )}

      {/* TAB 4: UNIVERSAL CUSTOMIZATION STUDIO (Organized into 3 clean sub-tabs) */}
      {activeTab === 'celebration' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Sub-navigation bar */}
          <div className="px-3 sm:px-4 pt-3 pb-2.5 border-b gala-hairline">
            <div className="flex sm:grid sm:grid-cols-4 gap-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => setCustomizeSubTab('branding')}
                className={`inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[32px] px-2.5 sm:px-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  customizeSubTab === 'branding'
                    ? 'bg-white/12 text-[var(--text-main)] border border-[var(--stage-gold)]/45'
                    : 'text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Type className="w-3 h-3 text-[var(--stage-gold)] shrink-0" />
                Branding
              </button>

              <button
                type="button"
                onClick={() => setCustomizeSubTab('theme')}
                className={`inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[32px] px-2.5 sm:px-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  customizeSubTab === 'theme'
                    ? 'bg-white/12 text-[var(--text-main)] border border-[var(--stage-gold)]/45'
                    : 'text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Palette className="w-3 h-3 text-[var(--stage-gold)] shrink-0" />
                Theme
              </button>

              <button
                type="button"
                onClick={() => setCustomizeSubTab('message')}
                className={`inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[32px] px-2.5 sm:px-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  customizeSubTab === 'message'
                    ? 'bg-white/12 text-[var(--text-main)] border border-[var(--stage-gold)]/45'
                    : 'text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Sparkles className="w-3 h-3 text-[var(--stage-gold)] shrink-0" />
                Message
              </button>

              <button
                type="button"
                onClick={() => setCustomizeSubTab('pacing')}
                className={`inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[32px] px-2.5 sm:px-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  customizeSubTab === 'pacing'
                    ? 'bg-white/12 text-[var(--text-main)] border border-[var(--stage-gold)]/45'
                    : 'text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Volume2 className="w-3 h-3 text-[var(--stage-gold)] shrink-0" />
                Pacing
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* SUB-TAB A: BRANDING, TITLES & ICON PICKER */}
            {customizeSubTab === 'branding' && (
              <>
                {/* One-click Occasion Templates */}
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-main)]">
                        Quick Occasion Templates
                      </p>
                      <p className="text-[11px] text-[#C9AEB7]">
                        One-click look, fonts, race &amp; labels for any event
                      </p>
                    </div>
                    {onOpenOnboarding && (
                      <button
                        type="button"
                        onClick={onOpenOnboarding}
                        className="text-[11px] font-medium text-[var(--stage-gold)] hover:underline whitespace-nowrap"
                      >
                        Setup Wizard
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {OCCASION_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => onUpdateSettings(tpl.settings)}
                        className="text-left p-2 rounded-xl border border-white/12 bg-black/25 hover:border-[var(--stage-gold)]/60 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-semibold text-[var(--text-main)] truncate">
                            {tpl.label}
                          </span>
                          <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/10 text-[#C9AEB7]">
                            {tpl.badge}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1">
                          {tpl.swatch.map((hex, i) => (
                            <span
                              key={i}
                              className="w-3 h-3 rounded-full border border-white/25"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                <div className="h-px bg-white/10" />

                {/* Configurable Secondary Field Label (Department / Section / Team / Table / Hidden) */}
                <section className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--text-main)]">
                    Participant Group Label
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {DEPARTMENT_LABEL_PRESETS.map((opt) => {
                      const active = (settings.departmentLabel ?? 'Group / Team') === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => onUpdateSettings({ departmentLabel: opt.value })}
                          className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                            active
                              ? 'gala-primary-btn border-transparent'
                              : 'border-white/12 bg-black/25 text-[#C9AEB7] hover:text-[var(--text-main)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={settings.departmentLabel ?? ''}
                    onChange={(e) => onUpdateSettings({ departmentLabel: e.target.value })}
                    placeholder="Custom label (leave blank to hide)"
                    aria-label="Custom participant group label"
                    className="w-full px-3 py-1.5 rounded-lg bg-black/35 border border-white/15 text-xs text-[var(--text-main)] placeholder:text-[#C9AEB7]/45 focus:outline-none focus:border-[var(--stage-gold)]"
                  />
                </section>

                <div className="h-px bg-white/10" />

                <PresetLibrarySection
                  settings={settings}
                  customPresets={customPresets}
                  onApplySettings={onUpdateSettings}
                  onSavePreset={onSaveCustomPreset}
                  onUpdatePreset={onUpdateCustomPreset}
                  onDeletePreset={onDeleteCustomPreset}
                  onImportPresets={onImportCustomPresets}
                />

                <div className="h-px bg-white/10" />

                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--text-main)]">
                      Event &amp; Organization Titles
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          institutionTitle: DEFAULT_CELEBRATION_SETTINGS.institutionTitle,
                          eventHeading: DEFAULT_CELEBRATION_SETTINGS.eventHeading,
                          eventSubtitle: DEFAULT_CELEBRATION_SETTINGS.eventSubtitle,
                          congratsHeading: DEFAULT_CELEBRATION_SETTINGS.congratsHeading,
                          footerMotto: DEFAULT_CELEBRATION_SETTINGS.footerMotto,
                        })
                      }
                      className="text-[11px] text-[#C9AEB7] hover:text-[var(--stage-gold)] transition-colors whitespace-nowrap"
                    >
                      Reset Defaults
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="institution-title-input"
                      className="block text-[11px] font-medium text-[var(--stage-gold)]"
                    >
                      Top Golden Cursive Title
                    </label>
                    <input
                      id="institution-title-input"
                      type="text"
                      value={settings.institutionTitle}
                      onChange={(e) => onUpdateSettings({ institutionTitle: e.target.value })}
                      placeholder="Organization, Event, or Host Name"
                      className="w-full px-3 py-2 rounded-lg bg-black/35 border border-white/15 text-xs text-[var(--text-main)] placeholder:text-[#C9AEB7]/45 focus:outline-none focus:border-[var(--stage-gold)]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="event-heading-input"
                      className="block text-[11px] font-medium text-[var(--text-main)]"
                    >
                      Main Stage Headline
                    </label>
                    <input
                      id="event-heading-input"
                      type="text"
                      value={settings.eventHeading}
                      onChange={(e) => onUpdateSettings({ eventHeading: e.target.value })}
                      placeholder="Prize Draw & Celebration"
                      className="w-full px-3 py-2 rounded-lg bg-black/35 border border-white/15 text-xs text-[var(--text-main)] placeholder:text-[#C9AEB7]/45 focus:outline-none focus:border-[var(--stage-gold)]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="event-subtitle-input"
                      className="block text-[11px] font-medium text-[#C9AEB7]"
                    >
                      Stage Subtitle
                    </label>
                    <input
                      id="event-subtitle-input"
                      type="text"
                      value={settings.eventSubtitle}
                      onChange={(e) => onUpdateSettings({ eventSubtitle: e.target.value })}
                      placeholder="Live Prize Draw & Celebration Stage"
                      className="w-full px-3 py-2 rounded-lg bg-black/35 border border-white/15 text-xs text-[var(--text-main)] placeholder:text-[#C9AEB7]/45 focus:outline-none focus:border-[var(--stage-gold)]"
                    />
                  </div>

                  <TypographyControls settings={settings} onUpdateSettings={onUpdateSettings} />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label
                        htmlFor="congrats-heading-input"
                        className="block text-[11px] font-medium text-[#C9AEB7]"
                      >
                        Winner Modal Greeting
                      </label>
                      <input
                        id="congrats-heading-input"
                        type="text"
                        value={settings.congratsHeading}
                        onChange={(e) => onUpdateSettings({ congratsHeading: e.target.value })}
                        placeholder="Congratulations!"
                        className="w-full px-3 py-2 rounded-lg bg-black/35 border border-white/15 text-xs text-[var(--text-main)] placeholder:text-[#C9AEB7]/45 focus:outline-none focus:border-[var(--stage-gold)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="footer-motto-input"
                        className="block text-[11px] font-medium text-[#C9AEB7]"
                      >
                        Footer Tagline
                      </label>
                      <input
                        id="footer-motto-input"
                        type="text"
                        value={settings.footerMotto}
                        onChange={(e) => onUpdateSettings({ footerMotto: e.target.value })}
                        placeholder="Celebrating Excellence & Community"
                        className="w-full px-3 py-2 rounded-lg bg-black/35 border border-white/15 text-xs text-[var(--text-main)] placeholder:text-[#C9AEB7]/45 focus:outline-none focus:border-[var(--stage-gold)]"
                      />
                    </div>
                  </div>
                </section>

                <div className="h-px bg-white/10" />

                {/* Event Emblem & Built-in Sample Icon Gallery */}
                <section className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-main)]">
                      Wheel Center &amp; Stage Emblem
                    </p>
                    <p className="text-[11px] text-[#C9AEB7] mt-0.5">
                      Pick a built-in seasonal or gala icon, or upload your own square (1:1) logo.
                    </p>
                  </div>

                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleLogoFileSelected(file);
                      e.target.value = '';
                    }}
                  />

                  <div className="p-3 rounded-xl bg-black/30 border border-white/12 flex items-center gap-3.5">
                    <div className="w-13 h-13 rounded-full p-0.5 bg-gradient-to-br from-[#F5DDA4] via-[#C99C4E] to-[#8C6426] shrink-0">
                      <div className="w-full h-full rounded-full bg-[#FAF6F7] overflow-hidden flex items-center justify-center p-0.5">
                        <img
                          src={activeLogoPreview}
                          alt="Active Wheel Hub Emblem"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover rounded-full"
                        />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p className="text-xs font-medium text-[var(--text-main)] truncate">
                        {settings.logoDataUrl
                          ? 'Custom Uploaded Square Icon'
                          : SAMPLE_ICON_PRESETS.find((i) => i.id === settings.selectedIconId)
                              ?.name ?? 'Gala Star Crest'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-[var(--stage-gold)]/35 text-[11px] font-semibold text-[var(--text-main)] transition-colors whitespace-nowrap"
                        >
                          <ImagePlus className="w-3.5 h-3.5 text-[var(--stage-gold)]" />
                          Upload 1:1 Logo
                        </button>

                        {settings.logoDataUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateSettings({ logoDataUrl: null });
                              setLogoUploadError(null);
                              setPendingNonSquareLogo(null);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] text-[#C9AEB7] hover:text-[var(--text-main)] hover:bg-white/5 transition-colors whitespace-nowrap"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Use Sample
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {logoUploadError && (
                    <div className="p-3 rounded-lg bg-black/45 border border-[var(--stage-gold)]/40 text-xs space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          <AlertTriangle className="w-3.5 h-3.5 text-[var(--stage-gold)] shrink-0 mt-0.5" />
                          <p className="text-[var(--text-main)] leading-relaxed">{logoUploadError}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setLogoUploadError(null);
                            setPendingNonSquareLogo(null);
                          }}
                          aria-label="Dismiss logo warning"
                          className="text-[#C9AEB7] hover:text-white shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {pendingNonSquareLogo && (
                        <button
                          type="button"
                          onClick={handleApplyCenterCroppedLogo}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md gala-primary-btn text-[11px] font-semibold transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Center-Crop to Square &amp; Use
                        </button>
                      )}
                    </div>
                  )}

                  {/* Built-in Sample Icon Grid (Universal, Cute Christmas, & Awards) */}
                  <div className="grid grid-cols-4 gap-2">
                    {SAMPLE_ICON_PRESETS.map((icon) => {
                      const isSelected =
                        !settings.logoDataUrl && settings.selectedIconId === icon.id;
                      return (
                        <button
                          key={icon.id}
                          type="button"
                          title={`${icon.name} (${icon.category})`}
                          onClick={() => {
                            onUpdateSettings({
                              selectedIconId: icon.id,
                              logoDataUrl: null,
                            });
                            setLogoUploadError(null);
                            setPendingNonSquareLogo(null);
                          }}
                          className={`group flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all text-center ${
                            isSelected
                              ? 'border-[var(--stage-gold)] bg-white/[0.11]'
                              : 'border-white/10 bg-black/25 hover:border-white/25 hover:bg-white/[0.06]'
                          }`}
                        >
                          <span className="w-10 h-10 rounded-full overflow-hidden border border-white/20 bg-[#FAF6F7] p-0.5 shrink-0">
                            <img
                              src={icon.dataUrl}
                              alt={icon.name}
                              className="w-full h-full object-cover rounded-full"
                            />
                          </span>
                          <span className="text-[10px] leading-tight text-[#EADCE1] truncate w-full">
                            {icon.name.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {/* SUB-TAB B: STAGE THEME, BACKGROUND GRADIENT, EFFECTS & WHEEL PALETTE */}
            {customizeSubTab === 'theme' && (
              <>
                {/* Stage Background & Color Themes */}
                <section className="space-y-2.5">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-main)]">
                      Stage Background &amp; Atmosphere
                    </p>
                    <p className="text-[11px] text-[#C9AEB7] mt-0.5">
                      Switch color palettes for universities, corporate galas, or holiday parties.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {STAGE_THEME_PRESETS.map((theme) => {
                      const isSelected =
                        !settings.useCustomBackground && settings.themeId === theme.id;
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              themeId: theme.id,
                              useCustomBackground: false,
                              paletteId: theme.recommendedPaletteId,
                              customBgGlow: theme.bgGlow,
                              customBgBase: theme.bgBase,
                              customPrimary: theme.primary,
                            })
                          }
                          className={`text-left p-2.5 rounded-xl border transition-all ${
                            isSelected
                              ? 'border-[var(--stage-gold)] bg-white/[0.09]'
                              : 'border-white/10 bg-black/25 hover:border-white/25'
                          }`}
                        >
                          <div
                            className="h-7 w-full rounded-lg border border-white/15 mb-2 flex items-center justify-end px-2 gap-1"
                            style={{
                              background: `radial-gradient(circle at 25% 30%, ${theme.bgGlow}, ${theme.bgMid} 55%, ${theme.bgBase} 100%)`,
                            }}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/30"
                              style={{ backgroundColor: theme.primary }}
                            />
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/30"
                              style={{ backgroundColor: theme.gold }}
                            />
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-[11px] font-semibold text-[var(--text-main)] truncate">
                              {theme.name}
                            </p>
                            {theme.isLight && (
                              <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/15 text-[var(--stage-gold)] shrink-0">
                                Light
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Background Gradient & Accent Picker */}
                  <div className="rounded-xl border border-white/12 bg-black/25 p-3 space-y-3">
                    <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                      <div>
                        <p className="text-xs font-medium text-[var(--text-main)]">
                          Custom Gradient &amp; Accent
                        </p>
                        <p className="text-[11px] text-[#C9AEB7]">
                          Fine-tune stage glow, backdrop, and button colors
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.useCustomBackground}
                        onChange={(e) =>
                          onUpdateSettings({ useCustomBackground: e.target.checked })
                        }
                        className="w-4 h-4 accent-[var(--stage-primary)] cursor-pointer rounded"
                      />
                    </label>

                    {settings.useCustomBackground && (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                customBgGlow: '#DBEAFE',
                                customBgBase: '#F8FAFC',
                                customPrimary: '#2563EB',
                                textColor: '',
                              })
                            }
                            className="flex-1 px-2 py-1 rounded-lg border border-white/15 bg-black/25 text-[11px] font-medium text-[var(--text-main)] hover:border-[var(--stage-gold)]"
                          >
                            Light Mode Base
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                customBgGlow: '#8C1D40',
                                customBgBase: '#12090E',
                                customPrimary: '#B51A3E',
                                textColor: '',
                              })
                            }
                            className="flex-1 px-2 py-1 rounded-lg border border-white/15 bg-black/25 text-[11px] font-medium text-[var(--text-main)] hover:border-[var(--stage-gold)]"
                          >
                            Dark Mode Base
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                        <label className="flex flex-col gap-1 cursor-pointer">
                          <span className="text-[10px] text-[#C9AEB7]">Stage Glow</span>
                          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-black/40 border border-white/12">
                            <input
                              type="color"
                              value={settings.customBgGlow}
                              onChange={(e) =>
                                onUpdateSettings({ customBgGlow: e.target.value })
                              }
                              className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                            />
                            <span className="text-[10px] font-mono text-[var(--text-main)] uppercase truncate">
                              {settings.customBgGlow}
                            </span>
                          </div>
                        </label>

                        <label className="flex flex-col gap-1 cursor-pointer">
                          <span className="text-[10px] text-[#C9AEB7]">Backdrop</span>
                          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-black/40 border border-white/12">
                            <input
                              type="color"
                              value={settings.customBgBase}
                              onChange={(e) =>
                                onUpdateSettings({ customBgBase: e.target.value })
                              }
                              className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                            />
                            <span className="text-[10px] font-mono text-[var(--text-main)] uppercase truncate">
                              {settings.customBgBase}
                            </span>
                          </div>
                        </label>

                        <label className="flex flex-col gap-1 cursor-pointer">
                          <span className="text-[10px] text-[#C9AEB7]">Accent</span>
                          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-black/40 border border-white/12">
                            <input
                              type="color"
                              value={settings.customPrimary}
                              onChange={(e) =>
                                onUpdateSettings({ customPrimary: e.target.value })
                              }
                              className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                            />
                            <span className="text-[10px] font-mono text-[var(--text-main)] uppercase truncate">
                              {settings.customPrimary}
                            </span>
                          </div>
                        </label>
                      </div>
                      </div>
                    )}
                  </div>
                </section>

                {/* Ambient Particles & Race Style */}
                <section className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-main)] mb-1.5">
                      Ambient Stage Effect
                    </p>
                    <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-black/35 border border-white/10">
                      {AMBIENT_EFFECT_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateSettings({ ambientEffect: opt.id })}
                          className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                            settings.ambientEffect === opt.id
                              ? 'gala-primary-btn'
                              : 'text-[#C9AEB7] hover:text-[var(--text-main)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-[var(--text-main)] mb-1.5">
                      3D Race Character &amp; World
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {RACE_STYLE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateSettings({ raceTheme: opt.id })}
                          className={`p-2 rounded-xl border text-left transition-colors ${
                            settings.raceTheme === opt.id
                              ? 'border-[var(--stage-gold)] bg-white/[0.09]'
                              : 'border-white/10 bg-black/25 hover:border-white/25'
                          }`}
                        >
                          <p className="text-[11px] font-semibold text-[var(--text-main)] truncate">
                            {opt.label}
                          </p>
                          <p className="text-[10px] text-[#C9AEB7] mt-0.5 truncate">{opt.hint}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Wheel Color Palettes */}
                <section className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--text-main)]">
                    Wheel Segment Palette
                  </p>
                  <div className="space-y-2">
                    {WHEEL_PALETTE_PRESETS.map((preset) => {
                      const isSelected = settings.paletteId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onUpdateSettings({ paletteId: preset.id })}
                          className={`w-full text-left p-2.5 rounded-xl border transition-colors ${
                            isSelected
                              ? 'border-[var(--stage-gold)] bg-white/[0.09]'
                              : 'border-white/10 bg-black/25 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-main)]">
                              {preset.name}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              {preset.colors.map((hex, i) => (
                                <span
                                  key={`${preset.id}-${i}`}
                                  className="w-3 h-3 rounded-full border border-white/20"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {/* SUB-TAB C: CELEBRATION MESSAGE, PACING & AUDIO */}
            {customizeSubTab === 'message' && (
              <>
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="celebration-msg-input"
                      className="text-xs font-semibold text-[var(--text-main)]"
                    >
                      Winner Celebration Message
                    </label>
                    <span className="text-[11px] font-mono text-[var(--stage-gold)]">
                      {'{name}'} · {'{department}'}
                    </span>
                  </div>

                  <textarea
                    id="celebration-msg-input"
                    rows={3}
                    value={settings.messageTemplate}
                    onChange={(e) => {
                      const nextTemplate = e.target.value;
                      const wasAutoSynced =
                        settings.messageTemplateNoDept.trim() === autoRephrasedNoDept.trim();
                      onUpdateSettings({
                        messageTemplate: nextTemplate,
                        ...(wasAutoSynced
                          ? {
                              messageTemplateNoDept:
                                rephraseTemplateWithoutDepartment(nextTemplate),
                            }
                          : {}),
                      });
                    }}
                    className="w-full p-3 rounded-lg bg-black/35 border border-white/15 text-xs text-[var(--text-main)] leading-relaxed focus:outline-none focus:border-[var(--stage-gold)]"
                  />

                  <div className="flex flex-wrap gap-1.5">
                    {CELEBRATION_MESSAGE_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            messageTemplate: preset.template,
                            messageTemplateNoDept: preset.noDeptTemplate,
                          })
                        }
                        className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[11px] text-[#EADCE1] transition-colors whitespace-nowrap"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {/* Editable fallback phrasing when participant has no department or team */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="celebration-msg-nodept-input"
                        className="text-[11px] font-medium text-[#C9AEB7]"
                      >
                        When No Group / Team
                      </label>
                      <div className="flex items-center gap-2.5">
                        {settings.messageTemplateNoDept.trim() !== autoRephrasedNoDept.trim() && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                messageTemplateNoDept: autoRephrasedNoDept,
                              })
                            }
                            className="text-[11px] text-[var(--stage-gold)] hover:brightness-110 transition-colors whitespace-nowrap"
                          >
                            Auto-rephrase
                          </button>
                        )}
                        <span className="text-[11px] font-mono text-[var(--stage-gold)]">
                          {'{name}'}
                        </span>
                      </div>
                    </div>

                    <textarea
                      id="celebration-msg-nodept-input"
                      rows={2}
                      value={settings.messageTemplateNoDept}
                      onChange={(e) =>
                        onUpdateSettings({ messageTemplateNoDept: e.target.value })
                      }
                      className="w-full p-2.5 rounded-lg bg-black/35 border border-white/15 text-xs text-[var(--text-main)] leading-relaxed focus:outline-none focus:border-[var(--stage-gold)]"
                    />
                    <p className="text-[11px] text-[#C9AEB7]/75">
                      Used automatically whenever a drawn winner has no group or team.
                    </p>
                  </div>

                  {/* Live interpolated preview for both states */}
                  <div className="p-3 rounded-lg bg-black/30 border border-[var(--stage-gold)]/25 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--stage-gold)]">
                        Live Preview
                      </span>
                      {noDeptParticipantCount > 0 && (
                        <span className="text-[10px] text-[#C9AEB7] font-mono tabular-nums">
                          {noDeptParticipantCount} without group/team
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <p className="text-[10px] font-medium text-[#C9AEB7]/80">
                        With Group / Team ({previewWithDept.department})
                      </p>
                      <p className="text-xs text-[#EADCE1] leading-relaxed">
                        {interpolateCelebrationMessage(
                          settings.messageTemplate,
                          previewWithDept.name,
                          previewWithDept.department,
                          settings.messageTemplateNoDept
                        )}
                      </p>
                    </div>

                    <div className="h-px bg-white/10" />

                    <div className="space-y-1">
                      <p className="text-[10px] font-medium text-[#C9AEB7]/80">
                        Without Group / Team (Rephrased)
                      </p>
                      <p className="text-xs text-[#EADCE1] leading-relaxed">
                        {interpolateCelebrationMessage(
                          settings.messageTemplate,
                          previewWithoutDept.name,
                          '',
                          settings.messageTemplateNoDept
                        )}
                      </p>
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* SUB-TAB D: ANIMATION PACING & AUDIO */}
            {customizeSubTab === 'pacing' && (
              <>
                {/* Physics Pacing & Audio Controls */}
                <section className="space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-main)]">
                      Animation Pacing &amp; Audio
                    </p>
                    <p className="text-[11px] text-[#C9AEB7] mt-0.5">
                      Set default spin and race durations, or adjust live speed (0.5×–2×) right on the race track.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#C9AEB7]">Wheel Spin Duration</span>
                      <span className="font-mono tabular-nums text-[var(--stage-gold)]">
                        {settings.spinDurationSeconds}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={12}
                      step={1}
                      value={settings.spinDurationSeconds}
                      onChange={(e) =>
                        onUpdateSettings({ spinDurationSeconds: Number(e.target.value) })
                      }
                      aria-label="Wheel spin duration in seconds"
                      className="w-full accent-[var(--stage-primary)] cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#C9AEB7]">Race Duration</span>
                      <span className="font-mono tabular-nums text-[var(--stage-gold)]">
                        {settings.raceDurationSeconds}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={30}
                      step={1}
                      value={settings.raceDurationSeconds}
                      onChange={(e) =>
                        onUpdateSettings({ raceDurationSeconds: Number(e.target.value) })
                      }
                      aria-label="Race duration in seconds"
                      className="w-full accent-[var(--stage-primary)] cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#C9AEB7]">Sound Effects Volume</span>
                      <span className="font-mono tabular-nums text-[var(--stage-gold)]">
                        {Math.round(settings.volume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings.volume}
                      onChange={(e) =>
                        onUpdateSettings({
                          volume: Number(e.target.value),
                          soundEnabled: Number(e.target.value) > 0,
                        })
                      }
                      aria-label="Sound effects volume"
                      className="w-full accent-[var(--stage-primary)] cursor-pointer"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      holidayAudio.unlock();
                      holidayAudio.configure(true, Math.max(0.4, settings.volume));
                      holidayAudio.playWinnerFanfare();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/14 text-xs font-medium text-[var(--text-main)] transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[var(--stage-gold)]" />
                    Test Celebration Fanfare
                  </button>
                </section>
              </>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
