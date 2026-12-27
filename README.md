# Hiroka Eventos

Eventos ao vivo com slides, opinião, quiz e roleta de sorteio (até a versão 3.3 o produto se chamava "Quiz ao Vivo", da 4.0 à 4.3 "QuizHiro", na 4.4 "KaHiro" e da 5.0 à 5.2 "Hirozilla"; desde a 5.3 segue o Hiroka Design System, em `design-system/`; o nome técnico `quiz-ao-vivo` continua no repositório, no pacote, na imagem Docker e no endereço do Render). O apresentador projeta o QR Code e até **250 participantes** entram pelo celular, sem precisar de conta, só com um apelido.

Stack: Node.js 18+ · Express · Socket.IO (WebSocket) · front-end em HTML/JS puro, sem etapa de build.

**O servidor não grava nada em disco.** Os quizzes (com as imagens, já reduzidas) e os resultados ficam salvos no navegador do apresentador; para trocar de computador, use **⬇ Backup / ⬆ Restaurar backup** em /admin. Por isso o app roda em hospedagens gratuitas, cujo disco é apagado (ex.: Render Free).

## Eventos (5.0)

Em /admin, **Seus eventos › + Novo evento** abre a página **Montar**: o evento é um roteiro de etapas (Slide, Opinião, Quiz e Roleta) que se cria, reordena, duplica e exclui, e que salva sozinho neste navegador. **Apresentar** abre o **Ao vivo**: telão e controle na mesma janela (compartilhe no Teams e use **Ampliar**), um botão **Avançar** (ou →, Espaço, passador de slides) e o roteiro para voltar ou pular. O controle também vai para o celular (**📱 Controle no celular**).

- **Slides:** capa, texto, imagem e vídeo, desenhados no navegador do apresentador (nunca passam pelo servidor; imagens, vídeos e páginas do PDF ficam no IndexedDB). **Importar PowerPoint (salvo em PDF)** transforma cada página num slide de imagem.
- **Opinião:** Sim/Não ou Concordo/Discordo, com "Em dúvida" opcional; anônima no telão, sem pontos.
- **Quiz:** o quiz de sempre como etapa, com pódio e **Dar brinde aos três**.
- **Roleta:** sorteia pessoas da sala, uma lista (colada ou de um .xlsx/.csv) ou o brinde de um ganhador. O servidor sorteia antes da animação; quem ganha vê um código HZ-NNNN no celular. Os ganhadores vão para o controle, Resultados e Excel.
- **Convite:** QR Code, código, WhatsApp, Teams e link na sala de espera do Ao vivo.
- **Backup do evento** (em Seus eventos) leva os slides junto; **Importar evento** traz para outro navegador.

## Rodando localmente

```bash
npm install
ADMIN_PASSWORD=uma-senha-com-12+ npm start
# abra http://localhost:3000/admin
```

A senha é **obrigatória sempre** (inclusive em desenvolvimento) e precisa ter **pelo menos 12 caracteres**. Sem ela, o servidor não inicia e explica o motivo no log. Não existe senha padrão.

Para testar com celulares na mesma rede Wi-Fi, acesse pelo IP da máquina (ex.: `http://192.168.0.10:3000/admin`). Assim o QR Code aponta para um endereço que o celular alcança.

## Variáveis de ambiente

| Variável | Padrão | Uso |
|---|---|---|
| `ADMIN_PASSWORD` | (nenhum, **obrigatória**) | Senha da área administrativa, com no mínimo 12 caracteres. Sem ela o servidor não sobe. |
| `PUBLIC_URL` | (endereço acessado) | URL pública usada no QR Code, ex.: `https://quiz.suaempresa.com.br` |
| `PORT` | `3000` | Porta HTTP |
| `NODE_ENV` | (vazio) | **Recomendado `production`** em qualquer publicação (a imagem Docker já define). Ativa os modos otimizados do Express e reforça que erros não exponham detalhes internos. |
| `MAX_PARTICIPANTS` | `250` | Limite por sessão (também limita os robôs do teste de carga) |
| `TRUST_PROXY` | `1` | Quantos proxies reversos há na frente do servidor (Render = 1). Define o IP real usado no limite de login. Use `0` se o servidor for acessado direto, sem proxy. Aceita também uma lista de IPs/sub-redes. Evite `true` (aceita IP forjado). |
| `LOGIN_MAX_ATTEMPTS` | `5` | Senhas erradas permitidas por IP dentro da janela abaixo |
| `LOGIN_WINDOW_MINUTES` | `15` | Janela de contagem das tentativas erradas |
| `LOGIN_BLOCK_MINUTES` | `15` | Tempo de bloqueio do IP (o login responde HTTP 429 com `Retry-After`) |
| `ENABLE_LOAD_TEST` | `false` | Liga a página `/teste-carga`. Desligada, a rota responde 404. Ligada, só funciona para o administrador logado. |

Valores inválidos nessas variáveis impedem o servidor de subir, com a explicação no log. Veja `.env.example`.

## Publicação

O app precisa de **um único processo Node com WebSocket**. Funciona em qualquer VPS, Render, Railway, Fly.io etc.

**Render (gratuito):** New › Web Service › conectar o repositório › Build `npm install` › Start `npm start` › Instance type **Free** › variável `ADMIN_PASSWORD` (12+ caracteres; sem ela o deploy falha ao iniciar) e `NODE_ENV=production` (recomendada). `TRUST_PROXY` já vem com o valor certo para o Render (1). O endereço do QR Code é detectado sozinho. O serviço dorme após 15 min sem uso: abra o link 1–2 min antes do evento. Com o telão ou o controle aberto no notebook, uma aba (uma só por navegador) faz uma requisição leve (`/healthz`) a cada 5 min enquanto a sessão não termina, para o serviço não dormir durante uma sala de espera longa. O controle no celular não faz essa requisição.

**Docker:**
```bash
docker build -t quiz-ao-vivo .
docker run -d -p 3000:3000 -e ADMIN_PASSWORD=... -e PUBLIC_URL=https://... quiz-ao-vivo
# exposto direto, sem proxy na frente: acrescente -e TRUST_PROXY=0
```

- Use HTTPS (a câmera do celular abre links https sem aviso).
- Atrás de Nginx, repasse os cabeçalhos de WebSocket (`Upgrade`/`Connection`).
- Rode **uma instância só**: o estado da sessão ao vivo fica em memória. Uma instância pequena (1 vCPU / 512 MB) aguenta 250 participantes com folga.

## Como usar

1. **/admin**: crie o quiz (ou carregue o quiz de exemplo) (título, descrição, capa, mensagens de abertura e encerramento, perguntas com 2 a 6 alternativas, tempo de 5 a 120 s, pontuação, imagens). Para reordenar as perguntas, arraste pelo ⠿. O editor salva sozinho. Perguntas novas vêm **sem alternativa correta marcada**: o editor mostra a pendência até você marcar.
2. **Pré-visualizar**: simula o celular do participante, passo a passo.
3. **Abrir sala**: leva à tela **"Como você vai apresentar?"** (`/admin/sala/{código}`). O navegador lembra a última escolha e oferece **"Abrir como da última vez"**. A sala pode ser aberta **sem perguntas** (só com o título): elas podem ser importadas depois pela planilha (veja abaixo). Enquanto a sala não tiver perguntas, o **▶ Iniciar quiz** fica desabilitado com "Importe as perguntas para iniciar".
   - **Duas telas (recomendado, 4.1):**
     - ① **Abrir telão ↗** abre o telão (`/host/{código}`) numa janela nova. Arraste a janela para o projetor e clique nela (ou aperte **F**) para tela cheia. O telão é **só exibição**: não tem botões, barra, avisos de operação, gabarito antecipado nem votos parciais (o servidor nem envia esses dados a ele). Antes do primeiro clique, o aviso de tela cheia traz um link pequeno "Abrir o controle nesta janela".
     - ② **Abrir controle** abre o controle (`/controle/{código}`) nesta janela do notebook. Ele mostra só para você o gabarito, os votos parciais, quem ainda não respondeu, a situação do telão ("● Telão conectado" ou "⚠ O telão desconectou… [Reabrir telão ↗]") e os avisos de cópia de segurança e de resultado salvo.
     - **ou controle no celular:** **📱 Mostrar QR do controle** (na tela de lançamento ou no controle) mostra um QR **exclusivo do apresentador, de uso único, que vale 10 min e pede a sua senha**. Leia com a câmera do celular e entre com a senha. Gerar outro QR invalida o anterior; QR usado, expirado ou de outra sala mostra "QR do controle recusado" (recarregar a página não abre o controle). O controle no celular tem o botão principal grande embaixo, mostra a etapa no cabeçalho ("Perg. 3/10") e o Top 5 na classificação. Ele não guarda cópia de segurança nem salva o resultado (isso fica no notebook); Excel e CSV baixam no próprio celular. "Sair" no celular tira o acesso dele; "Sair" no /admin do notebook não derruba o celular (cada aparelho tem o próprio login).
     - Telão aberto sem login (favorito ou "Abrir telão" do Painel em outro navegador) mostra só "Aguardando o apresentador" e um link discreto "Abrir o controle". A senha é digitada no controle, nunca no projetor, e o telão entra sozinho quando você faz login no controle do mesmo navegador.
   - **Uma tela só (modo simples):** abre o telão com a barra de controle na mesma janela (`/host/{código}?modo=simples`), como até a 4.0. A barra some sozinha depois de 3 s sem mexer o mouse e volta ao mexer. **H** fixa a barra escondida (aparece um ☰). Use quando só houver o notebook ou a tela estiver espelhada.
4. Os participantes escaneiam o QR Code, digitam o nome e esperam. Também podem acessar `/join` e digitar o código (o telão mostra "ABC 123"; o espaço é aceito). Com as entradas liberadas, o telão mostra sempre a faixa "Entre em …/join · código", usando o endereço de `PUBLIC_URL`.
5. Para conduzir o quiz, use os botões do controle (ou da barra, no modo simples) ou os atalhos: **Espaço/→/PageDown/Enter** avançam (funciona com passador de slides; toques repetidos em menos de 0,8 s avançam uma etapa só), **P** pausa ou retoma. Durante a pergunta, o teclado não encerra a pergunta (use **Encerrar pergunta**). No telão, só funcionam **Espaço/→/PageDown** (avançar fora da pergunta), **P** e **F**, sem nada visível. Vários controles ao mesmo tempo (notebook + celular) são seguros: vale o primeiro comando de cada etapa, e o repetido é ignorado. No modo simples, o botão **Mostrar gabarito (aparece no telão)** desliga sozinho a cada nova pergunta. Pelo controle (👥 Pessoas no celular) você remove participantes. Também dá para bloquear novas entradas.
**Fonte:** Atkinson Hyperlegible Next (SIL OFL 1.1, licença em `fonts/OFL.txt`), servida pelo próprio servidor em `/fonts/`, sem CDN. O arquivo `fonts/atkinson-next-var.woff2` foi gerado do TTF variável oficial (repositório google/fonts) com `node tools/woff2.js <entrada.ttf> fonts/atkinson-next-var.woff2`. Se trocar a fonte, troque também o nome do arquivo (o cache é de 1 ano).
6. No final, exporte para **Excel** ou **CSV**. O resultado também fica salvo no navegador, em /admin › Resultados. Ele é salvo no notebook quando a tela dona da cópia (controle, modo simples ou telão) vê a sessão encerrada (também ao abrir ou recarregar depois do fim), uma vez só por navegador; o controle mostra "✓ Resultado salvo em Resultados" e, com o /admin aberto, automaticamente para sessões iniciadas neste navegador. Em /admin › Sessões ao vivo, sessões encerradas mostram "salvo / não salvo", com **Salvar resultado**, **Excel** e **CSV**. Se faltar espaço no navegador, nenhum resultado antigo é apagado sem você confirmar.

## Perguntas pela planilha (Excel)

Para montar o quiz durante a reunião, sem tirar ninguém da sala:

1. No dia da reunião, crie o quiz (só o título basta) e clique em **Abrir sala**. A sala vale por 24 h a partir de quando é aberta. Deixe o telão (ou o controle no notebook) aberto até o fim.
2. Em /admin, clique em **⬇ Modelo de planilha** (`modelo-quizhiro.xlsx`; o modelo antigo `modelo-quiz-ao-vivo.xlsx` continua aceito) e escreva uma pergunta por linha na aba **Perguntas**.
3. Salve (Ctrl+S). Em **Sessões ao vivo**, na linha da sala, clique em **Importar perguntas (planilha)** e escolha o arquivo. O resumo mostra quantas perguntas entraram, as 3 primeiras para conferir e os avisos.
4. Pode importar quantas vezes quiser antes de iniciar: cada importação **substitui todas** as perguntas da sessão (vale a última). Código, QR Code, participantes e configurações não mudam, e o público não vê nada.
5. Depois de **Iniciar quiz**, a importação é recusada. Para corrigir, use no controle **■ Encerrar quiz** e depois **↻ Reiniciar sessão**: a sala volta à espera e a importação é aceita de novo.

**Formato da aba Perguntas** (as colunas são achadas pelo cabeçalho da linha 1, sem diferenciar maiúsculas e acentos, em qualquer ordem):

| Coluna | Obrigatória | Valor |
|---|---|---|
| `Pergunta` | sim | até 500 caracteres |
| `A`, `B` | sim | alternativas, até 200 caracteres |
| `C` a `F` | não | alternativas, sem pular colunas |
| `Correta` | sim | letra(s) da(s) correta(s): `B`, `c`, `A,C`, `A;C`, `A C` ou `AC`. Duas ou mais letras = várias respostas corretas |
| `Tempo` | não | segundos de 5 a 120 (vazio = 20; fora da faixa é ajustado, com aviso) |
| `Pontos` | não | 0 a 100000 (vazio = 1000; fora da faixa é ajustado, com aviso) |

- Se não houver aba chamada Perguntas, vale a primeira aba (com aviso). A aba **Configurações** do modelo só serve de ajuda: numa sala aberta ela é ignorada (com aviso).
- **Tudo ou nada:** se qualquer linha tiver erro, nada é trocado e o /admin lista os erros com linha e coluna (ex.: "Linha 5, coluna H (Correta): a correta é D, mas a alternativa D está vazia.").
- Limites: só `.xlsx` (o formato é reconhecido pelo conteúdo; `.xls`, `.csv` e `.ods` são recusados), até **1 MB**, até **200 perguntas**, sem imagens. São lidas no máximo as linhas 1 a 201 e as 20 primeiras colunas.
- A planilha é lida **só em memória** no servidor; nada é gravado em disco. A importação também dispara na hora a cópia de segurança do notebook, para a sala voltar com as perguntas importadas se o servidor reiniciar.
- Se a sala foi aberta neste navegador, as perguntas importadas também ficam no quiz salvo em Meus quizzes.

Rotas (todas exigem o token do apresentador no cabeçalho):
- `GET /api/sheet-template.xlsx`: modelo para baixar.
- `POST /api/sessions/:code/import`: corpo = o arquivo `.xlsx` (binário). 200 com `imported`, `previous`, `participants`, `preview`, `warnings`, `shuffleQuestions` e `questions`; 400 com `errors` (linha e coluna) ou arquivo ilegível; 404 sala inexistente; 409 quiz já iniciado; 413 acima de 1 MB; 415 formato que não é `.xlsx`.
- `GET /api/sessions` traz também `questions` (total de perguntas da sessão).

## Segurança

- O token do apresentador só é aceito no cabeçalho `Authorization` (nunca na URL). "Sair" invalida o token no servidor.
- Login com limite por IP: após 5 senhas erradas em 15 min, o IP fica bloqueado por 15 min (configurável).
- `/teste-carga` fica desligado por padrão (`ENABLE_LOAD_TEST`). Ligado, o código dos robôs só é entregue a um administrador logado. A entrada de participantes não é limitada por IP, para não bloquear redes corporativas atrás do mesmo NAT.

## Regras de pontuação

- **Fixa**: acerto vale a pontuação máxima; erro ou ausência de resposta vale 0.
- **Por tempo**: `pontos = máx × (1 − 0,5 × tempo_gasto / tempo_limite)`. Uma resposta instantânea vale 100% e uma no último segundo vale 50%. Erro vale 0.
- **Várias respostas corretas**: tudo ou nada. Só pontua quem marcar exatamente todas as corretas.
- **Desempate no ranking**: menor tempo somado nas respostas corretas. Pontuações iguais dividem a posição.
- O tempo é medido no servidor, com tolerância de 0,6 s para a latência da rede. Quando todos os conectados respondem, a pergunta fecha sozinha.

## Editor de quiz (4.3.0)

O editor tem **4 abas**: **1 Informações** (título, descrição, capa e mensagens), **2 Perguntas** (lista à esquerda e a pergunta selecionada à direita; reordene arrastando pelo ⠿, com Alt+↑/Alt+↓ na lista ou com ↑/↓ da pergunta; ponto âmbar = pergunta incompleta), **3 Aparência** (temas no topo; abas internas **Fundo**, **Logo** e **Texto**; ajustes finos em "Mais opções", recolhido; prévia ao vivo do telão e do celular fixa à direita, com Sala de espera, Pergunta ou Resultado) e **4 Regras** (as configurações abaixo, agrupadas em Celular, Classificação, Pontuação e Ordem). Cada aba mostra **✓** sem pendências ou **⚠ N** em âmbar com as pendências dela (título, perguntas incompletas, contraste do texto). Quiz novo abre em Informações; quiz existente, em Perguntas; o endereço guarda a aba (`#perguntas`, `#aparencia`…). Abas com setas, Home e End. Cabeçalho, abas e a barra com Pré-visualizar · Salvar · Iniciar sessão ficam fixos (em 360 px, só as abas e a barra; a prévia fica abaixo, em "Ver prévia"). O salvamento automático mostra "Salvo automaticamente às hh:mm"; o botão Salvar e o Ctrl+S continuam. Nada mudou no formato dos quizzes nem no servidor.

## Configurações por quiz

Pontuação por tempo · mostrar a resposta correta · mostrar a pontuação individual no celular · **mostrar a pergunta no celular** (4.2; desligada, o celular mostra só as letras A–F e "Leia a pergunta no telão 👀", e o servidor nem envia os textos e imagens ao celular) · classificação (durante, só no final ou nunca) · tamanho do ranking (Top 3/5/10/20/todos) · embaralhar perguntas · embaralhar alternativas.

**Aparência (marca do cliente, 3.0.0):** cartão "Aparência" no editor. Uma cor de fundo (#RGB ou #RRGGBB, com ou sem "#") e um logo opcional (PNG/WebP/JPG, reduzido no navegador para 512 px mantendo a transparência, até 150 KB; SVG não é aceito). O texto do palco fica branco ou preto automaticamente, o de maior contraste (sempre ≥ 4,5:1). A marca aparece na sala de espera, na entrada pelo celular e no encerramento (pódio final); com "Usar também durante as perguntas e a classificação", aparece também nessas telas. Alternativas, verde/vermelho de acerto/erro, pódio, QR (preto sobre caixa branca), painel e editor não mudam. A marca é salva no quiz, vai junto no backup e na duplicação; quizzes antigos abrem com a marca desligada.

**Tema do jogo (4.2.0):** no cartão "Aparência", escolha o tema: **Claro** (padrão, igual à 4.1), **Noite**, **Oceano**, **KaHiro** (vinho) ou **Minha cor** (cor de fundo, cor do texto e imagem de fundo próprias). Os temas prontos são de cor sólida. O tema vale no **jogo inteiro**, no telão e no celular (entrada, sala de espera, pergunta, revelação, classificação e encerramento); só a tela de digitar o código no celular fica no padrão. A imagem de fundo aparece só no telão; o tamanho do texto vale só na sala de espera; a fonte vale no jogo inteiro. Alternativas cujas cores ficam com menos de 3:1 contra o fundo ganham um contorno de 2 px. **Texto com contraste abaixo de 4,5:1 (no telão ou no celular) bloqueia "Abrir sala"**, no editor, em Meus quizzes e no servidor, com o botão **"Usar cor sugerida"** para corrigir num clique. Quizzes da 3.1 com capa personalizada abrem como "Minha cor"; quizzes sem capa abrem no tema Claro. Sala já aberta e restauração de cópia de segurança não são bloqueadas. O logo do cliente aparece grande na sala de espera e no encerramento e pequeno no topo do celular durante o jogo.

**Celular durante o jogo (4.2.0):** a sala de espera diz "Você está dentro, {nome}!" e "Procure seu nome no telão". Na pergunta, o leitor de tela anuncia a pergunta uma vez e os 10 e 5 s finais (o cronômetro visual não é lido); cada alternativa é lida como "Alternativa C, texto". Na revelação, o celular mostra a resposta correta e a sua (sem contagem de votos). Na classificação, só a sua posição ("Sua posição 4º de 32"), quantas posições você subiu ou caiu desde a última classificação mostrada e quantos pontos faltam para a posição de cima; o celular nunca recebe a lista dos outros participantes. Com a pontuação individual desligada, aparece só a posição, sem pontos (o servidor nem envia os pontos). O encerramento é uma tela só: "Olhe para o telão! 👀" e o seu resumo (posição, pontos e acertos; acertos só se "Mostrar a resposta correta" estiver ligada). Na planilha, a aba Configurações ganhou a linha "Mostrar pergunta no celular" (informativa, como as outras).

**Identidade KaHiro (4.0.0, nome KaHiro desde a 4.4.0):** /admin e o editor usam o vermelho da marca (#C8102E) por escopo (classe `presenter-area` no `<body>`); telão, celular, pré-visualização e teste de carga não mudam de cor. Ações destrutivas usam o tom de perigo #A8202A com ícone e verbo (sólido só no diálogo de confirmação, que abre com o foco em "Cancelar"); pendências são âmbar com ⚠; erros de sistema aparecem numa faixa com ⛔, título e o que fazer.

**Renomeado para KaHiro (4.4.0):** o produto agora se chama KaHiro; o logo é só o wordmark "KaHiro?" ("Ka" em tinta, "Hiro" em vermelho e um "?" colorido com as 4 cores da marca), no lugar do símbolo Q; o favicon é um "?" em 4 cores. A chave interna do tema pronto segue `quizhiro` (e o arquivo `modelo-quizhiro.xlsx`) por compatibilidade com quizzes já salvos. Nenhuma mudança funcional além da marca.

O número da versão vem só do `package.json` e aparece no rodapé do /admin e no log de inicialização.

## Testes

```bash
npm test                                        # pontuação, validação, CSV, configuração, limite de login, rotas, snapshot, tokens/contraste/fonte, planilha (leitor, importação, modelo)
npm run loadtest -- http://localhost:3000 250 "sua-senha"   # 250 participantes simulados, quiz com tema Noite, logo de ~76 KB e fonte Montserrat (sem senha padrão)
npm run loadtest -- http://localhost:3000 250 "sua-senha" --sem-marca   # o mesmo, sem tema
npm run loadtest -- http://localhost:3000 250 "sua-senha" --sem-pergunta   # pergunta só no telão (confere que o celular não recebe os textos)
npm run loadtest -- http://localhost:3000 250 "sua-senha" --ranking-todos  # classificação com todos os participantes
```

O teste de carga pelo navegador (`/teste-carga`) exige `ENABLE_LOAD_TEST=true` e login de administrador.

Resultado do teste de carga com 250 clientes (4.1.0, com 1 telão e 2 controles conectados): entradas em p95 = 3 ms; respostas em p99 = 2 ms; 1.250/1.250 respostas registradas; 0 erros.

Resultado com 250 clientes (4.2.0, tema Noite + logo + Montserrat, 1 telão e 2 controles): entradas em p95 = 3–4 ms; respostas em p99 = 2–3 ms; 1.250/1.250 respostas; 0 erros; nenhum estado do celular com gabarito antes da revelação, lista de classificação ou imagem de fundo. O teste mede o tamanho do estado do participante por fase (JSON, média): sala 435 B, pergunta 684 B (625 B com a pergunta só no telão), revelação 783 B, classificação 851 B e fim 520 B. Com o ranking "Todos", a classificação e o fim caem de ~11,9 KB (4.1) para ~0,85 KB e ~0,52 KB, porque o celular recebe só a própria posição.

## Reconexão

Se o participante recarregar a página ou perder o sinal, ele volta automaticamente com o mesmo nome e a mesma pontuação (o identificador fica salvo no navegador).

**Servidor reiniciou durante a sessão** (o Render "dormiu", caiu ou recebeu um novo deploy): o servidor não grava nada em disco, mas o navegador do notebook guarda uma **cópia de segurança** da sessão (código da sala, participantes, pontuações, respostas e pergunta atual), atualizada a cada mudança. Uma aba só por navegador guarda a cópia: o controle ou o modo simples, quando abertos; o telão só quando é a única tela do apresentador no notebook. O controle no celular nunca guarda. Quando o servidor volta:

1. Como o servidor reiniciado não conhece mais os logins, o controle do notebook pede a senha de novo ("Sua sessão de apresentador expirou…"). O telão mostra "Reconectando…" e depois "Aguardando o apresentador", nunca a tela de login.
2. Depois do login, a aba dona envia a cópia e a sessão é recriada com o **mesmo código**. O telão do mesmo navegador volta sozinho. Se estava numa pergunta, ela volta **pausada e com o tempo cheio**: clique em Retomar quando o público reconectar.
3. O controle no celular também pede a senha de novo. Se o notebook ainda não entrou, ele mostra "O servidor reiniciou. A sala volta assim que o apresentador entrar de novo no notebook…" e volta sozinho quando a sala for restaurada.
4. Os celulares dos participantes ficam em "Reconectando… aguardando o apresentador" por até 10 minutos e voltam sozinhos, com o mesmo nome e pontuação.

Limitações:
- Os logins não sobrevivem ao reinício: é preciso entrar de novo com a senha no notebook (e no celular, se usar). Manter os logins depois do reinício está no backlog.
- A restauração depende de uma **tela do notebook aberta** (controle, modo simples ou telão; ou de reabri-la depois, no **mesmo navegador**). Se estiverem fechadas, abra /admin: a sessão aparece como "Interrompida" com o botão **Abrir controle para restaurar**. Em outro computador não há cópia.
- A cópia pode estar até ~1 s atrás (até ~5 s durante uma pergunta). Respostas dadas nesse intervalo se perdem e o participante pode responder de novo.
- As imagens (e o logo da marca) não vão na cópia: são recuperadas do quiz salvo no navegador. Se o quiz foi excluído ou a imagem trocada, a sessão volta sem aquela imagem (a cor e as opções da marca voltam).
- Se o navegador estiver sem espaço, a cópia não é gravada e o controle avisa (o telão nunca mostra avisos).
- Sessões com mais de 24 h não são restauradas.
