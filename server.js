// Na Pele — servidor sem dependências (só Node.js).
// Serve o front-end (pasta public/) e uma API pequena (pasta data/).
// Os perfis dos alunos ficam no localStorage do navegador; o servidor guarda
// apenas os registros anônimos das experiências (mural do pátio).

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { obterPictograma } = require('./pictogramas');
const vozPiper = require('./voz-piper');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA = path.join(__dirname, 'data');
const REGISTROS = path.join(DATA, 'registros.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

function lerJSON(nome, padrao) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, nome), 'utf8')); }
  catch { return padrao; }
}

function enviarJSON(res, status, corpo) {
  res.writeHead(status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(corpo));
}

function lerCorpo(req, limite = 10 * 1024) {
  return new Promise((ok, erro) => {
    let dados = '';
    req.on('data', (parte) => {
      dados += parte;
      if (dados.length > limite) { erro(new Error('corpo grande demais')); req.destroy(); }
    });
    req.on('end', () => { try { ok(dados ? JSON.parse(dados) : {}); } catch (e) { erro(e); } });
    req.on('error', erro);
  });
}

const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// ---------- API ----------
async function api(req, res, url) {
  const partes = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const [recurso, id] = partes;

  if (req.method === 'GET') {
    if (recurso === 'licoes') {
      const licoes = lerJSON('licoes.json', []);
      if (!id) return enviarJSON(res, 200, licoes.map(({ partes, quiz, ...resto }) => ({ ...resto, totalPartes: partes.length })));
      const licao = licoes.find((l) => l.id === id);
      return licao ? enviarJSON(res, 200, licao) : enviarJSON(res, 404, { erro: 'Lição não encontrada' });
    }
    if (recurso === 'experiencias') {
      const lista = lerJSON('experiencias.json', []);
      if (!id) return enviarJSON(res, 200, lista);
      const exp = lista.find((e) => e.id === id);
      return exp ? enviarJSON(res, 200, exp) : enviarJSON(res, 404, { erro: 'Experiência não encontrada' });
    }
    if (recurso === 'pictograma') {
      // /api/pictograma/cadeira%20de%20rodas -> PNG do ARASAAC (com cache em disco)
      let palavra;
      try { palavra = decodeURIComponent(id || '').slice(0, 60); } catch { return enviarJSON(res, 400, { erro: 'Palavra inválida' }); }
      if (!palavra.trim()) return enviarJSON(res, 400, { erro: 'Informe uma palavra' });
      let arquivo;
      try { arquivo = await obterPictograma(palavra); }
      catch (e) { return enviarJSON(res, 503, { erro: `ARASAAC indisponível: ${e.message}` }); }
      if (!arquivo) return enviarJSON(res, 404, { erro: 'Sem pictograma para essa palavra' });
      res.writeHead(200, { 'Content-Type': MIME['.png'], 'Cache-Control': 'public, max-age=604800' });
      return fs.createReadStream(arquivo).pipe(res);
    }
    if (recurso === 'apps') return enviarJSON(res, 200, lerJSON('apps.json', []));
    if (recurso === 'cartazes') return enviarJSON(res, 200, lerJSON('cartazes.json', {}));
    if (recurso === 'estatisticas') {
      const regs = lerJSON('registros.json', []);
      // "hoje" no fuso do computador (no Brasil, UTC-3), não em UTC
      const diaLocal = (d) => new Date(d).toLocaleDateString('sv-SE');
      const hoje = diaLocal(Date.now());
      const porExperiencia = {};
      for (const r of regs) porExperiencia[r.experiencia] = (porExperiencia[r.experiencia] || 0) + 1;
      return enviarJSON(res, 200, {
        total: regs.length,
        hoje: regs.filter((r) => diaLocal(r.data) === hoje).length,
        porExperiencia,
        reflexoes: regs.filter((r) => r.reflexao).slice(-6).reverse()
          .map(({ experiencia, reflexao, dificuldade, data }) => ({ experiencia, reflexao, dificuldade, data })),
      });
    }
  }

  // ---------- Voz Piper ----------
  if (recurso === 'voz' && req.method === 'GET' && id === 'status') {
    return enviarJSON(res, 200, await vozPiper.status());
  }
  if (recurso === 'voz' && req.method === 'POST' && !id) {
    // { texto, velocidade } -> WAV falado pela voz neural (com cache em data/audio/)
    let corpo;
    try { corpo = await lerCorpo(req); } catch { return enviarJSON(res, 400, { erro: 'JSON inválido' }); }
    if (!corpo || typeof corpo.texto !== 'string' || !corpo.texto.trim()) return enviarJSON(res, 400, { erro: 'Envie { texto }' });
    let arquivo;
    try { arquivo = await vozPiper.sintetizar(corpo.texto, corpo.velocidade); }
    catch (e) { return enviarJSON(res, 503, { erro: e.message }); }
    res.writeHead(200, { 'Content-Type': MIME['.wav'], 'Cache-Control': 'no-store' });
    return fs.createReadStream(arquivo).pipe(res);
  }

  if (req.method === 'POST' && recurso === 'registros') {
    let corpo;
    try { corpo = await lerCorpo(req); } catch { return enviarJSON(res, 400, { erro: 'JSON inválido' }); }
    if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return enviarJSON(res, 400, { erro: 'Envie um objeto JSON' });
    const experiencias = lerJSON('experiencias.json', []).map((e) => e.id);
    if (!experiencias.includes(corpo.experiencia)) return enviarJSON(res, 400, { erro: 'Experiência desconhecida' });
    const registro = {
      experiencia: corpo.experiencia,
      concluiu: Boolean(corpo.concluiu),
      duracaoSeg: Math.max(0, Math.min(3600, Number(corpo.duracaoSeg) || 0)),
      dificuldade: ['facil', 'dificil', 'muito-dificil'].includes(corpo.dificuldade) ? corpo.dificuldade : null,
      reflexao: texto(corpo.reflexao, 280),
      data: new Date().toISOString(),
    };
    const regs = lerJSON('registros.json', []);
    regs.push(registro);
    fs.writeFileSync(REGISTROS, JSON.stringify(regs.slice(-2000), null, 1));
    return enviarJSON(res, 201, registro);
  }

  return enviarJSON(res, 404, { erro: 'Rota não encontrada' });
}

// ---------- Arquivos estáticos ----------
function estatico(req, res, url) {
  let caminho;
  try { caminho = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end('URL inválida'); }
  if (caminho.endsWith('/')) caminho += 'index.html';
  const arquivo = path.normalize(path.join(PUBLIC, caminho));
  if (!arquivo.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(arquivo, (erro, conteudo) => {
    if (erro) {
      // SPA: qualquer rota desconhecida devolve o index.html
      return fs.readFile(path.join(PUBLIC, 'index.html'), (e2, html) => {
        if (e2) { res.writeHead(500); return res.end('index.html não encontrado'); }
        res.writeHead(200, { 'Content-Type': MIME['.html'] }); res.end(html);
      });
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(arquivo)] || 'application/octet-stream' });
    res.end(conteudo);
  });
}

const servidor = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { res.writeHead(400); return res.end(); }
  if (url.pathname.startsWith('/api')) {
    return api(req, res, url).catch((e) => { console.error(e); enviarJSON(res, 500, { erro: 'Erro interno' }); });
  }
  estatico(req, res, url);
});

// Num evento ao vivo, um erro inesperado não pode derrubar o estande.
process.on('uncaughtException', (e) => console.error('Erro inesperado (servidor continua):', e));

servidor.listen(PORT, '0.0.0.0', () => {
  // Carrega a voz Piper já na partida, para a primeira fala não demorar.
  // A primeira síntese é lenta (~4 s), então já gera uma frase de aquecimento.
  vozPiper.status().then((s) => {
    if (!s.disponivel) return console.log(`  Voz Piper desligada: ${s.motivo}. Usando a voz do navegador.`);
    vozPiper.sintetizar('Olá! Bem-vindo ao Na Pele.').catch(() => {});
  });
  console.log(`\n  Na Pele rodando!\n  Neste computador: http://localhost:${PORT}`);
  for (const lista of Object.values(os.networkInterfaces())) {
    for (const i of lista || []) {
      if (i.family === 'IPv4' && !i.internal) console.log(`  No tablet (mesma rede Wi-Fi): http://${i.address}:${PORT}/#/tablet`);
    }
  }
  console.log('');
});
