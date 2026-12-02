// Perfis dos alunos, salvos no localStorage deste computador (sem login).
import { prefsPadrao } from './prefs.js';

const CHAVE_USUARIOS = 'napele.usuarios';
const CHAVE_ATUAL = 'napele.atual';
const CORES = ['#e6f52b', '#e8479a', '#e87a10', '#009e9c', '#2e7be6', '#2f9e46'];

function ler(chave, padrao) {
  try { const v = localStorage.getItem(chave); return v ? JSON.parse(v) : padrao; }
  catch { return padrao; }
}
function gravar(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* armazenamento cheio ou bloqueado */ }
}

export function listarUsuarios() {
  const lista = ler(CHAVE_USUARIOS, []);
  // ignora dados corrompidos ou de versões antigas
  return Array.isArray(lista) ? lista.filter((u) => u && typeof u.id === 'string' && typeof u.nome === 'string')
    .map((u) => ({ deficiencias: [], prefs: {}, ...u, progresso: { licoes: {}, experiencias: {}, ...u.progresso } })) : [];
}

/** Primeira letra do nome, sem quebrar emojis ou acentos. */
export const inicial = (nome) => ([...String(nome).trim()][0] || '?').toUpperCase();

export function usuarioAtual() {
  const id = ler(CHAVE_ATUAL, null);
  return listarUsuarios().find((u) => u.id === id) || null;
}

export function entrar(id) { gravar(CHAVE_ATUAL, id); }
export function sair() { try { localStorage.removeItem(CHAVE_ATUAL); } catch { /* ignora */ } }

export function salvarUsuario(dados) {
  const usuarios = listarUsuarios();
  const i = usuarios.findIndex((u) => u.id === dados.id);
  if (i >= 0) {
    usuarios[i] = { ...usuarios[i], ...dados };
  } else {
    usuarios.push({
      id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
      cor: CORES[usuarios.length % CORES.length],
      criadoEm: new Date().toISOString(),
      progresso: { licoes: {}, experiencias: {} },
      prefs: prefsPadrao(),
      deficiencias: [],
      ...dados,
    });
  }
  gravar(CHAVE_USUARIOS, usuarios);
  return i >= 0 ? usuarios[i] : usuarios[usuarios.length - 1];
}

export function removerUsuario(id) {
  gravar(CHAVE_USUARIOS, listarUsuarios().filter((u) => u.id !== id));
  if (ler(CHAVE_ATUAL, null) === id) sair();
}

export function atualizarAtual(fn) {
  const u = usuarioAtual();
  if (!u) return null;
  fn(u);
  return salvarUsuario(u);
}

export function marcarLicao(id, acertos, total) {
  return atualizarAtual((u) => { u.progresso.licoes[id] = { concluida: true, acertos, total, em: new Date().toISOString() }; });
}
export function marcarExperiencia(id) {
  return atualizarAtual((u) => { u.progresso.experiencias[id] = { em: new Date().toISOString() }; });
}
