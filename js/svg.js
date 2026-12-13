// Technical sketches drawn as inline SVG (works offline, no image files).
const wrap = (body, label, vb = '0 0 200 120') => `<svg class="sketch" viewBox="${vb}" role="img" aria-label="${label}">${body}</svg>`;
const plate = (d) => `<path class="plate" d="${d}"/>`;
const weld = (d) => `<path class="weld" d="${d}"/>`;
const mark = (d) => `<path class="mark" d="${d}"/>`;
const label = (x, y, text) => `<text class="dim" x="${x}" y="${y}">${text}</text>`;

// ---- Defects: large cross-sections, red circle on the problem, h / d / b as in the standards
const butt = plate('M8 50H96L112 94H8Z') + plate('M232 50H144L128 94H232Z');
const goodButt = weld('M96 50Q120 32 144 50L128 94Q120 102 112 94Z');
const tee = plate('M20 104H220V130H20Z') + plate('M70 8H98V104H70Z');
const spot = (x, y, r) => `<circle class="spot" cx="${x}" cy="${y}" r="${r}"/>`;
const gap = (d) => `<path class="void" d="${d}"/>`;
const dimV = (x, y1, y2, text) => `<path class="dimline" d="M${x} ${y1}V${y2}M${x - 6} ${y1}H${x + 6}M${x - 6} ${y2}H${x + 6}"/>` + label(x + 10, (y1 + y2) / 2 + 6, text);
const dimH = (x1, x2, y, text) => `<path class="dimline" d="M${x1} ${y}H${x2}M${x1} ${y - 6}V${y + 6}M${x2} ${y - 6}V${y + 6}"/>` + label((x1 + x2) / 2 - 4, y - 7, text);

const DEFECT = {
  undercut: () => butt + goodButt + gap('M80 50Q92 74 101 50ZM139 50Q148 74 160 50Z') + spot(91, 56, 19) + spot(149, 56, 19) + dimV(48, 50, 62, 'h'),
  reinforcement: () => butt + weld('M92 50Q120 2 148 50L128 94Q120 102 112 94Z') + `<path class="ref" d="M70 50H190"/>` + dimV(172, 26, 50, 'h') + dimH(92, 148, 124, 'b'),
  convexity: () => tee + weld('M98 36Q182 34 168 104H98Z') + `<path class="ref" d="M98 36L168 104"/><path class="dimline" d="M133 70L152 50"/>` + label(158, 48, 'h'),
  penetration: () => butt + weld('M96 50Q120 32 144 50L128 94Q120 130 112 94Z') + `<path class="ref" d="M80 94H170"/>` + dimV(160, 94, 112, 'h') + spot(120, 106, 17),
  porosity: () => butt + goodButt + `<circle class="void" cx="112" cy="58" r="7"/><circle class="void" cx="130" cy="68" r="5"/><circle class="void" cx="118" cy="80" r="4"/>` + spot(120, 68, 27) + label(166, 36, 'd'),
  'lack-penetration': () => plate('M8 50H96L118 78V94H8Z') + plate('M232 50H144L122 78V94H232Z') + weld('M96 50Q120 32 144 50L122 78H118Z') + gap('M118 78H122V94H118Z') + spot(120, 87, 17) + dimV(158, 78, 94, 'h'),
  misalignment: () => plate('M8 50H96L112 94H8Z') + plate('M232 28H144L128 72H232Z') + weld('M96 50Q116 24 144 28L128 72L112 94Z') + `<path class="ref" d="M144 50H224"/>` + dimV(196, 28, 50, 'h'),
  'lack-fusion': () => butt + goodButt + `<path class="void line" d="M97 51L112 92"/>` + spot(104, 72, 25),
  slag: () => butt + goodButt + `<ellipse class="void" cx="110" cy="72" rx="6" ry="10" transform="rotate(-20 110 72)"/><ellipse class="void" cx="128" cy="80" rx="9" ry="5"/>` + spot(118, 75, 24),
  crack: () => butt + goodButt + `<path class="void line" d="M120 40l-7 16 11 10-9 14 7 18"/>` + spot(119, 70, 34),
  spatter: () => butt + goodButt + [[44, 40, 6], [68, 26, 4], [30, 24, 3], [170, 28, 6], [196, 42, 4], [214, 22, 3], [158, 10, 3], [82, 8, 3]].map((q) => `<circle class="weld" cx="${q[0]}" cy="${q[1]}" r="${q[2]}"/>`).join(''),
  distortion: () => plate('M10 44L112 62V96L10 78Z') + plate('M230 44L128 62V96L230 78Z') + weld('M112 62Q120 52 128 62V96H112Z') + `<path class="ref" d="M10 78H230"/>` + mark('M30 108Q26 96 30 86M30 86l-7 8M30 86l7 8M210 108Q214 96 210 86M210 86l-7 8M210 86l7 8'),
  wirejam: () => `<circle class="plate" cx="56" cy="44" r="26"/><circle class="plate" cx="56" cy="98" r="26"/>` + plate('M168 62H232V80H168Z') + `<path class="dimline" d="M4 71H62"/><path class="void line" d="M62 71C96 20 138 30 112 70S70 128 118 110S168 34 134 40S92 104 150 90L168 71"/>` + spot(118, 72, 52),
  fillet: () => tee + weld('M98 44L160 104H98Z'),
};
export const defectSvg = (kind, name) => wrap((DEFECT[kind] || DEFECT.fillet)(), name, '0 0 240 138');

// ---- Joint in position, with travel direction ---------------------------
// Simple oblique 3D: x right, y up, z towards the welder. Plates are prisms.
const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
const SEAM_X = { axis: 'x', from: -75, to: 75 };
const SEAM_Y = { axis: 'y', from: -55, to: 55 };
// Sections are [z, y] for horizontal seams and [x, z] for vertical seams.
const SCENES = {
  // Butt joints with a V bevel. `root` is the bottom of the groove in the section plane.
  'BW-PA': { ...SEAM_X, k: 0.65, torch: [0, 1, 0.2], size: 14, shift: [0, -26], legs: [[-1, 0], [1, 0]], root: [0, -13], parts: [[[-52, -14], [-3, -14], [-14, 0], [-52, 0]], [[3, -14], [52, -14], [52, 0], [14, 0]]] },
  'BW-PC': { ...SEAM_X, k: 0.4, torch: [0, 0.1, 1], size: 14, reach: 90, shift: [0, -28], legs: [[0, 1], [0, -1]], root: [-13, 0], parts: [[[-14, 3], [0, 14], [0, 54], [-14, 54]], [[-14, -3], [-14, -54], [0, -54], [0, -14]]] },
  'BW-PE': { ...SEAM_X, k: -0.65, torch: [0, -1, 0.2], size: 14, shift: [0, 28], legs: [[-1, 0], [1, 0]], root: [0, 13], parts: [[[-52, 0], [-14, 0], [-3, 14], [-52, 14]], [[14, 0], [52, 0], [52, 14], [3, 14]]] },
  'BW-PF': { ...SEAM_Y, k: 0.4, torch: [0.1, 0, 1], size: 14, reach: 90, shift: [30, 0], legs: [[-1, 0], [1, 0]], root: [0, -13], parts: [[[-64, -14], [-3, -14], [-14, 0], [-64, 0]], [[3, -14], [64, -14], [64, 0], [14, 0]]] },
  // Fillets: `legs` are the directions of the two plate faces in the section plane; `shift` places the arrow on screen.
  // A V-shaped trough hides itself in this projection, so FW-PA is drawn by hand.
  'FW-PA': {
    axis: 'x', from: -70, to: 70, k: 0.3, torch: [0, 1, 0.2], reach: 52, shift: [0, -20], parts: [],
    legs: [[-0.45, 0.8], [0.7, -0.55]],
    draw: '<path class="plate f1" d="M40 80H180L196 18H56Z"/><path class="plate f2" d="M56 18H196V10H56Z"/><path class="plate f3" d="M40 80H180L164 114H24Z"/><path class="plate f2" d="M24 114H164V124H24Z"/><path class="plate f3" d="M164 114L180 80V90L164 124Z"/>',
  },
  'FW-PB': { ...SEAM_X, k: 0.5, torch: [0, 0.75, 0.65], reach: 62, shift: [0, -22], legs: [[1, 0], [0, 1]], parts: [rect(-14, 0, -14, 56), rect(0, 52, -14, 0)] },
  'FW-PD': { ...SEAM_X, k: -0.5, torch: [0, -0.75, 0.65], reach: 62, shift: [0, 24], legs: [[1, 0], [0, -1]], parts: [rect(-14, 0, -56, 14), rect(0, 52, 0, 14)] },
  'FW-PF': { ...SEAM_Y, k: 0.4, torch: [0.7, -0.1, 0.7], reach: 95, shift: [24, 0], legs: [[1, 0], [0, 1]], parts: [rect(-62, 62, -14, 0), rect(-14, 0, 0, 52)] },
};

/** Joint type used when a preset does not say BW or FW. */
export const jointFor = (position, joint) => (['PH', 'PJ', 'H-L045', 'J-L045'].includes(position) ? 'PIPE' : joint || (position === 'PB' || position === 'PD' ? 'FW' : 'BW'));

const num = (q) => q.map((n) => n.toFixed(1)).join(' ');
const arrow = (x1, y1, x2, y2) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const head = [a + 2.6, a - 2.6].map((h) => num([x2 + 12 * Math.cos(h), y2 + 12 * Math.sin(h)]));
  const d = `M${num([x1, y1])}L${num([x2, y2])}M${head[0]}L${num([x2, y2])}L${head[1]}`;
  return `<path class="halo" d="${d}"/>` + mark(d);
};

/** Welding torch from the arc (screen point) towards the hand: wire, nozzle and body. */
const torch = ([x1, y1], [x2, y2]) => {
  const at = (f) => num([x1 + (x2 - x1) * f, y1 + (y2 - y1) * f]);
  return `<g class="torch"><path class="wire-tip" d="M${at(0)}L${at(0.24)}"/><path class="nozzle" d="M${at(0.26)}L${at(0.56)}"/><path class="grip" d="M${at(0.6)}L${at(1)}"/></g><circle class="spark" cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="4.5"/>`;
};

function plateScene(sc, direction, technique) {
  const skew = sc.skew || 0.5;
  const view = [skew, sc.k, 1];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const px = ([x, y, z]) => [110 + x - skew * z, 80 - y + sc.k * z];
  const pts = (list) => list.map((q) => num(px(q))).join('L');
  const point = (u, v, w) => (sc.axis === 'x' ? [w, v, u] : [u, w, v]);
  const mean = (list) => [0, 1, 2].map((i) => list.reduce((n, q) => n + q[i], 0) / list.length);

  const solids = sc.parts.map((section) => {
    const ends = [sc.from, sc.to].map((w) => section.map(([u, v]) => point(u, v, w)));
    const centre = mean(ends.flat());
    const faces = [...ends, ...section.map((_, i) => {
      const j = (i + 1) % section.length;
      return [ends[0][i], ends[0][j], ends[1][j], ends[1][i]];
    })];
    const body = faces.map((face) => {
      const [a, b, c] = face;
      const e = [0, 1, 2].map((i) => b[i] - a[i]);
      const f = [0, 1, 2].map((i) => c[i] - a[i]);
      let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const out = mean(face).map((q, i) => q - centre[i]);
      if (dot(n, out) < 0) n = n.map((q) => -q);
      if (dot(n, view) <= 0) return '';
      const len = Math.hypot(...n);
      const shade = n[1] / len > 0.5 || n[1] / len < -0.5 ? 'f1' : n[2] / len > 0.5 ? 'f2' : 'f3';
      return `<path class="plate ${shade}" d="M${pts(face)}Z"/>`;
    }).join('');
    return { depth: dot(centre, view), body };
  });

  const plates = sc.draw || solids.sort((a, b) => a.depth - b.depth).map((q) => q.body).join('');
  const at = (w) => (sc.axis === 'x' ? [w, 0, 0] : [0, w, 0]);
  const sign = direction === 'RL' || direction === 'DN' ? -1 : 1; // LR and UP travel towards +axis
  const start = sign > 0 ? sc.from : sc.to;
  const length = sc.to - sc.from;
  const along = (f) => start + sign * length * f;
  const line = (cls, a, b) => `<path class="${cls}" d="M${pts([at(a), at(b)])}"/>`;
  let out = plates + line('joint', sc.from, sc.to);
  if (!direction) return out;

  // Bead in relief: a strip with ripples that ends at the arc, with its cross-section at the front.
  const done = along(0.45);
  const size = sc.size || 13;
  const leg = (i, w) => point(sc.legs[i][0] * size, sc.legs[i][1] * size, w);
  const root = point(...(sc.root || [0, 0]), done);
  out += `<path class="fillet" d="M${pts([leg(0, start), leg(0, done), leg(1, done), leg(1, start)])}Z"/>`;
  for (let w = start + sign * 9; sign * (done - w) > 2; w += sign * 9) {
    const bulge = point(...[0, 1].map((i) => (sc.legs[0][i] + sc.legs[1][i]) * size * 0.5), w + sign * 8);
    out += `<path class="ripple" d="M${num(px(leg(0, w)))}Q${num(px(bulge))} ${num(px(leg(1, w)))}"/>`;
  }
  out += `<path class="fillet end" d="M${pts([root, leg(0, done), leg(1, done)])}Z"/>`;

  const lean = direction === 'UP' ? -16 : direction === 'DN' ? 16 : technique === 'drag' ? 28 : -28; // handle offset along travel
  const reach = sc.reach || 54;
  const handle = at(done).map((q, i) => q + sc.torch[i] * reach + (i === (sc.axis === 'x' ? 0 : 1) ? sign * lean : 0));
  // Same on-screen torch length in every position (the 3D projection would foreshorten some).
  const [arc, end] = [px(at(done)), px(handle)];
  const scale = 60 / Math.hypot(end[0] - arc[0], end[1] - arc[1]);
  out += torch(arc, arc.map((q, i) => q + (end[i] - q) * scale));

  const shift = sc.shift || [sc.torch[0] * 16 - sc.torch[2] * 8, -sc.torch[1] * 16 + sc.torch[2] * 8];
  const [a1, a2] = [along(0.58), along(0.97)].map((w) => px(at(w)).map((q, i) => q + shift[i]));
  return out + arrow(a1[0], a1[1], a2[0], a2[1]);
}

// ---- Cross-section: where the torch sits relative to the plates --------------
const SECTIONS = {
  FW: {
    PA: { plates: ['M66 22L110 66L102 74L58 30Z', 'M154 22L110 66L118 74L162 30Z'], weld: 'M110 66L97 53H123Z', torch: [[110, 52], [110, 4]], angle: '45° | 45°', at: [158, 66] },
    PB: { plates: ['M66 6H82V66H66Z', 'M66 66H162V82H66Z'], weld: 'M82 66V46L102 66Z', torch: [[93, 55], [134, 14]], angle: '45°', at: [140, 44] },
    PD: { plates: ['M66 6H162V22H66Z', 'M66 22H82V84H66Z'], weld: 'M82 22H102L82 42Z', torch: [[93, 33], [134, 74]], angle: '45°', at: [140, 48] },
    PF: { plates: ['M56 6H170V22H56Z', 'M66 22H82V80H66Z'], weld: 'M82 22H102L82 42Z', torch: [[93, 33], [134, 74]], angle: '45°', at: [140, 48], top: true },
  },
  BW: {
    PA: { plates: ['M30 42H92L106 72H30Z', 'M190 42H128L114 72H190Z'], weld: 'M92 42Q110 28 128 42L114 72H106Z', torch: [[110, 34], [110, 2]], angle: '90°', at: [132, 22] },
    PC: { plates: ['M66 2H96V30L66 42Z', 'M66 88H96V60L66 48Z'], weld: 'M66 42L96 30Q112 45 96 60L66 48Z', torch: [[106, 45], [160, 45]], angle: '90°', at: [124, 30] },
    PE: { plates: ['M30 48H92L106 18H30Z', 'M190 48H128L114 18H190Z'], weld: 'M92 48Q110 62 128 48L114 18H106Z', torch: [[110, 57], [110, 89]], angle: '90°', at: [132, 74] },
    PF: { plates: ['M30 18H106L92 48H30Z', 'M190 18H114L128 48H190Z'], weld: 'M106 18H114L128 48Q110 62 92 48Z', torch: [[110, 57], [110, 89]], angle: '90°', at: [132, 74], top: true },
  },
};
const sectionFor = (position, joint) => SECTIONS[jointFor(position, joint)]?.[position === 'PG' ? 'PF' : position];

export const hasSection = (position, joint) => !!sectionFor(position, joint);
export const sectionSeenFromAbove = (position, joint) => !!sectionFor(position, joint)?.top;

export function sectionSvg(position, joint, name) {
  const c = sectionFor(position, joint);
  const body = c.plates.map((d) => `<path class="plate f2" d="${d}"/>`).join('') + weld(c.weld) +
    torch(c.torch[0], c.torch[1]) + `<text class="angle" x="${c.at[0]}" y="${c.at[1]}">${c.angle}</text>`;
  return wrap(body, name, '0 0 220 90');
}

const pipeBead = (d) => `<path class="pipebead" d="${d}"/><path class="piperipple" d="${d}"/>`;

function pipeScene(position, direction) {
  const horizontal = '<rect class="plate f2" x="24" y="40" width="152" height="80"/><ellipse class="plate f3" cx="176" cy="80" rx="16" ry="40"/><ellipse class="void" cx="176" cy="80" rx="10" ry="30"/>';
  const seam = '<path class="joint" d="M104 40Q72 80 104 120"/>';
  if (position === 'PA') {
    return horizontal + seam + pipeBead('M104 40Q92 52 88 70') + torch([104, 40], [104, -2]) +
      arrow(120, 24, 78, 28) + `<path class="mark" d="M204 50q18 30 0 60M204 96v14l13-4"/>`;
  }
  if (position === 'PH') {
    return horizontal + seam + pipeBead('M104 120Q89 101 88 82') + torch([88, 82], [30, 102]) +
      `<path class="halo" d="M134 118q32-38 0-76M134 56v-14l14 3"/><path class="mark" d="M134 118q32-38 0-76M134 56v-14l14 3"/>` +
      label(108, 32, '12h') + label(110, 142, '6h');
  }
  if (position === 'PJ') {
    return horizontal + seam + pipeBead('M104 40Q89 59 88 78') + torch([88, 78], [30, 58]) +
      `<path class="halo" d="M134 42q32 38 0 76M134 104v14l14-3"/><path class="mark" d="M134 42q32 38 0 76M134 104v14l14-3"/>` +
      label(108, 32, '12h') + label(110, 142, '6h');
  }
  if (position === 'H-L045' || position === 'J-L045') return `<g transform="rotate(-35 110 80)">${horizontal}${seam}</g>` + label(24, 150, '45°') + '<path class="ref" d="M10 156H210"/>';
  // PC: vertical pipe, horizontal joint around it
  const vertical = '<rect class="plate f2" x="62" y="22" width="96" height="128"/><ellipse class="plate f1" cx="110" cy="22" rx="48" ry="14"/><ellipse class="void" cx="110" cy="22" rx="36" ry="9"/><path class="joint" d="M62 76q48 28 96 0"/>';
  if (!direction) return vertical;
  const body = vertical + pipeBead('M62 76q22 13 46 14') + torch([108, 90], [140, 138]) + arrow(124, 112, 176, 92);
  // The direction is drawn left-to-right and mirrored when needed.
  return direction === 'RL' ? `<g transform="translate(220 0) scale(-1 1)">${body}</g>` : body;
}

// ---- Fillets of a pipe welded onto a plate (1FR, 2FR, 2F, 4F, 5F) -------------
const pbead = (d) => `<path class="pbead" d="${d}"/><path class="pripple" d="${d}"/>`;
const curved = (d, head) => `<path class="halo" d="${d}${head}"/><path class="mark" d="${d}${head}"/>`;

const PIPE_PLATE = {
  // Vertical pipe standing on a horizontal plate.
  '1FR': () => {
    const base = '<path class="plate f1" d="M16 112H132L200 92H84Z"/><path class="plate f2" d="M16 112H132V124H16Z"/><path class="plate f3" d="M132 112L200 92V104L132 124Z"/>' +
      '<rect class="plate f2" x="90" y="34" width="40" height="66"/><ellipse class="plate f1" cx="110" cy="34" rx="20" ry="7"/><ellipse class="void" cx="110" cy="34" rx="14" ry="4.5"/>';
    return base + pbead('M90 100A20 7 0 0 0 130 100') + torch([110, 107], [58, 72]) + curved('M82 26Q110 4 138 26', 'm0 0l-3-11m3 11l-11-1');
  },
  '2F-pipe': () => PIPE_PLATE['1FR']().replace(/<path class="halo" d="M82 26[^>]*\/><path class="mark" d="M82 26[^>]*\/>/, '') + arrow(58, 142, 162, 142),
  // Horizontal pipe against a vertical plate.
  '2FR': () => pipeOnWall() + pbead('M140 54Q122 77 140 100') + torch([134, 56], [92, 8]) + curved('M80 36Q54 77 80 118', 'm0 0l-1-12m1 12l-11-5'),
  '5F-up': () => pipeOnWall() + pbead('M140 54Q122 77 140 100') + torch([131, 77], [96, 126]) + arrow(104, 108, 104, 40),
  '5F-down': () => pipeOnWall() + pbead('M140 54Q122 77 140 100') + torch([131, 77], [96, 30]) + arrow(104, 44, 104, 112),
  // Pipe hanging from a plate above (overhead).
  '4F-pipe': () =>
    '<path class="plate f1" d="M20 40H200L182 54H38Z"/><path class="plate f2" d="M20 24H200V40H20Z"/>' +
    '<rect class="plate f2" x="90" y="48" width="40" height="92"/><ellipse class="plate f3" cx="110" cy="140" rx="20" ry="7"/><ellipse class="void" cx="110" cy="140" rx="14" ry="4.5"/>' +
    pbead('M90 48Q110 62 130 48') + torch([110, 56], [150, 100]) + arrow(40, 76, 80, 76),
};
function pipeOnWall() {
  return '<path class="plate f2" d="M140 10H200V140H140Z"/><path class="plate f3" d="M200 10l8-5V135l-8 5Z"/>' +
    '<rect class="plate f2" x="52" y="54" width="88" height="46"/><ellipse class="plate f3" cx="52" cy="77" rx="9" ry="23"/><ellipse class="void" cx="52" cy="77" rx="5" ry="16"/>';
}

/** Pipe-on-plate fillet drawing by AWS code: '1FR', '2FR', '2F-pipe', '4F-pipe', '5F-up', '5F-down'. */
export const pipePlateSvg = (kind, name) => wrap(PIPE_PLATE[kind](), name, '0 0 220 160');
export const PIPE_PLATE_KINDS = Object.keys(PIPE_PLATE);

/** Illustration of the plate or pipe held in `position`, welded towards `direction`. */
export function jointSvg({ position, joint, direction, technique }, label) {
  const type = jointFor(position, joint);
  const scene = SCENES[`${type}-${position === 'PG' ? 'PF' : position}`];
  const body = scene ? plateScene(scene, direction, technique) : pipeScene(position, direction);
  return wrap(body, label, '0 0 220 160');
}

const WEAVE = {
  circle: 'M18 45' + 'c16-30 42 18 14 24c-18 2-8-34 16-24'.repeat(5),
  spiral: 'M18 45' + 'c24-36 44 20 10 26c-24 2-14-38 20-26'.repeat(5),
  zigzag: 'M18 68' + 'l14-46l14 46'.repeat(6),
  moon: 'M18 28' + 'q15 62 30 0'.repeat(6),
  triangle: 'M18 68' + 'l18-46l18 46h-12'.repeat(7),
};
/** Weave pattern between the two edges of the joint: green dot = start, arrow = advance. */
export const weaveSvg = (kind, name) => wrap(
  '<path class="ref" d="M8 14H232M8 76H232"/>' + `<path class="weave" d="${WEAVE[kind]}"/>` +
  `<circle class="start" cx="18" cy="${kind === 'moon' ? 28 : kind === 'zigzag' || kind === 'triangle' ? 68 : 45}" r="6"/>` + arrow(204, 45, 232, 45),
  name, '0 0 240 90');

/** Torch direction simulator: side view with the torch tilt and the travel arrow. */
export function travelSvg({ direction, technique, angle }, name) {
  const ripples = (n, step) => Array.from({ length: n }, (_, i) => step(i)).join('');
  if (direction === 'DN') {
    return wrap(
      plate('M140 4H176V150H140Z') + weld('M140 4h-16q-2 70 16 74Z') + ripples(5, (i) => `<path class="ripple" d="M139 ${12 + i * 12}q-8 8-13 0"/>`) +
      torch([132, 76], [62, 52]) + '<path class="ref" d="M132 76H50"/>' + label(52, 100, angle) + arrow(208, 22, 208, 132),
      name, '0 0 240 154');
  }
  if (direction === 'UP') {
    return wrap(
      plate('M140 4H176V150H140Z') + weld('M140 76q-18 4-16 74h16Z') + ripples(5, (i) => `<path class="ripple" d="M139 ${92 + i * 12}q-8-8-13 0"/>`) +
      torch([132, 78], [62, 102]) + '<path class="ref" d="M132 78H50"/>' + label(52, 70, angle) + arrow(208, 132, 208, 22),
      name, '0 0 240 154');
  }
  // Drawn left-to-right and mirrored for right-to-left. Drag: tip aims back at the bead; push: aims ahead.
  const flip = (x) => (direction === 'RL' ? 240 - x : x);
  const handX = technique === 'drag' ? 160 : 80;
  const body =
    plate('M8 104H232V128H8Z') + weld('M16 104q8-18 30-18h50q18 2 24 18Z') + ripples(6, (i) => `<path class="ripple" d="M${34 + i * 13} 88q9 8 0 15"/>`) +
    '<path class="ref" d="M120 100V14"/>' + torch([120, 100], [handX, 18]) + arrow(134, 142, 224, 142);
  return wrap((direction === 'RL' ? `<g transform="translate(240 0) scale(-1 1)">${body}</g>` : body) +
    label(flip(technique === 'drag' ? 176 : 64) - 24, 48, angle), name, '0 0 240 154');
}
