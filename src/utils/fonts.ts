export interface FontOption {
  id: string;
  label: string;
  stack: string;
  /** Google Fonts css2 family query; omitted for fonts already loaded or system fonts */
  google?: string;
}

export const HEADING_FONTS: FontOption[] = [
  { id: 'playfair', label: 'Playfair (Elegant)', stack: '"Playfair Display", Georgia, serif' },
  { id: 'poppins', label: 'Poppins (Modern)', stack: '"Poppins", sans-serif', google: 'Poppins:wght@500;600;700' },
  { id: 'fredoka', label: 'Fredoka (Playful)', stack: '"Fredoka", sans-serif', google: 'Fredoka:wght@500;600;700' },
  { id: 'bebas', label: 'Bebas Neue (Bold Poster)', stack: '"Bebas Neue", Impact, sans-serif', google: 'Bebas+Neue' },
  { id: 'lexend', label: 'Lexend (Easy to read)', stack: '"Lexend", sans-serif', google: 'Lexend:wght@500;600;700' },
  { id: 'merriweather', label: 'Merriweather (Classic)', stack: '"Merriweather", Georgia, serif', google: 'Merriweather:wght@400;700' },
  { id: 'baloo', label: 'Baloo 2 (Kids / Class)', stack: '"Baloo 2", sans-serif', google: 'Baloo+2:wght@500;600;700' },
  { id: 'orbitron', label: 'Orbitron (Techy)', stack: '"Orbitron", sans-serif', google: 'Orbitron:wght@500;700' },
];

export const BODY_FONTS: FontOption[] = [
  { id: 'jakarta', label: 'Plus Jakarta Sans', stack: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif' },
  { id: 'inter', label: 'Inter', stack: '"Inter", sans-serif', google: 'Inter:wght@400;500;600;700' },
  { id: 'lexend', label: 'Lexend (Easy to read)', stack: '"Lexend", sans-serif', google: 'Lexend:wght@400;500;600;700' },
  { id: 'nunito', label: 'Nunito (Friendly)', stack: '"Nunito", sans-serif', google: 'Nunito:wght@400;600;700' },
  { id: 'atkinson', label: 'Atkinson Hyperlegible', stack: '"Atkinson Hyperlegible", sans-serif', google: 'Atkinson+Hyperlegible:wght@400;700' },
  { id: 'system', label: 'System default', stack: 'system-ui, -apple-system, "Segoe UI", sans-serif' },
];

export const SCRIPT_FONTS: FontOption[] = [
  { id: 'greatvibes', label: 'Great Vibes (Formal)', stack: '"Great Vibes", cursive' },
  { id: 'pacifico', label: 'Pacifico (Fun)', stack: '"Pacifico", cursive', google: 'Pacifico' },
  { id: 'caveat', label: 'Caveat (Handwritten)', stack: '"Caveat", cursive', google: 'Caveat:wght@500;700' },
  { id: 'lobster', label: 'Lobster (Party)', stack: '"Lobster", cursive', google: 'Lobster' },
];

const loaded = new Set<string>();

export function loadGoogleFont(opt: FontOption | undefined): void {
  if (!opt?.google || loaded.has(opt.google)) return;
  loaded.add(opt.google);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${opt.google}&display=swap`;
  document.head.appendChild(link);
}

export function findFont(list: FontOption[], id: string): FontOption {
  return list.find((f) => f.id === id) ?? list[0];
}
