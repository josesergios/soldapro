// Heat input, glossary, notes.
import { t, esc, $, chips, onChips, colorize, mark, setPref, prefs } from '../core.js';
import { heatInput, travelSpeed, HEAT_K, round } from '../calc.js';
import { norm } from '../search.js';
import * as store from '../store.js';
import * as cloud from '../cloud.js';

// ---- Heat input -----------------------------------------------------------
const hi = { process: '135', volts: 23, amps: 200, length: 100, seconds: 20 };
let started = null;
let ticker = null;

export function stopTicker() {
  clearInterval(ticker);
  ticker = null;
}

export function heat(el, db, args, rerender) {
  const num = (id, label) => `<label class="field">${label} <input type="number" data-f="${id}" inputmode="decimal" min="0" step="any" value="${hi[id]}"></label>`;
  el.innerHTML = `<div id="h">
    ${chips('process', Object.keys(HEAT_K).map((p) => [p, p]), hi.process)}
    ${num('volts', t('Tensão V', 'Voltage V'))}
    ${num('amps', t('Corrente A', 'Current A'))}
    ${num('length', t('Comprimento do trecho (mm)', 'Measured length (mm)'))}
    ${num('seconds', t('Tempo (s)', 'Time (s)'))}
    <button type="button" class="btn" id="timer"></button>
    <section class="card result-card" aria-live="polite"><p class="big" id="hi"></p><p id="speed"></p></section>
    <p class="muted">HI = (V × I × 60 × k) / (1000 × v) · k = ${HEAT_K[hi.process]} (EN 1011-1) ${mark(['111', '135'].includes(hi.process) ? 'pub' : 'no')} · v mm/min</p></div>`;

  const timer = $('#timer', el);
  const seconds = $('[data-f="seconds"]', el);
  const refresh = () => {
    const speed = travelSpeed(hi.length, hi.seconds);
    const value = heatInput({ volts: hi.volts, amps: hi.amps, speed, k: HEAT_K[hi.process] });
    $('#hi', el).textContent = value ? `${value.toFixed(2)} kJ/mm` : '—';
    $('#speed', el).textContent = speed ? `v = ${round(speed, 0)} mm/min` : '';
  };
  const elapsed = () => round((Date.now() - started) / 1000, 1);
  const paint = () => {
    timer.textContent = started ? `⏹ ${t('Parar', 'Stop')} — ${elapsed().toFixed(1)} s` : `⏱ ${t('Iniciar cronómetro', 'Start stopwatch')}`;
  };
  const run = () => {
    stopTicker();
    ticker = setInterval(paint, 100);
  };
  timer.addEventListener('click', () => {
    if (started) {
      hi.seconds = elapsed();
      seconds.value = hi.seconds;
      started = null;
      stopTicker();
      refresh();
    } else {
      started = Date.now();
      run();
    }
    paint();
  });
  el.querySelectorAll('[data-f]').forEach((i) =>
    i.addEventListener('input', () => {
      hi[i.dataset.f] = Number(i.value);
      refresh();
    }),
  );
  onChips($('#h', el), (name, v) => {
    hi[name] = v;
    rerender();
  });
  if (started) run();
  paint();
  refresh();
}

// ---- Glossary -------------------------------------------------------------
let letter = 'all';
const firstLetter = (x) => norm(x.abbr !== '—' ? x.abbr : x.pt).replace(/[^a-z0-9]/g, '').charAt(0).toUpperCase();

export function glossary(el, db, [q], rerender) {
  const letters = [...new Set(db.terms.map(firstLetter))].filter(Boolean).sort();
  el.innerHTML = `<div id="gl"><input type="search" class="search" id="g" value="${esc(q ? decodeURIComponent(q) : '')}" placeholder="PT / EN / ${t('Sigla', 'Abbreviation')}" aria-label="${t('Buscar no glossário', 'Search glossary')}">
    <details class="card filters" ${letter !== 'all' ? 'open' : ''}><summary>${t('Letra', 'Letter')}: ${letter === 'all' ? t('todas', 'all') : letter}</summary>
      ${chips('letter', [['all', t('Todas', 'All')], ...letters.map((l) => [l, l])], letter)}</details>
    <ul class="list" id="out"></ul></div>`;
  onChips($('#gl', el), (name, v) => { letter = v; rerender(); });
  const input = $('#g', el);
  const show = () => {
    const query = norm(input.value);
    const found = db.terms.filter((x) => (letter === 'all' || firstLetter(x) === letter) && norm(`${x.abbr} ${x.en} ${x.pt}`).includes(query));
    $('#out', el).innerHTML = found.length
      ? found.map((x) => `<li><span class="badge ghost">${x.abbr}</span> <b>${x.en}</b><br>${colorize(esc(x.pt))}</li>`).join('')
      : `<li class="muted">${t('Nada encontrado.', 'Nothing found.')}</li>`;
  };
  input.addEventListener('input', show);
  show();
}

// ---- Notes ----------------------------------------------------------------
/** Shrinks a photo so notes stay light in storage and backups. */
export async function compress(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.75);
}

// ---- Backup and data: manual file and the automatic copy to the user's own Backblaze -------------
let notice = null; // [text, ok] shown once after the screen redraws

/** The upload error in words a welder can act on. */
const reason = (err) => /40[13]/.test(err) ? t('a chave não tem permissão (confira a chave)', 'the key has no permission (check the key)')
  : /fetch|network|load/i.test(err) ? t('sem ligação ao Backblaze (internet ou regra CORS)', 'cannot reach Backblaze (internet or CORS rule)')
  : err;

const when = (ms) => new Date(ms).toLocaleString(prefs.lang === 'en' ? 'en-GB' : 'pt-PT', { dateStyle: 'short', timeStyle: 'short' });

/** One line about the automatic backup, for this screen and for "More". */
export function cloudStatus() {
  if (!prefs.cloud) return t('Backup automático desligado', 'Automatic backup off');
  if (prefs.cloudError) return `⚠️ ${t('O último envio falhou', 'The last upload failed')}`;
  return prefs.cloudAt ? `✔ ${t('Último envio', 'Last upload')}: ${when(prefs.cloudAt)}` : t('Ligado, ainda sem envio', 'Connected, nothing sent yet');
}

function cloudCard() {
  const cfg = prefs.cloud;
  const [text, ok] = notice || [];
  notice = null;
  const body = cfg
    ? `<p>${t('Bucket', 'Bucket')}: <b>${esc(cfg.bucket)}</b></p>
      ${text ? '' : `<p class="${prefs.cloudError ? 'warn' : 'ok-line'}">${esc(cloudStatus())}${prefs.cloudError ? `: ${esc(reason(prefs.cloudError))}` : ''}</p>`}
      <p class="muted">${t('Envia sozinho depois de cada alteração, quando há internet.', 'Uploads by itself after each change, when online.')}</p>
      <button type="button" class="btn" id="send">${t('Enviar agora', 'Upload now')}</button>
      <div class="row"><button type="button" class="btn secondary" id="restore">${t('Restaurar', 'Restore')}</button>
      <button type="button" class="btn secondary" id="off">${t('Desligar', 'Disconnect')}</button></div>`
    : `<p class="muted">${t('Envia uma cópia para o seu Backblaze depois de cada alteração, quando há internet. As chaves ficam só neste aparelho.', 'Sends a copy to your Backblaze after each change, when online. The keys stay on this device.')}</p>
      <form id="cloud">
        ${[['endpoint', 'Endpoint', 's3.eu-central-003.backblazeb2.com', 'text'], ['bucket', 'Bucket', '', 'text'], ['keyId', 'keyID', '', 'text'], ['appKey', 'applicationKey', '', 'password']]
          .map(([name, label, hint, type]) => `<label class="field">${label} <input type="${type}" name="${name}" required maxlength="200" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${hint}"></label>`).join('')}
        <button type="button" class="btn secondary" id="showkey" aria-pressed="false">${t('Mostrar a chave', 'Show the key')}</button>
        <button class="btn">${t('Ligar', 'Connect')}</button>
      </form>`;
  return `<section class="card"><h2>${t('Backup automático (Backblaze)', 'Automatic backup (Backblaze)')}</h2>
    <p id="cloudmsg" class="${ok ? 'done' : 'warn'}" role="status" ${text ? '' : 'hidden'}>${esc(text || '')}</p>${body}</section>`;
}

function bindCloud(el, rerender) {
  const say = (text, ok = false) => { const m = $('#cloudmsg', el); m.hidden = !text; m.className = ok ? 'done' : 'warn'; m.textContent = text; };
  const after = (text, ok) => { notice = [text, ok]; rerender(); };
  const failed = () => say(t('Não foi possível ligar. Confirme os quatro campos, a regra CORS do bucket e a internet.', 'Could not connect. Check the four fields, the bucket CORS rule and your connection.'));
  // Lets the user check what was typed: only on this screen, only while they press the button.
  $('#showkey', el)?.addEventListener('click', (ev) => {
    const field = $('#cloud', el).elements.appKey;
    const show = field.type === 'password';
    field.type = show ? 'text' : 'password';
    ev.currentTarget.setAttribute('aria-pressed', String(show));
    ev.currentTarget.textContent = show ? t('Esconder a chave', 'Hide the key') : t('Mostrar a chave', 'Show the key');
  });
  $('#cloud', el)?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target.elements;
    const cfg = cloud.parseConfig({ endpoint: f.endpoint.value, bucket: f.bucket.value, keyId: f.keyId.value, appKey: f.appKey.value });
    if (!cfg) return say(t('Confirme o endpoint (s3.…backblazeb2.com) e o nome do bucket.', 'Check the endpoint (s3.…backblazeb2.com) and the bucket name.'));
    say(t('A ligar…', 'Connecting…'), true);
    try {
      await cloud.connect(cfg);
      after(prefs.cloudError ? t('Ligado, mas o primeiro envio falhou.', 'Connected, but the first upload failed.') : t('Ligado. Primeira cópia enviada.', 'Connected. First copy uploaded.'), !prefs.cloudError);
    } catch { failed(); }
  });
  $('#send', el)?.addEventListener('click', async (ev) => {
    if (!navigator.onLine) return say(t('Sem internet. A cópia segue sozinha quando a ligação voltar.', 'Offline. The copy goes by itself when you are back online.'));
    ev.currentTarget.disabled = true;
    say(t('A enviar…', 'Uploading…'), true);
    cloud.changed();
    await cloud.flush();
    after(prefs.cloudError ? `${t('Não foi enviado', 'Not uploaded')}: ${reason(prefs.cloudError)}.` : `${t('Enviado com sucesso às', 'Uploaded at')} ${new Date(prefs.cloudAt).toLocaleTimeString(prefs.lang === 'en' ? 'en-GB' : 'pt-PT', { timeStyle: 'short' })}.`, !prefs.cloudError);
  });
  $('#restore', el)?.addEventListener('click', async () => {
    if (!confirm(t('Trazer o backup do Backblaze? O que é mais recente neste aparelho fica como está.', 'Bring in the Backblaze backup? Anything newer on this device is kept.'))) return;
    say(t('A restaurar…', 'Restoring…'), true);
    try {
      const saved = await cloud.download(prefs.cloud);
      if (!saved) return say(t('Ainda não há backup no bucket.', 'There is no backup in the bucket yet.'));
      const count = await store.importJson(saved, { keepNewer: true });
      after(t(`Restaurado: ${count} itens atualizados.`, `Restored: ${count} items updated.`), true);
    } catch { failed(); }
  });
  $('#off', el)?.addEventListener('click', () => {
    if (!confirm(t('Desligar o backup automático e esquecer as chaves neste aparelho?', 'Disconnect and forget the keys on this device?'))) return;
    cloud.disconnect();
    after(t('Backup automático desligado.', 'Automatic backup off.'), true);
  });
}

export function backup(el, db, args, rerender) {
  el.innerHTML = `
    ${cloudCard()}
    <section class="card">
      <h2>${t('Cópia num ficheiro', 'Copy to a file')}</h2>
      <p class="muted">${t('Inclui notas, qualificações, presets, normas próprias, obras, registos e limites (não inclui os PDF anexados).', 'Includes notes, qualifications, presets, own standards, jobs, logs and limits (attached PDFs are not included).')}</p>
      <button type="button" class="btn" id="export">${t('Exportar JSON', 'Export JSON')}</button>
      <label class="field">${t('Importar JSON', 'Import JSON')} <input type="file" id="import" accept="application/json,.json"></label>
      <p id="msg" role="status"></p>
    </section>
    <section class="card">
      <h2>${t('Proteção neste aparelho', 'Device storage protection')}</h2>
      <p id="persist-status" class="muted">${t('A verificar…', 'Checking…')}</p>
      <button type="button" class="btn secondary" id="persist-btn" hidden>${t('Pedir proteção ao aparelho', 'Ask device to keep data')}</button>
    </section>`;
  bindCloud(el, rerender);
  const paintPersist = async () => {
    const p = $('#persist-status', el);
    const b = $('#persist-btn', el);
    if (!p || !navigator.storage?.persisted) {
      if (p) p.textContent = t('Este navegador gere o armazenamento automaticamente. Use o backup acima para garantir.', 'This browser manages storage automatically. Use the backup above to be safe.');
      return;
    }
    const ok = await navigator.storage.persisted();
    p.className = ok ? 'ok-line' : 'muted';
    p.textContent = ok
      ? `✔ ${t('Armazenamento persistente ativo: o sistema evita apagar os seus dados se faltar espaço.', 'Persistent storage active: the system avoids clearing your data when low on space.')}`
      : t('O navegador pode limpar dados se o telemóvel ficar sem espaço. Toque abaixo para pedir proteção ou ligue o backup.', 'The browser may clear data if the phone runs out of space. Tap below to request protection or enable backup.');
    if (b) b.hidden = ok || !navigator.storage.persist;
  };
  $('#persist-btn', el)?.addEventListener('click', async () => {
    await navigator.storage?.persist?.().catch(() => {});
    paintPersist();
  });
  paintPersist();
  $('#export', el).addEventListener('click', async () => {
    const url = URL.createObjectURL(new Blob([await store.exportJson()], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `soldapro-backup-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    setPref('backupAt', Date.now());
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('#msg', el).textContent = t('Ficheiro criado. Guarde-o fora do telemóvel.', 'File created. Keep it off the phone.');
  });
  $('#import', el).addEventListener('change', async (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    try {
      const count = await store.importJson(await file.text());
      notice = [t(`Importado: ${count} itens.`, `Imported: ${count} items.`), true];
      rerender();
    } catch {
      $('#msg', el).textContent = t('Ficheiro de backup inválido.', 'Invalid backup file.');
    }
  });
}

export async function notes(el, db, [editId], rerender) {
  let list, quals;
  try {
    [list, quals] = await Promise.all([store.all('notes'), store.all('quals')]);
  } catch {
    el.innerHTML = `<p class="warn">${t('Este navegador não permite guardar dados (modo privado?).', 'This browser blocks local storage (private mode?).')}</p>`;
    return;
  }
  list.sort((a, b) => b.updated - a.updated);
  const editing = list.find((n) => n.id === editId);

  el.innerHTML = `
    <form class="card" id="note">
      <h2>${editing ? t('Editar nota', 'Edit note') : t('Nova nota', 'New note')}</h2>
      <label class="field">${t('Título', 'Title')} <input type="text" name="title" required maxlength="200" value="${esc(editing?.title)}"></label>
      <label class="field">${t('Processo / posição', 'Process / position')} <input type="text" name="process" maxlength="20" placeholder="135 PF" value="${esc(editing?.process)}"></label>
      <label class="field">${t('Parâmetros e observações', 'Settings and remarks')} <textarea name="body" rows="4" maxlength="5000">${esc(editing?.body)}</textarea></label>
      <label class="field">${t('Foto', 'Photo')} <input type="file" name="photo" accept="image/*"></label>
      ${editing?.photo ? `<label class="check"><input type="checkbox" name="nophoto"> <span>${t('Remover foto atual', 'Remove current photo')}</span></label>` : ''}
      <p class="warn" id="err" hidden></p>
      <button class="btn">${t('Guardar', 'Save')}</button>
      ${editing ? `<a class="btn secondary" href="#/notes">${t('Cancelar', 'Cancel')}</a>` : ''}
    </form>
    ${list.map((n) => `<article class="card">
      <h3>${esc(n.title)} ${n.process ? `<span class="badge ghost">${esc(n.process)}</span>` : ''}</h3>
      <p class="pre">${esc(n.body)}</p>
      ${n.photo ? `<img src="${esc(n.photo)}" alt="${esc(n.title)}">` : ''}
      <div class="row"><a class="btn secondary" href="#/notes/${esc(n.id)}">${t('Editar', 'Edit')}</a>
      <button type="button" class="btn secondary" data-del="${esc(n.id)}">${t('Apagar', 'Delete')}</button></div>
    </article>`).join('')}
    <section class="card">
      <h2>${t('Qualificações concluídas', 'Completed qualifications')}</h2>
      ${quals.map((q) => `<div class="row"><label class="check"><input type="checkbox" data-q="${esc(q.id)}" ${q.done ? 'checked' : ''}> <span>${esc(q.label)}</span></label>
        <button type="button" class="icon-btn" data-qdel="${esc(q.id)}" aria-label="${t('Apagar', 'Delete')} ${esc(q.label)}">✕</button></div>`).join('')}
      <form class="row" id="qual"><input type="text" name="label" required maxlength="200" placeholder="ISO 9606-1 135 BW PF" aria-label="${t('Nova qualificação', 'New qualification')}"><button class="btn">+</button></form>
    </section>
    <a class="btn secondary" href="#/backup">${t('Backup e dados', 'Backup and data')}</a>`;

  $('#note', el).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.target;
    try {
      const file = form.elements.photo.files[0];
      let photo = form.elements.nophoto?.checked ? null : editing?.photo || null;
      if (file) photo = await compress(file);
      await store.put('notes', {
        id: editing?.id || store.newId(), title: form.elements.title.value.trim(), process: form.elements.process.value.trim(),
        body: form.elements.body.value, photo, updated: Date.now(),
      });
      if (editing) location.hash = '#/notes';
      else rerender();
    } catch {
      const err = $('#err', el);
      err.hidden = false;
      err.textContent = t('Não foi possível guardar. Verifique a foto e o espaço livre.', 'Could not save. Check the photo and free space.');
    }
  });
  $('#qual', el).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const label = ev.target.elements.label.value.trim();
    if (!label) return;
    await store.put('quals', { id: store.newId(), label, done: false });
    rerender();
  });
  el.querySelectorAll('[data-q]').forEach((box) =>
    box.addEventListener('change', () => store.put('quals', { ...quals.find((q) => q.id === box.dataset.q), done: box.checked })),
  );
  el.querySelectorAll('[data-del], [data-qdel]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      if (!confirm(t('Apagar definitivamente?', 'Delete permanently?'))) return;
      if (btn.dataset.del) await store.remove('notes', btn.dataset.del);
      else await store.remove('quals', btn.dataset.qdel);
      rerender();
    }),
  );
}
