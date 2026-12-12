// The app's screens, shared by the home grid and the desktop side menu.
import { t } from './core.js';

export const GROUPS = () => ({
  work: t('Trabalho', 'Work'),
  ref: t('Consulta', 'Reference'),
  tools: t('Ferramentas e estudo', 'Tools and study'),
  job: t('Obra e notas', 'Jobs and notes'),
});

/** [href, icon, title, subtitle, group] */
export const modules = () => [
  ['#/calc', 'calc', t('Calcular', 'Calculate'), t('Material, espessura e processo', 'Material, thickness, process'), 'work'],
  ['#/presets', 'presets', t('Presets de Oficina', 'Shop Presets'), t('Anotar e guardar parâmetros', 'Save your settings'), 'work'],
  ['#/positions', 'positions', t('Posições e Sentido', 'Positions & Travel'), 'ISO 6947 ↔ AWS', 'work'],
  ['#/process', 'sheet', t('Ficha por Processo', 'Process Sheet'), t('Ler antes de soldar', 'Read before welding'), 'work'],
  ['#/checklist', 'safety', t('Segurança', 'Safety'), t('Checklist e máscara', 'Checklist and lens shade'), 'work'],
  ['#/criteria', 'criteria', t('Qualidade', 'Quality'), t('Aceitação, defeitos, rebarbar, prova', 'Acceptance, defects, grinding, test'), 'ref'],
  ['#/decoder', 'labels', t('Consumíveis', 'Consumables'), t('Rótulos, corrente, estufa', 'Labels, current, oven'), 'ref'],
  ['#/symbols', 'symbols', t('Símbolos', 'Symbols'), 'AWS A2.4 · ISO 2553', 'ref'],
  ['#/norms', 'standards', t('Normas', 'Standards'), 'ISO · EN · AWS · ASME', 'ref'],
  ['#/glossary', 'glossary', t('Glossário', 'Glossary'), 'PT · EN', 'ref'],
  ['#/preheat', 'heat', t('Cálculos', 'Calculations'), t('Pré-aquecimento, aporte, conversões', 'Preheat, heat input, conversions'), 'tools'],
  ['#/quiz', 'quiz', t('Treino ISO ↔ AWS', 'ISO ↔ AWS training'), t('Memorizar as posições', 'Learn the positions'), 'tools'],
  ['#/cost', 'cost', t('Custo de Soldagem', 'Welding Cost'), t('Custo, tempo, arame e gás', 'Cost, time, wire and gas'), 'job'],
  ['#/jobs', 'jobs', t('Obras e Registos', 'Jobs & Logs'), t('Horas, metros, inspeção, CSV', 'Hours, metres, inspection, CSV'), 'job'],
  ['#/notes', 'notes', t('Minhas Notas', 'My Notes'), t('Fotos, qualificações, backup', 'Photos, qualifications, backup'), 'job'],
];

/** Screens shown together under one tile, as tabs. The first route is the tile's. */
export const FAMILIES = () => [
  [['positions', t('Posições', 'Positions')], ['equiv', t('Equivalências', 'Equivalences')]],
  [['checklist', t('Checklist', 'Checklist')], ['shade', t('Máscara', 'Lens shade')]],
  [['criteria', t('Aceitação', 'Acceptance')], ['defects', t('Defeitos', 'Defects')], ['grind', t('Rebarbar?', 'Grind?')], ['qual', t('Prova', 'Test')]],
  [['decoder', t('Rótulos', 'Labels')], ['current', t('Corrente e estufa', 'Current and oven')]],
  [['preheat', t('Pré-aquecimento', 'Preheat')], ['heat', t('Aporte', 'Heat input')], ['convert', t('Conversões', 'Conversions')]],
];

/** The family a screen belongs to, or null. */
export const familyOf = (name) => FAMILIES().find((f) => f.some(([r]) => r === name)) || null;

/** The tile (module href) a screen belongs to: its own, or its family's first screen. */
export const tileOf = (name) => `#/${familyOf(name)?.[0][0] || name}`;

/** Tab bar for a screen that is part of a family. */
export function tabsFor(name) {
  const family = familyOf(name);
  if (!family) return '';
  return `<nav class="tabs" style="grid-template-columns: repeat(${family.length}, 1fr)" aria-label="${t('Secções', 'Sections')}">${family
    .map(([r, label]) => `<a href="#/${r}" ${r === name ? 'aria-current="true"' : ''}>${label}</a>`).join('')}</nav>`;
}
