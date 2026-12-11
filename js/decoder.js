// Consumable label decoder. Pure module. Texts are [pt, en] pairs.
const STRENGTH = { 35: [355, '440–570'], 38: [380, '470–600'], 42: [420, '500–640'], 46: [460, '530–680'], 50: [500, '560–720'] };
const IMPACT = { Z: null, A: '+20', 0: '0', 2: '−20', 3: '−30', 4: '−40', 5: '−50', 6: '−60' };
const POS = {
  1: ['Todas as posições', 'All positions'],
  2: ['Todas, exceto vertical descendente', 'All except vertical down'],
  3: ['Topo plano; filete plano e horizontal', 'Flat butt; flat and horizontal fillet'],
  4: ['Topo e filete planos', 'Flat butt and fillet'],
  5: ['Vertical descendente e as da classe 3', 'Vertical down plus class 3'],
};
const COATING = {
  A: ['Ácido', 'Acid'], C: ['Celulósico', 'Cellulosic'], R: ['Rutílico', 'Rutile'], RR: ['Rutílico espesso', 'Thick rutile'],
  RC: ['Rutílico-celulósico', 'Rutile-cellulosic'], RA: ['Rutílico-ácido', 'Rutile-acid'], RB: ['Rutílico-básico', 'Rutile-basic'], B: ['Básico', 'Basic'],
};
const RECOVERY = {
  1: ['≤105%', 'CA/CC'], 2: ['≤105%', 'CC'], 3: ['105–125%', 'CA/CC'], 4: ['105–125%', 'CC'],
  5: ['125–160%', 'CA/CC'], 6: ['125–160%', 'CC'], 7: ['>160%', 'CA/CC'], 8: ['>160%', 'CC'],
};
const CORE = {
  R: ['Rutílico, escória de solidificação lenta', 'Rutile, slow-freezing slag', '136'],
  P: ['Rutílico, escória de solidificação rápida (boa em posição)', 'Rutile, fast-freezing slag (positional)', '136'],
  B: ['Básico', 'Basic', '136'],
  M: ['Núcleo metálico (Metal Cored), sem escória', 'Metal cored, no slag', '138'],
  V: ['Autoprotegido', 'Self-shielded', '114'], W: ['Autoprotegido', 'Self-shielded', '114'],
  Y: ['Autoprotegido', 'Self-shielded', '114'], Z: ['Outro tipo', 'Other type', '136'],
};
const GAS = {
  M: ['Mistura Ar/CO₂', 'Ar/CO₂ mix'], C: ['CO₂', 'CO₂'], M21: ['Mistura M21 (Ar + 15–25% CO₂)', 'M21 mix (Ar + 15–25% CO₂)'],
  M20: ['Mistura M20 (Ar + 5–15% CO₂)', 'M20 mix (Ar + 5–15% CO₂)'], C1: ['CO₂ puro (C1)', 'Pure CO₂ (C1)'], N: ['Sem gás', 'No gas'],
};

const f = (labelPt, labelEn, pt, en = pt) => ({ label: [labelPt, labelEn], value: [pt, en] });
const strength = (s) => f('Limite elástico mín.', 'Min. yield strength', `${STRENGTH[s][0]} MPa (Rm ${STRENGTH[s][1]} MPa)`);
const impact = (i) =>
  f('Resiliência (47 J)', 'Impact (47 J)', IMPACT[i] === null ? 'Sem requisito' : `${IMPACT[i]} °C`, IMPACT[i] === null ? 'No requirement' : `${IMPACT[i]} °C`);
const hydrogen = (h) => f('Hidrogénio difusível', 'Diffusible hydrogen', `≤ ${h} ml / 100 g`);
const tensile = (xx) => f('Resistência à tração mín.', 'Min. tensile strength', `${xx} ksi (≈ ${{ 60: 430, 70: 490, 80: 550, 90: 620 }[xx]} MPa)`);

const ALERT_BASIC = ['Básico: guardar seco / estufa conforme o fabricante. Usar CC+.', 'Basic: keep dry / bake per manufacturer. Use DC+.'];
const ALERT_CEL = ['Celulósico: NÃO levar à estufa. Muito hidrogénio.', 'Cellulosic: do NOT oven-bake. High hydrogen.'];

const AWS_COATING = {
  10: ['Celulósico (sódio)', 'Cellulosic (sodium)', 'CC+ / DCEP'], 11: ['Celulósico (potássio)', 'Cellulosic (potassium)', 'CA ou CC+ / AC or DCEP'],
  12: ['Rutílico (sódio)', 'Rutile (sodium)', 'CA ou CC− / AC or DCEN'], 13: ['Rutílico (potássio)', 'Rutile (potassium)', 'CA ou CC / AC or DC±'],
  14: ['Rutílico com pó de ferro', 'Iron-powder rutile', 'CA ou CC / AC or DC±'], 15: ['Básico (sódio)', 'Basic (sodium)', 'CC+ / DCEP'],
  16: ['Básico (potássio)', 'Basic (potassium)', 'CA ou CC+ / AC or DCEP'], 18: ['Básico com pó de ferro', 'Iron-powder basic', 'CA ou CC+ / AC or DCEP'],
  24: ['Rutílico, muito pó de ferro', 'High iron-powder rutile', 'CA ou CC / AC or DC±'], 27: ['Ácido, muito pó de ferro', 'High iron-powder acid', 'CA ou CC / AC or DC'],
  28: ['Básico, muito pó de ferro', 'High iron-powder basic', 'CA ou CC+ / AC or DCEP'],
};

// Tags a field with the piece of the label it explains.
const c = (code, field) => ({ code: code.toUpperCase(), ...field });
const electrode = f('Tipo', 'Type', 'Elétrodo revestido', 'Covered electrode');
const alloyField = f('Liga adicional', 'Extra alloy', 'Ni = níquel (mais tenacidade a frio) · Mo = molibdénio', 'Ni = nickel (low-temperature toughness) · Mo = molybdenum');
const positionAws = (p) => f('Posições', 'Positions', ...(p === '1' ? POS[1] : ['Plana e horizontal', 'Flat and horizontal']));
const toughness = f('Tenacidade', 'Toughness', 'Melhor resiliência a baixa temperatura', 'Improved low-temperature toughness');

const PARSERS = [
  // EN ISO 2560-A: E 42 4 B 42 H5
  [/^(E)(35|38|42|46|50)([ZA023456])(\d?(?:Ni|Mo)\d?)?(RR|RC|RA|RB|A|C|R|B)([1-8])?([1-5])?(?:H(5|10|15))?$/i, (m) => {
    const [, e, s, i, alloy, coat, rec, pos, h] = m;
    const k = coat.toUpperCase();
    const fields = [c(e, electrode), c(s, strength(s)), c(i, impact(i.toUpperCase()))];
    if (alloy) fields.push(c(alloy, alloyField));
    fields.push(c(coat, f('Revestimento', 'Coating', ...COATING[k])));
    if (rec) fields.push(c(rec, f('Rendimento / corrente', 'Recovery / current', `${RECOVERY[rec][0]} · ${RECOVERY[rec][1]}`)));
    if (pos) fields.push(c(pos, f('Posições', 'Positions', ...POS[pos])));
    if (h) fields.push(c(`H${h}`, hydrogen(h)));
    return { standard: 'EN ISO 2560-A', process: '111', fields, alerts: k === 'B' ? [ALERT_BASIC] : k === 'C' ? [ALERT_CEL] : [] };
  }],
  // EN ISO 17632-A: T 46 2 P M21 1 H5
  [/^(T)(35|38|42|46|50)([ZA023456])(\d?(?:Ni|Mo)\d?)?([RPBMVWYZ])(M2[01]|C1|M|C|N)?([1-5])?(?:H(5|10|15))?$/i, (m) => {
    const [, tube, s, i, alloy, core, gas, pos, h] = m;
    const k = CORE[core.toUpperCase()];
    const fields = [c(tube, f('Tipo', 'Type', 'Arame tubular', 'Tubular cored wire')), c(s, strength(s)), c(i, impact(i.toUpperCase()))];
    if (alloy) fields.push(c(alloy, alloyField));
    fields.push(c(core, f('Núcleo', 'Core', k[0], k[1])));
    if (gas) fields.push(c(gas, f('Gás', 'Gas', ...GAS[gas.toUpperCase()])));
    if (pos) fields.push(c(pos, f('Posições', 'Positions', ...POS[pos])));
    if (h) fields.push(c(`H${h}`, hydrogen(h)));
    return { standard: 'EN ISO 17632-A', process: k[2], fields, alerts: [] };
  }],
  // AWS A5.1: E7018 H4 R
  [/^(E)(60|70)(1|2)(\d)(-1)?(?:H(4|8|16))?(R)?$/i, (m) => {
    const [, e, xx, p, last, low, h, r] = m;
    const k = AWS_COATING[Number(`${p}${last}`)];
    if (!k) return null;
    const fields = [
      c(e, electrode),
      c(xx, tensile(xx)),
      c(p, positionAws(p)),
      c(last, f(`Revestimento e corrente (lê-se "${p}${last}")`, `Coating and current (read as "${p}${last}")`, `${k[0]} · ${k[2]}`, `${k[1]} · ${k[2]}`)),
    ];
    if (low) fields.push(c(low, toughness));
    if (h) fields.push(c(`H${h}`, hydrogen(h)));
    if (r) fields.push(c(r, f('Humidade', 'Moisture', 'Resistente à absorção de humidade', 'Moisture resistant')));
    const alerts = /^Básico/.test(k[0]) ? [ALERT_BASIC] : /^Celulósico/.test(k[0]) ? [ALERT_CEL] : [];
    return { standard: 'AWS A5.1', process: '111', fields, alerts };
  }],
  // AWS A5.20: E71T-1M
  [/^(E)(6|7|8)([01])(T)(-?(?:\d{1,2}|G))([MC])?(-?J)?(?:H(4|8|16))?$/i, (m) => {
    const [, e, x, p, tube, use, gas, low, h] = m;
    const n = use.replace('-', '');
    const self = ['3', '4', '6', '7', '8', '10', '11', '13', '14'].includes(n);
    const fields = [
      c(e, f('Tipo', 'Type', 'Elétrodo (arame)', 'Electrode (wire)')),
      c(x, tensile(`${x}0`)),
      c(p, positionAws(p)),
      c(tube, f('Tipo de fio', 'Wire type', 'Tubular com fluxo', 'Flux cored')),
      c(use, f('Classe de utilização', 'Usability class', `T-${n} (tipo de fluxo, gás e polaridade)`, `T-${n} (flux type, gas and polarity)`)),
    ];
    if (gas) fields.push(c(gas, f('Gás', 'Gas', ...GAS[gas.toUpperCase()])));
    if (low) fields.push(c(low, toughness));
    if (h) fields.push(c(`H${h}`, hydrogen(h)));
    return { standard: 'AWS A5.20', process: self ? '114' : '136', fields, alerts: [] };
  }],
  // AWS A5.18: ER70S-6, E70C-6M
  [/^(ER|E)(70)(S|C)(-?(?:\d|G))([MC])?(?:H(4|8|16))?$/i, (m) => {
    const [, e, xx, type, cls, gas, h] = m;
    const solid = type.toUpperCase() === 'S';
    const fields = [
      c(e, e.toUpperCase() === 'ER' ? f('Tipo', 'Type', 'Elétrodo (arame) ou vareta', 'Electrode (wire) or rod') : f('Tipo', 'Type', 'Elétrodo (arame)', 'Electrode (wire)')),
      c(xx, tensile(xx)),
      c(type, f('Tipo de fio', 'Wire type', solid ? 'S = sólido' : 'C = núcleo metálico (Metal Cored)', solid ? 'S = solid' : 'C = metal cored')),
      c(cls, f('Classe química', 'Chemistry class', `${cls.replace('-', '')} (composição e desoxidantes)`, `${cls.replace('-', '')} (chemistry and deoxidisers)`)),
    ];
    if (gas) fields.push(c(gas, f('Gás', 'Gas', ...GAS[gas.toUpperCase()])));
    if (h) fields.push(c(`H${h}`, hydrogen(h)));
    return { standard: 'AWS A5.18', process: solid ? '135' : '138', fields, alerts: [] };
  }],
  // EN ISO 14341-A: G 42 4 M21 3Si1
  [/^(G)(35|38|42|46|50)([ZA023456])(M2[01]|C1|M|C)(\d?Si\d?|\dNi\d|\dTi|\dAl|Z)$/i, (m) => {
    const [, g, s, i, gas, chem] = m;
    return {
      standard: 'EN ISO 14341-A', process: '135',
      fields: [
        c(g, f('Tipo', 'Type', 'Arame sólido para soldadura com gás', 'Solid wire for gas-shielded welding')),
        c(s, strength(s)), c(i, impact(i.toUpperCase())), c(gas, f('Gás', 'Gas', ...GAS[gas.toUpperCase()])),
        c(chem, f('Composição do fio', 'Wire chemistry', 'Si = silício; os números indicam os teores de Mn e Si', 'Si = silicon; digits indicate Mn and Si levels')),
      ],
      alerts: [],
    };
  }],
];

export function decode(label) {
  const code = String(label || '').replace(/^\s*(EN\s*ISO|ISO|AWS)[\s-]*(\d{4,5}(-[AB])?|A5\.\d+)?\s*:?/i, '').replace(/\s+/g, '');
  for (const [re, build] of PARSERS) {
    const m = code.match(re);
    if (m) return build(m);
  }
  return null;
}

// ---- Full legend: every possible letter / number, per standard --------------
const rows = (table, text) => Object.keys(table).map((k) => [k, text(table[k], k)]);
const same = (s) => [s, s];
const STRENGTH_ROWS = rows(STRENGTH, (v) => same(`≥ ${v[0]} MPa`));
const IMPACT_ROWS = ['Z', 'A', '0', '2', '3', '4', '5', '6'].map((k) => [k, IMPACT[k] === null ? ['sem requisito', 'no requirement'] : same(`47 J a ${IMPACT[k]} °C`)]);
const POS_ROWS = rows(POS, (v) => v);
const HYDROGEN_ROWS = [5, 10, 15].map((h) => [`H${h}`, same(`≤ ${h} ml / 100 g`)]);
const AWS_H_ROWS = [4, 8, 16].map((h) => [`H${h}`, same(`≤ ${h} ml / 100 g`)]);
const AWS_POS_ROWS = [['1', POS[1]], ['2', ['Plana e horizontal', 'Flat and horizontal']]];
const g = (pt, en, list) => ({ name: [pt, en], rows: list });
const STRENGTH_G = g('Resistência (limite elástico)', 'Yield strength', STRENGTH_ROWS);
const IMPACT_G = g('Impacto a frio', 'Impact temperature', IMPACT_ROWS);
const GAS_G = g('Gás', 'Gas', rows(GAS, (v) => v));

export const LEGENDS = [
  { standard: 'AWS A5.1', title: ['Elétrodo AWS', 'AWS electrode'], example: 'E7018 H4R', groups: [
    g('1ª letra', 'First letter', [['E', ['Elétrodo', 'Electrode']]]),
    g('Resistência à tração', 'Tensile strength', [['60', same('60 ksi ≈ 430 MPa')], ['70', same('70 ksi ≈ 490 MPa')]]),
    g('Posições', 'Positions', AWS_POS_ROWS),
    g('Dois últimos dígitos: revestimento e corrente', 'Last two digits: coating and current', rows(AWS_COATING, (v) => [`${v[0]} · ${v[2]}`, `${v[1]} · ${v[2]}`])),
    g('Hidrogénio', 'Hydrogen', AWS_H_ROWS),
    g('Sufixos', 'Suffixes', [['R', ['resistente à humidade', 'moisture resistant']], ['-1', ['mais tenaz a frio', 'better cold toughness']]]),
  ] },
  { standard: 'EN ISO 2560-A', title: ['Elétrodo europeu', 'European electrode'], example: 'E 42 4 B 42 H5', groups: [
    g('1ª letra', 'First letter', [['E', ['Elétrodo', 'Electrode']]]),
    STRENGTH_G, IMPACT_G,
    g('Revestimento', 'Coating', rows(COATING, (v) => v)),
    g('Rendimento e corrente', 'Recovery and current', rows(RECOVERY, (v) => same(`${v[0]} · ${v[1]}`))),
    g('Posições', 'Positions', POS_ROWS),
    g('Hidrogénio', 'Hydrogen', HYDROGEN_ROWS),
  ] },
  { standard: 'AWS A5.18', title: ['Arame sólido / metal cored AWS', 'AWS solid / metal-cored wire'], example: 'ER70S-6', groups: [
    g('Letras iniciais', 'First letters', [['E', ['Elétrodo (arame)', 'Electrode (wire)']], ['R', ['também serve como vareta (TIG)', 'also usable as rod (TIG)']]]),
    g('Resistência à tração', 'Tensile strength', [['70', same('70 ksi ≈ 490 MPa')]]),
    g('Tipo de fio', 'Wire type', [['S', ['sólido (135)', 'solid (135)']], ['C', ['núcleo metálico (138)', 'metal cored (138)']]]),
    g('Número final', 'Final number', [['-3', ['desoxidação normal', 'normal deoxidation']], ['-6', ['mais Mn e Si: tolera melhor alguma ferrugem', 'more Mn and Si: tolerates some rust']]]),
    g('Gás (só tubular)', 'Gas (cored only)', [['M', ['mistura Ar/CO₂', 'Ar/CO₂ mix']], ['C', same('CO₂')]]),
  ] },
  { standard: 'EN ISO 14341-A', title: ['Arame sólido europeu', 'European solid wire'], example: 'G 42 4 M21 3Si1', groups: [
    g('1ª letra', 'First letter', [['G', ['arame sólido com gás', 'gas-shielded solid wire']]]),
    STRENGTH_G, IMPACT_G, GAS_G,
    g('Composição', 'Chemistry', [['2Si', ['menos Mn', 'lower Mn']], ['3Si1', ['o mais comum', 'most common']], ['4Si1', ['mais Mn', 'higher Mn']]]),
  ] },
  { standard: 'AWS A5.20', title: ['Arame tubular AWS', 'AWS flux-cored wire'], example: 'E71T-1M', groups: [
    g('1ª letra', 'First letter', [['E', ['Elétrodo (arame)', 'Electrode (wire)']]]),
    g('Resistência (×10 ksi)', 'Strength (×10 ksi)', [['7', same('70 ksi ≈ 490 MPa')]]),
    g('Posições', 'Positions', [['0', ['plana e horizontal', 'flat and horizontal']], ['1', POS[1]]]),
    g('Tipo', 'Type', [['T', ['tubular', 'tubular']]]),
    g('Classe', 'Class', [['-1', ['rutílico, com gás', 'rutile, gas shielded']], ['-5', ['básico, com gás', 'basic, gas shielded']], ['-8', ['sem gás (autoprotegido)', 'self-shielded']], ['-11', ['sem gás (autoprotegido)', 'self-shielded']]]),
    g('Gás', 'Gas', [['M', ['mistura Ar/CO₂', 'Ar/CO₂ mix']], ['C', same('CO₂')]]),
  ] },
  { standard: 'EN ISO 17632-A', title: ['Arame tubular europeu', 'European cored wire'], example: 'T 46 2 P M21 1 H5', groups: [
    g('1ª letra', 'First letter', [['T', ['tubular', 'tubular']]]),
    STRENGTH_G, IMPACT_G,
    g('Núcleo', 'Core', rows(CORE, (v) => [`${v[0]} (${v[2]})`, `${v[1]} (${v[2]})`])),
    GAS_G,
    g('Posições', 'Positions', POS_ROWS),
    g('Hidrogénio', 'Hydrogen', HYDROGEN_ROWS),
  ] },
];
