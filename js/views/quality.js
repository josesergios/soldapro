// Acceptance criteria and defect guide.
import { t, esc, $, chips, onChips, caution, mark } from '../core.js';
import * as store from '../store.js';
import { norm } from '../search.js';
import { isoLimit, throat } from '../calc.js';
import { defectSvg } from '../svg.js';

const state = { joint: 'BW', thickness: 10, width: 12, root: 3, throat: 5, query: '' };

const field = (id, label) =>
  `<label class="field">${label} <input type="number" data-f="${id}" inputmode="decimal" min="0.5" max="200" step="0.5" value="${state[id]}"></label>`;

/** Public sources cover t > 3 mm only; 504 B/C disagree and 402 C was not found. */
const isoMark = (code, level, t3) => (t3 <= 3 || (code === '504' && level !== 'D') || (code === '402' && level === 'C') ? 'no' : 'pub');

function table(db) {
  const { joint, thickness: th, width, root } = state;
  if (!(th > 0)) return `<p class="muted">${t('Indique a espessura.', 'Enter the thickness.')}</p>`;
  const words = norm(state.query).split(/\s+/).filter(Boolean);
  const found = db.criteria.items.filter((c) => {
    if (!c.joints.includes(joint)) return false;
    const tags = db.defects.find((d) => d.code === c.code)?.tags || '';
    const key = norm(`${c.code} ${c.name.pt} ${c.name.en} ${tags}`);
    return words.every((w) => key.includes(w));
  });
  if (!found.length) return `<p class="muted">${t('Nada encontrado.', 'Nothing found.')}</p>`;
  return found
    .map((c) => {
      const own = db.limits?.[c.code];
      const b = c.needs.includes('root') ? root : width;
      // Fillet porosity limits are based on the throat, not the plate thickness.
      const levels = ['B', 'C', 'D'].map((lv) => {
        const rules = c.iso[lv];
        let basis = th;
        if (c.code === '2017' && joint === 'FW') {
          const rule = rules.find((r) => r.maxT === undefined || th <= r.maxT);
          basis = state.throat;
          return [lv, isoLimit([{ ...rule, maxT: undefined }], basis, b)];
        }
        return [lv, isoLimit(rules, basis, b)];
      });
      return `<section class="card">
        <h3><span class="badge">${c.code}</span> ${c.name.pt} <small>${c.name.en}</small></h3>
        ${defectSvg(c.draw, t(c.name))}
        <div class="levels">${levels
          .map(([lv, r]) => {
            const app = !r.permitted ? t('Não permitido', 'Not permitted') : `≤ ${r.value} mm`;
            const mine = own?.[lv];
            return `<div><small>ISO ${lv}${mine ? ` · ${t('minha', 'mine')}` : ''}</small><b>${esc(mine || app)}</b>${mine ? '' : mark(isoMark(c.code, lv, th))}${mine ? `<small>${t('app (2014)', 'app (2014)')}: ${app}</small>` : r.short ? `<small>${t('só defeitos curtos', 'short only')}</small>` : ''}</div>`;
          })
          .join('')}</div>
        ${c.verify && !(own?.B && own?.C) ? `<p class="warn">⚠️ ${t(c.verify)}</p>` : ''}
        ${c.isoNote ? `<p class="muted">${t(c.isoNote)}</p>` : ''}
        <p><b>AWS D1.1:</b> ${own?.aws ? `${esc(own.aws)} <span class="badge ok">${t('MINHA', 'MINE')}</span>` : `${t(c.aws)} ${mark('no')}`}</p>
        ${own ? `<p class="muted">${own.edition ? `${t('Edição', 'Edition')}: ${esc(own.edition)} · ` : ''}${own.checked ? `${t('verificado em', 'checked on')} ${esc(own.checked)}` : t('sem data de verificação', 'no check date')}</p>` : ''}
        <a class="btn secondary" href="#/criteria/edit/${esc(c.code)}">${own ? t('Editar os meus limites', 'Edit my limits') : t('Pôr os limites da minha edição', 'Set limits from my edition')}</a>
      </section>`;
    })
    .join('');
}

function limitForm(el, db, code) {
  const c = db.criteria.items.find((x) => x.code === code);
  if (!c) { location.hash = '#/criteria'; return; }
  const own = db.limits?.[code] || {};
  el.innerHTML = `<form class="card" id="lf">
    <h2><span class="badge">${esc(c.code)}</span> ${esc(t(c.name))}</h2>
    <p class="muted">${t('Escreva os limites como estão na sua edição da norma (ex.: 0,5 mm, h ≤ 1 mm + 0,1 b). Se deixar em branco, o app usa o valor da edição de 2014.', 'Write the limits as printed in your edition of the standard (e.g. 0.5 mm, h ≤ 1 mm + 0.1 b). Left empty, the app uses its 2014 edition value.')}</p>
    <label class="field">${t('Edição que conferiu', 'Edition you checked')} <input type="text" name="edition" maxlength="40" placeholder="ISO 5817:2023" value="${esc(own.edition)}"></label>
    <label class="field">${t('Verificado em', 'Checked on')} <input type="date" name="checked" value="${esc(own.checked || new Date().toISOString().slice(0, 10))}"></label>
    ${['B', 'C', 'D'].map((lv) => `<label class="field">ISO 5817 — ${t('nível', 'level')} ${lv} <input type="text" name="${lv}" maxlength="80" value="${esc(own[lv])}"></label>`).join('')}
    <label class="field">AWS D1.1 <textarea name="aws" rows="3" maxlength="500">${esc(own.aws)}</textarea></label>
    <button class="btn">${t('Guardar', 'Save')}</button>
    ${db.limits?.[code] ? `<button type="button" class="btn secondary" id="reset">${t('Repor o valor do app', 'Restore app value')}</button>` : ''}
    <a class="btn secondary" href="#/criteria">${t('Cancelar', 'Cancel')}</a>
  </form>`;
  $('#lf', el).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target.elements;
    const limit = store.cleanLimit({ id: code, edition: f.edition.value, checked: f.checked.value, B: f.B.value, C: f.C.value, D: f.D.value, aws: f.aws.value });
    if (limit.B || limit.C || limit.D || limit.aws) await store.put('limits', limit);
    else await store.remove('limits', code);
    location.hash = '#/criteria';
  });
  $('#reset', el)?.addEventListener('click', async () => {
    if (!confirm(t('Repor os valores do app para este defeito?', 'Restore the app values for this defect?'))) return;
    await store.remove('limits', code);
    location.hash = '#/criteria';
  });
}

export function criteria(el, db, args, rerender) {
  if (args[0] === 'edit') return limitForm(el, db, args[1]);
  const fw = state.joint === 'FW';
  el.innerHTML = `<div id="k">
    ${caution('Resumo não conferido. Para aceitar ou rejeitar, vale a norma em vigor e a WPS.', 'Unchecked summary. To accept or reject, the current standard and the WPS rule.')}
    ${chips('joint', [['BW', 'BW — Butt Weld / Topo a Topo'], ['FW', 'FW — Fillet Weld / Ângulo']], state.joint)}
    ${field('thickness', t('Espessura t (mm)', 'Thickness t (mm)'))}
    ${field('width', t('Largura do cordão b (mm)', 'Weld width b (mm)'))}
    ${fw ? field('throat', t('Garganta a (mm)', 'Throat a (mm)')) : field('root', t('Largura da raiz (mm)', 'Root width (mm)'))}
    ${fw ? `<p class="rule" id="a"></p>` : ''}
    <input type="search" class="search" id="cq" value="${esc(state.query)}" placeholder="${t('Buscar defeito: 501, mordedura, poro…', 'Find a defect: 501, undercut, pore…')}" aria-label="${t('Buscar nos limites', 'Search the limits')}">
    <div id="out"></div>
    <p class="muted">${t('ISO 5817: B = mais exigente, C = intermédio, D = moderado. Códigos de defeito: ISO 6520-1.', 'ISO 5817: B = stringent, C = intermediate, D = moderate. Defect codes: ISO 6520-1.')}</p></div>`;
  const refresh = () => {
    $('#out', el).innerHTML = table(db);
    if (fw) {
      const a = throat(state.thickness);
      $('#a', el).textContent = t(`Regra de oficina: garganta ${a.min}–${a.max} mm`, `Shop rule: throat ${a.min}–${a.max} mm`);
    }
  };
  el.querySelectorAll('[data-f]').forEach((i) =>
    i.addEventListener('input', () => {
      state[i.dataset.f] = Number(i.value);
      refresh();
    }),
  );
  $('#cq', el).addEventListener('input', (ev) => {
    state.query = ev.target.value;
    refresh();
  });
  onChips($('#k', el), (name, v) => {
    state[name] = v;
    rerender();
  });
  refresh();
}

const D = { query: '', kind: 'all' };
export function defects(el, db, args, rerender) {
  el.innerHTML = `<div id="df">
    <input type="search" class="search" id="dq" value="${esc(D.query)}" placeholder="${t('Buscar: poros, respingos, mordedura…', 'Search: pores, spatter, undercut…')}" aria-label="${t('Buscar defeitos', 'Search defects')}">
    ${chips('kind', [['all', t('Todos', 'All')], ['bench', t('Na bancada', 'At the bench')], ['iso', 'ISO 6520']], D.kind)}
    <div id="list"></div></div>`;
  const show = () => {
    D.query = $('#dq', el).value;
    const words = norm(D.query).split(/\s+/).filter(Boolean);
    const found = db.defects.filter((d) => (D.kind === 'all' || (D.kind === 'bench' ? d.bench : d.code !== '—'))
      && words.every((w) => norm(`${d.code} ${d.name.pt} ${d.name.en} ${d.tags} ${d.desc.pt} ${d.cause.pt} ${d.fix.pt}`).includes(w)));
    $('#list', el).innerHTML = found.length ? cards(found) : `<p class="muted">${t('Nada encontrado.', 'Nothing found.')}</p>`;
  };
  $('#dq', el).addEventListener('input', show);
  onChips($('#df', el), (name, v) => { D[name] = v; rerender(); });
  show();
}

const cards = (list) => list
    .map((d) => `<section class="card">
      <h3><span class="badge">${d.code === '—' ? t('Bancada', 'Bench') : d.code}</span> ${d.name.pt}<small>${d.name.en}</small></h3>
      ${defectSvg(d.draw, t(d.name))}
      <p>${t(d.desc)}</p>
      <p><b>${t('Causa', 'Cause')}:</b> ${t(d.cause)}</p>
      <p class="fix"><b>${t('Solução', 'Fix')}:</b> ${t(d.fix)}</p>
    </section>`)
    .join('');
