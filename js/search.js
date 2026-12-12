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
      `${p.process.join(' ')} ${p.position || ''} ${p.joint || ''} ${aws(p.position, p.joint)} preset ${p.custom ? 'meu mine' : ''}`,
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
    .map((e) => ({ e, score: words.filter((w) => alts(w).some((x) => norm(both(e.title)).includes(x))).length + (e.type === 'topic' ? 0.5 : 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.e);
}
