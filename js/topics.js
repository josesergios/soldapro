// Screens that hold reference text, so the universal search can find them. Pure module.
export const TOPICS = [
  { route: '#/current', title: { pt: 'Corrente e polaridade (CC+, CC−, CA)', en: 'Current and polarity (DC+, DC−, AC)' },
    keys: 'polaridade corrente amperagem amperes cc+ cc- dcep dcen ca ac elétrodo eletrodo 7018 6013 tig mig mag fluxado faixa diâmetro positivo negativo polo 2,5 3,2 4,0 2.5 3.2 4.0' },
  { route: '#/current', title: { pt: 'Tungsténio para TIG: cores e corrente', en: 'TIG tungsten: colours and current' },
    keys: 'tungstenio elétrodo tig 141 cor cores wp wl15 wl20 wc20 wt20 wz8 dourado azul cinzento vermelho diâmetro corrente' },
  { route: '#/current', title: { pt: 'Estufa e ressecagem de elétrodos básicos', en: 'Electrode oven and redrying' },
    keys: 'estufa ressecar secar humidade umidade básico 7018 armazenar guardar forno lata aberta hidrogénio' },
  { route: '#/shade', title: { pt: 'Tonalidade do filtro da máscara', en: 'Welding lens shade' },
    keys: 'tonalidade filtro vidro máscara mascara escurecimento shade din en 169 en 379 olhos proteção' },
  { route: '#/symbols', title: { pt: 'Símbolos de soldadura (AWS A2.4 · ISO 2553)', en: 'Welding symbols (AWS A2.4 · ISO 2553)' },
    keys: 'simbologia símbolos símbolo desenho seta linha de referência cauda triângulo filete chanfro v bisel campo obra contorno tracejada iso 2553 aws a2.4 a5 z7 garganta perna' },
  { route: '#/convert', title: { pt: 'Conversões: polegada, psi, CFH, °F', en: 'Conversions: inch, psi, CFH, °F' },
    keys: 'converter conversão polegada polegadas inch mm fração psi bar cfh l/min caudal pressão fahrenheit celsius temperatura' },
  { route: '#/checklist', title: { pt: 'Checklist antes de soldar', en: 'Pre-weld checklist' },
    keys: 'checklist lista verificação epi segurança antes de soldar massa terra garrafa gás extintor fumos ventilação trabalho a quente' },
  { route: '#/quiz', title: { pt: 'Treino ISO ↔ AWS', en: 'ISO ↔ AWS training' },
    keys: 'treino quiz memorizar teste estudar curso posições' },
  { route: '#/process', title: { pt: 'Ficha por processo (111, 135, 136, 138, 141)', en: 'Process sheet (111, 135, 136, 138, 141)' },
    keys: 'ficha processo resumo antes de soldar 111 135 136 138 141 mig mag tig elétrodo fluxado gás polaridade' },
  { route: '#/presets/edit/new', title: { pt: 'Anotar a minha parametrização', en: 'Save my own settings' },
    keys: 'anotar guardar salvar parametrização parametrizações parâmetros máquina marca configuração programa preset fio arame material base adição' },
  { route: '#/about', title: { pt: 'Sobre os dados: o que foi conferido', en: 'About the data: what was checked' },
    keys: 'conferido verificado fontes aviso dados confiança' },
];

/** Words people use for the same thing: a query word also matches any of these. */
export const SYNONYMS = {
  amperagem: ['corrente', 'amper'], amperes: ['corrente', 'amper'], esmerilhar: ['rebarbar'], lixar: ['rebarbar'], retificar: ['rebarbar'],
  respingos: ['salpicos'], salpicos: ['respingos'], umidade: ['humidade'], eletrodo: ['elétrodo', 'eletrodo'], eletrodos: ['elétrodo'],
  mascara: ['máscara', 'tonalidade'], simbologia: ['símbolo', 'simbolo'], terra: ['massa'], solda: ['soldadura', 'solda'],
  vazao: ['caudal'], stickout: ['stick-out'], tungsteno: ['tungstenio'],
};
