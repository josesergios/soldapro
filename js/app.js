import { t, prefs, setPref, applyTheme, $ } from './core.js';
import * as cloud from './cloud.js';
import * as access from './access.js';
import { lockScreen, manageAccess } from './views/access.js';
import { icon } from './icons.js';
import { modules, GROUPS, tabsFor, tileOf } from './modules.js';
import { processSheet, current, shade, symbols, convert, checklist, quiz, about } from './views/learn.js';
import * as store from './store.js';
import { home, more } from './views/home.js';
import { calcView } from './views/calc.js';
import { presets } from './views/presets.js';
import { decoderView } from './views/decoder.js';
import { positions } from './views/positions.js';
import { criteria, defects } from './views/quality.js';
import { heat, glossary, notes, backup, stopTicker } from './views/tools.js';
import { library, grind, relatedNorms } from './views/library.js';
import { reader, readerAttached } from './views/reader.js';
import { qual, preheatView } from './views/extra.js';
import { equiv } from './views/equiv.js';
import { cost } from './views/cost.js';
import { jobs } from './views/jobs.js';

// "Colinha": the ISO ↔ AWS table in a sheet over whatever screen is open.
const sheet = $('#sheet');
$('#cheat').innerHTML = icon('equiv');
$('#cheat').addEventListener('click', () => {
  if (!db) return;
  $('#sheet-title').textContent = t('Colinha ISO ↔ AWS', 'ISO ↔ AWS cheat sheet');
  $('#sheet-x').setAttribute('aria-label', t('Fechar', 'Close'));
  $('#sheet-body').replaceChildren();
  const body = document.createElement('div');
  $('#sheet-body').append(body);
  equiv(body, db);
  sheet.showModal();
});
$('#sheet-x').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', (ev) => {
  if (ev.target === sheet || ev.target.closest('#sheet-body a')) sheet.close();
});
window.addEventListener('hashchange', () => sheet.open && sheet.close());

const ROUTES = {
  '': [home, ['SoldaPro', 'SoldaPro']],
  calc: [calcView, ['Calcular', 'Calculate']],
  presets: [presets, ['Presets de Oficina', 'Shop Presets']],
  decoder: [decoderView, ['Rótulos de Consumíveis', 'Consumable Labels']],
  positions: [positions, ['Posições e Sentido', 'Positions & Travel']],
  cost: [cost, ['Custo de Soldagem', 'Welding Cost']],
  jobs: [jobs, ['Obras e Registos', 'Jobs & Logs']],
  equiv: [equiv, ['Equivalências ISO ↔ AWS', 'ISO ↔ AWS Equivalences']],
  grind: [grind, ['Rebarbar ou não?', 'Grind or not?']],
  norms: [library, ['Normas', 'Standards']],
  read: [reader, ['Ler norma', 'Read standard']],
  readpdf: [readerAttached, ['Ler o meu PDF', 'Read my PDF']],
  qual: [qual, ['Prova de Soldador', 'Welder Test']],
  criteria: [criteria, ['Critérios de Aceitação', 'Acceptance Criteria']],
  defects: [defects, ['Guia de Defeitos', 'Defect Guide']],
  preheat: [preheatView, ['Pré-aquecimento', 'Preheat']],
  heat: [heat, ['Aporte Térmico', 'Heat Input']],
  glossary: [glossary, ['Glossário', 'Glossary']],
  notes: [notes, ['Minhas Notas', 'My Notes']],
  backup: [backup, ['Backup e Dados', 'Backup and Data']],
  access: [manageAccess, ['Gerir Acessos', 'Manage Access']],
  more: [more, ['Mais', 'More']],
  current: [current, ['Corrente e Estufa', 'Current and Oven']],
  shade: [shade, ['Tonalidade da Máscara', 'Lens Shade']],
  symbols: [symbols, ['Símbolos de Soldadura', 'Welding Symbols']],
  convert: [convert, ['Conversões', 'Conversions']],
  checklist: [checklist, ['Antes de Soldar', 'Before Welding']],
  quiz: [quiz, ['Treino ISO ↔ AWS', 'ISO ↔ AWS Training']],
  about: [about, ['Sobre os Dados', 'About the Data']],
  process: [processSheet, ['Ficha por Processo', 'Process Sheet']],
};

// Standards that each screen relies on, shown at the bottom so a PDF can be attached to each one.
const REFS = {
  decoder: ['iso2560', 'iso14341', 'iso17632', 'iso636', 'awsa5'],
  positions: ['iso6947', 'awsd11', 'iso9606-1'],
  equiv: ['iso6947', 'awsd11', 'iso9606-1', 'iso9606-2'],
  grind: ['iso5817', 'iso17637'],
  qual: ['iso9606-1', 'iso9606-2', 'iso6947', 'iso5817', 'iso17637'],
  criteria: ['iso5817', 'iso10042', 'iso6520', 'awsd11', 'en1090', 'iso17637'],
  defects: ['iso6520', 'iso5817', 'iso17637'],
  preheat: ['en1011', 'iso13916'],
  glossary: ['iso4063', 'iso6947', 'iso2553', 'awsa30'],
};

const NAV = [
  ['', 'home', ['Início', 'Home']],
  ['calc', 'calc', ['Calcular', 'Calculate']],
  ['presets', 'presets', ['Presets', 'Presets']],
  ['positions', 'positions', ['Posições', 'Positions']],
  ['more', 'more', ['Mais', 'More']],
];

let db;

async function load() {
  const names = ['presets_campo', 'consumables', 'positions', 'acceptance_criteria', 'defects', 'glossary', 'standards', 'grinding', 'equivalence'];
  const [p, c, pos, crit, def, glo, std, grd, eqv] = await Promise.all(
    names.map(async (n) => {
      const res = await fetch(`./seed_data/${n}.json`);
      if (!res.ok) throw new Error(`${n}: ${res.status}`);
      return res.json();
    }),
  );
  return {
    presets: p.presets, families: c.families, positions: pos.positions, weaves: pos.weaves, criteria: crit, defects: def.defects,
    terms: glo.terms, baseStandards: std.standards, standards: std.standards, standardsNote: std.disclaimer, grinding: grd, equivalence: eqv,
  };
}

/** Routes from older versions (bookmarks, the installed app's last screen). */
function route() {
  let [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/');
  if (name === 'calc' && args[0] === 'presets') [name, args] = ['presets', args.slice(1)];
  if (name === 'assistant') name = 'calc';
  if (name === 'consume') name = 'cost'; // the old Consumption screen now lives inside Welding Cost
  return [ROUTES[name] ? name : '', args.map(decodeURIComponent)];
}

/** Side menu for wide screens (hidden by CSS on phones). */
function renderSide(name) {
  const groups = GROUPS();
  const items = modules();
  $('#side').innerHTML = `<a class="side-home" href="#/" ${name === '' ? 'aria-current="page"' : ''}>${icon('home')}<strong>SoldaPro</strong></a>` +
    Object.entries(groups).map(([key, label]) => `<h2>${label}</h2>${items.filter((m) => m[4] === key)
      .map(([href, ico, title]) => `<a href="${href}" ${href === tileOf(name) ? 'aria-current="page"' : ''}>${icon(ico)}<span>${title}</span></a>`).join('')}`).join('') +
    `<h2>${t('Definições', 'Settings')}</h2>${[['#/backup', 'notes', t('Backup e dados', 'Backup and data')], ...(access.isOwner() ? [['#/access', 'check', t('Gerir acessos', 'Manage access')]] : []), ['#/more', 'more', t('Tema, idioma, fixar', 'Theme, language, pins')]]
      .map(([href, ico, title]) => `<a href="${href}" ${href === `#/${name}` ? 'aria-current="page"' : ''}>${icon(ico)}<span>${title}</span></a>`).join('')}`;
}

async function render({ keepScroll = false } = {}) {
  const [name, args] = route();
  const [view, title] = ROUTES[name];
  const y = window.scrollY;
  stopTicker();
  try { db.custom = await store.all('presets'); } catch { db.custom = []; }
  try { db.docs = new Set(await store.keys('docs')); } catch { db.docs = new Set(); }
  try { db.limits = Object.fromEntries((await store.all('limits')).map((l) => [l.id, l])); } catch { db.limits = {}; }
  // Built-in summaries the user did not hide, after the user's own standards.
  let own = [];
  try { own = (await store.all('norms')).sort((x, y) => y.updated - x.updated); } catch { /* storage blocked */ }
  db.standards = [...own, ...db.baseStandards.filter((s) => !(prefs.hidden || []).includes(s.id))];
  db.hiddenPresets = db.presets.filter((p) => (prefs.hiddenPresets || []).includes(p.id));
  // An adjusted built-in preset takes the original's place and id, so favourites and links keep working.
  const adjusted = new Map(db.custom.filter((p) => p.base).map((p) => [p.base, p]));
  db.allPresets = [...db.custom.filter((p) => !p.base).sort((a, b) => b.updated - a.updated),
    ...db.presets.filter((p) => !(prefs.hiddenPresets || []).includes(p.id)).map((p) => (adjusted.has(p.id) ? { ...adjusted.get(p.id), id: p.id } : p))];
  document.documentElement.lang = prefs.lang === 'en' ? 'en' : 'pt';
  document.body.dataset.route = name || 'home';
  renderSide(name);
  $('#title').textContent = t(title);
  $('#theme').textContent = prefs.theme === 'light' ? '🌙' : '☀️';
  $('#theme').setAttribute('aria-label', prefs.theme === 'light' ? t('Mudar para tema escuro', 'Switch to dark theme') : t('Mudar para tema claro (sol)', 'Switch to light theme (sun)'));
  $('#cheat').setAttribute('aria-label', t('Colinha ISO ↔ AWS', 'ISO ↔ AWS cheat sheet'));
  $('#nav').innerHTML = NAV.map(([r, ico, label]) =>
    `<a href="#/${r}" ${r === name ? 'aria-current="page"' : ''}>${icon(ico)}${t(label)}</a>`).join('');

  // A fresh container per render, so old listeners never pile up.
  const el = document.createElement('div');
  $('#main').replaceChildren(el);
  await view(el, db, args, () => render({ keepScroll: true }));
  // Sub-pages (edit forms, one item) have their own back button; selector routes still get the tabs.
  if ((!args.length || ['positions', 'glossary', 'decoder'].includes(name)) && el.isConnected) el.insertAdjacentHTML('afterbegin', tabsFor(name));
  if (REFS[name]) el.insertAdjacentHTML('beforeend', relatedNorms(db, REFS[name]));
  window.scrollTo(0, keepScroll ? y : 0);
}

let locked = false;

function showLock(decision) {
  locked = true;
  document.body.dataset.locked = '1';
  document.documentElement.lang = prefs.lang === 'en' ? 'en' : 'pt';
  $('#title').textContent = 'SoldaPro';
  $('#theme').textContent = prefs.theme === 'light' ? '🌙' : '☀️';
  const el = document.createElement('div');
  $('#main').replaceChildren(el);
  lockScreen(el, {
    reason: decision.reason,
    offlineDays: decision.offlineDays,
    onUnlock: () => boot(),
  });
}

async function recheckAccess() {
  if (locked) return;
  const decision = await access.checkAccess();
  if (decision.status === 'locked') showLock(decision);
}

async function boot() {
  const decision = await access.checkAccess();
  if (decision.status === 'locked') return showLock(decision);
  locked = false;
  delete document.body.dataset.locked;
  navigator.storage?.persist?.().catch(() => {});
  if (!db) db = await load();
  await render();
}

$('#theme').addEventListener('click', () => {
  applyTheme(prefs.theme === 'light' ? 'dark' : 'light');
  if (!locked) render({ keepScroll: true });
});
window.addEventListener('hashchange', () => { if (!locked) render(); });

// Automatic backup, when the user has set it up: after changes, when the network returns and on leaving.
store.onChange(() => { if (prefs.cloud) cloud.changed(); });
window.addEventListener('online', () => { cloud.flush(); recheckAccess(); });
document.addEventListener('visibilitychange', () => {
  cloud.flush();
  if (document.visibilityState === 'visible') recheckAccess();
});
cloud.flush();

// "/" jumps to the search box on the current screen (like most sites on a computer).
window.addEventListener('keydown', (ev) => {
  if (locked || ev.key !== '/' || ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.closest?.('input, textarea, select, dialog')) return;
  const box = $('#main input[type="search"]');
  if (!box) return;
  ev.preventDefault();
  box.focus();
  box.select();
});

boot().catch((err) => {
  console.error(err);
  $('#main').innerHTML = '<p class="warn">Não foi possível carregar os dados. / Could not load data.</p>';
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW', e));
