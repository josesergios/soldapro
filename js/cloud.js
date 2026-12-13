// Automatic backup to the user's own Backblaze B2 bucket (S3-compatible API, AWS Signature V4).
// The keys are typed on the device and stay there: never in the code, the repository or the exported file.
import { prefs, setPref } from './core.js';
import * as store from './store.js';

const FILE = 'soldapro-backup.json';
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
const hmac = async (key, text) =>
  crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(text));

/** Headers that authorise one request. `path` must already be URL-encoded; there is no query string. */
export async function sign({ method, host, path, body = '', keyId, appKey, region, extra = {}, now = new Date() }) {
  const date = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const day = date.slice(0, 8);
  const hash = await sha256(body);
  const headers = { ...extra, host, 'x-amz-content-sha256': hash, 'x-amz-date': date };
  const names = Object.keys(headers).sort();
  const signed = names.join(';');
  const request = [method, path, '', ...names.map((n) => `${n}:${headers[n]}`), '', signed, hash].join('\n');
  const scope = `${day}/${region}/s3/aws4_request`;
  let key = enc.encode(`AWS4${appKey}`);
  for (const part of [day, region, 's3', 'aws4_request']) key = await hmac(key, part);
  const signature = hex(await hmac(key, ['AWS4-HMAC-SHA256', date, scope, await sha256(request)].join('\n')));
  delete headers.host; // the browser sets it
  return { ...headers, authorization: `AWS4-HMAC-SHA256 Credential=${keyId}/${scope},SignedHeaders=${signed},Signature=${signature}` };
}

/** Cleans what was typed; null when something does not look right. */
export function parseConfig({ endpoint, bucket, keyId, appKey }) {
  const host = String(endpoint || '').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '').toLowerCase();
  const region = host.match(/^s3\.([a-z0-9-]+)\.backblazeb2\.com$/)?.[1];
  const cfg = { host, region, bucket: String(bucket || '').trim(), keyId: String(keyId || '').trim(), appKey: String(appKey || '').trim() };
  return region && /^[A-Za-z0-9-]{6,63}$/.test(cfg.bucket) && cfg.keyId && cfg.appKey ? cfg : null;
}

async function call(cfg, method, body) {
  const path = `/${cfg.bucket}/${FILE}`;
  const headers = await sign({ method, host: cfg.host, path, body: body || '', keyId: cfg.keyId, appKey: cfg.appKey, region: cfg.region });
  return fetch(`https://${cfg.host}${path}`, { method, headers, body, cache: 'no-store' });
}

/** The saved file's text, or null when the bucket has none yet. */
export async function download(cfg) {
  const res = await call(cfg, 'GET');
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function upload(cfg, text) {
  const res = await call(cfg, 'PUT', text);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

let busy = null;
/** Sends the backup if something changed since the last one. Safe to call at any time. */
export function flush() {
  busy ||= (async () => {
    const cfg = prefs.cloud;
    const dirty = prefs.cloudDirty;
    if (!cfg || !dirty || !navigator.onLine) return;
    try {
      await upload(cfg, await store.exportJson());
      setPref('cloudAt', Date.now());
      setPref('cloudError', '');
      if (prefs.cloudDirty === dirty) setPref('cloudDirty', 0);
    } catch (err) {
      setPref('cloudError', String(err.message || err));
    }
  })().finally(() => { busy = null; });
  return busy;
}

let timer = null;
/** Marks the data as changed and sends it a few seconds later. */
export function changed() {
  setPref('cloudDirty', Date.now());
  clearTimeout(timer);
  timer = setTimeout(flush, 4000);
}

/** Brings in what is already saved (keeping the newer copy of each item), then starts backing up. */
export async function connect(cfg) {
  const saved = await download(cfg); // throws on wrong keys, address or CORS, so nothing is kept
  const count = saved ? await store.importJson(saved, { keepNewer: true }) : 0;
  setPref('cloud', cfg);
  changed();
  await flush();
  return count;
}

export function disconnect() {
  clearTimeout(timer);
  for (const key of ['cloud', 'cloudDirty', 'cloudAt', 'cloudError']) setPref(key, null);
}
