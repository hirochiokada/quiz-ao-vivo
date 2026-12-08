# Backlog da versão 3.3.0: Quiz ao Vivo (perguntas pela planilha na sala de espera)

**Autor:** Product Owner · **Data:** 08/12/2026 · **Base:** produção 3.2.0
**Fonte da verdade:** `docs/escopo-planilha.md`, revisão 2, aprovado pelo PM (citado como "Escopo §"). Telas e textos finais: `docs/cx-planilha.md` (citado como "CX §"). Na dúvida de produto, vale o Escopo e o PM decide.
**Código lido:**
- `quiz.js`: `normalizeQuiz` e `validateForLive`;
- `session.js`: `reset`, `action`, `next`, `baseView`, `expiresAt`, `snapshot`, `applySnapshot`, `sanitizeSnapshot` e `SessionManager.restore`;
- `server.js`: `POST/GET /api/sessions`, `/restore` e o envio de `host:snapshot`;
- `host.js`: `#stat`, botões da barra, atalho de teclado e `restoreSession`;
- `admin.html`: `liveRow`, `load`, o refresh de 10 s e Backup/Importar;
- `common.js`: `validateQuiz`, `LiveStore` e `startSession`.

**Estimativa:** P = até meio dia · M = cerca de 1 dia · G = mais de 1 dia.
**IDs:** as histórias usam o prefixo **X** (X01 a X15). Os testes novos devem citar o ID da história (ex.: `test('X01: ...')`).
**Prioridade:** segue o MoSCoW do Escopo §3. Must = bloqueia a publicação. Should = entra se couber, sem bloquear. Could = só depois de todos os Must e Should.

## Premissas do PO (decididas conforme o Escopo; registrar e seguir)
- **PR-01. Validar antes de normalizar.** `normalizeQuiz` corta em silêncio: textos acima do limite, listas acima de 200 itens (`quiz.js:45`) e tempo/pontos fora da faixa. Por isso, o leitor da planilha (X01) precisa validar os limites **antes** de chamar `normalizeQuiz`. Só assim aparecem os erros por linha ("o texto tem 612 caracteres") e os avisos de ajuste (CX §3.3). O texto da pergunta nunca é cortado sem erro.
- **PR-02. Nome da rota e do campo.** O nome é decisão do Desenvolvedor. Neste backlog, a rota de importação é chamada de `POST /api/sessions/:code/import` e o total de perguntas em `/api/sessions` é chamado de `questions` (número). Se o Dev mudar algum dos dois, deve registrar o nome final na revisão.
- **PR-03. Upload sem dependência nova.** O `.xlsx` sobe como corpo binário da requisição, com limite de 1 MB no próprio servidor, é lido em memória com o `exceljs` que já existe e nunca é gravado em disco (Escopo §2.4). Não entra `multer` nem outra biblioteca.
- **PR-04. Duas áreas fora de `#liveList`.** A tabela de Sessões ao vivo é recriada a cada 10 s (`admin.html:156` e `admin.html:241`). Por isso, ficam **fora** de `#liveList`:
  - um único `<input type="file" id="sheetFile" hidden>`;
  - o painel de resultado `#importPanel`.

  O botão da linha guarda o código da sala em `data-import` e dispara `sheetFile.click()` (CX §1.4).
- **PR-05. "Restaurando" e "não existe mais".** Depois de um reinício, o servidor não sabe se uma sala vai ser restaurada. Se a importação receber 404, o **/admin** escolhe a mensagem:
  - se `LiveStore.get(code)` tem cópia (`snap`): "A sala está sendo restaurada. Abra o telão e tente de novo em alguns segundos.";
  - se não tem: "A sala {código} não existe mais no servidor. Abra uma sala nova em Meus quizzes."

  Em nenhum dos dois casos uma sessão nova é criada (Escopo §1.4).
- **PR-06. Leitura limitada.** São lidas no máximo as abas relevantes, as 20 primeiras colunas (PM D-03; eram 10) e as linhas 1 a 201 (Escopo §2.4). Para saber se há **mais de 200 perguntas**, basta saber que existe conteúdo depois da linha 201 (ex.: a contagem de linhas do `exceljs`). Não é preciso ler essas linhas. O aviso "Coluna {K} ignorada" (CX §3.3) vale só para cabeçalhos desconhecidos **dentro** das 10 colunas lidas (ver dúvida D-03).
- **PR-07. Aba Configurações e coluna "Opções".**
  - Na importação numa sala aberta, a aba Configurações **não é interpretada**. Se ela existir, aparece só o aviso de D6.
  - Ao criar um quiz pela planilha (X14), o leitor usa **apenas** as colunas `Campo` e `Valor`. A coluna `Opções` do modelo (CX §4.3) é só ajuda e é sempre ignorada, sem aviso.
- **PR-08. Mesmo preparo da criação (D5).** A troca passa pelo mesmo caminho que `reset()` já usa (`session.js:77-80`):
  1. as perguntas da planilha viram `quiz.questions` (já normalizadas e validadas);
  2. a sessão refaz `this.questions` a partir delas, com o embaralhamento de perguntas e alternativas que o quiz tiver configurado.

  Participantes, `sessionId`, código, `locked`, título, marca e `settings` não mudam (D2).
- **PR-09. "Iniciar" no servidor.** `next()` na fase `lobby` chama `openQuestion(0)` (`session.js:171-174`). Com 0 perguntas, o servidor **ignora** o `next` sem mudar nada e sem erro no log (D4).
- **PR-10. Reiniciar a sessão volta para a sala de espera.** `restart` chama `reset()`, que põe a fase em `lobby` (`session.js:68`). Pela regra D1 (a importação só depende da fase `lobby`), **a importação volta a ser aceita depois de Reiniciar**. É assim que se corrige uma pergunta depois de iniciar (Escopo §6, terceiro risco). Ver dúvida D-01.

## Definição de Pronto (vale para todas)
- Os critérios Gherkin da história passam, de forma manual ou automatizada.
- `npm test` passa. Os testes existentes só mudam com justificativa na revisão. A exceção prevista é a versão no teste H10, que passa para 3.3.0 em X15.
- Testes automatizados novos cobrem, no mínimo:
  - (a) o leitor da planilha (X01), com buffers `.xlsx` gerados no próprio teste pelo `exceljs`: casos válidos, cada erro da CX §3.2, cada aviso da CX §3.3, o limite de 200 e a coluna fora da ordem do modelo;
  - (b) `POST /api/sessions` com 0 perguntas (X02);
  - (c) `next` ignorado com 0 perguntas (X02);
  - (d) a rota de importação com 200, 400, 401, 404, 409 e 413/415 (X04);
  - (e) `sanitizeSnapshot` com 0 perguntas no `lobby` (aceita) e fora do `lobby` (recusa) (X05);
  - (f) o modelo baixado e reimportado sem mudança gera 2 perguntas corretas (X09).
- Os textos visíveis são exatamente os da CX (`docs/cx-planilha.md`), sem paráfrase.
- Nenhuma dependência nova no `package.json`. Nenhum arquivo enviado é gravado em disco.
- O E2E com reinício e o loadtest de 250 participantes continuam com 0 erros.
- O público (celular e palco do telão) não vê nada sobre a importação (CX, Princípio).
- Acessibilidade conforme o checklist da CX §5: motivo visível em vez de só `title`, `role="status"`/`role="alert"`, foco no título do erro e alvos de pelo menos 44 px.
- Nenhum arquivo fora do escopo da história é alterado. A pasta `archive/` não é tocada.

## Ordem de implementação

| Ordem | História | Estim. | MoSCoW | Depende de |
|---|---|---|---|---|
| 1 | X01 Leitor da aba Perguntas, com erros por linha e coluna | G | Must | — |
| 2 | X02 Abrir a sala com 0 perguntas (servidor e cartão do quiz) | M | Must | — |
| 3 | X03 Telão: "Iniciar quiz" bloqueado com motivo visível | P | Must | X02 |
| 4 | X04 Importar perguntas na sessão em sala de espera (rota) | G | Must | X01, X02 |
| 5 | X05 Restauração: cópia com 0 perguntas no lobby e cópia imediata após importar | M | Must | X02, X04 |
| 6 | X06 Ping do telão a cada 5 min (Render não dorme) | P | Must | validar a hipótese antes |
| 7 | X07 Painel: linha da sessão no lobby com "Importar perguntas (planilha)" | M | Must | X04 |
| 8 | X08 Painel: resultado da importação (sucesso e erro) | M | Must | X04, X07 |
| 9 | X09 Modelo de planilha para baixar | M | Must | X01 (o modelo precisa ser lido sem erro) |
| 10 | X10 "⬆ Importar" vira "⬆ Restaurar backup" e avisa sobre .xlsx | P | Must | — |
| 11 | X11 Ajuda "Como montar o quiz pela planilha" no Painel | P | Must | X09 |
| 12 | X12 Perguntas importadas gravadas no quiz local | M | Should | X04, X08 |
| 13 | X13 Contador "Perguntas: n" na barra do telão | P | Should | X02 |
| 14 | X14 "⬆ Criar quiz pela planilha" com a aba Configurações | M | Could | X01 |
| 15 | X15 Versão 3.3.0 e regressão | P | Must | todas as que entrarem |

- **Escopo §7:** X01 vem primeiro. Depois, X02 a X05 andam **juntas**, porque mexem em `session.js` e `server.js` no mesmo trecho e o critério 4.1-5 depende das quatro. Em seguida vêm X06 e, por último, as telas e o modelo (X07 a X11).
- X10 pode andar em paralelo desde o início, porque não depende de nada.
- X14 (Could) pode ficar fora da 3.3.0 sem bloquear a publicação. X15 fecha a versão com o que tiver entrado.

---

## X01 Leitor da aba Perguntas, com erros por linha e coluna — G (Must)
*Como apresentador que escreve as perguntas no Excel durante a reunião, quero que o sistema leia a planilha e aponte cada erro com linha e coluna, para corrigir rápido sem adivinhar o que está errado.*

Código: módulo novo do servidor (sugestão: `sheet.js`), que recebe um `Buffer` e devolve `{ questions, warnings }` ou `{ errors }`. Usa o `exceljs` do `package.json`. Referências: Escopo §2.1 e §2.4, CX §3.

```gherkin
Contexto:
  Dado um arquivo .xlsx com a aba "Perguntas" e o cabeçalho do modelo na linha 1

Cenário: planilha válida com resposta única e com várias corretas
  Dado a linha 2 com Pergunta "Capital?", A "Rio", B "Brasília", C "SP" e Correta "B"
  E a linha 3 com Pergunta "Sul?", A "PR", B "BA", C "SC" e Correta "A,C"
  Quando a planilha é lida
  Então saem 2 perguntas, na ordem da planilha
  E a 1ª tem 3 alternativas, só a B correta e "várias respostas" desligado
  E a 2ª tem A e C corretas e "várias respostas" ligado
  E as duas têm 20 s e 1000 pontos (Tempo e Pontos vazios)
  E nenhuma pergunta tem imagem

Esquema do Cenário: formatos aceitos em Correta
  Dado uma linha com alternativas A, B e C preenchidas
  Quando Correta é "<valor>"
  Então as corretas são <corretas> e "várias respostas" fica <multiplas>
  Exemplos:
    | valor | corretas | multiplas |
    | B     | B        | desligado |
    | c     | C        | desligado |
    | A,C   | A e C    | ligado    |
    | A;C   | A e C    | ligado    |
    | A C   | A e C    | ligado    |
    | AC    | A e C    | ligado    |

Cenário: colunas achadas pelo cabeçalho, não pela posição
  Dado uma planilha com as colunas na ordem "Correta, Pergunta, B, A, Tempo"
  E cabeçalhos escritos como "pergunta", "CORRETA" e "Pérgunta" com acento a mais
  Quando a planilha é lida
  Então as perguntas saem iguais às do modelo
  E as mensagens de erro citam a letra real da coluna no arquivo do usuário, seguida do cabeçalho entre parênteses

Cenário: linha inteiramente vazia é ignorada
  Dado as linhas 2 e 4 preenchidas e a linha 3 vazia
  Então saem 2 perguntas, sem erro nem aviso

Cenário: espaços nas pontas e números do Excel
  Dado uma alternativa " 1990 " digitada como número e uma data formatada no Excel
  Então os espaços nas pontas são removidos
  E números e datas são lidos como o texto exibido na célula

Esquema do Cenário: erros por linha (nada é trocado)
  Dado a linha 5 com <situação>
  Quando a planilha é lida
  Então o resultado é erro, sem perguntas
  E a lista traz "Linha 5, coluna <col> (<cabeçalho>): <mensagem>."
  Exemplos:
    | situação                                  | col | cabeçalho | mensagem                                                                              |
    | Pergunta vazia e A preenchida             | A   | Pergunta  | escreva a pergunta                                                                   |
    | Pergunta com 612 caracteres               | A   | Pergunta  | o texto tem 612 caracteres; o máximo é 500                                           |
    | A vazia                                   | B   | A         | a alternativa A é obrigatória                                                        |
    | B vazia                                   | C   | B         | a alternativa B é obrigatória                                                        |
    | alternativa C com 230 caracteres          | D   | C         | a alternativa tem 230 caracteres; o máximo é 200                                     |
    | C vazia e D preenchida                    | D   | C         | a alternativa C está vazia, mas a D está preenchida. Preencha sem pular colunas      |
    | Correta vazia                             | H   | Correta   | informe a letra da resposta certa (ex.: B, ou A,C para várias)                       |
    | Correta "G"                               | H   | Correta   | "G" não é válido. Use letras de A a F (ex.: B, ou A,C)                               |
    | Correta "D" com a alternativa D vazia     | H   | Correta   | a correta é D, mas a alternativa D está vazia                                        |

Cenário: vários erros saem todos, ordenados por linha
  Dado erros nas linhas 12, 5 e 8
  Então a lista vem na ordem 5, 8 e 12
  E nenhuma pergunta é devolvida (tudo ou nada)

Cenário: outro erro de validateForLive
  Dado uma linha que passa nas regras acima, mas falha em validateForLive
  Então a mensagem é "Linha {n}: {mensagem original}", sem coluna

Esquema do Cenário: avisos (não bloqueiam)
  Dado a linha 4 com <situação>
  Quando a planilha é lida
  Então a pergunta é aceita com <valor final>
  E os avisos trazem "Linha 4, coluna <col> (<cabeçalho>): <aviso>."
  Exemplos:
    | situação         | valor final | col | cabeçalho | aviso                                    |
    | Tempo 3          | 5 s         | I   | Tempo     | 3 s ajustado para 5 s, o mínimo          |
    | Tempo 300        | 120 s       | I   | Tempo     | 300 s ajustado para 120 s, o máximo      |
    | Tempo "rápido"   | 20 s        | I   | Tempo     | "rápido" não é um número; usamos 20 s    |
    | Pontos 150000    | 100000      | J   | Pontos    | 150000 ajustado para 100000, o máximo    |
    | Pontos -5        | 0           | J   | Pontos    | -5 ajustado para 0, o mínimo             |
    | Pontos "mil"     | 1000        | J   | Pontos    | "mil" não é um número; usamos 1000       |

Cenário: avisos do arquivo inteiro
  Dado uma planilha sem aba "Perguntas", cuja primeira aba se chama "Planilha1"
  E com um cabeçalho desconhecido "Observação" numa coluna entre A e J (dentro das 10 colunas lidas)
  Então as perguntas são lidas da aba "Planilha1"
  E os avisos trazem "Não há aba chamada Perguntas; usamos a aba "Planilha1"."
  E trazem "Coluna {letra} ("Observação") ignorada.", uma vez por coluna

Esquema do Cenário: erros do arquivo inteiro (nada é trocado)
  Dado <situação>
  Então o resultado é erro com a mensagem "<mensagem>"
  Exemplos:
    | situação                                  | mensagem                                                                                                                                                       |
    | linha 1 sem nenhum cabeçalho reconhecível | A linha 1 da aba Perguntas precisa do cabeçalho do modelo: Pergunta, A, B, C, D, E, F, Correta, Tempo, Pontos. Baixe o Modelo de planilha para conferir.       |
    | falta a coluna Correta                    | Falta a coluna "Correta" na linha 1 da aba Perguntas. Baixe o Modelo de planilha para conferir.                                                              |
    | só o cabeçalho, sem perguntas             | A planilha não tem perguntas. Escreva a partir da linha 2 da aba Perguntas e salve antes de enviar.                                                          |
    | 201 perguntas (linhas 2 a 202)            | Linha 202: o limite é de 200 perguntas por quiz. Apague as linhas a mais.                                                                                     |
    | buffer que não é um .xlsx válido          | Não foi possível ler esta planilha. Salve no Excel (Ctrl+S), feche o arquivo e envie de novo.                                                                |

Cenário: exatamente 200 perguntas
  Dado 200 linhas válidas (linhas 2 a 201)
  Então saem 200 perguntas, sem erro

Cenário: leitura limitada contra arquivo malicioso
  Dado um .xlsx forjado com 100 000 linhas e 500 colunas, com menos de 1 MB
  Quando a planilha é lida
  Então o leitor não lê além da linha 201 nem da coluna 10
  E responde com o erro de limite em menos de 2 s, sem derrubar o processo
```
- Ver PR-01, PR-06 e PR-07. Até aqui, o leitor é uma função pura, sem rota e sem sessão, o que facilita o teste.
- A regra "sem diferenciar maiúsculas e acentos" vale para o cabeçalho, não para os textos das perguntas.
- **Nota:** o aviso de coluna ignorada da CX cita a "coluna K", que fica fora das 10 colunas lidas. Ver a dúvida D-03.

---

## X02 Abrir a sala com 0 perguntas (servidor e cartão do quiz) — M (Must)
*Como apresentador, quero abrir a sala de espera antes de existir qualquer pergunta, para colocar o QR Code e o código no slide no começo da reunião.*

Código: `server.js:128-134` (`POST /api/sessions` com `validateForLive`), `quiz.js:69` ("Cadastre pelo menos uma pergunta."), `session.js:170-174` (`next` no lobby), `admin.html:137-147` (cartão do quiz, selo e botão "▶ Iniciar") e `common.js:251-254` (`validateQuiz`). Referências: Escopo D4 e CX §1.2.

```gherkin
Cenário: servidor aceita quiz sem perguntas
  Dado um quiz com título e 0 perguntas
  Quando faço POST /api/sessions com o token do apresentador
  Então a resposta é 200 com o código da sala
  E a sessão fica na fase lobby com 0 perguntas

Cenário: os demais erros continuam valendo
  Dado um quiz com 0 perguntas e sem título
  Quando faço POST /api/sessions
  Então a resposta é 400 com "O quiz precisa de um título."
  Dado um quiz com 1 pergunta sem alternativa correta
  Então a resposta continua 400 com o erro dessa pergunta

Cenário: servidor ignora "Iniciar" com 0 perguntas
  Dado uma sessão no lobby com 0 perguntas e 3 participantes
  Quando o telão envia a ação next (pelo botão, pelo atalho ou forçada pelo socket)
  Então a fase continua lobby, o índice continua -1 e startedAt continua vazio
  E nenhum participante recebe pergunta
  E o servidor não registra erro no log

Cenário: cartão do quiz com 0 perguntas
  Dado um quiz em Meus quizzes com título e 0 perguntas
  Então o botão do cartão se chama "Abrir sala" e está habilitado
  E o title dele é "Abre a sala de espera no telão com QR Code e código. As perguntas podem ser importadas depois."
  E o selo é neutro (badge) com "Sem perguntas: importe na sala", não "Incompleto"
  Quando clico em "Abrir sala"
  Então o telão abre na sala de espera com QR Code e código

Cenário: quiz com perguntas e pendências continua bloqueado
  Dado um quiz com 2 perguntas, uma delas sem correta
  Então o botão "Abrir sala" fica desabilitado com "Corrija as pendências no editor"
  E o selo continua "Incompleto: 1 pendência"

Cenário: quiz sem título e sem perguntas
  Dado um quiz com 0 perguntas e sem título
  Então o botão fica desabilitado e o selo mostra a pendência do título
  E "Cadastre pelo menos uma pergunta." não é contada como pendência para abrir a sala

Cenário: quiz pronto
  Dado um quiz com perguntas válidas
  Então o botão "Abrir sala" está habilitado e o selo é "Pronto", como na 3.2.0
```
- O editor (`editor.js`) pode continuar mostrando "Cadastre pelo menos uma pergunta." como informação. A regra de 0 perguntas só não pode bloquear o botão do cartão (CX §1.2).
- O nome "Abrir sala" vale para todos os quizzes, com ou sem perguntas (CX §1.2).

---

## X03 Telão: "Iniciar quiz" bloqueado com motivo visível — P (Must)
*Como apresentador, quero ver no telão por que não consigo iniciar, para lembrar de importar as perguntas antes de começar.*

Código: `host.js:284` (botão com `title="Aguardando participantes"`), `host.js:377` (atalho, que hoje só olha `S.total`) e `session.js:362` (`quiz.total` = número de perguntas no estado). Referência: CX §2.2.

```gherkin
Esquema do Cenário: motivo ao lado do botão
  Dado o telão na sala de espera com <perguntas> perguntas e <participantes> participantes
  Então o botão "▶ Iniciar quiz" está <estado>
  E ao lado dele aparece, em texto visível (#startWhy), "<motivo>"
  E o botão tem aria-describedby="startWhy" quando há motivo
  Exemplos:
    | perguntas | participantes | estado       | motivo                            |
    | 0         | 0             | desabilitado | Importe as perguntas para iniciar |
    | 0         | 5             | desabilitado | Importe as perguntas para iniciar |
    | 3         | 0             | desabilitado | Aguardando participantes          |
    | 3         | 5             | habilitado   | (nenhum)                          |

Cenário: o motivo não fica só no title
  Então o motivo não depende de passar o mouse (title) para ser lido
  E a cor do motivo é a mesma do .stat (--bar-ink-2)

Cenário: atalho de teclado segue a mesma regra
  Dado o telão no lobby com 0 perguntas e participantes conectados
  Quando aperto Espaço, → ou PageDown
  Então nada acontece e nenhuma ação next é enviada

Cenário: botão libera sozinho depois da importação
  Dado o telão no lobby com 0 perguntas e 5 participantes
  Quando uma planilha com 6 perguntas é importada pelo Painel
  Então, sem recarregar a página, o motivo some e o botão fica habilitado

Cenário: nada no palco
  Então a área projetada (palco) não mostra "0 perguntas" nem "Importe as perguntas"
  E o texto fica só na barra de controles, que se oculta com H
```

---

## X04 Importar perguntas na sessão em sala de espera (rota) — G (Must)
*Como apresentador, quero trocar as perguntas da sala já aberta pela planilha quantas vezes quiser antes de iniciar, para montar o quiz durante a reunião sem tirar ninguém da sala.*

Código: rota nova em `server.js` (PR-02 e PR-03, com `requireAdmin`), método novo em `LiveSession` (`session.js`, junto de `reset`), `pushHost`/`pushAll` e o leitor de X01. Referências: Escopo D1 a D3, D5, D6, §2.4 e §4.1-2/3/4/8.

```gherkin
Contexto:
  Dado uma sala ABC123 aberta, na fase lobby, com 10 perguntas e 37 participantes

Cenário: importação com sucesso
  Quando envio uma planilha válida com 12 perguntas para a rota de importação de ABC123, com token
  Então a resposta é 200 com:
    | campo              | valor                                          |
    | imported           | 12                                             |
    | previous           | 10                                             |
    | participants       | 37                                             |
    | preview            | as 3 primeiras da planilha (texto, corretas, tempo, pontos) |
    | warnings           | lista de avisos (pode ser vazia)               |
    | shuffleQuestions   | se o quiz embaralha perguntas                  |
    | questions          | as 12 perguntas importadas, com id (para X12)  |
  E a sessão passa a ter 12 perguntas em quiz.questions e em questions
  E o código, o QR, o sessionId, o bloqueio de entrada, o título, a marca e as configurações não mudam
  E os 37 participantes continuam conectados, sem receber nenhum evento visível de troca

Cenário: várias importações seguidas, vale a última
  Dado 30 participantes na sala (loadtest)
  Quando importo 5, depois 8, depois 6 perguntas
  Então o código e o QR não mudam e os 30 continuam conectados
  E, ao iniciar, a sessão roda com as 6 perguntas da última importação, na ordem da planilha

Cenário: embaralhamento configurado no quiz
  Dado o quiz da sala com "Embaralhar perguntas" e "Embaralhar alternativas" ligados
  Quando importo 6 perguntas
  Então a sessão roda as 6 perguntas embaralhadas, com as alternativas embaralhadas, como em reset()
  E quiz.questions guarda a ordem da planilha (para Reiniciar e para a cópia de segurança)

Cenário: tudo ou nada
  Dado uma planilha com 11 linhas válidas e 1 linha com erro
  Quando envio a planilha
  Então a resposta é 400 com a lista de erros com linha e coluna (X01) e previous = 10
  E a sessão continua com as 10 perguntas anteriores, sem nenhuma mudança

Cenário: aba Configurações é ignorada (D6)
  Dado uma planilha válida com a aba Configurações preenchida (ex.: Pontuação por tempo = Sim)
  Quando envio a planilha
  Então as configurações da sessão não mudam
  E os avisos trazem "Configurações da planilha ignoradas: a sessão já está aberta."

Cenário: importação bloqueada depois de iniciar (D1)
  Dado que a 1ª pergunta já foi aberta
  Quando envio uma planilha válida
  Então a resposta é 409 com "O quiz já começou. Não é possível trocar as perguntas."
  E nada muda na sessão
  E o mesmo vale nas fases reveal, leaderboard e ended

Cenário: depois de Reiniciar, a importação volta a ser aceita (PR-10)
  Dado uma sessão encerrada que foi reiniciada e voltou à fase lobby
  Quando envio uma planilha válida
  Então a resposta é 200 e as perguntas são trocadas

Esquema do Cenário: arquivo recusado (nada é trocado)
  Quando envio <arquivo>
  Então a resposta é <status> com "<mensagem>"
  E o servidor continua de pé e a sessão não muda
  Exemplos:
    | arquivo                       | status | mensagem                                                                                                                                 |
    | um .xls                       | 415    | Salve como Excel (.xlsx) e envie de novo. No Google Planilhas: Arquivo › Fazer download › Microsoft Excel (.xlsx).                        |
    | um .csv                       | 415    | Salve como Excel (.xlsx) e envie de novo. No Google Planilhas: Arquivo › Fazer download › Microsoft Excel (.xlsx).                        |
    | um .ods                       | 415    | Salve como Excel (.xlsx) e envie de novo. No Google Planilhas: Arquivo › Fazer download › Microsoft Excel (.xlsx).                        |
    | um .xlsx de 1,2 MB            | 413    | A planilha passa de 1 MB. Apague abas, imagens ou linhas que não são usadas e envie de novo.                                             |
    | um .xlsx corrompido ou vazio  | 400    | Não foi possível ler esta planilha. Salve no Excel (Ctrl+S), feche o arquivo e envie de novo.                                           |

Cenário: sem token
  Quando envio a planilha sem token ou com token inválido
  Então a resposta é 401 e nada é lido nem trocado

Cenário: sala inexistente
  Quando envio a planilha para um código que não existe no servidor
  Então a resposta é 404 e nenhuma sessão nova é criada

Cenário: nada é gravado em disco
  Então a planilha é lida só em memória e nenhum arquivo novo aparece no servidor depois da importação
```
- O formato é reconhecido pelo conteúdo (assinatura ZIP do `.xlsx`) e não só pela extensão ou pelo `Content-Type`. Os códigos 413/415 são sugestão; o que importa para o usuário é a mensagem.
- A cópia imediata para o telão faz parte do mesmo método de troca, mas é critério de X05.
- O telão recebe o novo total pelo `pushHost` (X03 e X13). O celular recebe `quiz.total` no estado, mas não mostra o total no lobby (conferido em `play-ui.js`). Nada muda para o público.

---

## X05 Restauração: cópia com 0 perguntas no lobby e cópia imediata após importar — M (Must)
*Como apresentador no Render Free, quero que a sala volte com as perguntas importadas se o servidor reiniciar, para não perder a sala nem a última importação na frente do público.*

Código: `session.js:557-576` (`sanitizeSnapshot`, que recusa 0 perguntas na linha 569 e força o `lobby` na linha 574), `applySnapshot`, `SessionManager.restore`, `server.js:273` (`host:snapshot` imediato) e `host.js:71` (`LiveStore.saveSnap`) / `host.js:105` (`restoreSession`). Referências: Escopo §1.4 (lacunas 1 e 2) e §4.1-5.

```gherkin
Cenário: cópia com 0 perguntas aceita no lobby (lacuna 1)
  Dado uma cópia de segurança com fase lobby e 0 perguntas
  Quando ela passa por sanitizeSnapshot
  Então é aceita
  E a restauração devolve a sala com o mesmo código, os mesmos participantes e 0 perguntas

Esquema do Cenário: cópia com 0 perguntas fora do lobby continua recusada
  Dado uma cópia com fase <fase> e 0 perguntas
  Quando ela passa por sanitizeSnapshot
  Então é recusada com "Cópia da sessão inválida (perguntas)."
  Exemplos:
    | fase        |
    | question    |
    | reveal      |
    | leaderboard |
    | ended       |

Cenário: a decisão usa a fase original da cópia
  Dado uma cópia com fase question, índice 0 e 0 perguntas
  Então ela é recusada, mesmo que a correção da linha 574 fosse trocar a fase para lobby

Cenário: perguntas com menos de 2 alternativas continuam recusadas
  Dado uma cópia no lobby com 1 pergunta de 1 alternativa
  Então ela é recusada, como na 3.2.0

Cenário: cópia imediata após importar (lacuna 2)
  Dado o telão aberto na sala ABC123 com 0 perguntas
  Quando importo 6 perguntas pelo Painel
  Então o telão recebe host:snapshot com as 6 perguntas logo após a troca, sem esperar outra mudança de estado
  E a cópia guardada no navegador do telão (LiveStore) passa a ter as 6 perguntas

Cenário: reinício logo depois da importação
  Dado que importei 6 perguntas na sala ABC123, que tinha 10
  Quando o servidor reinicia e eu reabro o telão
  Então a sessão volta no lobby, com o mesmo código, os mesmos participantes e as 6 perguntas importadas (não as 10 anteriores)

Cenário: reinício de sala aberta sem perguntas
  Dado a sala aberta com 0 perguntas e 3 participantes
  Quando o servidor reinicia e eu reabro o telão
  Então a sessão volta no lobby com o mesmo código e os 3 participantes
  E o "Iniciar quiz" mostra "Importe as perguntas para iniciar"

Cenário: importação com a sala ainda não restaurada (PR-05)
  Dado que o servidor reiniciou e o telão ainda não restaurou ABC123
  E este navegador tem a cópia de ABC123
  Quando tento importar
  Então o Painel mostra "A sala está sendo restaurada. Abra o telão e tente de novo em alguns segundos."
  E nenhuma sessão nova é criada
```
- Pergunta importada não tem imagem, então `withLocalImages` não perde nada (Escopo §1.4).

---

## X06 Ping do telão a cada 5 min (Render não dorme) — P (Must)
*Como apresentador com a sala de espera parada durante uma reunião longa, quero que o servidor não durma, para que os participantes e as perguntas continuem lá quando eu iniciar.*

Código: `host.js` (timer novo) e `GET /api/version` (`server.js`, já existente e leve). Referências: Escopo §1.4 (lacuna 3) e §4.1-6.

```gherkin
Cenário: validação da hipótese antes de implementar
  Dado o Desenvolvedor testando em produção (Render Free) a sala aberta e parada por 20 min com o telão aberto, sem o ping
  Então ele registra na revisão se o servidor dormiu ou não (log e /api/sessions)
  E só simplifica ou dispensa o ping se houver evidência de que os pings do Socket.IO já mantêm o servidor acordado

Cenário: ping enquanto a sessão não está encerrada
  Dado o telão aberto numa sessão em qualquer fase diferente de ended
  Então a cada 5 min o telão faz uma requisição HTTP leve (ex.: GET /api/version)
  E a requisição não mostra nada no palco nem na barra

Cenário: ping também com a aba em segundo plano
  Dado o telão aberto numa aba que não está visível
  Então o ping continua sendo enviado (o navegador pode atrasar o timer, mas não deve parar)

Cenário: para ao encerrar
  Quando a sessão chega à fase ended
  Então o ping para

Cenário: falha no ping não incomoda
  Dado que o ping falhou por falta de rede
  Então nenhum toast nem erro aparece no telão, e o próximo ping acontece normalmente

Cenário: homologação em produção
  Dado a sala de espera aberta e parada por 30 min em produção, com o telão aberto
  Então o log não mostra reinício
  E /api/sessions lista a sessão durante todo o período
```
- **Dúvida técnica (Dev):** navegadores reduzem timers em abas ocultas (até 1 vez por minuto). Com intervalo de 5 min, isso não deve atrapalhar, mas o QA precisa confirmar com o telão em segundo plano.

---

## X07 Painel: linha da sessão no lobby com "Importar perguntas (planilha)" — M (Must)
*Como apresentador, quero importar a planilha direto na linha da sala em Sessões ao vivo, vendo quantas perguntas ela tem e até quando vale, para fazer tudo em 3 cliques sem sair do Painel.*

Código: `server.js:136-141` (`GET /api/sessions`, que ganha o total de perguntas), `admin.html:101-119` (`liveRow`), `admin.html:32` (`#liveList`), `admin.html:241` (refresh de 10 s). Referências: CX §1.4, §1.5 e §1.8.

```gherkin
Cenário: /api/sessions informa o total de perguntas
  Quando faço GET /api/sessions com token
  Então cada sessão traz o número de perguntas (campo questions, PR-02), além dos campos atuais

Cenário: linha na sala de espera
  Dado a sala ABC123 no lobby com 12 perguntas e 37 participantes, válida até 08/12 às 18:40
  Então a linha mostra os selos "Sala de espera" e "12 perguntas" (badge ok)
  E abaixo, em texto pequeno e esmaecido, "Vale até 08/12 às 18:40"
  E os botões "Importar perguntas (planilha)" (primário) e "Abrir telão"
  E o botão de importar tem aria-label "Importar perguntas (planilha) na sala ABC123"

Esquema do Cenário: selo de perguntas
  Dado a sala no lobby com <n> perguntas
  Então o selo é "<selo>"
  Exemplos:
    | n  | selo                     |
    | 0  | Sem perguntas (badge warn) |
    | 1  | 1 pergunta (badge ok)    |
    | 12 | 12 perguntas (badge ok)  |

Cenário: "Abrir painel" vira "Abrir telão"
  Então o link para /host/{código} se chama "Abrir telão" em todas as fases

Cenário: input de arquivo fora da tabela (PR-04)
  Então existe um único input #sheetFile (accept .xlsx e o tipo do Excel), oculto e fora de #liveList
  E o botão da linha guarda o código em data-import e abre o seletor de arquivo
  Dado o seletor de arquivo aberto há mais de 10 s (a tabela foi recriada nesse meio-tempo)
  Quando escolho o arquivo
  Então a importação vai para a sala certa e não se perde

Cenário: envio começa ao escolher o arquivo
  Quando clico em "Importar perguntas (planilha)" e escolho o arquivo
  Então o envio começa sem outro botão e sem diálogo de confirmação
  E o total é de 3 cliques (Importar, arquivo, Abrir)

Cenário: estado "enviando"
  Durante o envio
  Então o botão da linha fica desabilitado com "Lendo planilha…", inclusive depois de um refresh da tabela
  E o painel de resultado (X08) mostra "Lendo {nome do arquivo}…"
  Quando o envio passa de 15 s
  Então o painel mostra "Ainda lendo… O servidor pode estar acordando. Não feche esta página."

Cenário: depois que o quiz começa
  Dado a sala ABC123 já fora do lobby
  Então a linha volta ao formato da 3.2.0: sem o botão de importar e sem o selo de perguntas
  E "Abrir telão" volta a ser o primário

Cenário: linha interrompida não tem importação
  Dado a sala na lista como "Interrompida" (servidor reiniciado)
  Então a linha não mostra o botão de importar, só "Abrir telão para restaurar" e "Descartar"
```

---

## X08 Painel: resultado da importação (sucesso e erro) — M (Must)
*Como apresentador, quero ver logo depois de importar quantas perguntas entraram, as primeiras para conferir e os avisos ou erros com linha e coluna, para ter certeza do que vai rodar antes de iniciar.*

Código: painel novo `#importPanel` em `admin.html`, abaixo da tabela de Sessões ao vivo e **fora** de `#liveList` (PR-04). Usa a resposta da rota de X04. Referências: CX §1.6, §1.7, §1.8 e §3.

```gherkin
Cenário: sucesso, substituindo perguntas anteriores
  Dado a sala ABC123 com 10 perguntas e 37 participantes
  Quando importo 12 perguntas do arquivo "reuniao.xlsx" às 14:32
  Então o painel (role="status", aria-live="polite") mostra "✓ 12 perguntas importadas na sala ABC 123 (substituem as 10 anteriores). Os 37 participantes na sala continuam."
  E "reuniao.xlsx · às 14:32" em texto pequeno
  E "Confira as primeiras:" com as 3 primeiras perguntas no formato "{texto} · correta: B · 20 s · 1000 pts"
  E "corretas: A e C" quando há mais de uma correta
  E a frase final "Achou um erro? Corrija no Excel, salve (Ctrl+S) e importe de novo: vale a última. Confira o total no telão antes de iniciar."
  E um ✕ com aria-label "Fechar resultado da importação"

Esquema do Cenário: variações da 1ª linha
  Dado <situação>
  Então a 1ª linha é "<texto>"
  Exemplos:
    | situação                       | texto                                                                                         |
    | 0 perguntas antes, 37 na sala  | ✓ 12 perguntas importadas na sala ABC 123. Os 37 participantes na sala continuam.             |
    | 1 pergunta importada           | ✓ 1 pergunta importada… (singular em todo o texto)                                            |
    | ninguém na sala                | … A sala continua aberta com o mesmo código e QR Code.                                        |

Cenário: embaralhar perguntas ligado
  Dado o quiz da sala com "Embaralhar perguntas" ligado
  Então os avisos trazem "As perguntas serão embaralhadas ao iniciar (configuração do quiz)."
  E a conferência mostra as 3 primeiras na ordem da planilha

Cenário: pergunta longa na conferência
  Dado uma pergunta com 150 caracteres
  Então a conferência mostra os 90 primeiros caracteres seguidos de "…"

Cenário: avisos
  Dado 2 avisos
  Então aparece "Avisos (2):" com os 2 textos
  Dado 0 avisos
  Então o bloco de avisos não aparece
  Dado 8 avisos
  Então aparecem 5 e o link "Ver todos os 8 avisos", que mostra os outros

Cenário: erro, nada foi trocado
  Dado a sala com 10 perguntas
  Quando importo uma planilha com 3 erros
  Então o painel (role="alert", borda e título em --danger-ink) mostra "✕ Nada foi trocado. A planilha tem 3 erros:"
  E os erros vêm numa lista <ol>, ordenada por linha, no formato "Linha {n}, coluna {letra} ({cabeçalho}): {mensagem}."
  E depois "A sala continua com as 10 perguntas anteriores. Corrija no Excel, salve (Ctrl+S) e importe de novo."
  E o botão "Importar de novo", que reabre o seletor para a mesma sala
  E o foco vai para o título do erro

Cenário: erro numa sala sem perguntas
  Dado a sala com 0 perguntas
  Quando a importação falha
  Então o texto é "A sala continua sem perguntas."

Cenário: muitos erros
  Dado 27 erros
  Então aparecem os 20 primeiros e "… e mais 7 erros. Corrija estes e importe de novo para ver o resto."

Esquema do Cenário: erros de arquivo, sessão e rede (CX §3.1)
  Dado <situação>
  Então o painel de erro mostra "<mensagem>"
  Exemplos:
    | situação                                  | mensagem                                                                                                     |
    | 409 (o quiz começou entre clique e envio) | O quiz já começou. Não é possível trocar as perguntas.                                                       |
    | 404 com cópia neste navegador             | A sala está sendo restaurada. Abra o telão e tente de novo em alguns segundos.                               |
    | 404 sem cópia neste navegador             | A sala ABC123 não existe mais no servidor. Abra uma sala nova em Meus quizzes.                               |
    | sem rede ou sem resposta                  | Não foi possível falar com o servidor. Confira a internet e tente de novo. As perguntas da sala não mudaram. |
  E 401 leva ao fluxo de login atual, sem texto novo

Cenário: o painel sobrevive ao refresh
  Dado o painel de resultado aberto
  Quando a tabela de Sessões ao vivo é recriada (10 s)
  Então o painel continua visível, com o mesmo conteúdo e sem perder o foco

Cenário: o quiz começa com o painel aberto
  Dado o painel de resultado aberto para ABC123
  Quando a sala sai do lobby (percebido no refresh)
  Então o painel troca para o texto neutro, sem botão: "O quiz da sala ABC 123 começou com 12 perguntas. A partir de agora, elas não podem mais ser trocadas."
```
- "ABC 123" com espaço segue a formatação de código já usada no telão (`fmtCode`). Na mensagem de sala inexistente, o código aparece como a CX escreveu; o Dev usa o mesmo formatador nas duas para não haver diferença.

---

## X09 Modelo de planilha para baixar — M (Must)
*Como apresentador, quero baixar um Excel pronto com exemplos e instruções, para escrever as perguntas no formato certo sem ler manual.*

Código: rota nova autenticada no servidor (gera o `.xlsx` com `exceljs`, no mesmo estilo de `export.js`) e botão em `admin.html:36-39`. Referências: Escopo §2.3 e CX §1.1 e §4.

```gherkin
Cenário: botão na barra de Meus quizzes
  Então a barra mostra, da esquerda para a direita, "⬇ Modelo de planilha", "⬇ Backup", "⬆ Restaurar backup" e "+ Novo quiz"
  E o title do primeiro é "Baixa um Excel pronto para escrever as perguntas"
  Quando clico em "⬇ Modelo de planilha"
  Então baixo modelo-quiz-ao-vivo.xlsx (download com o token no cabeçalho, nunca na URL)

Cenário: abas e ordem
  Então o arquivo tem as abas Perguntas, Como usar e Configurações, nessa ordem
  E abre com a aba Perguntas selecionada

Cenário: aba Perguntas
  Então a linha 1 tem Pergunta, A, B, C, D, E, F, Correta, Tempo e Pontos
  E está congelada, em negrito, com altura 24, fundo #E8EAF6 nas obrigatórias (Pergunta, A, B, Correta) e #F3F4F6 nas opcionais
  E as larguras são A = 60, B a G = 24 e H a J = 11, com quebra de texto em A a G
  E as linhas 2 e 3 trazem os exemplos da CX §4.1 (Correta "B" e "A,C"), com Tempo e Pontos vazios
  E as notas de célula de A1, B1, H1, I1 e J1 têm os textos da CX §4.1
  E não há validação de dados, fórmula nem célula mesclada

Cenário: aba Como usar
  Então a coluna A tem largura 110, quebra de texto e a linha 1 em negrito
  E as linhas 1 a 7 e 9 têm exatamente os textos da CX §4.2

Cenário: aba Configurações
  Então as colunas são Campo, Valor e Opções (larguras 32, 16 e 40), com a linha 1 em negrito e congelada
  E as 11 linhas e os padrões são os da CX §4.3
  E a nota de A1 é "Esta aba só vale ao criar um quiz pela planilha. Ao importar numa sala já aberta, ela é ignorada."

Cenário: modelo importado sem mudança
  Dado o modelo baixado e não alterado
  Quando eu o importo numa sala no lobby
  Então entram 2 perguntas: a 1ª com a correta B e a 2ª com A e C (várias respostas), ambas com 20 s e 1000 pontos
  E o único aviso é "Configurações da planilha ignoradas: a sessão já está aberta."

Cenário: sem token
  Quando peço o modelo sem token
  Então a resposta é 401
```

---

## X10 "⬆ Importar" vira "⬆ Restaurar backup" e avisa sobre .xlsx — P (Must)
*Como apresentador com o Excel na mão, quero que o botão de backup não se pareça com a importação de perguntas, para não receber um erro de JSON sem entender por quê.*

Código: `admin.html:38` (label com `#importFile`) e `admin.html:183-200` (leitura do backup). Referência: CX §1.1.

```gherkin
Cenário: novo nome
  Então o botão que hoje se chama "⬆ Importar" passa a se chamar "⬆ Restaurar backup"
  E o title é "Restaura quizzes de um arquivo de backup (.json)"
  E o comportamento com um backup .json não muda

Cenário: .xlsx escolhido por engano
  Quando escolho um arquivo .xlsx em "⬆ Restaurar backup"
  Então aparece o toast de erro "Este botão restaura backups (.json). Para trazer perguntas do Excel, abra a sala e use Importar perguntas (planilha) em Sessões ao vivo."
  E nenhum quiz é criado nem alterado

Cenário: outro arquivo inválido
  Quando escolho um .json inválido
  Então continua aparecendo "Arquivo de backup inválido.", como na 3.2.0
```
- O `.xlsx` é reconhecido pela extensão ou pelo tipo do arquivo, antes de tentar `JSON.parse`.

---

## X11 Ajuda "Como montar o quiz pela planilha" no Painel — P (Must)
*Como apresentador que vai usar a planilha pela primeira vez, quero um passo a passo curto no Painel, para não errar a ordem (abrir a sala no dia, deixar o telão aberto, salvar antes de enviar).*

Código: `admin.html:41` (abaixo de "Os quizzes ficam salvos neste navegador"). Referências: CX §1.3 e Escopo §1.3 e §6 (a ajuda é a mitigação de 3 riscos).

```gherkin
Cenário: ajuda fechada por padrão
  Então abaixo da linha "Os quizzes ficam salvos neste navegador…" há um <details> fechado
  E o resumo é "Como montar o quiz pela planilha durante a reunião"

Cenário: conteúdo
  Quando abro a ajuda
  Então vejo os 6 passos da CX §1.3, com os textos exatos
  E o passo 1 diz que a sala vale por 24 h a partir de quando é aberta
  E o passo 4 diz para salvar (Ctrl+S) e esperar a sincronização do OneDrive

Cenário: teclado
  Então a ajuda abre e fecha com Enter ou Espaço e tem foco visível
```
- **Atenção:** o texto do passo 6 depende da dúvida D-01. Hoje "↻ Reiniciar sessão" só existe no telão com a sessão **encerrada** (`host.js:296`). Durante uma pergunta, é preciso antes usar "■ Encerrar quiz".

---

## X12 Perguntas importadas gravadas no quiz local — M (Should)
*Como apresentador, quero que as perguntas importadas fiquem também no quiz salvo no navegador, para que o histórico, o Backup e o "Iniciar de novo" usem as mesmas perguntas que rodaram.*

Código: `common.js:240` (`LiveStore.claim(code, quizId)`, que liga a sala ao quiz local) e `QuizStore.save`. Usa `questions` da resposta de X04. Referência: Escopo D7.

```gherkin
Cenário: substitui as perguntas do quiz local
  Dado a sala ABC123 aberta neste navegador a partir do quiz "Reunião de dezembro"
  Quando importo 12 perguntas com sucesso
  Então o quiz "Reunião de dezembro" em Meus quizzes passa a ter as mesmas 12 perguntas, na ordem da planilha
  E com os mesmos ids de pergunta da sessão
  E título, marca e configurações do quiz local não mudam
  E o cartão mostra "12 perguntas" e o selo "Pronto"

Cenário: importação com erro não mexe no quiz local
  Quando a importação falha
  Então o quiz local continua como estava

Cenário: sala aberta em outro navegador
  Dado que este navegador não tem o vínculo da sala ABC123 com um quiz local
  Quando importo com sucesso
  Então a sala recebe as perguntas normalmente
  E nenhum quiz local é alterado (ver dúvida D-02 sobre o aviso)

Cenário: falta de espaço no navegador
  Dado o armazenamento do navegador cheio
  Quando importo com sucesso
  Então a sala recebe as perguntas
  E o Painel avisa que o quiz local não foi atualizado, sem dizer que a importação falhou
```

---

## X13 Contador "Perguntas: n" na barra do telão — P (Should)
*Como apresentador, quero ver no telão quantas perguntas a sala tem antes de iniciar, para conferir que a última importação entrou.*

Código: `host.js:281` (`#stat`) e `session.js:362` (`quiz.total`). Referência: CX §2.1.

```gherkin
Cenário: texto na sala de espera
  Dado o telão no lobby com 12 perguntas, 30 conectados e 37 inscritos
  Então a barra mostra "Perguntas: 12 · 30 conectados · 37 inscritos"

Cenário: 0 perguntas em destaque
  Dado o lobby com 0 perguntas
  Então "Perguntas: 0" aparece em negrito na cor de aviso (--warning), com contraste de pelo menos 4,5:1 sobre --bar-bg

Cenário: número pisca ao mudar
  Quando uma importação muda o total de 10 para 12
  Então o número pisca uma vez por 1 s
  E com prefers-reduced-motion não pisca
  E nenhum toast aparece no telão

Cenário: outras fases
  Dado o telão fora do lobby
  Então a barra mostra o texto atual da 3.2.0

Cenário: oculta com H
  Quando aperto H
  Então a barra, com o contador, some como hoje
```

---

## X14 "⬆ Criar quiz pela planilha" com a aba Configurações — M (Could)
*Como apresentador que já tem as perguntas prontas antes da reunião, quero criar um quiz novo direto da planilha, para não digitar tudo no editor.*

Código: botão novo na barra de Meus quizzes, leitor de X01 e leitura da aba Configurações. Referências: Escopo §2.2 e §3, item 9.

```gherkin
Cenário: cria um quiz novo
  Quando uso "⬆ Criar quiz pela planilha" com uma planilha válida de 8 perguntas
  Então um quiz novo aparece em Meus quizzes com as 8 perguntas
  E nenhum quiz existente é alterado

Cenário: aba Configurações lida só pelas colunas Campo e Valor (PR-07)
  Dado a aba Configurações do modelo, com a coluna Opções preenchida com a ajuda
  E Valor "Sim" em "Pontuação por tempo" e "No final" em "Classificação"
  Então o quiz é criado com pontuação por tempo ligada e classificação no final
  E o texto da coluna Opções nunca é lido como valor nem gera aviso

Esquema do Cenário: valores Sim/Não
  Dado "Embaralhar perguntas" com Valor "<valor>"
  Então a configuração fica <resultado>
  Exemplos:
    | valor | resultado |
    | Sim   | ligada    |
    | S     | ligada    |
    | X     | ligada    |
    | true  | ligada    |
    | Não   | desligada |
    | N     | desligada |
    | vazio | desligada |
    | false | desligada |

Cenário: campo desconhecido e valor inválido
  Dado o campo "Cor do fundo" e "Tamanho do ranking" = 7
  Então o campo desconhecido é ignorado
  E o tamanho do ranking volta ao padrão 5, com aviso

Cenário: título vazio
  Dado Título vazio e o arquivo "reuniao-dez.xlsx"
  Então o quiz se chama "reuniao-dez"

Cenário: sem aba Configurações
  Então o quiz é criado com os padrões do Escopo §2.2

Cenário: erros nas perguntas
  Dado uma linha com erro
  Então nenhum quiz é criado e aparecem os mesmos erros de X01
```
- Pode ficar fora da 3.3.0 sem bloquear a publicação. Se entrar, os textos de tela precisam da CX (ver D-05).

---

## X15 Versão 3.3.0 e regressão — P (Must)
*Como investidor, quero a 3.3.0 publicada sem perder nada do que já funcionava, para usar a planilha na próxima reunião com segurança.*

Código: `package.json:3`, `/api/version` e o teste H10 de `server.test.js`.

```gherkin
Cenário: versão
  Então package.json = 3.3.0
  E /api/version responde { "version": "3.3.0" } depois do deploy
  E a versão não é escrita à mão em nenhum arquivo do cliente (regra do H10)

Cenário: quiz da 3.2.0 roda igual
  Dado um quiz criado no editor, com perguntas e imagens
  Quando abro a sala e rodo até o fim, sem importar nada
  Então o fluxo, a pontuação, o ranking, a restauração e a exportação funcionam como na 3.2.0

Cenário: regressão automatizada
  Então npm test passa
  E o E2E com reinício e o loadtest de 250 terminam com 0 erros
  E nenhuma dependência nova foi adicionada ao package.json
```

---

## Critérios de homologação (bloqueiam a publicação), conforme Escopo §4.1

| # | Critério | Histórias |
|---|---|---|
| 1 | Quiz só com título abre a sala; "Iniciar" desabilitado com a mensagem; `next` forçado com 0 perguntas é ignorado | X02, X03 |
| 2 | 30 participantes; 3 importações (5, 8, 6); código, QR e conexões mantidos; inicia com as 6 | X04, X07 |
| 3 | Linha errada não troca nada; mensagens com linha e coluna; formatos de Correta aceitos | X01, X04, X08 |
| 4 | Importação recusada (409) após a 1ª pergunta; botão some do cartão | X04, X07 |
| 5 | Restauração com as perguntas importadas; sala com 0 perguntas também volta | X05 |
| 6 | Render: 30 min de sala parada sem dormir | X06 |
| 7 | Modelo importado sem mudança: 2 perguntas (B; A e C), 20 s e 1000 pontos | X09 |
| 8 | `.xls`, `.csv`, mais de 1 MB e `.xlsx` corrompido recusados com mensagem clara; 401 sem token | X01, X04 |
| 9 | Regressão: quiz da 3.2.0 igual; `npm test`, loadtest 250 com 0 erros; `/api/version` = 3.3.0 | X15 |

## Verificação do investidor (pós-publicação; não bloqueia), conforme Escopo §4.3
Em 20 min, com 2 celulares:
1. Criar um quiz só com título e abrir a sala.
2. Entrar com os 2 celulares.
3. Baixar o modelo, escrever 3 perguntas e importar.
4. Corrigir uma pergunta e importar de novo.
5. Iniciar e conferir que entrou a última versão e que os 2 celulares continuam na sala.
6. Tentar importar depois de iniciado: o sistema recusa.

Também valida a hipótese do Excel aberto e do OneDrive "sob demanda" (Escopo §6).

## Homologação 3.3.0 (PM, 08/12/2026): **APROVADA para publicar**
**Evidências:**
- `npm test` 128/128;
- loadtest de 250 participantes com 0 erros;
- 30 participantes, 3 importações seguidas, mesmo código e 0 quedas;
- E2E de reinício restaurando as perguntas importadas e a sala com 0 perguntas;
- `.xlsx` real do Excel lido corretamente;
- fluxo do /admin e do telão conforme a CX.

Os 4 bugs encontrados pelo QA foram corrigidos e retestados. Nenhum bloqueante aberto.

**Pendências registradas (baixas, não bloqueiam):**
- **P-01. XML com prefixo de namespace é recusado.** Nenhum dos geradores comuns (Excel, Google, LibreOffice) produz esse formato. Só se houver relato real.
- **P-02. Restauração com "embaralhar" ligado mantém a ordem já embaralhada.** O comportamento é anterior à 3.3.0 e é aceito.
- **P-03. Duas importações simultâneas na mesma sala: vale a que termina por último.** É coerente com "vale a última". Sem ação.

**A validar em produção** (o PM confere; falha vira uma 3.3.x):
- **V-01. Critério 6:** sala de espera parada por 30 min no Render, com o telão aberto, sem o servidor dormir (log sem reinício).
- **V-02. X12 com o armazenamento do navegador cheio:** a importação na sessão funciona e o aviso de falta de espaço aparece.
- **V-03. Hipótese do Escopo §6:** importar com o Excel aberto e com arquivo do OneDrive "sob demanda" (verificação do investidor).

## Decisões do PM (08/12/2026), que substituem as dúvidas abaixo
- **D-01 decidida: sim, é desejado.** Reiniciar leva a sessão de volta ao `lobby` e reabre a importação. Esse é o caminho oficial de correção depois de iniciar (PR-10 confirmado).
  - **Não** entra botão de reiniciar durante as perguntas. O caminho é **"■ Encerrar quiz" → "↻ Reiniciar sessão"**, com o diálogo atual de salvar o resultado (`host.js:408-423`).
  - O texto do passo 6 da ajuda foi ajustado pelo PM em `docs/cx-planilha.md` §1.3. X11 usa o texto novo.
- **D-02 decidida: sim, o painel avisa.**
  - Quando a importação dá certo, mas o quiz da sala não existe neste navegador (X12 não grava nada), o resumo de sucesso ganha **uma linha** de aviso: "Este navegador não tem o quiz desta sala: as perguntas valem para esta sessão, mas não foram salvas no quiz."
  - Não bloqueia nem pede confirmação. O texto foi registrado em `docs/cx-planilha.md` §3.3. Critério de X12: a linha aparece só nesse caso.
- **D-03 decidida: o limite sobe para 20 colunas** (o custo é desprezível; continuam 201 linhas e 1 MB).
  - As colunas conhecidas são procuradas pelo cabeçalho dentro das 20 primeiras.
  - Uma coluna extra antes das obrigatórias não empurra mais Pontos para fora.
  - O aviso "Coluna {X} ignorada" vale para cabeçalhos desconhecidos dentro das 20 colunas. Colunas depois da 20ª são ignoradas **sem aviso**.
  - Cabeçalho conhecido repetido gera erro de arquivo: "A coluna \"{nome}\" aparece duas vezes na linha 1."
  - PR-06 e Escopo §2.4 foram atualizados para 20 colunas.
- **D-05 decidida: X14 sai da 3.3.0** e fica para uma 3.3.x ou 3.4, se o investidor pedir. Sem X14, a CX não precisa dos textos e a aba Configurações do modelo continua só como ajuda: ela é ignorada na importação, com o aviso já previsto (D6).
- **D-06 e D-07:** ficam com o Desenvolvedor, como o PO propôs. Recomendação do PM para a D-07: usar `fmtCode` em todos os textos.

## Dúvidas em aberto e dependências (histórico; ver decisões acima)
- **D-01 (PM e CX), Reiniciar:**
  - Pela regra D1, depois de "Reiniciar" a sessão volta ao `lobby` e a importação é liberada de novo (PR-10). O PO assumiu que isso é desejado, porque é o caminho de correção citado no Escopo §6. **PM confirma.**
  - O passo 6 da ajuda (CX §1.3) manda usar "↻ Reiniciar sessão", mas esse botão só aparece com a sessão encerrada (`host.js:296`). No lobby ele se chama "↻ Reiniciar", e durante as perguntas não existe. **CX ajusta o texto** (ex.: "use ■ Encerrar quiz e depois ↻ Reiniciar sessão") ou o PM decide incluir o botão durante as perguntas, o que hoje está fora do escopo.
- **D-02 (PM e CX), D7 com a sala aberta em outro navegador:** o PO assumiu que a importação funciona e nenhum quiz local é alterado (X12). Falta decidir se o painel de resultado mostra uma linha explicando isso. Se sim, a CX define o texto.
- **D-03 (PM), 10 colunas e "Coluna K ignorada":**
  - O Escopo §2.4 limita a leitura a 10 colunas. A CX §3.3 cita um aviso para a "coluna K", que é a 11ª, e as colunas podem estar fora da ordem do modelo.
  - Com o limite, uma coluna extra antes das obrigatórias empurra a coluna Pontos para fora da leitura, e ela é tratada como ausente.
  - O PO seguiu o Escopo (10 colunas, PR-06). **PM decide** se o limite sobe (ex.: 20 colunas) ou se fica como está.
- **D-04 (Dev), hipótese do ping:** validar com evidência antes de implementar X06 (Escopo §1.4, lacuna 3). Confirmar também o comportamento com o telão em aba oculta.
- **D-05 (CX), X14 (Could):** faltam os textos do botão "⬆ Criar quiz pela planilha", do sucesso, dos avisos da aba Configurações e da posição do botão na barra. Isso só bloqueia X14.
- **D-06 (Dev), nomes técnicos:** nome final da rota de importação, da rota do modelo e do campo de total em `/api/sessions` (PR-02).
- **D-07 (Dev), formato do código nas mensagens:** usar `fmtCode` ("ABC 123") em todos os textos do painel para manter a consistência (X08).
- **Dependências:**
  - X04 depende de X01 e de X02, porque a sala precisa existir com 0 perguntas.
  - X05 precisa do método de troca de X04.
  - X07 e X08 precisam da rota de X04 e do campo novo em `/api/sessions`.
  - X09 precisa do leitor de X01 para o critério de reimportação.
