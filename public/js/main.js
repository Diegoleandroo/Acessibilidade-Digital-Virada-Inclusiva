// Ponto de entrada: estado global, rotas (#/...), cabeçalho e barra de ajustes rápidos.
import { usuarioAtual, salvarUsuario, sair, inicial } from './store.js';
import { prefsPadrao, aplicarPrefs } from './prefs.js';
import { configurarVoz, calar } from './voz.js';
import { ctx, esc, anunciar } from './ui.js';
import { telaInicio, telaFormulario, telaPainel, telaLicao, telaExperiencias, telaCartazes, telaTablet } from './telas.js';
import { telaExperiencia } from './experiencias.js';
import { ativarVLibras } from './vlibras.js';

const CHAVE_VISITANTE = 'napele.visitante';

const estado = { usuario: null, prefs: prefsPadrao() };

function prefsVisitante() {
  try { return { ...prefsPadrao(), ...JSON.parse(localStorage.getItem(CHAVE_VISITANTE) || '{}') }; }
  catch { return prefsPadrao(); }
}

/** Troca as preferências da tela. `salvar` grava no perfil (ou no visitante). */
function definirPrefs(p, { salvar = true } = {}) {
  estado.prefs = { ...p };
  ctx.prefs = estado.prefs;
  aplicarPrefs(estado.prefs);
  configurarVoz({ ligada: estado.prefs.leitorVoz, velocidade: estado.prefs.velocidadeVoz });
  ativarVLibras(estado.prefs.libras);
  if (!salvar) return;
  if (estado.usuario) {
    estado.usuario.prefs = estado.prefs;
    estado.usuario = salvarUsuario(estado.usuario);
  } else {
    try { localStorage.setItem(CHAVE_VISITANTE, JSON.stringify(estado.prefs)); } catch { /* ignora */ }
  }
}

function carregarUsuario() {
  estado.usuario = usuarioAtual();
  definirPrefs(estado.usuario ? { ...prefsPadrao(), ...estado.usuario.prefs } : prefsVisitante(), { salvar: false });
  desenharCabecalho();
}

function sairDoPerfil() {
  sair();
  carregarUsuario();
  irPara('/');
}

const irPara = (rota) => { location.hash = `#${rota}`; };

const app = { estado, definirPrefs, carregarUsuario, irPara, sairDoPerfil };

// ---------- Cabeçalho ----------
function desenharCabecalho() {
  const u = estado.usuario;
  const rotaAtual = location.hash.replace(/^#/, '') || '/';
  const links = u
    ? [['/painel', 'Painel'], ['/experiencias', 'Sinta na pele'], ['/cartazes', 'Cartazes']]
    : [['/', 'Início'], ['/experiencias', 'Sinta na pele'], ['/cartazes', 'Cartazes']];
  document.getElementById('nav').innerHTML = `<ul>${links.map(([href, nome]) =>
    `<li><a href="#${href}"${rotaAtual === href ? ' aria-current="page"' : ''}>${nome}</a></li>`).join('')}</ul>`;
  document.getElementById('usuario').innerHTML = u
    ? `<a class="chip-usuario" href="#/perfil" aria-label="Seu perfil: ${esc(u.nome)}. Ajustar">
         <span class="avatar avatar-peq" style="--cor:${esc(u.cor)}" aria-hidden="true">${esc(inicial(u.nome))}</span>
         <span>${esc(u.nome)}</span></a>
       <button type="button" class="btn btn-peq" id="trocar">Trocar perfil</button>`
    : `<a class="btn btn-peq btn-primario" href="#/novo">Criar perfil</a>`;
  document.getElementById('trocar')?.addEventListener('click', sairDoPerfil);
}

// ---------- Ajustes rápidos ----------
const ESCALAS = [1, 1.25, 1.5, 1.75, 2];
document.querySelector('.barra-a11y').addEventListener('click', (e) => {
  const botao = e.target.closest('[data-rapido]');
  if (!botao) return;
  const p = { ...estado.prefs };
  const acao = botao.dataset.rapido;
  if (acao === 'maior' || acao === 'menor') {
    const i = ESCALAS.findIndex((v) => v >= p.escala);
    p.escala = ESCALAS[Math.max(0, Math.min(ESCALAS.length - 1, (i < 0 ? 0 : i) + (acao === 'maior' ? 1 : -1)))];
    anunciar(`Texto em ${Math.round(p.escala * 100)} por cento`);
  }
  if (acao === 'contraste') { p.contraste = !p.contraste; anunciar(p.contraste ? 'Alto contraste ligado' : 'Alto contraste desligado'); }
  if (acao === 'tema') { p.tema = p.tema === 'escuro' ? 'claro' : 'escuro'; anunciar(`Tema ${p.tema}`); }
  if (acao === 'voz') { p.leitorVoz = !p.leitorVoz; anunciar(p.leitorVoz ? 'Voz guia ligada' : 'Voz guia desligada'); }
  if (acao === 'libras') { p.libras = !p.libras; anunciar(p.libras ? 'Tradutor de Libras ligado. O botão do VLibras aparece no canto direito da tela.' : 'Tradutor de Libras desligado'); }
  definirPrefs(p);
});

// ---------- Rotas ----------
const ROTAS = [
  [/^\/?$/, telaInicio],
  [/^\/novo$/, telaFormulario],
  [/^\/perfil$/, telaFormulario, { precisaPerfil: true, editar: true }],
  [/^\/painel$/, telaPainel, { precisaPerfil: true }],
  [/^\/licao\/([\w-]+)$/, telaLicao],
  [/^\/experiencias$/, telaExperiencias],
  [/^\/experiencia\/([\w-]+)$/, telaExperiencia],
  [/^\/cartazes$/, telaCartazes],
  [/^\/tablet$/, telaTablet],
];

let limparTela = null;
const main = document.getElementById('conteudo');

async function rotear() {
  const rota = location.hash.replace(/^#/, '') || '/';
  if (typeof limparTela === 'function') { try { limparTela(); } catch (e) { console.error(e); } }
  limparTela = null;
  calar();

  let encontrada = ROTAS.find(([re]) => re.test(rota));
  if (!encontrada) { irPara('/'); return; }
  const [re, tela, opcoes = {}] = encontrada;
  if (opcoes.precisaPerfil && !estado.usuario) { irPara('/'); return; }
  if (rota === '/' && estado.usuario) { /* deixa escolher outro perfil */ }

  desenharCabecalho();
  main.innerHTML = '<p class="carregando" role="status">Carregando…</p>';
  try {
    const params = rota.match(re).slice(1);
    limparTela = await tela(main, { id: params[0], ...opcoes }, app);
  } catch (erro) {
    console.error(erro);
    main.innerHTML = `<section class="cab-pagina"><h1 tabindex="-1">Algo deu errado.</h1>
      <p class="lead">${esc(erro.message)}</p><p><a class="btn" href="#/">Voltar ao início</a></p></section>`;
  }
  const h1 = main.querySelector('h1');
  document.title = `${h1 ? h1.textContent.trim() + ' · ' : ''}Na Pele`;
  if (!main.dataset.semFoco) {
    window.scrollTo(0, 0);
    if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
  }
  delete main.dataset.semFoco;
}

window.addEventListener('hashchange', rotear);
carregarUsuario();
rotear();
