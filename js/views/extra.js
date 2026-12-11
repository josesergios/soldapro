// Welder test (ISO 9606-1), preheat (EN 1011-2 method B) and wire / gas consumption.
import { t, $, chips, onChips, bindNumbers, thicknessInput, numField } from '../core.js';
import { qualRange, cet, preheat, weldArea, consumption, throat, round, WIRE_DIAMETERS } from '../calc.js';

const range = (r) => (r[1] === null ? `≥ ${round(r[0], 1)} mm` : `${round(r[0], 1)} – ${round(r[1], 1)} mm`);
const checks = (list) => list.map((c) => `<label class="check"><input type="checkbox"> <span>${c}</span></label>`).join('');

// ---- Welder test -----------------------------------------------------------
const Q = { product: 'plate', joint: 'BW', thickness: 10, diameter: 60 };

export function qual(el, db, args, rerender) {
  const bw = Q.joint === 'BW';
  el.innerHTML = `<div id="q">
    <p class="warn">⚠️ ${t('Resumo da EN ISO 9606-1, não conferido com o texto oficial. Quem decide é o examinador.', 'EN ISO 9606-1 summary, not checked against the official text. The examiner decides.')}</p>
    <h2>${t('Peça de prova', 'Test piece')}</h2>
    ${chips('product', [['plate', t('Chapa', 'Plate')], ['pipe', t('Tubo', 'Pipe')]], Q.product)}
    ${chips('joint', [['BW', 'BW — Topo a topo'], ['FW', 'FW — Ângulo']], Q.joint)}
    <h3>${t('Espessura da prova (mm)', 'Test piece thickness (mm)')}</h3>
    ${thicknessInput('thickness', Q.thickness)}
    ${Q.product === 'pipe' ? numField('diameter', t('Diâmetro exterior D (mm)', 'Outside diameter D (mm)'), Q.diameter, 'min="5" step="any"') : ''}
    <section class="card result-card" id="out" aria-live="polite"></section>
    <section class="card"><h2>${t('Como é avaliada', 'How it is assessed')}</h2>
      <p>${bw
        ? t('Inspeção visual (ISO 17637) e depois radiografia ou ensaios de dobragem (ou fratura).', 'Visual inspection (ISO 17637), then radiography or bend tests (or fracture).')
        : t('Inspeção visual (ISO 17637) e depois ensaio de fratura ou macrografia.', 'Visual inspection (ISO 17637), then fracture test or macro.')}</p>
      <p>${t('Aceitação pela ISO 5817 nível B; reforço, convexidade, garganta e penetração em excesso pelo nível C.', 'Acceptance to ISO 5817 level B; excess metal, convexity, throat and penetration at level C.')} <a href="#/criteria">${t('Ver limites', 'See limits')}</a></p>
    </section>
    <section class="card"><h2>${t('No dia da prova', 'On test day')}</h2>${checks([
      t('Ler a WPS da prova e confirmar processo, consumível, gás e posição', 'Read the test WPS: process, consumable, gas and position'),
      t('Peça identificada / marcada pelo examinador', 'Test piece marked by the examiner'),
      t('Montar e pontear conforme a WPS (folga, talão, ângulo)', 'Fit up and tack as the WPS says (gap, root face, angle)'),
      t('Limpar entre passes; não rebarbar a capa final', 'Clean between passes; do not grind the final cap'),
      t('Fazer pelo menos uma paragem e reinício na raiz e na capa, marcados', 'At least one stop and restart in root and cap, marked'),
      t('Manter a posição: a peça não pode ser rodada nem mudada', 'Keep the position: the piece may not be turned or moved'),
      t('Rever o cordão com o cantilhão antes de entregar', 'Check the bead with a weld gauge before handing in'),
    ])}<a class="btn secondary" href="#/grind">${t('Rebarbar? Ver guia', 'Grind? See guide')}</a></section>
    <section class="card"><h2>${t('Validade', 'Validity')}</h2>
      <ul class="points">
        <li>${t('Confirmação a cada 6 meses pelo coordenador ou empregador, se soldou no processo.', 'Confirmed every 6 months by the coordinator or employer if you welded with the process.')}</li>
        <li>${t('Revalidação: nova prova a cada 3 anos; ou ensaios de 2 soldaduras a cada 2 anos; ou contínua dentro de um sistema de qualidade com registos.', 'Revalidation: retest every 3 years; or tests on 2 welds every 2 years; or ongoing under a documented quality system.')}</li>
        <li>${t('As posições, juntas e materiais cobertos seguem as tabelas da norma: confirme no certificado.', 'Positions, joints and materials covered follow the standard tables: check the certificate.')}</li>
      </ul>
      <a class="btn secondary" href="#/notes">${t('Registar em Minhas Notas', 'Record in My Notes')}</a>
    </section></div>`;
  const refresh = () => {
    const r = qualRange({ joint: Q.joint, t: Q.thickness, D: Q.product === 'pipe' ? Q.diameter : null });
    $('#out', el).innerHTML = !r ? `<p class="muted">${t('Indique a espessura.', 'Enter the thickness.')}</p>`
      : `<h2>${t('Fica qualificado para', 'You will be qualified for')}</h2><dl>
        <div><dt>${t('Espessura', 'Thickness')}</dt><dd>${range(r.thick)}</dd></div>
        ${r.dia ? `<div><dt>${t('Diâmetro do tubo', 'Pipe diameter')}</dt><dd>${range(r.dia)}</dd></div>` : ''}</dl>`;
  };
  bindNumbers(el, (name, v) => { Q[name] = v; refresh(); });
  onChips($('#q', el), (name, v) => { Q[name] = name === 'thickness' ? Number(v) : v; rerender(); });
  refresh();
}

// ---- Preheat ---------------------------------------------------------------
const P = { mode: 'cet', cet: 0.32, C: 0.18, Mn: 1.4, Mo: 0, Cr: 0, Cu: 0, Ni: 0, thickness: 20, hydrogen: 5, heat: 1.0 };

export function preheatView(el, db, args, rerender) {
  el.innerHTML = `<div id="ph">
    <p class="warn">⚠️ ${t('Estimativa pelo método B da EN 1011-2 (CET). Se a WPS indicar pré-aquecimento, vale a WPS.', 'Estimate by EN 1011-2 method B (CET). If the WPS sets a preheat, the WPS rules.')}</p>
    <h2>${t('Carbono equivalente', 'Carbon equivalent')}</h2>
    ${chips('mode', [['cet', t('Sei o CET', 'I know the CET')], ['chem', t('Pela composição (certificado 3.1)', 'From chemistry (3.1 certificate)')]], P.mode)}
    ${P.mode === 'cet' ? numField('cet', 'CET (%)', P.cet, 'min="0" max="1" step="0.01"')
      : `<div class="grid2">${['C', 'Mn', 'Mo', 'Cr', 'Cu', 'Ni'].map((k) => numField(k, `${k} %`, P[k], 'min="0" max="10" step="0.01"')).join('')}</div><p class="rule" id="cetv"></p>`}
    <h2>${t('Espessura da chapa (mm)', 'Plate thickness (mm)')}</h2>
    ${thicknessInput('thickness', P.thickness)}
    <h2>${t('Hidrogénio do consumível', 'Consumable hydrogen')}</h2>
    ${chips('hydrogen', [[4, 'H4'], [5, 'H5'], [8, 'H8'], [10, 'H10'], [15, 'H15']], P.hydrogen)}
    ${numField('heat', t('Aporte térmico Q (kJ/mm)', 'Heat input Q (kJ/mm)'), P.heat, 'min="0.1" max="6" step="0.1"')}
    <a class="btn secondary" href="#/heat">${t('Calcular o aporte térmico', 'Work out heat input')}</a>
    <section class="card result-card" id="out" aria-live="polite"></section>
    <p class="muted">${t('Medir a temperatura a cerca de 4× a espessura da borda da junta, até 50 mm (EN ISO 13916). Abaixo de 5 °C ou com humidade, aquecer sempre a peça para secar.', 'Measure about 4× thickness from the joint edge, up to 50 mm (EN ISO 13916). Below 5 °C or when damp, always warm the part to dry it.')}</p></div>`;
  const OUT = {
    cet: t('CET fora de 0,20–0,50', 'CET outside 0.20–0.50'), thickness: t('espessura fora de 10–90 mm', 'thickness outside 10–90 mm'),
    hydrogen: t('hidrogénio fora de 1–20 ml/100 g', 'hydrogen outside 1–20 ml/100 g'), heat: t('aporte fora de 0,5–4 kJ/mm', 'heat input outside 0.5–4 kJ/mm'),
  };
  const refresh = () => {
    const c = P.mode === 'cet' ? P.cet : cet(P);
    if (P.mode === 'chem') $('#cetv', el).textContent = `CET = ${c.toFixed(3)}`;
    const r = preheat({ cet: c, thickness: P.thickness, hydrogen: P.hydrogen, heat: P.heat });
    $('#out', el).innerHTML = !r ? `<p class="muted">${t('Preencha todos os valores.', 'Fill in all values.')}</p>`
      : `<p class="big">${r.value > 20 ? `≈ ${r.value} °C` : t('Sem pré-aquecimento', 'No preheat')}</p>
         <p>${r.value > 20 ? t('Temperatura mínima de pré-aquecimento estimada.', 'Estimated minimum preheat temperature.') : t('Pelo cálculo não é preciso pré-aquecer (peça seca, acima de 5 °C).', 'By calculation no preheat is needed (dry part, above 5 °C).')}</p>
         ${r.out.length ? `<p class="warn">⚠️ ${t('Fora do campo do método', 'Outside the method range')}: ${r.out.map((k) => OUT[k]).join('; ')}. ${t('Use só como indicação.', 'Indication only.')}</p>` : ''}`;
  };
  bindNumbers(el, (name, v) => { P[name] = v; refresh(); });
  onChips($('#ph', el), (name, v) => { P[name] = name === 'mode' ? v : Number(v); rerender(); });
  refresh();
}

// ---- Consumption -----------------------------------------------------------
const K = { joint: 'FW', a: 5, thickness: 10, angle: 60, gap: 2, length: 1, process: '135', material: 'steel', diameter: '1.2', wfs: 6, flow: 12 };

export function consume(el, db, args, rerender) {
  const wire = ['135', '136', '138'].includes(K.process);
  const dias = WIRE_DIAMETERS[K.process];
  if (!dias.includes(K.diameter)) K.diameter = dias[Math.min(2, dias.length - 1)];
  el.innerHTML = `<div id="k">
    ${chips('process', ['111', '135', '136', '138', '141'].map((p) => [p, p]), K.process)}
    ${chips('material', [['steel', t('Aço carbono', 'Carbon steel')], ['stainless', 'Inox'], ['alu', t('Alumínio', 'Aluminium')]], K.material)}
    ${chips('joint', [['FW', 'FW — Ângulo'], ['BW', t('BW — Topo em V', 'BW — Single V')]], K.joint)}
    ${K.joint === 'FW'
      ? `${numField('a', t('Garganta a (mm)', 'Throat a (mm)'), K.a, 'min="1" max="30" step="0.5"')}<p class="muted">${t(`Regra de oficina: a = 0,5–0,7 × espessura (chapa de 10 mm → ${throat(10).min}–${throat(10).max} mm).`, `Shop rule: a = 0.5–0.7 × thickness (10 mm plate → ${throat(10).min}–${throat(10).max} mm).`)}</p>`
      : `${numField('thickness', t('Espessura t (mm)', 'Thickness t (mm)'), K.thickness, 'min="1" max="100" step="0.5"')}
         <h3>${t('Ângulo do chanfro', 'Bevel angle')}</h3>${chips('angle', [[45, '45°'], [60, '60°'], [70, '70°']], K.angle)}
         ${numField('gap', t('Folga (mm)', 'Gap (mm)'), K.gap, 'min="0" max="10" step="0.5"')}`}
    ${numField('length', t('Comprimento de solda (m)', 'Weld length (m)'), K.length, 'min="0.1" step="any"')}
    <h3>${t('Diâmetro', 'Diameter')} (mm)</h3>${chips('diameter', dias.map((d) => [d, d]), K.diameter)}
    ${wire ? `${numField('wfs', t('Velocidade do arame (m/min)', 'Wire feed speed (m/min)'), K.wfs, 'min="0.5" max="25" step="0.1"')}
      ${numField('flow', t('Caudal de gás (L/min)', 'Gas flow (L/min)'), K.flow, 'min="1" max="40" step="0.5"')}` : ''}
    <section class="card result-card" id="out" aria-live="polite"></section>
    <p class="muted">${t('Estimativa: secção teórica sem sobre-espessura extra. Rendimento usado: 111 60% · 136 85% · 135/138 95% · 141 98%. No tubular o comprimento de fio é aproximado.', 'Estimate: theoretical section, no extra overfill. Yield used: 111 60% · 136 85% · 135/138 95% · 141 98%. Cored wire length is approximate.')}</p></div>`;
  const refresh = () => {
    const area = weldArea({ joint: K.joint, a: K.a, t: K.thickness, angle: K.angle, gap: K.gap });
    const r = consumption({ area, lengthM: K.length, material: K.material, process: K.process, diameter: Number(K.diameter), wfs: K.wfs, flow: K.flow });
    const rows = !r ? [] : [
      [t('Secção da solda', 'Weld section'), `${round(area, 1)} mm²`],
      [t('Metal depositado', 'Deposited metal'), `${round(r.deposit, 2)} kg`],
      [K.process === '111' ? t('Elétrodos a comprar', 'Electrodes to buy') : K.process === '141' ? t('Vareta', 'Rod') : t('Arame', 'Wire'), `${round(r.consumable, 2)} kg`],
      r.wireM && [t('Comprimento de arame', 'Wire length'), `${round(r.wireM, 0)} m`],
      r.arcMin && [t('Tempo de arco', 'Arc time'), `${round(r.arcMin, 1)} min`],
      r.gasL && [t('Gás', 'Gas'), `${round(r.gasL, 0)} L (${round(r.gasL / 1000, 2)} m³)`],
    ].filter(Boolean);
    $('#out', el).innerHTML = r ? `<dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : `<p class="muted">${t('Preencha as medidas.', 'Fill in the sizes.')}</p>`;
  };
  bindNumbers(el, (name, v) => { K[name] = v; refresh(); });
  onChips($('#k', el), (name, v) => { K[name] = name === 'angle' ? Number(v) : v; rerender(); });
  refresh();
}
