import {
  CelebrationSettings,
  DEFAULT_CELEBRATION_SETTINGS,
  Participant,
  SAMPLE_PARTICIPANTS,
  STAGE_THEME_PRESETS,
  StageThemePreset,
  WHEEL_PALETTE_PRESETS,
  WinnerRecord,
} from '../types/raffle';

const STORAGE_KEYS = {
  PARTICIPANTS: 'raffle_studio_participants_v2',
  WINNERS: 'raffle_studio_winners_v2',
  SETTINGS: 'raffle_studio_settings_v2',
  LEGACY_PARTICIPANTS: 'uic_ig_raffle_participants_v1',
  LEGACY_WINNERS: 'uic_ig_raffle_winners_v1',
  LEGACY_SETTINGS: 'uic_ig_raffle_settings_v1',
} as const;

export function loadParticipants(): Participant[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PARTICIPANTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is Participant =>
            typeof item === 'object' &&
            item !== null &&
            typeof item.id === 'string' &&
            typeof item.name === 'string' &&
            item.name.trim().length > 0
        );
      }
    }

    // Preserve custom non-sample roster from v1 if present
    const legacyRaw = localStorage.getItem(STORAGE_KEYS.LEGACY_PARTICIPANTS);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      if (Array.isArray(legacyParsed) && legacyParsed.length > 0) {
        const isOnlyOldSample = legacyParsed.every(
          (item) =>
            typeof item?.id === 'string' &&
            (/^uic-\d{2}$/.test(item.id) || /^uic-sample-\d{3}$/.test(item.id))
        );
        if (!isOnlyOldSample) {
          return legacyParsed;
        }
      }
    }

    return SAMPLE_PARTICIPANTS;
  } catch {
    return SAMPLE_PARTICIPANTS;
  }
}

export function saveParticipants(participants: Participant[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PARTICIPANTS, JSON.stringify(participants));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadWinners(): WinnerRecord[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.WINNERS) ??
      localStorage.getItem(STORAGE_KEYS.LEGACY_WINNERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveWinners(winners: WinnerRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.WINNERS, JSON.stringify(winners));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadSettings(): CelebrationSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_CELEBRATION_SETTINGS;
    const parsed = JSON.parse(raw);
    // Migrate legacy palette IDs if encountered
    const legacyPaletteMap: Record<string, string> = {
      'uic-crimson-gala': 'crimson-gold-gala',
      'rpic-plum-rose': 'plum-orchid',
      'yuletide-heritage': 'yuletide-pine',
      'ivory-burgundy': 'ivory-champagne',
    };
    const paletteId =
      legacyPaletteMap[parsed.paletteId] ??
      parsed.paletteId ??
      DEFAULT_CELEBRATION_SETTINGS.paletteId;

    return {
      ...DEFAULT_CELEBRATION_SETTINGS,
      ...parsed,
      paletteId,
    };
  } catch {
    return DEFAULT_CELEBRATION_SETTINGS;
  }
}

export function saveSettings(settings: CelebrationSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/**
 * Cryptographically fair random float in [0, 1)
 */
export function secureRandom(): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] / 4294967296;
  }
  return Math.random();
}

export function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  return Math.floor(secureRandom() * maxExclusive);
}

export function createId(prefix = 'entry'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(secureRandom() * 1e6).toString(36)}`;
}

export function getPaletteColors(paletteId: string): string[] {
  const preset = WHEEL_PALETTE_PRESETS.find((p) => p.id === paletteId);
  return preset ? preset.colors : WHEEL_PALETTE_PRESETS[0].colors;
}

export function getStageTheme(themeId: string): StageThemePreset {
  const preset = STAGE_THEME_PRESETS.find((t) => t.id === themeId);
  return preset ?? STAGE_THEME_PRESETS[0];
}

export function getSegmentColor(participant: Participant, index: number, paletteId: string): string {
  if (participant.color && /^#[0-9a-fA-F]{6}$/.test(participant.color)) {
    return participant.color;
  }
  const colors = getPaletteColors(paletteId);
  return colors[index % colors.length];
}

/**
 * Returns WCAG-accessible text color (#FAF6F7 or #1B0D14) for a given hex segment fill.
 */
export function getContrastingInk(hex: string): string {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return '#FAF6F7';
  const r = parseInt(cleaned.slice(0, 2), 16) / 255;
  const g = parseInt(cleaned.slice(2, 4), 16) / 255;
  const b = parseInt(cleaned.slice(4, 6), 16) / 255;

  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.42 ? '#1B0D14' : '#FAF6F7';
}

export function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return `rgba(140, 29, 64, ${alpha})`;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function interpolateCelebrationMessage(
  template: string,
  name: string,
  department: string
): string {
  const safeDept = department.trim() || 'General Pool';
  return template
    .replace(/\{name\}/gi, name.trim())
    .replace(/\{department\}/gi, safeDept);
}
