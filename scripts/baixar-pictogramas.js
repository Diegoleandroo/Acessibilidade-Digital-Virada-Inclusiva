// Baixa antes do evento todos os pictogramas usados, para funcionar sem internet.
// Uso: npm run pictogramas
const { obterPictograma, palavrasUsadas } = require('../pictogramas');

(async () => {
  const palavras = palavrasUsadas();
  let ok = 0; const faltando = []; const erros = [];
  for (const p of palavras) {
    try {
      if (await obterPictograma(p)) ok++;
      else faltando.push(p);
    } catch (e) { erros.push(`${p} (${e.message})`); }
  }
  console.log(`\n  Pictogramas prontos: ${ok} de ${palavras.length}`);
  if (faltando.length) console.log(`  Sem pictograma no ARASAAC (vão usar emoji): ${faltando.join(', ')}`);
  if (erros.length) { console.log(`  Erros (verifique a internet): ${erros.join(', ')}`); process.exitCode = 1; }
  console.log('');
})();
