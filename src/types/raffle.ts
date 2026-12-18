import { DEFAULT_SAMPLE_ICON_ID } from '../utils/sampleIcons';

export type DrawMode = 'wheel' | 'reindeer';

export type DrawState = 'IDLE' | 'RUNNING' | 'PHOTO_FINISH' | 'CELEBRATING';

export type DrawerTab = 'participants' | 'winners' | 'history' | 'celebration';

export type AmbientEffectType = 'snow' | 'sparkles' | 'petals' | 'none';

export type RaceThemeType = 'reindeer' | 'ducks' | 'comets';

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
  bgGlow: string;
  bgMid: string;
  bgBase: string;
  surface: string;
  primary: string;
  primaryHover: string;
  accentSoft: string;
  gold: string;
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
  spinDurationSeconds: 7,
  raceDurationSeconds: 9,
  soundEnabled: true,
  volume: 0.72,
  ambientEffect: 'sparkles',
  raceTheme: 'reindeer',
  institutionTitle: 'Grand Institutional Gala',
  eventHeading: 'Annual Raffle Draw',
  eventSubtitle: 'Live Prize Draw & Celebration Stage',
  footerMotto: 'Celebrating Excellence, Community, and Shared Milestones',
  selectedIconId: DEFAULT_SAMPLE_ICON_ID,
  logoDataUrl: null,
};

export const UIC_PRELOAD_SETTINGS: Partial<CelebrationSettings> = {
  institutionTitle: 'University of the Immaculate Conception',
  eventHeading: 'Institutional Christmas Gathering 2026',
  eventSubtitle: 'Faculty & Staff Christmas Celebration · Davao City',
  congratsHeading: 'Congratulations!',
  footerMotto: 'Celebrating Faith, Excellence and Service',
  messageTemplate: CELEBRATION_MESSAGE_PRESETS[1].template,
  messageTemplateNoDept: CELEBRATION_MESSAGE_PRESETS[1].noDeptTemplate,
  themeId: 'crimson-velvet',
  useCustomBackground: false,
  customBgGlow: '#8C1D40',
  customBgBase: '#12090E',
  customPrimary: '#B51A3E',
  paletteId: 'crimson-gold-gala',
  ambientEffect: 'snow',
  raceTheme: 'reindeer',
};

const SAMPLE_DEPARTMENTS: string[] = [
  'Information Technology',
  'Finance & Accounting',
  'Engineering & Operations',
  'Health & Sciences',
  'Business Administration',
  'Education & Training',
  'Arts & Humanities',
  'Research & Development',
  'Human Resources',
  'Library & Knowledge Center',
  'Student & Member Services',
  'Marketing & Communications',
  'Quality Assurance',
  'Legal & Compliance',
  'Community Relations',
];

const FIRST_NAMES: string[] = [
  'Maria Elena', 'Ricardo', 'Clarissa', 'Gabriel', 'Patricia Mae', 'Antonio', 'Bernadette',
  'Rafael', 'Josephine', 'Lorenzo', 'Angelica', 'Emmanuel', 'Theresa', 'Miguelito', 'Carmela',
  'Fernando', 'Rosario', 'Eduardo', 'Marisol', 'Danilo', 'Kristine Joy', 'Alejandro', 'Lourdes',
  'Ramon', 'Beatriz', 'Arturo', 'Evelyn', 'Vicente', 'Cecilia', 'Roberto', 'Grace Anne',
  'Nestor', 'Corazon', 'Enrique', 'Imelda', 'Renato', 'Victoria', 'Alfredo', 'Milagros',
  'Ernesto', 'Teresita', 'Rodolfo', 'Marites', 'Cesar', 'Rowena', 'Rolando', 'Jocelyn',
  'Orlando', 'Lilibeth', 'Jaime', 'Aileen', 'Armando', 'Gemma', 'Gerardo', 'Michelle',
  'Reynaldo', 'Stephanie', 'Ferdinand', 'Kathryn', 'Leonardo', 'Melissa', 'Benjamin', 'Jennifer',
  'Edgardo', 'Charmaine', 'Salvador', 'Camille', 'Francisco', 'Hannah Grace', 'Dominador', 'Nicole',
  'Teodoro', 'Andrea Mae', 'Virgilio', 'Bianca', 'Gregorio', 'Sophia', 'Mariano', 'Isabella',
  'Esteban', 'Clarisse', 'Guillermo', 'Samantha', 'Hector', 'Valerie', 'Oscar', 'Christine',
  'Raul', 'Pauline', 'Sergio', 'Danielle', 'Ruben', 'Abigail', 'Noel', 'Katrina',
  'Joel', 'Rhea Mae', 'Ariel', 'Shiela', 'Dante', 'Mylene', 'Nicanor', 'Arlene',
  'Pascual', 'Maricel', 'Leandro', 'Liza Marie', 'Clemente', 'Gina', 'Isidro', 'Eleanor',
  'Crisanto', 'Vivian', 'Alfonso', 'Cynthia', 'Bonifacio', 'Marilyn', 'Amado', 'Estrella',
  'Bernardo', 'Norma', 'Lauro', 'Soledad', 'Erwin', 'Janice', 'Dennis', 'Cheryl',
  'Kenneth', 'Hazel', 'Patrick', 'Lovely Joy', 'Christian', 'Aira', 'Jerome', 'Sheena',
  'Marvin', 'Czarina', 'Vincent', 'Diane', 'Francis', 'April Rose',
];

const LAST_NAMES: string[] = [
  'Santos', 'Villanueva', 'Mendoza', 'Reyes', 'Bautista', 'Dela Cruz', 'Ocampo', 'Soriano',
  'Lim', 'Navarro', 'Torres', 'Aquino', 'Concepcion', 'Ramos', 'Castillo', 'Garcia',
  'Rivera', 'Flores', 'Gonzales', 'Salazar', 'Mercado', 'Castro', 'Fernandez', 'Diaz',
  'Morales', 'Pascual', 'Aguilar', 'Velasco', 'Domingo', 'Perez', 'Santiago', 'De Guzman',
  'Valdez', 'Alvarez', 'Rosales', 'Corpuz', 'Hernandez', 'Sarmiento', 'Manalo', 'Padilla',
  'Quintero', 'Escobar', 'Cabrera', 'Miranda', 'Evangelista', 'Pineda', 'Tolentino', 'Serrano',
  'Ferrer', 'Guevarra', 'Mariano', 'Enriquez', 'Cortez', 'De Leon', 'Magno', 'Gutierrez',
  'Macapagal', 'Dizon', 'Fajardo', 'Lazaro', 'Galvez', 'Romero', 'Espiritu', 'Ilagan',
  'Zamora', 'Bathan', 'Espinosa', 'Bustos', 'Abad', 'Natividad', 'Sison', 'Cuevas',
  'Alcantara', 'Cordero', 'Magsaysay', 'Tiongson', 'Palma', 'Roldan', 'Villareal', 'Montenegro',
  'Alonzo', 'Castañeda', 'Hidalgo', 'Panganiban', 'Samson', 'Beltran', 'Clemente', 'Solis',
  'Yabut', 'Cabal', 'Suarez', 'Arellano', 'Legaspi', 'Peralta', 'Balgos', 'Medina',
  'Banzon', 'Lozano', 'Carreon', 'Arcega',
];

function getTitlePrefix(dept: string, idx: number): string {
  if (dept.includes('Engineering')) return idx % 3 === 0 ? 'Ar.' : 'Engr.';
  if (dept.includes('Legal')) return idx % 2 === 0 ? 'Atty.' : 'Ms.';
  if (dept.includes('Health') || dept.includes('Research')) {
    return idx % 3 === 0 ? 'Dr.' : 'Prof.';
  }
  if (idx % 6 === 0) return 'Dr.';
  if (idx % 4 === 0) return 'Prof.';
  return idx % 2 === 0 ? 'Ms.' : 'Mr.';
}

function generateSampleRoster(totalCount = 280): Participant[] {
  const roster: Participant[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < totalCount; i++) {
    const dept = SAMPLE_DEPARTMENTS[i % SAMPLE_DEPARTMENTS.length];
    const first = FIRST_NAMES[(i * 7 + Math.floor(i / FIRST_NAMES.length) * 3) % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 11 + Math.floor(i / LAST_NAMES.length) * 5) % LAST_NAMES.length];
    const title = getTitlePrefix(dept, i);

    let fullName = `${title} ${first} ${last}`;
    if (usedNames.has(fullName)) {
      const middleInitial = String.fromCharCode(65 + (i % 26));
      fullName = `${title} ${first} ${middleInitial}. ${last}`;
    }
    usedNames.add(fullName);

    roster.push({
      id: `sample-${String(i + 1).padStart(3, '0')}`,
      name: fullName,
      department: dept,
      active: true,
    });
  }

  return roster;
}

export const SAMPLE_PARTICIPANTS: Participant[] = generateSampleRoster(280);
