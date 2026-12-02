// Pictogramas do ARASAAC (https://arasaac.org), em português do Brasil.
// Na primeira vez, busca na API e salva a imagem em data/pictogramas/.
// Depois, serve do disco: no dia do evento funciona mesmo sem internet.
//
// Licença dos pictogramas: CC BY-NC-SA. Autor: Sergio Palao.
// Origem: ARASAAC. Propriedade: Governo de Aragão (Espanha).

const fs = require('fs');
const path = require('path');

const PASTA = path.join(__dirname, 'data', 'pictogramas');
const INDICE = path.join(PASTA, 'indice.json');
const BUSCA = 'https://api.arasaac.org/v1/pictograms/br/bestsearch/';
const IMAGEM = (id) => `https://static.arasaac.org/pictograms/${id}/${id}_300.png`;

// Palavras usadas fora das lições (experiência "Sem ouvir").
const PALAVRAS_FIXAS = ['professora', 'tocar'];

/** "Cadeira de rodas" -> "cadeira-de-rodas" (nome do arquivo). */
function slug(palavra) {
  return String(palavra).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

function lerIndice() {
  try { return JSON.parse(fs.readFileSync(INDICE, 'utf8')); } catch { return {}; }
}
function salvarIndice(chave, valor) {
  fs.mkdirSync(PASTA, { recursive: true });
  const indice = lerIndice();
  indice[chave] = valor;
  fs.writeFileSync(INDICE, JSON.stringify(indice, null, 1));
}

const emAndamento = new Map();

/**
 * Devolve o caminho do PNG do pictograma, ou null se o ARASAAC não tem essa palavra.
 * Lança erro se precisar da internet e ela não estiver disponível.
 */
function obterPictograma(palavra) {
  const chave = slug(palavra);
  if (!chave) return Promise.resolve(null);
  const arquivo = path.join(PASTA, `${chave}.png`);
  if (fs.existsSync(arquivo)) return Promise.resolve(arquivo);
  if (lerIndice()[chave]?.naoEncontrado) return Promise.resolve(null);
  if (emAndamento.has(chave)) return emAndamento.get(chave);

  const tarefa = (async () => {
    const r = await fetch(BUSCA + encodeURIComponent(String(palavra).trim()), { signal: AbortSignal.timeout(8000) });
    if (r.status === 404) { salvarIndice(chave, { palavra, naoEncontrado: true }); return null; }
    if (!r.ok) throw new Error(`ARASAAC respondeu ${r.status}`);
    const [primeiro] = await r.json();
    if (!primeiro?._id) { salvarIndice(chave, { palavra, naoEncontrado: true }); return null; }
    const img = await fetch(IMAGEM(primeiro._id), { signal: AbortSignal.timeout(10000) });
    if (!img.ok) throw new Error(`Imagem do ARASAAC respondeu ${img.status}`);
    fs.mkdirSync(PASTA, { recursive: true });
    fs.writeFileSync(arquivo, Buffer.from(await img.arrayBuffer()));
    salvarIndice(chave, { palavra, id: primeiro._id });
    return arquivo;
  })().finally(() => emAndamento.delete(chave));

  emAndamento.set(chave, tarefa);
  return tarefa;
}

/** Todas as palavras que a plataforma usa (lições + experiências). */
function palavrasUsadas() {
  let licoes = [];
  try { licoes = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'licoes.json'), 'utf8')); } catch { /* ignora */ }
  const todas = licoes.flatMap((l) => l.partes.flatMap((p) => p.pictogramas || []));
  return [...new Set([...todas, ...PALAVRAS_FIXAS])];
}

module.exports = { obterPictograma, palavrasUsadas, slug };
