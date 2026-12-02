// Voz neural Piper (https://github.com/OHF-Voice/piper1-gpl), rodando no próprio notebook.
// Um processo Python fica aberto com a voz carregada; o Node manda frases e recebe WAVs.
// Cada áudio gerado fica guardado em data/audio/: a segunda vez é instantânea e funciona offline.
// Se o Piper não estiver instalado (npm run piper), o site usa a voz do navegador.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const readline = require('readline');

const RAIZ = __dirname;
const VOZ = process.env.PIPER_VOZ || 'pt_BR-faber-medium';
const PASTA_VOZES = path.join(RAIZ, 'ferramentas', 'vozes');
const MODELO = path.join(PASTA_VOZES, `${VOZ}.onnx`);
const VENV = path.join(RAIZ, 'ferramentas', 'piper-venv');
const PYTHON = process.env.PIPER_PYTHON
  || path.join(VENV, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const WORKER = path.join(RAIZ, 'scripts', 'piper_worker.py');
const CACHE = path.join(RAIZ, 'data', 'audio');
const MAX_TEXTO = 600;

let processo = null;
let pronto = null;        // Promise que resolve quando o modelo carregou
let motivo = '';          // por que não está disponível
let falhas = 0;
let proximoId = 1;
const pendentes = new Map();  // id -> { ok, erro, timer }
const emAndamento = new Map(); // chave do cache -> Promise

function instalado() {
  if (!fs.existsSync(PYTHON)) { motivo = 'Piper não instalado (rode: npm run piper)'; return false; }
  if (!fs.existsSync(MODELO)) { motivo = `Voz ${VOZ} não encontrada em ferramentas/vozes`; return false; }
  return true;
}

function iniciar() {
  if (pronto) return pronto;
  if (!instalado()) return Promise.resolve(false);
  if (falhas >= 3) { motivo = 'Piper falhou 3 vezes; usando a voz do navegador'; return Promise.resolve(false); }

  pronto = new Promise((resolver) => {
    processo = spawn(PYTHON, [WORKER, MODELO], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const linhas = readline.createInterface({ input: processo.stdout });
    let erroTxt = '';
    processo.stderr.on('data', (d) => { erroTxt = (erroTxt + d).slice(-500); });

    linhas.on('line', (linha) => {
      let msg;
      try { msg = JSON.parse(linha); } catch { return; }
      if ('pronto' in msg) {
        if (msg.pronto) { motivo = ''; falhas = 0; console.log(`  Voz Piper pronta (${VOZ}).`); }
        else motivo = `Piper não carregou: ${msg.erro}`;
        return resolver(Boolean(msg.pronto));
      }
      const p = pendentes.get(msg.id);
      if (!p) return;
      pendentes.delete(msg.id); clearTimeout(p.timer);
      msg.ok ? p.ok() : p.erro(new Error(msg.erro || 'falha no Piper'));
    });

    processo.on('error', (e) => { motivo = `Não consegui abrir o Python: ${e.message}`; resolver(false); });
    processo.on('exit', (codigo) => {
      falhas++;
      if (!motivo) motivo = `Piper parou (código ${codigo}) ${erroTxt.trim()}`.trim();
      for (const p of pendentes.values()) { clearTimeout(p.timer); p.erro(new Error('Piper parou')); }
      pendentes.clear();
      processo = null; pronto = null;
      resolver(false);
    });
  });
  return pronto;
}

function pedir(texto, arquivo, velocidade) {
  return new Promise((ok, erro) => {
    const id = proximoId++;
    const timer = setTimeout(() => { pendentes.delete(id); erro(new Error('Piper demorou demais')); }, 30000);
    pendentes.set(id, { ok, erro, timer });
    processo.stdin.write(`${JSON.stringify({ id, texto, arquivo, velocidade })}\n`);
  });
}

/** Normaliza o texto e a velocidade, para que pedidos iguais caiam no mesmo arquivo de cache. */
function normalizar(texto, velocidade) {
  const t = String(texto || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXTO);
  const v = Math.round(Math.min(2, Math.max(0.5, Number(velocidade) || 1)) * 10) / 10;
  return { t, v };
}

/** Devolve o caminho de um WAV com o texto falado. Lança erro se o Piper não estiver disponível. */
async function sintetizar(texto, velocidade = 1) {
  const { t, v } = normalizar(texto, velocidade);
  if (!t) throw new Error('Texto vazio');
  const chave = crypto.createHash('sha1').update(`${VOZ}|${v}|${t}`).digest('hex');
  const arquivo = path.join(CACHE, `${chave}.wav`);
  if (fs.existsSync(arquivo)) return arquivo;
  if (emAndamento.has(chave)) return emAndamento.get(chave);

  const tarefa = (async () => {
    if (!(await iniciar())) throw new Error(motivo || 'Piper indisponível');
    fs.mkdirSync(CACHE, { recursive: true });
    const temporario = `${arquivo}.${process.pid}.tmp`;
    await pedir(t, temporario, v);
    fs.renameSync(temporario, arquivo); // só aparece no cache depois de pronto
    return arquivo;
  })().finally(() => emAndamento.delete(chave));
  emAndamento.set(chave, tarefa);
  return tarefa;
}

async function status() {
  const disponivel = await iniciar();
  return { disponivel, voz: VOZ, motivo: disponivel ? '' : motivo };
}

function encerrar() { processo?.kill(); }
process.on('exit', encerrar);

module.exports = { sintetizar, status, normalizar, VOZ, PASTA_VOZES, VENV };
