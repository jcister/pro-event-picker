import { CelebrationSettings } from '../types/raffle';

export interface OccasionTemplate {
  id: string;
  label: string;
  tagline: string;
  badge: string;
  swatch: [string, string, string]; // [bg, primary, accent]
  settings: Partial<CelebrationSettings>;
}

export const OCCASION_TEMPLATES: OccasionTemplate[] = [
  {
    id: 'classroom',
    label: 'Classroom',
    tagline: 'Bright light theme, easy-to-read fonts, Section label',
    badge: 'Light',
    swatch: ['#EFF6FF', '#2563EB', '#F59E0B'],
    settings: {
      themeId: 'classroom-bright',
      useCustomBackground: false,
      paletteId: 'classroom-vivid',
      fontHeading: 'fredoka',
      fontBody: 'lexend',
      fontScript: 'caveat',
      textColor: '',
      ambientEffect: 'none',
      raceTheme: 'marbles',
      institutionTitle: 'Classroom Picker',
      eventHeading: 'Student Spotlight Draw',
      eventSubtitle: 'Fair Random Picker & 3D Marble Run',
      congratsHeading: 'Great Job!',
      footerMotto: 'Every Student Gets a Fair Turn',
      departmentLabel: 'Section',
      messageTemplate: 'You are up, {name} from {department}! Ready to shine?',
      messageTemplateNoDept: 'You are up, {name}! Ready to shine?',
    },
  },
  {
    id: 'birthday-party',
    label: 'Birthday & Party',
    tagline: 'Cheerful pastel light mode, playful script, no group field',
    badge: 'Light',
    swatch: ['#FFF1F2', '#E11D48', '#F59E0B'],
    settings: {
      themeId: 'birthday-pastel',
      useCustomBackground: false,
      paletteId: 'party-pop',
      fontHeading: 'fredoka',
      fontBody: 'nunito',
      fontScript: 'pacifico',
      textColor: '',
      ambientEffect: 'petals',
      raceTheme: 'cars',
      institutionTitle: 'Party Time!',
      eventHeading: 'Party Prize Giveaway',
      eventSubtitle: 'Spin the Wheel or Race to Win',
      congratsHeading: 'Woohoo! Winner!',
      footerMotto: 'Good Vibes & Fun Prizes',
      departmentLabel: '',
      messageTemplate: 'Big cheers to {name} ({department})! Come grab your party prize!',
      messageTemplateNoDept: 'Big cheers to {name}! Come grab your party prize!',
    },
  },
  {
    id: 'corporate-gala',
    label: 'Corporate / Gala',
    tagline: 'Formal velvet crimson & gold, Department field',
    badge: 'Dark',
    swatch: ['#3C0E1E', '#B51A3E', '#E5C17B'],
    settings: {
      themeId: 'crimson-velvet',
      useCustomBackground: false,
      paletteId: 'crimson-gold-gala',
      fontHeading: 'playfair',
      fontBody: 'jakarta',
      fontScript: 'greatvibes',
      textColor: '',
      ambientEffect: 'sparkles',
      raceTheme: 'cars',
      institutionTitle: 'Annual Awards Night',
      eventHeading: 'Grand Raffle Draw',
      eventSubtitle: 'Live Prize Wheel & 3D Grand Prix',
      congratsHeading: 'Congratulations!',
      footerMotto: 'Celebrating Excellence & Community',
      departmentLabel: 'Department',
      messageTemplate:
        'Warmest congratulations, {name} from {department}! Please proceed to the stage to claim your prize.',
      messageTemplateNoDept:
        'Warmest congratulations, {name}! Please proceed to the stage to claim your prize.',
    },
  },
  {
    id: 'holiday',
    label: 'Holiday Party',
    tagline: 'Evergreen & champagne gold with Reindeer Race & snow',
    badge: 'Dark',
    swatch: ['#0D2E24', '#167558', '#E5C17B'],
    settings: {
      themeId: 'emerald-banquet',
      useCustomBackground: false,
      paletteId: 'yuletide-pine',
      fontHeading: 'playfair',
      fontBody: 'jakarta',
      fontScript: 'greatvibes',
      textColor: '',
      ambientEffect: 'snow',
      raceTheme: 'reindeer',
      institutionTitle: 'Holiday Celebration',
      eventHeading: 'Festive Gift Raffle',
      eventSubtitle: 'Holiday Wheel & 3D Reindeer Race',
      congratsHeading: 'Happy Holidays!',
      footerMotto: 'Joy, Gratitude & Season Cheer',
      departmentLabel: 'Department',
      messageTemplate:
        'Warmest holiday congratulations, {name} from {department}! Enjoy your festive prize!',
      messageTemplateNoDept:
        'Warmest holiday congratulations, {name}! Enjoy your festive prize!',
    },
  },
  {
    id: 'livestream',
    label: 'Giveaway / Stream',
    tagline: 'Electric neon arcade look for streams & gaming nights',
    badge: 'Dark',
    swatch: ['#2E1065', '#EC4899', '#67E8F9'],
    settings: {
      themeId: 'neon-party',
      useCustomBackground: false,
      paletteId: 'party-pop',
      fontHeading: 'bebas',
      fontBody: 'inter',
      fontScript: 'lobster',
      textColor: '',
      ambientEffect: 'sparkles',
      raceTheme: 'cars',
      institutionTitle: 'Live Stream Drop',
      eventHeading: 'Community Giveaway',
      eventSubtitle: 'Drop In & Watch the 3D Race Live',
      congratsHeading: 'GG! Winner!',
      footerMotto: 'Thanks for Hanging Out Live',
      departmentLabel: 'Tier / Handle',
      messageTemplate: 'Shoutout to {name} ({department})! Claim your drop in chat!',
      messageTemplateNoDept: 'Shoutout to {name}! Claim your drop in chat!',
    },
  },
  {
    id: 'team-picker',
    label: 'Team & Workshop',
    tagline: 'Minimal daylight theme for standups, clubs & workshops',
    badge: 'Light',
    swatch: ['#F1F5F9', '#4F46E5', '#10B981'],
    settings: {
      themeId: 'minimal-light',
      useCustomBackground: false,
      paletteId: 'classroom-vivid',
      fontHeading: 'poppins',
      fontBody: 'inter',
      fontScript: 'caveat',
      textColor: '',
      ambientEffect: 'none',
      raceTheme: 'ducks',
      institutionTitle: 'Team Session',
      eventHeading: 'Quick Pick & Draw',
      eventSubtitle: 'Wheel & 3D Duck Race Picker',
      congratsHeading: 'Selected!',
      footerMotto: 'Fast, Fair & Transparent Picks',
      departmentLabel: 'Team',
      messageTemplate: 'Selected: {name} from {department}!',
      messageTemplateNoDept: 'Selected: {name}!',
    },
  },
];

export const DEPARTMENT_LABEL_PRESETS = [
  { label: 'Department', value: 'Department' },
  { label: 'Section / Class', value: 'Section' },
  { label: 'Team', value: 'Team' },
  { label: 'Table', value: 'Table' },
  { label: 'Group / Team', value: 'Group / Team' },
  { label: 'Hide field', value: '' },
];

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return null;
  return [r, g, b];
}

export function relativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function isLightColor(hex: string): boolean {
  return relativeLuminance(hex) > 0.42;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}
