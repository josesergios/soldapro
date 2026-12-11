// Cost and time of a stretch of weld, to quote by the metre or by the hour.
import { t, esc, $, chips, onChips, bindNumbers, numField, prefs, setPref } from '../core.js';
import { weldArea, costModel, throat, round, WIRE_DIAMETERS, DEPOSIT_RATE } from '../calc.js';

const DEFAULTS = {
  process: '135', material: 'steel', joint: 'FW', a: 5, thickness: 10, angle: 60, gap: 2, length: 10, diameter: '1.2', wfs: 6, depositRate: 0,
  duty: 30, rate: 15, consumable: 3.5, gas: 12, flow: 12, power: 6, energy: 0.2, overhead: 10, margin: 15, charge: 0, currency: '€',
};
const S = { ...DEFAULTS, ...prefs.cost };
const save = () => setPref('cost', { ...S });

const money = (n) => `${round(n, 2).toFixed(2)} ${S.currency}`;
const hoursText = (h) => `${round(h, 1)} h` + (h < 1 ? ` (${Math.round(h * 60)} min)` : '');

function result() {
  const wire = ['135', '136', '138'].includes(S.process);
  const area = weldArea({ joint: S.joint, a: S.a, t: S.thickness, angle: S.angle, gap: S.gap });
  const base = {
    area, lengthM: S.length, material: S.material, process: S.process, diameter: Number(S.diameter), wfs: wire ? S.wfs : 0,
    depositRate: S.depositRate > 0 ? S.depositRate : DEPOSIT_RATE[S.process], rate: S.rate, consumable: S.consumable,
    gas: S.process === '111' ? 0 : S.gas, flow: S.process === '111' ? 0 : S.flow, power: S.power, energy: S.energy, overhead: S.overhead, margin: S.margin,
  };
  const m = costModel({ ...base, duty: S.duty / 100 });
  if (!m) return `<p class="muted">${t('Preencha as medidas, a velocidade do arame e o fator de marcha.', 'Fill in the sizes, wire speed and duty factor.')}</p>`;
  const slow = costModel({ ...base, duty: 0.25 });
  const fast = costModel({ ...base, duty: 0.45 });
  const rows = [
    [t('Mão de obra', 'Labour'), m.parts.labour], [t('Consumível', 'Consumable'), m.parts.consumable],
    [t('Gás', 'Gas'), m.parts.gas], [t('Energia', 'Energy'), m.parts.energy],
  ];
  const charged = S.charge > 0 ? m.hours * S.charge : 0;
  return `
    <section class="card result-card" aria-live="polite">
      <h2>${t('Tempo estimado', 'Estimated time')}</h2>
      <p class="big">${hoursText(m.hours)}</p>
      <p>${t('Tempo de arco', 'Arc time')}: ${hoursText(m.arcHours)} · ${round(m.hoursPerM, 2)} h/m</p>
      <p class="muted">${t(`Com fator de marcha de 25% a 45%: de ${hoursText(fast.hours)} a ${hoursText(slow.hours)}.`, `With a 25–45% duty factor: ${hoursText(fast.hours)} to ${hoursText(slow.hours)}.`)}</p>
      <h3>${t('Consumo', 'Consumption')}</h3>
      <dl>
        <div><dt>${t('Metal depositado', 'Deposited metal')}</dt><dd>${round(m.deposit, 2)} kg</dd></div>
        <div><dt>${S.process === '111' ? t('Elétrodos a comprar', 'Electrodes to buy') : S.process === '141' ? t('Vareta', 'Rod') : t('Arame', 'Wire')}</dt><dd>${round(m.consumable, 2)} kg</dd></div>
        ${m.wireM ? `<div><dt>${t('Comprimento de arame', 'Wire length')}</dt><dd>${round(m.wireM, 0)} m</dd></div>` : ''}
        ${m.gasLiters > 0 ? `<div><dt>${t('Gás', 'Gas')}</dt><dd>${round(m.gasLiters, 0)} L (${round(m.gasLiters / 1000, 2)} m³)</dd></div>` : ''}
      </dl>
      <h3>${t('Custos', 'Costs')}</h3>
      <dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${money(v)}</dd></div>`).join('')}
        <div><dt>${t('Custo direto', 'Direct cost')}</dt><dd>${money(m.direct)}</dd></div>
        <div><dt>${t('Despesas gerais', 'Overheads')} (${S.overhead}%)</dt><dd>${money(m.direct * S.overhead / 100)}</dd></div>
        <div><dt>${t('Margem', 'Margin')} (${S.margin}%)</dt><dd>${money(m.price - m.direct * (1 + S.overhead / 100))}</dd></div>
      </dl>
      <p class="big">${money(m.price)}</p>
      <p>${money(m.perM)} ${t('por metro', 'per metre')} · ${money(m.perHour)} ${t('por hora de trabalho', 'per working hour')}</p>
      ${S.charge > 0 ? `<p class="rule">${t('Cobrando por hora', 'Charging by the hour')}: ${hoursText(m.hours)} × ${money(S.charge)} = <b>${money(charged)}</b> (${money(charged / S.length)} ${t('por metro', 'per metre')}).
        ${charged < m.price ? t('Fica abaixo do preço que cobre custos e margem.', 'This is below the price that covers costs and margin.') : t('Cobre custos e margem.', 'Covers costs and margin.')}</p>` : ''}
    </section>`;
}

export function cost(el, db, args, rerender) {
  const wire = ['135', '136', '138'].includes(S.process);
  const dias = WIRE_DIAMETERS[S.process] || [];
  if (dias.length && !dias.includes(S.diameter)) S.diameter = dias[Math.min(2, dias.length - 1)];
  el.innerHTML = `<div id="k">
    <p class="warn">⚠️ ${t('Os preços iniciais são exemplos: ponha os seus. Tudo fica guardado só neste aparelho.', 'The starting prices are examples: enter yours. Everything stays on this device.')}</p>
    <h2>${t('O trabalho', 'The job')}</h2>
    ${chips('process', ['111', '135', '136', '138', '141'].map((p) => [p, p]), S.process)}
    ${chips('material', [['steel', t('Aço carbono', 'Carbon steel')], ['stainless', 'Inox'], ['alu', t('Alumínio', 'Aluminium')]], S.material)}
    ${chips('joint', [['FW', 'FW — Ângulo'], ['BW', t('BW — Topo em V', 'BW — Single V')]], S.joint)}
    ${S.joint === 'FW'
      ? `${numField('a', t('Garganta a (mm)', 'Throat a (mm)'), S.a, 'min="1" max="30" step="0.5"')}<p class="muted">${t(`Regra de oficina: a = 0,5–0,7 × espessura (10 mm → ${throat(10).min}–${throat(10).max} mm).`, `Shop rule: a = 0.5–0.7 × thickness (10 mm → ${throat(10).min}–${throat(10).max} mm).`)}</p>`
      : `${numField('thickness', t('Espessura t (mm)', 'Thickness t (mm)'), S.thickness, 'min="1" max="100" step="0.5"')}
         <h3>${t('Ângulo do chanfro', 'Bevel angle')}</h3>${chips('angle', [[45, '45°'], [60, '60°'], [70, '70°']], S.angle)}
         ${numField('gap', t('Folga (mm)', 'Gap (mm)'), S.gap, 'min="0" max="10" step="0.5"')}`}
    ${numField('length', t('Comprimento de solda (m)', 'Weld length (m)'), S.length, 'min="0.1" step="any"')}
    ${dias.length ? `<h3>${t('Diâmetro', 'Diameter')} (mm)</h3>${chips('diameter', dias.map((d) => [d, d]), S.diameter)}` : ''}
    ${wire ? numField('wfs', t('Velocidade do arame (m/min)', 'Wire feed speed (m/min)'), S.wfs, 'min="0.5" max="25" step="0.1"')
      : numField('depositRate', t(`Deposição (kg por hora de arco; 0 = usar ${DEPOSIT_RATE[S.process]})`, `Deposition (kg per arc hour; 0 = use ${DEPOSIT_RATE[S.process]})`), S.depositRate, 'min="0" max="10" step="0.1"')}
    ${numField('duty', t('Fator de marcha (% do tempo com arco aberto)', 'Duty factor (% of time with the arc on)'), S.duty, 'min="5" max="100" step="1"')}
    <p class="muted">${t('Em soldadura manual costuma ficar entre 25% e 45%: o resto é preparar, limpar, mudar de posição e trocar elétrodos.', 'In manual welding it is usually 25–45%: the rest is fit-up, cleaning, moving and changing electrodes.')}</p>
    <h2>${t('Preços', 'Prices')}</h2>
    ${chips('currency', ['€', 'R$', 'US$'].map((c) => [c, c]), S.currency)}
    ${numField('rate', t('Soldador (por hora)', 'Welder (per hour)'), S.rate, 'min="0" step="0.5"')}
    ${numField('consumable', t('Consumível (por kg: arame, elétrodo ou vareta)', 'Consumable (per kg: wire, electrode or rod)'), S.consumable, 'min="0" step="0.1"')}
    ${S.process === '111' ? '' : `${numField('gas', t('Gás (por m³)', 'Gas (per m³)'), S.gas, 'min="0" step="0.5"')}${numField('flow', t('Caudal de gás (L/min)', 'Gas flow (L/min)'), S.flow, 'min="0" max="40" step="0.5"')}`}
    ${numField('power', t('Potência da máquina (kW)', 'Machine power (kW)'), S.power, 'min="0" step="0.5"')}
    ${numField('energy', t('Energia (por kWh)', 'Energy (per kWh)'), S.energy, 'min="0" step="0.01"')}
    ${numField('overhead', t('Despesas gerais (%)', 'Overheads (%)'), S.overhead, 'min="0" max="200" step="1"')}
    ${numField('margin', t('Margem (%)', 'Margin (%)'), S.margin, 'min="0" max="200" step="1"')}
    ${numField('charge', t('Hora cobrada ao cliente (opcional)', 'Hourly rate charged to the client (optional)'), S.charge, 'min="0" step="0.5"')}
    <div id="out"></div>
    <a class="btn secondary" href="#/jobs">${t('Registar horas reais numa obra', 'Log real hours on a job')}</a>
    <p class="muted">${t('Estimativa: secção teórica sem sobre-espessura extra. Compare com as horas reais das suas obras e ajuste o fator de marcha.', 'Estimate: theoretical section with no extra overfill. Compare with the real hours of your jobs and adjust the duty factor.')}</p></div>`;
  const refresh = () => ($('#out', el).innerHTML = result());
  bindNumbers(el, (name, v) => {
    S[name] = v;
    save();
    refresh();
  });
  onChips($('#k', el), (name, v) => {
    S[name] = ['angle'].includes(name) ? Number(v) : v;
    save();
    rerender();
  });
  refresh();
}
