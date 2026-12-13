// Local storage in IndexedDB: notes, qualifications, own presets, own standards, jobs, job logs and attached PDFs.
const STORES = ['notes', 'quals', 'presets', 'docs', 'norms', 'jobs', 'logs', 'limits'];

const open = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open('soldapro', 4);
    req.onupgradeneeded = () => {
      for (const name of STORES) if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

let dbPromise;
async function tx(store, mode, fn) {
  const db = await (dbPromise ||= open());
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = t.onabort = () => reject(t.error);
  });
}

export const all = (store) => tx(store, 'readonly', (s) => s.getAll());
export const keys = (store) => tx(store, 'readonly', (s) => s.getAllKeys());
export const get = (store, id) => tx(store, 'readonly', (s) => s.get(id));
let listener = () => {};
/** Called after anything that goes into the backup changes (attached PDFs do not). */
export const onChange = (fn) => { listener = fn; };
const write = async (store, fn) => {
  const result = await tx(store, 'readwrite', fn);
  if (store !== 'docs') listener();
  return result;
};
export const put = (store, value) => write(store, (s) => s.put(value));
export const remove = (store, id) => write(store, (s) => s.delete(id));
export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// ---- Validation of anything that comes from a form or from a backup file --------------------------
const str = (v, max = 5000) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : 0);
const isPhoto = (v) => typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
const httpUrl = (v) => (/^https?:\/\/[^\s"'<>]+$/i.test(str(v, 500)) ? str(v, 500) : '');
const bilingual = (o, max) => {
  const pt = str(typeof o === 'string' ? o : o?.pt, max);
  return pt ? { pt, en: str(o?.en, max) || pt } : undefined;
};
const PROCESSES = ['111', '131', '135', '136', '138', '141'];
const ORGS = ['ISO', 'EN', 'AWS', 'ASME', 'API', 'NR', 'NASA', 'Outra'];
const CATS = ['base', 'qualification', 'procedure', 'quality', 'inspection', 'consumables', 'structures', 'safety', 'pipe'];

export function cleanPreset(p) {
  // `base` marks the user's adjusted version of a built-in preset; only those keep a hybrid process.
  const base = /^[\w-]{1,58}$/.test(p.base) ? p.base : null;
  const known = (Array.isArray(p.process) ? p.process : []).filter((x) => PROCESSES.includes(x));
  return {
    id: `u-${str(p.id, 60).replace(/^u-/, '')}`,
    custom: true,
    base,
    process: known.length ? known.slice(0, base ? 2 : 1) : ['135'],
    position: /^(PA|PB|PC|PD|PE|PF|PH)$/.test(p.position) ? p.position : null,
    joint: p.joint === 'BW' || p.joint === 'FW' ? p.joint : null,
    title: bilingual(p.title, 200) || { pt: 'Preset', en: 'Preset' },
    technique: bilingual(p.technique, 2000),
    note: bilingual(p.note, 500),
    direction: /^(LR|RL|UP|DN)$/.test(p.direction) ? p.direction : null,
    gasFlow: str(p.gasFlow, 20),
    // Free text the welder writes down about their own set-up.
    machine: str(p.machine, 120), setup: str(p.setup, 500), baseMaterial: str(p.baseMaterial, 120), filler: str(p.filler, 120),
    gasType: str(p.gasType, 60), thickness: str(String(p.thickness ?? ''), 30),
    passes: (Array.isArray(p.passes) ? p.passes : []).slice(0, 20).map((s) => ({
      name: bilingual(s?.name, 100) || { pt: '', en: '' },
      process: PROCESSES.includes(s?.process) ? s.process : '', note: bilingual(s?.note, 300),
      wfs: str(s?.wfs, 20), volts: str(s?.volts, 20), amps: str(s?.amps, 20), diameter: str(s?.diameter, 20),
    })),
    photo: isPhoto(p.photo) ? p.photo : null,
    updated: Number(p.updated) || Date.now(),
  };
}

/** A standard written by the user. Text is the same in both languages. */
export function cleanNorm(n) {
  const text = (v, max) => { const s = str(v, max).trim(); return { pt: s, en: s }; };
  const lines = str(Array.isArray(n.points) ? n.points.join('\n') : n.points, 4000).split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 30);
  return {
    id: `c-${str(n.id, 60).replace(/^c-/, '')}`,
    custom: true,
    code: str(n.code, 60).trim() || 'Norma',
    org: ORGS.includes(n.org) ? n.org : 'Outra',
    cat: CATS.includes(n.cat) ? n.cat : 'base',
    title: text(n.title, 200),
    summary: text(n.summary, 1500),
    points: { pt: lines, en: lines },
    use: text(n.use, 500),
    edition: str(n.edition, 60).trim(),
    checked: /^\d{4}-\d{2}-\d{2}$/.test(n.checked) ? n.checked : '',
    url: httpUrl(n.url),
    updated: Number(n.updated) || Date.now(),
  };
}

/** The user's own acceptance limits for one defect code (id = ISO 6520 code), with the edition they checked. */
export function cleanLimit(l) {
  const v = (x) => str(x, 80).trim();
  return {
    id: str(l.id, 20).trim(),
    edition: str(l.edition, 40).trim(),
    checked: /^\d{4}-\d{2}-\d{2}$/.test(l.checked) ? l.checked : '',
    B: v(l.B), C: v(l.C), D: v(l.D),
    aws: str(l.aws, 500).trim(),
    updated: Number(l.updated) || Date.now(),
  };
}

export function cleanJob(j) {
  return {
    id: str(j.id, 60), name: str(j.name, 200).trim() || 'Obra', client: str(j.client, 200), place: str(j.place, 200),
    rate: num(j.rate), notes: str(j.notes, 3000), closed: !!j.closed, created: Number(j.created) || Date.now(),
  };
}

const INSPECTION = ['pending', 'ok', 'repair'];
export function cleanLog(l) {
  return {
    id: str(l.id, 60), jobId: str(l.jobId, 60),
    date: /^\d{4}-\d{2}-\d{2}$/.test(l.date) ? l.date : new Date().toISOString().slice(0, 10),
    stretch: str(l.stretch, 200), welder: str(l.welder, 120), wps: str(l.wps, 120),
    process: PROCESSES.includes(l.process) ? l.process : '', position: str(l.position, 12), joint: l.joint === 'BW' || l.joint === 'FW' ? l.joint : '',
    lengthM: num(l.lengthM), hours: num(l.hours), inspection: INSPECTION.includes(l.inspection) ? l.inspection : 'pending',
    notes: str(l.notes, 3000), photo: isPhoto(l.photo) ? l.photo : null, updated: Number(l.updated) || Date.now(),
  };
}

export async function exportJson() {
  const [notes, quals, presets, norms, jobs, logs, limits] = await Promise.all(['notes', 'quals', 'presets', 'norms', 'jobs', 'logs', 'limits'].map(all));
  return JSON.stringify({ app: 'soldapro', version: 4, exportedAt: new Date().toISOString(), notes, quals, presets, norms, jobs, logs, limits }, null, 2);
}

/** Validates a backup file and merges it by id. Older backups lack the newer lists. */
export async function importJson(text, { keepNewer = false } = {}) {
  const data = JSON.parse(text);
  if (data?.app !== 'soldapro' || !Array.isArray(data.notes) || !Array.isArray(data.quals)) throw new Error('invalid backup');
  const list = (k) => (Array.isArray(data[k]) ? data[k].filter((x) => x && x.id) : []);
  const notes = list('notes').map((n) => ({
    id: str(n.id, 60), title: str(n.title, 200), body: str(n.body), process: str(n.process, 20),
    updated: Number(n.updated) || Date.now(), photo: isPhoto(n.photo) ? n.photo : null,
  }));
  const quals = list('quals').map((q) => ({ id: str(q.id, 60), label: str(q.label, 200), done: !!q.done }));
  const batches = [['notes', notes], ['quals', quals], ['presets', list('presets').map(cleanPreset)], ['norms', list('norms').map(cleanNorm)],
    ['jobs', list('jobs').map(cleanJob)], ['logs', list('logs').map(cleanLog)], ['limits', list('limits').map(cleanLimit).filter((l) => l.id)]];
  let count = 0;
  for (const [store, items] of batches) {
    for (const item of items) {
      if (keepNewer && ((await get(store, item.id))?.updated || 0) > (item.updated || 0)) continue;
      await put(store, item);
      count += 1;
    }
  }
  return count;
}
