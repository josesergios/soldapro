import { t, $, chips, colorize, posKey, onChips, prefs, setPref, handToggle, dirLabel, jointFigure } from '../core.js';
import { travel } from '../calc.js';
import { weaveSvg, travelSvg } from '../svg.js';

const state = { tab: 'FW', iso: 'PB', process: '135' };

export function positions(el, db, [tab, iso], rerender) {
  if (tab) state.tab = tab;
  if (iso) state.iso = iso;
  const inTab = db.positions.filter((p) => p.tab === state.tab);
  const pos = inTab.find((p) => p.iso === state.iso) || inTab[0];
  state.iso = pos.iso;

  const upward = ['PF', 'PH'].includes(pos.iso);
  const tv = travel({ process: state.process, position: pos.iso, hand: prefs.hand });
  const technique = tv.down
    ? t('A DESCER · avanço rápido, só se a WPS permitir (muito usado em tubagem com elétrodo celulósico)', 'DOWNHILL · fast travel, only if the WPS allows (common on pipelines with cellulosic electrodes)')
    : tv.vertical
    ? t('A SUBIR · perto de 90° ou a empurrar levemente para cima, para sustentar a poça', 'UPHILL · near 90° or slightly pushing upward to support the pool')
    : tv.slag
      ? t('PUXAR (Drag) · tocha a apontar para trás, sobre o cordão feito, para a escória ficar atrás da poça', 'DRAG · torch points back over the finished bead so slag stays behind the pool')
      : t('EMPURRAR (Push) · tocha a apontar para a frente da junta', 'PUSH · torch points ahead along the joint');
  const special = ['H-L045', 'J-L045'].includes(pos.iso);

  el.innerHTML = `<div id="v">
    <a class="btn secondary" href="#/equiv">${t('Equivalências ISO ↔ AWS (tabela)', 'ISO ↔ AWS equivalences (table)')}</a>
    ${posKey()}
    ${chips('tab', [['BW', t('BW · Chapas', 'BW · Plates')], ['FW', t('FW · Filetes', 'FW · Fillets')], ['PIPE', t('Pipe · Tubos', 'Pipe')]], state.tab)}
    ${chips('iso', inTab.map((p) => [p.iso, `${p.iso}<small class="aws">${p.aws}</small>`]), pos.iso)}
    <section class="card">
      <h2><span class="pos-iso">${pos.iso}</span> <span class="pos-aws">${pos.aws}</span> ${t(pos.name)}</h2>
      ${jointFigure({ position: pos.iso, joint: state.tab === 'PIPE' ? 'PIPE' : state.tab, direction: special ? null : tv.direction, technique: tv.technique })}
      <p class="muted">${t(`Sentido para o processo ${state.process}; mude o processo ou a mão mais abaixo.`, `Direction for process ${state.process}; change process or hand below.`)}</p>
      <p>${t('Ângulos de ataque', 'Work angles')}: <b>${pos.angles}</b></p>
      <h3>${t('Oscilação', 'Weaving')}</h3>
      <div class="weaves">${pos.weave.map((w) => `<figure>${weaveSvg(w, t(db.weaves[w]))}<figcaption>${t(db.weaves[w])}</figcaption></figure>`).join('')}</div>
    </section>
    <section class="card">
      <h2>${t('Simulador de sentido', 'Travel simulator')}</h2>
      ${handToggle()}
      ${chips('process', ['111', '135', '136', '138', '141'].map((p) => [p, p]), state.process)}
      ${special
        ? `<p class="warn">${t('6G combina várias posições: avance sempre conforme a WPS, ajustando o ângulo à volta do tubo.', '6G combines several positions: follow the WPS and adjust the angle around the pipe.')}</p>`
        : `${travelSvg(tv, `${dirLabel(tv.direction)}`)}
           <p class="big">${dirLabel(tv.direction)}</p>
           <p>${technique}</p>
           <p>${t('Inclinação', 'Torch angle')}: <b>${tv.angle}</b></p>
           ${upward || tv.vertical || tv.slag ? '' :`<p class="muted">${t('Exceção: a WPS pode pedir puxar para mais penetração.', 'Exception: the WPS may require dragging for more penetration.')}</p>`}`}
    </section></div>`;

  onChips($('#v', el), (name, v) => {
    if (name === 'hand') setPref('hand', v);
    else state[name] = v;
    if (location.hash !== '#/positions') history.replaceState(null, '', '#/positions');
    rerender();
  });
}
