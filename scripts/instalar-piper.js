// Instala a voz neural Piper só para este projeto (não mexe no Python do sistema).
// Uso: npm run piper   (precisa de internet e do Python 3.9+ instalado)
//
// 1. Cria um ambiente Python em ferramentas/piper-venv
// 2. Instala o pacote piper-tts (PyPI)
// 3. Baixa a voz brasileira pt_BR-faber-medium (Hugging Face, rhasspy/piper-voices)
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { VOZ, PASTA_VOZES, VENV } = require('../voz-piper');

const win = process.platform === 'win32';
const pyVenv = path.join(VENV, win ? 'Scripts/python.exe' : 'bin/python');

function rodar(cmd, args, titulo) {
  console.log(`\n> ${titulo}`);
  const r = spawnSync(cmd, args, { stdio: 'inherit', windowsHide: true });
  if (r.error || r.status !== 0) {
    console.error(`\n  Falhou: ${titulo}${r.error ? ` (${r.error.message})` : ''}`);
    process.exit(1);
  }
}

function acharPython() {
  for (const [cmd, args] of [['py', ['-3']], ['python', []], ['python3', []]]) {
    const r = spawnSync(cmd, [...args, '-c', 'import sys; print(sys.version_info >= (3, 9))'], { encoding: 'utf8', windowsHide: true });
    if (r.status === 0 && r.stdout.trim() === 'True') return [cmd, args];
  }
  console.error('  Não encontrei o Python 3.9 ou mais novo. Instale em https://www.python.org/downloads/');
  process.exit(1);
}

if (!fs.existsSync(pyVenv)) {
  const [cmd, args] = acharPython();
  rodar(cmd, [...args, '-m', 'venv', VENV], 'Criando ambiente Python em ferramentas/piper-venv');
}
rodar(pyVenv, ['-m', 'pip', 'install', '--upgrade', '--disable-pip-version-check', 'piper-tts'], 'Instalando piper-tts');

fs.mkdirSync(PASTA_VOZES, { recursive: true });
if (!fs.existsSync(path.join(PASTA_VOZES, `${VOZ}.onnx`))) {
  rodar(pyVenv, ['-m', 'piper.download_voices', VOZ, '--data-dir', PASTA_VOZES], `Baixando a voz ${VOZ}`);
}

console.log(`\n  Pronto! Voz Piper instalada (${VOZ}). Reinicie o servidor com: npm start\n`);
