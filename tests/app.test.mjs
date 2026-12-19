import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { parseInch, inchToMm, mmToFraction, barToPsi, psiToBar, lpmToCfh, cfhToLpm, cToF, fToC, POSITION_PAIRS, quizQuestion, aws, ampsRule, throat, heatInput, travelSpeed, isoLimit, travel, mirror, costModel, cet, preheat, weldArea, consumption, qualRange } from '../js/calc.js';
import { decode, LEGENDS } from '../js/decoder.js';
import { buildIndex, search, suggest } from '../js/search.js';
import { reflow, contents } from '../js/reflow.js';
import { figureFor } from '../js/views/equiv.js';
import { colorize } from '../js/core.js';
import { cleanPreset, cleanNorm, cleanJob, cleanLog } from '../js/store.js';
import { toCsv } from '../js/views/jobs.js';
import { modules, FAMILIES, tileOf } from '../js/modules.js';
import { TOPICS } from '../js/topics.js';

const root = new URL('../', import.meta.url);
const json = (n) => JSON.parse(readFileSync(new URL(`seed_data/${n}.json`, root), 'utf8'));
const db = {
  presets: json('presets_campo').presets, families: json('consumables').families, positions: json('positions').positions,
  criteria: json('acceptance_criteria'), defects: json('defects').defects, terms: json('glossary').terms,
  standards: json('standards').standards, grinding: json('grinding'), equivalence: json('equivalence'),
};

test('shop rules', () => {
  assert.equal(ampsRule(5), 100);
  assert.deepEqual(throat(10), { min: 5, max: 7 });
});

test('heat input', () => {
  assert.equal(travelSpeed(100, 20), 300);
  assert.equal(heatInput({ volts: 23, amps: 200, speed: 300, k: 0.8 }).toFixed(3), '0.736');
  assert.equal(heatInput({ volts: 23, amps: 200, speed: null, k: 0.8 }), null);
});

test('ISO 5817 limits: formula, cap, thin sheet, not permitted', () => {
  const by = (code) => db.criteria.items.find((i) => i.code === code).iso;
  assert.equal(isoLimit(by('501').D, 10).value, 1);
  assert.equal(isoLimit(by('501').B, 8).value, 0.4);
  assert.equal(isoLimit(by('501').B, 2).permitted, false);
  assert.equal(isoLimit(by('502').C, 10, 12).value, 2.8);
  assert.equal(isoLimit(by('507').D, 30).value, 5);
});

test('golden rule and left-handed mirroring', () => {
  assert.deepEqual([travel({ process: '136', position: 'PA', hand: 'R' }).direction, travel({ process: '135', position: 'PA', hand: 'R' }).direction], ['LR', 'RL']);
  assert.equal(travel({ process: '111', position: 'PC', hand: 'L' }).direction, 'RL');
  assert.equal(travel({ process: '135', position: 'PF', hand: 'L' }).direction, 'UP');
  assert.equal(mirror('LR', 'L'), 'RL');
  assert.equal(mirror('UP', 'L'), 'UP');
});

test('decoder: every example label is recognised with the right process', () => {
  for (const family of db.families) {
    for (const example of family.examples) assert.equal(decode(example)?.process, family.process, example);
  }
  assert.equal(decode('E42 4 B 42 H5').standard, 'EN ISO 2560-A');
  assert.equal(decode('E7018 H4 R').standard, 'AWS A5.1');
  assert.equal(decode('T 46 2 P').process, '136');
  assert.equal(decode('banana'), null);
});

test('decoder: the explained pieces rebuild the whole label', () => {
  const flat = (s) => s.replace(/[\s-]/g, '').toUpperCase();
  for (const label of [...db.families.flatMap((f) => f.examples), ...LEGENDS.map((l) => l.example), 'E7018-1 H4']) {
    assert.equal(flat(decode(label).fields.map((x) => x.code).join('')), flat(label), label);
  }
});

test('universal search finds the spec examples', () => {
  const index = buildIndex(db);
  for (const q of ['9606', 'EXC2', 'M21', 'rebarbar', 'galvanizada', 'reprise', '136', '138', 'PA', 'PB', 'PF', '3G', 'E7018', 'T 46 2 P', 'pipocando', 'roendo', 'porosidade', 'BW', 'FW']) {
    assert.ok(search(index, q).length > 0, q);
  }
});

test('preheat: EN 1011-2 method B', () => {
  assert.equal(cet({ C: 0.18, Mn: 1.4 }).toFixed(2), '0.32');
  const r = preheat({ cet: 0.32, thickness: 20, hydrogen: 5, heat: 1 });
  assert.ok(r.value >= 70 && r.value <= 74, String(r.value));
  assert.deepEqual(r.out, []);
  assert.deepEqual(preheat({ cet: 0.6, thickness: 5, hydrogen: 5, heat: 1 }).out, ['cet', 'thickness']);
});

test('consumption: 1 m of a5 fillet in 135', () => {
  const area = weldArea({ joint: 'FW', a: 5 });
  const r = consumption({ area, lengthM: 1, material: 'steel', process: '135', diameter: 1.2, wfs: 6, flow: 12 });
  assert.equal(r.deposit.toFixed(3), '0.196');
  assert.ok(r.wireM > 22 && r.wireM < 24.5, String(r.wireM));
  assert.equal(consumption({ area, lengthM: 1, material: 'steel', process: '111' }).gasL, null);
});

test('ISO 9606-1 thickness and diameter ranges', () => {
  assert.deepEqual(qualRange({ joint: 'BW', t: 10 }).thick, [3, 20]);
  assert.deepEqual(qualRange({ joint: 'BW', t: 15 }).thick, [5, null]);
  assert.deepEqual(qualRange({ joint: 'FW', t: 10 }).thick, [3, null]);
  assert.deepEqual(qualRange({ joint: 'BW', t: 8, D: 60 }).dia, [30, null]);
  assert.deepEqual(qualRange({ joint: 'BW', t: 3, D: 20 }).dia, [20, 40]);
});

test('every standard and grinding entry is complete in both languages', () => {
  for (const s of db.standards) {
    for (const k of ['title', 'summary', 'use']) assert.ok(s[k].pt && s[k].en, `${s.id} ${k}`);
    assert.equal(s.points.pt.length, s.points.en.length, s.id);
  }
  for (const g of db.grinding.items) {
    assert.ok(db.grinding.groups[g.group], g.id);
    assert.ok(['yes', 'no', 'depends'].includes(g.verdict), g.id);
  }
});

test('official texts: shipped, reflowed and navigable', () => {
  for (const s of db.standards.filter((x) => x.read)) {
    assert.ok(existsSync(new URL(`docs/${s.read}.pdf`, root)), s.read);
    const blocks = reflow(readFileSync(new URL(`docs/${s.read}.txt`, root), 'utf8'));
    assert.ok(blocks.length > 100, `${s.read}: ${blocks.length}`);
    assert.ok(contents(blocks).length >= 5, `${s.read} contents`);
  }
  const nr34 = reflow(readFileSync(new URL('docs/nr-34.txt', root), 'utf8'));
  assert.ok(contents(nr34).some((h) => h.text === '34.5 Trabalho a Quente'));
});

test('ISO ↔ AWS equivalences: every row has a position and a drawing entry', () => {
  const isos = new Set(db.positions.map((p) => p.iso));
  for (const r of db.equivalence.rows) {
    assert.ok(isos.has(r.iso) || r.iso === 'PB', r.iso);
    assert.ok(r.butt.length + r.fillet.length > 0, r.iso);
    assert.ok(r.name.pt && r.name.en, r.iso);
  }
  assert.equal(aws('PB', 'FW'), '2F');
  assert.equal(aws('PJ', 'BW'), '5G');
  assert.equal(aws('H-L045'), '6G');
  assert.equal(travel({ process: '111', position: 'PG', hand: 'R' }).direction, 'DN');
});

test('every ISO ↔ AWS code has a drawing', () => {
  for (const r of db.equivalence.rows) {
    for (const side of ['butt', 'fillet']) {
      for (const item of r[side]) {
        const html = figureFor(r, side, item);
        assert.ok(html.includes('<svg') && html.includes('</svg>'), `${r.iso} ${item.code}`);
        if (item.on === 'pipe' && side === 'fillet') assert.ok(item.pp, `${r.iso} ${item.code} needs a pipe-plate drawing`);
      }
    }
  }
});

test('colorize marks ISO orange and AWS blue without touching other text', () => {
  const html = colorize('135 · PB · 2F ↑ · 1G/1F · H-L045 · 6G ↓');
  for (const iso of ['PB', 'H-L045']) assert.ok(html.includes(`<span class="pos-iso">${iso}</span>`), iso);
  for (const code of ['2F ↑', '1G/1F', '6G ↓']) assert.ok(html.includes(`<span class="pos-aws">${code}</span>`), code);
  for (const plain of ['EN ISO 9606-1', 'PT', 'NR-15', 'ISO 5817', 'E7018', '136 Pa', 'PAC', 'OPA']) assert.equal(colorize(plain), plain, plain);
});

test('cost model: 1 m of a5 fillet in 135', () => {
  const area = weldArea({ joint: 'FW', a: 5 });
  const m = costModel({ area, lengthM: 1, material: 'steel', process: '135', diameter: 1.2, wfs: 6, duty: 0.3, flow: 12, rate: 20, consumable: 3, gas: 10, power: 5, energy: 0.2, overhead: 10, margin: 20 });
  assert.ok(Math.abs(m.hours - m.arcHours / 0.3) < 1e-9);
  assert.ok(m.hours > 0.15 && m.hours < 0.3, String(m.hours));
  assert.ok(Math.abs(m.parts.labour - m.hours * 20) < 1e-9);
  assert.ok(Math.abs(m.price - m.direct * 1.1 * 1.2) < 1e-9);
  assert.ok(Math.abs(m.perHour - m.price / m.hours) < 1e-9);
  assert.equal(costModel({ area, lengthM: 1, material: 'steel', process: '111', depositRate: 0, duty: 0.3 }), null);
  const stick = costModel({ area, lengthM: 2, material: 'steel', process: '111', depositRate: 1.2, duty: 0.25, rate: 20, consumable: 4 });
  assert.ok(stick.hours > 0 && stick.parts.gas === 0);
});

test('user data cleaning: standards, jobs, logs', () => {
  const n = cleanNorm({ id: 'x', code: 'ISO 5817', org: 'ISO', cat: 'quality', title: 'T', points: ['a', '', ' b '], url: 'javascript:alert(1)', checked: '2026-12-11' });
  assert.equal(n.id, 'c-x');
  assert.deepEqual(n.points.pt, ['a', 'b']);
  assert.equal(n.url, '');
  assert.equal(cleanNorm({ id: 'y', url: 'https://www.iso.org/x' }).url, 'https://www.iso.org/x');
  assert.equal(cleanNorm({ id: 'y', org: 'bogus' }).org, 'Outra');
  const l = cleanLog({ id: 'l', jobId: 'j', date: 'ontem', hours: '2,5', lengthM: '3', inspection: 'weird', process: '999' });
  assert.equal(l.inspection, 'pending');
  assert.equal(l.process, '');
  assert.equal(l.lengthM, 3);
  assert.match(l.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(cleanJob({ id: 'j', name: '  ', rate: 'abc' }).rate, 0);
});

test('CSV export quotes cells and blocks spreadsheet formulas', () => {
  const csv = toCsv({ name: '=1+1', client: 'A "B"; C' }, [{ date: '2026-12-11', stretch: '@cmd', welder: 'Ana', wps: '', process: '135', position: 'PF', joint: 'BW', lengthM: 2, hours: 1.5, inspection: 'ok', notes: 'linha1\nlinha2' }]);
  const [head, row] = csv.replace('\ufeff', '').trim().split('\r\n');
  assert.equal(head.split(';').length, 14);
  assert.ok(row.startsWith(`"'=1+1";"A ""B""; C"`), row);
  assert.ok(row.includes(`"'@cmd"`) && row.includes('"3G"') && row.includes('"linha1 linha2"'), row);
});

test('pdf.js is shipped with its licence and cached with the documents', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
    assert.ok(existsSync(new URL(`vendor/pdfjs/${f}`, root)), f);
    assert.ok(sw.includes(`'./vendor/pdfjs/${f}'`), `${f} not cached`);
  }
  assert.ok(readFileSync(new URL('vendor/pdfjs/LICENSE', root), 'utf8').includes('Apache License'));
});

test('service worker precaches every app file', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  const listed = [...sw.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]);
  for (const f of listed) assert.ok(existsSync(new URL(f, root)), `missing ${f}`);
  for (const dir of ['js', 'js/views', 'css', 'seed_data', 'icons', 'docs']) {
    for (const f of readdirSync(new URL(`${dir}/`, root), { withFileTypes: true })) {
      if (f.isFile()) assert.ok(listed.includes(`${dir}/${f.name}`), `not precached: ${dir}/${f.name}`);
    }
  }
});

test('unit conversions', () => {
  assert.equal(parseInch('3/32'), 0.09375);
  assert.equal(parseInch('1 1/4'), 1.25);
  assert.equal(parseInch('0,125'), 0.125);
  assert.equal(parseInch('abc'), null);
  assert.equal(inchToMm(1), 25.4);
  assert.equal(mmToFraction(3.2), '1/8');
  assert.equal(mmToFraction(2.4), '3/32');
  assert.equal(mmToFraction(31.75), '1 1/4');
  assert.ok(Math.abs(barToPsi(1) - 14.5) < 0.01 && Math.abs(psiToBar(barToPsi(7)) - 7) < 1e-9);
  assert.ok(Math.abs(lpmToCfh(10) - 21.19) < 0.01 && Math.abs(cfhToLpm(lpmToCfh(15)) - 15) < 1e-9);
  assert.equal(cToF(100), 212);
  assert.equal(fToC(32), 0);
});

test('ISO ↔ AWS training: pairs agree with the position table, questions are fair', () => {
  for (const [iso, joint, code] of POSITION_PAIRS) {
    if (joint !== 'PIPE') assert.equal(code.replace(/\s?[↑↓]/, ''), aws(iso, joint), `${iso} ${joint}`);
  }
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 200; i++) {
    const q = quizQuestion(rand);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.options.includes(q.answer));
    assert.equal(q.answer, q.toAws ? q.code : q.iso);
  }
});

test('search finds the new topics and common synonyms', () => {
  const index = buildIndex(db);
  for (const q of ['polaridade', 'amperagem', 'tonalidade', 'simbologia', 'estufa', 'polegada', 'psi', 'checklist', 'esmerilhar', 'respingos', 'eletrodo']) {
    assert.ok(search(index, q).length > 0, q);
  }
});

test('home tiles, tab families and topics point at real screens', () => {
  const app = readFileSync(new URL('js/app.js', root), 'utf8');
  const routes = new Set([...app.matchAll(/^\s{2}(\w+): \[/gm)].map((m) => m[1]));
  const hrefs = modules().map((m) => m[0]);
  assert.equal(new Set(hrefs).size, hrefs.length, 'no duplicate tiles');
  for (const href of [...hrefs, ...TOPICS.map((x) => x.route)]) assert.ok(routes.has(href.split('/')[1]), href);
  for (const family of FAMILIES()) {
    for (const [r] of family) assert.ok(routes.has(r), r);
    assert.ok(hrefs.includes(`#/${family[0][0]}`), `tile for ${family[0][0]}`);
    for (const [r] of family) assert.equal(tileOf(r), `#/${family[0][0]}`);
  }
});

test('a symptom brings the defect with cause and fix first; typos get suggestions', () => {
  const index = buildIndex(db);
  for (const q of ['poros', 'respingo', 'mordedura']) assert.ok(search(index, q)[0].defect?.fix, q);
  for (const q of ['porozidade', 'mordedira', 'polaridde']) {
    assert.equal(search(index, q).length, 0, q);
    assert.ok(suggest(index, q).length > 0, q);
  }
  assert.deepEqual(suggest(index, 'xq'), []);
});

test('own parameter notes keep machine and materials, and are searchable', () => {
  const p = cleanPreset({ id: 'a', process: ['135'], title: 'Obra', machine: 'Fronius TPS', filler: 'G4Si1', baseMaterial: 'S355', setup: 'pulsado', gasType: 'M21', thickness: '10' });
  for (const [k, v] of Object.entries({ machine: 'Fronius TPS', filler: 'G4Si1', baseMaterial: 'S355', setup: 'pulsado', gasType: 'M21', thickness: '10' })) assert.equal(p[k], v, k);
  assert.ok(search(buildIndex({ ...db, allPresets: [p] }), 'fronius').length > 0);
});

test('an adjusted built-in preset keeps hybrid process, travel and pass notes', async () => {
  const { cleanPreset } = await import('../js/store.js');
  const seed = json('presets_campo').presets.find((p) => p.id === 'hib-pf-bw');
  const out = cleanPreset({ ...seed, base: seed.id });
  assert.equal(out.id, 'u-hib-pf-bw');
  assert.deepEqual(out.process, ['138', '136']);
  assert.equal(out.direction, 'UP');
  assert.equal(out.passes[1].process, '136');
  assert.deepEqual(out.passes[0].note, seed.passes[0].note);
  assert.equal(cleanPreset(json('presets_campo').presets.find((p) => p.id === '135-pa-bw10')).thickness, '10');
  assert.deepEqual(cleanPreset({ process: ['138', '136'] }).process, ['138']);
});

test('everyday words find the new content', () => {
  const index = buildIndex(db);
  for (const q of ['distorção', 'empeno', 'arame preso', 'tungstênio', 'vazão', 'stickout', 'amperagem 3,2']) assert.ok(search(index, q).length, q);
});

test('backup requests are signed like the official AWS example, and bad settings are refused', async () => {
  globalThis.localStorage ||= { getItem: () => null, setItem: () => {} };
  const { sign, parseConfig } = await import('../js/cloud.js');
  const headers = await sign({ method: 'GET', host: 'examplebucket.s3.amazonaws.com', path: '/test.txt', region: 'us-east-1',
    keyId: 'AKIAIOSFODNN7EXAMPLE', appKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', extra: { range: 'bytes=0-9' }, now: new Date('2013-05-24T00:00:00Z') });
  assert.match(headers.authorization, /Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41$/);
  const cfg = parseConfig({ endpoint: 'https://s3.eu-central-003.backblazeb2.com/', bucket: 'meu-bucket', keyId: 'a', appKey: 'b' });
  assert.equal(cfg.region, 'eu-central-003');
  assert.equal(parseConfig({ endpoint: 'evil.example.com', bucket: 'meu-bucket', keyId: 'a', appKey: 'b' }), null);
});

test('the Backblaze set-up allows uploads only from the site, only on a private bucket', async () => {
  const { setup } = await import('../tools/ligar-backblaze.mjs');
  const sent = {};
  const fake = (type) => async (url, options = {}) => {
    const name = url.split('/').pop();
    sent[name] = options.body && JSON.parse(options.body);
    const data = {
      b2_authorize_account: { accountId: 'acc', authorizationToken: 'tok', apiInfo: { storageApi: { apiUrl: 'https://api.test', s3ApiUrl: 'https://s3.eu-central-003.backblazeb2.com' } } },
      b2_list_buckets: { buckets: [{ bucketId: 'b1', bucketType: type }] },
      b2_update_bucket: {},
    }[name];
    return { ok: true, json: async () => data };
  };
  const out = await setup('m', 'k', 'meu-bucket', fake('allPrivate'));
  assert.deepEqual(out, { endpoint: 's3.eu-central-003.backblazeb2.com' });
  assert.ok(sent.b2_update_bucket.corsRules[0].allowedOperations.includes('s3_put'));
  assert.deepEqual(sent.b2_update_bucket.corsRules[0].allowedOrigins, ['https://josesergios.github.io']);
  await assert.rejects(setup('m', 'k', 'meu-bucket', fake('allPublic')), /privado/);
});

test('every main process has a PE (4G) overhead preset with parameters', () => {
  const presets = json('presets_campo').presets;
  for (const proc of ['111', '135', '136', '138', '141']) {
    const found = presets.find((p) => p.process.includes(proc) && p.position === 'PE' && p.joint === 'BW');
    assert.ok(found && found.passes.length > 0, `missing PE preset for ${proc}`);
  }
});

test('access control: owner never expires offline, guest expires after 30 days or on revocation', async () => {
  const { hashCode, evaluateAccess, generateInviteCode, inviteUrl } = await import('../js/access.js');
  const ownerHash = await hashCode('MEU-DONO-2026');
  const guestHash = await hashCode('CARLOS-1234');
  const policy = { version: 1, offlineDays: 30, ownerHash, guests: [{ id: 'g1', name: 'Carlos', hash: guestHash }] };
  const DAY = 24 * 60 * 60 * 1000;
  const t0 = Date.UTC(2026, 0, 1);

  // Open when ownerHash is not configured yet
  assert.equal(evaluateAccess({ session: null, policy: { ownerHash: '', guests: [] } }).status, 'open');
  // Locked without session when ownerHash is set
  assert.equal(evaluateAccess({ session: null, policy }).status, 'locked');
  // Owner online and offline (even after 1 year)
  assert.equal(evaluateAccess({ session: { role: 'owner', hash: ownerHash, verifiedAt: t0 }, policy, now: t0 }).role, 'owner');
  assert.equal(evaluateAccess({ session: { role: 'owner', hash: ownerHash, verifiedAt: t0 }, policy: null, now: t0 + 365 * DAY }).status, 'ok');
  // Guest online, offline within 30 days, and expired after 31 days
  assert.equal(evaluateAccess({ session: { role: 'guest', hash: guestHash, verifiedAt: t0 }, policy, now: t0 }).status, 'ok');
  assert.equal(evaluateAccess({ session: { role: 'guest', hash: guestHash, verifiedAt: t0 }, policy: null, now: t0 + 29 * DAY }).status, 'ok');
  assert.equal(evaluateAccess({ session: { role: 'guest', hash: guestHash, verifiedAt: t0 }, policy: null, now: t0 + 31 * DAY }).reason, 'expired');
  // Revoked guest online
  assert.equal(evaluateAccess({ session: { role: 'guest', hash: guestHash, verifiedAt: t0 }, policy: { ...policy, guests: [] }, now: t0 + DAY }).reason, 'revoked');
  // Invite code & URL format
  const code = generateInviteCode('José Silva');
  assert.match(code, /^JOSE-\d{4}$/);
  assert.match(inviteUrl(code, 'https://josesergios.github.io/soldapro/'), /^https:\/\/josesergios\.github\.io\/soldapro\/\?convite=JOSE-\d{4}$/);
});
