// ISO 6947 ↔ AWS position equivalences. Tap a code to see its drawing.
import { t, esc, $, posKey } from '../core.js';
import { norm } from '../search.js';
import { jointSvg, pipePlateSvg } from '../svg.js';

const Q = { query: '', open: '' };
const CODES = ['1G', '2G', '3G', '4G', '5G', '6G', '1F', '2F', '3F', '4F'];

/** Drawing for one equivalence item: pipe-on-plate fillets have their own, the rest reuse the position drawings. */
export function figureFor(row, side, item) {
  const kind = item.on === 'plate' ? (side === 'butt' ? 'plate BW' : 'plate FW') : 'pipe';
  const name = `${row.iso} · ${item.code} — ${item.note ? t(item.note) : kind}`;
  const svg = item.pp
    ? pipePlateSvg(item.pp, name)
    : jointSvg({ position: row.iso, joint: side === 'butt' ? (item.on === 'pipe' ? 'PIPE' : 'BW') : 'FW', direction: null }, name);
  return `<figure class="art">${svg}<figcaption>${esc(name)}</figcaption></figure>`;
}

const searchable = (r) => norm([r.iso, t(r.name), ...[...r.butt, ...r.fillet].flatMap((i) => [i.code, t(i.note)])].join(' '));

export function equiv(el, db) {
  const data = db.equivalence;
  const route = (iso) => {
    const p = ['BW', 'FW', 'PIPE'].map((tab) => db.positions.find((x) => x.iso === iso && x.tab === tab)).find(Boolean);
    return p ? `#/positions/${p.tab}/${iso}` : '';
  };
  el.innerHTML = `<div id="e">
    ${posKey()}
    <p class="rule">${t('Cada posição europeia (ISO 6947) com o seu nome AWS. Escreva um código dos dois lados («PF», «3G», «5G») e toque num código para ver o desenho.', 'Each European position (ISO 6947) with its AWS name. Type a code from either side ("PF", "3G", "5G") and tap a code to see the drawing.')}</p>
    <input type="search" class="search" id="eq" value="${esc(Q.query)}" placeholder="${t('Buscar: PF, 3G, tubo, a descer…', 'Search: PF, 3G, pipe, downhill…')}" aria-label="${t('Buscar posição', 'Search position')}">
    <p class="chips" id="codes">${CODES.map((c) => `<button type="button" class="chip" data-code="${c}">${c}</button>`).join('')}</p>
    <div class="eqwrap"><table class="eq">
      <thead><tr><th>ISO<small>UE</small></th><th>${t('Topo (BW)', 'Butt (BW)')}<small>AWS · G</small></th><th>${t('Filete (FW)', 'Fillet (FW)')}<small>AWS · F</small></th></tr></thead>
      <tbody id="rows"></tbody></table></div>
    <p class="muted" id="none" hidden>${t('Nenhuma posição encontrada.', 'No position found.')}</p>
    <section class="card"><h2>${t('Como ler', 'How to read')}</h2>
      <dl>${data.legend.map((l) => `<div><dt><b>${esc(l.code)}</b></dt><dd>${esc(t(l))}</dd></div>`).join('')}</dl>
      <ul class="points">${data.notes.map((n) => `<li>${esc(t(n))}</li>`).join('')}</ul>
      <p class="muted">${esc(t(data.source))}</p>
    </section></div>`;

  const rows = $('#rows', el);
  const cell = (r, ri, side) => r[side].length
    ? r[side].map((i, ii) => {
      const key = `${ri}:${side}:${ii}`;
      return `<button type="button" class="eq-item" data-key="${key}" aria-expanded="${Q.open === key}"><b class="pos-aws">${esc(i.code)}</b> <small>${i.note ? esc(t(i.note)) : i.on === 'plate' ? t('chapa', 'plate') : t('tubo', 'pipe')}</small></button>`;
    }).join('')
    : '<span class="muted">—</span>';

  const show = () => {
    Q.query = $('#eq', el).value;
    const words = norm(Q.query).split(/\s+/).filter(Boolean);
    const list = data.rows.map((r, ri) => ({ r, ri })).filter(({ r }) => words.every((w) => searchable(r).includes(w)));
    rows.innerHTML = list.map(({ r, ri }) => {
      const link = route(r.iso);
      const [, side, ii] = Q.open.startsWith(`${ri}:`) ? Q.open.split(':') : [];
      const fig = side ? `<tr class="figrow"><td colspan="3">${figureFor(r, side, r[side][Number(ii)])}</td></tr>` : '';
      return `<tr><td>${link ? `<a href="${link}">` : ''}<span class="pos-iso">${esc(r.iso)}</span>${link ? '</a>' : ''}<small>${esc(t(r.name))}</small>${r.was ? `<small class="was">${esc(t(r.was))}</small>` : ''}</td><td>${cell(r, ri, 'butt')}</td><td>${cell(r, ri, 'fillet')}</td></tr>${fig}`;
    }).join('');
    $('#none', el).hidden = list.length > 0;
  };
  $('#eq', el).addEventListener('input', show);
  $('#codes', el).addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-code]');
    if (!b) return;
    $('#eq', el).value = b.dataset.code;
    Q.open = '';
    show();
  });
  rows.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-key]');
    if (!b) return;
    Q.open = Q.open === b.dataset.key ? '' : b.dataset.key;
    show();
    $('.figrow', el)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  show();
}
