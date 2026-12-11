// Acceptance criteria and defect guide.
import { t, $, chips, onChips } from '../core.js';
import { isoLimit, throat } from '../calc.js';
import { defectSvg } from '../svg.js';

const state = { joint: 'BW', thickness: 10, width: 12, root: 3, throat: 5 };

const field = (id, label) =>
  `<label class="field">${label} <input type="number" data-f="${id}" inputmode="decimal" min="0.5" max="200" step="0.5" value="${state[id]}"></label>`;

function table(db) {
  const { joint, thickness: th, width, root } = state;
  if (!(th > 0)) return `<p class="muted">${t('Indique a espessura.', 'Enter the thickness.')}</p>`;
  return db.criteria.items
    .filter((c) => c.joints.includes(joint))
    .map((c) => {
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
          .map(([lv, r]) => `<div><small>ISO ${lv}</small><b>${!r.permitted ? t('Não permitido', 'Not permitted') : `≤ ${r.value} mm`}</b>${r.short ? `<small>${t('só defeitos curtos', 'short only')}</small>` : ''}</div>`)
          .join('')}</div>
        ${c.isoNote ? `<p class="muted">${t(c.isoNote)}</p>` : ''}
        <p><b>AWS D1.1:</b> ${t(c.aws)}</p>
      </section>`;
    })
    .join('');
}

export function criteria(el, db, args, rerender) {
  const fw = state.joint === 'FW';
  el.innerHTML = `<div id="k">
    <p class="warn">⚠️ ${t(db.criteria.disclaimer)}</p>
    ${chips('joint', [['BW', 'BW — Butt Weld / Topo a Topo'], ['FW', 'FW — Fillet Weld / Ângulo']], state.joint)}
    ${field('thickness', t('Espessura t (mm)', 'Thickness t (mm)'))}
    ${field('width', t('Largura do cordão b (mm)', 'Weld width b (mm)'))}
    ${fw ? field('throat', t('Garganta a (mm)', 'Throat a (mm)')) : field('root', t('Largura da raiz (mm)', 'Root width (mm)'))}
    ${fw ? `<p class="rule" id="a"></p>` : ''}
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
  onChips($('#k', el), (name, v) => {
    state[name] = v;
    rerender();
  });
  refresh();
}

export function defects(el, db) {
  el.innerHTML = db.defects
    .map((d) => `<section class="card">
      <h3><span class="badge">${d.code === '—' ? t('Bancada', 'Bench') : d.code}</span> ${d.name.pt}<small>${d.name.en}</small></h3>
      ${defectSvg(d.draw, t(d.name))}
      <p>${t(d.desc)}</p>
      <p><b>${t('Causa', 'Cause')}:</b> ${t(d.cause)}</p>
      <p class="fix"><b>${t('Solução', 'Fix')}:</b> ${t(d.fix)}</p>
    </section>`)
    .join('');
}
