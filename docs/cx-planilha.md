# CX: perguntas pela planilha na sala de espera (3.3.0)

**Autor:** CX/UX · **Data:** 08/12/2026 · **Base:** `docs/escopo-planilha.md` (revisão 2, é o que vale), `admin.html`, `host.html`, `host.js`, `play.html` e o padrão de `docs/cx-revisao-layout.md` (glossário Painel/Telão/Sala, status no feminino, motivo visível em vez de `title`).
**Para:** Desenvolvedor. Os textos entre aspas são **finais**. `{chaves}` são valores trocados em tempo de execução.

**Princípio:** o apresentador está no meio de uma reunião, com pressa e talvez com a tela projetada. Cada passo precisa de 1 clique, dizer o que aconteceu e o que fazer a seguir. **O público nunca vê nada sobre a importação**: tudo fica no Painel ou na barra de controles do telão (que se oculta com H).

---

## 1. Painel (/admin)

### 1.1 Barra de "Meus quizzes"
Ordem dos botões (`admin.html:36-39`), da esquerda para a direita:

`[⬇ Modelo de planilha]  [⬇ Backup]  [⬆ Restaurar backup]  [+ Novo quiz]`

| Elemento | Texto | `title` / `aria-label` |
|---|---|---|
| Botão novo | "⬇ Modelo de planilha" | "Baixa um Excel pronto para escrever as perguntas" |
| Botão atual "⬆ Importar" | **Renomear** para "⬆ Restaurar backup" | "Restaura quizzes de um arquivo de backup (.json)" |

**Por que renomear:** com a 3.3.0 passam a existir dois "Importar". Quem tem o Excel em mãos clica no primeiro que vê e recebe um erro de JSON. Se mesmo assim alguém escolher um `.xlsx` em "Restaurar backup", mostrar (toast de erro):
> "Este botão restaura backups (.json). Para trazer perguntas do Excel, abra a sala e use **Importar perguntas (planilha)** em Sessões ao vivo."

### 1.2 Cartão do quiz: "Abrir sala"
- O botão "▶ Iniciar" (`admin.html:147`) passa a se chamar **"Abrir sala"**. `title`: "Abre a sala de espera no telão com QR Code e código. As perguntas podem ser importadas depois."
- **Quiz com 0 perguntas** (e sem outra pendência): o botão fica **habilitado** e o selo muda de "Incompleto" para `badge` neutro **"Sem perguntas: importe na sala"**.
- Quiz com perguntas e com pendências: continua como hoje (desabilitado, "Corrija as pendências no editor"). A regra de 0 perguntas não pode cair na lista de pendências de `validateQuiz` para este botão.

### 1.3 Ajuda fixa (abaixo da linha "Os quizzes ficam salvos neste navegador", `admin.html:41`)
Um `<details>` fechado por padrão, para não pesar na tela de quem não usa planilha:

> **▸ Como montar o quiz pela planilha durante a reunião**
> 1. **Abra a sala no dia da reunião.** Ela vale por 24 h a partir de quando é aberta. Crie o quiz (só o título basta) e clique em **Abrir sala**.
> 2. **Deixe o telão aberto até o fim.** Ele guarda a cópia da sala e mantém o servidor acordado.
> 3. Baixe o **Modelo de planilha** e escreva uma pergunta por linha.
> 4. **Salve (Ctrl+S) antes de enviar.** Se o arquivo estiver no OneDrive, espere a sincronização terminar.
> 5. Em **Sessões ao vivo**, clique em **Importar perguntas (planilha)**. Pode importar quantas vezes quiser: vale a última, e ninguém sai da sala.
> 6. Depois de **Iniciar quiz**, as perguntas não podem mais ser trocadas. Se precisar corrigir, no telão use **■ Encerrar quiz** e depois **↻ Reiniciar sessão**. As respostas são zeradas, todos continuam na sala e a importação volta a ser aceita.

### 1.4 Linha da sessão em "Sessões ao vivo" (fase `lobby`)
Hoje a sessão é uma linha da tabela (`liveRow`, `admin.html:101`). Na fase `lobby` ela fica assim:

| Código | Quiz | Status | Participantes | Ações |
|---|---|---|---|---|
| **ABC123** | Reunião de dezembro | `[Sala de espera]` `[12 perguntas]` + linha pequena "Vale até 08/12 às 18:40" | 37 | **[Importar perguntas (planilha)]** (primário) · [Abrir telão] |

- Selo de perguntas: `badge ok` "{n} pergunta(s)" ou `badge warn` **"Sem perguntas"**. Precisa que `/api/sessions` exponha o total de perguntas da sessão (nota ao Desenvolvedor).
- "Vale até {data} às {hora}" usa `expiresAt`, em `.small.muted`, como já é feito na linha encerrada (`admin.html:109`).
- "Abrir painel" vira **"Abrir telão"** (glossário UX-19/B2).
- Botão: `aria-label="Importar perguntas (planilha) na sala {código}"`.
- **Implementação importante:** a tabela é recriada a cada 10 s (`admin.html:241`). Por isso:
  - use **um único** `<input type="file" id="sheetFile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>` **fora** da tabela; o botão da linha guarda o código em `data-import` e dispara `sheetFile.click()`. Um input dentro da linha seria destruído pelo refresh enquanto o seletor de arquivo está aberto e a importação se perderia em silêncio;
  - o resultado da importação (1.6 e 1.7) fica num painel **fora** de `#liveList`, para não sumir no refresh.
- O envio começa assim que o arquivo é escolhido (sem botão "Enviar"). Total: 3 cliques (Importar › arquivo › Abrir), dentro da meta do escopo.
- **Sem diálogo de confirmação** antes de substituir: a troca é reversível (basta enviar outra planilha) e o resumo diz o que foi substituído.

### 1.5 Estado "enviando"
- O botão da linha fica desabilitado com o texto **"Lendo planilha…"**.
- O painel de resultado (1.6) mostra, com `role="status"`: **"Lendo {nome do arquivo}…"**.
- Se passar de 15 s: **"Ainda lendo… O servidor pode estar acordando. Não feche esta página."**

### 1.6 Painel de resultado: sucesso
Cartão logo abaixo da tabela de Sessões ao vivo (`<section class="card" id="importPanel" role="status" aria-live="polite">`), com ✕ para fechar (`aria-label="Fechar resultado da importação"`).

> **✓ 12 perguntas importadas na sala ABC 123** (substituem as 10 anteriores). Os 37 participantes na sala continuam.
> <span class="muted small">{nome do arquivo} · às 14:32</span>
>
> **Confira as primeiras:**
> 1. Qual é a capital do Brasil? · correta: **B** · 20 s · 1000 pts
> 2. Quais destes são estados da região Sul? · corretas: **A e C** · 20 s · 1000 pts
> 3. …
>
> **Avisos (2):**
> - Linha 4, coluna I (Tempo): 3 s ajustado para 5 s, o mínimo.
> - Configurações da planilha ignoradas: a sessão já está aberta.
>
> <span class="muted small">Achou um erro? Corrija no Excel, salve (Ctrl+S) e importe de novo: vale a última. Confira o total no telão antes de iniciar.</span>

Variações da 1ª linha:
| Situação | Texto |
|---|---|
| Primeira importação (0 antes) | "**✓ 12 perguntas importadas na sala ABC 123.** Os 37 participantes na sala continuam." |
| 1 pergunta | "**✓ 1 pergunta importada…**" (singular em todo o texto) |
| Ninguém na sala ainda | trocar a frase final por "A sala continua aberta com o mesmo código e QR Code." |
| Embaralhar perguntas ligado no quiz | acrescentar à lista: "As perguntas serão embaralhadas ao iniciar (configuração do quiz)." e mostrar as 3 primeiras **da planilha** |

- Pergunta longa na conferência: cortar em 90 caracteres com "…".
- Sem avisos: omitir o bloco "Avisos".
- Mais de 5 avisos: mostrar 5 e um link "Ver todos os {n} avisos".

### 1.7 Painel de resultado: erro (nada foi trocado)
Mesmo cartão, com `role="alert"`, borda e título em `--danger-ink`. O foco vai para o título, para o leitor de tela ler primeiro o essencial.

> **✕ Nada foi trocado. A planilha tem 3 erros:**
> 1. Linha 5, coluna H (Correta): a correta é D, mas a alternativa D está vazia.
> 2. Linha 8, coluna C (B): a alternativa B é obrigatória.
> 3. Linha 12, coluna A (Pergunta): o texto tem 612 caracteres; o máximo é 500.
>
> A sala continua com as **10 perguntas anteriores**. Corrija no Excel, salve (Ctrl+S) e importe de novo.
> `[Importar de novo]`

- "A sala continua com as 10 perguntas anteriores" vira **"A sala continua sem perguntas"** quando não havia nenhuma.
- Lista em `<ol>`, ordenada por linha. Mostrar até 20 e depois "… e mais {n} erros. Corrija estes e importe de novo para ver o resto."
- **A coluna é a letra real no arquivo do usuário** (as colunas são achadas pelo cabeçalho, então podem não estar na ordem do modelo), seguida do nome do cabeçalho entre parênteses.
- "Importar de novo" reabre o seletor para a mesma sala.

### 1.8 Depois que o quiz começa
- Assim que a fase sai de `lobby`, a linha volta ao formato da 3.2.0: **o botão "Importar perguntas (planilha)" some**, o selo de perguntas some e "Abrir telão" volta a ser o primário.
- Se o painel de resultado estiver aberto para essa sala, ele troca para (neutro, sem botão): **"O quiz da sala ABC 123 começou com 12 perguntas. A partir de agora, elas não podem mais ser trocadas."**
- Se o 409 chegar mesmo assim (corrida entre clique e início), usar a mensagem do servidor em 3.1.

---

## 2. Telão (/host) na sala de espera

**Nada muda no palco** (o que é projetado). "0 perguntas" ou "Importe as perguntas" projetados confundem o público e expõem o bastidor. Tudo fica na barra de controles.

### 2.1 Contador na barra (`#stat`, `host.js:281`)
Na fase `lobby`: **"Perguntas: {n} · {c} conectados · {t} inscritos"**. Com 0, "Perguntas: 0" em cor de aviso (`--warning`, com contraste ≥ 4,5:1 sobre `--bar-bg`) e negrito. Nas outras fases, o texto atual.
Quando o número muda por uma importação, o número pisca uma vez (1 s, desligado com `prefers-reduced-motion`). **Sem toast**: o toast aparece na tela projetada.

### 2.2 "▶ Iniciar quiz" desabilitado com motivo visível
O motivo hoje fica só no `title` ("Aguardando participantes"), que não aparece no toque nem no teclado e não é lido de forma confiável. Mostrar o motivo **ao lado do botão**, em texto:

```html
<span id="startWhy" class="small">Importe as perguntas para iniciar</span>
<button class="primary" data-a="next" disabled aria-describedby="startWhy">▶ Iniciar quiz</button>
```

| Situação (ordem de prioridade) | Texto do motivo |
|---|---|
| 0 perguntas (com ou sem participantes) | **"Importe as perguntas para iniciar"** |
| Perguntas > 0 e 0 participantes | **"Aguardando participantes"** |
| Perguntas > 0 e participantes > 0 | sem motivo; botão habilitado |

- O atalho Espaço/→/PageDown segue a mesma regra (`host.js:377` hoje só olha `S.total`).
- Contraste do motivo: mesma cor de `.stat` (`--bar-ink-2`).

---

## 3. Mensagens da importação (textos finais)

Formato das mensagens por linha: **"Linha {n}, coluna {letra} ({cabeçalho}): {mensagem}."** Mensagens do arquivo inteiro não têm prefixo.

### 3.1 Arquivo, sessão e rede (bloqueiam; nada é trocado)
| Caso | Mensagem |
|---|---|
| `.xls`, `.csv`, `.ods` ou outro formato | "Salve como Excel (.xlsx) e envie de novo. No Google Planilhas: Arquivo › Fazer download › Microsoft Excel (.xlsx)." |
| Arquivo maior que 1 MB | "A planilha passa de 1 MB. Apague abas, imagens ou linhas que não são usadas e envie de novo." |
| `.xlsx` corrompido, vazio ou não legível | "Não foi possível ler esta planilha. Salve no Excel (Ctrl+S), feche o arquivo e envie de novo." |
| Sem a linha de cabeçalho reconhecível | "A linha 1 da aba Perguntas precisa do cabeçalho do modelo: Pergunta, A, B, C, D, E, F, Correta, Tempo, Pontos. Baixe o Modelo de planilha para conferir." |
| Falta coluna obrigatória | "Falta a coluna \"{Pergunta / A / B / Correta}\" na linha 1 da aba Perguntas. Baixe o Modelo de planilha para conferir." |
| 0 perguntas válidas | "A planilha não tem perguntas. Escreva a partir da linha 2 da aba Perguntas e salve antes de enviar." |
| Mais de 200 perguntas | "Linha {202}: o limite é de 200 perguntas por quiz. Apague as linhas a mais." |
| Quiz já começou (409) | "O quiz já começou. Não é possível trocar as perguntas." |
| Servidor reiniciado, sala ainda não restaurada | "A sala está sendo restaurada. Abra o telão e tente de novo em alguns segundos." |
| Sala não existe mais (expirou ou foi apagada) | "A sala {código} não existe mais no servidor. Abra uma sala nova em Meus quizzes." |
| Sem rede / servidor não respondeu | "Não foi possível falar com o servidor. Confira a internet e tente de novo. As perguntas da sala não mudaram." |
| Sem token (401) | fluxo de login atual, sem texto novo |

### 3.2 Erros por linha (bloqueiam; nada é trocado)
| Caso | Mensagem (depois do prefixo "Linha {n}, coluna {x} ({cabeçalho}): ") |
|---|---|
| Pergunta vazia com outras células preenchidas | "escreva a pergunta" |
| Pergunta com mais de 500 caracteres | "o texto tem {612} caracteres; o máximo é 500" |
| A vazia | "a alternativa A é obrigatória" |
| B vazia | "a alternativa B é obrigatória" |
| Alternativa com mais de 200 caracteres | "a alternativa tem {230} caracteres; o máximo é 200" |
| Buraco entre alternativas (coluna da vazia) | "a alternativa {C} está vazia, mas a {D} está preenchida. Preencha sem pular colunas" |
| Correta vazia | "informe a letra da resposta certa (ex.: B, ou A,C para várias)" |
| Correta com caractere inválido | "\"{G}\" não é válido. Use letras de A a F (ex.: B, ou A,C)" |
| Correta aponta para alternativa vazia | "a correta é {D}, mas a alternativa {D} está vazia" |
| Outro erro vindo de `validateForLive` | "Linha {n}: {mensagem original}" (sem coluna, se não houver) |

### 3.3 Avisos (não bloqueiam; aparecem no resumo de sucesso)
| Caso | Mensagem (depois do prefixo) |
|---|---|
| Tempo abaixo de 5 | "{3} s ajustado para 5 s, o mínimo" |
| Tempo acima de 120 | "{300} s ajustado para 120 s, o máximo" |
| Tempo não numérico | "\"{rápido}\" não é um número; usamos 20 s" |
| Pontos fora de 0 a 100000 | "{150000} ajustado para 100000, o máximo" (ou "para 0, o mínimo") |
| Pontos não numérico | "\"{mil}\" não é um número; usamos 1000" |
| Aba Configurações presente (sem prefixo) | "Configurações da planilha ignoradas: a sessão já está aberta." |
| Coluna com cabeçalho desconhecido, dentro das 20 primeiras (sem prefixo, uma vez por coluna; depois da 20ª, ignorada sem aviso, PM D-03) | "Coluna {K} (\"{Observação}\") ignorada." |
| Quiz da sala não existe neste navegador (sem prefixo; PM D-02) | "Este navegador não tem o quiz desta sala: as perguntas valem para esta sessão, mas não foram salvas no quiz." |
| Sem aba "Perguntas" (usou a primeira) (sem prefixo) | "Não há aba chamada Perguntas; usamos a aba \"{Planilha1}\"." |

---

## 4. Conteúdo do modelo `.xlsx`
Nome do arquivo: **`modelo-quiz-ao-vivo.xlsx`**. Abas nesta ordem: **Perguntas**, **Como usar**, **Configurações** (Como usar em 2º lugar para ser achada; Perguntas abre selecionada).

### 4.1 Aba "Perguntas"
Linha 1 congelada, em negrito, altura 24, fundo `#E8EAF6` nas obrigatórias e `#F3F4F6` nas opcionais. Quebra de texto ligada nas colunas A a G. Sem validação de dados, fórmula ou célula mesclada.

| | A | B | C | D | E | F | G | H | I | J |
|---|---|---|---|---|---|---|---|---|---|---|
| **1** | Pergunta | A | B | C | D | E | F | Correta | Tempo | Pontos |
| **2** | Qual é a capital do Brasil? | Rio de Janeiro | Brasília | São Paulo | Salvador | | | B | | |
| **3** | Quais destes são estados da região Sul? | Paraná | Bahia | Santa Catarina | Goiás | | | A,C | | |

Larguras: A = 60, B a G = 24, H a J = 11.
**Notas de célula** (comentário do Excel, não viram dados) no cabeçalho:
- A1: "Obrigatória. Uma pergunta por linha, até 500 caracteres."
- B1: "Obrigatórias: A e B. C a F são opcionais; preencha sem pular colunas. Até 200 caracteres."
- H1: "Obrigatória. Letra da resposta certa (B). Para mais de uma certa, use várias letras: A,C."
- I1: "Opcional. Segundos de 5 a 120. Vazio = 20."
- J1: "Opcional. Pontos de 0 a 100000. Vazio = 1000."

Importar o modelo sem mudança dá 2 perguntas: a 1ª com B, a 2ª com A e C, ambas com 20 s e 1000 pontos (critério 4.1-7).

### 4.2 Aba "Como usar"
Coluna A, largura 110, quebra de texto, linha 1 em negrito.

| Linha | Texto |
|---|---|
| 1 | **Como montar o quiz durante a reunião** |
| 2 | 1. No dia da reunião, crie o quiz no Quiz ao Vivo (só o título basta) e clique em Abrir sala. Coloque o QR Code e o código no seu slide. A sala vale por 24 h. |
| 3 | 2. Deixe o telão aberto até o fim da reunião. As pessoas podem entrar na sala quando quiserem. |
| 4 | 3. Escreva uma pergunta por linha na aba Perguntas, a partir da linha 2. Não mude a linha 1. Apague as 2 linhas de exemplo. |
| 5 | 4. Obrigatórios: Pergunta, A, B e Correta. Em Correta, use a letra certa (B) ou várias letras se houver mais de uma certa (A,C). Tempo e Pontos podem ficar vazios (20 s e 1000 pontos). |
| 6 | 5. Salve (Ctrl+S). No painel, em Sessões ao vivo, clique em Importar perguntas (planilha). Pode importar de novo quantas vezes quiser: vale a última, e ninguém sai da sala. |
| 7 | 6. Confira o total de perguntas no telão e clique em Iniciar quiz. Depois disso, as perguntas não podem mais ser trocadas. |
| 9 | **Limites:** até 200 perguntas, até 6 alternativas (A a F), sem imagens. Só arquivos .xlsx de até 1 MB. No Google Planilhas: Arquivo › Fazer download › Microsoft Excel (.xlsx). |

### 4.3 Aba "Configurações"
Colunas `Campo` | `Valor` | `Opções` (largura 32 / 16 / 40; linha 1 em negrito e congelada). **A coluna Opções é só ajuda**: o leitor usa apenas Campo e Valor (confirmar no leitor).
Nota na célula A1: "Esta aba só vale ao criar um quiz pela planilha. Ao importar numa sala já aberta, ela é ignorada."

| Campo | Valor | Opções |
|---|---|---|
| Título | *(vazio)* | Até 120 caracteres. Vazio = nome do arquivo |
| Descrição | *(vazio)* | Até 1000 caracteres |
| Mensagem de abertura | *(vazio)* | Até 500 caracteres |
| Mensagem de encerramento | *(vazio)* | Até 500 caracteres |
| Pontuação por tempo | Não | Sim ou Não |
| Mostrar resposta correta | Sim | Sim ou Não |
| Mostrar pontuação no celular | Sim | Sim ou Não |
| Classificação | Durante | Durante, No final ou Nunca |
| Tamanho do ranking | 5 | 3, 5, 10, 20 ou Todos |
| Embaralhar perguntas | Não | Sim ou Não |
| Embaralhar alternativas | Não | Sim ou Não |

---

## 5. Acessibilidade (checklist curto)
- Motivo do "Iniciar" desabilitado em texto visível + `aria-describedby` (2.2), nunca só em `title`.
- Painel de resultado: `role="status"` no sucesso, `role="alert"` no erro, foco no título do erro; erros em `<ol>`.
- Cor nunca sozinha: ✓/✕ e as palavras "importadas"/"Nada foi trocado" carregam o sentido.
- Botões com nome que inclui a sala (`aria-label`), alvo ≥ 44 px.
- O painel de resultado e o input de arquivo ficam fora da área recriada a cada 10 s (1.4), para não perder foco nem a seleção.

## 6. Para o Product Owner (histórias, prefixo X)
1. Painel: "Modelo de planilha", "Restaurar backup" (renomear) e aviso de `.xlsx` no botão de backup (1.1).
2. Cartão do quiz: "Abrir sala" habilitado com 0 perguntas e selo "Sem perguntas: importe na sala" (1.2).
3. Linha da sessão no lobby: selo de perguntas, validade, "Importar perguntas (planilha)", estado "Lendo planilha…" e sumiço do botão após o início (1.4, 1.5, 1.8).
4. Painel de resultado: resumo de sucesso com conferência e avisos, e lista de erros com linha e coluna (1.6, 1.7, seção 3).
5. Telão: "Perguntas: n" na barra e motivo visível no "Iniciar" desabilitado, inclusive no atalho de teclado (2.1, 2.2).
6. Conteúdo do modelo `.xlsx` (seção 4).
7. Ajuda "Como montar o quiz pela planilha" no Painel (1.3).
