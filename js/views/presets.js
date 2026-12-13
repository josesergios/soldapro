// Bench presets: built-in field data plus the user's own, with favourites.
import { t, esc, $, chips, onChips, prefs, setPref, handToggle, dirLabel, jointFigure, techniqueOf, posBadges, colorize, posKey } from '../core.js';
import { travel, mirror, aws, posLabel } from '../calc.js';
import { icon } from '../icons.js';
import * as store from '../store.js';
import { compress } from './tools.js';

const filter = { process: 'all', position: 'all' };
const PROCESSES = ['111', '135', '136', '138', '141'];
const POSITIONS = ['PA', 'PB', 'PC', 'PD', 'PE', 'PF', 'PH'];

export const isFav = (id) => (prefs.favs || []).includes(id);
const toggleFav = (id) => setPref('favs', isFav(id) ? prefs.favs.filter((x) => x !== id) : [...(prefs.favs || []), id]);

const grindTip = (p) =>
  p.process.some((x) => x === '111' || x === '136')
    ? t('Entre passes: picar e escovar toda a escória.', 'Between passes: chip and brush off all slag.')
    : p.process.includes('141')
      ? t('Entre passes: escova de inox; rebarbar só defeitos.', 'Between passes: stainless brush; grind defects only.')
      : t('Entre passes: escovar os silicatos; rebarbar só se o cordão ficar convexo.', 'Between passes: brush silicates; grind only if the bead is convex.');

const DETAILS = () => [
  ['machine', t('Máquina', 'Machine')], ['setup', t('Programa / ajustes', 'Programme / settings')], ['baseMaterial', t('Material de base', 'Base material')],
  ['filler', t('Fio / elétrodo (adição)', 'Filler wire / electrode')], ['gasType', t('Gás', 'Gas')], ['thickness', t('Espessura', 'Thickness')],
];
const details = (p) => {
  const rows = DETAILS().filter(([k]) => p[k]);
  return rows.length ? `<dl>${rows.map(([k, label]) => `<div><dt>${label}</dt><dd>${esc(p[k])}</dd></div>`).join('')}</dl>` : '';
};

export function presetCard(p, open) {
  const pos = p.position;
  const dir = mirror(p.direction, prefs.hand);
  const hybrid = p.process.length > 1;
  const figure = (direction, heading) => jointFigure({ position: pos, joint: p.joint, direction, technique: techniqueOf(direction) }, heading);
  const pictures = !pos ? ''
    : dir ? figure(dir)
    : p.process.map((proc) => figure(travel({ process: proc, position: pos, hand: prefs.hand }).direction, hybrid ? proc : '')).join('');
  const passes = p.passes
    .filter((s) => s.wfs || s.volts || s.amps || s.diameter || t(s.name))
    .map((s) => `<tr><td>${esc(t(s.name))}${s.process ? ` <span class="tag">${esc(s.process)}</span>` : ''}${s.diameter ? ` <span class="tag">Ø ${esc(s.diameter)}</span>` : ''}${s.note ? `<small>${esc(t(s.note))}</small>` : ''}</td>
      <td class="num">${[s.wfs && `<b>${esc(s.wfs)}</b> m/min`, s.volts && `<b>${esc(s.volts)}</b> V`, s.amps && `<b>${esc(s.amps)}</b> A`].filter(Boolean).join('<br>')}</td></tr>`)
    .join('');
  const fav = isFav(p.id);
  return `
    <details class="card preset" ${open ? 'open' : ''}>
      <summary>${fav ? '<span class="star">★</span>' : ''}<span class="badge">${esc(p.process.join('+'))}</span>${pos ? posBadges(pos, p.joint) : `<span class="badge ghost">${t('Geral', 'General')}</span>`}${p.joint ? `<span class="badge ghost">${p.joint}</span>` : ''}${p.custom ? `<span class="badge ok">${p.base ? t('Ajustado', 'Adjusted') : t('Meu', 'Mine')}</span>` : ''}<strong>${esc(t(p.title))}</strong></summary>
      ${details(p)}
      ${pictures}
      ${passes ? `<table>${passes}</table>` : ''}
      ${p.gasFlow ? `<p>${t('Gás', 'Gas')}: <b>${esc(p.gasFlow)} L/min</b></p>` : ''}
      ${p.technique ? `<p class="pre">${esc(t(p.technique))}</p>` : ''}
      ${dir ? `<p>➡️ ${t('Avanço anotado', 'Recorded travel')}: <b>${dirLabel(dir)}</b></p>` : ''}
      ${!dir && pos && !hybrid ? `<p>➡️ ${t('Sentido pela regra de ouro', 'Golden-rule travel')}: <b>${dirLabel(travel({ process: p.process[0], position: pos, hand: prefs.hand }).direction)}</b></p>` : ''}
      ${p.note ? `<p class="warn">${esc(t(p.note))}</p>` : ''}
      ${p.process.includes('111') && (!p.custom || p.base) ? '<p class="muted">CC+ · E42 4 B 42 H5 / E7018 H4 R</p>' : ''}
      <p class="rule">${grindTip(p)} <a href="#/grind">${t('Guia', 'Guide')}</a></p>
      ${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(t(p.title))}">` : ''}
      <div class="row">
        <button type="button" class="btn secondary fav" data-fav="${esc(p.id)}" aria-pressed="${fav}">${icon('star')} ${fav ? t('Favorito', 'Favourite') : t('Favoritar', 'Add favourite')}</button>
        <a class="btn secondary" href="#/presets/edit/${esc(p.id)}">${p.custom && !p.base ? t('Editar', 'Edit') : t('Ajustar', 'Adjust')}</a>
        ${p.base ? `<button type="button" class="btn secondary" data-reset="${esc(p.base)}">${t('Repor o original', 'Restore original')}</button>`
        : p.custom ? `<button type="button" class="btn secondary" data-del="${esc(p.id)}">${t('Apagar', 'Delete')}</button>`
        : `<button type="button" class="btn secondary" data-hide="${esc(p.id)}">${t('Esconder', 'Hide')}</button>`}
      </div>
    </details>`;
}

function bindCards(el, rerender) {
  el.addEventListener('click', async (ev) => {
    const fav = ev.target.closest('[data-fav]');
    const del = ev.target.closest('[data-del]');
    const hide = ev.target.closest('[data-hide]');
    const reset = ev.target.closest('[data-reset]');
    if (reset) {
      if (!confirm(t('Repor os valores originais? As suas alterações neste preset são apagadas.', 'Restore the original values? Your changes to this preset are deleted.'))) return;
      await store.remove('presets', `u-${reset.dataset.reset}`);
      rerender();
    } else if (hide) {
      setPref('hiddenPresets', [...new Set([...(prefs.hiddenPresets || []), hide.dataset.hide])]);
      location.hash = '#/presets';
      rerender();
    } else if (fav) {
      toggleFav(fav.dataset.fav);
      rerender();
    } else if (del && confirm(t('Apagar este preset?', 'Delete this preset?'))) {
      await store.remove('presets', del.dataset.del);
      setPref('favs', (prefs.favs || []).filter((x) => x !== del.dataset.del));
      location.hash = '#/presets';
    }
  });
}

function list(el, db, rerender) {
  const all = db.allPresets;
  const shown = all
    .filter((p) => (filter.process === 'all' || p.process.includes(filter.process)) && (filter.position === 'all' || p.position === filter.position || p.position === null))
    .sort((a, b) => isFav(b.id) - isFav(a.id));
  const label = [filter.process === 'all' ? t('todos os processos', 'all processes') : filter.process, filter.position === 'all' ? t('todas as posições', 'all positions') : posLabel(filter.position)].join(' · ');
  el.innerHTML = `<div id="p">
    ${posKey()}
    <a class="btn" href="#/presets/edit/new">+ ${t('Anotar a minha parametrização', 'Save my own settings')}</a>
    <details class="card filters"><summary>${t('Filtro', 'Filter')}: ${colorize(esc(label))}</summary>
      ${chips('process', [['all', t('Todos', 'All')], ...PROCESSES.map((p) => [p, p])], filter.process)}
      ${chips('position', [['all', t('Todas', 'All')], ...POSITIONS.map((p) => [p, `${p}<small class="aws">${aws(p)}</small>`])], filter.position)}
    </details>
    ${handToggle()}
    ${shown.length ? shown.map((p) => presetCard(p, false)).join('') : `<p class="muted">${t('Sem preset para este filtro.', 'No preset for this filter.')}</p>`}
    ${db.hiddenPresets.length ? `<a class="btn secondary" href="#/presets/hidden">${t('Presets escondidos', 'Hidden presets')} (${db.hiddenPresets.length})</a>` : ''}
    <p class="muted">${t('Valores testados em bancada. Cada máquina responde de forma diferente: ajuste num retalho primeiro.', 'Bench-tested values. Every machine differs: set up on scrap first.')}</p></div>`;
  onChips($('#p', el), (name, v) => {
    if (name === 'hand') setPref('hand', v);
    else filter[name] = v;
    rerender();
  });
  bindCards(el, rerender);
}

const passRow = (s = {}, i = '') => `<div class="pass" data-i="${i}">
  ${s.process ? `<span class="tag">${esc(s.process)}</span>` : ''}<input name="pname" maxlength="100" placeholder="${t('Passe (ex.: Raiz)', 'Pass (e.g. Root)')}" value="${esc(s.name ? t(s.name) : '')}" aria-label="${t('Nome do passe', 'Pass name')}">
  <button type="button" class="icon-btn" data-rm aria-label="${t('Remover passe', 'Remove pass')}">✕</button>
  <div class="row4">${[['wfs', 'm/min'], ['volts', 'V'], ['amps', 'A'], ['diameter', 'Ø mm']]
    .map(([k, ph]) => `<input name="${k}" maxlength="20" placeholder="${ph}" value="${esc(s[k])}" aria-label="${ph}">`).join('')}</div>
  ${s.note ? `<input name="pnote" maxlength="300" value="${esc(t(s.note))}" aria-label="${t('Observação do passe', 'Pass remark')}">` : ''}
</div>`;

async function form(el, db, id) {
  // A built-in preset is adjusted in place: the change is saved apart, so the original can be restored.
  const original = db.presets.find((p) => p.id === id);
  const editing = id === 'new' ? null : db.custom.find((p) => (original ? p.base === id : p.id === id));
  const src = editing || original;
  const hybrid = src?.process.length > 1;
  const draft = { process: src?.process[0] || '135', joint: src?.joint || '', position: src?.position || '', direction: src?.direction || '' };
  const backId = original ? id : editing?.id;
  el.innerHTML = `<form class="card" id="pf">
    <h2>${original ? t('Ajustar preset', 'Adjust preset') : editing ? t('Editar preset', 'Edit preset') : t('Anotar parametrização', 'Save settings')}</h2>${original ? `<p class="muted">${t('O original fica guardado: pode repô-lo quando quiser.', 'The original is kept: you can restore it at any time.')}</p>` : ''}
    <h3>${t('Processo', 'Process')}</h3>${hybrid ? `<p>${esc(src.process.join('+'))}</p>` : chips('process', [...PROCESSES, '131'].map((p) => [p, p]), draft.process)}
    <h3>${t('Junta', 'Joint')}</h3>${chips('joint', [['', t('Nenhuma', 'None')], ['BW', 'BW'], ['FW', 'FW']], draft.joint)}
    <h3>${t('Posição', 'Position')}</h3>${chips('position', [['', t('Geral', 'General')], ...POSITIONS.map((p) => [p, `${p}<small class="aws">${aws(p)}</small>`])], draft.position)}
    <h3>${t('Sentido', 'Travel')}</h3>${chips('direction', [['', t('Pela regra', 'By the rule')], ...['LR', 'RL', 'UP', 'DN'].map((d) => [d, dirLabel(d)])], draft.direction)}
    <label class="field">${t('Título', 'Title')} <input type="text" name="title" required maxlength="200" value="${esc(src ? t(src.title) : '')}" placeholder="${t('Ex.: Estrutura 8 mm obra X', 'E.g. 8 mm frame job X')}"></label>
    ${[['machine', t('Máquina (marca e modelo)', 'Machine (brand and model)'), t('Ex.: ESAB Aristo 500', 'E.g. ESAB Aristo 500'), 120],
      ['baseMaterial', t('Material de base', 'Base material'), 'S355 · 304L · 5083', 120],
      ['thickness', t('Espessura (mm)', 'Thickness (mm)'), '10', 30],
      ['filler', t('Fio ou elétrodo (marca / classificação)', 'Filler wire or electrode'), 'G4Si1 · E 42 4 B 42 H5', 120],
      ['gasType', t('Gás', 'Gas'), 'Ar + CO₂ (M21)', 60]]
      .map(([k, label, hint, max]) => `<label class="field">${label} <input type="text" name="${k}" maxlength="${max}" placeholder="${esc(hint)}" value="${esc(src?.[k])}"></label>`).join('')}
    <label class="field">${t('Programa e ajustes da máquina', 'Machine programme and settings')} <textarea name="setup" rows="2" maxlength="500" placeholder="${t('Ex.: sinérgico 3, indutância +2, pulsado', 'E.g. synergic 3, inductance +2, pulse')}">${esc(src?.setup)}</textarea></label>
    <label class="field">${t('Gás (L/min)', 'Gas (L/min)')} <input type="text" name="gas" maxlength="20" inputmode="decimal" value="${esc(src?.gasFlow)}"></label>
    <h3>${t('Passes', 'Passes')}</h3>
    <div id="passes">${src?.passes?.length ? src.passes.map(passRow).join('') : passRow()}</div>
    <button type="button" class="btn secondary" id="addp">+ ${t('Passe', 'Pass')}</button>
    <label class="field">${t('Técnica e observações', 'Technique and remarks')} <textarea name="tech" rows="3" maxlength="2000">${esc(src?.technique ? t(src.technique) : '')}</textarea></label>
    ${src?.note ? `<label class="field">${t('Aviso em destaque', 'Highlighted warning')} <textarea name="note" rows="2" maxlength="500">${esc(t(src.note))}</textarea></label>` : ''}
    <label class="field">${t('Foto do cordão', 'Bead photo')} <input type="file" name="photo" accept="image/*"></label>
    ${editing?.photo ? `<label class="check"><input type="checkbox" name="nophoto"> <span>${t('Remover foto atual', 'Remove current photo')}</span></label>` : ''}
    <p class="warn" id="err" hidden></p>
    <button class="btn">${t('Guardar', 'Save')}</button>
    <a class="btn secondary" href="#/presets${backId ? `/${esc(backId)}` : ''}">${t('Cancelar', 'Cancel')}</a>
  </form>`;
  const f = $('#pf', el);
  // Chips here only mark the choice, so typed text is never lost to a re-render.
  onChips(f, (name, v) => {
    draft[name] = v;
    f.querySelectorAll(`[data-chips="${name}"] .chip`).forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.v === v)));
  });
  $('#addp', el).addEventListener('click', () => $('#passes', el).insertAdjacentHTML('beforeend', passRow()));
  $('#passes', el).addEventListener('click', (ev) => ev.target.closest('[data-rm]')?.closest('.pass').remove());
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const both = (s) => (s.trim() ? { pt: s.trim(), en: s.trim() } : undefined);
      // Untouched texts keep their two languages.
      const keep = (old, s) => (old && s.trim() === t(old) ? old : both(s));
      const passes = [...f.querySelectorAll('.pass')].map((row) => {
        const old = row.dataset.i ? src.passes[row.dataset.i] : undefined;
        const v = (n) => row.querySelector(`[name="${n}"]`)?.value.trim() || '';
        return { name: keep(old?.name, v('pname')) || { pt: '', en: '' }, process: old?.process, note: keep(old?.note, v('pnote')), wfs: v('wfs'), volts: v('volts'), amps: v('amps'), diameter: v('diameter') };
      }).filter((s) => s.name.pt || s.wfs || s.volts || s.amps || s.diameter);
      const file = f.elements.photo.files[0];
      let photo = f.elements.nophoto?.checked ? null : editing?.photo || null;
      if (file) photo = await compress(file);
      const preset = store.cleanPreset({
        id: original ? id : editing?.id || store.newId(), base: original ? id : null,
        process: hybrid ? src.process : [draft.process], joint: draft.joint, position: draft.position, direction: draft.direction,
        title: keep(src?.title, f.elements.title.value), technique: keep(src?.technique, f.elements.tech.value),
        note: keep(src?.note, f.elements.namedItem('note')?.value || ''), gasFlow: f.elements.gas.value.trim(), passes, photo,
        ...Object.fromEntries(['machine', 'setup', 'baseMaterial', 'filler', 'gasType', 'thickness'].map((k) => [k, f.elements.namedItem(k).value.trim()])),
      });
      await store.put('presets', preset);
      location.hash = `#/presets/${original ? id : preset.id}`;
    } catch {
      const err = $('#err', el);
      err.hidden = false;
      err.textContent = t('Não foi possível guardar. Verifique a foto e o espaço livre.', 'Could not save. Check the photo and free space.');
    }
  });
}

function hiddenList(el, db, rerender) {
  el.innerHTML = `<a class="btn secondary" href="#/presets">← ${t('Todos os presets', 'All presets')}</a>
    <h2>${t('Presets escondidos', 'Hidden presets')}</h2>
    ${db.hiddenPresets.length ? db.hiddenPresets.map((p) => `<div class="card"><strong>${esc(p.process.join('+'))}</strong> — ${esc(t(p.title))}<button type="button" class="btn secondary" data-restore="${esc(p.id)}">${t('Mostrar outra vez', 'Show again')}</button></div>`).join('') : `<p class="muted">${t('Nenhum preset escondido.', 'No hidden presets.')}</p>`}`;
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-restore]');
    if (!b) return;
    setPref('hiddenPresets', (prefs.hiddenPresets || []).filter((x) => x !== b.dataset.restore));
    rerender();
  });
}

export async function presets(el, db, [id, editId], rerender) {
  if (id === 'edit') return form(el, db, editId);
  if (id === 'hidden') return hiddenList(el, db, rerender);
  const one = id && db.allPresets.find((p) => p.id === id);
  if (!one) return list(el, db, rerender);
  el.innerHTML = `<a class="btn secondary" href="#/presets">← ${t('Ver todos os presets', 'All presets')}</a><div id="h">${handToggle()}</div>${presetCard(one, true)}`;
  onChips($('#h', el), (name, v) => {
    setPref('hand', v);
    rerender();
  });
  bindCards(el, rerender);
}
