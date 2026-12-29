export interface SampleIconPreset {
  id: string;
  name: string;
  category: 'Universal' | 'Christmas' | 'Awards';
  dataUrl: string;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export const SAMPLE_ICON_PRESETS: SampleIconPreset[] = [
  {
    id: 'pro-event-picker',
    name: 'Pro Event Picker',
    category: 'Universal',
    dataUrl: '/logo.png',
  },
  {
    id: 'gala-star',
    name: 'Gala Star Crest',
    category: 'Universal',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <defs>
          <radialGradient id="bg" cx="35%" cy="30%" r="75%">
            <stop offset="0%" stop-color="#FFFDF8"/>
            <stop offset="100%" stop-color="#F1E6D6"/>
          </radialGradient>
          <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#F0CE7E"/>
            <stop offset="50%" stop-color="#C9963B"/>
            <stop offset="100%" stop-color="#8C5F1B"/>
          </linearGradient>
        </defs>
        <rect width="256" height="256" fill="url(#bg)"/>
        <circle cx="128" cy="128" r="108" fill="none" stroke="url(#gold)" stroke-width="5"/>
        <circle cx="128" cy="128" r="95" fill="none" stroke="#B51A3E" stroke-width="2" stroke-dasharray="5 6"/>
        <path d="M128 38 L145 103 L210 128 L145 153 L128 218 L111 153 L46 128 L111 103 Z" fill="url(#gold)"/>
        <path d="M128 66 L138 112 L184 128 L138 144 L128 190 L118 144 L72 128 L118 112 Z" fill="#B51A3E"/>
        <circle cx="128" cy="128" r="14" fill="#FFFDF8" stroke="url(#gold)" stroke-width="4"/>
      </svg>
    `),
  },
  {
    id: 'santa-cute',
    name: 'Cute Santa',
    category: 'Christmas',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" fill="#FDF5F6"/>
        <circle cx="128" cy="128" r="112" fill="#F8E4E8"/>
        <!-- Hat -->
        <path d="M58 112 C62 56 112 34 156 44 C186 50 202 74 206 96 L180 108 L58 112 Z" fill="#C41E3A"/>
        <circle cx="204" cy="96" r="16" fill="#FFFFFF" stroke="#E8D8DC" stroke-width="3"/>
        <!-- Face -->
        <circle cx="128" cy="134" r="56" fill="#FCD9C2"/>
        <!-- Fluffy Beard -->
        <path d="M68 136 C64 186 92 218 128 220 C164 218 192 186 188 136 C172 146 154 148 128 148 C102 148 84 146 68 136 Z" fill="#FFFFFF" stroke="#E8DDE0" stroke-width="3"/>
        <!-- Hat Trim -->
        <rect x="54" y="96" width="148" height="24" rx="12" fill="#FFFFFF" stroke="#E8DDE0" stroke-width="3"/>
        <!-- Eyes & Rosy Cheeks -->
        <circle cx="107" cy="134" r="6" fill="#2A141C"/>
        <circle cx="149" cy="134" r="6" fill="#2A141C"/>
        <circle cx="109" cy="132" r="2" fill="#FFFFFF"/>
        <circle cx="151" cy="132" r="2" fill="#FFFFFF"/>
        <ellipse cx="94" cy="147" rx="10" ry="6" fill="#F397A8" opacity="0.7"/>
        <ellipse cx="162" cy="147" rx="10" ry="6" fill="#F397A8" opacity="0.7"/>
        <!-- Mustache & Nose -->
        <path d="M128 152 C112 146 94 152 88 164 C104 170 118 166 128 158 C138 166 152 170 168 164 C162 152 144 146 128 152 Z" fill="#FFFFFF" stroke="#E8DDE0" stroke-width="2.5"/>
        <circle cx="128" cy="147" r="9.5" fill="#D9455F"/>
        <circle cx="125" cy="144" r="2.8" fill="#FFD1DC"/>
      </svg>
    `),
  },
  {
    id: 'reindeer-cute',
    name: 'Festive Reindeer',
    category: 'Christmas',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" fill="#FBF6EE"/>
        <circle cx="128" cy="128" r="112" fill="#F2E4CE"/>
        <!-- Antlers -->
        <path d="M96 96 C82 68 70 50 56 44 M78 66 L94 52 M68 58 L54 68" fill="none" stroke="#7A4B2A" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M160 96 C174 68 186 50 200 44 M178 66 L162 52 M188 58 L202 68" fill="none" stroke="#7A4B2A" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Ears -->
        <ellipse cx="74" cy="116" rx="22" ry="12" transform="rotate(-24 74 116)" fill="#A86A3D"/>
        <ellipse cx="182" cy="116" rx="22" ry="12" transform="rotate(24 182 116)" fill="#A86A3D"/>
        <!-- Head -->
        <ellipse cx="128" cy="144" rx="58" ry="60" fill="#B57545"/>
        <!-- Muzzle -->
        <ellipse cx="128" cy="166" rx="38" ry="28" fill="#F2D7B9"/>
        <!-- Eyes -->
        <circle cx="105" cy="132" r="6.5" fill="#2A141C"/>
        <circle cx="151" cy="132" r="6.5" fill="#2A141C"/>
        <circle cx="107" cy="130" r="2.2" fill="#FFFFFF"/>
        <circle cx="153" cy="130" r="2.2" fill="#FFFFFF"/>
        <!-- Smile & Bright Red Nose -->
        <path d="M115 174 Q128 185 141 174" fill="none" stroke="#6E3D1E" stroke-width="4" stroke-linecap="round"/>
        <circle cx="128" cy="156" r="13" fill="#C41E3A"/>
        <circle cx="124" cy="152" r="3.5" fill="#FFCAD4"/>
      </svg>
    `),
  },
  {
    id: 'winter-snowflake',
    name: 'Winter Snowflake',
    category: 'Christmas',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <defs>
          <radialGradient id="ice" cx="50%" cy="40%" r="70%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="100%" stop-color="#DCEBF8"/>
          </radialGradient>
        </defs>
        <rect width="256" height="256" fill="url(#ice)"/>
        <g stroke="#245B8E" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <line x1="128" y1="36" x2="128" y2="220"/>
          <line x1="48" y1="82" x2="208" y2="174"/>
          <line x1="208" y1="82" x2="48" y2="174"/>
          <polyline points="108,58 128,74 148,58"/>
          <polyline points="108,198 128,182 148,198"/>
          <polyline points="62,110 86,104 82,78"/>
          <polyline points="194,146 170,152 174,178"/>
          <polyline points="174,78 170,104 194,110"/>
          <polyline points="82,178 86,152 62,146"/>
        </g>
        <circle cx="128" cy="128" r="18" fill="#FFFDF8" stroke="#D4A34F" stroke-width="6"/>
      </svg>
    `),
  },
  {
    id: 'gift-ribbon',
    name: 'Festive Gift Box',
    category: 'Christmas',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" fill="#FDF6F0"/>
        <circle cx="128" cy="128" r="110" fill="#F7E5DF"/>
        <!-- Bow Loops -->
        <path d="M128 84 C104 44 68 54 78 82 C84 96 112 94 128 88 Z" fill="#D4A148"/>
        <path d="M128 84 C152 44 188 54 178 82 C172 96 144 94 128 88 Z" fill="#E6BC6A"/>
        <!-- Lid -->
        <rect x="54" y="84" width="148" height="34" rx="8" fill="#B51A3E"/>
        <!-- Box -->
        <rect x="64" y="118" width="128" height="84" rx="8" fill="#911330"/>
        <!-- Ribbons -->
        <rect x="115" y="84" width="26" height="118" fill="#E6BC6A"/>
        <rect x="64" y="148" width="128" height="20" fill="#D4A148"/>
        <circle cx="128" cy="84" r="11" fill="#F5DDA4"/>
      </svg>
    `),
  },
  {
    id: 'golden-trophy',
    name: 'Golden Trophy',
    category: 'Awards',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <defs>
          <linearGradient id="cup" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#F7DC94"/>
            <stop offset="55%" stop-color="#D4A042"/>
            <stop offset="100%" stop-color="#9A6B1F"/>
          </linearGradient>
        </defs>
        <rect width="256" height="256" fill="#FBF8F2"/>
        <circle cx="128" cy="128" r="110" fill="#F1E7D5"/>
        <!-- Handles -->
        <path d="M84 74 C52 74 52 126 88 128" fill="none" stroke="url(#cup)" stroke-width="12" stroke-linecap="round"/>
        <path d="M172 74 C204 74 204 126 168 128" fill="none" stroke="url(#cup)" stroke-width="12" stroke-linecap="round"/>
        <!-- Cup Body -->
        <path d="M78 58 H178 V106 C178 140 156 162 128 162 C100 162 78 140 78 106 Z" fill="url(#cup)"/>
        <!-- Stem & Base -->
        <rect x="116" y="160" width="24" height="28" fill="#B6832D"/>
        <rect x="86" y="186" width="84" height="18" rx="6" fill="#2A1914"/>
        <!-- Star Emblem -->
        <path d="M128 84 L135 102 L154 102 L139 113 L145 131 L128 120 L111 131 L117 113 L102 102 L121 102 Z" fill="#FFFDF8"/>
      </svg>
    `),
  },
  {
    id: 'academic-laurel',
    name: 'Academic Laurel',
    category: 'Awards',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" fill="#F9F7F2"/>
        <circle cx="128" cy="128" r="106" fill="none" stroke="#C89B42" stroke-width="4"/>
        <!-- Laurel Wreath Arcs -->
        <path d="M98 194 C54 172 44 108 78 66" fill="none" stroke="#1E4B3A" stroke-width="8" stroke-linecap="round"/>
        <path d="M158 194 C202 172 212 108 178 66" fill="none" stroke="#1E4B3A" stroke-width="8" stroke-linecap="round"/>
        <!-- Leaves -->
        <g fill="#2E6B53">
          <ellipse cx="64" cy="134" rx="14" ry="7" transform="rotate(-30 64 134)"/>
          <ellipse cx="66" cy="102" rx="14" ry="7" transform="rotate(-12 66 102)"/>
          <ellipse cx="78" cy="164" rx="14" ry="7" transform="rotate(-50 78 164)"/>
          <ellipse cx="192" cy="134" rx="14" ry="7" transform="rotate(30 192 134)"/>
          <ellipse cx="190" cy="102" rx="14" ry="7" transform="rotate(12 190 102)"/>
          <ellipse cx="178" cy="164" rx="14" ry="7" transform="rotate(50 178 164)"/>
        </g>
        <!-- Central Torch / Diamond Crest -->
        <polygon points="128,62 164,128 128,184 92,128" fill="#1C355E"/>
        <polygon points="128,82 148,128 128,162 108,128" fill="#E5C17B"/>
      </svg>
    `),
  },
  {
    id: 'celebration-burst',
    name: 'Celebration Burst',
    category: 'Universal',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
        <rect width="256" height="256" fill="#181228"/>
        <circle cx="128" cy="128" r="108" fill="#23193B"/>
        <g stroke-linecap="round">
          <line x1="128" y1="40" x2="128" y2="86" stroke="#F5DDA4" stroke-width="7"/>
          <line x1="128" y1="170" x2="128" y2="216" stroke="#F5DDA4" stroke-width="7"/>
          <line x1="40" y1="128" x2="86" y2="128" stroke="#F2A7BE" stroke-width="7"/>
          <line x1="170" y1="128" x2="216" y2="128" stroke="#F2A7BE" stroke-width="7"/>
          <line x1="66" y1="66" x2="98" y2="98" stroke="#E5C17B" stroke-width="6"/>
          <line x1="158" y1="158" x2="190" y2="190" stroke="#E5C17B" stroke-width="6"/>
          <line x1="190" y1="66" x2="158" y2="98" stroke="#C9A4F5" stroke-width="6"/>
          <line x1="98" y1="158" x2="66" y2="190" stroke="#C9A4F5" stroke-width="6"/>
        </g>
        <circle cx="128" cy="128" r="24" fill="#E5C17B"/>
        <circle cx="128" cy="128" r="11" fill="#FFFDF8"/>
      </svg>
    `),
  },
];

export const DEFAULT_SAMPLE_ICON_ID = SAMPLE_ICON_PRESETS[0].id;

export function getSampleIconUrl(iconId: string | undefined): string {
  const found = SAMPLE_ICON_PRESETS.find((item) => item.id === iconId);
  return found ? found.dataUrl : SAMPLE_ICON_PRESETS[0].dataUrl;
}
