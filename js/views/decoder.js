import { t, esc, $ } from '../core.js';
import { decode, LEGENDS } from '../decoder.js';

const PROCESS_NOTE = {
  '111': ['Elétrodo revestido — com escória: PUXA', 'Covered electrode — slag: DRAG'],
  '114': ['Tubular autoprotegido — com escória: PUXA', 'Self-shielded — slag: DRAG'],
  '135': ['Arame sólido — sem escória: EMPURRA', 'Solid wire — no slag: PUSH'],
  '136': ['Tubular com fluxo — com escória: PUXA', 'Flux cored — slag: DRAG'],
  '138': ['Metal Cored — sem escória: EMPURRA', 'Metal cored — no slag: PUSH'],
};

let last = '';

export function decoderView(el, db, [code]) {
  if (code) last = decodeURIComponent(code);
  el.innerHTML = `
    <label class="field">${t('Escreva o código do rótulo', 'Type the label code')}
      <input type="text" id="code" autocapitalize="characters" autocomplete="off" value="${esc(last)}" placeholder="E7018 H4R · T 46 2 P M21 1 H5"></label>
    <div id="out" aria-live="polite"></div>
    <h2>${t('O que significa cada letra e número', 'What each letter and number means')}</h2>
    ${LEGENDS.map((l) => `
      <details class="card preset legend">
        <summary><span class="badge ghost">${l.standard}</span><strong>${t(l.title)} — ${l.example}</strong></summary>
        <a class="btn secondary" href="#/decoder/${encodeURIComponent(l.example)}">${t('Decifrar', 'Decode')} ${l.example}</a>
        ${l.groups.map((group) => `<h3>${t(group.name)}</h3><table>${group.rows.map(([k, text]) => `<tr><td><span class="badge">${k}</span></td><td>${t(text)}</td></tr>`).join('')}</table>`).join('')}
      </details>`).join('')}
    <h2>${t('Como diferenciar', 'How to tell them apart')}</h2>
    ${db.families.map((f) => `
      <section class="card family">
        <span class="wire ${f.look}" aria-hidden="true"></span>
        <h3>${t(f.title)}</h3>
        <span class="badge ${f.slag ? '' : 'ok'}">${f.slag ? t('GERA ESCÓRIA', 'MAKES SLAG') : t('SEM ESCÓRIA', 'NO SLAG')}</span>
        <p>${t(f.text)}</p>
        <p>${f.examples.map((x) => `<a class="chip" href="#/decoder/${encodeURIComponent(x)}">${x}</a>`).join(' ')}</p>
      </section>`).join('')}
    <p class="muted">${t('A cor do fio é só uma pista: quem confirma é o rótulo.', 'Wire colour is only a hint: the label decides.')}</p>`;

  const input = $('#code', el);
  const show = () => {
    last = input.value;
    const r = decode(last);
    $('#out', el).innerHTML = !last.trim()
      ? ''
      : r
        ? `<section class="card result-card">
            <p><span class="badge">${r.process}</span> <span class="badge ghost">${r.standard}</span></p>
            <p class="rule">${t(PROCESS_NOTE[r.process])}</p>
            <ul class="parts">${r.fields.map((x) => `<li><span class="code">${esc(x.code)}</span><div><small>${t(x.label)}</small><b>${esc(t(x.value))}</b></div></li>`).join('')}</ul>
            ${r.alerts.map((a) => `<p class="warn">⚠️ ${t(a)}</p>`).join('')}
          </section>`
        : `<p class="warn">${t('Código não reconhecido. Suportados: EN ISO 2560-A, 17632-A, 14341-A; AWS A5.1, A5.18, A5.20.', 'Code not recognised. Supported: EN ISO 2560-A, 17632-A, 14341-A; AWS A5.1, A5.18, A5.20.')}</p>`;
  };
  input.addEventListener('input', show);
  show();
}
