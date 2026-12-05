# Benchmark de quiz ao vivo e melhorias para o "Quiz ao Vivo"

**Versão analisada:** repositório `github.com/hirochiokada/quiz-ao-vivo`, branch `main`, commit **`49a1d7a`** (27/11/2026), `package.json` v1.0.0
**Autor:** Product Manager · **Data:** 05/12/2026 · **Escopo:** Kahoot!, Mentimeter, Slido, Wayground (ex-Quizizz), AhaSlides, Poll Everywhere, Blooket, Socrative x Quiz ao Vivo
**Substitui:** a análise anterior, que usou uma cópia local mais antiga do projeto (pastas `src/` e `public/`). Veja a seção 7.

---

## Resumo executivo

A versão atual mudou de arquitetura: **o servidor não grava mais nada em disco.** Quizzes, imagens (reduzidas e embutidas) e resultados ficam no `localStorage` do navegador do apresentador, com Backup/Importar em JSON. A mudança foi feita para rodar em hospedagem gratuita (Render Free). O produto continua empatado com o mercado no núcleo do quiz competitivo ao vivo: QR code sem conta, múltipla escolha com imagem, pontuação por velocidade, ranking e pódio, moderação, reconexão e exportação para Excel. A opção "mostrar classificação depois desta pergunta" **voltou**.

Seguem abertos: importação de perguntas por planilha, tipos de pergunta além da múltipla escolha, campo de identificação do participante e o hardening do admin (senha padrão `admin`, nenhum limite real de tentativas de login, token na URL de exportação). Surgiram três riscos novos. **(1)** A página `/teste-carga` é pública e permite lotar qualquer sala com 250 robôs. **(2)** Os dados ficam presos a um navegador: não há biblioteca compartilhada e o resultado só é salvo se a aba do apresentador estiver aberta no fim do quiz. **(3)** O repositório tem duas versões do código convivendo, e as cópias em `src/`, `public/`, `scripts/` e `test/` são legadas e não rodam.

Recomendação: manter o posicionamento **"quiz corporativo interno, self-hosted e sem licença"** e executar um pacote "Agora" de ~5 pessoa-semana focado em segurança, limpeza, importação por planilha, identificação, enquete/V-F e som.

---

## 1. Organização do repositório: o que realmente roda

O repositório foi montado por uploads pelo navegador. Por isso há arquivos na raiz **e** nas pastas `public/`, `src/`, `scripts/` e `test/`. A tabela abaixo mostra o que foi confirmado no código.

| Evidência | O que mostra |
|---|---|
| `package.json`: `"main": "server.js"`, `"start": "node server.js"`, `"test": "node --test scoring.test.js"`, `"loadtest": "node loadtest.js"` | O ponto de entrada, os testes e o teste de carga são os arquivos **da raiz** |
| `server.js` faz `require('./quiz')`, `require('./session')` e `require('./export')` | Os módulos usados são os da raiz. `session.js` (raiz) usa `./scoring` (raiz) |
| `server.js` serve arquivos com `const pub = __dirname` e um mapa explícito (`/css/app.css` → `app.css`, `/js/editor.js` → `editor.js`, `/js/host.js` → `host.js` etc.) e as páginas `admin.html`, `editor.html`, `preview.html`, `host.html`, `play.html`, `stress.html` | O front-end servido é o **da raiz**. A pasta `public/` não é servida |
| `Dockerfile`: `CMD ["node", "server.js"]`, com `COPY . .` | Igual ao `npm start`. As pastas legadas também vão para a imagem |

**Código legado (não roda, versão mais antiga):**

| Pasta/arquivo | Por que é mais antigo |
|---|---|
| `src/*.js` (inclui `store.js`) | Versão com persistência em `data/db.json`. `src/session.js` recebe um `store` no construtor. Nenhum arquivo de `src/` tem `showRanking`. O `store.js` não é usado por ninguém |
| `public/*.html`, `public/js/*` | Chama `/api/quizzes`, `/api/upload` e `/api/results`, rotas que **não existem** no `server.js` atual. O `public/js/editor.js` não tem a opção de classificação por pergunta |
| `scripts/loadtest.js`, `scripts/seed-demo.js` | Usam `/api/quizzes`, que retorna 404 na versão atual. O `loadtest.js` da raiz é o atualizado (usa `POST /api/sessions` com o quiz no corpo) |
| `test/scoring.test.js` | Testa `../src/*`, ou seja, o código legado. O `npm test` roda o `scoring.test.js` da raiz |
| `.env.example` | Ainda cita `DATA_DIR=./data`, que a versão atual não usa |
| `package.json` | Não tem `multer` (o legado dependia dele). As pastas legadas nem rodariam |

**Achado:** é risco de manutenção. Um desenvolvedor pode corrigir o arquivo errado (por exemplo, `public/js/host.js`) sem efeito nenhum, e a análise anterior caiu justamente nessa armadilha. Recomendação: remover ou arquivar `src/`, `public/`, `scripts/` e `test/` e corrigir o `.env.example` (item 1 do RICE, para o Desenvolvedor).

---

## 2. O que o produto JÁ tem (confirmado no código da raiz)

Arquivos lidos: `package.json`, `README.md`, `server.js`, `quiz.js`, `session.js`, `scoring.js`, `export.js`, `common.js`, `admin.html`, `editor.html`, `editor.js`, `host.js`, `play.html`, `play-ui.js`, `preview.html`, `stress.html`, `Dockerfile`, `.dockerignore`, `.env.example`. Para comparação: `src/*`, `public/*`, `scripts/*`, `test/*`.

### Armazenamento (mudança de arquitetura)
- **Os quizzes ficam no navegador** (`localStorage`, chave `quiz_q_<id>`). A tela avisa: *"Os quizzes ficam salvos neste navegador"*.
- **Backup** baixa um JSON com todos os quizzes. **Importar** restaura o JSON sem sobrescrever (gera um novo id se houver conflito). Também é possível carregar um quiz de exemplo (`exemplo.json`).
- As imagens são **reduzidas no navegador** (lado maior de 1024 px, JPEG com qualidade 0,78) e embutidas no quiz como data URL. Ao iniciar a sessão, o servidor separa as imagens e as serve em `/img/:code/:id`. O limite do corpo da requisição é 25 MB e cada imagem pode ter até ~3 MB.
- **Os resultados também ficam no navegador** (`quiz_results`). Se faltar espaço, os mais antigos são descartados sem aviso (`ResultStore.add`).
- O servidor guarda só as sessões ativas, em memória. Uma limpeza automática remove sessões encerradas há mais de 6 h ou criadas há mais de 24 h.

### Criação (editor `/admin/quiz/:id`)
- Salvamento automático (debounce de 1,2 s) e Ctrl+S, aviso ao sair com alterações pendentes, duplicação de quiz e de pergunta.
- Título (120), descrição (1.000), capa, mensagem de abertura e de encerramento (500 cada).
- Até 200 perguntas. Cada uma tem texto (500) e/ou imagem, **2 a 6 alternativas** (200 caracteres cada), resposta única ou **várias corretas (tudo ou nada)**, tempo de 5 a 120 s e pontuação de 0 a 100.000.
- **Por pergunta: "📊 Mostrar classificação depois desta pergunta"** (`showRanking`). Aparece quando o ranking está em "durante". A última pergunta vai direto para o pódio. O telão, o servidor (`showsRankingAfter`) e a pré-visualização respeitam a opção.
- Reordenação por arrastar e soltar (Pointer Events, mouse e toque) e por botões ↑↓.
- Validação "pronto para iniciar" com lista de pendências. O servidor repete a validação (`validateForLive`).
- **Pré-visualização** passo a passo do celular do participante.
- Configurações por quiz: pontuação por tempo, mostrar a resposta correta, mostrar a pontuação individual, ranking (durante / só no final / nunca), tamanho do ranking (Top 3/5/10/20/todos), embaralhar perguntas e alternativas.

### Sessão ao vivo (`/host/:code`)
- QR code em SVG e código de 6 caracteres sem O/0/I/1. Entrada por `/j/CODIGO` ou `/join`.
- O participante entra **sem conta e informa só o nome** (de 2 a 24 caracteres, único na sala sem diferenciar maiúsculas). O navegador lembra o último nome usado.
- Sala de espera com os nomes em tempo real, bloqueio de novas entradas e remoção de participantes. **A remoção bane o token, não a pessoa:** quem limpar o navegador ou abrir uma aba anônima consegue voltar com outro nome.
- Controles: iniciar, pausar/retomar, encerrar a pergunta, encerrar o quiz, reiniciar. Atalhos (Espaço/→, P, F, H), tela cheia, ocultar controles. Gaveta de participantes com busca, status de resposta, posição e pontos.
- A pergunta **fecha sozinha** 0,8 s depois que todos os conectados respondem.
- Gabarito visível só no painel do apresentador. O telão mostra barras de distribuição e destaca a correta, se a opção estiver ligada.
- Ranking parcial, **pódio** (top 3) e lista do 4º lugar em diante.
- Tempo medido no servidor, com tolerância de 0,6 s. Desempate pelo menor tempo somado nas corretas e depois pela ordem de entrada. Pontuações iguais dividem a posição.
- **Reconexão automática** com o mesmo nome e a mesma pontuação (token no `localStorage`) e várias abas sincronizadas.
- Limite de 250 participantes (`MAX_PARTICIPANTS`). O README registra p95 de 2 ms nas entradas, p99 de 3 ms nas respostas e 0 erros com 250 clientes.
- **Teste de carga no navegador** em `/teste-carga` (`stress.html`): conecta até 250 robôs a uma sala pelo código. **A página não exige login** (veja Riscos).

### Participante (celular)
- Timer visual (fica vermelho nos últimos 5 s), confirmação da resposta, vibração, feedback de acerto ou erro com os pontos, posição e mensagem final, aviso de "Reconectando…".

### Resultados
- Ao encerrar, o **painel do apresentador** busca o resultado e o grava no navegador (`saveResult`). A gravação só acontece se a aba do apresentador presenciar a transição para "encerrado".
- Lista em `/admin` com data, quiz, sala, participantes e 1º lugar. Exportação **XLSX** (Resumo, Classificação com resposta, acerto, pontos e tempo por pergunta, e Perguntas com % de acerto) e **CSV** pt-BR (`;` e BOM).
- A exportação a partir de `/admin` usa POST com o resultado no corpo e o token no cabeçalho. A partir do telão, usa GET com **`?t=<token>` na URL**.

### Operação e segurança
- Node 18+ (imagem `node:22-alpine`), Express 5, Socket.IO 4, sem etapa de build, `/healthz`. O README traz o passo a passo para Render Free e avisa que o serviço "dorme após 15 min".
- **Senha única** `ADMIN_PASSWORD`, **padrão `admin`**. Sem a variável, o servidor só registra um aviso no log e sobe assim mesmo.
- Login com comparação em tempo constante (`timingSafeEqual`) e **atraso de 400 ms só na resposta de senha errada**. O atraso é um `setTimeout` que não bloqueia: requisições em paralelo não são limitadas. **Não há limite de tentativas nem bloqueio por IP.**
- O token tem 32 caracteres, fica **em memória no servidor por 24 h** (antes eram 12 h) e no `localStorage` do navegador. `requireAdmin` aceita `Authorization: Bearer` **ou `?t=`**.
- `trust proxy` está sempre ligado. O WebSocket roda com `cors: { origin: false }` e `maxHttpBufferSize` de 100 KB.

### O que NÃO existe (confirmado)
| Item | Evidência |
|---|---|
| Importação de perguntas por Excel/CSV | O único import aceita o **JSON de backup do próprio app** (`accept=".json"`). O `exceljs` só é usado em `export.js` |
| Tipos de pergunta além de múltipla escolha | O esquema tem só `options` + `multiple`. A validação exige ao menos uma correta, então não há enquete. Não há V/F dedicado, resposta aberta, nuvem, escala nem ordenação |
| Campo de identificação além do nome | `play.html` tem um único campo, "Seu nome" (24 caracteres). Sem e-mail, matrícula ou área. O export traz só o nome |
| Persistência da sessão ao vivo | Estado em `Map` na memória. O próprio código avisa: *"o servidor pode ter sido reiniciado"* |
| Biblioteca compartilhada / armazenamento central | Os quizzes ficam por navegador. Compartilhar exige enviar o arquivo de backup |
| Som e música | Nenhuma referência a áudio no front-end |
| Branding | Só capa e mensagens. Tema fixo |
| Acessibilidade | Parcial: `lang="pt-BR"`, `aria-pressed`, letras A–F além das cores, `alt` no QR code. As imagens das perguntas e da capa têm `alt=""` e não há tempo estendido |
| Modo equipe, self-paced, IA, integrações, SSO, multiusuário | Não existem |

---

## 3. Benchmark dos concorrentes

> Esta seção reaproveita a pesquisa de 05/12/2026, feita no mesmo dia, por isso não foi repetida. Os preços mudam com frequência e as fontes de terceiros divergem. **Confirme na página oficial antes de usar em negociação.**

### 3.1 Visão geral: público, preço e limites

| Produto | Público-alvo | Plano gratuito (limite) | Planos pagos (limites de participantes) | Fontes |
|---|---|---|---|---|
| **Kahoot!** | Escolas, famílias, empresas (Kahoot! 360) | Até 10 participantes por jogo em conta pessoal, 3 em conta criada como empresa (terceiros) | 360 Pro Start US$ 15/mês (50) · Standard US$ 29 (200) · Plus US$ 49 (1.000) · Max US$ 79 (2.000). A página oficial confirma 2.000 no Max. Escolas: 40/50/100/200/400 | [kahoot.com/pricing](https://www.kahoot.com/pricing), [Toolradar](https://toolradar.com/tools/kahoot/pricing), [kahoot schools](https://kahoot.com/register/pricing-schools), [TriviaMaker](https://triviamaker.com/kahoot-pricing/) |
| **Mentimeter** | Apresentações corporativas, ensino superior, eventos | 50 participantes/mês (redação ambígua na página oficial) | Basic ~€ 14 por apresentador/mês (anual), **participantes ilimitados**, export Excel/PDF · Pro ~€ 28 (co-criação, branding). Valores em dólar: US$ 11,99 a 17,99 | [mentimeter.com/plans](https://www.mentimeter.com/plans), [blog Mentimeter](https://www.mentimeter.com/blog/menti-news/the-features-you-need-in-a-plan-that-works-for-you), [Toolradar](https://toolradar.com/tools/mentimeter/pricing), [Capterra](https://www.capterra.com/p/160936/Mentimeter/pricing) |
| **Slido** (Cisco/Webex) | Reuniões corporativas, all-hands, eventos (enquetes e Q&A) | 100 participantes, 1 quiz por evento (até 30 perguntas), 3 enquetes por evento | Engage ~US$ 17,50 por membro/mês. Pagos de 200 a 5.000 participantes. Passe de evento ~US$ 60 (200). Só anual ou por evento | [Slido Community](https://community.slido.com/community-q-a-7/what-is-the-maximum-number-of-participants-in-slido-quiz-using-standard-account-8452), [Product Compass](https://www.productcompass.pm/p/slido-free-plan), [Toolradar](https://toolradar.com/tools/slido/pricing), [Wooclap](https://www.wooclap.com/en/blog/slido-pricing/) |
| **Wayground** (ex-Quizizz) | K-12 (principal) e empresas | Intro US$ 0, com todos os tipos de pergunta e enquete | Standard ~US$ 59 por usuário/mês · Premier ~US$ 99 (rostering, relatórios avançados, branding, **até 5.000 por jogo**) | [Capterra](https://www.capterra.com/p/207437/Quizizz/pricing/), [GetApp](https://www.getapp.com/hr-employee-management-software/a/quizizz/pricing/), [AWS Marketplace](https://aws.amazon.com/marketplace/pp/prodview-k3xxf27lxntby) |
| **AhaSlides** | Treinadores, educadores, eventos | 50 participantes ao vivo (TrustRadius cita 7, não confirmado) | Essential ~US$ 7,95/mês (100) · Pro ~US$ 15,95/mês (2.500) | [Capterra](https://www.capterra.com/p/193878/AhaSlides/pricing/), [Rework](https://resources.rework.com/tools/events/best-ahaslides-alternatives), [TrustRadius](https://www.trustradius.com/products/ahaslides/pricing) |
| **Poll Everywhere** | Ensino superior, empresas (enquetes nos slides) | 40 participantes (700 nos primeiros 30 dias), 10 prompts de IA/mês | Present a partir de ~US$ 120/ano (700 respostas). Engage ~US$ 79/mês. Teams ~US$ 84 a 199/mês. SSO SAML no Enterprise | [polleverywhere.com/plans](https://www.polleverywhere.com/plans), [Education](https://www.polleverywhere.com/plans/education), [Toolradar](https://toolradar.com/tools/poll-everywhere/pricing), [Capterra](https://www.capterra.com/p/127096/Poll-Everywhere/pricing/) |
| **Blooket** | K-12 (gamificação pesada) | Até 60 jogadores por jogo | Plus ~US$ 4,99/mês ou US$ 59,88/ano, **até 300 jogadores** | [Blooket Help](https://help.blooket.com/hc/en-us/articles/17351034967959-Is-Blooket-Free), [AhaSlides review](https://ahaslides.com/blog/blooket-review/) |
| **Socrative** | K-12 e ensino superior (avaliação formativa) | 5 quizzes, 1 sala, 50 alunos por atividade, histórico de 30 dias | Essentials ~US$ 10 por assento/mês · Pro ~US$ 16,67 por assento/mês (anual, mínimo de 2), **300 alunos por atividade** | [socrative.com/plans](https://socrative.com/plans/), [AhaSlides](https://ahaslides.com/blog/socrative-alternatives/) |
| **Quiz ao Vivo (nosso)** | Uso interno corporativo (hipótese a validar) | Sem licença. Roda até em hospedagem gratuita (Render Free, que dorme após 15 min) ou em uma instância pequena (1 vCPU / 512 MB) | 250 por sessão (testado), configurável. Sem cobrança por apresentador ou participante | `README.md` |

### 3.2 Funcionalidades-chave por concorrente

| Produto | Tipos de pergunta e gamificação | Equipe / self-paced | Relatórios / integrações | IA | Acessibilidade / branding | Diferencial |
|---|---|---|---|---|---|---|
| **Kahoot!** | Quiz, V/F, **Puzzle**, **nuvem de palavras**, enquete aberta. Velocidade e pódio | **Modo equipe**. **Desafios self-paced** e cursos | Relatórios por jogador (360). App no **Microsoft Teams** | **Gerador por IA** (planos pagos) | Branding e **SSO SAML/OIDC** no 360 Enterprise | Referência em "quiz show" |
| **Mentimeter** | Múltipla escolha, V/F, aberta, nuvem, escalas. Quiz com leaderboard | Não confirmado | Export Excel/PDF no Basic. **Add-in de PowerPoint** | **AI Menti Builder / AI Quiz Generator** | Declara WCAG. VPAT só para o menti.com. Branding no Pro | Participantes ilimitados no Basic |
| **Slido** | Quiz com leaderboard, foco em **enquetes e Q&A** | Não confirmado | **PowerPoint, Google Slides, Webex, Teams, Zoom** | **AI Quiz** (5 perguntas) | Não confirmado | Padrão em Q&A de all-hands |
| **Wayground** | Todos os tipos de quiz e enquete. **Power-ups** | **Equipe** e **tarefa assíncrona** | Relatórios avançados. **LMS** (Canvas, Google Classroom, Moodle etc.) | **IA gera quiz de PDF, PPTX, DOCX, YouTube** | **Leitura em voz alta, fonte para dislexia**. Branding no Premier | IA de criação mais completa |
| **AhaSlides** | **Associar, ordenar, categorizar, resposta curta**. Áudio | **Team play** | Add-in **Teams** e **Google Slides** | **IA de tema, PDF ou PPT** | Branding personalizado | Preço baixo |
| **Poll Everywhere** | Múltipla escolha, nuvem, Q&A, imagem clicável, **Competitions** | Equipe só por contorno | **PowerPoint, Keynote, Google Slides**, LMS, **SSO SAML** | 10 prompts/mês grátis | Não confirmado | Forte em slides |
| **Blooket** | Mais de 15 **modos de jogo** | **Equipe**, **tarefa de casa** | Relatórios (completos no Plus) | Não confirmado | Não confirmado | Engajamento lúdico infantil |
| **Socrative** | Quiz, resposta curta, **Exit Ticket**, **Space Race** | **Por equipes**, **ritmo do aluno** | Relatórios por turma, aluno e pergunta, export planilha/PDF | **Socrative AI** (inclui "AI Copy-Paste") | Não confirmado | Avaliação formativa simples |

Fontes: [Kahoot AI](https://kahoot.com/kahoot-ai/), [Kahoot team plans](https://kahoot.com/team-plans/), [Kahoot 360 catalog](https://trust.kahoot.com/kahoot-360-catalog/), [Kahoot self-paced](https://kahoot.com/blog/2020/08/13/assign-challenges-for-virtual-self-paced-training/), [Kahoot 360 Engage](https://support.kahoot.com/hc/en-us/articles/23332030065555-Intro-to-Kahoot-360-Engage), [Mentimeter AI Quiz](https://mentimeter.com/features/ai-quiz-generator), [Mentimeter acessibilidade](https://www.mentimeter.com/accessibility), [Mentimeter changelog](https://mentimeter.canny.io/changelog), [Slido AI](https://blog.slido.com/save-time-and-boost-interaction-with-slido-ai-features/), [Slido AI Quiz](https://community.slido.com/slido-ai-136/ai-quiz-beta-feature-4090), [Webex + Slido AI](https://blog.webex.com/innovation-ai/making-employee-engagement-quicker-and-easier-with-slido-ai-available-now/), [Purdue/Slido](https://onlineteachinghub.education.purdue.edu/slido/), [Wayground AI](https://help.wayground.com/support/solutions/articles/158000405095-wayground-ai-turn-worksheets-question-banks-more-into-interactive-assessments), [Wayground power-ups](https://waygroundorg.freshdesk.com/support/solutions/articles/158000404941-power-ups-their-types), [Wayground LMS](https://help.wayground.com/support/solutions/articles/158000411387-all-lms-platforms-you-can-integrate-with-wayground), [THE Journal](https://thejournal.com/Articles/2025/06/24/Quizizz-Rebrands-as-Wayground-Announces-New-AI-Features.aspx), [AhaSlides quiz generator](https://ahaslides.com/product/online-quiz-generator/), [AhaSlides llms.txt](https://ahaslides.com/llms.txt), [AhaSlides AppSource](https://appsource.microsoft.com/en-us/product/Office365/WA200005531), [Poll Everywhere Competitions](https://www.polleverywhere.com/features/competitions), [Poll Everywhere FAQ](https://www.polleverywhere.com/product/faq), [Monash/Poll Everywhere](https://www.monash.edu/learning-teaching/teachhq/learning-technologies/poll-everywhere/how-to/use-poll-everywhere), [Blooket modos](https://help.blooket.com/hc/en-us/articles/31616660563479), [Socrative produto](https://www.socrative.com/product), [Guia Socrative (BGU)](https://in.bgu.ac.il:443/computing/E-Learning/DocLib/SocrativeUserGuide%20(1).pdf).

Alternativa open source de referência: [ClassQuiz (MPL-2.0)](https://github.com/khitab/ClassQuiz), que exige PostgreSQL, Redis e Meilisearch ([AlternativeTo](https://alternativeto.net/software/kahoot/?license=opensource)). O espaço "self-hosted simples" continua pouco ocupado.

---

## 4. Matriz comparativa de funcionalidades

**Legenda:** **T** = tem · **P** = parcial · **N** = não tem · **nc** = não confirmado nesta pesquisa. "T (nc)" indica conhecimento de mercado sem fonte verificada aqui. A coluna "Nosso" foi confirmada no commit `49a1d7a`.

| Funcionalidade | Kahoot! | Menti | Slido | Wayground | AhaSlides | PollEv | Blooket | Socrative | **Nosso** |
|---|---|---|---|---|---|---|---|---|---|
| Entrada sem conta (código/QR) | T | T | T | T | T | T | T | T | **T** |
| Múltipla escolha com resposta correta | T | T | T | T | T | T | T | T | **T** |
| Várias corretas na mesma pergunta | T (nc) | nc | nc | T (nc) | nc | nc | nc | nc | **T** |
| Imagem na pergunta | T (nc) | T (nc) | nc | T (nc) | T (nc) | T | T (nc) | T (nc) | **T** |
| Verdadeiro/Falso dedicado | T (nc) | T | nc | T (nc) | nc | nc | nc | T (nc) | **P** (2 alternativas manuais) |
| Enquete sem resposta correta | T | T | T | T | T | T | N (nc) | P (nc) | **N** |
| Resposta aberta / nuvem de palavras | T | T | T (nc) | T | T | T | N (nc) | T | **N** |
| Ordenar / associar / escala | T | T (nc) | nc | T | T | P | N (nc) | N (nc) | **N** |
| Pontuação por velocidade | T (nc) | T (nc) | nc | T (nc) | T (nc) | nc | P | N (nc) | **T** |
| Leaderboard ao vivo + pódio | T | T | T | T | T | T | T | P | **T** |
| Ranking controlado por pergunta | nc | nc | nc | nc | nc | nc | nc | nc | **T** |
| Gamificação extra (som, streak, power-ups) | T (nc) | P (nc) | N (nc) | T | P | P | T | P | **N** |
| Modo equipe | T | N (nc) | N (nc) | T | T | P | T | T | **N** |
| Self-paced / assíncrono | T | nc | nc | T | nc | nc | T | T | **N** |
| Moderação ao vivo (bloquear, remover, pausar) | T (nc) | nc | T (nc) | T (nc) | nc | nc | nc | nc | **T** (remoção contornável) |
| Reconexão sem perder pontuação | nc | nc | nc | nc | nc | nc | nc | nc | **T** |
| Identificação do participante (e-mail/matrícula) | T (360) | nc | T (nc) | T (rostering) | nc | T (nc) | nc | T (nc) | **N** (só nome) |
| Biblioteca de quizzes central/compartilhada | T | T | T | T | T | T | T | T | **N** (por navegador + backup JSON) |
| Relatórios no próprio app | T | P | T | T | T (nc) | T (nc) | T | T | **P** (lista + export) |
| Exportar Excel/CSV | T (nc) | T | T | T (nc) | T (nc) | T (nc) | nc | T | **T** |
| Importar perguntas (planilha/arquivo) | T (nc) | nc | nc | T | T | nc | T (nc) | T | **N** (só backup JSON próprio) |
| IA para gerar perguntas | T | T | T | T | T | T | nc | T | **N** |
| Integrações (PowerPoint, Teams, LMS) | T | T | T | T | T | T | nc | nc | **N** |
| SSO / multiusuário | T | T (nc) | T (nc) | T | nc | T | nc | nc | **N** (senha única) |
| Branding | T | T | T (nc) | T | T | nc | N (nc) | nc | **P** (capa) |
| Acessibilidade declarada | P | T | nc | T | nc | nc | nc | nc | **P** |
| Self-hosted (roda na infraestrutura da empresa) | N | N | N | N | N | N | N | N | **T** (dados no navegador do apresentador) |
| Sem custo por apresentador ou participante | N | N | N | N | N | N | N | N | **T** |

---

## 5. Onde estamos

### Atrás (lacunas relevantes)
1. **Criação de conteúdo:** sem importação de planilha e sem IA. Todos os concorrentes facilitam essa etapa.
2. **Tipos de pergunta:** só múltipla escolha. Sem enquete não dá para fazer quebra-gelo nem pesquisa de satisfação.
3. **Governança e segurança:** senha padrão `admin`, sem limite de tentativas, token na URL, `/teste-carga` público, sem papéis nem SSO. Isso barra a aprovação pela TI.
4. **Dados presos ao navegador:** sem biblioteca compartilhada entre apresentadores. Limpar o navegador ou trocar de máquina apaga quizzes e resultados se não houver backup. O `localStorage` (~5–10 MB por origem) limita quizzes com imagens.
5. **Comprovação de participação:** só o nome, sem matrícula ou e-mail. Para treinamento corporativo isso significa retrabalho manual.
6. **Modo equipe e self-paced:** padrão em Kahoot, Wayground, Blooket e Socrative.

### Paridade
- QR code sem conta, múltipla escolha com imagem, várias corretas, pontuação por velocidade, ranking configurável (agora **também por pergunta**), pódio, embaralhamento, pré-visualização, export Excel com análise por pergunta.

### Diferenciais (fatos e hipóteses)
| Diferencial | Fato ou hipótese | Comentário |
|---|---|---|
| **Self-hosted e sem servidor de dados** | Fato (Docker, nenhuma gravação em disco) | Nenhum concorrente oferece. Para LGPD é argumento forte: o servidor não retém nomes nem respostas além de 24 h. O lado ruim é a falta de governança central |
| **Sem licença por apresentador ou participante** | Fato | Para 250 pessoas, o Kahoot exige o 360 Pro Plus (~US$ 49/mês por host). Atenção: o Mentimeter Basic já tem participantes ilimitados (~€ 14/mês) |
| **Custo de operação quase zero** | Fato (roda no Render Free) | Ressalva: a instância gratuita dorme e reinicia, e isso derruba a sessão em memória |
| **Robustez em evento ao vivo** | Fato no código. Valor percebido é hipótese | Reconexão, fechamento automático, tempo no servidor, carga testada, teste com robôs embutido |
| **Controle fino do ritmo** (ranking por pergunta, pausa, gabarito privado) | Fato | Bom para treinadores |
| **pt-BR nativo e personalizável pelo time** | Fato | Permite integrar com AD/LMS interno sem depender de fornecedor |

---

## 6. Melhorias priorizadas com RICE

**Premissas (a validar com dados de uso):**
- **Reach (R):** sessões por trimestre afetadas. A base estimada é de **60 sessões/trimestre** (sem telemetria hoje).
- **Impact (I):** 3 = massivo · 2 = alto · 1 = médio · 0,5 = baixo · 0,25 = mínimo.
- **Confidence (C):** % de confiança.
- **Effort (E):** pessoa-semana (1 desenvolvedor).
- **RICE = R × I × C / E**

| # | Melhoria | R | I | C | E | **RICE** | Fase |
|---|---|---|---|---|---|---|---|
| 1 | **Limpeza do repositório:** remover/arquivar `src/`, `public/`, `scripts/`, `test/`, corrigir `.env.example`, `.dockerignore` sem legado | 60 | 0,5 | 100% | 0,25 | **120** | Agora |
| 2 | **Hardening:** não subir sem `ADMIN_PASSWORD` em produção, limite de tentativas por IP, export do telão por POST (sem `?t=`), `requireAdmin` sem query string, `/teste-carga` só para admin ou por flag, `trust proxy` configurável | 60 | 1 | 90% | 0,5 | **108** | Agora |
| 3 | **Importar perguntas por Excel/CSV** (modelo para baixar, prévia, erros por linha), gerando um quiz no navegador | 45 | 2 | 90% | 1 | **81** | Agora |
| 4 | Campo de identificação configurável na entrada (e-mail, matrícula ou área), refletido no export | 35 | 2 | 70% | 1 | **49** | Agora |
| 5 | Pergunta de **enquete/opinião (sem correta)** e atalho para **V/F** | 40 | 2 | 80% | 1,5 | **43** | Agora |
| 6 | Som e música (sala de espera, contagem, revelação, pódio) com mudo | 60 | 0,5 | 70% | 0,5 | **42** | Agora |
| 7 | **Garantir o salvamento do resultado:** salvar ao reabrir o telão de uma sessão encerrada, listar sessões encerradas em `/admin` com "salvar/exportar", avisar quando resultados antigos forem descartados | 12 | 2 | 80% | 0,5 | **38** | Agora |
| 8 | Persistir a sessão ao vivo (snapshot) e retomar após restart ou "sono" da hospedagem | 60 | 1 | 80% | 1,5 | **32** | Próximo |
| 9 | Gamificação leve: streak, bônus, "subiu X posições" | 50 | 1 | 60% | 1 | **30** | Próximo |
| 10 | **Armazenamento opcional no servidor** (modo `STORAGE=server`: biblioteca compartilhada de quizzes e resultados), mantendo o modo "só navegador" para hospedagem gratuita | 50 | 2 | 70% | 2,5 | **28** | Próximo |
| 11 | Acessibilidade: `alt` nas imagens, contraste AA, foco por teclado, fonte ampliável, tempo estendido | 60 | 1 | 70% | 1,5 | **28** | Próximo |
| 12 | Relatório no app: painel por sessão (% de acerto, piores perguntas) e comparação entre sessões | 60 | 1 | 80% | 2 | **24** | Próximo |
| 13 | Branding: logo, cor primária, tema | 50 | 0,5 | 80% | 1 | **20** | Próximo |
| 14 | IA para gerar perguntas a partir de texto ou PDF, com revisão humana | 40 | 2 | 50% | 3 | **13** | Próximo |
| 15 | Nuvem de palavras / resposta aberta curta | 25 | 2 | 60% | 3 | **10** | Depois |
| 16 | Multiusuário com papéis e SSO (Entra ID). Depende do item 10 | 60 | 1 | 60% | 4 | **9** | Depois |
| 17 | Modo self-paced (link com prazo). Depende do item 10 | 30 | 3 | 50% | 5 | **9** | Depois |
| 18 | Banco de perguntas / modelos compartilhados. Depende do item 10 | 30 | 1 | 60% | 2 | **9** | Depois |
| 19 | Modo equipe | 20 | 2 | 60% | 3 | **8** | Depois |
| 20 | App no Microsoft Teams | 20 | 1 | 40% | 4 | **2** | Depois |
| 21 | Escala acima de 250 (adapter Redis, várias instâncias) | 5 | 2 | 50% | 4 | **1,3** | Depois |

Saiu da lista: "recuperar a classificação por pergunta", já entregue no commit analisado.

### Agora (próximas 4 a 6 semanas, ~5,25 pessoa-semana)

| Melhoria | Por quê | Métrica de sucesso | Dono |
|---|---|---|---|
| 1. Limpeza do repositório | Duas versões do código convivendo levam a correções no arquivo errado e a análises erradas, como aconteceu na análise anterior. Custa quase nada | 0 arquivos não referenciados por `server.js`/`package.json`. `npm test` e `npm run loadtest` passando na raiz | Desenvolvedor |
| 2. Hardening | A TI não aprova senha padrão, login sem limite e token em URL. O `/teste-carga` público permite sabotar um evento ao vivo | 0 instâncias com senha padrão. Após N tentativas erradas, o login responde 429. 0 tokens em logs de acesso. `/teste-carga` retorna 401 sem login. Aprovação formal da Segurança da Informação | Desenvolvedor |
| 3. Importar Excel/CSV | Maior atrito de criação. As perguntas de treinamento já existem em planilha | Criar um quiz de 20 perguntas em menos de 5 min (hoje ~30). ≥ 50% dos quizzes novos criados por importação. Menos de 10% de linhas com erro | PO (histórias, modelo de planilha) + Desenvolvedor |
| 4. Identificação na entrada | Comprovar presença e horas de capacitação (compliance) | ≥ 70% das sessões de treinamento com o campo ligado. 0 retrabalho para casar nome com matrícula | PO + CX/UX (formulário) + Desenvolvedor |
| 5. Enquete e V/F | Quebra-gelo e satisfação sem trocar de ferramenta | ≥ 40% das sessões com pelo menos uma enquete | PO + CX/UX + Desenvolvedor |
| 6. Som e música | Energia do "quiz show" com esforço baixo | ≥ 60% das sessões com som ligado. Taxa de resposta por pergunta ≥ 90% | CX/UX + Desenvolvedor |
| 7. Garantir o salvamento do resultado | Hoje o resultado se perde se a aba do apresentador fechar ou recarregar no fim, ou se o navegador descartar resultados antigos por falta de espaço | 0 sessões encerradas sem resultado salvo ou exportado | Desenvolvedor |

### Próximo (trimestre seguinte)
- **8. Snapshot da sessão:** com a hospedagem gratuita que "dorme" e reinicia, o risco de perder um evento é maior do que na versão anterior. *Métrica:* 0 sessões perdidas por restart, retomada em menos de 10 s. **Puxar para o Agora se houver evento grande agendado ou uso em Render Free.**
- **9. Streak e bônus:** sustenta o engajamento. *Métrica:* queda da taxa de resposta entre a 1ª e a última pergunta abaixo de 10%.
- **10. Armazenamento opcional no servidor:** destrava a biblioteca compartilhada, o banco de perguntas, o SSO e o self-paced. Mantém o modo navegador para quem quer custo zero. *Métrica:* ≥ 2 apresentadores usando o mesmo quiz sem trocar arquivo. 0 relatos de perda de quiz.
- **11. Acessibilidade.** *Métrica:* Lighthouse Accessibility ≥ 90 e 0 falhas críticas no axe.
- **12. Relatório no app.** *Métrica:* ≥ 50% dos apresentadores abrem o relatório depois da sessão.
- **13. Branding.** *Métrica:* ≥ 30% dos quizzes com tema próprio.
- **14. IA para gerar perguntas** (provedor aprovado pela empresa). *Métrica:* ≥ 30% das perguntas geradas aceitas com pouca edição.

### Depois (sob demanda validada)
- Nuvem de palavras, SSO e papéis, self-paced, banco de perguntas, modo equipe, app no Teams, escala acima de 250. Quatro deles dependem do item 10.
- **Fora de escopo:** Q&A de all-hands (Slido) e modos de jogo escolares (Blooket).

---

## 7. O que mudou em relação à análise anterior

| Achado anterior | Situação no commit `49a1d7a` | Classificação |
|---|---|---|
| Quizzes e resultados em `data/db.json` no servidor, upload de imagens via `multer` em `data/uploads` | **Mudou.** Nada é gravado em disco. Quizzes, imagens (reduzidas, em data URL) e resultados ficam no `localStorage` do apresentador, com Backup/Importar em JSON. Não há `multer` nas dependências | **Corrigido** (arquitetura nova) |
| Analisado a partir de `server.js` + `src/` + `public/` | O código que roda está **na raiz**. `src/`, `public/`, `scripts/` e `test/` são legados e não funcionam com o servidor atual | **Corrigido / novo achado** |
| Senha padrão `admin` | Continua. O servidor só registra um aviso no log | **Confirmado** |
| Limite de tentativas de login | **Não existe.** Há só um atraso de 400 ms não bloqueante na senha errada | **Confirmado** (com detalhe novo) |
| Token no query string da exportação | Continua no telão (`/api/export/:code.xlsx?t=`) e `requireAdmin` ainda aceita `?t=`. Na lista de resultados do `/admin`, o export passou a ser POST com cabeçalho | **Confirmado parcialmente** (corrigido em uma das telas) |
| Validade do token: 12 h | Agora é **24 h** | **Corrigido** |
| Ausência de importação por Excel/CSV | Continua. O único import é o JSON de backup do próprio app | **Confirmado** (com nuance: já existe importar/exportar quiz em JSON) |
| Perda de "mostrar classificação após esta pergunta" | **Voltou**: checkbox por pergunta no editor, respeitado pelo servidor e pela pré-visualização. A última pergunta vai direto ao pódio | **Corrigido** (resolvido no produto) |
| Sessão ao vivo se perde no reinício | Continua (memória). O risco **aumentou** com a recomendação de usar Render Free, que dorme | **Confirmado** (risco maior) |
| Tipos de pergunta: só múltipla escolha (única ou várias), 2 a 6 alternativas | Igual. Sem enquete, V/F dedicado, aberta, nuvem ou ordenação | **Confirmado** |
| Identificação: só o nome (2 a 24 caracteres, único) | Igual. O navegador agora lembra o último nome | **Confirmado** |
| "O removido não consegue voltar" | Só vale para o mesmo token. Com o navegador limpo ou aba anônima, a pessoa volta com outro nome | **Corrigido** (era otimista) |
| Imagens: JPG/PNG/GIF/WebP até 5 MB | Redimensionadas no navegador para 1024 px em JPEG. O servidor aceita até ~3 MB por imagem. O texto "até 5 MB" do editor ficou desatualizado | **Corrigido** |
| `host.js` e `stress.html` soltos na raiz eram "artefatos" | Fazem parte do código que roda. O `stress.html` é servido em **`/teste-carga` sem autenticação** | **Corrigido / novo risco** |
| — | Resultados dependem da aba do apresentador estar aberta no fim e são descartados sem aviso quando o `localStorage` enche | **Novo** |
| — | Sem biblioteca compartilhada: cada apresentador tem os quizzes no próprio navegador | **Novo** |
| — | Sessões são limpas do servidor 6 h após o fim ou 24 h após a criação | **Novo** |
| — | `.env.example` cita `DATA_DIR`, que não é mais usado. `scripts/loadtest.js` e `seed-demo.js` chamam rotas inexistentes | **Novo** |
| RICE "Agora" tinha a classificação por pergunta | Saiu (entregue). Entraram **limpeza do repositório** (RICE 120) e **garantia de salvamento do resultado** (38). O **armazenamento opcional no servidor** entrou no Próximo (28) | **Novo** |

---

## 8. Riscos e recomendações finais

### Riscos
| Risco | Tipo | Mitigação |
|---|---|---|
| **Sabotagem de evento:** qualquer pessoa com o código da sala (visível no telão) abre `/teste-carga` e conecta 250 robôs, lotando a sala | Segurança / operação | Item 2 (proteger a rota). Até lá, desativar a rota em produção ou não divulgar o host |
| Senha padrão `admin`, login sem limite de tentativas, token em URL, `trust proxy` fixo | Segurança / compliance | Item 2. SSO no Depois |
| Perda de quizzes ou resultados ao limpar o navegador, trocar de máquina ou por política corporativa de limpeza de perfil | Dados / adoção | Comunicar a rotina de backup já. Item 7 (resultados) e item 10 (armazenamento no servidor) |
| Perda da sessão ao vivo em restart, deploy ou "sono" da hospedagem gratuita | Operacional | Item 8. Até lá, não usar Render Free em evento importante, congelar deploys em dia de evento e abrir o link antes |
| Código duplicado e legado no repositório | Manutenção | Item 1, primeira tarefa do ciclo |
| Briefing promete "importação Excel", que não existe (o que existe é importar backup JSON) | Comunicação | Item 3. Alinhar a mensagem com os stakeholders desde já |
| Sem identificação do participante, a ferramenta não comprova treinamento | Adoção em RH/T&D | Item 4 |
| Argumento "custo zero" frágil diante do Mentimeter Basic | Posicionamento | Vender **self-hosted, sem retenção de dados e customização**, não só preço |
| RICE sem telemetria | Decisão | Instrumentar métricas mínimas junto com o item 2 |
| IA com dados corporativos | Compliance / LGPD | Só com provedor aprovado e revisão humana |

### Recomendação final
1. **Posicionar** o Quiz ao Vivo como *a ferramenta interna de quiz ao vivo, self-hosted, sem licença e sem retenção de dados no servidor*, para treinamentos, onboarding, kickoffs e eventos.
2. **Executar o pacote "Agora"** (~5,25 pessoa-semana) nesta ordem: limpeza do repositório → hardening (incluindo `/teste-carga`) → garantia do resultado → importação Excel/CSV → identificação → enquete/V-F → som.
3. **Decidir no próximo ciclo o modelo de armazenamento** (item 10): é a decisão de arquitetura que destrava SSO, biblioteca compartilhada e self-paced. Validar com a TI se o uso será em servidor corporativo (modo servidor) ou em hospedagem gratuita (modo navegador).
4. **Próximos passos:**
   - **Product Owner:** histórias e critérios de aceite dos itens 1 a 7, incluindo o modelo de planilha e as regras do campo de identificação.
   - **CX/UX:** formulário de entrada com identificação, enquete no telão e no celular, controle de áudio, mensagens de aviso de backup e descarte de resultados.
   - **Desenvolvedor:** limpeza e hardening primeiro (cerca de 3 dias), depois garantia do resultado e importação.
   - **PM:** validar com 3 a 5 apresentadores (RH/T&D, eventos) a necessidade de biblioteca compartilhada, self-paced e modo equipe. Alinhar com a TI onde o produto será hospedado. Confirmar os preços oficiais dos concorrentes antes de apresentar custos.
