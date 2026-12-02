// Telas da plataforma.
import { get } from './api.js';
import { listarUsuarios, entrar, salvarUsuario, removerUsuario, marcarLicao, inicial } from './store.js';
import { DEFICIENCIAS, NOME_DEFICIENCIA, AJUSTES, prefsDasDeficiencias, prefsPadrao, ajustesAtivos } from './prefs.js';
import { falar, calar, vozDisponivel, configurarVoz } from './voz.js';
import { esc, $, $$, alertar, anunciar, picto } from './ui.js';
import { abrirVLibras } from './vlibras.js';

const digitando = (e) => e.target.closest('input, textarea, select, [contenteditable]');

// =====================================================================
// INÍCIO: escolha de perfil (no lugar de uma tela de login)
// =====================================================================
export async function telaInicio(main, _p, app) {
  const usuarios = listarUsuarios();
  main.innerHTML = `
  <section class="inicio">
    <div class="inicio-texto">
      <img class="simbolo-inicio" src="/img/infinito.svg" alt="" width="190" height="95">
      <p class="sobretitulo">Virada Inclusiva · plataforma de estudos</p>
      <h1>Estude do seu jeito. <mark>Sinta o jeito do outro.</mark></h1>
      <p class="lead">Aqui não tem senha. Conte como você usa o computador e a tela se molda a você: letra maior, voz, legendas, botões grandes, uma coisa por vez.</p>
      ${vozDisponivel() ? `
      <p><button type="button" class="btn btn-grande" id="ligarVoz" aria-pressed="${app.estado.prefs.leitorVoz}">
        <span aria-hidden="true">🔊</span> ${app.estado.prefs.leitorVoz ? 'Desligar' : 'Ligar'} voz guia <kbd>V</kbd></button></p>
      <p class="nota">Não consegue ver a tela? Aperte a tecla <kbd>V</kbd> e o computador começa a falar.</p>` : ''}
    </div>
    <div class="inicio-perfis">
      <h2 id="tPerfis">Quem vai estudar agora?</h2>
      <ul class="perfis" aria-labelledby="tPerfis">
        ${usuarios.map((u) => `
        <li class="perfil-item">
          <button type="button" class="perfil" data-entrar="${esc(u.id)}">
            <span class="avatar" style="--cor:${esc(u.cor)}" aria-hidden="true">${esc(inicial(u.nome))}</span>
            <span class="perfil-nome">${esc(u.nome)}</span>
            <span class="perfil-tags">${esc(u.deficiencias.map((d) => NOME_DEFICIENCIA[d]).join(' · ') || 'Sem ajustes')}</span>
          </button>
          <button type="button" class="btn-ico remover" data-remover="${esc(u.id)}" aria-label="Apagar o perfil de ${esc(u.nome)}">✕</button>
        </li>`).join('')}
        <li class="perfil-item">
          <a class="perfil perfil-novo" href="#/novo">
            <span class="avatar" aria-hidden="true">+</span>
            <span class="perfil-nome">Criar meu perfil</span>
            <span class="perfil-tags">Leva menos de 1 minuto</span>
          </a>
        </li>
      </ul>
      <p class="nota">Os perfis ficam salvos só neste computador. Nada de senha, nada de e-mail.</p>
    </div>
  </section>
  <section class="atalhos" aria-label="Outras áreas">
    <a class="atalho" href="#/experiencias"><span aria-hidden="true">🕶️</span><b>Sinta na pele</b><span>Use o computador sem enxergar ou sem ouvir.</span></a>
    <a class="atalho" href="#/cartazes"><span aria-hidden="true">🪧</span><b>Cartazes</b><span>O que é acessibilidade digital e apps acessíveis.</span></a>
    <a class="atalho" href="#/tablet"><span aria-hidden="true">📱</span><b>Modo tablet</b><span>Botões enormes para usar com o dedo.</span></a>
  </section>`;

  const alternarVoz = () => {
    const ligar = !app.estado.prefs.leitorVoz;
    app.definirPrefs({ ...app.estado.prefs, leitorVoz: ligar });
    const b = $('#ligarVoz');
    if (b) { b.setAttribute('aria-pressed', String(ligar)); b.innerHTML = `<span aria-hidden="true">🔊</span> ${ligar ? 'Desligar' : 'Ligar'} voz guia <kbd>V</kbd>`; }
    if (ligar) {
      falar('Voz guia ligada. Bem-vindo ao Na Pele. Aperte Tab para andar pelos botões, Shift Tab para voltar e Enter para escolher. '
        + (usuarios.length ? `Existem ${usuarios.length} perfis salvos.` : 'Ainda não existe nenhum perfil. O próximo botão cria o seu.'));
    } else { calar(); }
  };
  $('#ligarVoz')?.addEventListener('click', alternarVoz);
  const tecla = (e) => { if ((e.key === 'v' || e.key === 'V') && !digitando(e) && !e.ctrlKey && !e.altKey && !e.metaKey) alternarVoz(); };
  document.addEventListener('keydown', tecla);

  main.addEventListener('click', (e) => {
    const ent = e.target.closest('[data-entrar]');
    if (ent) { entrar(ent.dataset.entrar); app.carregarUsuario(); app.irPara('/painel'); return; }
    const rem = e.target.closest('[data-remover]');
    if (rem) {
      const u = usuarios.find((x) => x.id === rem.dataset.remover);
      if (u && confirm(`Apagar o perfil de ${u.nome}? O progresso dele será perdido.`)) {
        removerUsuario(u.id); app.carregarUsuario(); telaInicio(main, _p, app);
        anunciar(`Perfil de ${u.nome} apagado`);
      }
    }
  });
  return () => document.removeEventListener('keydown', tecla);
}

// =====================================================================
// FORMULÁRIO: a pessoa conta sua deficiência e a tela se molda na hora
// =====================================================================
export async function telaFormulario(main, { editar }, app) {
  const u = editar ? app.estado.usuario : null;
  const original = { ...app.estado.prefs };
  let prefs = u ? { ...prefsPadrao(), ...u.prefs } : { ...prefsPadrao(), tema: original.tema };
  let salvo = false;
  const marcadas = new Set(u?.deficiencias || []);

  main.innerHTML = `
  <form class="form-perfil" novalidate>
    <header class="cab-pagina">
      <p class="sobretitulo">${u ? 'Seu perfil' : 'Novo perfil'}</p>
      <h1>${u ? 'Ajuste a sua tela' : 'Conte como você usa o computador'}</h1>
      <p class="lead">Marque o que combina com você. <mark>A tela muda na hora</mark>, enquanto você escolhe.</p>
    </header>
    <div class="form-grade">
      <div class="form-col">
        <div class="campo">
          <label for="nome">Seu nome ou apelido</label>
          <input id="nome" name="nome" maxlength="30" autocomplete="off" required value="${esc(u?.nome || '')}" aria-describedby="nomeErro">
          <p class="erro" id="nomeErro" hidden>Escreva um nome para o perfil.</p>
        </div>
        <fieldset class="deficiencias">
          <legend>Você tem alguma deficiência? <span class="nota">Pode marcar mais de uma.</span></legend>
          ${DEFICIENCIAS.map((g) => `
            <p class="grupo" aria-hidden="true">${g.grupo}</p>
            <div class="opcoes">
              ${g.itens.map((i) => `
              <label class="opcao">
                <input type="checkbox" name="def" value="${i.id}" ${marcadas.has(i.id) ? 'checked' : ''} aria-describedby="d-${i.id}">
                <span class="opcao-icone" aria-hidden="true">${i.icone}</span>
                <span class="opcao-nome">${i.nome}</span>
                <span class="opcao-detalhe" id="d-${i.id}">${g.grupo}. ${i.detalhe}</span>
              </label>`).join('')}
            </div>`).join('')}
        </fieldset>
      </div>
      <div class="form-col coluna-ajustes">
        <fieldset class="ajustes">
          <legend>Ajustes da sua tela</legend>
          <p class="nota" id="ajustesNota">Ligamos o que costuma ajudar. Mude o que quiser.</p>
          <div class="campo">
            <label for="escala">Tamanho do texto</label>
            <div class="linha"><input type="range" id="escala" min="1" max="2" step="0.25"><output for="escala" id="escalaSaida"></output></div>
          </div>
          <div class="campo">
            <span class="rotulo" id="temaRotulo">Cores do fundo</span>
            <div class="segmentado" role="radiogroup" aria-labelledby="temaRotulo">
              <label><input type="radio" name="tema" value="claro"> Claro</label>
              <label><input type="radio" name="tema" value="escuro"> Escuro</label>
            </div>
          </div>
          <div class="chaves">
            ${AJUSTES.map((a) => `
            <label class="chave">
              <input type="checkbox" name="ajuste" value="${a.id}" aria-describedby="aj-${a.id}">
              <span class="chave-trilho" aria-hidden="true"></span>
              <span class="chave-texto"><b>${a.rotulo}</b><small id="aj-${a.id}">${a.ajuda}</small></span>
            </label>`).join('')}
          </div>
          <div class="campo" id="campoVelocidade">
            <label for="velocidade">Velocidade da voz</label>
            <div class="linha"><input type="range" id="velocidade" min="0.7" max="1.6" step="0.1"><output for="velocidade" id="velSaida"></output>
            <button type="button" class="btn btn-peq" id="testarVoz">Testar voz</button></div>
          </div>
        </fieldset>
        <div class="acoes">
          <button type="submit" class="btn btn-primario btn-grande">${u ? 'Salvar ajustes' : 'Salvar e começar'}</button>
          <a class="btn" href="#${u ? '/painel' : '/'}">Cancelar</a>
          ${u ? '<button type="button" class="btn btn-perigo" id="apagar">Apagar perfil</button>' : ''}
        </div>
      </div>
    </div>
  </form>`;

  const form = $('.form-perfil', main);

  function preencherAjustes() {
    $$('input[name=ajuste]', form).forEach((c) => { c.checked = Boolean(prefs[c.value]); });
    $(`input[name=tema][value=${prefs.tema}]`, form).checked = true;
    $('#escala', form).value = prefs.escala;
    $('#escalaSaida', form).textContent = `${Math.round(prefs.escala * 100)}%`;
    $('#escala', form).setAttribute('aria-valuetext', `${Math.round(prefs.escala * 100)} por cento`);
    $('#velocidade', form).value = prefs.velocidadeVoz;
    $('#velSaida', form).textContent = `${Number(prefs.velocidadeVoz).toFixed(1)}×`;
  }
  const previa = () => app.definirPrefs(prefs, { salvar: false });
  preencherAjustes();

  form.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'def') {
      if (t.value === 'nenhuma' && t.checked) $$('input[name=def]', form).forEach((c) => { if (c !== t) c.checked = false; });
      if (t.value !== 'nenhuma' && t.checked) $('input[value=nenhuma]', form).checked = false;
      const lista = $$('input[name=def]:checked', form).map((c) => c.value);
      prefs = { ...prefsDasDeficiencias(lista), tema: prefs.tema, velocidadeVoz: prefs.velocidadeVoz };
      preencherAjustes();
      previa();
      const ativos = ajustesAtivos(prefs);
      anunciar(ativos.length ? `Tela ajustada: ${ativos.join(', ')}` : 'Tela sem ajustes');
    }
    if (t.name === 'ajuste') { prefs[t.value] = t.checked; previa(); }
    if (t.name === 'tema') { prefs.tema = t.value; previa(); }
  });
  form.addEventListener('input', (e) => {
    if (e.target.id === 'escala') { prefs.escala = Number(e.target.value); preencherAjustes(); previa(); }
    if (e.target.id === 'velocidade') { prefs.velocidadeVoz = Number(e.target.value); preencherAjustes(); configurarVoz({ velocidade: prefs.velocidadeVoz }); }
    if (e.target.id === 'nome') { e.target.removeAttribute('aria-invalid'); $('#nomeErro').hidden = true; }
  });
  $('#testarVoz', form).addEventListener('click', () => falar('Olá! É assim que eu falo. Esta é a voz guia do Na Pele.'));

  $('#apagar', form)?.addEventListener('click', () => {
    if (!confirm(`Apagar o perfil de ${u.nome}? O progresso será perdido.`)) return;
    salvo = true; removerUsuario(u.id); app.carregarUsuario(); app.irPara('/');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = $('#nome', form);
    if (!nome.value.trim()) {
      nome.setAttribute('aria-invalid', 'true'); $('#nomeErro').hidden = false; nome.focus();
      alertar('Falta o seu nome.', 'erro');
      return;
    }
    const deficiencias = $$('input[name=def]:checked', form).map((c) => c.value);
    const novo = salvarUsuario({ ...(u ? { id: u.id } : {}), nome: nome.value.trim(), deficiencias: deficiencias.length ? deficiencias : ['nenhuma'], prefs });
    salvo = true;
    entrar(novo.id);
    app.carregarUsuario();
    alertar(u ? 'Ajustes salvos.' : `Perfil criado. Bons estudos, ${novo.nome}!`, 'certo');
    app.irPara('/painel');
  });

  // Saiu sem salvar? Volta a tela como estava.
  return () => { if (!salvo) app.definirPrefs(original, { salvar: false }); };
}

// =====================================================================
// PAINEL (dashboard)
// =====================================================================
export async function telaPainel(main, _p, app) {
  const u = app.estado.usuario;
  const [licoes, experiencias] = await Promise.all([get('licoes'), get('experiencias')]);
  const stats = await get('estatisticas', { semCache: true }).catch(() => null);
  const p = app.estado.prefs;
  const feitas = licoes.filter((l) => u.progresso.licoes[l.id]?.concluida);
  const expFeitas = experiencias.filter((x) => u.progresso.experiencias[x.id]);
  const recomendada = (l) => l.recomendadaPara.some((d) => u.deficiencias.includes(d));
  const ordenadas = [...licoes].sort((a, b) => recomendada(b) - recomendada(a));
  const proxima = ordenadas.find((l) => !u.progresso.licoes[l.id]?.concluida);
  const ativos = ajustesAtivos(p);
  const nomesExp = Object.fromEntries(experiencias.map((x) => [x.id, x.titulo]));

  const cartaoLicao = (l) => {
    const prog = u.progresso.licoes[l.id];
    return `
    <article class="cartao">
      <span class="cartao-icone" aria-hidden="true">${l.icone}</span>
      ${recomendada(l) ? '<p class="selo"><span aria-hidden="true">★</span> Recomendada para você</p>' : ''}
      <h3><a class="cartao-link" href="#/licao/${l.id}">${esc(l.titulo)}</a></h3>
      <p>${esc(l.resumo)}</p>
      <p class="meta">${l.duracao} · ${l.totalPartes} partes</p>
      ${prog?.concluida
        ? `<p class="status status-ok"><span class="status-ico" aria-hidden="true">✓</span> Concluída · ${prog.acertos} de ${prog.total} no teste</p>`
        : '<p class="status status-pendente"><span class="status-ico" aria-hidden="true">○</span> Ainda não estudada</p>'}
    </article>`;
  };
  const cartaoExp = (x) => `
    <article class="cartao cartao-exp">
      <span class="cartao-icone" aria-hidden="true">${x.icone}</span>
      <p class="selo selo-neutro">${x.sentido}${x.usaFone ? ' · <span aria-hidden="true">🎧</span> use fone' : ''}</p>
      <h3><a class="cartao-link" href="#/experiencia/${x.id}">${esc(x.titulo)}</a></h3>
      <p>${esc(x.resumo)}</p>
      <p class="meta">${x.duracao}</p>
      ${u.progresso.experiencias[x.id] ? '<p class="status status-ok"><span class="status-ico" aria-hidden="true">✓</span> Já experimentou</p>' : ''}
    </article>`;

  main.innerHTML = `
  <section class="painel-topo">
    <div>
      <p class="sobretitulo">Seu painel</p>
      <h1>Olá, ${esc(u.nome)}.</h1>
      <p class="lead">${proxima ? `Que tal estudar <a href="#/licao/${proxima.id}">${esc(proxima.titulo)}</a>?` : 'Você estudou todas as lições. Agora experimente sentir na pele!'}</p>
    </div>
    <div class="molde">
      <h2 class="h-peq">Sua tela está moldada para você</h2>
      ${ativos.length ? `<ul class="chips">${ativos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : '<p class="nota">Nenhum ajuste ligado.</p>'}
      <a class="btn btn-peq" href="#/perfil">Mudar ajustes</a>
    </div>
  </section>

  ${p.modoFoco && proxima ? `
  <section class="proximo" aria-labelledby="tProx">
    <p class="sobretitulo" id="tProx">Seu próximo passo</p>
    <a class="btn btn-primario btn-grande" href="#/licao/${proxima.id}"><span aria-hidden="true">${proxima.icone}</span> Estudar: ${esc(proxima.titulo)}</a>
  </section>` : ''}

  <section class="numeros" aria-label="Seu progresso">
    <div class="numero"><b>${feitas.length}<small>/${licoes.length}</small></b><span>lições concluídas</span>
      <div class="barra" role="progressbar" aria-label="Lições concluídas" aria-valuemin="0" aria-valuemax="${licoes.length}" aria-valuenow="${feitas.length}"><span style="width:${(feitas.length / licoes.length) * 100}%"></span></div></div>
    <div class="numero"><b>${expFeitas.length}<small>/${experiencias.length}</small></b><span>experiências vividas</span>
      <div class="barra" role="progressbar" aria-label="Experiências vividas" aria-valuemin="0" aria-valuemax="${experiencias.length}" aria-valuenow="${expFeitas.length}"><span style="width:${(expFeitas.length / experiencias.length) * 100}%"></span></div></div>
    <div class="numero"><b>${feitas.reduce((s, l) => s + u.progresso.licoes[l.id].acertos, 0)}</b><span>respostas certas</span></div>
    ${stats ? `<div class="numero numero-patio"><b>${stats.hoje}</b><span>experiências no pátio hoje</span></div>` : ''}
  </section>

  <section class="secao" aria-labelledby="tLicoes">
    <h2 id="tLicoes">Suas lições</h2>
    <div class="grade-cartoes">${ordenadas.map(cartaoLicao).join('')}</div>
  </section>

  <section class="secao" aria-labelledby="tExp">
    <h2 id="tExp">Sinta na pele</h2>
    <p class="nota">Use o computador como alguém com deficiência usa. Depois, conte como foi no mural.</p>
    <div class="grade-cartoes">${experiencias.map(cartaoExp).join('')}</div>
  </section>

  ${stats && !p.modoFoco ? `
  <section class="secao mural" aria-labelledby="tMural">
    <h2 id="tMural">Mural do pátio</h2>
    ${stats.reflexoes.length ? `<ul class="recados">${stats.reflexoes.map((r) => `
      <li class="recado-mural"><p>“${esc(r.reflexao)}”</p><p class="meta">${esc(nomesExp[r.experiencia] || r.experiencia)}</p></li>`).join('')}</ul>`
      : '<p class="nota">Ninguém escreveu ainda. Faça uma experiência e seja a primeira pessoa!</p>'}
  </section>` : ''}`;
}

// =====================================================================
// LIÇÃO
// =====================================================================
export async function telaLicao(main, { id }, app) {
  const licao = await get(`licoes/${id}`);
  const p = app.estado.prefs;
  const foco = p.modoFoco;
  let simples = p.linguagemSimples;
  let atual = 0;
  let falandoBotao = null;

  const textoParte = (parte) => (simples ? [parte.simples] : parte.texto);
  const htmlParte = (parte, i) => `
    <section class="parte" id="parte-${i}" aria-labelledby="tp-${i}" ${foco && i !== atual ? 'hidden' : ''}>
      <h2 id="tp-${i}"><span class="num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span> ${esc(parte.titulo)}</h2>
      <div class="parte-corpo">
        <div class="parte-texto">${textoParte(parte).map((t) => `<p>${esc(t)}</p>`).join('')}</div>
        <figure class="figura">
          <div class="figura-imagem" role="img" aria-label="${esc(parte.figura.descricao)}" data-com-picto>
            ${parte.pictogramas?.length ? `<div class="picto-grupo" aria-hidden="true">${parte.pictogramas.map((w) => picto(w)).join('')}</div>` : ''}
            <div class="figura-emoji ${parte.pictogramas?.length ? 'so-sem-picto' : ''}" aria-hidden="true">${parte.figura.emoji}</div>
          </div>
          <figcaption><details ${p.legendas ? 'open' : ''}><summary>Descrição da imagem</summary><p>${esc(parte.figura.descricao)}</p></details></figcaption>
        </figure>
      </div>
      <button type="button" class="btn btn-peq" data-ouvir="${i}" aria-pressed="false"><span aria-hidden="true">▶</span> Ouvir esta parte</button>
    </section>`;

  main.innerHTML = `
  <div class="licao ${foco ? 'licao-foco' : ''}">
    <aside class="licao-lado" aria-label="Sobre a lição">
      <a href="#${app.estado.usuario ? '/painel' : '/'}" class="voltar">← Voltar</a>
      <p class="sobretitulo">Lição · ${licao.duracao}</p>
      ${foco ? '' : `<nav aria-label="Partes da lição"><ol class="indice">${licao.partes.map((pt, i) => `<li><a href="#parte-${i}" data-ancora="parte-${i}">${esc(pt.titulo)}</a></li>`).join('')}<li><a href="#quiz" data-ancora="quiz">Teste rápido</a></li></ol></nav>`}
      <button type="button" class="btn" id="ouvirTudo" aria-pressed="false"><span aria-hidden="true">🔊</span> Ouvir a lição inteira</button>
      ${p.libras ? `<button type="button" class="btn" id="verLibras" aria-describedby="librasDica"><span aria-hidden="true">🤟</span> Ver em Libras</button>
      <p class="nota" id="librasDica">Abre o VLibras. Depois, clique num parágrafo para o avatar traduzir.</p>` : ''}
      <label class="chave chave-solta">
        <input type="checkbox" id="simples" ${simples ? 'checked' : ''}>
        <span class="chave-trilho" aria-hidden="true"></span>
        <span class="chave-texto"><b>Linguagem simples</b><small>Frases curtas e fáceis.</small></span>
      </label>
    </aside>
    <article class="licao-corpo">
      <header class="licao-cab">
        <span class="licao-icone" aria-hidden="true">${licao.icone}</span>
        <h1>${esc(licao.titulo)}</h1>
        <p class="lead">${esc(licao.resumo)}</p>
      </header>
      ${foco ? `<div class="passos"><p id="passoTxt" aria-live="polite"></p><div class="barra" aria-hidden="true"><span id="passoBarra"></span></div></div>` : ''}
      <div id="partes">${licao.partes.map(htmlParte).join('')}</div>
      ${foco ? `<div class="nav-passos"><button type="button" class="btn" id="anterior">← Anterior</button><button type="button" class="btn btn-primario" id="proxima">Próxima →</button></div>` : ''}
      <section class="quiz" id="quiz" aria-labelledby="tQuiz" ${foco ? 'hidden' : ''}>
        <h2 id="tQuiz">Teste rápido</h2>
        <form id="formQuiz" novalidate>
          ${licao.quiz.map((q, qi) => `
          <fieldset class="pergunta" id="q-${qi}">
            <legend>${qi + 1}. ${esc(q.pergunta)}</legend>
            ${q.opcoes.map((o, oi) => `<label class="resp"><input type="radio" name="q${qi}" value="${oi}"> <span>${esc(o)}</span></label>`).join('')}
            <p class="retorno" id="r-${qi}" hidden></p>
          </fieldset>`).join('')}
          <button type="submit" class="btn btn-primario btn-grande">Conferir respostas</button>
        </form>
      </section>
    </article>
  </div>`;

  const partesEl = $('#partes', main);
  const total = licao.partes.length;

  function mostrarPasso(foca = true) {
    if (!foco) return;
    $$('.parte', main).forEach((s, i) => { s.hidden = i !== atual; });
    $('#quiz', main).hidden = atual !== total;
    $('#passoTxt', main).textContent = atual < total ? `Parte ${atual + 1} de ${total}` : 'Teste final';
    $('#passoBarra', main).style.width = `${(atual / total) * 100}%`;
    $('#anterior', main).disabled = atual === 0;
    $('#proxima', main).hidden = atual === total;
    $('#proxima', main).textContent = atual === total - 1 ? 'Ir para o teste →' : 'Próxima →';
    if (foca) (atual < total ? $(`#tp-${atual}`, main) : $('#tQuiz', main))?.focus();
  }
  if (foco) {
    $$('.parte h2, #tQuiz', main).forEach((h) => h.setAttribute('tabindex', '-1'));
    mostrarPasso(false);
    $('#anterior', main).addEventListener('click', () => { calar(); atual = Math.max(0, atual - 1); mostrarPasso(); });
    $('#proxima', main).addEventListener('click', () => { calar(); atual = Math.min(total, atual + 1); mostrarPasso(); });
  }

  // índice: rola sem trocar a rota (#/licao/...)
  $$('[data-ancora]', main).forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const alvo = document.getElementById(a.dataset.ancora);
    const h = alvo.querySelector('h2'); h.setAttribute('tabindex', '-1');
    alvo.scrollIntoView({ behavior: p.menosAnimacao ? 'auto' : 'smooth' }); h.focus({ preventScroll: true });
  }));

  // ouvir
  function pararFala() {
    calar();
    if (falandoBotao) { falandoBotao.setAttribute('aria-pressed', 'false'); falandoBotao.innerHTML = falandoBotao.dataset.rotulo; falandoBotao = null; }
  }
  async function ouvir(botao, textos) {
    if (falandoBotao === botao) { pararFala(); return; }
    pararFala();
    falandoBotao = botao; botao.dataset.rotulo = botao.innerHTML;
    botao.setAttribute('aria-pressed', 'true'); botao.innerHTML = '<span aria-hidden="true">■</span> Parar';
    for (const t of textos) { if (falandoBotao !== botao) return; await falar(t, { interromper: false }); }
    if (falandoBotao === botao) pararFala();
  }
  main.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ouvir]');
    if (b) { const pt = licao.partes[b.dataset.ouvir]; ouvir(b, [pt.titulo, ...textoParte(pt), `Imagem: ${pt.figura.descricao}`]); }
  });
  $('#verLibras', main)?.addEventListener('click', () => {
    if (!abrirVLibras()) alertar('O VLibras ainda está carregando ou está sem internet. Tente de novo em instantes.', 'aviso');
  });
  $('#ouvirTudo', main).addEventListener('click',(e) => ouvir(e.currentTarget, [licao.titulo, ...licao.partes.flatMap((pt) => [pt.titulo, ...textoParte(pt)])]));

  $('#simples', main).addEventListener('change', (e) => {
    simples = e.target.checked;
    pararFala();
    licao.partes.forEach((pt, i) => { $(`#parte-${i} .parte-texto`, main).innerHTML = textoParte(pt).map((t) => `<p>${esc(t)}</p>`).join(''); });
    anunciar(simples ? 'Linguagem simples ligada' : 'Texto completo');
  });

  // teste
  $('#formQuiz', main).addEventListener('submit', (e) => {
    e.preventDefault();
    let acertos = 0; let faltando = null;
    licao.quiz.forEach((q, qi) => {
      const marcada = $(`input[name=q${qi}]:checked`, main);
      const r = $(`#r-${qi}`, main);
      r.hidden = false;
      if (!marcada) { r.className = 'retorno'; r.textContent = 'Escolha uma resposta.'; faltando ??= marcada || $(`input[name=q${qi}]`, main); return; }
      const certo = Number(marcada.value) === q.correta;
      if (certo) acertos++;
      r.className = `retorno ${certo ? 'retorno-certo' : 'retorno-erro'}`;
      r.innerHTML = `<span aria-hidden="true">${certo ? '✓' : '✕'}</span> ${certo ? 'Certo!' : `Não é essa. A resposta é: ${esc(q.opcoes[q.correta])}.`} ${esc(q.explicacao)}`;
    });
    if (faltando) { faltando.focus(); alertar('Falta responder uma pergunta.', 'aviso'); return; }
    const tot = licao.quiz.length;
    if (app.estado.usuario) { marcarLicao(licao.id, acertos, tot); app.carregarUsuario(); }
    alertar(`Você acertou ${acertos} de ${tot}. ${acertos === tot ? 'Mandou bem!' : 'Leia de novo as respostas.'}`, acertos === tot ? 'certo' : 'aviso');
  });

  return () => { pararFala(); };
}

// =====================================================================
// EXPERIÊNCIAS (lista)
// =====================================================================
export async function telaExperiencias(main, _p, app) {
  const exps = await get('experiencias');
  const u = app.estado.usuario;
  main.innerHTML = `
  <header class="cab-pagina cab-larga">
    <div>
      <p class="sobretitulo">Sinta na pele</p>
      <h1>Como é usar o computador <mark>sem enxergar</mark>? E <mark>sem ouvir</mark>?</h1>
    </div>
    <p class="lead">Escolha uma experiência. Nas que têm <span aria-hidden="true">🎧</span> fone, coloque o fone de ouvido: o pátio é barulhento e a voz do computador é a sua única guia.</p>
  </header>
  <div class="grade-cartoes grade-exp">
    ${exps.map((x) => `
    <article class="cartao cartao-exp">
      <span class="cartao-icone cartao-icone-grande" aria-hidden="true">${x.icone}</span>
      <p class="selo selo-neutro">${x.sentido} · ${x.duracao}${x.usaFone ? ' · <span aria-hidden="true">🎧</span> use fone' : ''}</p>
      <h2 class="h3"><a class="cartao-link" href="#/experiencia/${x.id}">${esc(x.titulo)}</a></h2>
      <p>${esc(x.resumo)}</p>
      ${u?.progresso.experiencias[x.id] ? '<p class="status status-ok"><span class="status-ico" aria-hidden="true">✓</span> Já experimentou</p>' : ''}
    </article>`).join('')}
  </div>`;
}

// =====================================================================
// CARTAZES (para imprimir ou mostrar na TV)
// =====================================================================
export async function telaCartazes(main) {
  const [{ acessibilidade: c }, apps] = await Promise.all([get('cartazes'), get('apps')]);
  const grupos = [['visual', 'Visual'], ['auditiva', 'Auditiva'], ['motora', 'Física e motora'], ['cognitiva', 'Neurológica e cognitiva']];
  main.innerHTML = `
  <header class="cab-pagina cab-larga nao-imprimir">
    <div><p class="sobretitulo">Cartazes</p><h1>Cartazes do estande</h1></div>
    <div><p class="lead">Mostre na tela grande ou imprima em A3. Cada cartaz sai em uma folha.</p>
    <button type="button" class="btn btn-primario" id="imprimir"><span aria-hidden="true">🖨️</span> Imprimir cartazes</button></div>
  </header>
  <div class="cartazes">
    <article class="cartaz" aria-labelledby="c1">
      <p class="cartaz-marca">na <mark>pele</mark> · Virada Inclusiva</p>
      <h2 id="c1" class="cartaz-titulo">${esc(c.titulo)}</h2>
      <p class="cartaz-def">${esc(c.definicao)}</p>
      <ul class="cartaz-para" aria-label="Para quem">
        ${c.paraQuem.map((pq) => `<li><span aria-hidden="true">${pq.icone}</span>${esc(pq.nome)}</li>`).join('')}
      </ul>
      <h3 class="cartaz-sub">Os 4 princípios</h3>
      <ol class="principios">
        ${c.principios.map((pr) => `<li><span class="pr-icone" aria-hidden="true">${pr.icone}</span><b>${esc(pr.nome)}</b><span>${esc(pr.texto)}</span></li>`).join('')}
      </ol>
      <div class="cartaz-fatos">
        <p><mark>${esc(c.dado)}</mark></p>
        <p>${esc(c.lei)}</p>
      </div>
      <p class="cartaz-chamada">${esc(c.chamada)}</p>
    </article>
    <article class="cartaz" aria-labelledby="c2">
      <p class="cartaz-marca">na <mark>pele</mark> · Virada Inclusiva</p>
      <h2 id="c2" class="cartaz-titulo">Aplicativos acessíveis</h2>
      <p class="cartaz-def">Muitos são gratuitos e já vêm no seu celular.</p>
      ${grupos.map(([cat, nome]) => `
        <h3 class="cartaz-sub">${nome}</h3>
        <ul class="apps">
          ${apps.filter((a) => a.categoria === cat).map((a) => `
          <li class="app"><span class="app-icone" aria-hidden="true">${a.icone}</span>
            <span><b>${esc(a.nome)}</b> <span class="app-plat">${esc(a.plataformas)}</span><br>${esc(a.oQueFaz)}</span></li>`).join('')}
        </ul>`).join('')}
    </article>
  </div>`;
  $('#imprimir', main).addEventListener('click', () => window.print());
}

// =====================================================================
// MODO TABLET: botões enormes
// =====================================================================
export async function telaTablet(main, _p, app) {
  const exps = await get('experiencias');
  definirModoTablet(true);
  main.innerHTML = `
  <header class="cab-pagina cab-larga"><div><p class="sobretitulo">Modo tablet</p><h1>Toque para começar</h1></div>
    <p><button type="button" class="btn" id="sairTablet">Sair do modo tablet</button></p></header>
  <div class="tablet-grade">
    ${exps.filter((x) => x.id !== 'sem-enxergar').map((x) => `
      <a class="tablet-botao" href="#/experiencia/${x.id}"><span aria-hidden="true">${x.icone}</span>${esc(x.titulo)}</a>`).join('')}
    <a class="tablet-botao tablet-botao-alt" href="#/cartazes"><span aria-hidden="true">🪧</span>Apps acessíveis</a>
    <a class="tablet-botao tablet-botao-alt" href="#${app.estado.usuario ? '/painel' : '/'}"><span aria-hidden="true">📚</span>Estudar</a>
  </div>
  <p class="nota">“Sem enxergar” precisa de teclado: faça no notebook com fone.</p>`;
  $('#sairTablet', main).addEventListener('click', () => { definirModoTablet(false); app.irPara('/'); });
}

/** O modo tablet continua ligado ao navegar, até a pessoa sair dele. */
export function definirModoTablet(ligado) {
  try { ligado ? sessionStorage.setItem('napele.tablet', '1') : sessionStorage.removeItem('napele.tablet'); } catch { /* ignora */ }
  document.documentElement.classList.toggle('modo-tablet', ligado);
}
try { if (sessionStorage.getItem('napele.tablet')) document.documentElement.classList.add('modo-tablet'); } catch { /* ignora */ }
