import { AlertTriangle, RotateCcw } from 'lucide-react';
import { CelebrationSettings } from '../types/raffle';
import { BODY_FONTS, HEADING_FONTS, SCRIPT_FONTS, FontOption } from '../utils/fonts';
import { contrastRatio, isLightColor } from '../utils/occasions';
import { getStageTheme } from '../utils/storage';

interface Props {
  settings: CelebrationSettings;
  onUpdateSettings: (patch: Partial<CelebrationSettings>) => void;
}

const selectCls =
  'w-full px-2.5 py-2 rounded-lg bg-black/35 border border-white/15 text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--stage-gold)]';

function FontSelect({ label, value, options, onChange }: {
  label: string; value: string; options: FontOption[]; onChange: (id: string) => void;
}) {
  return (
    <label className="block space-y-1">
      <span className="block text-[11px] font-medium text-[#C9AEB7]">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={selectCls}>
        {options.map((o) => (
          <option key={o.id} value={o.id} className="bg-[#1D1017]">{o.label}</option>
        ))}
      </select>
    </label>
  );
}

export function TypographyControls({ settings, onUpdateSettings }: Props) {
  const preset = getStageTheme(settings.themeId);
  const bgHex = settings.useCustomBackground ? settings.customBgBase || preset.bgBase : preset.bgBase;
  const effectiveText = settings.textColor || (isLightColor(bgHex) ? '#0F172A' : '#FAF6F7');
  const ratio = contrastRatio(effectiveText, bgHex);
  const lowContrast = Boolean(settings.textColor) && ratio < 4.5;

  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-black/20 p-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-[var(--stage-gold)]">Fonts &amp; Text</p>
        <button
          type="button"
          onClick={() =>
            onUpdateSettings({ fontHeading: 'playfair', fontBody: 'jakarta', fontScript: 'greatvibes', textColor: '', textScale: 1 })
          }
          className="inline-flex items-center gap-1 text-[11px] text-[#C9AEB7] hover:text-[var(--text-main)]"
        >
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <FontSelect label="Headings" value={settings.fontHeading} options={HEADING_FONTS} onChange={(id) => onUpdateSettings({ fontHeading: id })} />
        <FontSelect label="Body text" value={settings.fontBody} options={BODY_FONTS} onChange={(id) => onUpdateSettings({ fontBody: id })} />
        <FontSelect label="Accent script" value={settings.fontScript} options={SCRIPT_FONTS} onChange={(id) => onUpdateSettings({ fontScript: id })} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex items-center gap-2.5 text-[11px] text-[#C9AEB7]">
          Text color
          <input
            type="color"
            value={effectiveText}
            onChange={(e) => onUpdateSettings({ textColor: e.target.value })}
            className="h-7 w-10 rounded bg-transparent border border-white/20"
            aria-label="Main text color"
          />
          {settings.textColor && (
            <button type="button" className="underline" onClick={() => onUpdateSettings({ textColor: '' })}>default</button>
          )}
        </label>
        <label className="flex items-center gap-2.5 text-[11px] text-[#C9AEB7]">
          Text size {Math.round(settings.textScale * 100)}%
          <input
            type="range" min={0.8} max={1.4} step={0.05}
            value={settings.textScale}
            onChange={(e) => onUpdateSettings({ textScale: Number(e.target.value) })}
            className="flex-1"
            aria-label="Text size"
          />
        </label>
      </div>
      {lowContrast && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            Low text contrast ({ratio.toFixed(1)}:1 against backdrop). Pick a higher-contrast color or click{' '}
            <button
              type="button"
              onClick={() => onUpdateSettings({ textColor: '' })}
              className="underline font-semibold"
            >
              default
            </button>
            .
          </span>
        </div>
      )}
    </div>
  );
}
