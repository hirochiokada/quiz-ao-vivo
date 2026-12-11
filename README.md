# QuizHiro

Quiz interativo em tempo real (até a versão 3.3 o produto se chamava "Quiz ao Vivo"; o nome técnico `quiz-ao-vivo` continua no repositório, no pacote, na imagem Docker e no endereço do Render). O apresentador projeta o QR Code e até **250 participantes** entram pelo celular, sem precisar de conta, e respondem ao vivo.

Stack: Node.js 18+ · Express · Socket.IO (WebSocket) · front-end em HTML/JS puro, sem etapa de build.

**O servidor não grava nada em disco.** Os quizzes (com as imagens, já reduzidas) e os resultados ficam salvos no navegador do apresentador; para trocar de computador, use **⬇ Backup / ⬆ Restaurar backup** em /admin. Por isso o app roda em hospedagens gratuitas, cujo disco é apagado (ex.: Render Free).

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

**Render (gratuito):** New › Web Service › conectar o repositório › Build `npm install` › Start `npm start` › Instance type **Free** › variável `ADMIN_PASSWORD` (12+ caracteres; sem ela o deploy falha ao iniciar) e `NODE_ENV=production` (recomendada). `TRUST_PROXY` já vem com o valor certo para o Render (1). O endereço do QR Code é detectado sozinho. O serviço dorme após 15 min sem uso: abra o link 1–2 min antes do evento. Com o telão aberto, ele faz uma requisição leve (`/healthz`) a cada 5 min enquanto a sessão não termina, para o serviço não dormir durante uma sala de espera longa.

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
3. **Abrir sala**: abre a tela do apresentador (telão) com QR Code, código da sala e nomes de quem entrou. Ponha em tela cheia (F) no projetor. A sala pode ser aberta **sem perguntas** (só com o título): elas podem ser importadas depois pela planilha (veja abaixo). Enquanto a sala não tiver perguntas, o **▶ Iniciar quiz** do telão fica desabilitado com "Importe as perguntas para iniciar"; a barra mostra "Perguntas: n · conectados · inscritos".
4. Os participantes escaneiam o QR Code, digitam o nome e esperam. Também podem acessar `/join` e digitar o código (o telão mostra "ABC 123"; o espaço é aceito). Com as entradas liberadas, o telão mostra sempre a faixa "Entre em …/join · código", usando o endereço de `PUBLIC_URL`.
5. Para conduzir o quiz, use os botões da barra inferior ou os atalhos: **Espaço/→/PageDown/Enter** avançam (funciona com passador de slides; toques repetidos em menos de 0,8 s avançam uma etapa só), **P** pausa ou retoma, **H** oculta os controles. Durante a pergunta, o teclado não encerra a pergunta. O botão **Mostrar gabarito (aparece no telão)** desliga sozinho a cada nova pergunta. Pelo painel 👥 você remove participantes. Também dá para bloquear novas entradas.
**Fonte:** Atkinson Hyperlegible Next (SIL OFL 1.1, licença em `fonts/OFL.txt`), servida pelo próprio servidor em `/fonts/`, sem CDN. O arquivo `fonts/atkinson-next-var.woff2` foi gerado do TTF variável oficial (repositório google/fonts) com `node tools/woff2.js <entrada.ttf> fonts/atkinson-next-var.woff2`. Se trocar a fonte, troque também o nome do arquivo (o cache é de 1 ano).
6. No final, exporte para **Excel** ou **CSV**. O resultado também fica salvo no navegador, em /admin › Resultados. Ele é salvo quando o telão vê a sessão encerrada (também ao abrir ou recarregar o telão depois do fim) e, com o /admin aberto, automaticamente para sessões iniciadas neste navegador. Em /admin › Sessões ao vivo, sessões encerradas mostram "salvo / não salvo", com **Salvar resultado**, **Excel** e **CSV**. Se faltar espaço no navegador, nenhum resultado antigo é apagado sem você confirmar.

## Perguntas pela planilha (Excel)

Para montar o quiz durante a reunião, sem tirar ninguém da sala:

1. No dia da reunião, crie o quiz (só o título basta) e clique em **Abrir sala**. A sala vale por 24 h a partir de quando é aberta. Deixe o telão aberto até o fim.
2. Em /admin, clique em **⬇ Modelo de planilha** (`modelo-quizhiro.xlsx`; o modelo antigo `modelo-quiz-ao-vivo.xlsx` continua aceito) e escreva uma pergunta por linha na aba **Perguntas**.
3. Salve (Ctrl+S). Em **Sessões ao vivo**, na linha da sala, clique em **Importar perguntas (planilha)** e escolha o arquivo. O resumo mostra quantas perguntas entraram, as 3 primeiras para conferir e os avisos.
4. Pode importar quantas vezes quiser antes de iniciar: cada importação **substitui todas** as perguntas da sessão (vale a última). Código, QR Code, participantes e configurações não mudam, e o público não vê nada.
5. Depois de **Iniciar quiz**, a importação é recusada. Para corrigir, use no telão **■ Encerrar quiz** e depois **↻ Reiniciar sessão**: a sala volta à espera e a importação é aceita de novo.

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
- A planilha é lida **só em memória** no servidor; nada é gravado em disco. A importação também dispara na hora a cópia de segurança do telão, para a sala voltar com as perguntas importadas se o servidor reiniciar.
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

## Configurações por quiz

Pontuação por tempo · mostrar a resposta correta · mostrar a pontuação individual no celular · classificação (durante, só no final ou nunca) · tamanho do ranking (Top 3/5/10/20/todos) · embaralhar perguntas · embaralhar alternativas.

**Aparência (marca do cliente, 3.0.0):** cartão "Aparência" no editor. Uma cor de fundo (#RGB ou #RRGGBB, com ou sem "#") e um logo opcional (PNG/WebP/JPG, reduzido no navegador para 512 px mantendo a transparência, até 150 KB; SVG não é aceito). O texto do palco fica branco ou preto automaticamente, o de maior contraste (sempre ≥ 4,5:1). A marca aparece na sala de espera, na entrada pelo celular e no encerramento (pódio final); com "Usar também durante as perguntas e a classificação", aparece também nessas telas. Alternativas, verde/vermelho de acerto/erro, pódio, QR (preto sobre caixa branca), painel e editor não mudam. A marca é salva no quiz, vai junto no backup e na duplicação; quizzes antigos abrem com a marca desligada.

**Identidade QuizHiro (4.0.0):** /admin e o editor usam o vermelho da marca (#C8102E) por escopo (classe `presenter-area` no `<body>`); telão, celular, pré-visualização e teste de carga não mudam de cor. Ações destrutivas usam o tom de perigo #A8202A com ícone e verbo (sólido só no diálogo de confirmação, que abre com o foco em "Cancelar"); pendências são âmbar com ⚠; erros de sistema aparecem numa faixa com ⛔, título e o que fazer.

O número da versão vem só do `package.json` e aparece no rodapé do /admin e no log de inicialização.

## Testes

```bash
npm test                                        # pontuação, validação, CSV, configuração, limite de login, rotas, snapshot, tokens/contraste/fonte, planilha (leitor, importação, modelo)
npm run loadtest -- http://localhost:3000 250 "sua-senha"   # 250 participantes simulados, quiz com marca e logo de ~80 KB (sem senha padrão)
npm run loadtest -- http://localhost:3000 250 "sua-senha" --sem-marca   # o mesmo, sem marca
```

O teste de carga pelo navegador (`/teste-carga`) exige `ENABLE_LOAD_TEST=true` e login de administrador.

Resultado do teste de carga com 250 clientes: entradas em p95 = 2 ms; respostas em p99 = 3 ms; 1.250/1.250 respostas registradas; 0 erros.

## Reconexão

Se o participante recarregar a página ou perder o sinal, ele volta automaticamente com o mesmo nome e a mesma pontuação (o identificador fica salvo no navegador).

**Servidor reiniciou durante a sessão** (o Render "dormiu", caiu ou recebeu um novo deploy): o servidor não grava nada em disco, mas o telão guarda no navegador do apresentador uma **cópia de segurança** da sessão (código da sala, participantes, pontuações, respostas e pergunta atual), atualizada a cada mudança. Quando o servidor volta:

1. O telão reconecta. Como o servidor reiniciado não conhece mais os logins, o apresentador faz login de novo e volta direto ao telão.
2. O telão envia a cópia e a sessão é recriada com o **mesmo código**. Se estava numa pergunta, ela volta **pausada e com o tempo cheio**: clique em Retomar quando o público reconectar.
3. Os celulares ficam em "Reconectando… aguardando o apresentador" por até 10 minutos e voltam sozinhos, com o mesmo nome e pontuação.

Limitações:
- A restauração depende da **aba do telão aberta** (ou de reabri-la depois, no **mesmo navegador**). Se ela estiver fechada, abra /admin: a sessão aparece como "Interrompida" com o botão **Abrir telão para restaurar**. Em outro computador não há cópia.
- A cópia pode estar até ~1 s atrás (até ~5 s durante uma pergunta). Respostas dadas nesse intervalo se perdem e o participante pode responder de novo.
- As imagens (e o logo da marca) não vão na cópia: são recuperadas do quiz salvo no navegador. Se o quiz foi excluído ou a imagem trocada, a sessão volta sem aquela imagem (a cor e as opções da marca voltam).
- Se o navegador estiver sem espaço, a cópia não é gravada e o telão avisa.
- Sessões com mais de 24 h não são restauradas.
