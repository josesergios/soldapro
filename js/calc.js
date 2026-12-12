// Pure calculations (no DOM) — covered by tests/calc.test.mjs
export const round = (n, d = 1) => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;

/** Workshop rule for 111 / 141: ~20 A per mm. */
export const ampsRule = (t) => Math.round(t * 20);

/** Fillet throat range: 0.5t – 0.7t. */
export const throat = (t) => ({ min: round(t * 0.5), max: round(t * 0.7) });

export const HEAT_K = { '111': 0.8, '135': 0.8, '136': 0.8, '138': 0.8, '141': 0.6 };

/** HI [kJ/mm] = (V * I * 60 * k) / (1000 * v), v in mm/min. */
export function heatInput({ volts, amps, speed, k }) {
  if (![volts, amps, speed, k].every((n) => Number.isFinite(n) && n > 0)) return null;
  return (volts * amps * 60 * k) / (1000 * speed);
}

/** Travel speed in mm/min from a timed length. */
export const travelSpeed = (lengthMm, seconds) =>
  lengthMm > 0 && seconds > 0 ? (lengthMm / seconds) * 60 : null;

/**
 * ISO 5817 limit from a list of rules; the first rule whose maxT covers t wins.
 * Rule: { maxT?, np?, base?, kt?, kb?, cap?, short? }
 */
export function isoLimit(rules, t, b) {
  const rule = rules.find((r) => r.maxT === undefined || t <= r.maxT);
  if (!rule) return null;
  if (rule.np) return { permitted: false };
  let value = (rule.base || 0) + (rule.kt || 0) * t + (rule.kb || 0) * (b || 0);
  if (rule.cap !== undefined) value = Math.min(value, rule.cap);
  return { permitted: true, value: round(value, 2), short: !!rule.short };
}

/** Typical covered-electrode current windows (A) by diameter — guide only. */
export const ELECTRODE_RANGE = {
  '2.0': [40, 70], '2.5': [70, 110], '3.0': [80, 130], '3.2': [90, 140], '3.5': [100, 160], '4.0': [120, 190],
};

export const WIRE_DIAMETERS = {
  '111': ['2.0', '2.5', '3.0', '3.2', '3.5', '4.0'],
  '135': ['0.8', '1.0', '1.2', '1.6'],
  '136': ['1.0', '1.2', '1.4', '1.6'],
  '138': ['1.0', '1.2', '1.4', '1.6'],
  '141': ['1.0', '1.6', '2.0', '2.4', '3.2', '4.0'],
};

const AWS = {
  PA: { BW: '1G', FW: '1F' }, PB: { FW: '2F' }, PC: { BW: '2G' }, PD: { FW: '4F' },
  PE: { BW: '4G' }, PF: { BW: '3G', FW: '3F' }, PG: { BW: '3G', FW: '3F' }, PH: { BW: '5G' }, PJ: { BW: '5G' },
  'H-L045': { BW: '6G' }, 'J-L045': { BW: '6G' },
};

/** AWS name of an ISO 6947 position. Without a joint type, lists groove and fillet ("1G/1F"). */
export function aws(position, joint) {
  const names = AWS[position];
  return names ? names[joint] || Object.values(names).join('/') : '';
}

/** "PA · 1G" */
export const posLabel = (position, joint) => [position, aws(position, joint)].filter(Boolean).join(' · ');

/** Direction of travel. hand: 'R' | 'L'. Returns technique, direction and torch angle. */
export function travel({ process, position, hand }) {
  const slag = process === '111' || process === '136';
  if (position === 'PG' || position === 'PJ') {
    return { slag, vertical: true, down: true, technique: 'down', direction: 'DN', angle: 'WPS' };
  }
  if (position === 'PF' || position === 'PH') {
    return { slag, vertical: true, technique: 'up', direction: 'UP', angle: '5–10°' };
  }
  const forRight = slag ? 'LR' : 'RL';
  const direction = hand === 'L' ? (forRight === 'LR' ? 'RL' : 'LR') : forRight;
  return { slag, vertical: false, technique: slag ? 'drag' : 'push', direction, angle: slag ? '10–20°' : '10–15°' };
}

/** Mirrors a right-hander's recorded travel direction for left-handers. */
export const mirror = (dir, hand) =>
  hand !== 'L' || dir === 'UP' || dir === 'DN' || !dir ? dir : dir === 'LR' ? 'RL' : 'LR';

// ---- Preheat: EN 1011-2 method B (CET) -----------------------------------
export const cet = ({ C = 0, Mn = 0, Mo = 0, Cr = 0, Cu = 0, Ni = 0 }) => C + (Mn + Mo) / 10 + (Cr + Cu) / 20 + Ni / 40;

/** Tp [°C] = 697·CET + 160·tanh(d/35) + 62·HD^0.35 + (53·CET − 32)·Q − 328. `out` lists inputs outside the method's range. */
export function preheat({ cet: c, thickness: d, hydrogen: hd, heat: q }) {
  if (![c, d, hd, q].every((n) => Number.isFinite(n) && n > 0)) return null;
  const value = 697 * c + 160 * Math.tanh(d / 35) + 62 * hd ** 0.35 + (53 * c - 32) * q - 328;
  const out = [];
  if (c < 0.2 || c > 0.5) out.push('cet');
  if (d < 10 || d > 90) out.push('thickness');
  if (hd < 1 || hd > 20) out.push('hydrogen');
  if (q < 0.5 || q > 4) out.push('heat');
  return { value: Math.round(value), out };
}

// ---- Consumption -----------------------------------------------------------
export const DENSITY = { steel: 7.85, stainless: 7.9, alu: 2.7 }; // g/cm³
/** Share of the bought consumable that ends up in the weld (stubs, slag, spatter). */
export const YIELD = { '111': 0.6, '131': 0.95, '135': 0.95, '136': 0.85, '138': 0.95, '141': 0.98 };

/** Weld cross-section in mm². Fillet: a². Single-V butt: groove + gap + a cap about 1.5 mm high. */
export function weldArea({ joint, a, t, angle, gap = 0 }) {
  if (joint === 'FW') return a > 0 ? a * a : null;
  if (!(t > 0) || !(angle > 0)) return null;
  const tan = Math.tan((angle / 2) * (Math.PI / 180));
  const width = 2 * t * tan + gap;
  return t * t * tan + gap * t + (2 / 3) * (width + 2) * 1.5;
}

export function consumption({ area, lengthM, material, process, diameter, wfs, flow }) {
  if (!(area > 0) || !(lengthM > 0)) return null;
  const rho = DENSITY[material] || DENSITY.steel;
  const deposit = (area * lengthM * 1000 * rho) / 1e6; // kg
  const consumable = deposit / YIELD[process];
  const wire = ['131', '135', '136', '138'].includes(process) && diameter > 0;
  const wireM = wire ? (consumable * 1e6) / rho / ((Math.PI * diameter ** 2) / 4) / 1000 : null;
  const arcMin = wire && wfs > 0 ? wireM / wfs : null;
  const gasL = arcMin && flow > 0 ? arcMin * flow : null;
  return { deposit, consumable, wireM, arcMin, gasL };
}

// ---- Welder qualification ranges (EN ISO 9606-1, summary) -----------------
export function qualRange({ joint, t, D }) {
  if (!(t > 0)) return null;
  const thick = joint === 'FW' ? (t < 3 ? [t, 3] : [3, null]) : t < 3 ? [t, 2 * t] : t < 12 ? [3, 2 * t] : [5, null];
  const dia = D > 0 ? (D <= 25 ? [D, 2 * D] : [Math.max(0.5 * D, 25), null]) : null;
  return { thick, dia };
}

// ---- Welding cost and time ----------------------------------------------------------------------
/** Typical deposition (kg of weld metal per arc hour) when it cannot be taken from the wire feed speed. Editable in the app. */
export const DEPOSIT_RATE = { '111': 1.2, '141': 0.5 };

/**
 * Cost and time of a stretch of weld.
 * `duty` is the arc-on share of the working time (0–1): the rest is cleaning, fit-up, moving, changing electrodes.
 * Prices: rate (labour per hour), consumable (per kg), gas (per m³), energy (per kWh). overhead and margin are percentages.
 */
export function costModel({ area, lengthM, material, process, diameter, wfs, depositRate, duty, rate = 0, consumable = 0, gas = 0, flow = 0, power = 0, energy = 0, overhead = 0, margin = 0 }) {
  const c = consumption({ area, lengthM, material, process, diameter, wfs, flow });
  if (!c || !(duty > 0 && duty <= 1)) return null;
  const arcHours = c.arcMin ? c.arcMin / 60 : depositRate > 0 ? c.deposit / depositRate : null;
  if (!(arcHours > 0)) return null;
  const hours = arcHours / duty;
  const gasLiters = flow > 0 ? flow * arcHours * 60 : 0;
  const parts = {
    labour: hours * rate,
    consumable: c.consumable * consumable,
    gas: (gasLiters / 1000) * gas,
    energy: power * arcHours * energy,
  };
  const direct = parts.labour + parts.consumable + parts.gas + parts.energy;
  const price = direct * (1 + overhead / 100) * (1 + margin / 100);
  return { ...c, gasLiters, arcHours, hours, hoursPerM: hours / lengthM, parts, direct, price, perM: price / lengthM, perHour: price / hours };
}

// ---- Unit conversions ------------------------------------------------------------------------------
/** Reads inches written as "3/32", "1 1/4", "0.125" or "0,125". Returns null when it is not a number. */
export function parseInch(text) {
  const s = String(text ?? '').trim().replace(',', '.').replace(/["”]|pol|in$/gi, '').trim();
  if (!s) return null;
  const m = s.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
  if (m) return Number(m[3]) > 0 ? (Number(m[1] || 0) + Number(m[2]) / Number(m[3])) : null;
  return /^\d*\.?\d+$/.test(s) ? Number(s) : null;
}
export const inchToMm = (inch) => inch * 25.4;
/** Nearest fraction of an inch in 1/64 steps, reduced: 2.38 mm → "3/32". */
export function mmToFraction(mm) {
  let n = Math.round((mm / 25.4) * 64);
  let d = 64;
  if (n === 0) return '0';
  while (n % 2 === 0 && d > 1) { n /= 2; d /= 2; }
  const whole = Math.floor(n / d);
  const rest = n % d;
  return d === 1 ? `${n}` : whole ? `${whole} ${rest}/${d}` : `${rest}/${d}`;
}
export const barToPsi = (bar) => bar * 14.5038;
export const psiToBar = (psi) => psi / 14.5038;
/** 1 cubic foot per hour = 0.4719 L/min. */
export const lpmToCfh = (lpm) => lpm / 0.471947;
export const cfhToLpm = (cfh) => cfh * 0.471947;
export const cToF = (c) => (c * 9) / 5 + 32;
export const fToC = (f) => ((f - 32) * 5) / 9;

// ---- ISO 6947 ↔ AWS training --------------------------------------------------------------------
/** Every ISO position with its AWS name, as asked in the training screen. */
export const POSITION_PAIRS = [
  ['PA', 'BW', '1G'], ['PA', 'FW', '1F'], ['PB', 'FW', '2F'], ['PC', 'BW', '2G'], ['PD', 'FW', '4F'], ['PE', 'BW', '4G'],
  ['PF', 'BW', '3G ↑'], ['PF', 'FW', '3F ↑'], ['PG', 'BW', '3G ↓'], ['PG', 'FW', '3F ↓'],
  ['PH', 'PIPE', '5G ↑'], ['PJ', 'PIPE', '5G ↓'], ['H-L045', 'PIPE', '6G ↑'], ['J-L045', 'PIPE', '6G ↓'],
];

/** A question: the right answer plus three different wrong ones, in the order given by rand (0–1). */
export function quizQuestion(rand = Math.random) {
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const [iso, joint, code] = pick(POSITION_PAIRS);
  const toAws = rand() < 0.5;
  const answer = toAws ? code : iso;
  const pool = [...new Set(POSITION_PAIRS.map((p) => (toAws ? p[2] : p[0])))].filter((x) => x !== answer);
  const wrong = [];
  while (wrong.length < 3) {
    const w = pick(pool);
    if (!wrong.includes(w)) wrong.push(w);
  }
  const options = [...wrong];
  options.splice(Math.floor(rand() * 4), 0, answer);
  return { iso, joint, code, toAws, answer, options };
}
