// Shared state, i18n and small DOM helpers.
import { jointSvg, jointFor, hasSection, sectionSvg, sectionSeenFromAbove } from './svg.js';
import { posLabel, aws } from './calc.js';

const read = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(`soldapro.${k}`)) ?? fallback; } catch { return fallback; }
};

export const prefs = {
  lang: read('lang', 'pt'),
  hand: read('hand', 'R'),
  hidden: read('hidden', []),
  cost: read('cost', {}),
  timer: read('timer', null),
  favs: read('favs', []),
  theme: read('theme', 'dark'),
  hiddenPresets: read('hiddenPresets', []),
  backupAt: read('backupAt', 0),
  cloud: read('cloud', null),
  cloudDirty: read('cloudDirty', 0),
  cloudAt: read('cloudAt', 0),
  cloudError: read('cloudError', ''),
  pins: read('pins', []),
  access: read('access', null),
  accessDays: read('accessDays', 30),
  ghToken: read('ghToken', ''),
};
export function setPref(key, value) {
  prefs[key] = value;
  try { localStorage.setItem(`soldapro.${key}`, JSON.stringify(value)); } catch { /* storage blocked */ }
}
/** Light/dark theme: sets the attribute on <html> and the browser bar colour. */
export function applyTheme(theme) {
  setPref('theme', theme);
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'light' ? '#f4f6fa' : '#0f1724';
}

/** t('Português', 'English') or t({pt, en}) or t([pt, en]) */
export function t(a, b) {
  if (a && typeof a === 'object') return Array.isArray(a) ? a[prefs.lang === 'en' ? 1 : 0] : a[prefs.lang] ?? a.pt;
  return prefs.lang === 'en' ? b : a;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const $ = (sel, root = document) => root.querySelector(sel);

/** Where a number comes from: 'ok' = read in the official or manufacturer document, 'pub' = third-party public guide, 'no' = not checked. */
export const mark = (level) => `<a class="src src-${level}" href="#/about">${{ ok: t('conferido', 'checked'), pub: t('fonte pública', 'public source'), no: t('não conferido', 'not checked') }[level]}</a>`;

/** One short line instead of a long disclaimer, with a link to what was and was not checked. */
export const caution = (pt, en) => `<p class="caution">⚠️ ${t(pt, en)} <a href="#/about">${t('Porquê?', 'Why?')}</a></p>`;

/** Segmented chip group. Clicking a chip calls the handler bound with onChips. */
export const chips = (name, options, selected) =>
  `<div class="chips" role="group" data-chips="${name}">${options
    .map(([v, label]) => `<button type="button" class="chip" data-v="${esc(v)}" aria-pressed="${String(v) === String(selected)}">${label}</button>`)
    .join('')}</div>`;

export function onChips(root, handler) {
  root.addEventListener('click', (ev) => {
    const btn = ev.target.closest('.chip');
    const group = btn?.closest('[data-chips]');
    if (group) handler(group.dataset.chips, btn.dataset.v);
  });
}

/** Number box; bindNumbers() keeps the chip group with the same name in step. */
export const numField = (id, label, value, attrs = 'min="0" step="any"') =>
  `<label class="field">${label} <input type="number" data-num="${id}" inputmode="decimal" ${attrs} value="${esc(value)}"></label>`;

export const THICKNESSES = [1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20];
/** Quick thickness buttons plus a box for any other value. */
export const thicknessInput = (id, value) =>
  chips(id, THICKNESSES.map((v) => [v, v]), value) + numField(id, t('Outra medida (mm)', 'Other value (mm)'), value, 'min="0.5" max="200" step="0.1"');

export function bindNumbers(root, handler) {
  root.addEventListener('input', (ev) => {
    const input = ev.target.closest('[data-num]');
    if (!input) return;
    const v = Number(input.value);
    root.querySelectorAll(`[data-chips="${input.dataset.num}"] .chip`).forEach((c) => c.setAttribute('aria-pressed', String(Number(c.dataset.v) === v)));
    handler(input.dataset.num, v);
  });
}

// ISO (EU) codes are always orange and AWS codes always blue, so the two systems are learnt apart.
const ISO_CODE = /(^|[^\p{L}\p{N}])(PA|PB|PC|PD|PE|PF|PG|PH|PJ|H-L045|J-L045)(?![\p{L}\p{N}-])/gu;
const AWS_CODE = /(^|[^\p{L}\p{N}])([1-6][GF]R?(?:\/[1-6][GF]R?)?(?:\s?[↑↓])?)(?![\p{L}\p{N}])/gu;
/** Wraps position codes found in already-escaped text. Never call it on markup that has attributes. */
export const colorize = (html) => String(html)
  .replace(ISO_CODE, '$1<span class="pos-iso">$2</span>')
  .replace(AWS_CODE, '$1<span class="pos-aws">$2</span>');

/** One position as a pair of badges: ISO then AWS. */
export const posBadges = (position, joint) => {
  const code = aws(position, joint);
  return `<span class="pos-iso">${position}</span>${code ? `<span class="pos-aws">${code}</span>` : ''}`;
};

export const posKey = () => `<p class="muted poskey"><span class="pos-iso">ISO · UE</span> <span class="pos-aws">AWS</span> ${t('— cada sistema tem sempre a sua cor.', '— each system always keeps its colour.')}</p>`;

export const handToggle = () => chips('hand', [['R', t('Destro', 'Right-handed')], ['L', t('Canhoto', 'Left-handed')]], prefs.hand);

export const dirLabel = (d) =>
  ({ LR: t('Esquerda → Direita', 'Left → Right'), RL: t('Direita → Esquerda', 'Right → Left'), UP: t('Baixo → Cima', 'Bottom → Top'), DN: t('Cima → Baixo', 'Top → Bottom') })[d] || '';

/** Illustration with a caption: joint type, position, direction and technique. */
export function jointFigure({ position, joint, direction, technique }, heading = '') {
  const type = jointFor(position, joint);
  const kind = { BW: t('Chapa topo a topo (BW)', 'Butt joint (BW)'), FW: t('Chapa em ângulo (FW)', 'Fillet joint (FW)'), PIPE: t('Tubo', 'Pipe') }[type];
  const way = !direction ? '' : direction === 'UP' || direction === 'DN' ? dirLabel(direction) : `${dirLabel(direction)} · ${technique === 'drag' ? t('puxar', 'drag') : t('empurrar', 'push')}`;
  const text = [heading, kind, posLabel(position, joint), way].filter(Boolean).join(' · ');
  let section = '';
  if (hasSection(position, joint)) {
    const name = sectionSeenFromAbove(position, joint) ? t('Corte visto de cima: ângulo da tocha', 'Cross-section seen from above: torch angle') : t('Corte: ângulo da tocha', 'Cross-section: torch angle');
    section = `${sectionSvg(position, joint, name).replace('class="sketch"', 'class="sketch section"')}<small>${name}</small>`;
  }
  return `<figure class="art">${jointSvg({ position, joint, direction, technique }, esc(text))}<figcaption>${colorize(esc(text))}</figcaption>${section}</figure>`;
}

/** Drag or push implied by a travel direction for the current hand. */
export const techniqueOf = (direction) => ((direction === 'LR') === (prefs.hand === 'R') ? 'drag' : 'push');
