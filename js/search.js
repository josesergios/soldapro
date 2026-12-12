// Universal search. Pure module.
import { aws, posLabel } from './calc.js';
import { TOPICS, SYNONYMS } from './topics.js';

export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const both = (o) => (o ? `${o.pt} ${o.en}` : '');

export function buildIndex(db) {
  const index = [];
  const add = (type, title, sub, route, text, art) =>
    index.push({ type, title, sub, route, art, key: norm(`${both(title)} ${both(sub)} ${text}`) });

  for (const p of db.allPresets || db.presets) {
    const head = [p.process.join('+'), p.position && posLabel(p.position, p.joint), p.joint].filter(Boolean).join(' · ');
    add('preset', { pt: `${head} — ${p.title.pt}`, en: `${head} — ${p.title.en}` }, p.technique, `#/presets/${encodeURIComponent(p.id)}`,
      `${p.process.join(' ')} ${p.position || ''} ${p.joint || ''} ${aws(p.position, p.joint)} preset ${p.custom ? 'meu mine' : ''} ${p.machine || ''} ${p.setup || ''} ${p.baseMaterial || ''} ${p.filler || ''} ${p.gasType || ''}`,
      p.position && { position: p.position, joint: p.joint });
  }
  for (const c of db.families) {
    add('consumable', c.title, c.text, '#/decoder', `${c.process} ${c.examples.join(' ')}`);
    for (const ex of c.examples) add('consumable', { pt: ex, en: ex }, c.title, `#/decoder/${encodeURIComponent(ex)}`, c.process);
  }
  for (const p of db.positions) {
    add('position', { pt: `${p.iso} / ${p.aws} — ${p.name.pt}`, en: `${p.iso} / ${p.aws} — ${p.name.en}` }, null, `#/positions/${p.tab}/${p.iso}`, p.tab, { position: p.iso, joint: p.tab });
  }
  for (const r of db.equivalence?.rows || []) {
    const codes = [...r.butt, ...r.fillet].map((i) => i.code);
    add('position', { pt: `${r.iso} = ${[...new Set(codes)].join(' · ')} — ${r.name.pt}`, en: `${r.iso} = ${[...new Set(codes)].join(' · ')} — ${r.name.en}` }, null, '#/equiv',
      `equivalencia equivalence iso aws ${codes.join(' ')} ${both(r.was)}`);
  }
  for (const d of db.defects) {
    add('defect', { pt: `${d.code} ${d.name.pt}`, en: `${d.code} ${d.name.en}` }, d.fix, '#/defects', `${d.tags} ${both(d.desc)} ${both(d.cause)}`);
    Object.assign(index[index.length - 1], { defect: d, tags: norm(`${d.name.pt} ${d.name.en} ${d.tags}`) });
  }
  for (const s of db.standards || []) {
    add('standard', { pt: `${s.code} — ${s.title.pt}`, en: `${s.code} — ${s.title.en}` }, s.summary, `#/norms/${s.id}`,
      `${s.org} norma standard ${s.points.pt.join(' ')} ${s.points.en.join(' ')}`);
  }
  for (const g of db.grinding?.items || []) {
    add('grind', { pt: `Rebarbar? ${g.when.pt}`, en: `Grind? ${g.when.en}` }, g.how, '#/grind', `rebarbar retificar esmerilhar lixar grind ${g.tags || ''} ${both(g.why)}`);
  }
  for (const topic of TOPICS) add('topic', topic.title, null, topic.route, topic.keys);
  for (const t of db.terms) {
    add('term', { pt: `${t.abbr} — ${t.pt}`, en: `${t.abbr} — ${t.en}` }, null, `#/glossary/${encodeURIComponent(t.abbr === '—' ? t.en : t.abbr)}`, `${t.pt} ${t.en}`);
  }
  return index;
}

/** Every word of the query must appear; title hits rank first. */
export function search(index, query, limit = 30) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const compact = words.join('');
  const alts = (w) => [w, ...(SYNONYMS[w] || []).map(norm)];
  return index
    .filter((e) => words.every((w) => alts(w).some((a) => e.key.includes(a))) || (compact.length > 3 && e.key.replace(/\s+/g, '').includes(compact)))
    .map((e) => ({ e, score: words.filter((w) => alts(w).some((x) => norm(both(e.title)).includes(x))).length + (e.type === 'topic' ? 0.5 : 0) + (e.defect && words.every((w) => e.tags.includes(w)) ? 2 : 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.e);
}

/** Edit distance, stopping early once it is above `max`. */
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...row) > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}

/** Words the app knows that look like the ones typed. Every suggestion gives at least one result. */
export function suggest(index, query, limit = 5) {
  const typed = norm(query).split(/\s+/).filter((w) => w.length > 2);
  if (!typed.length) return [];
  const words = new Map();
  for (const e of index) {
    for (const raw of `${e.title.pt} ${e.title.en}`.split(/[^\p{L}\p{N}+-]+/u)) {
      if (raw.length > 2 && !words.has(norm(raw))) words.set(norm(raw), raw.toLowerCase());
    }
  }
  for (const w of Object.keys(SYNONYMS)) words.set(norm(w), w);
  const scored = [];
  for (const [key, word] of words) {
    let best = 99;
    for (const q of typed) {
      const max = q.length > 6 ? 3 : q.length > 4 ? 2 : 1;
      const d = key.startsWith(q.slice(0, 4)) && q.length > 3 ? 1 : distance(q, key, max);
      if (d <= max) best = Math.min(best, d);
    }
    if (best < 99) scored.push([best, key.length, word]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]).filter((w) => search(index, w, 1).length).slice(0, limit);
}
