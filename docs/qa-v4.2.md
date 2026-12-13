# QA da versão 4.2.0: "Celular com o tema do telão + pergunta no celular"

**Autor:** QA · **Data:** 13/12/2026 · **Base:** working tree não commitado sobre a 4.1.0 (commit 2d94026). `git status`: 26 arquivos modificados e 1 novo (`v42.test.js`). `archive/` sem alteração.
**Referências:** `docs/backlog-v4.md` (ETAPA 3: C01 a C08, Gherkin, DoD, critérios de homologação, roteiro do investidor) e `docs/cx-proposta-kahiro.html` (seções C e F, coluna do celular).
**Decisões do PM consideradas (não são defeitos):** DC-01 a DC-11 como registradas, e os desvios aceitos (mensagem da pergunta +28%, anúncio do resultado pelo anunciador fixo, acertos contam perguntas realizadas).

## Status geral: APROVADO COM RESSALVAS

A segurança do payload passou em todas as situações testadas: nenhum estado do celular levou gabarito antes da revelação, lista de outros participantes, nomes de outras pessoas, tokens, imagem de fundo ou escala. Com a opção C03 desligada, nenhum texto ou imagem da pergunta chegou ao celular. Com a pontuação individual desligada, nenhum ponto chegou ao celular. O telão continua sem gabarito e sem votos parciais durante a pergunta. Isso foi conferido também depois de reconexão, de reinício do servidor com restauração e no loadtest de 250. Os loadtests terminaram com 0 erros, e a latência não piorou em relação à 4.1.0.

Não há defeito bloqueante. Ficam **3 defeitos médios** e **3 baixos**:
- M1: perda do logo e da marca guardada ao salvar um quiz antigo com a capa desligada;
- M2: em "Minha cor" no limite, o texto das pílulas e caixas translúcidas fica abaixo de 4,5:1;
- M3: a pontuação revela o acerto quando "Mostrar a resposta correta" está desligada (decisão do PM).

Recomendo corrigir M1 e M2 antes de publicar. Ambas são correções pequenas.

## 1. Testes executados

| Comando | Resultado |
|---|---|
| `npm test` | **194/194 passaram**, 0 falhas, ~40 s (inclui `v42.test.js`) |
| `node loadtest.js http://localhost:3421 250 <senha>` (4.2; 1 telão + 2 controles; Noite + logo + Montserrat; C03 ligada; Top 10), 2 rodadas | 250/250 entradas (join p50 = 1, p95 = 2, máx. = 6 ms). 1.250 respostas: p95 = 1 e p99 = 2 ms na rodada 1; p95 = 3 e p99 = 3 ms na rodada 2. Telão: 184 estados, **0 com gabarito ou votos parciais**. Controles: **0 comandos aplicados duas vezes**. Celular: `{"bgImage":0,"noBrand":0,"answerKey":0,"leaderboard":0,"texts":0}`. **Nenhum erro** |
| Mesma carga com `--sem-pergunta` (C03 desligada) | join p95 = 3 ms; respostas p95 = 3, p99 = 3 ms; `texts: 0`. **Nenhum erro** |
| Mesma carga com `--ranking-todos` | join p95 = 2 ms; respostas p95 = 3, p99 = 3 ms. **Nenhum erro** |
| Base 4.1.0 (`git archive 2d94026`, mesma máquina, porta 3420, `--base-41`), 3 rodadas | respostas: p95 = 1 e p99 = 1; p95 = 2 e p99 = 3; p95 = 3 e p99 = 3 (com "Todos"). **Nenhum erro**. A 4.2 fica na mesma faixa (0 a 2 ms, dentro do ruído de medida): critério de ±10% atendido |
| Sondagem de payload (script do QA com socket.io-client; cenários A e B, 37 estados do celular cada) | Ver §2. **Todos OK** |
| Restauração (servidor 4.2 reiniciado + `POST /api/sessions/restore`) com cópia 4.2 em revelação, cópia 4.2 em classificação e cópia gerada pela 4.1.0 | 200 `restored: true` nas 3. Sem vazamentos depois da restauração. A posição anterior sobreviveu (`prevRank` 1/2/2 → enviado na classificação restaurada). A cópia da 4.1 abriu sem erro, sem variação. Ver §2 |
| Bloqueio de contraste no servidor (`POST /api/sessions`, 8 casos) | Ver §3. **OK** |
| E2E no navegador embutido (Chromium), celular em 360×640 | Noite (C03 ligada, 6 alternativas longas), Oceano (C03 desligada, resposta correta desligada), sem tema, telão no QuizHiro, editor e prévia. Ver §4 |

Os servidores locais usaram `ADMIN_PASSWORD` de teste em variável de ambiente: a 4.2 na porta 3421 (log `QuizHiro 4.2.0 rodando em http://localhost:3421`, `/api/version` = `{"version":"4.2.0"}`) e a 4.1.0 na 3420. Os dois processos foram encerrados e as portas conferidas livres. As abas criadas pelo QA foram fechadas, e os quizzes de teste, o token e o nome salvo no navegador embutido foram apagados. Ficaram `quiz_live_C8B7TP` e `quiz_live_W5HFBH`, que já existiam antes.

### Tamanho do estado do participante (bytes do JSON, média por fase)

| Fase | 4.1.0 | 4.2.0 (C03 ligada) | 4.2.0 (C03 desligada) | Critério |
|---|---|---|---|---|
| Sala de espera | 419 | 435 | 435 | — |
| Pergunta | 533 | 684 (+151 B, +28%) | 626 | ≤ +0,5 KB: **OK** (desvio aceito) |
| Revelação | 721 | 783 | 725 | — |
| Classificação (Top 10) | 1.200 | 851 | 793 | menor que a 4.1: **OK** |
| Encerramento (Top 10) | 774 | 520 | 520 | menor: **OK** |
| Classificação ("Todos", 250) | 11.920 | 851 | — | **−93%** |
| Encerramento ("Todos") | 11.703 | 520 | — | **−96%** |

## 2. Segurança do payload (foco do PM)

**Cenário A:** Noite + logo + imagem de fundo + fonte; "Mostrar a resposta correta" **desligada**, "Mostrar pontuação individual" **desligada**, C03 **desligada**, ranking "Todos".
**Cenário B:** tudo ligado.

Em cada cenário houve 3 participantes, 2 perguntas respondidas (certo e errado), pausa/retomada, reconexão de um participante no meio da pergunta (socket novo com o token), revelação, classificação e encerramento no meio da 3ª pergunta.

Em **todos os 37 estados** de cada cenário:
- nenhum `leaderboard`, `participants`, `fullRanking` ou `liveCounts`, nenhum nome de outro participante e nenhum token;
- nenhuma alternativa com `correct`;
- na pergunta, nada de `correctIds`, `counts` nem `result`;
- `reveal` do celular só com `correctIds` (sem contagens);
- tema presente em todas as fases, sem `bgImage` e sem `scale`.

Só no cenário A, também em todos os estados:
- `correctIds: null`, `result.correct: null` e sem acertos no fim;
- sem `me.score`, sem `result.points` e sem `me.next`;
- nenhum texto `SEGREDO_*` e nenhuma `image`. A pergunta vai como `{index,total,lettersOnly,multiple,timeLimit,points,options:[{id}],remainingMs}`.

Telão (12 estados por cenário): **0** com `correctIds`, `liveCounts`, `counts` ou `fullRanking` durante a pergunta, e sem lista de participantes fora da sala de espera.

`/api/sessions/{código}/info`: leva o tema do celular, sem `bgImage`, **também com o quiz encerrado** (C01).

Depois da restauração (servidor reiniciado), os mesmos critérios valeram: 0 vazamentos, C03 desligada preservada (`showQuestionOnPhone: false`) e o tema preservado.

Observação herdada (não é da 4.2): o logo some depois da restauração (`branding.logo: null`). A cópia guarda o logo como `/img/…`, e `extractImages` descarta esse endereço (`session.js:798`). Na 4.1 o efeito era só na sala de espera. Na 4.2 o logo vale no jogo inteiro, então o efeito fica mais visível. Ver os casos sugeridos.

## 3. Contraste, temas e compatibilidade

**Bloqueio no servidor** (`POST /api/sessions`):

| Caso | Resultado |
|---|---|
| Minha cor #D14B00 + branco (4,45:1) | **400** "Corrija o quiz antes de iniciar." + "Aparência: o texto tem contraste de 4,4:1 com o fundo. O mínimo é 4,5:1." |
| Minha cor #767676 + branco (4,54:1) | 200 |
| 3.1 sem `theme`, capa ligada (#1D2A6B, branco) | 200, migra para `custom` |
| 3.1 com fundo branco + imagem escura + texto branco | **400** "…no celular, que usa a cor de fundo, o texto tem 1,0:1. Troque a cor de fundo ou a cor do texto." |
| Capa desligada com cores ilegíveis guardadas | 200, sem tema (`branding: null`) |
| `theme: "noite"` com cores ruins forçadas no JSON | 200, as cores do Noite são impostas |
| Tema desconhecido com cor válida / sem cor | `custom` com a cor / `claro`, sem erro |

**Restauração** de cópia com contraste 1:1 (cópia da 4.1): restaurada sem bloqueio (PC-10). **OK**

**Editor:** o quiz com 4,45:1 mostra "⚠ Aparência: … 4,4:1 …" com "Usar cor sugerida", e "▶ Iniciar sessão" fica `disabled`. Um clique troca o texto para #000000 ("Bom contraste · 4,7:1") e o tema fica em "Minha cor". **OK**

**Temas prontos** (contraste calculado com `contrast.js`):
- texto: Claro 18,0; Noite 17,4; Oceano 9,3; QuizHiro 10,9;
- contorno (DC-03): Claro na C (como na 4.1, com `--opt-border`); Oceano e QuizHiro em A, B, D, E e F, com 4,6 a 5,3:1 do contorno contra o bloco. Visto no celular (Oceano, contorno branco). **OK**

**Compatibilidade:**
- quiz 1.0 (sem `branding`) e quiz com a capa desligada: o editor mostra "Claro" e a sala não tem tema. No celular, sem `data-brand-ink`, fundo #FFFFFF e sem logo. **OK**
- quiz 3.1 com a capa ligada: o editor mostra "Minha cor" (`aria-checked`, `tabindex 0`) com #1D2A6B, Montserrat e logo, "Bom contraste · 13,1:1" e C03 ligada. **OK**
- cópias 4.1 e 4.2 restauradas: **OK**
- a capa desligada **perde o logo ao salvar**: ver M1.

## 4. E2E no celular (360×640)

| Estado | Noite, C03 ligada, 6 alternativas longas | Oceano, C03 desligada, "resposta correta" desligada |
|---|---|---|
| Nome | Fundo do tema, logo grande, cartão branco | — |
| Aguardo | "Você está dentro, Ana QA!", "Procure seu nome no telão", logo, mensagem de abertura | — |
| Pergunta | Logo de 28 px no topo (barra de 34 px, logo não empurra nada). Sem rolagem horizontal. Botões "Alternativa A, …", `aria-pressed`, timer `aria-hidden`. Anúncio "Pergunta 1 de 2. Em quantos países…". `theme-color` #1a1240. Fonte Montserrat. Seleção com contorno branco. "Confirmar resposta" fixo no rodapé | "Leia a pergunta no telão 👀", 6 botões de letra com 88 px de altura e nomes "Alternativa A"… "Alternativa F". Contorno nas alternativas (DC-03) |
| Pausa | Sobreposição escura "Quiz pausado / Aguarde o apresentador". A seleção não confirmada continuou marcada depois da retomada | — |
| Resposta enviada | "Resposta registrada!" + a minha alternativa. Anúncio "Resposta registrada" | Ver B1 |
| Recarregar a página | Voltou no tema, sem reabrir "Confirmar" | — |
| Revelação | "Resposta correta! +898 pontos". Ver B2 (texto espremido) | "Resposta registrada · +946 pontos". Ver M3 e B1 |
| Classificação | "Sua posição 1º de 1 participante · 898 pontos · Você está na liderança!", sem lista | — |
| Encerramento | "Olhe para o telão! 👀", logo, "Você ficou em 1º!", pontos, "✓ 1 de 1 acertos", mensagem de encerramento | — |
| Removido | — | "🚫 Você foi removido da sessão" no fundo Oceano, `role="status"` |
| Quiz encerrado (link aberto depois) | "🏁 Este quiz já foi encerrado." no fundo Noite, `theme-color` do tema, sem símbolo nem "QuizHiro" na tela | — |

**Telão (QuizHiro, pergunta):** fundo vinho do tema na pergunta. **OK**

## 5. Defeitos encontrados (por gravidade)

### Média

**M1. Quiz antigo com a capa desligada perde o logo (e cores, fonte, escala e imagem) ao salvar qualquer edição no editor.**
- **Passos:**
  1. Ter no navegador um quiz 3.x com `branding.enabled: false` e logo, cor #1D2A6B e fonte Montserrat guardados.
  2. Abrir `/admin/quiz/{id}`.
  3. Mudar só o título (+" v2") e esperar "Salvo neste navegador ✓".
- **Esperado:** PC-04 diz "sem logo **exibido**". A marca guardada não aparece, mas também não é apagada (regra PD-13 da 3.1). Na 4.1, desligar a capa preservava o logo.
- **Obtido:** o quiz salvo fica com `logo: null`, `bg: #ffffff`, `font: atkinson`, `scale: 100` e `textColor: #14142b`. A perda é silenciosa e definitiva, e acontece só por abrir e salvar, sem tocar na Aparência.
- **Causa:** `editor.js:272`, `if (!b.enabled) Object.assign(b, Branding.DEFAULTS);`, sobrescreve o objeto que é salvo.
- **Sugestão:** mostrar Claro sem apagar os campos, ou apagar só ao escolher um tema.

**M2. "Minha cor" no limite: o texto sobre as superfícies translúcidas fica abaixo de 4,5:1, mesmo com a validação aprovando.**
- **Passos:** quiz em "Minha cor" com fundo #767676 e texto branco (4,54:1, aprovado; "Abrir sala" liberado), ou fundo #757575 e texto preto (4,56:1). Abrir o celular (prévia ou `/j/…`).
- **Medido no navegador (cor composta):**
  - `.pv-pill` (título e "nome · pts" no topo) e `.pv-msg` (mensagens de abertura e de encerramento): **3,62:1** com texto branco e **3,84:1** com texto preto;
  - pelo cálculo, `.pv-move` ("▲ subiu 2 posições") e `.pv-result.neutral` ("Resposta registrada", "Tempo esgotado") usam a mesma superfície e ficam com os mesmos valores;
  - `.pv-points` sobre `.pv-result.neutral` com texto escuro: **2,69:1** (o `--shade-2` escurece a superfície já escurecida). Esse chip aparece com "Mostrar a resposta correta" desligada (ver M3).
  - "Usar cor sugerida" pode levar a um caso de limite: #D14B00 → preto dá 4,7:1, e a superfície fica por volta de 3,9:1.
- **Esperado:** DoD da 4.2: "texto ≥ 4,5:1 em todos os temas".
- **Obtido:** em temas aprovados, entre 4,5 e cerca de 5,6:1 (branco) ou cerca de 5,4:1 (preto), o texto sobre a superfície fica abaixo de 4,5:1.
- **Causa:**
  - `branding.js:48` (`SURFACE_ALPHA` 0,12/0,10) e `:286` (`--client-surface` = cor do texto translúcida sobre o fundo);
  - o CSS em `play.css:5`, `:21`, `:78` e `:86`;
  - `contrastError` só mede texto × fundo.
- **Nos temas prontos não acontece:** Noite 12,5:1; Oceano 6,7:1; QuizHiro 8,4:1.
- **Observação:** o botão "Confirmar resposta" **não** tem o problema, porque usa texto e fundo invertidos e sólidos (`play.css:63`).
- **Sugestão:** validar também texto × superfície (com `blend`) no `contrastError`, ou usar uma superfície que só aumente o contraste.

**M3. Com "Mostrar a resposta correta" desligada e a pontuação individual ligada, os pontos revelam se a pessoa acertou.**
- **Passos:** Oceano, C03 desligada, resposta correta **desligada**, pontuação individual ligada → responder A (correta) → revelação.
- **Obtido:**
  - a tela mostra "✅ Resposta registrada · +946 pontos" e o leitor anuncia "Resposta registrada +946 pontos";
  - quem erra não vê o chip, e o total no topo não muda;
  - o payload leva `result.points: 946` (ou 0) e `me.score`.
- **Esperado:** C06: "Resposta registrada… sem indicar se está certa" e "o estado do celular não contém… se a minha resposta estava certa (verificado no payload)". O DC-08 escondeu os acertos no fim pelo mesmo motivo, mas os pontos e o total revelam a mesma informação a cada pergunta.
- **Onde:** `session.js:576` (`points`) e `:580` (`me.score`); `play-ui.js:135`.
- **Situação:** comportamento herdado da 4.0/4.1, não regressão. Fica para **decisão do PM**:
  - (a) aceitar e ajustar o Gherkin ("com pontuação individual ligada, os pontos indicam o acerto");
  - (b) com a resposta correta desligada, mandar pontos só no fim.

### Baixa

**B1. Na revelação com "Mostrar a resposta correta" desligada, a minha alternativa aparece com ✓ e, com a C03 desligada, sem a letra.**
- **Passos:** cenário de M3 → revelação. O mesmo acontece em "Resposta registrada!", durante a pergunta, depois de confirmar.
- **Obtido:** o bloco vermelho mostra só "✓" no lugar do "A". A classe `sel` troca a letra por ✓ (`play.css:44`, `.pv-opt.sel .l::after`; `play-ui.js:65`). Com a C03 desligada, não há texto, e a pessoa não vê **qual letra** marcou. O ✓ ainda lembra "correta". O nome acessível continua certo ("Alternativa A").
- **Esperado:** C06: "só a minha alternativa, **sem ✓** e sem indicar se está certa". C03: "as letras (a sua…)".

**B2. Revelação com texto longo: em 360 px, a alternativa correta e marcada vira uma coluna de cerca de 99 px, com palavras partidas.**
- **Passos:** Noite, alternativa com cerca de 150 caracteres, responder certo → revelação em 360×640.
- **Obtido:**
  - o bloco tem 812 px de altura;
  - o texto ocupa só 99 px de largura e quebra no meio das palavras ("Alternati/va 1", "comprid/o");
  - "✓" e "Sua resposta" (`white-space: nowrap`) ficam ao lado, centralizados verticalmente, fora da tela na primeira vista.
- **Causa:** `play.css:35` (`.tag` sem quebra, na mesma linha flex) e `play-ui.js:68`. "Sua resposta" também aparece quando a pessoa acertou: o CX §F pede a marcação só "se errei".
- O critério C04 de 500/200 caracteres não corta texto, mas fica ruim de ler.

**B3. Na sobreposição de pausa, o símbolo e as duas linhas ficam espalhados pela altura toda da tela.**
- **Onde:** `play-ui.js:181`. O `.overlay` é grid, e cada `<br>`, texto e `<span>` vira uma célula.
- **Efeito:** visual apenas. O texto fica legível (contraste alto).

## 6. Critérios de homologação da 4.2

| # | Critério | Resultado |
|---|---|---|
| 1 | Tema em todos os estados, telão e celular | **OK** (payload em todas as fases e E2E; telão conferido na pergunta) |
| 2 | Bloqueio < 4,5:1 (editor, painel, servidor); "Usar cor sugerida"; sala aberta e restauração não bloqueadas | **OK**. O selo "⚠ Incompleto" em Meus quizzes não foi aberto no navegador; ficou coberto pelos testes de `validateQuiz` |
| 3 | 5 temas, contraste verificado por teste | **OK, com ressalva M2** em "Minha cor" |
| 4 | Quiz sem tema igual à 4.1; 3.1 vira Minha cor | **OK nas cores, com ressalva M1** (perda de dados ao salvar) |
| 5 | C03 ligada por padrão; desligada só letras e payload sem textos | **OK** (ver B1) |
| 6 | Sem lista; posição, variação, faltam X pts, empates e regras | **OK** (payload, unitários e E2E) |
| 7 | Pausa, resultado, encerramento, reconexão | **OK, com ressalvas M3, B1 e B2** |
| 8 | TalkBack/VoiceOver | **Não verificado em aparelho real** (ver §7). Na árvore de acessibilidade: nomes, `aria-pressed`, `aria-live`, timer oculto e `role="status"` corretos |
| 9 | Logo do produto só na tela de código | **OK** (teste C07 e telas "encerrado" e "removido" sem símbolo) |
| 10 | Payload sem gabarito; loadtest 0 erros; latência ≤ +10%; `/api/version` = 4.2.0 | **OK** |

## 7. O que não pôde ser verificado

- Leitor de tela real (TalkBack no Android, VoiceOver no iPhone) e celulares físicos. Só foram usados a árvore de acessibilidade e o texto do anunciador no Chromium.
- Os anúncios de "10 segundos" e "5 segundos" não foram ouvidos em tempo real. Estão cobertos por `v42.test.js`; no E2E as perguntas tinham 60 s.
- Zoom de 200% e a largura de 375 px. Testado só em 360×640.
- `prefers-reduced-motion`: só conferido no CSS (`play.css:94`); não foi emulado.
- Comparação pixel a pixel com a 4.1. Foi feita por cores e atributos calculados.
- O telão em todos os estados (só a pergunta no tema QuizHiro). O modo simples não foi aberto.
- Downloads no celular (aba Rede): o logo é baixado uma vez e a imagem de fundo nunca, mas isso foi conferido pelo payload e pelo loadtest, não pela aba Rede.
- Importação e exportação de planilha com a linha nova da C03: coberta pelos testes automatizados, sem E2E.

## 8. Casos de teste sugeridos que faltam

1. Teste automatizado de contraste do **texto sobre `--client-surface`** (e `.pv-points`) para "Minha cor" no limite (M2).
2. Teste do editor: abrir e salvar um quiz com a capa desligada preserva `logo`, `bg`, `font` e `bgImage` (M1).
3. Restauração depois do reinício com tema e logo: decidir se o logo deve voltar e cobrir com teste.
4. E2E da revelação com texto longo + "Sua resposta" + ✓ em 360 px (B2), e de letra visível com a C03 desligada (B1).
5. Loadtest com "Minha cor" + imagem de fundo (o atual usa Noite, sem imagem), para conferir que a imagem nunca chega ao celular nem é baixada.
