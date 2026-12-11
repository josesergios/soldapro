// Offline reader with contents and in-text search, for the official texts shipped in docs/
// and for the PDFs the user attached to a standard.
import { t, esc, $ } from '../core.js';
import { reflow, contents } from '../reflow.js';
import { norm } from '../search.js';
import { extractText } from '../pdftext.js';
import * as store from '../store.js';

const cache = new Map();

/** Marks every match of `query` (accent-insensitive) inside the plain text. */
function highlight(text, query) {
  if (!query) return esc(text);
  // norm() can change length, so keep a map from normalised positions back to the original.
  let flat = '';
  const at = [];
  for (let i = 0; i < text.length; i++) {
    for (const ch of norm(text[i])) {
      flat += ch;
      at.push(i);
    }
  }
  let out = '';
  let done = 0;
  for (let i = flat.indexOf(query); i >= 0; i = flat.indexOf(query, i + query.length)) {
    const from = at[i];
    const to = at[i + query.length - 1] + 1;
    out += `${esc(text.slice(done, from))}<mark>${esc(text.slice(from, to))}</mark>`;
    done = to;
  }
  return out + esc(text.slice(done));
}

/** The reading screen itself: search bar, contents, original PDF link and the text. */
function readerUI(el, { backHref, backLabel, pdfHref, pdfLabel, blocks }) {
  const toc = contents(blocks);
  el.innerHTML = `
    <a class="btn secondary" href="${backHref}">← ${esc(backLabel)}</a>
    <div class="readbar">
      <input type="search" id="rq" placeholder="${t('Buscar neste texto…', 'Search this text…')}" aria-label="${t('Buscar neste texto', 'Search this text')}">
      <button type="button" class="icon-btn" id="prev" aria-label="${t('Anterior', 'Previous')}">▲</button>
      <button type="button" class="icon-btn" id="next" aria-label="${t('Seguinte', 'Next')}">▼</button>
      <small id="count" aria-live="polite"></small>
    </div>
    ${toc.length ? `<details class="card filters"><summary>${t('Índice', 'Contents')}</summary><ul class="list toc">${toc.map((h) => `<li><button type="button" data-go="${h.index}">${esc(h.text)}</button></li>`).join('')}</ul></details>` : ''}
    <a class="btn secondary" href="${pdfHref}" target="_blank" rel="noopener">📄 ${esc(pdfLabel)}</a>
    <p class="muted">${t('Texto extraído do PDF. Em tabelas e figuras, confira no original.', 'Text extracted from the PDF. Check tables and figures in the original.')}</p>
    <article id="doc" class="doc"></article>`;

  const doc = $('#doc', el);
  let marks = [];
  let current = -1;
  const paint = (query) => {
    doc.innerHTML = blocks.map((b, i) => {
      const body = highlight(b.text, query);
      return b.type === 'h' ? `<h3 data-i="${i}">${body}</h3>` : b.type === 'table' ? `<pre data-i="${i}">${body}</pre>` : `<p data-i="${i}">${body}</p>`;
    }).join('');
    marks = [...doc.querySelectorAll('mark')];
    current = -1;
    $('#count', el).textContent = query ? `${marks.length} ${t('resultado(s)', 'match(es)')}` : '';
  };
  const jump = (step) => {
    if (!marks.length) return;
    marks[current]?.classList.remove('on');
    current = (current + step + marks.length) % marks.length;
    marks[current].classList.add('on');
    marks[current].scrollIntoView({ block: 'center' });
    $('#count', el).textContent = `${current + 1} / ${marks.length}`;
  };
  let timer;
  $('#rq', el).addEventListener('input', (ev) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const q = norm(ev.target.value.trim());
      paint(q.length > 1 ? q : '');
    }, 250);
  });
  $('#rq', el).addEventListener('keydown', (ev) => ev.key === 'Enter' && jump(1));
  $('#next', el).addEventListener('click', () => jump(1));
  $('#prev', el).addEventListener('click', () => jump(-1));
  el.querySelector('.toc')?.addEventListener('click', (ev) => {
    const go = ev.target.closest('[data-go]');
    if (!go) return;
    go.closest('details').open = false;
    doc.querySelector(`[data-i="${go.dataset.go}"]`).scrollIntoView({ block: 'start' });
  });
  paint('');
}

/** Official texts shipped with the app. */
export async function reader(el, db, [id]) {
  const std = db.standards.find((s) => s.id === id && s.read);
  if (!std) {
    location.hash = '#/norms';
    return;
  }
  el.innerHTML = `<p class="muted">${t('A abrir o texto…', 'Opening the text…')}</p>`;
  let blocks = cache.get(std.read);
  if (!blocks) {
    try {
      const res = await fetch(`./docs/${std.read}.txt`);
      if (!res.ok) throw new Error(res.status);
      blocks = reflow(await res.text());
      cache.set(std.read, blocks);
    } catch {
      el.innerHTML = `<p class="warn">${t('Não foi possível abrir o texto. Ligue à internet uma vez para o guardar.', 'Could not open the text. Go online once to store it.')}</p>`;
      return;
    }
  }
  readerUI(el, { backHref: `#/norms/${std.id}`, backLabel: std.code, pdfHref: `./docs/${std.read}.pdf`, pdfLabel: t('PDF original (com figuras e tabelas)', 'Original PDF (figures and tables)'), blocks });
}

/** A PDF the user attached to a standard: text is extracted once with pdf.js and kept for next time. */
export async function readerAttached(el, db, [id]) {
  const std = db.standards.find((s) => s.id === id);
  let doc;
  try { doc = std && (await store.get('docs', id)); } catch { /* storage blocked */ }
  if (!doc) {
    location.hash = std ? `#/norms/${id}` : '#/norms';
    return;
  }
  const fail = (msg) => {
    el.innerHTML = `<a class="btn secondary" href="#/norms/${esc(id)}">← ${esc(std.code)}</a><p class="warn">${msg}</p>`;
  };
  if (doc.text === undefined) {
    el.innerHTML = `<p class="muted" id="prog" aria-live="polite">${t('A ler o PDF…', 'Reading the PDF…')}</p>`;
    try {
      const { text, pages } = await extractText(doc.blob, (n, total) => {
        const p = $('#prog', el);
        if (p) p.textContent = t(`A ler o PDF… página ${n} de ${total}`, `Reading the PDF… page ${n} of ${total}`);
      });
      doc.text = text;
      doc.pages = pages;
      await store.put('docs', doc);
    } catch {
      return fail(t('Não consegui ler este PDF (protegido por palavra-passe ou danificado). Abra-o pelo botão «Abrir» na norma.', 'Could not read this PDF (password protected or damaged). Open it with the "Open" button on the standard.'));
    }
  }
  if (!doc.text) {
    return fail(t('Este PDF é uma digitalização (imagens, sem texto), por isso não dá para buscar. Abra-o pelo botão «Abrir» na norma.', 'This PDF is a scan (images, no text), so it cannot be searched. Open it with the "Open" button on the standard.'));
  }
  const url = URL.createObjectURL(doc.blob);
  readerUI(el, { backHref: `#/norms/${id}`, backLabel: std.code, pdfHref: url, pdfLabel: `${t('Abrir o PDF', 'Open the PDF')} (${esc(doc.name)})`, blocks: reflow(doc.text) });
}
