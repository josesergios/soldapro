// Reference and study screens: current and oven, lens shade, symbols, conversions, checklist, training, about the data.
import { t, esc, $, chips, onChips, colorize, caution, mark } from '../core.js';
import { travel } from '../calc.js';
import { parseInch, inchToMm, mmToFraction, barToPsi, psiToBar, lpmToCfh, cfhToLpm, cToF, fToC, round, quizQuestion } from '../calc.js';

const src = (href, label) => `<a href="${href}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;
const table = (head, rows) => `<div class="eqwrap"><table class="eq"><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows
  .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;

// Polarity by process: [process, label, polarity, source level]
const POLARITY = () => {
  const plus = `<b>${t('CC+', 'DC+')}</b>`;
  const minus = `<b>${t('CC−', 'DC−')}</b>`;
  return [
    ['111', '111 · ' + t('elétrodo básico (E7018 · E 42 4 B)', 'basic electrode (E7018 · E 42 4 B)'), `${plus} ${t('(a ESAB OK 48.00 admite CC−: ver a caixa)', '(ESAB OK 48.00 also allows DC−: see the box)')}`, 'ok'],
    ['111', '111 · ' + t('rutílico (E6013)', 'rutile (E6013)'), t('Ver a caixa', 'See the box'), 'no'],
    ['135', '135 · ' + t('arame maciço MIG/MAG', 'solid wire MIG/MAG'), plus, 'pub'],
    ['136', '136 · ' + t('fluxado com gás', 'gas-shielded flux-cored'), plus, 'pub'],
    ['114', '114 · ' + t('fluxado sem gás (E71T-11, E71T-GS)', 'self-shielded flux-cored (E71T-11, E71T-GS)'), minus, 'pub'],
    ['138', '138 · metal cored', t('Ver a bobina', 'See the spool'), 'no'],
    ['141', '141 · TIG ' + t('aço e inox', 'steel and stainless'), minus, 'pub'],
    ['141', '141 · TIG ' + t('alumínio', 'aluminium'), `<b>${t('CA', 'AC')}</b>`, 'pub'],
  ];
};
const E7018 = [['2,5', '70 – 110 A'], ['3,2', '90 – 140 A'], ['4,0', '120 – 190 A']];

// TIG tungsten: [designation, colour pt, colour en, swatch, use pt, use en] (colours: EWM).
const TUNGSTEN = [
  ['WL15', 'Dourado', 'Gold', '#d4a517', 'CC e CA: aço, inox, alumínio', 'DC and AC: steel, stainless, aluminium'],
  ['WL20', 'Azul escuro', 'Dark blue', '#1e4fd6', 'CC e CA: aço, inox, alumínio', 'DC and AC: steel, stainless, aluminium'],
  ['WC20', 'Cinzento', 'Grey', '#8b929c', 'CC e CA, correntes baixas e médias', 'DC and AC, low and mid current'],
  ['WZ8', 'Branco', 'White', '#f4f4f4', 'CA: alumínio', 'AC: aluminium'],
  ['WP', 'Verde', 'Green', '#1f9d55', 'Só CA: alumínio', 'AC only: aluminium'],
  ['WT20', 'Vermelho', 'Red', '#d32f2f', 'Toriado, radioativo: evitar', 'Thoriated, radioactive: avoid'],
];
const TUNGSTEN_MAX = [['1,0', 60], ['1,6', 100], ['2,4', 220], ['3,2', 350]];

// ---- Current, polarity and electrode oven -------------------------------------------------------------
export function current(el) {
  el.innerHTML = `
    ${caution('Dados de fabricantes e guias públicos. O rótulo do consumível e a WPS mandam.', 'From manufacturers and public guides. The consumable label and the WPS rule.')}
    <section class="card"><h2>${t('Polaridade por processo', 'Polarity by process')}</h2>
      <p class="muted">${t('CC+ = porta-elétrodo ou tocha no polo positivo (+). CC− = no negativo (−).', 'DC+ = electrode holder or torch on the positive (+). DC− = on the negative (−).')}</p>
      ${table([t('Processo', 'Process'), t('Polaridade', 'Polarity')], POLARITY().map((r) => [r[1], `${r[2]} ${mark(r[3])}`]))}
      <p class="muted">${t('MIG, fluxado com gás e TIG alumínio: só uma fonte.', 'MIG, gas-shielded flux-cored and TIG aluminium: one source only.')} ${src('https://www.millerwelds.com/resources/article-library/flux-cored-welding-the-basics-for-mild-steel', 'Miller')} · ${src('https://materialwelding.com/types-of-polarity-in-smaw-mig-mag-fcaw-tig-and-saw/', 'MaterialWelding')} · ${src('https://roussakis.com.gr/wp-content/uploads/OK_48.00.pdf', 'ESAB OK 48.00')}</p>
    </section>
    <section class="card"><h2>${t('Corrente do elétrodo básico por diâmetro', 'Basic electrode current by diameter')}</h2>
      <p class="muted">${t('ESAB OK 48.00 (E7018 · E 42 4 B 42 H5). Na vertical e ao teto, um pouco abaixo.', 'ESAB OK 48.00 (E7018 · E 42 4 B 42 H5). Vertical and overhead a little lower.')}</p>
      ${table(['Ø mm', t('Corrente', 'Current')], E7018.map(([d, a]) => [d, `${a} ${mark('ok')}`]))}
      <p class="muted">${t('Cada marca tem a sua faixa: use a da sua caixa.', 'Each brand has its own range: use the one on your box.')} ${src('https://roussakis.com.gr/wp-content/uploads/OK_48.00.pdf', 'ESAB OK 48.00')}</p>
    </section>
    <section class="card"><h2>${t('Tungsténio para TIG', 'TIG tungsten')}</h2>
      ${table([t('Ponta', 'Tip'), t('Tipo', 'Type'), t('Uso', 'Use')], TUNGSTEN.map(([code, pt, en, color, usePt, useEn]) => [`<span class="swatch" style="background:${color}"></span> ${t(pt, en)}`, code, t(usePt, useEn)]))}
      <p class="muted">${t('Cores e usos', 'Colours and uses')} ${mark('pub')} ${src('https://www.ewm-group.com/en/specialised-knowledge/colour-codes-for-tungsten-electrodes.html', 'EWM')}</p>
      ${table(['Ø mm', t('Máximo em CC−', 'Maximum on DC−')], TUNGSTEN_MAX.map(([d, a]) => [d, `${a} A ${mark('pub')}`]))}
      <p class="muted">${t('São tetos, não a regulação: comece bem abaixo. Em CA, 15 a 30 % menos.', 'These are ceilings, not settings: start well below. On AC, 15 to 30% less.')} ${src('https://weldingtipsandtricks.com/tungsten-electrode-diameter.html', 'Welding Tips and Tricks')}</p>
    </section>
    <section class="card"><h2>${t('Estufa e ressecagem (elétrodo básico)', 'Oven and redrying (basic electrode)')}</h2>
      <p class="caution">⚠️ ${t('Não conferido: as páginas dos fabricantes não abriram. Confirme na caixa ou na ficha.', 'Not checked: the manufacturer pages would not open. Confirm on the box or data sheet.')}</p>
      <dl>
        <div><dt>${t('Lata aberta: guardar na estufa', 'Opened can: keep in the oven')}</dt><dd>120 – 150 °C ${mark('no')}</dd></div>
        <div><dt>${t('Ressecar (exposto menos de 1 semana, sem água)', 'Redry (exposed under 1 week, no water)')}</dt><dd>340 – 400 °C · 1 h ${mark('no')}</dd></div>
      </dl>
      <ul class="points">
        <li>${t('Não ressecar acima disso, nem muitas vezes: se o revestimento estalar ou cair, deitar fora.', 'Do not redry hotter or too often: if the coating cracks or flakes, discard it.')}</li>
        <li>${t('Elétrodo molhado ou com revestimento estragado não se aproveita.', 'Wet electrodes or damaged coating cannot be saved.')}</li>
        <li>${t('Lata fechada e intacta não precisa de estufa.', 'A sealed, undamaged can needs no oven.')}</li>
      </ul>
      <p class="muted">${t('Para confirmar', 'To confirm')}: ${src('https://prodcd.lincolnelectric.com/en/Welding-and-Cutting-Resource-Center/Welding-How-Tos/Storing-and-Redrying-Electrodes', 'Lincoln — Storing and Redrying')} · ${src('https://esab.com/us/nam_en/esab-university/blogs/storing-and-redrying-stick-electrodes-the-right-way/', 'ESAB')}</p>
    </section>`;
}

// ---- Lens shade ---------------------------------------------------------------------------------
// OSHA 29 CFR 1910.133 minimum protective shades (public text). Rows: [max current A, shade].
const SHADE = {
  '111': [[60, 7], [160, 8], [250, 10], [550, 11]],
  '135': [[60, 7], [160, 10], [250, 10], [500, 10]],
  '141': [[50, 8], [150, 8], [500, 10]],
};
SHADE['136'] = SHADE['138'] = SHADE['135'];
const S = { process: '135', amps: 150 };
export const shadeFor = (process, amps) => (SHADE[process] || []).find(([max]) => amps < max)?.[1] ?? null;

export function shade(el, db, args, rerender) {
  el.innerHTML = `<div id="sh">
    ${chips('process', ['111', '135', '136', '138', '141'].map((p) => [p, p]), S.process)}
    <label class="field">${t('Corrente (A)', 'Current (A)')} <input type="number" id="amps" inputmode="decimal" min="1" max="600" value="${S.amps}"></label>
    <section class="card result-card" aria-live="polite"><small>${t('Tonalidade mínima', 'Minimum shade')}</small><p class="big" id="out"></p>${mark('ok')} <small>OSHA</small>
      <p>${t('Comece mais escuro e vá clareando até ver bem a poça, sem passar abaixo do mínimo.', 'Start darker and go lighter until you see the pool well, never below the minimum.')}</p></section>
    ${caution('Mínimos da OSHA (EUA). Na Europa vale a EN 169 / EN 379: siga a tabela do manual da sua máscara.', 'OSHA (US) minimums. In Europe EN 169 / EN 379 apply: follow your helmet manual table.')}
    <p class="muted">${t('Fonte', 'Source')}: ${src('https://www.osha.gov/Publications/OSHAfactsheet-eyeprotection-during-welding.pdf', 'OSHA — Eye protection during welding')}</p></div>`;
  const paint = () => {
    const n = shadeFor(S.process, S.amps);
    $('#out', el).textContent = n ? `${n}` : t('Fora da tabela', 'Outside the table');
  };
  $('#amps', el).addEventListener('input', (ev) => { S.amps = Number(ev.target.value); paint(); });
  onChips($('#sh', el), (name, v) => { S[name] = v; rerender(); });
  paint();
}

// ---- Welding symbols ----------------------------------------------------------------------------
const ORANGE = '#ff6b00';
const svg = (inner, label, h = 150) => `<svg class="symbol" viewBox="0 0 340 ${h}" role="img" aria-label="${esc(label)}">${inner}</svg>`;
const line = (x1, y1, x2, y2, extra = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="3" ${extra}/>`;
const text = (x, y, s, anchor = 'middle', size = 16) => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="700" fill="currentColor">${esc(s)}</text>`;
const fillet = (x, y, up) => `<path d="M${x} ${y}V${y + (up ? -22 : 22)}L${x + 22} ${y}Z" fill="${ORANGE}" stroke="${ORANGE}" stroke-width="2"/>`;
/** Arrow from the left end of a reference line down to a joint. */
const arrow = (x, y) => `${line(x, y, x - 50, y + 55)}<path d="M${x - 50} ${y + 55}l3 -15 9 7z" fill="currentColor" stroke="currentColor" stroke-width="2"/>`;
const fig = (inner, caption) => `<figure class="art">${inner}<figcaption>${caption}</figcaption></figure>`;

export function symbols(el) {
  const ref = (y = 55) => `${arrow(90, y)}${line(90, y, 300, y)}`;
  el.innerHTML = `
    ${caution('Resumo não conferido com as normas. A bandeira de obra e a perna no AWS não têm fonte conferida. Na dúvida, pergunte a quem fez o desenho.', 'Summary not checked against the standards. The field flag and the AWS leg rule have no checked source. When in doubt, ask whoever drew it.')}
    <h2>${t('As partes do símbolo', 'Parts of the symbol')}</h2>
    ${fig(svg(`${ref()}${line(300, 55, 322, 35)}${line(300, 55, 322, 75)}
      ${text(195, 40, t('linha de referência', 'reference line'))}${text(24, 145, t('seta', 'arrow'), 'start')}${text(330, 110, t('cauda: processo (ex.: 135)', 'tail: process (e.g. 135)'), 'end', 14)}`, t('Partes do símbolo', 'Symbol parts')),
      t('A seta aponta para a junta. A cauda (opcional) leva o processo ou notas.', 'The arrow points at the joint. The tail (optional) carries the process or notes.'))}

    <h2>AWS A2.4 — ${t('de que lado soldar', 'which side to weld')}</h2>
    ${fig(svg(`${ref()}${fillet(180, 55, false)}${text(195, 115, t('por baixo da linha = LADO DA SETA', 'below the line = ARROW SIDE'))}`, 'AWS arrow side'),
      t('Símbolo por baixo da linha: soldar do lado para onde a seta aponta.', 'Symbol below the line: weld on the side the arrow points to.'))}
    ${fig(svg(`${ref()}${fillet(180, 55, true)}${text(195, 115, t('por cima da linha = OUTRO LADO', 'above the line = OTHER SIDE'))}`, 'AWS other side'),
      t('Por cima: soldar do lado oposto. Dos dois lados: soldar os dois.', 'Above: weld the opposite side. On both: weld both sides.'))}

    <h2>ISO 2553 — ${t('linha tracejada (sistema A)', 'dashed line (system A)')}</h2>
    ${fig(svg(`${ref(50)}${line(90, 66, 300, 66, 'stroke-dasharray="10 7"')}${fillet(180, 50, true)}${text(195, 118, t('na linha cheia = LADO DA SETA', 'on the solid line = ARROW SIDE'))}`, 'ISO arrow side'),
      t('Viu uma linha tracejada? É desenho ISO. Símbolo na linha cheia: lado da seta.', 'See a dashed line? It is an ISO drawing. Symbol on the solid line: arrow side.'))}
    ${fig(svg(`${ref(50)}${line(90, 66, 300, 66, 'stroke-dasharray="10 7"')}${fillet(180, 66, false)}${text(195, 118, t('na tracejada = OUTRO LADO', 'on the dashed line = OTHER SIDE'))}`, 'ISO other side'),
      t('Símbolo na linha tracejada: lado oposto à seta. Atenção: no AWS não há tracejada e a regra é por cima / por baixo.', 'Symbol on the dashed line: side opposite the arrow. Note: AWS has no dashed line and uses above / below.'))}

    <h2>${t('Símbolos mais usados', 'Most used symbols')}</h2>
    ${fig(svg(`${line(20, 70, 320, 70)}
      ${fillet(45, 70, false)}${text(56, 120, t('filete', 'fillet'))}
      <path d="M115 70l14 26l14 -26" fill="none" stroke="${ORANGE}" stroke-width="4"/>${text(129, 120, 'V')}
      <path d="M195 70v26l18 -26" fill="none" stroke="${ORANGE}" stroke-width="4"/>${text(204, 120, t('bisel', 'bevel'))}
      <path d="M268 72v24M282 72v24" fill="none" stroke="${ORANGE}" stroke-width="4"/>${text(275, 120, t('topo reto', 'square'))}`, t('Símbolos básicos', 'Basic symbols'), 135),
      t('O desenho do símbolo imita o corte da junta.', 'The symbol looks like the joint cross-section.'))}
    ${fig(svg(`${ref()}<circle cx="90" cy="55" r="11" fill="none" stroke="${ORANGE}" stroke-width="4"/>
      ${line(90, 55, 90, 12)}<path d="M90 12h30l-9 9 9 9h-30z" fill="${ORANGE}"/>
      ${text(135, 28, t('bandeira = soldar em obra', 'flag = field weld'), 'start', 14)}${text(110, 80, t('círculo = todo o contorno', 'circle = all around'), 'start', 14)}`, t('Símbolos suplementares', 'Supplementary symbols')),
      t('O círculo e a bandeira ficam na junção da seta com a linha de referência.', 'The circle and the flag sit where the arrow meets the reference line.'))}
    ${fig(svg(`${ref()}${fillet(150, 55, false)}${text(124, 76, 'a5', 'middle', 18)}
      ${text(195, 128, t('ISO: a = garganta, z = perna (mm)', 'ISO: a = throat, z = leg (mm)'), 'middle', 15)}`, 'a5'),
      t('ISO: “a5” = garganta de 5 mm; “z7” = perna de 7 mm. AWS: o número à esquerda do triângulo é a PERNA. Confirme sempre qual é.', 'ISO: “a5” = 5 mm throat; “z7” = 7 mm leg. AWS: the number left of the triangle is the LEG. Always check which.'))}
    <p class="muted">${t('Fontes', 'Sources')}: ${src('https://www.twi-global.com/technical-knowledge/job-knowledge/weld-symbols', 'TWI — Weld symbols')} · ${src('https://en.wikipedia.org/wiki/Symbols_and_conventions_used_in_welding_documentation', 'Wikipedia')}</p>`;
}

// ---- Conversions ----------------------------------------------------------------------------------
export function convert(el) {
  const pair = (id, a, b) => `<section class="card"><div class="grid2">
    <label class="field">${a} <input type="text" inputmode="decimal" data-c="${id}-a" autocomplete="off"></label>
    <label class="field">${b} <input type="text" inputmode="decimal" data-c="${id}-b" autocomplete="off"></label></div></section>`;
  el.innerHTML = `
    <h2>${t('Polegada ↔ mm', 'Inch ↔ mm')}</h2>${pair('in', t('Polegadas (ex.: 3/32, 1 1/4)', 'Inches (e.g. 3/32, 1 1/4)'), 'mm')}
    <p class="muted" id="frac"></p>
    <h2>${t('Pressão', 'Pressure')}</h2>${pair('p', 'bar', 'psi')}
    <h2>${t('Caudal de gás', 'Gas flow')}</h2>${pair('g', 'L/min', 'CFH')}
    <h2>${t('Temperatura', 'Temperature')}</h2>${pair('t', '°C', '°F')}
    <p class="muted">${t('Elétrodos comuns: 3/32" = 2,4 mm · 1/8" = 3,2 mm · 5/32" = 4,0 mm.', 'Common electrodes: 3/32" = 2.4 mm · 1/8" = 3.2 mm · 5/32" = 4.0 mm.')}</p>`;
  const num = (v) => { const n = Number(String(v).replace(',', '.')); return v.trim() && Number.isFinite(n) ? n : null; };
  const RULES = {
    'in-a': ['in-b', (v) => { const i = parseInch(v); return i === null ? null : round(inchToMm(i), 2); }],
    'in-b': ['in-a', (v) => { const n = num(v); return n === null ? null : round(n / 25.4, 4); }],
    'p-a': ['p-b', (v) => { const n = num(v); return n === null ? null : round(barToPsi(n), 1); }],
    'p-b': ['p-a', (v) => { const n = num(v); return n === null ? null : round(psiToBar(n), 2); }],
    'g-a': ['g-b', (v) => { const n = num(v); return n === null ? null : round(lpmToCfh(n), 1); }],
    'g-b': ['g-a', (v) => { const n = num(v); return n === null ? null : round(cfhToLpm(n), 1); }],
    't-a': ['t-b', (v) => { const n = num(v); return n === null ? null : round(cToF(n), 0); }],
    't-b': ['t-a', (v) => { const n = num(v); return n === null ? null : round(fToC(n), 0); }],
  };
  el.addEventListener('input', (ev) => {
    const id = ev.target.dataset.c;
    if (!RULES[id]) return;
    const [other, fn] = RULES[id];
    const out = fn(ev.target.value);
    $(`[data-c="${other}"]`, el).value = out === null ? '' : String(out);
    if (id.startsWith('in')) {
      const mm = id === 'in-a' ? out : num(ev.target.value);
      $('#frac', el).textContent = mm ? `${t('Fração mais próxima', 'Nearest fraction')}: ${mmToFraction(mm)}"` : '';
    }
  });
}

// ---- Checklist before welding -----------------------------------------------------------------------
const CHECK = () => [
  [t('Antes de começar', 'Before you start'), [
    t('WPS ou instruções lidas: processo, consumível, parâmetros, posição', 'WPS or instructions read: process, consumable, settings, position'),
    t('EPI: máscara com o filtro certo, luvas, casaco ou avental de couro, botas', 'PPE: helmet with the right filter, gloves, leather jacket or apron, boots'),
    t('Óculos de proteção por baixo da máscara (para picar e rebarbar)', 'Safety glasses under the helmet (for chipping and grinding)'),
    t('Extração de fumos ou ventilação a funcionar', 'Fume extraction or ventilation running'),
    t('Área sem inflamáveis; extintor à mão; licença de trabalho a quente, se for preciso', 'No flammables around; extinguisher at hand; hot-work permit if required'),
  ]],
  [t('Máquina e gás', 'Machine and gas'), [
    t('Garrafa presa, válvula aberta, caudal regulado (L/min)', 'Cylinder secured, valve open, flow set (L/min)'),
    t('Cabos sem cortes; massa firme e perto da junta', 'Cables undamaged; ground clamp tight and close to the joint'),
    t('Polaridade certa para o consumível', 'Right polarity for the consumable'),
    t('Bico, difusor e arame em bom estado; elétrodos básicos tirados da estufa', 'Contact tip, diffuser and wire in good shape; basic electrodes from the oven'),
  ]],
  [t('Peça', 'Workpiece'), [
    t('Junta limpa: sem óleo, tinta, ferrugem nem humidade', 'Joint clean: no oil, paint, rust or moisture'),
    t('Montagem conferida: folga, talão, alinhamento, pontos', 'Fit-up checked: gap, root face, alignment, tacks'),
    t('Pré-aquecimento feito, se a WPS pedir', 'Preheat done, if the WPS asks for it'),
    t('Teste num retalho antes da peça', 'Test on scrap before the part'),
  ]],
  [t('No fim', 'At the end'), [
    t('Fechar a garrafa e desligar a máquina', 'Close the cylinder and switch the machine off'),
    t('Guardar os elétrodos básicos na estufa', 'Put basic electrodes back in the oven'),
    t('Vigiar o local depois do trabalho a quente (risco de fogo)', 'Watch the area after hot work (fire risk)'),
  ]],
];
const done = new Set();

export function checklist(el, db, args, rerender) {
  let n = 0;
  el.innerHTML = `${CHECK().map(([head, items]) => `<section class="card"><h2>${head}</h2>${items.map((label) => {
    const id = n++;
    return `<label class="check"><input type="checkbox" data-k="${id}" ${done.has(id) ? 'checked' : ''}> <span>${label}</span></label>`;
  }).join('')}</section>`).join('')}
    <button type="button" class="btn secondary" id="reset">${t('Desmarcar tudo', 'Clear all')}</button>
    <p class="muted">${t('Lista geral de boas práticas. As regras da empresa e da obra vêm primeiro.', 'General good-practice list. Company and site rules come first.')}</p>`;
  el.addEventListener('change', (ev) => {
    const k = Number(ev.target.dataset.k);
    if (ev.target.checked) done.add(k); else done.delete(k);
  });
  $('#reset', el).addEventListener('click', () => { done.clear(); rerender(); });
}

// ---- ISO ↔ AWS training -------------------------------------------------------------------------------
const Z = { q: null, picked: null, right: 0, total: 0 };

export function quiz(el, db, args, rerender) {
  Z.q ||= quizQuestion();
  const { q, picked } = Z;
  const joint = { BW: t('chapa topo a topo (BW)', 'butt plate (BW)'), FW: t('filete (FW)', 'fillet (FW)'), PIPE: t('tubo', 'pipe') }[q.joint];
  const ask = q.toAws ? `${colorize(esc(q.iso))}<small>${joint}</small>` : colorize(esc(q.code));
  el.innerHTML = `
    <p class="muted">${t('Acertos', 'Score')}: <b>${Z.right} / ${Z.total}</b></p>
    <section class="card result-card">
      <small>${q.toAws ? t('Qual é o nome AWS?', 'What is the AWS name?') : t('Qual é a posição ISO?', 'What is the ISO position?')}</small>
      <p class="big quiz-q">${ask}</p>
    </section>
    <div class="grid quiz">${q.options.map((o) => {
      const state = picked === null ? '' : o === q.answer ? 'ok' : o === picked ? 'no' : '';
      return `<button type="button" class="chip quiz-a ${state}" data-o="${esc(o)}" ${picked !== null ? 'disabled' : ''}>${colorize(esc(o))}</button>`;
    }).join('')}</div>
    ${picked === null ? '' : `<p class="${picked === q.answer ? 'rule' : 'warn'}">${picked === q.answer ? '✔ ' + t('Certo!', 'Right!') : '✘ ' + t('Errado.', 'Wrong.')}
      ${colorize(esc(q.iso))} = ${colorize(esc(q.code))} · ${joint}</p>
      <button type="button" class="btn" id="next">${t('Próxima', 'Next')}</button>`}
    <button type="button" class="btn secondary" id="zero">${t('Recomeçar a contagem', 'Reset score')}</button>`;
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-o]');
    if (b && Z.picked === null) {
      Z.picked = b.dataset.o;
      Z.total += 1;
      if (Z.picked === q.answer) Z.right += 1;
      rerender();
    } else if (ev.target.closest('#next')) {
      Object.assign(Z, { q: quizQuestion(), picked: null });
      rerender();
    } else if (ev.target.closest('#zero')) {
      Object.assign(Z, { right: 0, total: 0 });
      rerender();
    }
  });
}

// ---- About the data -----------------------------------------------------------------------------
export function about(el) {
  const list = (items) => `<ul class="points">${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  el.innerHTML = `
    <p>${t('O app é um apoio de memória. Quem decide é a WPS, o desenho, o inspetor e a norma em vigor. As normas ISO e AWS são pagas: os resumos foram escritos sem o texto oficial.', 'The app is a memory aid. The WPS, drawing, inspector and the current standard decide. ISO and AWS standards are paid: the summaries were written without the official text.')}</p>
    <section class="card"><h2>${t('Os selos ao lado dos números', 'The tags next to the numbers')}</h2>${list([
      `${mark('ok')} ${t('lido no documento oficial ou do fabricante', 'read in the official or manufacturer document')}`,
      `${mark('pub')} ${t('guia ou site público de terceiros; confirme antes de decidir', 'third-party public guide; confirm before deciding')}`,
      `${mark('no')} ${t('sem fonte conferida: regra de oficina, anotação ou memória', 'no checked source: shop rule, note or memory')}`,
    ])}<p class="muted">${t('Nenhum valor foi conferido no texto das normas ISO ou AWS, que são pagas.', 'No value was checked against the text of the ISO or AWS standards, which are paid.')}</p></section>
    <section class="card"><h2>✔ ${t('Conferido em fontes públicas', 'Checked against public sources')}</h2>${list([
      t('Posições ISO 6947 ↔ AWS', 'ISO 6947 ↔ AWS positions') + ' — ' + src('https://fronius.com/~/downloads/Perfect%20Welding/Posters/PW_POS_welding-positions-poster_EN.pdf', 'Fronius'),
      t('ISO 5817 (acima de 3 mm): mordedura, reforço, convexidade, poro, desalinhamento', 'ISO 5817 (above 3 mm): undercut, reinforcement, convexity, pore, misalignment') + ' — ' + src('https://spawacz.waw.pl/en/weld-defects/weld-quality-levels-iso-5817/', 'SpawBaza'),
      t('ISO 9606-1: diâmetros de tubo e espessuras de 3 a 12 mm', 'ISO 9606-1: pipe diameters and 3–12 mm thickness') + ' — ' + src('https://www.therness.com/blog/iso-9606-1-welder-qualification-range-of-approval/', 'Therness'),
      t('Pré-aquecimento: fórmula e limites (EN 1011-2, método B)', 'Preheat: formula and limits (EN 1011-2 method B)') + ' — ' + src('https://service.dillinger.de/d/en/e-service/tools/welding/help/embed_index.shtml', 'Dillinger'),
      t('Tonalidade mínima da máscara (EUA)', 'Minimum lens shade (US)') + ' — ' + src('https://www.osha.gov/Publications/OSHAfactsheet-eyeprotection-during-welding.pdf', 'OSHA'),
      t('Corrente do ESAB OK 48.00 (E7018)', 'ESAB OK 48.00 (E7018) current') + ' — ' + src('https://roussakis.com.gr/wp-content/uploads/OK_48.00.pdf', 'ESAB'),
      t('Polaridade por processo (parte com uma só fonte)', 'Polarity by process (partly one source)') + ' — ' + t('fontes no próprio ecrã', 'sources on the screen'),
      t('Símbolos: lado da seta, linha tracejada, a e z, círculo', 'Symbols: arrow side, dashed line, a and z, circle') + ' — ' + src('https://www.twi-global.com/technical-knowledge/job-knowledge/weld-symbols', 'TWI'),
      t('Tungsténio: cores (EWM) e corrente máxima (um só site)', 'Tungsten: colours (EWM) and maximum current (single site)') + ' — ' + t('fontes no próprio ecrã', 'sources on the screen'),
      t('Distorção: pontos, sequência e soldadura equilibrada', 'Distortion: tacks, sequence and balanced welding') + ' — ' + src('https://www.twi-global.com/technical-knowledge/job-knowledge/distortion-control-prevention-by-fabrication-techniques-036', 'TWI'),
      t('Puxar com escória, empurrar sem escória', 'Drag with slag, push without') + ' — ' + src('https://www.millerwelds.com/resources/article-library/flux-cored-welding-the-basics-for-mild-steel', 'Miller'),
    ])}</section>
    <section class="card"><h2>⚠️ ${t('Fontes não batem', 'Sources disagree')}</h2>${list([
      t('ISO 5817, penetração em excesso (504): nível B 0,2 b nas fontes, 0,3 b no app; nível C 0,45 b ou 0,6 b', 'ISO 5817 excess penetration (504): level B 0.2 b in sources, 0.3 b in the app; level C 0.45 b or 0.6 b'),
      t('ISO 9606-1, topo a topo com 12 mm ou mais: ≥ 3 mm na maioria das fontes, ≥ 5 mm no app', 'ISO 9606-1, butt 12 mm and over: ≥ 3 mm in most sources, ≥ 5 mm in the app'),
      t('Ângulo da tocha a puxar: 10–20° no app; fontes entre 0–10° e 5–15°', 'Torch drag angle: 10–20° in the app; sources between 0–10° and 5–15°'),
      t('Fator k do aporte térmico (TIG, MIG): AWS e Dillinger dão valores diferentes', 'Heat input k factor (TIG, MIG): AWS and Dillinger differ'),
      t('AWS D1.1: só parte dos limites foi confirmada (o reforço de 5 e 6 mm não)', 'AWS D1.1: only some limits confirmed (5 and 6 mm reinforcement not)'),
    ])}</section>
    <section class="card"><h2>${t('Não conferido', 'Not checked')}</h2>${list([
      t('Regra dos 20 A por mm, garganta 0,5–0,7 t, parâmetros sugeridos no Calcular', '20 A per mm rule, 0.5–0.7 t throat, suggested settings in Calculate'),
      t('ISO 5817 até 3 mm (quase tudo), filetes na ISO 9606-1, validade da qualificação', 'ISO 5817 up to 3 mm (almost all), fillets in ISO 9606-1, qualification validity'),
      t('Estufa e ressecagem, polaridade do 138 e do E6013', 'Oven and redrying, 138 and E6013 polarity'),
      t('Símbolos: bandeira de obra e perna no AWS', 'Symbols: field flag and AWS leg rule'),
      t('Rótulos, rebarbar, defeitos (causa e solução), resumos das normas, glossário', 'Labels, grinding, defects (cause and fix), standard summaries, glossary'),
      t('Valores de exemplo do custo; os seus presets são as suas anotações', 'Example cost values; your presets are your own notes'),
    ])}</section>
    <p class="muted">${t('Quando conferir um limite na sua edição da ISO 5817, guarde-o em Qualidade → Aceitação → “Pôr os limites da minha edição”.', 'When you check a limit in your ISO 5817 edition, save it in Quality → Acceptance → “Set limits from my edition”.')}</p>`;
}

// ---- One page per process, to read before welding ------------------------------------------------
const SHEET = { process: '135' };
const GAS_SHEET = {
  '111': ['—', 'Sem gás: o revestimento protege.', 'No gas: the coating shields.'],
  '135': ['Ar + CO₂ (M21) · 10–12 L/min', 'CO₂ puro também se usa no aço carbono.', 'Pure CO₂ is also used on carbon steel.'],
  '136': ['Ar + CO₂ (M21) ou CO₂ · 10–12 L/min', 'Depende do arame: ver a bobina.', 'Depends on the wire: see the spool.'],
  '138': ['Ar + CO₂ (M21) · 10–12 L/min', 'Ver a ficha do arame.', 'See the wire data sheet.'],
  '141': ['Árgon 100% · 8 L/min', 'Alumínio: árgon ou árgon + hélio.', 'Aluminium: argon or argon + helium.'],
};

export function processSheet(el, db, [p], rerender) {
  if (GAS_SHEET[p]) SHEET.process = p;
  const id = SHEET.process;
  const slag = id === '111' || id === '136';
  const flat = travel({ process: id, position: 'PA', hand: 'R' });
  const [gas, gasPt, gasEn] = GAS_SHEET[id];
  const row = (label, value, level) => `<div><dt>${label}<br>${level ? mark(level) : ''}</dt><dd>${value}</dd></div>`;
  const amps = [40, 140, 200];
  el.innerHTML = `<div id="ps">
    ${chips('process', Object.keys(GAS_SHEET).map((x) => [x, x]), id)}
    <section class="card result-card"><dl>
      ${POLARITY().filter((r) => r[0] === id).map((r) => row(`${t('Polaridade', 'Polarity')}<small>${r[1]}</small>`, r[2], r[3])).join('')}
      ${row(t('Gás', 'Gas'), `${gas}<small>${t(gasPt, gasEn)}</small>`, id === '111' ? '' : 'no')}
      ${row(t('Técnica (plano)', 'Technique (flat)'), slag ? t('PUXAR (há escória)', 'DRAG (slag)') : t('EMPURRAR (sem escória)', 'PUSH (no slag)'), 'pub')}
      ${row(t('Ângulo da tocha', 'Torch angle'), flat.angle, 'no')}
      ${row(t('Máscara (mínimo)', 'Lens (minimum)'), amps.map((a) => `${a} A → ${shadeFor(id, a)}`).join('<br>'), 'ok')}
    </dl></section>
    ${id === '111' ? `<section class="card"><h2>${t('Elétrodo E7018', 'E7018 electrode')}</h2>${table(['Ø mm', t('Corrente', 'Current')], E7018.map(([d, a]) => [d, `${a} ${mark('ok')}`]))}
      <dl>${row(t('Estufa (lata aberta)', 'Oven (opened can)'), '120 – 150 °C', 'no')}${row(t('Ressecar', 'Redry'), '340 – 400 °C · 1 h', 'no')}</dl></section>` : ''}
    <section class="card"><h2>${t('Antes e entre passes', 'Before and between passes')}</h2><ul class="points">
      <li>${slag ? t('Picar e escovar toda a escória entre passes.', 'Chip and brush off all slag between passes.') : t('Escovar entre passes; rebarbar só se o cordão ficar convexo.', 'Brush between passes; grind only if the bead is convex.')}</li>
      <li>${t('Junta limpa e seca; massa firme perto da junta.', 'Clean, dry joint; ground clamp tight near the joint.')}</li>
      <li>${t('Teste num retalho antes da peça. Se houver WPS, ela manda.', 'Test on scrap first. A WPS always overrides.')}</li></ul></section>
    <a class="btn secondary" href="#/presets">${t('Os meus presets', 'My presets')}</a>
    <a class="btn secondary" href="#/checklist">${t('Checklist antes de soldar', 'Pre-weld checklist')}</a></div>`;
  onChips($('#ps', el), (name, v) => {
    SHEET.process = v;
    if (location.hash === '#/process') rerender();
    else location.hash = '#/process';
  });
}
