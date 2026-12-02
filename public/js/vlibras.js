// VLibras (governo federal): avatar que traduz o texto da página para Libras.
// https://github.com/spbgovbr-vlibras/vlibras-portal
// O script só é baixado quando o ajuste "Tradutor de Libras" é ligado.
// Para esconder, o CSS some com o botão e o avatar (classe p-libras no <html>).

const RAIZ = 'https://vlibras.gov.br/app';
let estado = 'parado'; // parado | carregando | pronto | erro

// Com o avatar aberto, o VLibras escuta os cliques da página para traduzir
// o texto clicado e corta a propagação, o que travava todos os botões do site.
// Este filtro deixa os cliques em controles (botões, links, campos) seguirem
// normalmente; clicar em texto comum continua traduzindo.
const CONTROLE = 'a[href], button, input, select, textarea, label, summary, [role=button], [role=link], [role=checkbox], [role=radio], [contenteditable=""], [contenteditable=true]';
const DO_VLIBRAS = '[vw], #vlibras-access-wrapper, #vlibras-app-root';
const EVENTOS = new Set(['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend']);
const embrulhos = new WeakMap();
let filtroInstalado = false;
function ehControleDoSite(e) {
  const alvo = e.target instanceof Element ? e.target : null;
  return Boolean(alvo?.closest(CONTROLE) && !alvo.closest(DO_VLIBRAS));
}
function filtrarCliquesDoVLibras() {
  if (filtroInstalado) return;
  filtroInstalado = true;
  // O VLibras escuta no document, no html e no body; só esses alvos recebem o filtro.
  const raizes = (alvo) => alvo === window || alvo === document || alvo === document.documentElement || alvo === document.body;
  const proto = EventTarget.prototype;
  const adicionar = proto.addEventListener;
  const remover = proto.removeEventListener;
  proto.addEventListener = function (tipo, fn, op) {
    if (!raizes(this) || !EVENTOS.has(tipo) || typeof fn !== 'function') return adicionar.call(this, tipo, fn, op);
    if (!embrulhos.has(fn)) embrulhos.set(fn, function (e) { if (!ehControleDoSite(e)) return fn.call(this, e); });
    return adicionar.call(this, tipo, embrulhos.get(fn), op);
  };
  proto.removeEventListener = function (tipo, fn, op) {
    return remover.call(this, tipo, (raizes(this) && embrulhos.get(fn)) || fn, op);
  };
}

export function ativarVLibras(ligar) {
  if (!ligar || estado === 'carregando' || estado === 'pronto') return;
  filtrarCliquesDoVLibras();
  estado = 'carregando';
  const s = document.createElement('script');
  s.src = `${RAIZ}/vlibras-plugin.js`;
  s.async = true;
  s.onload = () => {
    try { new window.VLibras.Widget(RAIZ); estado = 'pronto'; } catch (e) { console.warn('VLibras', e); estado = 'erro'; }
  };
  s.onerror = () => { estado = 'erro'; console.warn('VLibras não carregou (sem internet?)'); s.remove(); };
  document.body.append(s);
}

/** Abre o avatar. Devolve false se ainda não deu para carregar. */
export function abrirVLibras() {
  if (estado === 'erro') { estado = 'parado'; ativarVLibras(true); return false; }
  const abrir = window.VLibrasWidget?.open;
  if (typeof abrir !== 'function') return false;
  abrir();
  return true;
}
