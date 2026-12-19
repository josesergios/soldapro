import { t, esc, $, prefs, setPref, applyTheme, chips, onChips, colorize } from '../core.js';
import { buildIndex, search, suggest } from '../search.js';
import { posLabel } from '../calc.js';
import { jointSvg } from '../svg.js';
import { icon } from '../icons.js';
import * as store from '../store.js';
import { modules, GROUPS } from '../modules.js';
import { cloudStatus } from './tools.js';
import { isOwner } from '../access.js';

const TYPE = {
  preset: ['Preset', 'Preset'], consumable: ['Consumível', 'Consumable'], position: ['Posição', 'Position'],
  defect: ['Defeito', 'Defect'], term: ['Glossário', 'Glossary'], standard: ['Norma', 'Standard'], grind: ['Rebarbar', 'Grinding'], topic: ['Consulta', 'Reference'],
};

const tile = ([href, name, title, sub]) => `<a class="tile" href="${href}"><span class="icon">${icon(name)}</span><strong>${title}</strong><small>${sub}</small></a>`;
/** Screens in their groups. Home shows the everyday groups; the rest are in "More" (or pinned). */
const HOME_GROUPS = ['work', 'ref'];
const grid = (groups = Object.keys(GROUPS())) => Object.entries(GROUPS()).filter(([key]) => groups.includes(key))
  .map(([key, label]) => `<h2 class="group">${label}</h2><div class="grid">${modules().filter((m) => m[4] === key).map(tile).join('')}</div>`).join('');

/** Pinned screens, above everything else. */
function shortcuts() {
  const all = modules();
  const pins = (prefs.pins || []).map((h) => all.find((m) => m[0] === h)).filter(Boolean);
  return pins.length ? `<h2 class="group">★ ${t('Fixados', 'Pinned')}</h2><div class="grid">${pins.map(tile).join('')}</div>` : '';
}

const WEEK = 7 * 24 * 60 * 60 * 1000;
/** Everything lives only on this device: after a week without an export, ask for one. */
async function backupReminder(box, db) {
  if (prefs.cloud) {
    if (prefs.cloudError) box.innerHTML = `<section class="card"><p class="warn">⚠️ ${t('O backup automático falhou.', 'The automatic backup failed.')}</p><a class="btn" href="#/backup">${t('Ver o backup', 'See the backup')}</a></section>`;
    return;
  }
  let has = db.custom.length || Object.keys(db.limits || {}).length;
  try {
    for (const name of ['notes', 'quals', 'norms', 'jobs', 'logs']) has ||= (await store.keys(name)).length;
  } catch { return; }
  if (!has) return;
  if (!prefs.backupAt) return setPref('backupAt', Date.now());
  if (Date.now() - prefs.backupAt < WEEK) return;
  box.innerHTML = `<section class="card"><h2>${t('Guarde uma cópia', 'Save a copy')}</h2>
    <p>${t('Há mais de uma semana sem backup. As suas anotações ficam só neste aparelho.', 'No backup for over a week. Your notes are only on this device.')}</p>
    <div class="row"><a class="btn" href="#/backup">${t('Fazer backup', 'Back up')}</a>
    <button type="button" class="btn secondary" id="later">${t('Lembrar depois', 'Remind me later')}</button></div></section>`;
  box.querySelector('#later').addEventListener('click', () => {
    setPref('backupAt', Date.now());
    box.innerHTML = '';
  });
}

/** A symptom shows cause and fix right in the results. */
const defectCard = (r) => `<a class="result" href="#/defects"><span class="tag">${t(TYPE.defect)}</span><strong>${esc(t(r.title))}</strong>
  <small><b>${t('Causa', 'Cause')}:</b> ${esc(t(r.defect.cause))}</small><small class="fix"><b>${t('Solução', 'Fix')}:</b> ${esc(t(r.defect.fix))}</small></a>`;

const card = (r) => r.defect ? defectCard(r) : `<a class="result${r.art ? ' pic' : ''}" href="${r.route}">${r.art ? jointSvg(r.art, esc(t(r.title))) : ''}<span>${r.type ? `<span class="tag">${t(TYPE[r.type])}</span>` : ''}<strong>${colorize(esc(t(r.title)))}</strong>${r.sub ? `<small>${colorize(esc(t(r.sub)))}</small>` : ''}</span></a>`;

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
    <div id="menu"><div id="backup"></div>${shortcuts()}${favourites(db)}${grid(HOME_GROUPS)}
      <a class="btn secondary" href="#/more">${t('Mais: cálculos, treino, notas, obras, custo', 'More: calculations, training, notes, jobs, cost')}</a>
      <p class="rule"><strong>${t('Regra de ouro', 'Golden rule')}:</strong> ${t('Tem escória (111, 136)? PUXA. Não tem (135, 138, 141)? EMPURRA — salvo se a WPS mandar.', 'Slag (111, 136)? DRAG. No slag (135, 138, 141)? PUSH — unless the WPS says otherwise.')}</p>
    </div>`;
  const input = $('#q', el);
  const nothing = (q) => {
    const close = suggest(index, q);
    return `<p class="muted">${t('Nada encontrado.', 'Nothing found.')}</p>${close.length ? `<p>${t('Quis dizer:', 'Did you mean:')}</p><div class="chips">${close.map((w) => `<button type="button" class="chip" data-try="${esc(w)}">${esc(w)}</button>`).join('')}</div>` : ''}`;
  };
  const run = () => {
    query = input.value;
    const found = search(index, query);
    $('#menu', el).hidden = !!query.trim();
    $('#results', el).innerHTML = !query.trim() ? '' : found.length ? found.map(card).join('') : nothing(query);
  };
  input.addEventListener('input', run);
  $('#results', el).addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-try]');
    if (b) { input.value = b.dataset.try; run(); }
  });
  run();
  backupReminder($('#backup', el), db);
}

let pinsOpen = false;
export function more(el, db, args, rerender) {
  const pins = prefs.pins || [];
  const accessCard = isOwner()
    ? `<a class="result" href="#/access">${icon('check')}<span><strong>${t('Gerir acessos', 'Manage access')}</strong><small>${t('Criar links de convite e revogar colegas', 'Create invite links and revoke colleagues')}</small></span></a>`
    : '';
  el.innerHTML = `<a class="result" href="#/backup">${icon('notes')}<span><strong>${t('Backup e dados', 'Backup and data')}</strong><small>${esc(cloudStatus())}</small></span></a>
    ${accessCard}
    ${grid(Object.keys(GROUPS()).filter((g) => !HOME_GROUPS.includes(g)))}
    <h2 class="group">${t('Definições', 'Settings')}</h2>
    <details class="card" id="pin-card" ${pinsOpen ? 'open' : ''}>
      <summary><strong>★ ${t('Fixar no início', 'Pin to home')}</strong> <small class="muted">(${pins.length})</small></summary>
      <p class="muted">${t('Os ecrãs marcados aparecem no topo do início.', 'Marked screens show at the top of home.')}</p>
      <div class="chips">${modules().map(([href, name, title]) => `<button type="button" class="chip" data-pin="${href}" aria-pressed="${pins.includes(href)}">${icon(name)} ${title}</button>`).join('')}</div>
    </details>
    <section class="card" id="lang-card">
      <h2>${t('Idioma', 'Language')}</h2>
      ${chips('lang', [['pt', 'Português'], ['en', 'English']], prefs.lang)}
    </section>
    <section class="card" id="theme-card">
      <h2>${t('Tema', 'Theme')}</h2>
      ${chips('theme', [['dark', t('Escuro', 'Dark')], ['light', t('Claro (ao sol)', 'Light (in the sun)')]], prefs.theme)}
    </section>`;
  $('#pin-card', el).addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-pin]');
    if (!b) return;
    const href = b.dataset.pin;
    setPref('pins', pins.includes(href) ? pins.filter((x) => x !== href) : [...pins, href]);
    pinsOpen = true;
    rerender();
  });
  onChips($('#lang-card', el), (name, v) => {
    setPref(name, v);
    rerender();
  });
  onChips($('#theme-card', el), (name, v) => {
    applyTheme(v);
    rerender();
  });
}
