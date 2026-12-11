import { t, esc, $, prefs, setPref, chips, onChips, colorize } from '../core.js';
import { buildIndex, search } from '../search.js';
import { posLabel } from '../calc.js';
import { jointSvg } from '../svg.js';
import { icon } from '../icons.js';

const TYPE = {
  preset: ['Preset', 'Preset'], consumable: ['Consumível', 'Consumable'], position: ['Posição', 'Position'],
  defect: ['Defeito', 'Defect'], term: ['Glossário', 'Glossary'], standard: ['Norma', 'Standard'], grind: ['Rebarbar', 'Grinding'],
};

const MODULES = () => [
  ['#/calc', 'calc', t('Calcular', 'Calculate'), t('Material, espessura e processo', 'Material, thickness, process')],
  ['#/presets', 'presets', t('Presets de Oficina', 'Shop Presets'), t('Os seus ajustes de bancada', 'Your bench settings')],
  ['#/positions', 'positions', t('Posições e Sentido', 'Positions & Travel'), 'AWS / ISO 6947'],
  ['#/equiv', 'equiv', t('Equivalências', 'Equivalences'), t('Posições ISO ↔ AWS', 'ISO ↔ AWS positions')],
  ['#/cost', 'cost', t('Custo de Soldagem', 'Welding Cost'), t('Por metro e por hora', 'Per metre and per hour')],
  ['#/jobs', 'jobs', t('Obras e Registos', 'Jobs & Logs'), t('Horas, metros, inspeção, CSV', 'Hours, metres, inspection, CSV')],
  ['#/grind', 'grind', t('Rebarbar?', 'Grind?'), t('Quando sim, quando não', 'When yes, when not')],
  ['#/decoder', 'labels', t('Rótulos', 'Labels'), t('Cada letra e número', 'Every letter and number')],
  ['#/norms', 'standards', t('Normas', 'Standards'), 'ISO · EN · AWS · ASME'],
  ['#/qual', 'qual', t('Prova de Soldador', 'Welder Test'), 'ISO 9606-1'],
  ['#/criteria', 'criteria', t('Aceitação', 'Acceptance'), 'ISO 5817 · AWS D1.1'],
  ['#/defects', 'defects', t('Defeitos', 'Defects'), t('Causa e solução', 'Cause and fix')],
  ['#/preheat', 'preheat', t('Pré-aquecimento', 'Preheat'), 'EN 1011-2'],
  ['#/heat', 'heat', t('Aporte Térmico', 'Heat Input'), 'kJ/mm'],
  ['#/consume', 'consume', t('Consumo', 'Consumption'), t('Arame e gás', 'Wire and gas')],
  ['#/glossary', 'glossary', t('Glossário', 'Glossary'), 'PT · EN'],
  ['#/notes', 'notes', t('Minhas Notas', 'My Notes'), t('Fotos, qualificações, backup', 'Photos, qualifications, backup')],
];

const grid = () => `<div class="grid">${MODULES()
  .map(([href, name, title, sub]) => `<a class="tile" href="${href}"><span class="icon">${icon(name)}</span><strong>${title}</strong><small>${sub}</small></a>`)
  .join('')}</div>`;

const card = (r) => `<a class="result${r.art ? ' pic' : ''}" href="${r.route}">${r.art ? jointSvg(r.art, esc(t(r.title))) : ''}<span>${r.type ? `<span class="tag">${t(TYPE[r.type])}</span>` : ''}<strong>${colorize(esc(t(r.title)))}</strong>${r.sub ? `<small>${colorize(esc(t(r.sub)))}</small>` : ''}</span></a>`;

function favourites(db) {
  const favs = db.allPresets.filter((p) => (prefs.favs || []).includes(p.id));
  if (!favs.length) return '';
  return `<h2>★ ${t('Favoritos', 'Favourites')}</h2>${favs.map((p) => card({
    route: `#/presets/${encodeURIComponent(p.id)}`,
    title: { pt: [p.process.join('+'), p.position && posLabel(p.position, p.joint), t(p.title)].filter(Boolean).join(' · '), en: [p.process.join('+'), p.position && posLabel(p.position, p.joint), t(p.title)].filter(Boolean).join(' · ') },
    art: p.position && { position: p.position, joint: p.joint },
  })).join('')}`;
}

let query = '';

export function home(el, db) {
  const index = buildIndex(db);
  el.innerHTML = `
    <input type="search" id="q" class="search" autocomplete="off" value="${esc(query)}"
      placeholder="${t('Buscar: 136, PF, E7018, 9606, rebarbar…', 'Search: 136, PF, E7018, 9606, grind…')}" aria-label="${t('Busca universal', 'Universal search')}">
    <div id="results" aria-live="polite"></div>
    <div id="menu">${favourites(db)}${grid()}
      <p class="rule"><strong>${t('Regra de ouro', 'Golden rule')}:</strong> ${t('Tem escória (111, 136)? PUXA. Não tem (135, 138, 141)? EMPURRA — salvo se a WPS mandar.', 'Slag (111, 136)? DRAG. No slag (135, 138, 141)? PUSH — unless the WPS says otherwise.')}</p>
    </div>`;
  const input = $('#q', el);
  const run = () => {
    query = input.value;
    const found = search(index, query);
    $('#menu', el).hidden = !!query.trim();
    $('#results', el).innerHTML = !query.trim() ? '' : found.length ? found.map(card).join('') : `<p class="muted">${t('Nada encontrado.', 'Nothing found.')}</p>`;
  };
  input.addEventListener('input', run);
  run();
}

export function more(el, db, args, rerender) {
  el.innerHTML = `${grid()}
    <section class="card" id="lang-card">
      <h2>${t('Idioma', 'Language')}</h2>
      ${chips('lang', [['pt', 'Português'], ['en', 'English']], prefs.lang)}
    </section>`;
  onChips($('#lang-card', el), (name, v) => {
    setPref(name, v);
    rerender();
  });
}
