// Jobs ("obras") with a log of welds: who, when, which WPS, hours, metres and inspection. Exports CSV for invoicing.
import { t, esc, $, chips, onChips, prefs, setPref, posBadges } from '../core.js';
import { aws, round } from '../calc.js';
import { compress } from './tools.js';
import * as store from '../store.js';

const INSPECTION = { pending: [['Pendente', 'Pending'], 'maybe'], ok: [['Aprovada', 'Approved'], 'ok'], repair: [['A reparar', 'To repair'], 'no'] };
const POSITIONS = ['PA', 'PB', 'PC', 'PD', 'PE', 'PF', 'PG', 'PH', 'PJ'];
const PROCESSES = ['111', '131', '135', '136', '138', '141'];
const today = () => new Date().toISOString().slice(0, 10);
const draft = { hours: 0 };

const totals = (logs) => {
  const hours = logs.reduce((n, l) => n + l.hours, 0);
  const metres = logs.reduce((n, l) => n + l.lengthM, 0);
  return { hours, metres, perHour: hours > 0 ? metres / hours : 0, count: logs.length, by: (k) => logs.filter((l) => l.inspection === k).length };
};

/** One CSV cell: quoted, and neutralised against spreadsheet formulas. */
const cell = (v) => {
  const s = String(v ?? '').replace(/\r?\n/g, ' ');
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export function toCsv(job, logs) {
  const head = ['Obra', 'Cliente', 'Data', 'Trecho', 'Soldador', 'WPS', 'Processo', 'Posição ISO', 'Posição AWS', 'Junta', 'Comprimento (m)', 'Horas', 'Inspeção', 'Notas'];
  const rows = [...logs].sort((a, b) => a.date.localeCompare(b.date)).map((l) => [
    job.name, job.client, l.date, l.stretch, l.welder, l.wps, l.process, l.position, l.position ? aws(l.position, l.joint) : '', l.joint,
    l.lengthM, l.hours, INSPECTION[l.inspection][0][0], l.notes,
  ]);
  return `﻿${[head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')}\r\n`;
}

/** Client-ready plain text summary for WhatsApp or email. */
export function toSummaryText(job, logs, currency = '€') {
  const s = totals(logs);
  const lines = [`*SoldaPro — ${job.name}*`];
  if (job.client) lines.push(`Cliente: ${job.client}`);
  if (job.place) lines.push(`Local: ${job.place}`);
  lines.push(`Registos: ${s.count} · Metros: ${round(s.metres, 2)} m · Horas: ${round(s.hours, 2)} h`);
  if (s.perHour) lines.push(`Rendimento: ${round(s.perHour, 2)} m/h`);
  if (job.rate > 0) {
    const totalVal = round(s.hours * job.rate, 2);
    const perM = s.metres > 0 ? ` (${round(totalVal / s.metres, 2)} ${currency}/m)` : '';
    lines.push(`Valor (${round(job.rate, 2)} ${currency}/h): ${totalVal.toFixed(2)} ${currency}${perM}`);
  }
  lines.push(`Inspeção: ${s.by('ok')} aprovadas · ${s.by('repair')} a reparar · ${s.by('pending')} pendentes`);
  const ordered = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  if (ordered.length) {
    lines.push('', 'Trechos:');
    for (const l of ordered) {
      const parts = [l.date, l.stretch, l.process, l.position && `${l.position}${aws(l.position, l.joint) ? `/${aws(l.position, l.joint)}` : ''}`, l.lengthM && `${round(l.lengthM, 2)} m`, l.hours && `${round(l.hours, 2)} h`, INSPECTION[l.inspection][0][0]].filter(Boolean);
      lines.push(`- ${parts.join(' · ')}`);
    }
  }
  if (job.notes) lines.push('', `Obs.: ${job.notes}`);
  return lines.join('\n');
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
};

// ---- Lists ---------------------------------------------------------------------------------------
async function listView(el) {
  const [jobs, logs] = await Promise.all([store.all('jobs'), store.all('logs')]);
  jobs.sort((a, b) => Number(a.closed) - Number(b.closed) || b.created - a.created);
  el.innerHTML = `<a class="btn" href="#/jobs/new">+ ${t('Nova obra', 'New job')}</a>
    ${jobs.length ? jobs.map((j) => {
      const s = totals(logs.filter((l) => l.jobId === j.id));
      return `<a class="result" href="#/jobs/${esc(j.id)}">${j.closed ? `<span class="tag">${t('encerrada', 'closed')}</span>` : ''}<strong>${esc(j.name)}</strong>
        <small>${esc([j.client, j.place].filter(Boolean).join(' · '))}</small>
        <small>${s.count} ${t('registos', 'entries')} · ${round(s.metres, 1)} m · ${round(s.hours, 1)} h</small></a>`;
    }).join('') : `<p class="muted">${t('Ainda não tem obras. Crie uma para registar soldas, horas e inspeções, e exportar para a fatura.', 'No jobs yet. Create one to log welds, hours and inspections, and export for invoicing.')}</p>`}
    <p class="muted">${t('Os dados ficam no aparelho. Use o backup em Backup e dados para guardar uma cópia.', 'Data stays on this device. Use Backup and data to keep a copy.')}</p>`;
}

// ---- Job form ------------------------------------------------------------------------------------
async function jobForm(el, id) {
  const job = id === 'new' ? null : await store.get('jobs', id);
  el.innerHTML = `<form class="card" id="jf"><h2>${job ? t('Editar obra', 'Edit job') : t('Nova obra', 'New job')}</h2>
    <label class="field">${t('Nome da obra', 'Job name')} <input type="text" name="name" required maxlength="200" value="${esc(job?.name)}"></label>
    <label class="field">${t('Cliente', 'Client')} <input type="text" name="client" maxlength="200" value="${esc(job?.client)}"></label>
    <label class="field">${t('Local ou trecho', 'Site or stretch')} <input type="text" name="place" maxlength="200" value="${esc(job?.place)}"></label>
    <label class="field">${t('Hora cobrada (opcional)', 'Hourly rate charged (optional)')} <input type="number" name="rate" inputmode="decimal" min="0" step="0.5" value="${job?.rate || ''}"></label>
    <label class="field">${t('Observações', 'Remarks')} <textarea name="notes" rows="3" maxlength="3000">${esc(job?.notes)}</textarea></label>
    <button class="btn">${t('Guardar', 'Save')}</button>
    <a class="btn secondary" href="#/jobs${job ? `/${esc(job.id)}` : ''}">${t('Cancelar', 'Cancel')}</a></form>`;
  $('#jf', el).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target.elements;
    const saved = store.cleanJob({ ...job, id: job?.id || store.newId(), name: f.name.value, client: f.client.value, place: f.place.value, rate: f.rate.value, notes: f.notes.value });
    await store.put('jobs', saved);
    location.hash = `#/jobs/${saved.id}`;
  });
}

// ---- Job detail ----------------------------------------------------------------------------------
const logCard = (l) => `<article class="card">
  <p><span class="badge ${INSPECTION[l.inspection][1]}">${t(INSPECTION[l.inspection][0])}</span> <b>${esc(l.date)}</b> ${l.stretch ? `· ${esc(l.stretch)}` : ''}</p>
  <p>${l.process ? `<span class="badge">${esc(l.process)}</span>` : ''}${l.position ? posBadges(l.position, l.joint) : ''}${l.joint ? `<span class="badge ghost">${l.joint}</span>` : ''}
    ${l.lengthM ? `<b>${round(l.lengthM, 2)} m</b>` : ''} ${l.hours ? `· <b>${round(l.hours, 2)} h</b>` : ''}</p>
  <p class="muted">${[l.welder && `${t('Soldador', 'Welder')}: ${esc(l.welder)}`, l.wps && `WPS: ${esc(l.wps)}`].filter(Boolean).join(' · ')}</p>
  ${l.notes ? `<p class="pre">${esc(l.notes)}</p>` : ''}
  ${l.photo ? `<img src="${esc(l.photo)}" alt="${esc(l.stretch || l.date)}">` : ''}
  <div class="row"><a class="btn secondary" href="#/jobs/${esc(l.jobId)}/log/${esc(l.id)}">${t('Editar', 'Edit')}</a>
  <button type="button" class="btn secondary" data-dellog="${esc(l.id)}">${t('Apagar', 'Delete')}</button></div></article>`;

function logForm(job, log, openByDefault) {
  const v = { date: today(), process: '135', position: '', joint: '', inspection: 'pending', ...log };
  const hours = log ? log.hours : draft.hours;
  return `<details class="card" id="logform" ${openByDefault || log ? 'open' : ''}><summary><strong>${log ? t('Editar registo', 'Edit entry') : `+ ${t('Novo registo', 'New entry')}`}</strong></summary>
    <form id="lf">
      <label class="field">${t('Data', 'Date')} <input type="date" name="date" value="${esc(v.date)}" required></label>
      <label class="field">${t('Trecho (ex.: junta 12, pilar B3)', 'Stretch (e.g. joint 12, column B3)')} <input type="text" name="stretch" maxlength="200" value="${esc(v.stretch)}"></label>
      <label class="field">${t('Soldador', 'Welder')} <input type="text" name="welder" maxlength="120" value="${esc(v.welder)}"></label>
      <label class="field">WPS <input type="text" name="wps" maxlength="120" value="${esc(v.wps)}"></label>
      <h3>${t('Processo', 'Process')}</h3>${chips('process', PROCESSES.map((p) => [p, p]), v.process)}
      <h3>${t('Posição', 'Position')}</h3>${chips('position', [['', t('—', '—')], ...POSITIONS.map((p) => [p, `${p}<small class="aws">${aws(p) || ''}</small>`])], v.position)}
      <h3>${t('Junta', 'Joint')}</h3>${chips('joint', [['', '—'], ['BW', 'BW'], ['FW', 'FW']], v.joint)}
      <label class="field">${t('Comprimento (m)', 'Length (m)')} <input type="number" name="lengthM" inputmode="decimal" min="0" step="0.01" value="${v.lengthM || ''}"></label>
      <label class="field">${t('Horas', 'Hours')} <input type="number" name="hours" inputmode="decimal" min="0" step="0.05" value="${hours || ''}"></label>
      <h3>${t('Inspeção', 'Inspection')}</h3>${chips('inspection', Object.entries(INSPECTION).map(([k, x]) => [k, t(x[0])]), v.inspection)}
      <label class="field">${t('Notas', 'Notes')} <textarea name="notes" rows="3" maxlength="3000">${esc(v.notes)}</textarea></label>
      <label class="field">${t('Foto', 'Photo')} <input type="file" name="photo" accept="image/*"></label>
      ${log?.photo ? `<label class="check"><input type="checkbox" name="nophoto"> <span>${t('Remover foto atual', 'Remove current photo')}</span></label>` : ''}
      <p class="warn" id="err" hidden></p>
      <button class="btn">${t('Guardar registo', 'Save entry')}</button>
      ${log ? `<a class="btn secondary" href="#/jobs/${esc(job.id)}">${t('Cancelar', 'Cancel')}</a>` : ''}
    </form></details>`;
}

async function detailView(el, id, logId, rerender) {
  const job = await store.get('jobs', id);
  if (!job) {
    location.hash = '#/jobs';
    return;
  }
  const logs = (await store.all('logs')).filter((l) => l.jobId === id).sort((a, b) => b.date.localeCompare(a.date) || b.updated - a.updated);
  const editing = logId && logs.find((l) => l.id === logId);
  const s = totals(logs);
  const currency = prefs.cost?.currency || '€';
  const totalVal = job.rate > 0 ? round(s.hours * job.rate, 2) : 0;
  const running = prefs.timer?.jobId === id ? prefs.timer : null;
  el.innerHTML = `<a class="btn secondary" href="#/jobs">← ${t('Todas as obras', 'All jobs')}</a>
    <section class="card result-card">
      <h2>${esc(job.name)} ${job.closed ? `<span class="tag">${t('encerrada', 'closed')}</span>` : ''}</h2>
      <p class="muted">${esc([job.client, job.place].filter(Boolean).join(' · '))}</p>
      <dl>
        <div><dt>${t('Registos', 'Entries')}</dt><dd>${s.count}</dd></div>
        <div><dt>${t('Metros soldados', 'Metres welded')}</dt><dd>${round(s.metres, 2)} m</dd></div>
        <div><dt>${t('Horas', 'Hours')}</dt><dd>${round(s.hours, 2)} h</dd></div>
        <div><dt>${t('Rendimento', 'Productivity')}</dt><dd>${s.perHour ? `${round(s.perHour, 2)} m/h` : '—'}</dd></div>
        ${job.rate > 0 ? `<div><dt>${t('Valor (horas × hora cobrada)', 'Value (hours × rate)')}</dt><dd>${totalVal.toFixed(2)} ${esc(currency)}${s.metres > 0 ? ` (${round(totalVal / s.metres, 2).toFixed(2)} ${esc(currency)}/m)` : ''}</dd></div>` : ''}
        <div><dt>${t('Inspeção', 'Inspection')}</dt><dd>${s.by('ok')} ✓ · ${s.by('repair')} ✗ · ${s.by('pending')} …</dd></div>
      </dl>
      ${job.notes ? `<p class="pre">${esc(job.notes)}</p>` : ''}
      <div class="row"><a class="btn secondary" href="#/jobs/${esc(job.id)}/edit">${t('Editar', 'Edit')}</a>
        <button type="button" class="btn secondary" id="close">${job.closed ? t('Reabrir', 'Reopen') : t('Encerrar', 'Close')}</button></div>
    </section>
    <section class="card no-print">
      <h2>📄 ${t('Relatório e custo', 'Report and cost')}</h2>
      <p id="job-msg" class="done" role="status" hidden></p>
      <div class="row">
        <button type="button" class="btn" id="copy-wa">${t('Copiar resumo (WhatsApp)', 'Copy summary (WhatsApp)')}</button>
        <button type="button" class="btn secondary" id="print-pdf">${t('Imprimir / PDF', 'Print / PDF')}</button>
      </div>
      <div class="row">
        <button type="button" class="btn secondary" id="to-cost">${t('Calcular custo desta obra', 'Open in Welding Cost')}</button>
        <button type="button" class="btn secondary" id="csv" ${logs.length ? '' : 'disabled'}>⬇ ${t('Exportar CSV', 'Export CSV')}</button>
      </div>
    </section>
    <section class="card no-print">
      <h2>⏱ ${t('Cronómetro', 'Stopwatch')}</h2>
      ${running ? `<p class="big" id="clock">${clock(Date.now() - running.start)}</p><button type="button" class="btn" id="stop">${t('Parar e registar', 'Stop and log')}</button>`
        : `<button type="button" class="btn" id="start">${t('Iniciar a contar horas', 'Start counting hours')}</button>`}
      <p class="muted">${t('Continua a contar com o app fechado. Ao parar, as horas já vêm preenchidas no registo.', 'Keeps counting with the app closed. When stopped, the hours come filled in on the entry.')}</p>
    </section>
    ${logForm(job, editing, draft.hours > 0)}
    <h2>${t('Registos', 'Entries')}</h2>
    ${logs.length ? logs.map(logCard).join('') : `<p class="muted">${t('Nenhum registo ainda.', 'No entries yet.')}</p>`}
    <button type="button" class="btn secondary" id="deljob">${t('Apagar a obra e os registos', 'Delete job and entries')}</button>`;

  if (running) {
    const tick = setInterval(() => {
      const c = $('#clock', el);
      if (!c?.isConnected) return clearInterval(tick);
      c.textContent = clock(Date.now() - running.start);
    }, 1000);
  }
  $('#start', el)?.addEventListener('click', () => {
    setPref('timer', { jobId: id, start: Date.now() });
    rerender();
  });
  $('#stop', el)?.addEventListener('click', () => {
    draft.hours = Math.max(0.01, round((Date.now() - running.start) / 3600000, 2));
    setPref('timer', null);
    rerender();
  });
  $('#close', el).addEventListener('click', async () => {
    await store.put('jobs', { ...job, closed: !job.closed });
    rerender();
  });
  $('#csv', el).addEventListener('click', () => download(`${job.name.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40) || 'obra'}-registos.csv`, toCsv(job, logs)));
  $('#copy-wa', el).addEventListener('click', async () => {
    const text = toSummaryText(job, logs, currency);
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
    else {
      const ta = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    const m = $('#job-msg', el);
    m.hidden = false;
    m.textContent = t('✔ Resumo copiado! Pode colar direto no WhatsApp.', '✔ Summary copied! Ready to paste in WhatsApp.');
  });
  $('#print-pdf', el).addEventListener('click', () => window.print());
  $('#to-cost', el).addEventListener('click', () => {
    const last = logs.find((l) => l.process) || logs[0];
    const nextCost = { ...prefs.cost };
    if (s.metres > 0) nextCost.length = round(s.metres, 2);
    if (job.rate > 0) nextCost.charge = job.rate;
    if (last?.process && ['111', '135', '136', '138', '141'].includes(last.process)) nextCost.process = last.process;
    if (last?.joint === 'BW' || last?.joint === 'FW') nextCost.joint = last.joint;
    setPref('cost', nextCost);
    location.hash = '#/cost';
  });
  $('#deljob', el).addEventListener('click', async () => {
    if (!confirm(t('Apagar a obra e todos os registos? Não dá para desfazer.', 'Delete the job and all entries? This cannot be undone.'))) return;
    for (const l of logs) await store.remove('logs', l.id);
    await store.remove('jobs', id);
    location.hash = '#/jobs';
  });
  el.querySelectorAll('[data-dellog]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(t('Apagar este registo?', 'Delete this entry?'))) return;
    await store.remove('logs', b.dataset.dellog);
    rerender();
  }));

  const form = $('#lf', el);
  const pick = { process: editing?.process || '135', position: editing?.position || '', joint: editing?.joint || '', inspection: editing?.inspection || 'pending' };
  onChips(form, (name, v) => {
    pick[name] = v;
    form.querySelectorAll(`[data-chips="${name}"] .chip`).forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.v === v)));
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = form.elements;
    try {
      let photo = f.nophoto?.checked ? null : editing?.photo || null;
      if (f.photo.files[0]) photo = await compress(f.photo.files[0]);
      await store.put('logs', store.cleanLog({
        ...editing, id: editing?.id || store.newId(), jobId: id, date: f.date.value, stretch: f.stretch.value, welder: f.welder.value, wps: f.wps.value,
        ...pick, lengthM: f.lengthM.value, hours: f.hours.value, notes: f.notes.value, photo, updated: Date.now(),
      }));
      draft.hours = 0;
      if (editing) location.hash = `#/jobs/${id}`;
      else rerender();
    } catch {
      const err = $('#err', el);
      err.hidden = false;
      err.textContent = t('Não foi possível guardar. Verifique a foto e o espaço livre.', 'Could not save. Check the photo and free space.');
    }
  });
}

export async function jobs(el, db, [id, action, logId], rerender) {
  try {
    if (!id) return await listView(el);
    if (id === 'new' || action === 'edit') return await jobForm(el, id);
    return await detailView(el, id, action === 'log' ? logId : '', rerender);
  } catch {
    el.innerHTML = `<p class="warn">${t('Este navegador não permite guardar dados (modo privado?).', 'This browser blocks local storage (private mode?).')}</p>`;
  }
}
