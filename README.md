# Na Pele · plataforma de estudos acessível

Projeto para a **Virada Inclusiva**. É uma dashboard de estudos que **se molda à deficiência de cada aluno**, com experiências para **sentir na pele** como é usar o computador sem enxergar, sem ouvir, com tremor nas mãos, com daltonismo ou com dislexia.

O visual segue o estilo do [Grifo](https://grifo-lime.vercel.app/): caderno com marca-texto, fonte Atkinson Hyperlegible (criada para baixa visão) e tema claro/escuro.

## Como rodar

Só precisa do [Node.js](https://nodejs.org) 18 ou mais novo. Não tem dependências para instalar.

```powershell
npm start
```

Abra `http://localhost:3000`.

**Antes do evento, com internet**, baixe os pictogramas uma vez (eles ficam em `data/pictogramas/` e depois funcionam offline):

```powershell
npm run pictogramas
```

**Voz neural Piper (opcional, recomendada para o notebook com fone).** Por padrão a voz guia usa a voz do navegador, que no Windows costuma soar robótica. Com o [Piper](https://github.com/OHF-Voice/piper1-gpl) instalado, o servidor gera uma voz em português bem mais natural e **sem internet**. Precisa do [Python](https://www.python.org) 3.9 ou mais novo:

```powershell
npm run piper
```

```powershell
npm run audios
```

O primeiro comando cria um ambiente Python em `ferramentas/` e baixa o Piper e a voz `pt_BR-faber-medium` (uns 125 MB ao todo). O segundo gera antes o áudio de todas as lições e instruções (uns 20 MB em `data/audio/`), para o botão "Ouvir" tocar na hora. Depois é só rodar `npm start`, e o terminal avisa se a voz Piper está ligada. Se ela não estiver instalada, ou demorar mais de 4 segundos numa frase, a voz do navegador assume sozinha.

O terminal também mostra o endereço para o **tablet** (mesma rede Wi-Fi), algo como `http://192.168.0.10:3000/#/tablet`.

## Como funciona

- **Sem login.** A tela inicial lista os perfis salvos no `localStorage` deste computador. Quem é novo clica em "Criar meu perfil".
- **Formulário de perfil.** A pessoa marca a sua deficiência (visual, auditiva, física, neurológica/cognitiva ou nenhuma) e **a tela muda na hora**. Cada escolha liga ajustes que a pessoa ainda pode mudar um por um:

| Deficiência | Ajustes ligados |
|---|---|
| Não enxergo | Voz guia (lê o que está em foco), foco bem visível, descrições abertas, sem animações |
| Enxergo pouco | Texto 150%, alto contraste, ponteiro grande, foco bem visível |
| Confundo cores | Ícones junto das cores |
| Não ouço | Avisos grandes na tela (no lugar de sons), legendas e descrições abertas, tradutor de Libras (VLibras) |
| Dificuldade com as mãos | Botões grandes, ponteiro grande, foco visível (opcional: clique por permanência) |
| Dislexia | Texto espaçado, régua de leitura, linguagem simples, texto 125% |
| TDAH | Uma coisa por vez (lições em passos), sem animações |
| Autismo | Cores calmas, sem animações, linguagem simples |
| Epilepsia | Sem animações |

- **Painel.** Mostra as lições (as recomendadas primeiro), o progresso, as experiências e o **mural do pátio** com o que os alunos escreveram.
- **Lições.** Botão "Ouvir" em cada parte, versão em linguagem simples, pictogramas com a palavra embaixo, descrição de imagens e um teste rápido. Com o VLibras ligado, aparece o botão "Ver em Libras".
- **Barra rápida** no topo: A−, A+, contraste, tema, voz e Libras (🤟), disponíveis em qualquer tela.

## Recursos externos

| Recurso | Onde aparece | Sem internet |
|---|---|---|
| [ARASAAC](https://arasaac.org): pictogramas em português | Figuras das lições e experiência "Sem ouvir" | Funciona, se você rodou `npm run pictogramas` antes. Senão, volta para os emojis. |
| [VLibras](https://github.com/spbgovbr-vlibras/vlibras-portal): avatar que traduz para Libras | Ajuste "Tradutor de Libras" e botão 🤟 | Não funciona: o botão simplesmente não aparece. |
| [Piper](https://github.com/OHF-Voice/piper1-gpl): voz neural que roda no próprio computador | Voz guia, botão "Ouvir" e experiência "Sem enxergar" | Funciona, depois de instalado com `npm run piper`. |

Os pictogramas são de Sergio Palao, ARASAAC, licença CC BY-NC-SA (uso não comercial, com crédito). O crédito já aparece no rodapé de todas as telas. O Piper tem licença GPL. Ele roda como um programa separado e o servidor só conversa com ele, então o código do Na Pele não muda de licença.

## Montagem do estande

| Estação | O que abrir |
|---|---|
| **Notebook + fone** (um fone por aluno, por causa do barulho do pátio) | `#/experiencias`, com destaque para **Sem enxergar**. Se possível, instale o leitor de tela [NVDA](https://www.nvaccess.org/) (gratuito): o site funciona com ele, e a voz guia própria serve de reserva. |
| **Tablet** | `http://IP-DO-NOTEBOOK:3000/#/tablet`: botões enormes para Sem ouvir, Enxergando pouco, Cores, Mãos que tremem e Letras que dançam. |
| **Cartaz 1 e 2** | `#/cartazes` → "Imprimir cartazes" (A3, um por folha) ou mostrar numa TV. |

> Na experiência **Sem enxergar**, a tela fica preta e o mouse para de funcionar. O aluno usa só o teclado e a voz. **Esc** encerra a experiência.

## Estrutura

```
server.js            servidor Node sem dependências (arquivos estáticos + API)
pictogramas.js       busca no ARASAAC e guarda cada pictograma em data/pictogramas/
scripts/baixar-pictogramas.js  baixa todos de uma vez (npm run pictogramas)
voz-piper.js         conversa com o Piper e guarda cada frase em data/audio/ (cache)
scripts/piper_worker.py   processo Python que carrega a voz uma vez e gera os WAVs
scripts/instalar-piper.js instala o Piper e baixa a voz (npm run piper)
scripts/gerar-audios.js   gera o áudio das lições antes do evento (npm run audios)
ferramentas/         criada pelo npm run piper: ambiente Python e vozes (fora do git)
data/                conteúdo servido pela API
  licoes.json        lições, partes, versão simples, pictogramas, descrição de imagens e testes
  pictogramas/       PNGs do ARASAAC já baixados + indice.json (palavra → id)
  audio/             frases já faladas pelo Piper (fora do git)
  experiencias.json  as 6 experiências "Sinta na pele"
  apps.json          aplicativos acessíveis (cartaz 2)
  cartazes.json      texto do cartaz "O que é acessibilidade digital"
  registros.json     criado sozinho: respostas anônimas para o mural
public/
  index.html         casca da página (cabeçalho, barra de ajustes, filtros de daltonismo)
  css/style.css      tokens visuais + classes p-* que moldam a interface
  js/main.js         rotas (#/...), estado e barra rápida
  js/prefs.js        deficiências → ajustes; aplica as classes no <html>
  js/store.js        perfis no localStorage
  js/voz.js          voz guia (leitor de tela simples): Piper do servidor ou, sem ele, speechSynthesis
  js/ui.js           avisos (som + visual), régua de leitura, clique por permanência
  js/telas.js        início, formulário, painel, lição, cartazes, modo tablet
  js/experiencias.js as simulações
  js/vlibras.js      carrega o VLibras só quando o ajuste é ligado
```

### API

| Método | Rota | Retorna |
|---|---|---|
| GET | `/api/licoes` | lista de lições (sem o conteúdo) |
| GET | `/api/licoes/:id` | lição completa |
| GET | `/api/experiencias` e `/api/experiencias/:id` | experiências |
| GET | `/api/pictograma/:palavra` | PNG do pictograma do ARASAAC (do cache; busca na internet só na primeira vez) |
| GET | `/api/voz/status` | `{ disponivel, voz, motivo }`: se a voz Piper está instalada |
| POST | `/api/voz` | `{ texto, velocidade }` → WAV falado pelo Piper (503 se ele não estiver instalado) |
| GET | `/api/apps` | aplicativos acessíveis |
| GET | `/api/cartazes` | texto dos cartazes |
| GET | `/api/estatisticas` | total de experiências hoje e as últimas reflexões |
| POST | `/api/registros` | `{ experiencia, concluiu, duracaoSeg, dificuldade, reflexao }` |

Para trocar a voz do Piper, baixe outra com `ferramentas/piper-venv/Scripts/python -m piper.download_voices NOME --data-dir ferramentas/vozes` e rode o servidor com a variável `PIPER_VOZ=NOME`.

Para apagar o mural, apague `data/registros.json`. Para apagar os perfis, use o ✕ ao lado de cada um na tela inicial.
