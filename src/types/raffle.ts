import { DEFAULT_SAMPLE_ICON_ID } from '../utils/sampleIcons';

export type DrawMode = 'wheel' | 'reindeer';

export type DrawState = 'IDLE' | 'RUNNING' | 'PHOTO_FINISH' | 'CELEBRATING';

export type DrawerTab = 'participants' | 'winners' | 'history' | 'celebration';

export type AmbientEffectType = 'snow' | 'sparkles' | 'petals' | 'none';

/** 'comets' is legacy (migrated to 'cars' when settings load) */
export type RaceThemeType = 'reindeer' | 'ducks' | 'cars' | 'marbles' | 'comets';

export type RaceCameraMode = 'broadcast' | 'follow' | 'aerial' | 'finish';

export interface Participant {
  id: string;
  name: string;
  department: string;
  color?: string;
  active: boolean;
}

export interface WinnerRecord {
  id: string;
  drawNumber: number;
  participantId: string;
  name: string;
  department: string;
  mode: DrawMode;
  celebrationMessage: string;
  drawnAt: string;
  removedFromPool: boolean;
  status?: 'confirmed' | 'absent_voided';
}

export interface WheelPalettePreset {
  id: string;
  name: string;
  description: string;
  colors: string[];
}

export interface StageThemePreset {
  id: string;
  name: string;
  description: string;
  isLight?: boolean;
  bgGlow: string;
  bgMid: string;
  bgBase: string;
  surface: string;
  primary: string;
  primaryHover: string;
  accentSoft: string;
  gold: string;
  textMain?: string;
  textMuted?: string;
  confettiColors: string[];
  recommendedPaletteId: string;
}

export interface CelebrationSettings {
  messageTemplate: string;
  messageTemplateNoDept: string;
  congratsHeading: string;
  paletteId: string;
  themeId: string;
  useCustomBackground: boolean;
  customBgGlow: string;
  customBgBase: string;
  customPrimary: string;
  winnerCount: number;
  fontHeading: string;
  fontBody: string;
  fontScript: string;
  textColor: string;
  textScale: number;
  /** Configurable label for the secondary participant field (e.g. 'Department', 'Section', 'Table', 'Team', or '' to hide) */
  departmentLabel: string;
  spinDurationSeconds: number;
  raceDurationSeconds: number;
  soundEnabled: boolean;
  volume: number;
  ambientEffect: AmbientEffectType;
  raceTheme: RaceThemeType;
  institutionTitle: string;
  eventHeading: string;
  eventSubtitle: string;
  footerMotto: string;
  selectedIconId: string;
  logoDataUrl: string | null;
}

export interface ParsedSpreadsheetData {
  fileName: string;
  headers: string[];
  rows: string[][];
  detectedNameIndex: number;
  detectedDeptIndex: number;
}

export interface CustomEventPreset {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  includeLogo: boolean;
  settings: Partial<CelebrationSettings>;
}

export interface RaffleSessionRecord {
  id: string;
  name: string;
  institutionTitle: string;
  eventHeading: string;
  savedAt: string;
  participants: Participant[];
  winners: WinnerRecord[];
}

export const STAGE_THEME_PRESETS: StageThemePreset[] = [
  {
    id: 'crimson-velvet',
    name: 'Crimson Velvet Gala',
    description: 'Deep burgundy crimson fading to obsidian with rose and antique gold.',
    bgGlow: '#8C1D40',
    bgMid: '#3C0E1E',
    bgBase: '#12090E',
    surface: '#1D1017',
    primary: '#B51A3E',
    primaryHover: '#C9234B',
    accentSoft: '#F2A7BE',
    gold: '#E5C17B',
    confettiColors: ['#E5C17B', '#F8E3AE', '#B51A3E', '#F2A7BE', '#FAF6F7', '#E04D79'],
    recommendedPaletteId: 'crimson-gold-gala',
  },
  {
    id: 'royal-navy',
    name: 'Royal Navy & Gold',
    description: 'Prestige midnight sapphire for academic convocations and corporate galas.',
    bgGlow: '#1D468A',
    bgMid: '#102145',
    bgBase: '#080E1C',
    surface: '#111A2E',
    primary: '#2458B5',
    primaryHover: '#2E69D1',
    accentSoft: '#A6C8FA',
    gold: '#E5C17B',
    confettiColors: ['#E5C17B', '#F8E3AE', '#3B82F6', '#A6C8FA', '#FAF6F7', '#60A5FA'],
    recommendedPaletteId: 'royal-sapphire',
  },
  {
    id: 'emerald-banquet',
    name: 'Emerald & Champagne',
    description: 'Rich evergreen pine and warm gold for Yuletide, eco, and formal banquets.',
    bgGlow: '#145C46',
    bgMid: '#0D2E24',
    bgBase: '#071310',
    surface: '#0F1F1B',
    primary: '#167558',
    primaryHover: '#1C8E6B',
    accentSoft: '#9FE0C8',
    gold: '#E5C17B',
    confettiColors: ['#E5C17B', '#F8E3AE', '#1B8A68', '#9FE0C8', '#FAF6F7', '#D94B72'],
    recommendedPaletteId: 'yuletide-pine',
  },
  {
    id: 'midnight-plum',
    name: 'Midnight Plum & Rose',
    description: 'Velvet indigo-plum atmosphere with luminous blush and orchid highlights.',
    bgGlow: '#5C2252',
    bgMid: '#2B1333',
    bgBase: '#110A1A',
    surface: '#1B1126',
    primary: '#A32B66',
    primaryHover: '#BC3577',
    accentSoft: '#E8B0DB',
    gold: '#E5C17B',
    confettiColors: ['#E5C17B', '#E8B0DB', '#A32B66', '#C9A4F5', '#FAF6F7', '#F2A7BE'],
    recommendedPaletteId: 'plum-orchid',
  },
  {
    id: 'obsidian-champagne',
    name: 'Black-Tie Champagne',
    description: 'Timeless obsidian charcoal with brushed gold for formal awards nights.',
    bgGlow: '#4A3E2D',
    bgMid: '#211C16',
    bgBase: '#0C0B0A',
    surface: '#181614',
    primary: '#B58938',
    primaryHover: '#CA9B45',
    accentSoft: '#E7D4AE',
    gold: '#F0D394',
    confettiColors: ['#F0D394', '#E5C17B', '#FAF6F7', '#C89B4C', '#D6CEBE', '#A8823A'],
    recommendedPaletteId: 'ivory-champagne',
  },
  {
    id: 'sunset-amber',
    name: 'Autumn Amber & Wine',
    description: 'Warm sunset terracotta and deep wine tones for anniversaries and town halls.',
    bgGlow: '#8C3518',
    bgMid: '#3D170E',
    bgBase: '#140A07',
    surface: '#21110D',
    primary: '#C24A22',
    primaryHover: '#D8582D',
    accentSoft: '#F8C49B',
    gold: '#F2CA74',
    confettiColors: ['#F2CA74', '#F8C49B', '#C24A22', '#E5C17B', '#FAF6F7', '#E07A48'],
    recommendedPaletteId: 'autumn-amber',
  },
  {
    id: 'classroom-bright',
    name: 'Classroom Bright (Light)',
    description: 'High-visibility crisp white and sky blue for bright classroom projectors.',
    isLight: true,
    bgGlow: '#DBEAFE',
    bgMid: '#EFF6FF',
    bgBase: '#F8FAFC',
    surface: '#FFFFFF',
    primary: '#2563EB',
    primaryHover: '#1D4ED8',
    accentSoft: '#1E40AF',
    gold: '#B45309',
    textMain: '#0F172A',
    textMuted: '#475569',
    confettiColors: ['#2563EB', '#16A34A', '#F59E0B', '#EC4899', '#06B6D4', '#8B5CF6'],
    recommendedPaletteId: 'classroom-vivid',
  },
  {
    id: 'birthday-pastel',
    name: 'Birthday & Party (Light)',
    description: 'Warm cream, rose, and sunny gold for birthdays, showers, and casual parties.',
    isLight: true,
    bgGlow: '#FDE68A',
    bgMid: '#FFF1F2',
    bgBase: '#FFFDF7',
    surface: '#FFFFFF',
    primary: '#E11D48',
    primaryHover: '#BE123C',
    accentSoft: '#9D174D',
    gold: '#D97706',
    textMain: '#1F1221',
    textMuted: '#6B4C6E',
    confettiColors: ['#EC4899', '#F59E0B', '#8B5CF6', '#10B981', '#06B6D4', '#F43F5E'],
    recommendedPaletteId: 'party-pop',
  },
  {
    id: 'minimal-light',
    name: 'Minimal Daylight (Light)',
    description: 'Clean neutral off-white with crisp indigo accents for workshops and meetings.',
    isLight: true,
    bgGlow: '#E0E7FF',
    bgMid: '#F1F5F9',
    bgBase: '#FFFFFF',
    surface: '#F8FAFC',
    primary: '#4F46E5',
    primaryHover: '#4338CA',
    accentSoft: '#3730A3',
    gold: '#B45309',
    textMain: '#111827',
    textMuted: '#4B5563',
    confettiColors: ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#6366F1'],
    recommendedPaletteId: 'classroom-vivid',
  },
  {
    id: 'neon-party',
    name: 'Neon Arcade Party',
    description: 'Electric violet, hot pink, and cyan glow for livestreams and night parties.',
    isLight: false,
    bgGlow: '#7C3AED',
    bgMid: '#2E1065',
    bgBase: '#090418',
    surface: '#160B33',
    primary: '#EC4899',
    primaryHover: '#F472B6',
    accentSoft: '#67E8F9',
    gold: '#FDE047',
    confettiColors: ['#EC4899', '#67E8F9', '#FDE047', '#A855F7', '#34D399', '#FAF6F7'],
    recommendedPaletteId: 'party-pop',
  },
];

export const WHEEL_PALETTE_PRESETS: WheelPalettePreset[] = [
  {
    id: 'crimson-gold-gala',
    name: 'Crimson & Gold Gala',
    description: 'Deep crimson, velvet burgundy, antique gold, and soft rose.',
    colors: ['#A6193B', '#2A121D', '#D4A857', '#6E132B', '#C94B72', '#431528'],
  },
  {
    id: 'royal-sapphire',
    name: 'Royal Sapphire & Gold',
    description: 'University navy, cobalt, brushed gold, and crisp slate blue.',
    colors: ['#1D468A', '#12203D', '#D4A857', '#2B5EA8', '#6B99D9', '#1A3059'],
  },
  {
    id: 'yuletide-pine',
    name: 'Evergreen & Crimson',
    description: 'Formal holiday pine paired with crimson and champagne gold.',
    colors: ['#9E1B3B', '#183A2F', '#D4A857', '#5E1125', '#275948', '#3B1422'],
  },
  {
    id: 'plum-orchid',
    name: 'Midnight Plum & Rose',
    description: 'Deep midnight indigo, plum velvet, rose, and warm gold.',
    colors: ['#B83362', '#1F1833', '#D96B90', '#4A1830', '#E5C17B', '#2E1E42'],
  },
  {
    id: 'ivory-champagne',
    name: 'Ivory & Obsidian Formal',
    description: 'High-contrast parchment ivory alternating with obsidian and brushed gold.',
    colors: ['#C49443', '#F2ECE1', '#262321', '#DFC086', '#54493C', '#181615'],
  },
  {
    id: 'autumn-amber',
    name: 'Sunset Amber & Wine',
    description: 'Rich terracotta, spiced wine, honey gold, and warm espresso.',
    colors: ['#B8421D', '#2D140E', '#E3B258', '#6E2019', '#D97B48', '#441B14'],
  },
  {
    id: 'classroom-vivid',
    name: 'Classroom Vivid',
    description: 'Bright, distinct primary colors easy to read from the back of the room.',
    colors: ['#2563EB', '#16A34A', '#EA580C', '#9333EA', '#0891B2', '#DC2626'],
  },
  {
    id: 'party-pop',
    name: 'Party Confetti Pop',
    description: 'Playful pink, violet, amber, mint, and aqua for parties and giveaways.',
    colors: ['#EC4899', '#8B5CF6', '#F59E0B', '#10B981', '#06B6D4', '#F43F5E'],
  },
];

export const CELEBRATION_MESSAGE_PRESETS: {
  label: string;
  template: string;
  noDeptTemplate: string;
}[] = [
  {
    label: 'Formal Event Gala',
    template:
      'Warmest congratulations, {name} from {department}! Please proceed to the stage to claim your prize.',
    noDeptTemplate:
      'Warmest congratulations, {name}! Please proceed to the stage to claim your prize.',
  },
  {
    label: 'Holiday & Christmas',
    template:
      'Warmest holiday congratulations, {name} from {department}! May this season bring you abundant joy, peace, and blessings.',
    noDeptTemplate:
      'Warmest holiday congratulations, {name}! May this season bring you abundant joy, peace, and blessings.',
  },
  {
    label: 'Excellence Tribute',
    template:
      'Congratulations, {name} ({department})! Thank you for your dedication, excellence, and contribution to our community.',
    noDeptTemplate:
      'Congratulations, {name}! Thank you for your dedication, excellence, and contribution to our community.',
  },
  {
    label: 'Grand Prize Fanfare',
    template:
      'What a radiant moment! Congratulations to our grand winner, {name} from {department}. Enjoy your well-deserved prize!',
    noDeptTemplate:
      'What a radiant moment! Congratulations to our grand winner, {name}. Enjoy your well-deserved prize!',
  },
];

export const DEFAULT_CELEBRATION_SETTINGS: CelebrationSettings = {
  messageTemplate: CELEBRATION_MESSAGE_PRESETS[0].template,
  messageTemplateNoDept: CELEBRATION_MESSAGE_PRESETS[0].noDeptTemplate,
  congratsHeading: 'Congratulations!',
  paletteId: 'crimson-gold-gala',
  themeId: 'crimson-velvet',
  useCustomBackground: false,
  customBgGlow: '#8C1D40',
  customBgBase: '#12090E',
  customPrimary: '#B51A3E',
  winnerCount: 1,
  fontHeading: 'playfair',
  fontBody: 'jakarta',
  fontScript: 'greatvibes',
  textColor: '',
  textScale: 1,
  departmentLabel: 'Group / Team',
  spinDurationSeconds: 7,
  raceDurationSeconds: 9,
  soundEnabled: true,
  volume: 0.72,
  ambientEffect: 'sparkles',
  raceTheme: 'reindeer',
  institutionTitle: 'Pro Event Picker',
  eventHeading: 'Prize Draw & Celebration',
  eventSubtitle: 'Live Raffle Wheel & 3D Race Stage',
  footerMotto: 'Fair, Interactive Draws for Every Occasion',
  selectedIconId: DEFAULT_SAMPLE_ICON_ID,
  logoDataUrl: null,
};

export const SAMPLE_PARTICIPANTS: Participant[] = [
  { id: 'sample-001', name: 'Alex Rivera', department: 'Blue Team', active: true },
  { id: 'sample-002', name: 'Sam Taylor', department: 'Gold Team', active: true },
  { id: 'sample-003', name: 'Jamie Chen', department: 'VIP Guests', active: true },
  { id: 'sample-004', name: 'Morgan Lee', department: 'Community', active: true },
  { id: 'sample-005', name: 'Jordan Patel', department: 'Organizers', active: true },
];
