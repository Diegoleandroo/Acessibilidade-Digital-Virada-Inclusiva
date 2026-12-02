// Preferências de interface: o "molde" da dashboard.
// Cada deficiência escolhida no formulário liga um conjunto de ajustes,
// que o aluno ainda pode mudar um por um.

export const DEFICIENCIAS = [
  { grupo: 'Visual', itens: [
    { id: 'cegueira', icone: '🧑‍🦯', nome: 'Não enxergo', detalhe: 'Cegueira. Uso o teclado e preciso ouvir a tela.' },
    { id: 'baixa-visao', icone: '👓', nome: 'Enxergo pouco', detalhe: 'Baixa visão. Preciso de letras grandes e contraste.' },
    { id: 'daltonismo', icone: '🎨', nome: 'Confundo cores', detalhe: 'Daltonismo. Preciso de ícones e texto junto das cores.' },
  ] },
  { grupo: 'Auditiva', itens: [
    { id: 'surdez', icone: '🧏', nome: 'Não ouço ou ouço pouco', detalhe: 'Surdez. Preciso de legendas e avisos na tela.' },
  ] },
  { grupo: 'Física', itens: [
    { id: 'motora', icone: '🧑‍🦽', nome: 'Tenho dificuldade com as mãos', detalhe: 'Deficiência física ou motora. Preciso de botões grandes.' },
  ] },
  { grupo: 'Neurológica e cognitiva', itens: [
    { id: 'dislexia', icone: '🔤', nome: 'Tenho dificuldade para ler', detalhe: 'Dislexia. Ajuda ouvir e ter mais espaço no texto.' },
    { id: 'tdah', icone: '🎯', nome: 'Me distraio fácil', detalhe: 'TDAH. Prefiro uma coisa por vez.' },
    { id: 'autismo', icone: '🌿', nome: 'Prefiro telas calmas', detalhe: 'Autismo ou sensibilidade a estímulos.' },
    { id: 'epilepsia', icone: '⚡', nome: 'Luzes piscando me fazem mal', detalhe: 'Epilepsia fotossensível.' },
  ] },
  { grupo: 'Nenhuma', itens: [
    { id: 'nenhuma', icone: '🙂', nome: 'Não tenho deficiência', detalhe: 'Quero estudar e sentir na pele como é.' },
  ] },
];

export const NOME_DEFICIENCIA = Object.fromEntries(DEFICIENCIAS.flatMap((g) => g.itens.map((i) => [i.id, i.nome])));

// Ajustes disponíveis. `rotulo` aparece no formulário e nos "chips" do painel.
export const AJUSTES = [
  { id: 'leitorVoz', rotulo: 'Voz guia', ajuda: 'Lê em voz alta o botão, link ou campo em que você está.' },
  { id: 'teclado', rotulo: 'Foco bem visível', ajuda: 'Contorno grosso no item selecionado pelo teclado.' },
  { id: 'contraste', rotulo: 'Alto contraste', ajuda: 'Fundo preto e letras amarelas e brancas.' },
  { id: 'cursorGrande', rotulo: 'Ponteiro grande', ajuda: 'Seta do mouse maior.' },
  { id: 'iconesNasCores', rotulo: 'Ícones junto das cores', ajuda: 'Certo e errado aparecem com símbolo, não só cor.' },
  { id: 'alertasVisuais', rotulo: 'Avisos na tela', ajuda: 'Todo som vira um aviso grande na tela.' },
  { id: 'legendas', rotulo: 'Legendas e descrições sempre abertas', ajuda: 'Mostra a descrição de imagens e o texto dos áudios.' },
  { id: 'libras', rotulo: 'Tradutor de Libras (VLibras)', ajuda: 'Um avatar traduz o texto da tela para Libras. Precisa de internet.' },
  { id: 'botoesGrandes', rotulo: 'Botões grandes', ajuda: 'Botões maiores e mais espaçados.' },
  { id: 'cliquePermanencia', rotulo: 'Clique por permanência', ajuda: 'Deixe o ponteiro parado em cima de um botão para clicar.' },
  { id: 'espacamento', rotulo: 'Texto espaçado', ajuda: 'Mais espaço entre letras, palavras e linhas.' },
  { id: 'reguaLeitura', rotulo: 'Régua de leitura', ajuda: 'Uma faixa clara segue o mouse e escurece o resto.' },
  { id: 'linguagemSimples', rotulo: 'Linguagem simples', ajuda: 'Lições com frases curtas e palavras fáceis.' },
  { id: 'modoFoco', rotulo: 'Uma coisa por vez', ajuda: 'Lições em passos, sem distrações ao lado.' },
  { id: 'coresSuaves', rotulo: 'Cores calmas', ajuda: 'Cores menos fortes.' },
  { id: 'menosAnimacao', rotulo: 'Sem animações', ajuda: 'Nada se mexe nem pisca na tela.' },
];

export function prefsPadrao() {
  const p = Object.fromEntries(AJUSTES.map((a) => [a.id, false]));
  return { ...p, escala: 1, tema: 'claro', velocidadeVoz: 1 };
}

const REGRAS = {
  cegueira: { leitorVoz: true, teclado: true, menosAnimacao: true, legendas: true },
  'baixa-visao': { escala: 1.5, contraste: true, cursorGrande: true, teclado: true },
  daltonismo: { iconesNasCores: true },
  surdez: { alertasVisuais: true, legendas: true, libras: true },
  motora: { botoesGrandes: true, cursorGrande: true, teclado: true },
  dislexia: { espacamento: true, reguaLeitura: true, linguagemSimples: true, escala: 1.25 },
  tdah: { modoFoco: true, menosAnimacao: true },
  autismo: { coresSuaves: true, menosAnimacao: true, linguagemSimples: true },
  epilepsia: { menosAnimacao: true },
  nenhuma: {},
};

/** Monta as preferências a partir das deficiências marcadas. */
export function prefsDasDeficiencias(lista) {
  const p = prefsPadrao();
  for (const d of lista) {
    for (const [k, v] of Object.entries(REGRAS[d] || {})) {
      p[k] = k === 'escala' ? Math.max(p.escala, v) : v;
    }
  }
  return p;
}

/** Aplica as preferências no <html>: o CSS faz o resto. */
export function aplicarPrefs(p) {
  const html = document.documentElement;
  html.style.setProperty('--escala', p.escala || 1);
  html.dataset.tema = p.tema === 'escuro' ? 'escuro' : 'claro';
  for (const a of AJUSTES) {
    if (a.id === 'leitorVoz' || a.id === 'linguagemSimples' || a.id === 'modoFoco') continue;
    html.classList.toggle(`p-${a.id}`, Boolean(p[a.id]));
  }
  // botões da barra rápida
  const marcar = (k, v) => document.querySelector(`[data-rapido="${k}"]`)?.setAttribute('aria-pressed', String(Boolean(v)));
  marcar('contraste', p.contraste);
  marcar('tema', p.tema === 'escuro');
  marcar('voz', p.leitorVoz);
  marcar('libras', p.libras);
}

export function ajustesAtivos(p) {
  const lista = AJUSTES.filter((a) => p[a.id]).map((a) => a.rotulo);
  if (p.escala > 1) lista.unshift(`Texto ${Math.round(p.escala * 100)}%`);
  if (p.tema === 'escuro') lista.push('Tema escuro');
  return lista;
}
