// Line icons (24x24) and material badges, inline so they work offline.
import { t } from './core.js';

const I = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>',
  presets: '<path d="M6 3h12v18l-6-4-6 4z"/><path d="M9 8h6M9 11.5h6"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01" stroke-width="2.4"/>',
  labels: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/><path d="M11 13l3-3M13.5 15.5l3-3"/>',
  positions: '<path d="M3 20h18M8 20V4"/><path d="M8 14l6 6"/><path d="M20 5l-7 9M13 9.5V14h4.5"/>',
  criteria: '<path d="M3 8h18v8H3z"/><path d="M7 8v3M11 8v4.5M15 8v3M19 8v4.5"/>',
  defects: '<circle cx="10.5" cy="10.5" r="7"/><path d="M16 16l5 5M11.5 6l-2.5 4h3l-2.5 5"/>',
  heat: '<path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0z"/><path d="M12 9v8"/>',
  glossary: '<path d="M12 6C10 4.5 7 4 3 4.5v14c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5v-14C17 4 14 4.5 12 6zM12 6v14"/>',
  notes: '<path d="M13 4H5v16h14v-8"/><path d="M18 3l3 3-9 9-4 1 1-4z"/>',
  more: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  standards: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8.5 11h7M8.5 14.5h7M8.5 18h4"/>',
  grind: '<circle cx="9" cy="15" r="6"/><circle cx="9" cy="15" r="1.5"/><path d="M13.5 10.5l6-6M17.5 2.5l4 4"/>',
  qual: '<circle cx="12" cy="9" r="5.5"/><path d="M9 14l-2 7 5-2.5 5 2.5-2-7M10 9l1.5 1.5 3-3"/>',
  preheat: '<path d="M12 3c1 3.5 5 5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 0 2 1 3 2 3.5C12 9 11 6 12 3z"/>',
  consume: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3.5v6M20.5 12h-6M12 20.5v-6"/>',
  equiv: '<path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5"/>',
  cost: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5v11M9 10h4.5a1.6 1.6 0 0 1 0 3.2H9.6a1.6 1.6 0 0 0 0 3.2H15"/>',
  jobs: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM8.5 12h7M8.5 16h5"/>',
  sheet: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M13 7l-3 5h4l-3 5"/>',
  safety: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  symbols: '<path d="M3 19l6-8h12"/><path d="M13 11V6l5 5"/><circle cx="9" cy="11" r="1.6"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01" stroke-width="2"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>',
};

export const icon = (name) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${I[name]}</svg>`;

// Plate seen at an angle, in the metal's colour, with the symbol stamped on it.
const plate = (top, edge, text, ink, shine) => `<svg class="metal" viewBox="0 0 46 34" aria-hidden="true">
  <path d="M8 6H44L38 24H2Z" fill="${top}" stroke="#0b111c"/><path d="M2 24H38V30H2Z" fill="${edge}" stroke="#0b111c"/>
  <path d="M38 24L44 6V12L38 30Z" fill="${edge}" stroke="#0b111c"/>
  ${shine ? '<path d="M16 9L11 21M22 9L17 21" stroke="#fff" stroke-width="2" opacity=".7"/>' : ''}
  <text x="25" y="20" text-anchor="middle" font-size="10" font-weight="800" fill="${ink}" font-family="system-ui, sans-serif">${text}</text></svg>`;

const METALS = {
  steel: [plate('#5d6470', '#3b4049', 'Fe', '#ffb37a'), ['Aço carbono', 'Carbon steel'], 'S235 · S355'],
  stainless: [plate('#c9d1dc', '#8d97a6', 'Cr-Ni', '#1d2b40', true), ['Inox', 'Stainless'], '304 · 316'],
  alu: [plate('#e8ecf1', '#aab4c2', 'Al', '#1d2b40'), ['Alumínio', 'Aluminium'], '5083 · 6082'],
};

export const materialLabel = (k) => `<span class="mat">${METALS[k][0]}<span>${t(METALS[k][1])}<small>${METALS[k][2]}</small></span></span>`;
export const MATERIAL_KEYS = Object.keys(METALS);
