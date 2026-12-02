// Utilidades de interface: escape de HTML, avisos (som + visual), régua de leitura
// e clique por permanência.

export const ctx = { prefs: null };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function $(sel, raiz = document) { return raiz.querySelector(sel); }
export function $$(sel, raiz = document) { return [...raiz.querySelectorAll(sel)]; }

/** Mensagem para leitores de tela (e para a voz guia). */
export function anunciar(msg) {
  const r = document.getElementById('anunciar');
  r.textContent = '';
  setTimeout(() => { r.textContent = msg; }, 60);
}

// ---------- Sons ----------
let audio;
export function som(tipo = 'info') {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const notas = { certo: [660, 880], erro: [220, 180], info: [520], aviso: [440, 440] }[tipo] || [520];
    notas.forEach((freq, i) => {
      const o = audio.createOscillator(); const g = audio.createGain();
      o.type = tipo === 'erro' ? 'square' : 'sine';
      o.frequency.value = freq;
      const t = audio.currentTime + i * 0.14;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + 0.14);
    });
  } catch { /* sem áudio */ }
}

const ICONE = { certo: '✓', erro: '✕', info: 'ℹ', aviso: '!' };

/**
 * Avisa o aluno. Quem ouve recebe um som; todo mundo recebe o texto.
 * Com "Avisos na tela" ligado (surdez), o aviso fica grande e demora mais para sumir.
 */
export function alertar(msg, tipo = 'info', { semSom = false } = {}) {
  if (!semSom) som(tipo);
  anunciar(msg);
  const caixa = document.getElementById('avisos');
  const grande = Boolean(ctx.prefs?.alertasVisuais);
  const el = document.createElement('div');
  el.className = `aviso aviso-${tipo}${grande ? ' aviso-grande' : ''}`;
  el.innerHTML = `<span class="aviso-icone" aria-hidden="true">${ICONE[tipo]}</span><span>${esc(msg)}</span>`;
  caixa.append(el);
  if (grande) document.body.classList.add(`borda-${tipo}`);
  setTimeout(() => {
    el.remove();
    document.body.classList.remove(`borda-${tipo}`);
  }, grande ? 6000 : 3200);
}

// ---------- Pictogramas (ARASAAC, servidos pelo back-end) ----------
/**
 * Um pictograma com a palavra embaixo. Fica dentro de um elemento [data-com-picto]:
 * se nenhuma imagem carregar (sem internet e sem cache), aparece o emoji `.so-sem-picto`.
 */
export function picto(palavra, { legenda = true } = {}) {
  return `<span class="picto-item"><img class="picto-img" src="/api/pictograma/${encodeURIComponent(palavra)}" alt="" decoding="async">${
    legenda ? `<span class="picto-palavra">${esc(palavra)}</span>` : ''}</span>`;
}
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.classList.contains('picto-img')) return;
  const caixa = img.closest('[data-com-picto]');
  img.closest('.picto-item').remove();
  if (caixa && !caixa.querySelector('.picto-img')) caixa.classList.add('sem-picto');
}, true);

// ---------- Régua de leitura ----------
const regua = document.getElementById('regua');
document.addEventListener('pointermove', (e) => {
  if (!document.documentElement.classList.contains('p-reguaLeitura') || e.pointerType === 'touch') { regua.hidden = true; return; }
  regua.hidden = false;
  regua.style.transform = `translateY(${e.clientY}px)`;
});

// ---------- Clique por permanência (dwell click) ----------
const anel = document.getElementById('anel');
const ALVOS = 'button, a[href], input, select, summary, label, [role=button]';
const TEMPO = 1400;
let timer = null; let alvoAtual = null; let ultimoClicado = null;

function cancelarPermanencia() { clearTimeout(timer); timer = null; anel.hidden = true; alvoAtual = null; }

document.addEventListener('pointerover', (e) => {
  if (!document.documentElement.classList.contains('p-cliquePermanencia') || e.pointerType === 'touch') return;
  const alvo = e.target.closest(ALVOS);
  if (alvo === alvoAtual) return;
  cancelarPermanencia();
  if (!alvo || alvo === ultimoClicado || alvo.disabled) return;
  alvoAtual = alvo;
  anel.hidden = false;
  anel.style.setProperty('--dur', `${TEMPO}ms`);
  anel.classList.remove('girando'); void anel.offsetWidth; anel.classList.add('girando');
  timer = setTimeout(() => {
    ultimoClicado = alvo; cancelarPermanencia();
    alvo.focus?.(); alvo.click();
  }, TEMPO);
});
document.addEventListener('pointermove', (e) => {
  anel.style.left = `${e.clientX}px`; anel.style.top = `${e.clientY}px`;
});
document.addEventListener('pointerout', (e) => {
  if (!e.relatedTarget || !e.relatedTarget.closest?.(ALVOS)) { cancelarPermanencia(); ultimoClicado = null; }
});
