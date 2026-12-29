import {
  CelebrationSettings,
  CustomEventPreset,
  Participant,
  RaffleSessionRecord,
  WinnerRecord,
} from '../types/raffle';
import { createId } from './storage';

const DB_NAME = 'pro_event_picker_offline_db';
const DB_VERSION = 1;
const STORE_PRESETS = 'presets';
const STORE_SESSIONS = 'sessions';

const FALLBACK_KEYS = {
  PRESETS: 'pro_event_picker_custom_presets_v1',
  SESSIONS: 'pro_event_picker_session_history_v1',
} as const;

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_PRESETS)) {
          db.createObjectStore(STORE_PRESETS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

async function idbGetAll<T>(storeName: string, fallbackKey: string): Promise<T[]> {
  const db = await openOfflineDb();
  if (!db) {
    try {
      const raw = localStorage.getItem(fallbackKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbPut<T extends { id: string }>(
  storeName: string,
  item: T,
  fallbackKey: string
): Promise<void> {
  const db = await openOfflineDb();
  if (!db) {
    try {
      const existing = await idbGetAll<T>(storeName, fallbackKey);
      const next = [item, ...existing.filter((x) => x.id !== item.id)];
      localStorage.setItem(fallbackKey, JSON.stringify(next));
    } catch {
      // Ignore quota errors cleanly
    }
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDelete(
  storeName: string,
  id: string,
  fallbackKey: string
): Promise<void> {
  const db = await openOfflineDb();
  if (!db) {
    try {
      const existing = await idbGetAll<{ id: string }>(storeName, fallbackKey);
      const next = existing.filter((x) => x.id !== id);
      localStorage.setItem(fallbackKey, JSON.stringify(next));
    } catch {
      // Ignore
    }
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ============================================================================
// CUSTOM EVENT PRESETS
// ============================================================================

export function extractPresetSettings(
  settings: CelebrationSettings,
  includeLogo: boolean
): Partial<CelebrationSettings> {
  const extracted: Partial<CelebrationSettings> = {
    institutionTitle: settings.institutionTitle,
    eventHeading: settings.eventHeading,
    eventSubtitle: settings.eventSubtitle,
    congratsHeading: settings.congratsHeading,
    footerMotto: settings.footerMotto,
    messageTemplate: settings.messageTemplate,
    messageTemplateNoDept: settings.messageTemplateNoDept,
    themeId: settings.themeId,
    useCustomBackground: settings.useCustomBackground,
    customBgGlow: settings.customBgGlow,
    customBgBase: settings.customBgBase,
    customPrimary: settings.customPrimary,
    paletteId: settings.paletteId,
    ambientEffect: settings.ambientEffect,
    raceTheme: settings.raceTheme,
    spinDurationSeconds: settings.spinDurationSeconds,
    raceDurationSeconds: settings.raceDurationSeconds,
    winnerCount: settings.winnerCount,
    fontHeading: settings.fontHeading,
    fontBody: settings.fontBody,
    fontScript: settings.fontScript,
    textColor: settings.textColor,
    textScale: settings.textScale,
    departmentLabel: settings.departmentLabel,
  };

  if (includeLogo) {
    extracted.selectedIconId = settings.selectedIconId;
    extracted.logoDataUrl = settings.logoDataUrl;
  }

  return extracted;
}

export async function loadCustomPresets(): Promise<CustomEventPreset[]> {
  const items = await idbGetAll<CustomEventPreset>(STORE_PRESETS, FALLBACK_KEYS.PRESETS);
  return items.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function saveCustomPreset(preset: CustomEventPreset): Promise<void> {
  await idbPut(STORE_PRESETS, preset, FALLBACK_KEYS.PRESETS);
}

export async function deleteCustomPreset(id: string): Promise<void> {
  await idbDelete(STORE_PRESETS, id, FALLBACK_KEYS.PRESETS);
}

// ============================================================================
// RAFFLE SESSION HISTORY
// ============================================================================

export async function loadSessionHistory(): Promise<RaffleSessionRecord[]> {
  const items = await idbGetAll<RaffleSessionRecord>(STORE_SESSIONS, FALLBACK_KEYS.SESSIONS);
  return items.sort(
    (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
  );
}

export async function saveSessionRecord(session: RaffleSessionRecord): Promise<void> {
  await idbPut(STORE_SESSIONS, session, FALLBACK_KEYS.SESSIONS);
}

export async function deleteSessionRecord(id: string): Promise<void> {
  await idbDelete(STORE_SESSIONS, id, FALLBACK_KEYS.SESSIONS);
}

// ============================================================================
// PORTABLE JSON EXPORT & IMPORT
// ============================================================================

function slugifyFileName(label: string): string {
  const cleaned = label
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'Pro_Event_Picker';
}

function downloadJsonFile(payload: unknown, fileName: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportPresetToJson(preset: CustomEventPreset): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  downloadJsonFile(
    {
      app: 'pro-event-picker',
      type: 'event-preset',
      version: 1,
      exportedAt: new Date().toISOString(),
      preset,
    },
    `${slugifyFileName(preset.name)}_Preset_${dateStamp}.json`
  );
}

export function exportAllPresetsToJson(presets: CustomEventPreset[]): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  downloadJsonFile(
    {
      app: 'pro-event-picker',
      type: 'event-presets-bundle',
      version: 1,
      exportedAt: new Date().toISOString(),
      presets,
    },
    `Pro_Event_Picker_Presets_${dateStamp}.json`
  );
}

export function exportSessionToJson(session: RaffleSessionRecord): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  downloadJsonFile(
    {
      app: 'pro-event-picker',
      type: 'raffle-session',
      version: 1,
      exportedAt: new Date().toISOString(),
      session,
    },
    `${slugifyFileName(session.name)}_Session_${dateStamp}.json`
  );
}

export function exportAllSessionsToJson(sessions: RaffleSessionRecord[]): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  downloadJsonFile(
    {
      app: 'pro-event-picker',
      type: 'raffle-sessions-bundle',
      version: 1,
      exportedAt: new Date().toISOString(),
      sessions,
    },
    `Pro_Event_Picker_History_${dateStamp}.json`
  );
}

const ALLOWED_PRESET_SETTINGS_KEYS: (keyof CelebrationSettings)[] = [
  'institutionTitle',
  'eventHeading',
  'eventSubtitle',
  'congratsHeading',
  'footerMotto',
  'messageTemplate',
  'messageTemplateNoDept',
  'themeId',
  'useCustomBackground',
  'customBgGlow',
  'customBgBase',
  'customPrimary',
  'paletteId',
  'ambientEffect',
  'raceTheme',
  'spinDurationSeconds',
  'raceDurationSeconds',
  'selectedIconId',
  'logoDataUrl',
];

function sanitizePresetSettings(raw: unknown): Partial<CelebrationSettings> {
  if (!raw || typeof raw !== 'object') return {};
  const source = raw as Record<string, unknown>;
  const safe: Partial<CelebrationSettings> = {};

  for (const key of ALLOWED_PRESET_SETTINGS_KEYS) {
    if (!(key in source)) continue;
    const val = source[key];
    if (key === 'useCustomBackground') {
      if (typeof val === 'boolean') safe.useCustomBackground = val;
    } else if (key === 'spinDurationSeconds' || key === 'raceDurationSeconds') {
      if (typeof val === 'number' && Number.isFinite(val)) {
        safe[key] = Math.max(3, Math.min(20, Math.round(val)));
      }
    } else if (key === 'logoDataUrl') {
      if (val === null || (typeof val === 'string' && (val.startsWith('data:image/') || val.startsWith('/')))) {
        safe.logoDataUrl = val;
      }
    } else if (typeof val === 'string') {
      (safe as Record<string, unknown>)[key] = val;
    }
  }

  return safe;
}

function normalizeImportedPreset(raw: unknown): CustomEventPreset | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const settings = sanitizePresetSettings(obj.settings);
  if (Object.keys(settings).length === 0) return null;

  const now = new Date().toISOString();
  const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
  const fallbackName =
    (typeof settings.eventHeading === 'string' && settings.eventHeading.trim()) ||
    (typeof settings.institutionTitle === 'string' && settings.institutionTitle.trim()) ||
    'Imported Preset';

  return {
    id: createId('preset'),
    name: rawName || fallbackName,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
    updatedAt: now,
    includeLogo: Boolean(obj.includeLogo && ('logoDataUrl' in settings || 'selectedIconId' in settings)),
    settings,
  };
}

export function parseImportedPresetsJson(jsonText: string): CustomEventPreset[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Could not parse JSON file. Please select a valid preset .json file.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid preset file format.');
  }

  const root = parsed as Record<string, unknown>;
  const candidates: unknown[] = [];

  if (Array.isArray(parsed)) {
    candidates.push(...parsed);
  } else if (Array.isArray(root.presets)) {
    candidates.push(...root.presets);
  } else if (root.preset && typeof root.preset === 'object') {
    candidates.push(root.preset);
  } else if (root.settings && typeof root.settings === 'object') {
    candidates.push(root);
  }

  const valid = candidates
    .map(normalizeImportedPreset)
    .filter((item): item is CustomEventPreset => item !== null);

  if (valid.length === 0) {
    throw new Error('No valid event presets were found inside that JSON file.');
  }

  return valid;
}

function normalizeParticipant(raw: unknown): Participant | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name) return null;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : createId('entry'),
    name,
    department: typeof obj.department === 'string' ? obj.department.trim() : '',
    color: typeof obj.color === 'string' ? obj.color : undefined,
    active: typeof obj.active === 'boolean' ? obj.active : true,
  };
}

function normalizeWinner(raw: unknown, fallbackDrawNum: number): WinnerRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name) return null;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : createId('win'),
    drawNumber:
      typeof obj.drawNumber === 'number' && Number.isFinite(obj.drawNumber)
        ? obj.drawNumber
        : fallbackDrawNum,
    participantId:
      typeof obj.participantId === 'string' ? obj.participantId : createId('entry'),
    name,
    department: typeof obj.department === 'string' ? obj.department.trim() : '',
    mode: obj.mode === 'reindeer' ? 'reindeer' : 'wheel',
    celebrationMessage:
      typeof obj.celebrationMessage === 'string'
        ? obj.celebrationMessage
        : `Congratulations, ${name}!`,
    drawnAt: typeof obj.drawnAt === 'string' ? obj.drawnAt : new Date().toISOString(),
    removedFromPool: Boolean(obj.removedFromPool),
    status: obj.status === 'absent_voided' ? 'absent_voided' : 'confirmed',
  };
}

function normalizeImportedSession(raw: unknown): RaffleSessionRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const participants = Array.isArray(obj.participants)
    ? obj.participants
        .map(normalizeParticipant)
        .filter((p): p is Participant => p !== null)
    : [];
  const winners = Array.isArray(obj.winners)
    ? obj.winners
        .map((w, idx) => normalizeWinner(w, idx + 1))
        .filter((w): w is WinnerRecord => w !== null)
    : [];

  if (participants.length === 0 && winners.length === 0) return null;

  const eventHeading =
    typeof obj.eventHeading === 'string' ? obj.eventHeading.trim() : 'Raffle Session';
  const institutionTitle =
    typeof obj.institutionTitle === 'string' ? obj.institutionTitle.trim() : '';
  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim()
      : eventHeading || 'Imported Session';

  return {
    id: createId('session'),
    name,
    institutionTitle,
    eventHeading,
    savedAt: typeof obj.savedAt === 'string' ? obj.savedAt : new Date().toISOString(),
    participants,
    winners,
  };
}

export function parseImportedSessionsJson(jsonText: string): RaffleSessionRecord[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Could not parse JSON file. Please select a valid history .json file.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid session history file format.');
  }

  const root = parsed as Record<string, unknown>;
  const candidates: unknown[] = [];

  if (Array.isArray(parsed)) {
    candidates.push(...parsed);
  } else if (Array.isArray(root.sessions)) {
    candidates.push(...root.sessions);
  } else if (root.session && typeof root.session === 'object') {
    candidates.push(root.session);
  } else if (Array.isArray(root.participants) || Array.isArray(root.winners)) {
    candidates.push(root);
  }

  const valid = candidates
    .map(normalizeImportedSession)
    .filter((item): item is RaffleSessionRecord => item !== null);

  if (valid.length === 0) {
    throw new Error('No valid raffle sessions were found inside that JSON file.');
  }

  return valid;
}
