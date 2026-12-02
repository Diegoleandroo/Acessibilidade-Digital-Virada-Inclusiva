// Voz guia: um "leitor de tela" simples.
// Usa a voz neural Piper do servidor (/api/voz) quando ela está instalada;
// senão, ou se ela falhar, usa a síntese de voz do navegador.
// Não substitui o NVDA, mas permite a experiência em qualquer computador.

let ligada = false;     // preferência do aluno
let forcada = false;    // ligada à força durante a experiência "Sem enxergar"
let velocidade = 1;
let vozPt = null;

const sintese = 'speechSynthesis' in window ? window.speechSynthesis : null;

function escolherVoz() {
  if (!sintese) return;
  const vozes = sintese.getVoices();
  vozPt = vozes.find((v) => v.lang === 'pt-BR' && /google|natural|online/i.test(v.name))
    || vozes.find((v) => v.lang === 'pt-BR')
    || vozes.find((v) => v.lang?.startsWith('pt')) || null;
}
if (sintese) { escolherVoz(); sintese.onvoiceschanged = escolherVoz; }

// ---------- Voz Piper (servidor) ----------
let piper = false;
fetch('/api/voz/status').then((r) => r.json()).then((s) => { piper = Boolean(s.disponivel); }).catch(() => {});
export const motorDeVoz = () => (piper ? 'piper' : 'navegador');

let audioAtual = null;
const LIMITE_PIPER = 4000; // ms; passou disso, a frase sai pela voz do navegador

/** Pede o WAV da frase ao servidor. Resolve com uma URL de blob, ou null se falhar. */
function buscarAudio(frase) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), LIMITE_PIPER);
  return fetch('/api/voz', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto: frase, velocidade }), signal: ctrl.signal,
  })
    .then((r) => (r.ok ? r.blob() : null))
    .then((b) => (b ? URL.createObjectURL(b) : null))
    .catch(() => null)
    .finally(() => clearTimeout(t));
}

function tocar(url, minha) {
  return new Promise((ok) => {
    if (minha !== geracao) { URL.revokeObjectURL(url); return ok(); }
    const a = new Audio(url);
    audioAtual = a;
    const fim = () => { URL.revokeObjectURL(url); if (audioAtual === a) audioAtual = null; ok(); };
    a.onended = fim; a.onerror = fim; a.onpause = fim;
    a.play().catch(fim);
  });
}

export const vozDisponivel = () => Boolean(sintese) || piper;
export const narrando = () => ligada || forcada;

export function configurarVoz(opcoes) {
  if ('ligada' in opcoes) ligada = opcoes.ligada;
  if ('velocidade' in opcoes) velocidade = opcoes.velocidade || 1;
  if (!narrando()) calar();
}
export function forcarNarracao(v) { forcada = v; if (!narrando()) calar(); }

// O Chrome corta falas longas (~15 s), então o texto é dividido em frases.
// Cada frase tem um tempo-limite, porque às vezes o navegador não avisa que terminou.
function falarFrase(frase) {
  if (!sintese) return Promise.resolve();
  return new Promise((ok) => {
    const f = new SpeechSynthesisUtterance(frase);
    f.lang = 'pt-BR';
    if (vozPt) f.voice = vozPt;
    f.rate = velocidade;
    const limite = setTimeout(ok, 3000 + (frase.length * 90) / velocidade);
    f.onend = f.onerror = () => { clearTimeout(limite); ok(); };
    sintese.speak(f);
  });
}

let geracao = 0;
// Falas com interromper=false esperam a fala anterior terminar (fila).
let fila = Promise.resolve();
export function falar(texto, { interromper = true } = {}) {
  if (!texto || (!sintese && !piper)) return Promise.resolve();
  if (interromper) pararAudio();
  const minha = geracao;
  const frases = String(texto).replace(/\s+/g, ' ').trim().split(/(?<=[.!?:;])\s+/).filter(Boolean);
  const executar = async () => {
    // Com Piper: já pede a próxima frase enquanto a atual toca
    let proxima = piper ? buscarAudio(frases[0]) : null;
    for (let i = 0; i < frases.length; i++) {
      if (minha !== geracao) return; // outra fala interrompeu esta
      if (piper) {
        const url = await proxima;
        proxima = i + 1 < frases.length ? buscarAudio(frases[i + 1]) : null;
        if (minha !== geracao) { if (url) URL.revokeObjectURL(url); return; }
        if (url) { await tocar(url, minha); continue; }
      }
      await falarFrase(frases[i]); // reserva: voz do navegador
    }
  };
  fila = (interromper ? executar() : fila.then(executar)).catch(() => {});
  return fila;
}
function pararAudio() {
  geracao++;
  sintese?.cancel();
  audioAtual?.pause(); // o onpause encerra a frase e libera a URL
}
export function calar() { pararAudio(); }

// ---------- Como o leitor descreve cada elemento ----------
function textoDe(el) { return (el?.innerText || el?.textContent || '').replace(/\s+/g, ' ').trim(); }

export function nomeAcessivel(el) {
  if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
  const ids = el.getAttribute('aria-labelledby');
  if (ids) return ids.split(' ').map((id) => textoDe(document.getElementById(id))).join(' ');
  if (el.labels?.length) return textoDe(el.labels[0]);
  if (el.tagName === 'IMG') return el.alt;
  if (el.title) return el.title;
  if (el.tagName === 'FIELDSET') return textoDe(el.querySelector('legend'));
  return textoDe(el) || el.value || el.placeholder || '';
}

export function descrever(el) {
  const nome = nomeAcessivel(el);
  const tag = el.tagName;
  const papel = el.getAttribute('role');
  const tipo = el.type;
  let desc;
  if (/^H[1-6]$/.test(tag)) desc = `${nome}. Título nível ${tag[1]}`;
  else if (tag === 'A') desc = `Link, ${nome}`;
  else if (tag === 'BUTTON' || papel === 'button') {
    const pressionado = el.getAttribute('aria-pressed');
    desc = `${nome}, botão${pressionado === 'true' ? ', ligado' : pressionado === 'false' ? ', desligado' : ''}`;
  } else if (tag === 'INPUT' && tipo === 'checkbox') desc = `${nome}, caixa de seleção, ${el.checked ? 'marcada' : 'não marcada'}`;
  else if (tag === 'INPUT' && tipo === 'radio') {
    const grupo = el.closest('fieldset')?.querySelector('legend');
    desc = `${nome}, opção ${el.checked ? 'selecionada' : 'não selecionada'}${grupo ? `, grupo ${textoDe(grupo)}` : ''}`;
  } else if (tag === 'INPUT' && tipo === 'range') desc = `${nome}, controle deslizante, ${el.getAttribute('aria-valuetext') || el.value}`;
  else if (tag === 'INPUT' || tag === 'TEXTAREA') desc = `${nome}, campo de edição${el.value ? `, ${el.value}` : ', vazio'}`;
  else if (tag === 'SELECT') desc = `${nome}, caixa de combinação, ${el.selectedOptions[0]?.text || ''}`;
  else if (tag === 'SUMMARY') desc = `${nome}, ${el.parentElement.open ? 'expandido' : 'recolhido'}`;
  else desc = nome;
  const dica = el.getAttribute('aria-describedby');
  if (dica) desc += `. ${dica.split(' ').map((id) => textoDe(document.getElementById(id))).join(' ')}`;
  if (el.getAttribute('aria-invalid') === 'true') desc += '. Inválido';
  return desc;
}

// Fala o que recebe o foco
document.addEventListener('focusin', (e) => {
  if (narrando() && e.target !== document.body) falar(descrever(e.target));
});
// Fala de novo quando uma caixa é marcada pelo teclado
document.addEventListener('change', (e) => {
  if (narrando() && e.target.matches('input[type=checkbox], input[type=radio]')) falar(descrever(e.target));
});
// Fala os avisos da região "aria-live"
const regiao = document.getElementById('anunciar');
if (regiao) {
  new MutationObserver(() => { if (narrando() && regiao.textContent) falar(regiao.textContent, { interromper: false }); })
    .observe(regiao, { childList: true, characterData: true, subtree: true });
}
