// Offline reader for the official texts shipped in docs/, with contents and in-text search.
import { t, esc, $ } from '../core.js';
import { reflow, contents } from '../reflow.js';
import { norm } from '../search.js';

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
  const toc = contents(blocks);
  el.innerHTML = `
    <a class="btn secondary" href="#/norms/${std.id}">← ${esc(std.code)}</a>
    <div class="readbar">
      <input type="search" id="rq" placeholder="${t('Buscar neste texto…', 'Search this text…')}" aria-label="${t('Buscar neste texto', 'Search this text')}">
      <button type="button" class="icon-btn" id="prev" aria-label="${t('Anterior', 'Previous')}">▲</button>
      <button type="button" class="icon-btn" id="next" aria-label="${t('Seguinte', 'Next')}">▼</button>
      <small id="count" aria-live="polite"></small>
    </div>
    ${toc.length ? `<details class="card filters"><summary>${t('Índice', 'Contents')}</summary><ul class="list toc">${toc.map((h) => `<li><button type="button" data-go="${h.index}">${esc(h.text)}</button></li>`).join('')}</ul></details>` : ''}
    <a class="btn secondary" href="./docs/${std.read}.pdf" target="_blank" rel="noopener">📄 ${t('PDF original (com figuras e tabelas)', 'Original PDF (figures and tables)')}</a>
    <p class="muted">${t('Texto extraído do PDF oficial. Em tabelas e figuras, confira no original.', 'Text extracted from the official PDF. Check tables and figures in the original.')}</p>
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
