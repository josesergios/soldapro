// "Calcular": material → thickness → process gives the answer at once; joint, position and machine details refine it.
import { t, esc, $, chips, onChips, bindNumbers, thicknessInput, prefs, setPref, handToggle, dirLabel, jointFigure, colorize, mark } from '../core.js';
import { ampsRule, throat, travel, aws, posLabel, ELECTRODE_RANGE, WIRE_DIAMETERS } from '../calc.js';
import { materialLabel, MATERIAL_KEYS } from '../icons.js';

const S = { material: null, thickness: 5, process: null, joint: 'FW', position: null, diameter: null, gas: null, fine: false, scroll: false };

const NAMES = {
  '111': ['111 · Elétrodo', '111 · Stick'], '131': ['131 · MIG', '131 · MIG'], '135': ['135 · MIG/MAG', '135 · MIG/MAG'],
  '136': ['136 · Tubular', '136 · Flux cored'], '138': ['138 · Metal cored', '138 · Metal cored'], '141': ['141 · TIG', '141 · TIG'],
};
export const processesFor = (m) => (m === 'alu' ? ['141', '131'] : ['111', '135', '136', '138', '141']);
export const POSITIONS = { BW: ['PA', 'PC', 'PE', 'PF', 'PH'], FW: ['PA', 'PB', 'PD', 'PF'] };

const GASES = () => ({
  ar: t('Árgon 100%', '100% Argon'), arhe: t('Árgon + Hélio', 'Argon + Helium'), m21: 'Ar + CO₂ (M21)',
  co2: 'CO₂ 100%', aro2: 'Ar + O₂', ar2: 'Ar + 2% CO₂',
});
const gasesFor = (p, m) => (p === '141' || m === 'alu' ? ['ar', 'arhe'] : m === 'stainless' ? ['ar2', 'aro2', 'm21'] : ['m21', 'co2', 'aro2']);
const diametersFor = (p) => WIRE_DIAMETERS[p === '131' ? '135' : p];

function defaults() {
  if (!S.process) return;
  const d = diametersFor(S.process);
  if (!d.includes(S.diameter)) S.diameter = d[Math.min(2, d.length - 1)];
  const g = gasesFor(S.process, S.material);
  if (S.process !== '111' && !g.includes(S.gas)) S.gas = g[0];
}

function checklist() {
  const { process, material, diameter } = S;
  if (process === '111') return [t('Polaridade CC+: massa (−), porta-elétrodo (+)', 'DC+: ground (−), holder (+)'), t('Pinça de massa em metal limpo', 'Ground clamp on clean metal'), t('Elétrodos básicos secos / de estufa', 'Basic electrodes dry / from oven')];
  if (process === '141') return [t('Tungsténio afiado e do tipo certo', 'Correct, sharpened tungsten'), t('Árgon aberto: 8 L/min', 'Argon on: 8 L/min'), material === 'alu' ? t('Corrente alternada (CA)', 'AC current') : t('Corrente contínua, tocha no negativo (CC−)', 'DC, torch on negative (DCEN)')];
  const roller = material === 'alu' ? t('Roldana em U', 'U-groove drive roll') : process === '135' ? t('Roldana em V', 'V-groove drive roll') : t('Roldana recartilhada', 'Knurled drive roll');
  const liner = material === 'alu' ? t('Guia (espiral) de teflon / poliamida', 'Teflon / polyamide liner') : material === 'stainless' ? t('Guia própria para inox', 'Dedicated stainless liner') : t('Guia (espiral) de aço', 'Steel liner');
  return [`${roller} — ${diameter} mm`, `${t('Bico de contacto', 'Contact tip')} ${diameter} mm`, liner, t('Bocal limpo, sem salpicos', 'Clean nozzle, no spatter'), t('Pressão das roldanas e travão do carreto', 'Roll pressure and spool brake')];
}

function result(db) {
  const { material, thickness: th, process, joint, position, diameter } = S;
  if (!material || !process) return `<p class="muted">${t('Escolha o material e o processo para ver o resultado.', 'Choose material and process to see the result.')}</p>`;
  if (!(th > 0)) return `<p class="muted">${t('Indique a espessura.', 'Enter the thickness.')}</p>`;
  const rows = [];
  const warns = [];
  const steelRules = material === 'steel' || ['141', '131'].includes(process);
  const overhead = position === 'PE' || position === 'PD';

  if (process === '111' || process === '141') {
    const baseAmps = ampsRule(th);
    const amps = overhead ? Math.round(baseAmps * 0.88) : baseAmps;
    rows.push([
      overhead ? t('Corrente sobre-cabeça (−12%)', 'Overhead current (−12%)') : t('Corrente (regra 20 A/mm)', 'Current (20 A/mm rule)'),
      `≈ ${amps} A`,
      'no',
    ]);
    if (th > 6) warns.push(t('Acima de ~6 mm a regra dos 20 A/mm deixa de servir: vários passes, corrente pelo diâmetro.', 'Above ~6 mm the 20 A/mm rule stops working: several passes, current by diameter.'));
    const range = process === '111' ? ELECTRODE_RANGE[diameter] : null;
    if (range) {
      rows.push([t(`Faixa Ø ${diameter}`, `Range Ø ${diameter}`), `${range[0]} – ${range[1]} A`, ['2.5', '3.2', '4.0'].includes(String(diameter)) ? 'ok' : 'no']);
      if (th <= 6 && (amps < range[0] || amps > range[1])) warns.push(t('A regra fica fora da faixa deste diâmetro: mude o diâmetro (Ajuste fino) e siga a caixa do elétrodo.', 'The rule is outside this diameter range: change diameter (Fine tuning) and follow the box.'));
    }
    if (overhead && process === '111' && Number(diameter) > 3.2) {
      warns.push(t('Em sobre-cabeça (PD/PE), prefira elétrodo Ø 2,5 ou 3,2 mm para controlar a poça.', 'Overhead (PD/PE): prefer Ø 2.5 or 3.2 mm electrodes to control the puddle.'));
    }
  }
  if (process === '111') rows.push([t('Polaridade', 'Polarity'), t('CC+ (massa −, porta-elétrodo +)', 'DC+ (ground −, holder +)'), 'ok']);
  if (process === '141') rows.push([t('Polaridade', 'Polarity'), material === 'alu' ? t('CA (corrente alternada)', 'AC') : 'CC− / DCEN', 'pub']);
  if (process === '135') {
    rows.push([
      t('Arame / tensão', 'Wire / voltage'),
      overhead ? t('4.0 m/min · 18.0 V (curto-circuito)', '4.0 m/min · 18.0 V (short-circuit)') : th <= 4 ? '4.0 m/min · 19.0 V' : '6.0 m/min · 20.0 V',
      'no',
    ]);
  }
  if (process === '136') {
    rows.push([t('Arame / tensão', 'Wire / voltage'), overhead ? '7.0~8.0 m/min · 23~25 V' : '8.0 m/min · 25~26 V', 'no']);
    if (th <= 3) warns.push(t('Chapa fina: o tubular pode furar. Considere 135.', 'Thin sheet: flux cored may burn through. Consider 135.'));
  }
  if (process === '138') {
    rows.push([
      t('Arame / tensão', 'Wire / voltage'),
      overhead
        ? t('Curto-circuito / pulsado: 3.5~4.5 m/min · 17.5~19 V', 'Short-circuit / pulsed: 3.5~4.5 m/min · 17.5~19 V')
        : t('Raiz 7 m/min · 23~24 V · vista 6 m/min · 22~22.5 V', 'Root 7 m/min · 23~24 V · face 6 m/min · 22~22.5 V'),
      'no',
    ]);
  }
  if (overhead) {
    warns.push(t('Posição sobre-cabeça (PD/PE): arco curto, poça pequena e ~10–15% menos energia que em PA.', 'Overhead position (PD/PE): tight arc, small puddle and ~10–15% less heat than PA.'));
  }
  if (process === '131') warns.push(t('Sem preset de oficina para MIG alumínio: siga a ficha do arame ou o modo sinérgico.', 'No shop preset for MIG aluminium: follow the wire datasheet or synergic mode.'));
  if (process !== '111') rows.push([t('Gás', 'Gas'), `${GASES()[S.gas]}${process === '141' ? ' · 8 L/min' : ' · 10–12 L/min'}`, 'no']);
  if (!steelRules) warns.push(t('Regras e presets de oficina são de aço carbono: neste material use só como ponto de partida.', 'Shop rules and presets are for carbon steel: here use them only as a starting point.'));

  if (joint === 'FW') {
    const a = throat(th);
    rows.push([t('Garganta a (mín – máx)', 'Throat a (min – max)'), `${a.min} – ${a.max} mm`, 'no']);
  } else {
    rows.push([t('Preparação', 'Preparation'), th <= 3 ? t('Topo reto, folga pequena', 'Square edge, small gap') : t('Chanfro e folga conforme WPS', 'Bevel and gap per WPS'), 'no']);
  }

  const tv = travel({ process: process === '131' ? '135' : process, position: position || 'PA', hand: prefs.hand });
  const technique = tv.vertical ? t('A SUBIR', 'UPHILL') : tv.slag ? t('PUXAR', 'DRAG') : t('EMPURRAR', 'PUSH');
  rows.push([`${t('Tocha', 'Torch')} (${posLabel(position || 'PA', joint)})`, `${technique} · ${dirLabel(tv.direction)} · ${tv.angle}`, 'pub']);

  const slag = process === '111' || process === '136';
  const grind = slag
    ? t('Entre passes: picar e escovar toda a escória.', 'Between passes: chip and brush off all slag.')
    : t('Entre passes: escovar; rebarbar só se o cordão ficar convexo.', 'Between passes: brush; grind only if the bead is convex.');

  const found = (db.allPresets || db.presets).filter((p) =>
    (p.custom || material === 'steel') && p.process.includes(process) && (!p.joint || p.joint === joint) && (!position || !p.position || p.position === position));

  const values = (p) => p.passes.map((x) => {
    const v = [x.wfs && `<b>${esc(x.wfs)}</b> m/min`, x.volts && `<b>${esc(x.volts)}</b> V`, x.amps && `<b>${esc(x.amps)}</b> A`, x.diameter && `Ø ${esc(x.diameter)}`].filter(Boolean).join(' · ');
    return v ? `<tr><td>${esc(t(x.name))}</td><td class="num">${v}</td></tr>` : '';
  }).join('');
  const presetCards = found.slice(0, 6).map((p) => `<a class="result" href="#/presets/${esc(p.id)}">
      <span class="tag">${p.custom ? t('A SUA ANOTAÇÃO', 'YOUR NOTE') : t('PRESET DE BANCADA', 'BENCH PRESET')}</span>
      <strong>${colorize(esc([p.process.join('+'), p.position && posLabel(p.position, p.joint), p.joint].filter(Boolean).join(' · ')))} — ${esc(t(p.title))}</strong>
      ${p.machine ? `<small>${esc(p.machine)}</small>` : ''}<table>${values(p)}</table></a>`).join('');

  return `
    <h2>${t('1. Os seus presets', '1. Your presets')}</h2>
    ${presetCards || `<p class="muted">${t('Sem preset para esta combinação.', 'No preset for this combination.')}</p>`}
    <a class="btn secondary" href="#/presets/edit/new">+ ${t('Anotar a minha parametrização', 'Save my own settings')}</a>
    <h2>${t('2. Regras gerais do app', '2. App general rules')}</h2>
    <section class="card result-card">
      <dl>${rows.map(([k, v, level]) => `<div><dt>${colorize(k)}<br>${level ? mark(level) : ''}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${warns.map((w) => `<p class="warn">⚠️ ${w}</p>`).join('')}
      ${position ? jointFigure({ position, joint, direction: tv.direction, technique: tv.technique }) : ''}
      <p class="rule">${grind} <a href="#/grind">${t('Rebarbar? Ver guia', 'Grind? See guide')}</a></p>
      <p class="muted">${t('Se houver WPS, ela manda. Ajuste num retalho primeiro.', 'A WPS always overrides. Set up on scrap first.')}</p>
    </section>`;
}

export function calcView(el, db, args, rerender) {
  defaults();
  const procs = S.material ? processesFor(S.material) : [];
  el.innerHTML = `<div id="c">
    <h2><span class="step">1</span> ${t('Material', 'Material')}</h2>
    ${chips('material', MATERIAL_KEYS.map((k) => [k, materialLabel(k)]), S.material)}
    <h2><span class="step">2</span> ${t('Espessura (mm)', 'Thickness (mm)')}</h2>
    ${thicknessInput('thickness', S.thickness)}
    <p class="rule" id="quick"></p>
    <h2><span class="step">3</span> ${t('Processo', 'Process')}</h2>
    ${S.material ? chips('process', procs.map((p) => [p, t(NAMES[p])]), S.process) : `<p class="muted">${t('Escolha primeiro o material.', 'Choose the material first.')}</p>`}
    <div id="out" aria-live="polite"></div>
    <h2><span class="step">4</span> ${t('Junta e posição', 'Joint and position')} <small>${t('opcional', 'optional')}</small></h2>
    ${chips('joint', [['BW', 'BW — Topo a topo'], ['FW', 'FW — Ângulo']], S.joint)}
    ${chips('position', [['', t('Qualquer', 'Any')], ...POSITIONS[S.joint].map((p) => [p, `${p}<small class="aws">${aws(p, S.joint)}</small>`])], S.position ?? '')}
    ${handToggle()}
    ${S.process ? `<details class="card" id="fine" ${S.fine ? 'open' : ''}>
      <summary><strong>${t('Ajuste fino da máquina', 'Machine fine tuning')}</strong></summary>
      <h3>${S.process === '111' ? t('Diâmetro do elétrodo', 'Electrode diameter') : S.process === '141' ? t('Diâmetro da vareta', 'Rod diameter') : t('Diâmetro do arame', 'Wire diameter')} (mm)</h3>
      ${chips('diameter', diametersFor(S.process).map((d) => [d, d]), S.diameter)}
      ${S.process === '111' ? '' : `<h3>${t('Gás', 'Gas')}</h3>${chips('gas', gasesFor(S.process, S.material).map((g) => [g, GASES()[g]]), S.gas)}`}
      <h3>${t('Checklist da máquina', 'Machine checklist')}</h3>
      ${checklist().map((c) => `<label class="check"><input type="checkbox"> <span>${c}</span></label>`).join('')}
    </details>` : ''}
  </div>`;

  const refresh = () => {
    const a = throat(S.thickness);
    $('#quick', el).textContent = S.thickness > 0 ? t(`Regra rápida: ${ampsRule(S.thickness)} A (111/141) · garganta ${a.min}–${a.max} mm`, `Quick rule: ${ampsRule(S.thickness)} A (111/141) · throat ${a.min}–${a.max} mm`) : '';
    $('#out', el).innerHTML = result(db);
  };
  bindNumbers(el, (name, v) => {
    S[name] = v;
    refresh();
  });
  onChips($('#c', el), (name, v) => {
    if (name === 'hand') setPref('hand', v);
    else if (name === 'thickness') S.thickness = Number(v);
    else S[name] = name === 'position' ? v || null : v;
    if (name === 'material' && !processesFor(v).includes(S.process)) S.process = null;
    if (name === 'material') S.gas = null;
    if (name === 'joint' && !POSITIONS[v].includes(S.position)) S.position = null;
    if (name === 'process') S.scroll = true;
    rerender();
  });
  $('#fine', el)?.addEventListener('toggle', (ev) => (S.fine = ev.target.open));
  refresh();
  if (S.scroll) {
    S.scroll = false;
    requestAnimationFrame(() => $('#out', el).scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
}
