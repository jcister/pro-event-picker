import { Check, Download, FolderPlus, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  CelebrationSettings,
  CustomEventPreset,
  UIC_PRELOAD_SETTINGS,
} from '../types/raffle';
import {
  exportAllPresetsToJson,
  exportPresetToJson,
  parseImportedPresetsJson,
} from '../utils/offlineDb';

interface PresetLibrarySectionProps {
  settings: CelebrationSettings;
  customPresets: CustomEventPreset[];
  onApplySettings: (patch: Partial<CelebrationSettings>) => void;
  onSavePreset: (name: string, includeLogo: boolean) => Promise<void>;
  onUpdatePreset: (id: string) => Promise<void>;
  onDeletePreset: (id: string) => Promise<void>;
  onImportPresets: (presets: CustomEventPreset[]) => Promise<void>;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export function PresetLibrarySection({
  settings,
  customPresets,
  onApplySettings,
  onSavePreset,
  onUpdatePreset,
  onDeletePreset,
  onImportPresets,
}: PresetLibrarySectionProps) {
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [includeLogo, setIncludeLogo] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openSaveForm = () => {
    const suggested =
      settings.eventHeading.trim() ||
      settings.institutionTitle.trim() ||
      'Custom Event Preset';
    setPresetName(suggested);
    setIncludeLogo(false);
    setError(null);
    setShowSaveForm(true);
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed) return;
    await onSavePreset(trimmed, includeLogo);
    setShowSaveForm(false);
    setPresetName('');
    setError(null);
    setNotice(
      `Saved preset "${trimmed}" locally (${includeLogo ? 'with current logo' : 'branding & theme only'}).`
    );
  };

  const handleImportFile = async (file: File) => {
    setError(null);
    setNotice(null);
    try {
      const text = await file.text();
      const imported = parseImportedPresetsJson(text);
      await onImportPresets(imported);
      setNotice(
        `Imported ${imported.length} ${imported.length === 1 ? 'preset' : 'presets'} into your local library.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to import presets from that file.'
      );
    }
  };

  return (
    <section className="space-y-2.5">
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleImportFile(file);
          e.target.value = '';
        }}
      />

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#FAF6F7]">Event Presets</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (showSaveForm ? setShowSaveForm(false) : openSaveForm())}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--stage-gold)] hover:brightness-110 transition-colors whitespace-nowrap"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            {showSaveForm ? 'Cancel' : 'Save Current'}
          </button>
          <span className="text-white/20 text-[10px]" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            title="Import event presets from a .json file"
            className="inline-flex items-center gap-1 text-[11px] text-[#C9AEB7] hover:text-[#FAF6F7] transition-colors whitespace-nowrap"
          >
            <Upload className="w-3 h-3" />
            Import
          </button>
          {customPresets.length > 0 && (
            <>
              <span className="text-white/20 text-[10px]" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => exportAllPresetsToJson(customPresets)}
                title="Export all custom presets as a portable .json backup"
                className="inline-flex items-center gap-1 text-[11px] text-[#C9AEB7] hover:text-[#FAF6F7] transition-colors whitespace-nowrap"
              >
                <Download className="w-3 h-3" />
                Backup
              </button>
            </>
          )}
        </div>
      </div>

      {/* Inline Save Current Setup as Preset Form */}
      {showSaveForm && (
        <form
          onSubmit={handleSaveSubmit}
          className="p-3 rounded-xl bg-black/40 border border-[var(--stage-gold)]/35 space-y-2.5"
        >
          <div className="space-y-1">
            <label
              htmlFor="new-preset-name-input"
              className="block text-[11px] font-medium text-[#FAF6F7]"
            >
              Preset Name
            </label>
            <input
              id="new-preset-name-input"
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="e.g., CCS Foundation Day 2026"
              className="w-full px-2.5 py-1.5 rounded-lg bg-black/45 border border-white/15 text-xs text-[#FAF6F7] placeholder:text-[#C9AEB7]/45 focus:outline-none focus:border-[var(--stage-gold)]"
            />
          </div>

          <label className="flex items-center gap-2 text-[11px] text-[#C9AEB7] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeLogo}
              onChange={(e) => setIncludeLogo(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-[var(--stage-primary)] cursor-pointer"
            />
            <span>Include current logo / icon in this preset</span>
          </label>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[10px] text-[#C9AEB7]/75">
              Saves titles, messages, theme &amp; race style only.
            </span>
            <button
              type="submit"
              disabled={!presetName.trim()}
              className="px-3 py-1.5 rounded-lg gala-primary-btn disabled:opacity-40 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Save Preset
            </button>
          </div>
        </form>
      )}

      {/* Built-in UIC Preset */}
      <div className="p-3 rounded-xl bg-black/30 border border-white/12 flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-[#FAF6F7] truncate">
            University of the Immaculate Conception
          </p>
          <p className="text-[11px] text-[#C9AEB7] truncate mt-0.5">
            Christmas Gathering 2026 · Built-in · Branding &amp; theme only
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onApplySettings(UIC_PRELOAD_SETTINGS);
            setError(null);
            setNotice(
              'Loaded UIC Christmas Gathering 2026 preset. Your logo and participant roster are unchanged.'
            );
          }}
          className="px-3 py-1.5 rounded-lg gala-primary-btn text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Preload UIC
        </button>
      </div>

      {/* User-Created Custom Presets */}
      {customPresets.length > 0 && (
        <div className="space-y-2">
          {customPresets.map((preset) => {
            const metaLine = [
              preset.settings.institutionTitle?.trim(),
              formatShortDate(preset.updatedAt),
              preset.includeLogo ? 'Includes logo' : 'Text & theme',
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={preset.id}
                className="p-2.5 rounded-xl bg-black/25 border border-white/10 hover:border-white/20 transition-colors flex items-center justify-between gap-2"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[#FAF6F7] truncate">{preset.name}</p>
                  <p className="text-[10px] text-[#C9AEB7] truncate mt-0.5">{metaLine}</p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onApplySettings(preset.settings);
                      setError(null);
                      setNotice(
                        `Loaded preset "${preset.name}". Your participant roster is unchanged.`
                      );
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-[var(--stage-gold)]/30 text-[11px] font-semibold text-[#FAF6F7] transition-colors whitespace-nowrap"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdatePreset(preset.id);
                      setError(null);
                      setNotice(`Updated "${preset.name}" with current stage settings.`);
                    }}
                    title="Overwrite this preset with current settings"
                    aria-label={`Update preset ${preset.name}`}
                    className="p-1.5 rounded-md text-[#C9AEB7] hover:text-[var(--stage-gold)] hover:bg-white/5 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => exportPresetToJson(preset)}
                    title="Export preset as .json"
                    aria-label={`Export preset ${preset.name}`}
                    className="p-1.5 rounded-md text-[#C9AEB7] hover:text-[#FAF6F7] hover:bg-white/5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeletePreset(preset.id);
                      setNotice(`Removed preset "${preset.name}".`);
                    }}
                    title="Delete preset"
                    aria-label={`Delete preset ${preset.name}`}
                    className="p-1.5 rounded-md text-[#C9AEB7] hover:text-[var(--stage-accent-soft)] hover:bg-white/5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {notice && (
        <div className="p-2.5 rounded-lg bg-black/40 border border-[var(--stage-gold)]/35 flex items-center justify-between gap-2 text-[11px] text-[#EADCE1]">
          <div className="flex items-center gap-2 min-w-0">
            <Check className="w-3.5 h-3.5 text-[var(--stage-gold)] shrink-0" />
            <span className="leading-snug">{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss preset notice"
            className="text-[#C9AEB7] hover:text-[#FAF6F7] shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-2.5 rounded-lg bg-[#6E132B]/40 border border-[#F2A7BE]/30 flex items-center justify-between gap-2 text-[11px] text-[#FAF6F7]">
          <span className="leading-snug">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss preset error"
            className="text-[#F2A7BE] hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
}
