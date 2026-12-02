// Experiências "Sinta na pele": cada uma é uma simulação curta seguida de reflexão.
import { get, post } from './api.js';
import { marcarExperiencia } from './store.js';
import { falar, calar, forcarNarracao, vozDisponivel } from './voz.js';
import { esc, $, $$, alertar, anunciar, ctx, picto } from './ui.js';

const sorteia = (lista) => lista[Math.floor(Math.random() * lista.length)];
const segundos = (t0) => Math.max(1, Math.round((Date.now() - t0) / 1000));
const seg = (n) => `${n} segundo${n === 1 ? '' : 's'}`;

export async function telaExperiencia(main, { id }, app) {
  const [exp, apps] = await Promise.all([get(`experiencias/${id}`), get('apps')]);
  const meusApps = apps.filter((a) => a.categoria === exp.categoriaApps);
  let limparSim = null;

  main.innerHTML = `
  <div class="exp">
    <header class="cab-pagina">
      <a href="#/experiencias" class="voltar">← Todas as experiências</a>
      <p class="sobretitulo">Sinta na pele · ${esc(exp.sentido)}</p>
      <h1><span aria-hidden="true">${exp.icone}</span> ${esc(exp.titulo)}</h1>
      <p class="lead">${esc(exp.resumo)}</p>
    </header>
    <div class="exp-grade">
      <section class="palco" id="palco" aria-label="Experiência"></section>
      <aside class="exp-lado" aria-labelledby="tAjuda">
        <h2 id="tAjuda" class="h-peq">O que ajuda de verdade</h2>
        <ul class="lista-check">${exp.oQueAjuda.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        ${meusApps.length ? `<h3 class="h-peq">Aplicativos</h3>
        <ul class="apps apps-lado">${meusApps.map((a) => `<li class="app"><span class="app-icone" aria-hidden="true">${a.icone}</span><span><b>${esc(a.nome)}</b><br>${esc(a.oQueFaz)}</span></li>`).join('')}</ul>` : ''}
      </aside>
    </div>
  </div>`;

  const palco = $('#palco', main);

  function intro() {
    palco.innerHTML = `
      <div class="intro">
        ${exp.usaFone ? '<p class="fone"><span aria-hidden="true">🎧</span> Coloque o fone de ouvido antes de começar.</p>' : ''}
        ${exp.usaFone && !vozDisponivel() ? '<p class="retorno retorno-erro" role="alert">Este navegador não tem voz. Abra no Chrome ou no Edge, ou ligue o leitor de tela NVDA.</p>' : ''}
        <h2 class="h-peq">Como funciona</h2>
        <ol class="passos-lista">${exp.instrucoes.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
        <button type="button" class="btn btn-primario btn-grande" id="comecar">Começar</button>
      </div>`;
    $('#comecar', palco).addEventListener('click', comecar);
  }

  function comecar() {
    palco.innerHTML = '';
    limparSim = SIMULACOES[id](palco, fim);
  }

  function fim({ concluiu = true, texto }) {
    limparSim?.(); limparSim = null;
    const t0 = Date.now();
    if (app.estado.usuario) { marcarExperiencia(id); app.carregarUsuario(); }
    palco.innerHTML = `
      <div class="fim">
        <h2 id="tFim" tabindex="-1">Como foi?</h2>
        <p class="lead">${texto}</p>
        <form id="formFim" novalidate>
          <fieldset class="segmentado-grande">
            <legend>Foi difícil?</legend>
            <label><input type="radio" name="dif" value="facil"> <span aria-hidden="true">🙂</span> Fácil</label>
            <label><input type="radio" name="dif" value="dificil"> <span aria-hidden="true">😕</span> Difícil</label>
            <label><input type="radio" name="dif" value="muito-dificil"> <span aria-hidden="true">😣</span> Muito difícil</label>
          </fieldset>
          <div class="campo">
            <label for="reflexao">O que você sentiu? <span class="nota">Opcional. Aparece no mural, sem o seu nome.</span></label>
            <textarea id="reflexao" maxlength="280" rows="3"></textarea>
          </div>
          <div class="acoes">
            <button type="submit" class="btn btn-primario">Enviar para o mural</button>
            <button type="button" class="btn" id="denovo">Tentar de novo</button>
          </div>
        </form>
      </div>`;
    $('#tFim', palco).focus();
    let enviado = false;
    const enviar = async (comTexto) => {
      if (enviado) return; enviado = true;
      try {
        await post('registros', {
          experiencia: id, concluiu, duracaoSeg: segundos(t0),
          dificuldade: $('input[name=dif]:checked', palco)?.value,
          reflexao: comTexto ? $('#reflexao', palco).value : '',
        });
      } catch (e) { console.warn('Não foi possível registrar', e); }
    };
    $('#formFim', palco).addEventListener('submit', async (e) => {
      e.preventDefault();
      await enviar(true);
      alertar('Obrigado! Sua resposta foi para o mural.', 'certo');
      $('#formFim', palco).innerHTML = `<p class="lead">Enviado. <a href="#/experiencias">Fazer outra experiência</a></p>`;
    });
    $('#denovo', palco).addEventListener('click', () => { enviar(false); intro(); $('#comecar', palco).focus(); });
  }

  intro();
  return () => { limparSim?.(); };
}

// =====================================================================
const SIMULACOES = {

  // ------------------------------------------------------------------
  // SEM ENXERGAR: tela preta, mouse bloqueado, só teclado e voz.
  // ------------------------------------------------------------------
  'sem-enxergar'(palco, fim) {
    const t0 = Date.now();
    let tentativas = 0;
    palco.innerHTML = `
      <form class="missao" id="missao" novalidate>
        <h2 class="h-peq">Missão: inscrição na feira de ciências</h2>
        <div class="campo"><label for="mNome">Seu primeiro nome</label><input id="mNome" autocomplete="off"></div>
        <fieldset><legend>Em qual dia você quer apresentar?</legend>
          <label class="resp"><input type="radio" name="mDia" value="segunda"> Segunda-feira</label>
          <label class="resp"><input type="radio" name="mDia" value="quarta"> Quarta-feira</label>
          <label class="resp"><input type="radio" name="mDia" value="sexta"> Sexta-feira</label>
        </fieldset>
        <fieldset><legend>Pergunta de segurança: quanto é 3 mais 4?</legend>
          <label class="resp"><input type="radio" name="mConta" value="6"> Seis</label>
          <label class="resp"><input type="radio" name="mConta" value="7"> Sete</label>
          <label class="resp"><input type="radio" name="mConta" value="8"> Oito</label>
        </fieldset>
        <label class="resp"><input type="checkbox" id="mRegras"> Li e aceito as regras da feira</label>
        <div class="acoes">
          <button type="button" class="btn" id="mRepetir">Ouvir as instruções de novo</button>
          <button type="submit" class="btn btn-primario" id="mEnviar">Enviar inscrição</button>
        </div>
      </form>`;

    const venda = document.createElement('div');
    venda.className = 'venda';
    venda.setAttribute('aria-hidden', 'true');
    venda.innerHTML = '<p>Tela apagada · Esc para sair</p>';
    document.body.append(venda);
    document.body.classList.add('vendado'); // esconde widgets fixos (VLibras) por cima da tela preta
    const isolados = [document.getElementById('topo'), $('.exp-lado'), $('.exp .cab-pagina')].filter(Boolean);
    isolados.forEach((el) => { el.inert = true; });
    forcarNarracao(true);

    const instrucoes = 'A tela está apagada. Agora você só pode ouvir. Missão: faça a inscrição na feira de ciências. '
      + 'Aperte Tab para ir para o próximo item. Shift Tab volta. Digite seu nome no campo de texto. '
      + 'Nas opções, use as setas para escolher. Na caixa de seleção, aperte espaço para marcar. '
      + 'No final, aperte Enter no botão Enviar inscrição.';
    falar(instrucoes).then(() => { if (document.body.contains(venda)) $('#mNome', palco)?.focus(); });

    $('#mRepetir', palco).addEventListener('click', () => falar(instrucoes));
    $('#missao', palco).addEventListener('submit', (e) => {
      e.preventDefault();
      tentativas++;
      const faltas = [];
      if (!$('#mNome', palco).value.trim()) faltas.push('escrever seu nome');
      if (!$('input[name=mDia]:checked', palco)) faltas.push('escolher o dia');
      const conta = $('input[name=mConta]:checked', palco);
      if (!conta) faltas.push('responder a conta');
      else if (conta.value !== '7') faltas.push('corrigir a conta, que está errada');
      if (!$('#mRegras', palco).checked) faltas.push('marcar a caixa das regras');
      if (faltas.length) {
        alertar(`Ainda falta: ${faltas.join(', ')}.`, 'erro');
        return;
      }
      const s = segundos(t0);
      setTimeout(() => falar('Inscrição enviada! Missão cumprida. A tela voltou.'), 50);
      fim({ texto: `Você fez a inscrição em <b>${seg(s)}</b>, sem ver a tela, em ${tentativas} tentativa${tentativas > 1 ? 's' : ''}. Uma pessoa cega faz isso todos os dias, e só consegue quando o site foi feito com cuidado: campos com nome, botões que funcionam no teclado.` });
    });

    const tecla = (e) => {
      if (e.key === 'Escape') {
        calar();
        fim({ concluiu: false, texto: 'Você parou no meio. Tudo bem: sem prática e sem um site bem feito, é muito difícil. Imagine fazer isso a vida toda.' });
      }
    };
    document.addEventListener('keydown', tecla);

    return () => {
      venda.remove();
      document.body.classList.remove('vendado');
      isolados.forEach((el) => { el.inert = false; });
      forcarNarracao(false);
      document.removeEventListener('keydown', tecla);
    };
  },

  // ------------------------------------------------------------------
  // SEM OUVIR: videoaula muda, depois só imagens (pictogramas).
  // ------------------------------------------------------------------
  'sem-ouvir'(palco, fim) {
    const FORMAS = [
      { id: 'circulo', nome: 'o círculo azul' },
      { id: 'quadrado', nome: 'o quadrado vermelho' },
      { id: 'triangulo', nome: 'o triângulo verde' },
      { id: 'estrela', nome: 'a estrela amarela' },
    ];
    const alvo1 = sorteia(FORMAS);
    const alvo2 = sorteia(FORMAS.filter((f) => f !== alvo1));
    const resultados = [];
    let timer;

    const formasHtml = () => `<div class="formas" role="group" aria-label="Formas">
      ${FORMAS.map((f) => `<button type="button" class="forma-botao" data-forma="${f.id}" aria-label="${f.nome.replace(/^(o|a) /, '')}" disabled><span class="forma forma-${f.id}" aria-hidden="true"></span></button>`).join('')}</div>`;

    function fase1() {
      palco.innerHTML = `
        <p class="sobretitulo">Parte 1 de 2 · sem som, sem legenda</p>
        <div class="video" aria-label="Videoaula sem som">
          <span class="prof" aria-hidden="true" data-com-picto><span class="picto-grupo">${picto('professora', { legenda: false })}</span><span class="so-sem-picto">👩‍🏫</span></span>
          <span class="boca falando" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="mudo"><span aria-hidden="true">🔇</span> sem som</span>
          <p class="legenda-vazia" id="statusVideo" role="status">A professora está explicando a tarefa…</p>
        </div>
        ${formasHtml()}`;
      timer = setTimeout(() => {
        $('.boca', palco)?.classList.remove('falando');
        $('#statusVideo', palco).textContent = 'A professora terminou. Faça o que ela pediu.';
        $$('.forma-botao', palco).forEach((b) => { b.disabled = false; });
        $('.forma-botao', palco).focus();
      }, 4500);
      escolher(alvo1, (acertou) => {
        resultados.push(acertou);
        $('#statusVideo', palco).innerHTML = `${acertou ? 'Você acertou, mas foi sorte!' : 'Não era essa.'} Ela disse: <b>“Toque em ${alvo1.nome}.”</b>`;
        anunciar(`${acertou ? 'Acertou por sorte.' : 'Errou.'} Ela disse: toque em ${alvo1.nome}.`);
        proximo('Próxima parte: só imagens', fase2);
      });
    }

    function fase2() {
      palco.innerHTML = `
        <p class="sobretitulo">Parte 2 de 2 · sem som, só imagens</p>
        <div class="video video-picto">
          <span class="mudo"><span aria-hidden="true">🔇</span> sem som</span>
          <div class="picto" role="img" aria-label="Pictograma: uma mão apontando para ${alvo2.nome}">
            <span class="picto-mao" aria-hidden="true" data-com-picto><span class="picto-grupo">${picto('tocar', { legenda: false })}</span><span class="so-sem-picto">👆</span></span><span class="picto-seta" aria-hidden="true">→</span>
            <span class="forma forma-${alvo2.id}" aria-hidden="true"></span>
          </div>
          <p class="legenda-vazia" id="statusVideo" role="status">Leia a imagem e faça o que ela mostra.</p>
        </div>
        ${formasHtml()}`;
      $$('.forma-botao', palco).forEach((b) => { b.disabled = false; });
      escolher(alvo2, (acertou) => {
        resultados.push(acertou);
        $('#statusVideo', palco).innerHTML = `${acertou ? 'Isso!' : 'Quase.'} Legenda: <b>“Toque em ${alvo2.nome}.”</b>
          <button type="button" class="btn btn-peq" id="ouvirFrase"><span aria-hidden="true">🔊</span> Ouvir como quem escuta</button>`;
        $('#ouvirFrase', palco).addEventListener('click', () => falar(`Toque em ${alvo2.nome}.`));
        anunciar(`${acertou ? 'Acertou.' : 'Errou.'} A legenda dizia: toque em ${alvo2.nome}.`);
        proximo('Ver resultado', () => fim({
          texto: `Sem som: <b>${resultados[0] ? 'acertou no chute' : 'errou'}</b>. Com imagens: <b>${resultados[1] ? 'acertou' : 'errou'}</b>. `
            + 'Para uma pessoa surda, uma aula sem legenda e sem Libras é assim: dá para ver a boca mexendo, mas não dá para saber o que foi dito. Imagens, legendas e intérpretes fazem a diferença.',
        }));
      });
    }

    function escolher(alvo, depois) {
      $('.formas', palco).addEventListener('click', (e) => {
        const b = e.target.closest('[data-forma]');
        if (!b || b.disabled) return;
        $$('.forma-botao', palco).forEach((x) => { x.disabled = true; x.classList.toggle('escolhida', x === b); });
        depois(b.dataset.forma === alvo.id);
      });
    }
    function proximo(rotulo, acao) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn btn-primario'; btn.textContent = rotulo;
      btn.addEventListener('click', acao);
      palco.append(btn); btn.focus();
    }

    fase1();
    return () => clearTimeout(timer);
  },

  // ------------------------------------------------------------------
  // BAIXA VISÃO: tela embaçada; ajustes ampliam e dão contraste.
  // ------------------------------------------------------------------
  'baixa-visao'(palco, fim) {
    const NIVEIS = [['Quase normal', 1], ['Embaçado', 2.5], ['Muito embaçado', 4], ['Vejo vultos', 6]];
    const t0 = Date.now();
    let erros = 0;
    palco.innerHTML = `
      <div class="controles">
        <div class="campo">
          <label for="nivel">Quanto você enxerga</label>
          <input type="range" id="nivel" min="0" max="3" step="1" value="2" aria-valuetext="${NIVEIS[2][0]}">
          <output id="nivelTxt">${NIVEIS[2][0]}</output>
        </div>
        <button type="button" class="btn" id="ajustes" aria-pressed="false"><span aria-hidden="true">🔍</span> Ligar zoom e contraste</button>
      </div>
      <div class="embacado" id="emb">
        <!-- contraste baixo de propósito: é a simulação de baixa visão -->
        <article class="recado">
          <p class="recado-titulo">Recado da coordenação</p>
          <p>A prova de Ciências mudou de dia. Ela será na <b>quinta-feira, às 9h40</b>, na sala 12. Tragam lápis e borracha.</p>
        </article>
        <form id="fRecado" novalidate>
          <fieldset><legend>Quando é a prova?</legend>
            <label class="resp"><input type="radio" name="dia" value="a"> Terça, 9h40</label>
            <label class="resp"><input type="radio" name="dia" value="b"> Quinta, 8h40</label>
            <label class="resp"><input type="radio" name="dia" value="c"> Quinta, 9h40</label>
            <label class="resp"><input type="radio" name="dia" value="d"> Quarta, 10h</label>
          </fieldset>
          <button type="submit" class="btn btn-primario">Responder</button>
        </form>
      </div>`;
    const emb = $('#emb', palco);
    const aplicar = () => {
      const [nome, blur] = NIVEIS[$('#nivel', palco).value];
      emb.style.setProperty('--blur', `${blur}px`);
      $('#nivelTxt', palco).textContent = nome;
      $('#nivel', palco).setAttribute('aria-valuetext', nome);
    };
    aplicar();
    $('#nivel', palco).addEventListener('input', aplicar);
    $('#ajustes', palco).addEventListener('click', (e) => {
      const on = emb.classList.toggle('com-ajustes');
      e.currentTarget.setAttribute('aria-pressed', String(on));
      e.currentTarget.innerHTML = `<span aria-hidden="true">🔍</span> ${on ? 'Desligar' : 'Ligar'} zoom e contraste`;
      anunciar(on ? 'Zoom e contraste ligados' : 'Zoom e contraste desligados');
    });
    $('#fRecado', palco).addEventListener('submit', (e) => {
      e.preventDefault();
      const r = $('input[name=dia]:checked', palco);
      if (!r) { alertar('Escolha uma resposta.', 'aviso'); return; }
      if (r.value !== 'c') { erros++; alertar('Não é isso. Tente de novo — ou ligue o zoom e o contraste.', 'erro'); return; }
      const comAjuda = emb.classList.contains('com-ajustes');
      fim({ texto: `Você acertou em ${seg(segundos(t0))}, com ${erros} erro${erros === 1 ? '' : 's'}${comAjuda ? ', usando zoom e contraste' : ', sem ajuda'}. `
        + 'Para quem tem baixa visão, ler um recado pequeno e claro demais é um desafio todo dia. Texto grande e bom contraste resolvem boa parte do problema.' });
    });
  },

  // ------------------------------------------------------------------
  // CORES: quadro de notas só com cores, visto com daltonismo.
  // ------------------------------------------------------------------
  cores(palco, fim) {
    const ALUNOS = [['Bia', true], ['Caio', false], ['Duda', true], ['Enzo', true], ['Gabi', false], ['Leo', true]]
      .map(([nome, ok]) => ({ nome, ok }));
    const TIPOS = [
      ['normal', 'Visão comum'],
      ['deuteranopia', 'Deuteranopia (não distingue o verde)'],
      ['protanopia', 'Protanopia (não distingue o vermelho)'],
      ['tritanopia', 'Tritanopia (não distingue o azul)'],
      ['acromatopsia', 'Acromatopsia (sem cores)'],
    ];
    let acessivel = false;
    palco.innerHTML = `
      <fieldset class="tipos"><legend>Ver como uma pessoa com:</legend>
        ${TIPOS.map(([v, n], i) => `<label class="resp"><input type="radio" name="tipo" value="${v}" ${i === 1 ? 'checked' : ''}> ${n}</label>`).join('')}
      </fieldset>
      <form id="fNotas" novalidate>
        <div class="quadro" id="quadro">
          <p class="quadro-titulo">Resultado da prova
            <span class="legenda-cor"><i class="bolinha ok"></i>aprovado <i class="bolinha nao"></i>reprovado</span></p>
          <fieldset><legend>Marque quem foi <b>reprovado</b>:</legend>
            <ul class="notas">
              ${ALUNOS.map((a, i) => `<li><label class="resp"><input type="checkbox" name="rep" value="${i}">
                <i class="bolinha ${a.ok ? 'ok' : 'nao'}" aria-hidden="true"></i> ${a.nome}
                <span class="texto-acessivel" hidden>${a.ok ? '✓ Aprovado' : '✕ Reprovado'}</span></label></li>`).join('')}
            </ul>
          </fieldset>
        </div>
        <div class="acoes">
          <button type="submit" class="btn btn-primario">Conferir</button>
          <button type="button" class="btn" id="versaoAcessivel" aria-pressed="false">Mostrar versão acessível</button>
        </div>
      </form>`;
    const quadro = $('#quadro', palco);
    const filtrar = () => {
      const t = $('input[name=tipo]:checked', palco).value;
      quadro.style.filter = t === 'normal' ? 'none' : `url(#${t})`;
    };
    filtrar();
    $$('input[name=tipo]', palco).forEach((r) => r.addEventListener('change', filtrar));
    $('#versaoAcessivel', palco).addEventListener('click', (e) => {
      acessivel = !acessivel;
      $$('.texto-acessivel', palco).forEach((s) => { s.hidden = !acessivel; });
      e.currentTarget.setAttribute('aria-pressed', String(acessivel));
      anunciar(acessivel ? 'Agora cada nome mostra aprovado ou reprovado com ícone e texto' : 'Só cores');
    });
    $('#fNotas', palco).addEventListener('submit', (e) => {
      e.preventDefault();
      const marcados = new Set($$('input[name=rep]:checked', palco).map((c) => Number(c.value)));
      const certo = ALUNOS.every((a, i) => marcados.has(i) === !a.ok);
      const tipo = TIPOS.find(([v]) => v === $('input[name=tipo]:checked', palco).value)[1];
      fim({ texto: `${certo ? 'Você acertou' : 'Você errou'} ${acessivel ? 'com a versão acessível' : 'olhando só as cores'}, vendo como alguém com ${tipo.toLowerCase()}. `
        + 'Cerca de 1 em cada 12 homens tem algum tipo de daltonismo. Quando a informação está só na cor, ela some para essas pessoas. A solução é simples: ícone e texto junto da cor.' });
    });
  },

  // ------------------------------------------------------------------
  // MÃOS QUE TREMEM: ponteiro com tremor; alvos pequenos x grandes.
  // ------------------------------------------------------------------
  maos(palco, fim) {
    const META = 5;
    const fases = [{ nome: 'Alvos pequenos', tam: 26 }, { nome: 'Alvos grandes', tam: 96 }];
    const res = [];
    let fase = 0; let acertos = 0; let erros = 0; let t0 = 0; let raf = 0;
    let real = { x: -100, y: -100 }; let off = { x: 0, y: 0 };

    palco.innerHTML = `
      <div class="arena-topo"><p id="arenaInfo" role="status"></p><button type="button" class="btn btn-peq" id="pular">Pular</button></div>
      <div class="arena" id="arena" aria-label="Área de teste com o mouse ou o dedo"><span class="cursor-falso" id="cf" aria-hidden="true"></span></div>`;
    const arena = $('#arena', palco); const cf = $('#cf', palco);

    function info() { $('#arenaInfo', palco).textContent = `${fases[fase].nome}: ${acertos} de ${META} acertos · ${erros} erros`; }
    function novoAlvo() {
      $('.alvo', arena)?.remove();
      const t = fases[fase].tam;
      const a = document.createElement('div');
      a.className = 'alvo'; a.style.width = a.style.height = `${t}px`;
      a.style.left = `${Math.random() * (arena.clientWidth - t - 20) + 10}px`;
      a.style.top = `${Math.random() * (arena.clientHeight - t - 20) + 10}px`;
      arena.append(a);
    }
    function iniciarFase() { acertos = 0; erros = 0; t0 = Date.now(); info(); novoAlvo(); }

    function tremor(ts) {
      const t = ts / 1000;
      const amp = 16;
      off = {
        x: amp * (Math.sin(t * 11) * 0.7 + Math.sin(t * 27 + 1.3) * 0.5) + (Math.random() - 0.5) * 8,
        y: amp * (Math.cos(t * 13) * 0.7 + Math.sin(t * 23 + 0.4) * 0.5) + (Math.random() - 0.5) * 8,
      };
      const r = arena.getBoundingClientRect();
      cf.style.transform = `translate(${real.x - r.left + off.x}px, ${real.y - r.top + off.y}px)`;
      raf = requestAnimationFrame(tremor);
    }
    raf = requestAnimationFrame(tremor);

    arena.addEventListener('pointermove', (e) => { real = { x: e.clientX, y: e.clientY }; });
    arena.addEventListener('pointerleave', () => { real = { x: -100, y: -100 }; });
    arena.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      real = { x: e.clientX, y: e.clientY };
      const x = e.clientX + off.x; const y = e.clientY + off.y;
      const el = document.elementFromPoint(x, y);
      if (el?.classList.contains('alvo')) {
        acertos++;
        if (acertos >= META) {
          res.push({ seg: segundos(t0), erros });
          if (fase === 0) { fase = 1; alertar('Boa! Agora com alvos grandes.', 'certo'); iniciarFase(); }
          else terminar();
          return;
        }
        novoAlvo();
      } else {
        erros++;
        const m = document.createElement('span'); m.className = 'erro-marca'; m.textContent = '✕';
        const r = arena.getBoundingClientRect();
        m.style.left = `${x - r.left}px`; m.style.top = `${y - r.top}px`;
        arena.append(m); setTimeout(() => m.remove(), 700);
      }
      info();
    });
    $('#pular', palco).addEventListener('click', () => {
      res.push(null);
      if (fase === 0) { fase = 1; iniciarFase(); } else terminar();
    });

    function terminar() {
      const [p, g] = res;
      const linha = (r, nome) => (r ? `${nome}: <b>${seg(r.seg)} e ${r.erros} erros</b>` : `${nome}: pulou`);
      fim({ concluiu: Boolean(p && g), texto: `${linha(p, 'Alvos pequenos')}. ${linha(g, 'Alvos grandes')}. `
        + 'Para quem tem tremor, paralisia cerebral ou pouca força nas mãos, botões pequenos e grudados são um muro. Botões grandes, controle por voz e acionadores abrem a porta.' });
    }

    iniciarFase();
    return () => cancelAnimationFrame(raf);
  },

  // ------------------------------------------------------------------
  // LETRAS QUE DANÇAM: palavras embaralham enquanto a pessoa lê.
  // ------------------------------------------------------------------
  letras(palco, fim) {
    const TEXTO = 'A feira de ciências vai acontecer no sábado de manhã. Cada grupo deve trazer um cartaz bem colorido e uma maquete. O grupo vencedor ganha uma visita ao planetário da cidade, com direito a lanche.';
    const t0 = Date.now();
    let ajuda = false; let intervalo = 0;
    const palavras = TEXTO.split(' ');
    const espelho = { b: 'd', d: 'b', p: 'q', q: 'p', n: 'u', u: 'n', m: 'w' };

    palco.innerHTML = `
      <div class="controles">
        <button type="button" class="btn" id="ajuda" aria-pressed="false"><span aria-hidden="true">🛟</span> Ligar ajudas de leitura</button>
        <button type="button" class="btn" id="ouvirTexto" hidden><span aria-hidden="true">🔊</span> Ouvir o texto</button>
      </div>
      <div class="texto-dancante" id="caixaTexto">
        <p class="so-leitor">${esc(TEXTO)}</p>
        <p aria-hidden="true" id="dancante">${palavras.map((w, i) => `<span data-i="${i}">${esc(w)}</span>`).join(' ')}</p>
      </div>
      <form id="fLetras" novalidate>
        <fieldset><legend>O que o grupo vencedor ganha?</legend>
          <label class="resp"><input type="radio" name="g" value="a"> Uma maquete</label>
          <label class="resp"><input type="radio" name="g" value="b"> Uma visita ao planetário</label>
          <label class="resp"><input type="radio" name="g" value="c"> Um cartaz colorido</label>
          <label class="resp"><input type="radio" name="g" value="d"> Uma viagem à praia</label>
        </fieldset>
        <button type="submit" class="btn btn-primario">Responder</button>
      </form>`;

    const spans = $$('#dancante span', palco);
    function bagunca(w) {
      const letras = [...w];
      if (letras.length > 3) {
        const i = 1 + Math.floor(Math.random() * (letras.length - 3));
        [letras[i], letras[i + 1]] = [letras[i + 1], letras[i]];
      }
      return letras.map((l) => (Math.random() < 0.35 && espelho[l] ? espelho[l] : l)).join('');
    }
    function passo() {
      spans.forEach((s) => { s.textContent = palavras[s.dataset.i]; });
      const qtd = ajuda ? 1 : 5;
      for (let k = 0; k < qtd; k++) {
        const s = sorteia(spans);
        if (palavras[s.dataset.i].length > 2) s.textContent = bagunca(palavras[s.dataset.i]);
      }
    }
    const lento = ctx.prefs?.menosAnimacao;
    function ritmo() { clearInterval(intervalo); intervalo = setInterval(passo, (ajuda ? 1400 : 380) * (lento ? 3 : 1)); }
    ritmo();

    $('#ajuda', palco).addEventListener('click', (e) => {
      ajuda = !ajuda;
      $('#caixaTexto', palco).classList.toggle('com-ajuda', ajuda);
      $('#ouvirTexto', palco).hidden = !ajuda;
      e.currentTarget.setAttribute('aria-pressed', String(ajuda));
      e.currentTarget.innerHTML = `<span aria-hidden="true">🛟</span> ${ajuda ? 'Desligar' : 'Ligar'} ajudas de leitura`;
      anunciar(ajuda ? 'Ajudas ligadas: letras maiores, mais espaço e opção de ouvir' : 'Ajudas desligadas');
      ritmo();
    });
    $('#ouvirTexto', palco).addEventListener('click', () => falar(TEXTO));
    $('#fLetras', palco).addEventListener('submit', (e) => {
      e.preventDefault();
      const r = $('input[name=g]:checked', palco);
      if (!r) { alertar('Escolha uma resposta.', 'aviso'); return; }
      const certo = r.value === 'b';
      fim({ texto: `${certo ? 'Você acertou' : 'Você errou'} em ${seg(segundos(t0))}${ajuda ? ', com as ajudas ligadas' : ''}. `
        + 'Algumas pessoas com dislexia contam que as letras parecem trocar de lugar; para outras, ler é só muito lento e cansativo. As ajudas não "curam", mas ouvir o texto e ter mais espaço deixam o estudo possível.' });
    });
    return () => { clearInterval(intervalo); calar(); };
  },
};
