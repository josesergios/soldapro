// Standards library (built-in summaries plus the user's own) and the "grind or not" guide.
import { t, esc, $, chips, onChips, prefs, setPref } from '../core.js';
import { norm } from '../search.js';
import * as store from '../store.js';

const ORGS = ['ISO', 'EN', 'AWS', 'ASME', 'API', 'NR', 'NASA', 'Outra'];
const CATS = {
  base: ['Base e símbolos', 'Basics & symbols'], qualification: ['Qualificação', 'Qualification'], procedure: ['Procedimentos', 'Procedures'],
  quality: ['Qualidade e defeitos', 'Quality & defects'], inspection: ['Inspeção', 'Inspection'], consumables: ['Consumíveis', 'Consumables'],
  structures: ['Estruturas e empresa', 'Structures & company'], safety: ['Segurança', 'Safety'], pipe: ['Tubagem e pressão', 'Piping & pressure'],
};
const L = { query: '', org: 'all', cat: 'all', free: 'all' };

function sources(s) {
  const q = encodeURIComponent(s.code.replace(/^EN (?=ISO)/, '').split(' / ')[0]);
  const national = [['IPQ (Portugal)', 'https://www.ipq.pt'], ['ABNT (Brasil)', 'https://www.abntcatalogo.com.br']];
  return {
    ISO: [['ISO.org', `https://www.iso.org/search.html?q=${q}`], ...national],
    EN: [['CEN', 'https://www.cencenelec.eu'], ...national],
    AWS: [['AWS', 'https://pubs.aws.org']],
    ASME: [['ASME', 'https://www.asme.org/codes-standards']],
    API: [['API', 'https://www.api.org/products-and-services/standards']],
  }[s.org] || [];
}

const textOf = (s) => norm(`${s.code} ${s.org} ${s.title.pt} ${s.title.en} ${s.summary.pt} ${s.summary.en} ${s.points.pt.join(' ')} ${s.points.en.join(' ')} ${s.edition || ''}`);

/** Built-in standards the user chose to hide, plus the user's own. */
export const hiddenNorms = (db) => db.baseStandards.filter((s) => (prefs.hidden || []).includes(s.id));

function card(db, s) {
  return `<a class="result" href="#/norms/${s.id}"><span class="tag">${t(CATS[s.cat])}</span>${s.custom ? ` <span class="badge ok">${t('MINHA', 'MINE')}</span>` : ''}${db.docs?.has(s.id) ? ' <span class="badge ghost">📎 PDF</span>' : ''}${s.read ? ` <span class="badge ok">${t('NO APP', 'IN APP')}</span>` : s.free ? ` <span class="badge ${s.free.partial ? 'maybe' : 'ok'}">${s.free.partial ? t(s.free.partial) : t('GRÁTIS', 'FREE')}</span>` : ''}${s.edition ? ` <span class="badge ghost">${esc(s.edition)}</span>` : ''}<strong>${esc(s.code)} — ${esc(t(s.title))}</strong><small>${esc(t(s.summary))}</small></a>`;
}

function listView(el, db, rerender) {
  const hidden = hiddenNorms(db).length;
  el.innerHTML = `<div id="n">
    <a class="btn" href="#/norms/edit/new">+ ${t('Criar a minha norma', 'Add my own standard')}</a>
    <input type="search" class="search" id="nq" value="${esc(L.query)}" placeholder="${t('Buscar: 9606, filete, gás, EXC2…', 'Search: 9606, fillet, gas, EXC2…')}" aria-label="${t('Buscar normas', 'Search standards')}">
    ${chips('org', [['all', t('Todas', 'All')], ...ORGS.map((o) => [o, o])], L.org)}
    <details class="card filters" ${L.cat !== 'all' ? 'open' : ''}><summary>${t('Tema', 'Topic')}: ${L.cat === 'all' ? t('todos', 'all') : t(CATS[L.cat])}</summary>
      ${chips('cat', [['all', t('Todos', 'All')], ...Object.entries(CATS).map(([k, v]) => [k, t(v)])], L.cat)}</details>
    ${chips('free', [['all', t('Todas', 'All')], ['mine', t('Só as minhas', 'Mine only')], ['yes', t('Com texto grátis', 'Free full text')]], L.free)}
    <div id="list"></div>
    <a class="btn secondary" href="#/norms/hidden">${t('Escolher as normas a mostrar', 'Choose standards to show')}${hidden ? ` (${hidden} ${hidden === 1 ? t('escondida', 'hidden') : t('escondidas', 'hidden')})` : ''}</a>
    <a class="btn secondary" href="https://www.svets.se/kunskap-tjanster/standards-overview/" target="_blank" rel="noopener">${t('Quadro geral das normas de soldadura (SVETS) ↗', 'Overview chart of welding standards (SVETS) ↗')}</a>
    <p class="muted">${t(db.standardsNote)}</p></div>`;
  const show = () => {
    L.query = $('#nq', el).value;
    const words = norm(L.query).split(/\s+/).filter(Boolean);
    const found = db.standards.filter((s) => (L.org === 'all' || s.org === L.org) && (L.cat === 'all' || s.cat === L.cat)
      && (L.free === 'all' || (L.free === 'mine' ? s.custom : s.free && !s.free.partial)) && words.every((w) => textOf(s).includes(w)));
    $('#list', el).innerHTML = found.length ? found.map((s) => card(db, s)).join('') : `<p class="muted">${t('Nenhuma norma encontrada.', 'No standard found.')}</p>`;
  };
  $('#nq', el).addEventListener('input', show);
  onChips($('#n', el), (name, v) => {
    L[name] = v;
    rerender();
  });
  show();
}

function hiddenView(el, db, rerender) {
  const hidden = new Set(prefs.hidden || []);
  el.innerHTML = `<a class="btn secondary" href="#/norms">← ${t('Todas as normas', 'All standards')}</a>
    <h2>${t('Normas a mostrar', 'Standards to show')}</h2>
    <p class="muted">${t('Desmarque as que não usa: deixam de aparecer na lista e na busca. Pode voltar a marcar quando quiser.', 'Untick the ones you do not use: they leave the list and the search. Tick again any time.')}</p>
    <section class="card">${db.baseStandards.map((s) => `<label class="check"><input type="checkbox" data-show="${s.id}" ${hidden.has(s.id) ? '' : 'checked'}> <span><b>${esc(s.code)}</b> — ${esc(t(s.title))}</span></label>`).join('')}</section>`;
  el.addEventListener('change', (ev) => {
    const id = ev.target.dataset.show;
    if (!id) return;
    if (ev.target.checked) hidden.delete(id); else hidden.add(id);
    setPref('hidden', [...hidden]);
  });
}

const field = (name, label, value = '', attrs = '') => `<label class="field">${label} <input type="text" name="${name}" value="${esc(value)}" ${attrs}></label>`;
const area = (name, label, value = '', rows = 3) => `<label class="field">${label} <textarea name="${name}" rows="${rows}">${esc(value)}</textarea></label>`;
const select = (name, label, options, value) => `<label class="field">${label} <select name="${name}">${options.map(([v, text]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;

/** Create or edit the user's own standard; `from` is a built-in one to copy and edit. */
function formView(el, db, id) {
  const own = id !== 'new' ? db.standards.find((s) => s.id === id && s.custom) : null;
  const from = id.startsWith('copy-') ? db.baseStandards.find((s) => s.id === id.slice(5)) : null;
  const src = own || from;
  const v = (k) => (src ? (typeof src[k] === 'object' && src[k] && 'pt' in src[k] ? t(src[k]) : src[k] ?? '') : '');
  el.innerHTML = `<form class="card" id="nf">
    <h2>${own ? t('Editar a minha norma', 'Edit my standard') : from ? t('Criar a minha versão', 'Create my version') : t('Nova norma', 'New standard')}</h2>
    ${field('code', t('Código (ex.: EN ISO 5817)', 'Code (e.g. EN ISO 5817)'), v('code'), 'required maxlength="60"')}
    ${select('org', t('Organismo', 'Body'), ORGS.map((o) => [o, o]), src?.org || 'ISO')}
    ${select('cat', t('Tema', 'Topic'), Object.entries(CATS).map(([k, x]) => [k, t(x)]), src?.cat || 'base')}
    ${field('title', t('Título', 'Title'), v('title'), 'maxlength="200"')}
    ${field('edition', t('Edição que você usa (ex.: 2023)', 'Edition you use (e.g. 2023)'), src?.edition || '', 'maxlength="60"')}
    ${area('summary', t('Resumo', 'Summary'), v('summary'))}
    ${area('points', t('Pontos principais (um por linha)', 'Key points (one per line)'), src ? src.points[t('pt', 'en')].join('\n') : '', 6)}
    ${area('use', t('Quando precisa', 'When you need it'), v('use'), 2)}
    ${field('url', t('Endereço da fonte (https://…)', 'Source address (https://…)'), src?.url || src?.free?.url || '', 'inputmode="url" maxlength="500"')}
    ${from ? `<label class="check"><input type="checkbox" name="hide" checked> <span>${t('Esconder a norma original', 'Hide the original standard')}</span></label>` : ''}
    <p class="muted">${t('A data de hoje fica registada como «verificada em», para saber quando confirmou o conteúdo.', 'Today\'s date is saved as "checked on" so you know when you confirmed the content.')}</p>
    <p class="warn" id="err" hidden></p>
    <button class="btn">${t('Guardar', 'Save')}</button>
    <a class="btn secondary" href="#/norms${own ? `/${own.id}` : ''}">${t('Cancelar', 'Cancel')}</a>
  </form>`;
  $('#nf', el).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target.elements;
    try {
      const n = store.cleanNorm({
        id: own ? own.id : store.newId(), code: f.code.value, org: f.org.value, cat: f.cat.value, title: f.title.value, summary: f.summary.value,
        points: f.points.value, use: f.use.value, edition: f.edition.value, url: f.url.value, checked: new Date().toISOString().slice(0, 10),
      });
      await store.put('norms', n);
      if (from && f.hide?.checked) setPref('hidden', [...new Set([...(prefs.hidden || []), from.id])]);
      location.hash = `#/norms/${n.id}`;
    } catch {
      const err = $('#err', el);
      err.hidden = false;
      err.textContent = t('Não foi possível guardar.', 'Could not save.');
    }
  });
}

async function detailView(el, db, s, rerender) {
  let doc = null;
  try { doc = await store.get('docs', s.id); } catch { /* storage blocked */ }
  const url = doc ? URL.createObjectURL(doc.blob) : '';
  const own = s.custom;
  el.innerHTML = `
    <a class="btn secondary" href="#/norms">← ${t('Todas as normas', 'All standards')}</a>
    <section class="card">
      <p><span class="badge">${esc(s.org)}</span> <span class="tag">${t(CATS[s.cat])}</span> ${own ? `<span class="badge ok">${t('MINHA', 'MINE')}</span>` : ''}</p>
      <h2>${esc(s.code)}</h2>
      <h3>${esc(t(s.title))}</h3>
      ${s.edition ? `<p><b>${own ? t('Edição que uso', 'Edition I use') : t('Edição em vigor (pesquisa, não conferida)', 'Edition in force (searched, unchecked)')}:</b> ${esc(s.edition)}${s.checked ? ` · ${t('verificada em', 'checked on')} ${esc(s.checked)}` : ''}</p>` : ''}
      <p>${esc(t(s.summary))}</p>
      ${s.points[t('pt', 'en')].length ? `<h3>${t('Pontos principais', 'Key points')}</h3>
      <ul class="points">${s.points[t('pt', 'en')].map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      ${t(s.use) ? `<p class="rule"><b>${t('Quando precisa', 'When you need it')}:</b> ${esc(t(s.use))}</p>` : ''}
      ${s.app ? `<a class="btn secondary" href="${s.app}">${t('Abrir no app', 'Open in app')}</a>` : ''}
      ${s.url ? `<a class="btn secondary" href="${esc(s.url)}" target="_blank" rel="noopener">${t('Fonte', 'Source')} ↗</a>` : ''}
      ${own
        ? `<div class="row"><a class="btn secondary" href="#/norms/edit/${s.id}">${t('Editar', 'Edit')}</a><button type="button" class="btn secondary" id="del">${t('Apagar', 'Delete')}</button></div>`
        : `<p class="muted">${t('Este resumo é meu e não foi conferido com o texto oficial. Pode criar a sua versão ou esconder esta.', 'This summary is mine and not checked against the official text. You can create your own version or hide this one.')}</p>
           <div class="row"><a class="btn secondary" href="#/norms/edit/copy-${s.id}">${t('Criar a minha versão', 'Create my version')}</a><button type="button" class="btn secondary" id="hide">${t('Esconder', 'Hide')}</button></div>`}
    </section>
    <section class="card">
      <h2>${t('Ler a norma completa', 'Read the full standard')}</h2>
      ${s.read ? `<a class="btn" href="#/read/${s.id}">📖 ${t('Ler aqui no app (sem internet)', 'Read here (offline)')}</a>` : ''}
      ${s.free ? `<a class="btn ${s.read ? 'secondary' : ''}" href="${s.free.url}" target="_blank" rel="noopener">${s.free.partial ? t(s.free.partial) : t('Ler grátis', 'Read free')}: ${esc(s.free.label)} ↗</a>
      <p class="rule">${esc(t(s.free.note))}</p>` : `<p class="muted">${t('Esta norma é paga e protegida por direitos de autor: não encontrei texto completo gratuito e legal.', 'This standard is paid and copyrighted: I found no free legal full text.')}</p>`}
      ${['ISO', 'EN'].includes(s.org) ? `<p class="muted">${t('Em Portugal, o IPQ tem pontos de consulta gratuita de normas em instituições parceiras (por exemplo, a biblioteca do LNEC). Escolas de soldadura também costumam ter exemplares.', 'In Portugal, IPQ offers free consultation points at partner institutions (e.g. the LNEC library). Welding schools often hold copies too.')}</p>` : ''}
      ${sources(s).map(([name, href]) => `<a class="btn secondary" href="${href}" target="_blank" rel="noopener">${name} ↗</a>`).join('')}
      <h3>${t('A minha cópia (PDF)', 'My copy (PDF)')}</h3>
      ${doc
        ? `<a class="btn" href="#/readpdf/${s.id}">📖 ${t('Ler com busca e índice', 'Read with search and contents')}</a>
           <a class="btn secondary" href="${url}" target="_blank" rel="noopener">📄 ${t('Abrir o PDF original', 'Open the original PDF')} (${esc(doc.name)})</a>
           <button type="button" class="btn secondary" id="rmdoc">${t('Remover a cópia', 'Remove copy')}</button>`
        : `<label class="field">${t('Anexar o PDF que já tem', 'Attach the PDF you own')} <input type="file" id="pdf" accept="application/pdf,.pdf"></label>`}
      <p class="muted" id="msg">${t('Fica guardado só neste aparelho e funciona sem internet.', 'Stored only on this device and works offline.')}</p>
    </section>`;
  $('#pdf', el)?.addEventListener('change', async (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    try {
      await store.put('docs', { id: s.id, name: file.name.slice(0, 120), blob: file, added: Date.now() });
      db.docs.add(s.id);
      rerender();
    } catch {
      $('#msg', el).textContent = t('Não foi possível guardar o ficheiro (espaço livre?).', 'Could not store the file (free space?).');
    }
  });
  $('#rmdoc', el)?.addEventListener('click', async () => {
    if (!confirm(t('Remover a cópia deste aparelho?', 'Remove the copy from this device?'))) return;
    await store.remove('docs', s.id);
    db.docs.delete(s.id);
    rerender();
  });
  $('#hide', el)?.addEventListener('click', () => {
    setPref('hidden', [...new Set([...(prefs.hidden || []), s.id])]);
    location.hash = '#/norms';
  });
  $('#del', el)?.addEventListener('click', async () => {
    if (!confirm(t('Apagar esta norma definitivamente? O PDF anexado também.', 'Delete this standard for good? The attached PDF too.'))) return;
    await store.remove('norms', s.id);
    await store.remove('docs', s.id);
    db.docs.delete(s.id);
    location.hash = '#/norms';
  });
}

/** "Related standards" block: each links to its page, where a PDF can be attached. 📎 marks the ones already attached. */
export function relatedNorms(db, ids) {
  const list = ids.map((id) => db.standards.find((s) => s.id === id)).filter(Boolean);
  if (!list.length) return '';
  return `<section class="card refs"><h2>${t('Normas relacionadas', 'Related standards')}</h2>
    <p class="chips">${list.map((s) => `<a class="chip" href="#/norms/${s.id}">${db.docs?.has(s.id) ? '📎 ' : ''}${esc(s.code)}</a>`).join('')}</p>
    <p class="muted">${t('Toque numa norma para ler o resumo e anexar o seu PDF (📎 = já anexado).', 'Tap a standard to read the summary and attach your PDF (📎 = attached).')}</p></section>`;
}

export function library(el, db, [id, extra], rerender) {
  if (id === 'hidden') return hiddenView(el, db, rerender);
  if (id === 'edit') return formView(el, db, extra || 'new');
  const s = id && db.standards.find((x) => x.id === id);
  return s ? detailView(el, db, s, rerender) : listView(el, db, rerender);
}

// ---- Grind or not ----------------------------------------------------------
const VERDICT = { yes: [['SIM', 'YES'], 'ok'], no: [['NÃO', 'NO'], 'no'], depends: [['DEPENDE', 'DEPENDS'], 'maybe'] };
const G = { process: 'all' };

export function grind(el, db, args, rerender) {
  const words = norm(G.query || '').split(/\s+/).filter(Boolean);
  const items = db.grinding.items.filter((g) => (G.process === 'all' || !g.process || g.process.includes(G.process))
    && words.every((w) => norm(`${g.when.pt} ${g.why.pt} ${g.how.pt} ${g.tags || ''}`).includes(w)));
  el.innerHTML = `<div id="g">
    <p class="rule">${t('Regra geral: rebarbar sempre o que atrapalha a fusão (carepa, óxido, escória, crateras). Não rebarbar só por estética.', 'General rule: always grind what spoils fusion (scale, oxide, slag, craters). Do not grind just for looks.')}</p>
    <input type="search" class="search" id="gq" value="${esc(G.query || '')}" placeholder="${t('Buscar: carepa, galvanizado, raiz…', 'Search: mill scale, galvanised, root…')}" aria-label="${t('Buscar', 'Search')}">
    ${chips('process', [['all', t('Todos', 'All')], ...['111', '135', '136', '138', '141'].map((p) => [p, p])], G.process)}
    ${Object.entries(db.grinding.groups).map(([key, name]) => {
      const group = items.filter((g) => g.group === key);
      return group.length ? `<h2>${t(name)}</h2>${group.map((g) => `<section class="card">
        <h3><span class="badge ${VERDICT[g.verdict][1]}">${t(VERDICT[g.verdict][0])}</span> ${esc(t(g.when))}</h3>
        <p>${esc(t(g.why))}</p>
        <p class="fix"><b>${t('Como', 'How')}:</b> ${esc(t(g.how))}</p>
      </section>`).join('')}` : '';
    }).join('')}
    <p class="muted">${t('Se a WPS ou o desenho disserem outra coisa, eles mandam.', 'If the WPS or drawing say otherwise, they rule.')}</p></div>`;
  onChips($('#g', el), (name, v) => {
    G[name] = v;
    rerender();
  });
  // Typing re-renders the list; keep the cursor in the box.
  const box = $('#gq', el);
  box.addEventListener('input', () => { G.query = box.value; rerender(); });
  if (G.query) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
}
