// The app's screens, shared by the home grid and the desktop side menu.
import { t } from './core.js';

export const GROUPS = () => ({
  work: t('Trabalho', 'Work'),
  ref: t('Consulta', 'Reference'),
  calc: t('Cálculos', 'Calculations'),
  mine: t('Meu', 'Mine'),
});

/** [href, icon, title, subtitle, group] */
export const modules = () => [
  ['#/calc', 'calc', t('Calcular', 'Calculate'), t('Material, espessura e processo', 'Material, thickness, process'), 'work'],
  ['#/presets', 'presets', t('Presets de Oficina', 'Shop Presets'), t('Os seus ajustes de bancada', 'Your bench settings'), 'work'],
  ['#/positions', 'positions', t('Posições e Sentido', 'Positions & Travel'), 'AWS / ISO 6947', 'ref'],
  ['#/equiv', 'equiv', t('Equivalências', 'Equivalences'), t('Posições ISO ↔ AWS', 'ISO ↔ AWS positions'), 'ref'],
  ['#/cost', 'cost', t('Custo de Soldagem', 'Welding Cost'), t('Por metro e por hora', 'Per metre and per hour'), 'work'],
  ['#/jobs', 'jobs', t('Obras e Registos', 'Jobs & Logs'), t('Horas, metros, inspeção, CSV', 'Hours, metres, inspection, CSV'), 'work'],
  ['#/grind', 'grind', t('Rebarbar?', 'Grind?'), t('Quando sim, quando não', 'When yes, when not'), 'ref'],
  ['#/decoder', 'labels', t('Rótulos', 'Labels'), t('Cada letra e número', 'Every letter and number'), 'ref'],
  ['#/norms', 'standards', t('Normas', 'Standards'), 'ISO · EN · AWS · ASME', 'ref'],
  ['#/qual', 'qual', t('Prova de Soldador', 'Welder Test'), 'ISO 9606-1', 'ref'],
  ['#/criteria', 'criteria', t('Aceitação', 'Acceptance'), 'ISO 5817 · AWS D1.1', 'ref'],
  ['#/defects', 'defects', t('Defeitos', 'Defects'), t('Causa e solução', 'Cause and fix'), 'ref'],
  ['#/preheat', 'preheat', t('Pré-aquecimento', 'Preheat'), 'EN 1011-2', 'calc'],
  ['#/heat', 'heat', t('Aporte Térmico', 'Heat Input'), 'kJ/mm', 'calc'],
  ['#/consume', 'consume', t('Consumo', 'Consumption'), t('Arame e gás', 'Wire and gas'), 'calc'],
  ['#/glossary', 'glossary', t('Glossário', 'Glossary'), 'PT · EN', 'ref'],
  ['#/notes', 'notes', t('Minhas Notas', 'My Notes'), t('Fotos, qualificações, backup', 'Photos, qualifications, backup'), 'mine'],
];
