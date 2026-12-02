// Gera antes do evento o áudio Piper de todas as lições e instruções,
// para que o "Ouvir" toque na hora, sem esperar a síntese.
// Uso: npm run audios   (depois de npm run piper)
const fs = require('fs');
const path = require('path');
const { sintetizar, status } = require('../voz-piper');

const ler = (nome) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', nome), 'utf8'));
// Mesma divisão em frases que o navegador usa (public/js/voz.js)
const frases = (t) => String(t).replace(/\s+/g, ' ').trim().split(/(?<=[.!?:;])\s+/).filter(Boolean);

(async () => {
  const s = await status();
  if (!s.disponivel) { console.error(`\n  Piper indisponível: ${s.motivo}\n`); process.exit(1); }

  const textos = [];
  for (const l of ler('licoes.json')) {
    textos.push(l.titulo, l.resumo);
    for (const p of l.partes) textos.push(p.titulo, ...p.texto, p.simples, `Imagem: ${p.figura.descricao}`);
  }
  for (const x of ler('experiencias.json')) textos.push(x.titulo, x.resumo, ...x.instrucoes);
  const todas = [...new Set(textos.flatMap(frases))];

  const inicio = Date.now();
  let feitas = 0;
  for (const f of todas) {
    try { await sintetizar(f, 1); feitas++; } catch (e) { console.error(`  Falhou: "${f.slice(0, 40)}…" (${e.message})`); }
    if (feitas % 20 === 0) process.stdout.write(`\r  ${feitas}/${todas.length} frases`);
  }
  console.log(`\r  ${feitas}/${todas.length} frases prontas em ${Math.round((Date.now() - inicio) / 1000)} s (velocidade normal).\n`);
  process.exit(0);
})();
