# Escopo: perguntas pela planilha na sala de espera (3.3.0)

**Autor:** Product Manager · **Data:** 08/12/2026 · **Status:** decidido pelo PM, ajustado ao fluxo definido pelo investidor (revisão 2)
**Base:** produção 3.2.0. Código lido:
- `quiz.js`: `normalizeQuiz` e `validateForLive`;
- `session.js`: `reset`, `next`, `expiresAt`, `MAX_AGE_MS`, `snapshot`, `applySnapshot`, `sanitizeSnapshot`, `SessionManager.restore`;
- `server.js`: `POST /api/sessions` e `/restore`, `pingInterval`;
- `host.js`: `withLocalImages` e `restoreSession`;
- `admin.html`: Backup/Importar;
- `package.json`: `exceljs` já é dependência.

**Pedido do investidor:** "criar um excel em um formato que ele crie o quiz pra mim pra rodar, [...] a quiz será montada ao vivo, conforme a reunião acontece".

## Resumo
Antes da reunião, o apresentador cria o quiz e **abre a sala de espera** (QR Code e código prontos para o slide), mesmo sem nenhuma pergunta. Durante a reunião, ele preenche o Excel. Antes de clicar em Iniciar, ele **importa a planilha na sessão já aberta**: as perguntas da sessão são trocadas, e o código, o QR e quem já entrou continuam. Pode reimportar quantas vezes quiser; vale a última. Depois que a primeira pergunta abre, a importação fica bloqueada.

---

## 1. Fluxo e regras

### 1.1 Fluxo do investidor (fonte da verdade)
1. **Antes da reunião:** cria o quiz no editor (título e, se quiser, marca e configurações) e clica em **Abrir sala**. O telão mostra a sala de espera com QR e código, que vão para o slide.
2. **Durante a reunião:** o público entra na sala quando quiser. O apresentador escreve as perguntas no Excel.
3. **Antes de iniciar:** em **/admin › Sessões ao vivo**, no cartão da sessão, clica em **"Importar perguntas (planilha)"**. Pode repetir quantas vezes quiser.
4. **Iniciar:** a partir da primeira pergunta, a sessão roda exatamente como na 3.2.0 e a importação fica bloqueada.

### 1.2 Decisões
| # | Decisão | Motivo / fato do código |
|---|---|---|
| D1 | **A importação só é aceita na fase `lobby`.** Em qualquer outra fase, o servidor responde 409 com "O quiz já começou. Não é possível trocar as perguntas", e o botão some do cartão | Pedido do investidor. Durante a sala de espera ninguém respondeu nada, então trocar as perguntas não afeta pontuação |
| D2 | **Cada importação substitui todas as perguntas da sessão. Vale a última.** Participantes, código, QR, bloqueio de entrada, título, marca e configurações da sessão não mudam | Simples e previsível. Não há "linha já usada" antes do início |
| D3 | **Importação tudo ou nada.** Se qualquer linha tiver erro, nada é trocado, a sessão mantém as perguntas anteriores e a lista de erros (linha e coluna) é exibida | Evita iniciar com metade das perguntas sem perceber |
| D4 | **A sala pode ser aberta com 0 perguntas.** `POST /api/sessions` aceita um quiz sem perguntas (os demais erros de `validateForLive` continuam valendo para as perguntas que existirem). No telão, o "Iniciar" fica desabilitado com "Importe as perguntas para iniciar" enquanto houver 0 perguntas. O servidor também recusa o `next` com 0 perguntas | Hoje `validateForLive` exige pelo menos 1 pergunta, e o passo 1 do fluxo acontece antes de existir pergunta |
| D5 | **Na importação, as perguntas passam pelo mesmo preparo da criação:** `normalizeQuiz`, `validateForLive` e, se configurado no quiz, embaralhar perguntas e alternativas (como em `reset`) | Um único caminho de validação |
| D6 | **A aba Configurações é ignorada na importação na sessão**, com o aviso "Configurações da planilha ignoradas: a sessão já está aberta". As configurações vêm do quiz no momento em que a sala foi aberta | A sessão já existe e o slide já foi feito. Mudar regras de pontuação no meio é risco sem ganho |
| D7 | **As perguntas importadas entram no quiz salvo no navegador** (substituindo as anteriores), para que histórico, Backup e "Iniciar de novo" fiquem coerentes | O quiz local é a base do /admin |
| D8 | **Depois de iniciado, o comportamento é o da 3.2.0** (encerra na última pergunta e o ranking funciona como hoje) | Sem modo novo de sessão. Escopo mínimo |

### 1.3 Validade da sessão durante uma reunião longa (verificado no código)
- **Fato:** `expiresAt()` = mínimo entre (encerramento + 6 h) e (**criação + 24 h**) (`session.js:300`, `MAX_AGE_MS`). **Não há expiração por inatividade.** Uma sala de espera aberta numa reunião de várias horas não expira no servidor.
- **Fato:** a restauração recusa cópias com mais de 24 h (`restore`, 410).
- **Decisão:** manter as 24 h. A ajuda do /admin diz "A sala vale por 24 h a partir de quando é aberta: abra no dia da reunião". **Fora do MVP:** contar as 24 h a partir do início, em vez da criação.

### 1.4 Render Free dormindo (15 min sem tráfego) e restauração
- **Fato:** a cópia de segurança (`snapshot`) já leva as perguntas da sessão (`quiz: { ...this.quiz, questions: this.questions }`), e `applySnapshot` as reconstrói. As imagens vêm do quiz local pelo id (`host.js` `withLocalImages`). Pergunta importada não tem imagem, então nada se perde.
- **Lacuna 1 (Must):** `sanitizeSnapshot` recusa cópia com 0 perguntas (`session.js:569`), mas uma sala aberta sem perguntas (D4) precisa ser restaurável. **Decisão:** aceitar 0 perguntas **somente** quando a fase da cópia for `lobby`.
- **Lacuna 2 (Must):** a importação precisa **disparar uma cópia imediata** para o telão (não esperar a próxima mudança de estado). Assim, se o servidor dormir ou reiniciar logo depois, a sessão volta com as perguntas importadas, e não com as anteriores.
- **Lacuna 3 (Must):** **evitar que o servidor durma durante a sala de espera.** O telão aberto faz uma requisição HTTP leve a cada **5 min** (ex.: `GET /api/version`) enquanto a sessão não estiver encerrada. É uma mitigação barata: a restauração continua sendo a rede de segurança. **Hipótese a validar pelo Desenvolvedor:** se os pings do Socket.IO (`pingInterval` 20 s) já contam como tráfego no Render, este item pode ser simplificado, mas só com evidência (servidor acordado após 20 min de sala parada).
- **Se a importação for tentada com o servidor reiniciado e a sessão ainda não restaurada**, o /admin mostra: "A sala está sendo restaurada. Abra o telão e tente de novo em alguns segundos." Não se cria uma sessão nova.

---

## 2. Formato da planilha

**Princípio:** uma linha por pergunta e nada obrigatório além do texto, das alternativas e da correta. Digitável no meio da reunião, sem fórmula, sem lista suspensa obrigatória e sem célula mesclada.

### 2.1 Aba "Perguntas" (obrigatória; se não houver aba com esse nome, vale a **primeira aba**)
Linha 1 é o cabeçalho. As colunas são localizadas **pelo cabeçalho**, sem diferenciar maiúsculas e acentos, não pela posição. Os dados começam na linha 2.

| Coluna (ordem do modelo) | Cabeçalho | Obrigatória | Valor | Vazia = |
|---|---|---|---|---|
| A | `Pergunta` | sim | texto, até 500 caracteres | linha inteira vazia é ignorada |
| B | `A` | sim | alternativa A, até 200 caracteres | erro na linha |
| C | `B` | sim | alternativa B | erro na linha |
| D | `C` | não | alternativa C | sem C |
| E | `D` | não | alternativa D | sem D |
| F | `E` | não | alternativa E | sem E |
| G | `F` | não | alternativa F | sem F |
| H | `Correta` | sim | letra(s) da(s) correta(s) | erro na linha |
| I | `Tempo` | não | segundos, inteiro de 5 a 120 | **20** |
| J | `Pontos` | não | inteiro de 0 a 100000 | **1000** |

**Regras:**
- **Correta:** uma ou mais letras de A a F, em maiúsculas ou minúsculas, com ou sem separador (`B`, `c`, `A,C`, `A;C`, `A C`, `AC`). **Duas ou mais letras = várias corretas**: a pergunta vira de várias respostas (tudo ou nada, como hoje), sem outra coluna para marcar.
- A letra precisa apontar para uma alternativa preenchida. Se não apontar, aparece o erro "Linha 7: a correta é D, mas a alternativa D está vazia".
- As alternativas devem ser **contíguas**. Uma coluna vazia no meio (A, B, _, D) gera erro na linha.
- Tempo fora da faixa é ajustado ao limite (3 → 5, 300 → 120), com aviso, sem bloquear. Um texto no lugar de número vira o padrão, com aviso.
- Os espaços nas pontas são removidos. Números e datas convertidos pelo Excel são lidos como o texto exibido.
- O sistema lê até **200 perguntas** (o limite do `normalizeQuiz`). Linhas a mais geram erro.
- **Sem imagens** pela planilha.
- **Uma planilha com 0 perguntas válidas é recusada** ("A planilha não tem perguntas"), e a sessão mantém as que tinha.

### 2.2 Aba "Configurações" (opcional; lida **só** ao criar um quiz pela planilha, item 3.6)
Duas colunas, `Campo` | `Valor`. Campo desconhecido é ignorado. Valor inválido volta ao padrão, com aviso. "Sim/Não" aceita também S/N, X/vazio e true/false.

| Campo | Valores | Padrão |
|---|---|---|
| `Título` | até 120 caracteres | nome do arquivo |
| `Descrição` | até 1000 | vazio |
| `Mensagem de abertura` / `Mensagem de encerramento` | até 500 | vazio |
| `Pontuação por tempo` | Sim/Não | Não |
| `Mostrar resposta correta` | Sim/Não | Sim |
| `Mostrar pontuação no celular` | Sim/Não | Sim |
| `Classificação` | Durante / No final / Nunca | Durante |
| `Tamanho do ranking` | 3 / 5 / 10 / 20 / Todos | 5 |
| `Embaralhar perguntas` / `Embaralhar alternativas` | Sim/Não | Não |

### 2.3 Modelo para baixar
- Em /admin, ao lado de Backup/Importar, fica o botão **"⬇ Modelo de planilha"**. O cartão da sessão em sala de espera ganha o botão **"Importar perguntas (planilha)"**.
- O `.xlsx` é gerado no servidor com `exceljs` e tem:
  - a aba **Perguntas**, com o cabeçalho congelado e em negrito, larguras confortáveis e **2 linhas de exemplo**: uma de resposta única (`Correta = B`) e uma de várias corretas (`Correta = A,C`), com Tempo e Pontos vazios para mostrar o padrão;
  - a aba **Configurações**, com os padrões;
  - a aba **Como usar**, com o fluxo 1.1 em 6 linhas.
- **Resumo da importação** mostrado no /admin: "**12 perguntas importadas** (substituem as 10 anteriores). Os 37 participantes na sala continuam." Logo abaixo aparecem as 3 primeiras perguntas, para conferência, e os avisos, se houver.

### 2.4 Restrições técnicas (para o Desenvolvedor)
- **Leitura no servidor**, numa rota autenticada (token do apresentador). Ela não grava nada em disco.
- **Só `.xlsx`, até 1 MB.** São lidas no máximo as abas relevantes, 201 linhas e 20 colunas (decisão D-03 do backlog), o que limita o custo de arquivo malicioso ou gigante na instância Free. `.xls`, `.csv` e `.ods` são recusados com "Salve como Excel (.xlsx)". No Google Planilhas, o caminho é Arquivo › Fazer download › .xlsx.
- **A troca de perguntas na sessão** atualiza `quiz.questions` e `questions` juntas, avisa o telão e dispara a cópia imediata (1.4).
- Nenhuma dependência nova. Versão **3.3.0**.

---

## 3. Prioridades (MoSCoW)

| # | Item | MoSCoW | Dono |
|---|---|---|---|
| 1 | Leitor da aba Perguntas (2.1), com erros por linha e coluna | Must | Dev |
| 2 | Abrir a sala com 0 perguntas e "Iniciar" bloqueado até importar (D4) | Must | Dev + CX (texto) |
| 3 | Importar na sessão em `lobby`: substitui todas as perguntas, mantém sala e participantes, aceita várias vezes, tudo ou nada (D1 a D3, D5, D6) | Must | Dev |
| 4 | Restauração: cópia imediata após importar e cópia com 0 perguntas aceita no lobby (1.4) | Must | Dev |
| 5 | Ping HTTP do telão a cada 5 min para o Render não dormir (1.4, lacuna 3) | Must | Dev |
| 6 | Modelo de planilha para baixar e resumo da importação (2.3) | Must | Dev + CX |
| 7 | Perguntas importadas gravadas no quiz local (D7) | Should | Dev |
| 8 | Contador "Perguntas: 12" na barra de controles do telão (oculta com H) | Should | CX + Dev |
| 9 | "⬆ Criar quiz pela planilha" no /admin, lendo também a aba Configurações (2.2) | Won't (fora da 3.3.0, decisão D-05 do backlog) | — |

---

## 4. Critérios de sucesso

### 4.1 Homologação (verificáveis pelo time; bloqueiam a publicação)
1. Quiz só com título: **Abrir sala** funciona, o telão mostra QR e código, e o "Iniciar" fica desabilitado com a mensagem. Um `next` forçado pelo socket com 0 perguntas é ignorado.
2. Com 30 participantes na sala de espera (loadtest), importar a planilha 3 vezes seguidas (5, depois 8, depois 6 perguntas): **o código e o QR não mudam, os 30 continuam conectados** e a sessão inicia com as **6** perguntas da última importação, na ordem da planilha (ou embaralhadas, se configurado).
3. Planilha com uma linha errada: nada é trocado, as perguntas anteriores continuam e as mensagens trazem linha e coluna. `Correta` aceita `c`, `A,C`, `A;C`, `A C` e `AC`, e duas letras viram várias respostas.
4. Depois de abrir a 1ª pergunta, a importação é recusada (409, sem mudança) e o botão não aparece no cartão.
5. **Restauração:** importar, reiniciar o servidor e reabrir o telão. A sessão volta no lobby com o mesmo código, os mesmos participantes e as perguntas **importadas**. Sala aberta com 0 perguntas e reiniciada também volta.
6. **Render:** sala de espera aberta e parada por 30 min em produção, com o telão aberto: o servidor não dorme (log sem reinício e `/api/sessions` com a sessão o tempo todo).
7. Modelo baixado e importado sem mudança: 2 perguntas, a 1ª com resposta única (B) e a 2ª com várias (A e C), com 20 s e 1000 pontos.
8. `.xls`, `.csv`, arquivo acima de 1 MB e `.xlsx` corrompido são recusados com mensagem clara, sem derrubar o servidor. A rota sem token responde 401.
9. Regressão: um quiz criado e iniciado como na 3.2.0 roda igual. `npm test` passa, o loadtest de 250 termina com 0 erros e `/api/version` = 3.3.0.

### 4.2 Métricas de produto (pós-publicação)
| Métrica | Meta | Como medir |
|---|---|---|
| Tempo de "salvei o Excel" até "perguntas importadas" | ≤ 30 s e no máximo 3 cliques | Cronômetro na verificação do investidor |
| Participantes perdidos na importação | 0 | Painel 👥 antes e depois |
| Importações recusadas por formato na 1ª reunião real | ≤ 1 | Relato do investidor |
| Uso real | 1 reunião com sala aberta no início, perguntas escritas durante a reunião e quiz rodado ao final, nas próximas 2 semanas | Resultado exportado e relato |

### 4.3 Verificação do investidor (pós-publicação; não bloqueia)
Em 20 minutos, com 2 celulares:
1. Criar um quiz só com título e abrir a sala.
2. Entrar com os 2 celulares.
3. Baixar o modelo, escrever 3 perguntas e importar.
4. Corrigir uma pergunta e importar de novo.
5. Iniciar e conferir que entra a última versão e que os 2 celulares continuam na sala.
6. Tentar importar depois de iniciado: o sistema recusa.

---

## 5. Fica fora (agora)
- **Importar com o quiz já iniciado** (acrescentar rodadas no meio). Se o investidor pedir depois, a versão 1 deste documento tem o desenho: "montagem ao vivo", sem encerrar na última pergunta.
- Sincronização automática com o arquivo (pasta, OneDrive ou link do Google Planilhas). A importação é manual: salvar e enviar.
- Mudar configurações, título ou marca de uma sessão já aberta.
- Imagens pela planilha. `.xls`, `.csv` e `.ods`. Exportar um quiz existente para planilha.
- Contar a validade de 24 h a partir do início, em vez da abertura da sala.

## 6. Riscos
| Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|
| Excel aberto bloqueia a leitura ou o arquivo está só na nuvem (OneDrive "sob demanda") | Média | Alto | **Hipótese a validar** na verificação 4.3. A ajuda diz "salve (Ctrl+S) antes de importar" |
| O servidor dorme ou reinicia entre a importação e o início | Média | Alto | Ping de 5 min, cópia imediata após importar e restauração com as perguntas importadas (critérios 5 e 6) |
| O apresentador clica em Iniciar e depois lembra de uma correção | Média | Médio | O resumo da importação mostra as primeiras perguntas e o telão mostra o total. Depois de iniciado, ainda dá para usar "Iniciar de novo" (`restart`), que zera as respostas sem tirar ninguém da sala. Isso é registrado na ajuda, sem mudança de código |
| A sala é aberta na véspera e passa de 24 h | Baixa | Alto | Texto de ajuda "abra no dia da reunião". A validade aparece no cartão da sessão (`expiresAt` já é exposto pela API) |
| Arquivo malicioso ou gigante consome a memória da instância Free | Baixa | Alto | Limites do item 2.4 e QA com arquivo forjado |

## 7. Próximos passos
1. **CX/UX:** botão e resumo da importação no cartão da sessão, estado "Importe as perguntas para iniciar" no telão e textos de erro.
2. **Product Owner:** histórias com Gherkin em `docs/backlog-v3.3.md` (prefixo **X**), cobrindo os critérios 4.1.
3. **Desenvolvedor:** implementar na ordem 1, 2, 3 e 4 juntos, depois 5 e por último 6. Validar a hipótese do item 1.4 (lacuna 3) antes de implementar o ping.
4. **QA → PM:** homologação pela seção 4.1, publicação e aviso ao investidor.
