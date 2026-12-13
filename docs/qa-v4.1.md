# QA da versão 4.1.0: "Telão só exibição + Controle separado + modo simples"

**Autor:** QA · **Data:** 11/12/2026 · **Base:** working tree não commitado sobre a 4.0.0 (commit 7a3cde3). `git status`: 14 arquivos modificados e 5 novos (`live.js`, `control.html`, `control.js`, `launch.html`, `roles.test.js`). `archive/` sem alteração.
**Referências:** `docs/backlog-v4.md` (seção 4.1: T01 a T10, Gherkin, DoD, critérios de homologação) e `docs/cx-proposta-kahiro.html` (seções C, F e G).
**Decisões do PM consideradas (não são defeitos):**
- T09 aprovada: um dono por navegador (Web Locks + sequência).
- DT-01 a DT-04: link "Abrir o controle nesta janela"; Espaço/→/PageDown no telão; teclado não encerra a pergunta; rótulo "Encerrar pergunta".
- Itens "fora da 4.1" e Shoulds não feitos (importar planilha pelo controle, prévia da próxima pergunta, segundo monitor automático).
- Desvios do Dev aceitos: controle e modo simples tomam do telão a guarda da cópia; o telão só avança fora da pergunta; `/api/sessions` informa os telões conectados.
- R-02 aceito: a cópia de segurança, que contém o gabarito, vai para o telão quando ele é o dono.

## Status geral: APROVADO COM RESSALVAS

A segurança, foco principal desta rodada, passou: **nenhum estado enviado a um socket de telão leva gabarito, votos parciais ou ranking completo durante a pergunta**. Isso foi conferido no payload (não só na tela) em quatro situações: duas configurações de "Mostrar a resposta correta", reconexão no meio da pergunta, restauração após reinício e loadtest de 250. O telão recusa todos os comandos proibidos e participantes não conseguem se passar por telão. O QR de uso único se comporta como especificado. A concorrência entre 2 controles e o telão não pulou nem duplicou nenhuma etapa.

Não há defeito bloqueante. Fica **1 ressalva média para decisão do PM** (M1: depois de um reinício do servidor, as telas só voltam depois de digitar a senha de novo; não voltam sozinhas como diz o Gherkin da T09) e **8 itens baixos**.

## 1. Testes executados

| Comando | Resultado |
|---|---|
| `npm test` | **160/160 passaram**, 0 falhas, ~33 s. Inclui `roles.test.js` (11 testes: T02 a/b/g, T05 c, T06 d, T09 e/f, logout, `/api/sessions`, fragmento do QR) |
| `node loadtest.js http://localhost:3411 250 <senha>` (4.1, 1 telão + 2 controles, com marca) | 250/250 entradas em 3,5 s (join p50 = 1, p95 = 3, máx. = 5 ms); 1.250 respostas (p50 = 1, p95 = 2, p99 = 2, máx. = 8 ms); 250/250 encerrados com posição; CSV com 250 linhas. "Telão: 185 estados, **0 com gabarito ou votos parciais**". "Controles: duplos ignorados 10, **aplicados duas vezes 0**; cópias recebidas pelo celular: **0**". **Nenhum erro** |
| Mesma carga, 2ª rodada (4.1) | join p95 = 2 ms; respostas p95 = 2, p99 = 2, máx. = 3 ms; telão 182 estados, 0 vazamentos; **Nenhum erro** |
| Referência 4.0.0 (`git archive 7a3cde3`, mesma máquina, porta 3400) | join p95 = 2 ms; respostas p95 = 1, p99 = 2, máx. = 3 ms; **Nenhum erro**. A diferença para a 4.1 fica em 0 a 1 ms, dentro do ruído de medida. O critério "não piora mais de 10%" foi atendido (p99 igual) |
| Sondagem de segurança e concorrência (script do QA com socket.io-client, 102 verificações) | 97 OK. As 5 falhas são B1 (1) e B3 (4), detalhadas abaixo |
| E2E no navegador embutido (Chromium): telão + controle no notebook + controle no celular (360 px) + participante (375 px) + 3 robôs | Fluxo completo com **3 reinícios do servidor** (em revelação, logo depois de abrir uma pergunta e no meio da pergunta). Ver §3 |
| Compatibilidade: cópia gerada pela 4.0.0 restaurada na 4.1 | `POST /api/sessions/restore` → 200 `restored: true`. `host:watch` sem papel → `ok` e visão completa (correctIds). A cópia seguinte já sai com `seq`. **OK** |

Os servidores locais usaram `ADMIN_PASSWORD` de teste (19 caracteres) em variável de ambiente: 4.1 na porta 3411, 4.0 na 3400 e um servidor auxiliar na 3412. O auxiliar sobe o mesmo `server.js` e expõe o mapa de QR só em 127.0.0.1:3413, para o E2E do QR, já que o painel não decodifica QR. O log de início mostra `QuizHiro 4.1.0 rodando em http://localhost:3411  (apresentador: /admin)` e `/api/version` responde `{"version":"4.1.0"}`. Todos os processos foram encerrados no fim e as abas criadas pelo QA foram fechadas.

## 2. Segurança (foco 1)

**Payload do telão (`role: 'display'`), conferido em todos os `host:state`:**
- Sala de espera: só `id`, `name` e `connected` dos participantes, sem `score`, `answered` nem `fullRanking`. **OK**
- Pergunta: chaves `code, phase, paused, locked, serverNow, quiz, question, reveal, settings, sessionId, startedAt, participants, connected, total, answered, leaderboard`. Sem `correctIds`, `liveCounts`, `fullRanking`, `backup`, `correct:true` ou tokens, e `settings` só traz `rankingMode`. Verificado com `showCorrectAnswer` true e false, com pausa/retomada e com respostas parciais. **OK**
- Telão reconectado no meio da pergunta (socket novo): payload limpo. **OK**
- No navegador, depois que o controle assumiu a guarda, o telão recebeu 7 estados com **0 vazamentos e 0 `host:snapshot`**. Depois das restaurações o telão voltou sem receber cópia. **OK**
- Revelação: `correctIds` só com "Mostrar a resposta correta" ligado (`null` com ele desligado), e contagens finais iguais às da 4.0. **OK**
- Classificação limitada ao `rankingSize` (3 no teste), sem `fullRanking`. No fim, pódio sem lista de participantes. **OK**
- Modo simples recebe a visão do controle e o gabarito só aparece com "👁 Mostrar gabarito". **OK**

**Telão tentando abusar** (`host:action` vindo de um socket com papel de telão): `closeQuestion`, `end`, `restart` (também na tela final), `lock`, `kick`, `next` durante a pergunta (com `from`, sem `from` e sem payload), `__proto__` e `constructor` são recusados com "Não autorizado." e o estado não muda. `pause`/`resume` com a etapa são executados, e `next` fora da pergunta avança. **OK**

**Participante tentando se passar por telão ou controle:** `host:watch` com token `undefined`, `""`, `"x"`, `null`, `{$ne:1}`, `["a"]` ou `"Bearer <token>"` responde "Faça login novamente.". `host:action` sem `watch` responde "Não autorizado.". `host:backup` e `host:report` sem `watch` são ignorados, e o participante não recebe nenhum evento `host:*`. **OK**

**QR do controle (T06):**
- Gerar sem login → 401. Sala inexistente → 404. Não existe GET (404).
- O SVG vem em POST com `Cache-Control: no-store` e o token tem 192 bits.
- Resgate sem login → 401.
- Recusados com 410 e a mensagem neutra ("Este QR do controle expirou…"): token vazio, tipos estranhos, token de outra sala (também no navegador, depois do login), reuso, QR substituído por um mais novo e QR expirado (validade forçada no servidor auxiliar).
- Senha errada mostra "⛔ Senha incorreta." e o token continua válido: depois da senha correta, o controle abre com `remote = true`, sem guardar cópia e com o botão "Sair".
- **Vazamento:** o fragmento `#c=` sai da barra na hora (`history.replaceState`). `control.html` tem `referrer: no-referrer`, e o fragmento nunca vai para o servidor. O log do servidor não contém nenhum dos 4 tokens usados (`grep` = 0).

**Logout:** telão e controle do mesmo token recebem `host:revoked`, não comandam e não recebem mais estados. **OK** (ver B4 sobre o celular com login próprio).

## 3. E2E no navegador (fluxo completo)

| Etapa | Resultado |
|---|---|
| /admin → quiz de exemplo → "▶ Abrir sala" | Na mesma aba abre `/admin/sala/F99YQR` com "Sala aberta · Quiz de Boas-vindas", o selo "Sala F99 YQR pronta · 4 perguntas", o texto da CX, os cartões "Duas telas (Recomendado)" com ①/②/celular e "Uma tela só". **OK** (T01) |
| "Abrir telão ↗" | O telão abre (no painel embutido a janela nomeada substitui a aba, uma limitação do ambiente). A situação muda para "● conectado" em < 2 s (`/api/sessions` a cada 1,5 s). **OK** |
| Telão | O único elemento focável é o link "Abrir o controle nesta janela", dentro do aviso "Clique em qualquer lugar para tela cheia · ou aperte F". Depois do clique: 0 focáveis, nomes sem "✕", sem barra, gaveta, ☰ ou "Voltar ao painel". Espaço avança (revelação → classificação → pergunta seguinte). Espaço durante a pergunta não faz nada. Enter e H não fazem nada. P retoma a pergunta pausada. **OK** (T03) |
| "Abrir controle" | `quizhiro_launch_choice = two`. O controle **tomou a guarda** (telão `isOwner = false`). Mostra cabeçalho vermelho, "● Telão conectado", "Vale até", "Aguardando participantes" como motivo e "📱 Controle no celular". **OK** (T04) |
| Pergunta no controle | Timer, "3 de 4 responderam" com barra, "Votos parciais · só você vê" (letra colorida + barra + número), "Gabarito ✓ B · Brasília", "Ainda sem resposta · 1: Carla QA" e a lista com "respondeu/aguardando". **OK** |
| Controle no celular (360 px) | Botão principal fixo com 56 px de altura e 334 px de largura, secundários com 44 px, sem rolagem horizontal. Revelação "33% acertaram · 1 de 3 · 1 sem resposta" com ✓. "Classificação →" pelo celular funciona, e o celular **recebeu 0 cópias**. "■ Encerrar quiz" abre o diálogo de perigo com o foco em "Cancelar" e botões de 45 px. **OK** (T07). Ver B5 |
| Participante (375 px) | Entrou, respondeu, viu "Quiz pausado" depois da restauração e voltou sozinho depois de cada reinício. **OK** |
| Reinício 1 (na revelação) | O telão mostrou só "Reconectando…". Os controles pediram senha (ver M1). Depois do login no controle do notebook, o controle (dono) restaurou a sala; o log mostra "F99YQR restaurada… fase reveal" **uma vez**. O telão voltou sozinho, sem pedir login (evento `storage`). O celular voltou com "Sessão restaurada após reinício do servidor…". **OK** |
| Reinício 2 (1,2 s depois de abrir a pergunta 3) | A cópia ainda era da classificação (atraso de cópia de 5 s em pergunta, igual à 4.0) e a sala voltou para a classificação. Comportamento herdado da 4.0, anotado como observação |
| Reinício 3 (7 s dentro da pergunta 3) | Restaurada **uma vez**, "fase question". O controle mostra "Sessão restaurada. A pergunta foi pausada: clique em Retomar…", o telão mostra "⏸ Pausado" sem gabarito, e P no telão retomou. **OK** (T09) |
| Fim | "Encerrar pergunta" → "■ Encerrar quiz". O pódio aparece no telão, sem toast. Os dois controles mostram "✓ Resultado salvo em Resultados" e `quiz_results` tem **1** resultado. **OK** |
| Reiniciar na tela final (pelo celular) | O diálogo "↻ Reiniciar sessão" leva à sala de espera com os 4 participantes, e o telão volta à capa. **OK** |
| Telão fechado | Controle do notebook: "⚠ O telão desconectou. Os participantes continuam na sala. [Reabrir telão ↗]". Celular: "… Reabra o telão no notebook.". **OK** |
| "Abrir como da última vez" | Aparece no topo com "Duas telas: telão em janela nova + controle aqui". Com pop-up bloqueado (simulado com `window.open = () => null`): "⛔ O navegador bloqueou a janela do telão. Permita pop-ups…" e **o controle não abriu**. **OK** |
| Modo simples | `/host/F99YQR?modo=simples`, papel `simple`, toma a guarda e salva `choice = simple`. A barra some depois de 3 s e volta ao mexer o mouse. H fixa a barra escondida e mostra ☰; H de novo libera. O "✕" de remover volta nos nomes. **OK** (T08) |

## 4. Concorrência (foco 2)

Script com 2 controles (logins diferentes) + telão mandando o mesmo comando, com a mesma etapa e ao mesmo tempo, em todas as etapas de um quiz de 10 perguntas (30 etapas, de 2 a 3 comandos simultâneos por etapa):
- **Exatamente 1 comando aplicado por etapa** e **0 etapas puladas**. A sequência pergunta → revelação → classificação → próxima foi seguida até o fim.
- Reiniciar no fim com 2 controles + telão: reinicia uma vez (sessionId novo; o 2º controle recebe `ignored` e o telão "Não autorizado."). Iniciar depois de reiniciar funciona.
- Pausar triplo, retomar duplo, bloquear duplo e remover duplo: sempre 1 aplicado e o resto `ignored`, sem erro.
- "Encerrar pergunta" e "Encerrar quiz" juntos: só o primeiro vale.
- Comando com etapa ou sessão velha: `ignored`.
- No loadtest: 10 comandos duplos ignorados e 0 aplicados duas vezes.
- Única falha: B1 (comando do telão que perde a corrida recebe erro em vez de "ignorado").

## 5. Regressão (foco 4)

- `host:watch` sem papel = modo simples com a visão completa, como na 4.0 (sondagem, `roles.test.js` e restauração de uma cópia da 4.0).
- `/host/{código}` antigo abre o telão com o link de DT-01.
- `host.html` só ganhou elementos e regras novos (`.fs-hint`, `.conn`, `prefers-reduced-motion` na barra, botão 📱). Palco e `play.*` não mudaram e os testes de design do palco passam. **A comparação visual lado a lado com a 4.0 não foi feita pixel a pixel** (ver §8).
- Admin: "Abrir controle" (principal) + "Abrir telão". A importação continua principal na sala de espera. O rodapé mostra "QuizHiro 4.1.0". O título "QA <b>4.1</b>" aparece escapado.
- Nenhuma dependência nova no `package.json` (só a versão e `roles.test.js` no script de testes).

## 6. Defeitos encontrados (por gravidade)

### Média

**M1. Depois de um reinício do servidor, nenhuma tela do apresentador volta sozinha: notebook e celular precisam digitar a senha de novo.**
- Passos: abrir telão + controle aqui + controle no celular → reiniciar o servidor.
- Esperado (T09, critério 6): "a aba dona restaura… a outra aba do notebook e o controle no celular voltam sozinhos em até 60 s". O celular deveria mostrar "O servidor reiniciou. A sala volta assim que…".
- Obtido:
  - Os logins ficam só na memória (`server.js:54`, `adminTokens`). O primeiro `host:watch` volta "Faça login novamente." antes de "sessão não encontrada" (`server.js:369`, `live.js:79`).
  - O controle mostra o formulário "Sua sessão de apresentador expirou…" (`control.js:89`) e a restauração só acontece depois da senha.
  - Num celular real, que é outro navegador com outro login, a mensagem de espera de 5 s nunca aparece: ele cai direto no login.
  - O telão do mesmo navegador volta sozinho depois do login no controle (evento `storage`, `live.js:123`). Isso funcionou.
- É a mesma limitação da 4.0 (o QA 4.0 registrou "o telão pede login, token em memória"), mas contradiz o texto do Gherkin da T09.
- **Decisão do PM:** aceitar e ajustar o Gherkin ("voltam depois de entrar de novo") ou manter os logins válidos depois do reinício (fora do escopo de um ajuste pequeno).

### Baixa

**B1. Comando do telão que perde a corrida volta "Não autorizado." em vez de "ignorado".**
- Passos: sala de espera; controle e telão mandam `next` com o mesmo `from` ao mesmo tempo.
- Obtido: `[{"ok":true},{"error":"Não autorizado."}]`. O mesmo acontece na revelação, quando o controle abre a pergunta primeiro.
- Causa: `canDo` confere `this.phase !== 'question'` antes de `isAt` (`session.js:241-245`, `server.js:402`).
- Efeito visível: nenhum, porque o telão não mostra toast. Mas fere a T05 ("o segundo é ignorado sem erro… telão também respeita").

**B2. Um QR recusado é contornado recarregando a página, e o celular vira "controle de notebook".**
- Passos: ler um QR expirado ou de outra sala, entrar com a senha → "QR do controle recusado" → recarregar `/controle/{código}`.
- Obtido: o controle completo abre com `remote = false` e `owner = true`. O celular passa a guardar a cópia (com gabarito e tokens dos participantes), faz o ping e pode restaurar.
- Arquivos: `control.js:11-14` e `:67-79`. O modo remoto só é ligado por um resgate bem-sucedido.
- Não há ganho de privilégio (exige a senha do admin), mas fere a T06 ("o controle não abre") e a T09 ("o celular não guarda nada").

**B3. O servidor não impede que um socket de telão receba a cópia de segurança (R-02, aceito; registrado com evidência de payload).**
- `host:watch` sem `snapshot: false` ou `host:backup {on:true}` leva o telão a receber `host:snapshot` com `"correct":true` durante a pergunta (`server.js:376-379` e `:384-388`; `session.js:232-235`).
- No fluxo real isso acontece em dois casos:
  - telão aberto antes do controle: recebe a cópia na sala de espera até o controle tomar a guarda;
  - telão + só o controle no celular: o telão é o dono o jogo todo.
- Da mesma forma, `host:report` vindo do telão altera a situação "cópia/resultado" exibida no controle (`server.js:390-394`). Na sondagem, `{"snapFailed":true,"result":"saved"}` foi aceito.
- Nada disso é desenhado no palco. Sugestão para 4.1.x: quando houver controle ou modo simples conectado, não aceitar `backup` de um socket `display`.

**B4. "Sair" no /admin do notebook não derruba o controle do celular logado com outra senha.**
- `revokeHostSockets` revoga só o token de quem saiu (`server.js:89-95`). O celular segue comandando por até 24 h.
- A T06 diz "Sair no controle do celular **ou no /admin** → o celular perde o acesso". O "Sair" do próprio celular funciona.
- Esclarecer com o PO se "/admin" é o do celular ou o do notebook.

**B5. Controle no celular: diferenças da tabela da T07.**
- O cabeçalho não mostra a etapa ("Perg. 3/10"), só "{título} · {código}" cortado (`control.js:131`).
- A classificação mostra o Top 10, não o Top 5 (`control.js:215`).

**B6. Telão aberto sem login redireciona para a tela de login do /admin, que aparece no projetor.**
- Arquivo: `host.js:18`. A T03 pede só "Esta sala não está disponível.", sem botão. Acontece com o link "Abrir telão" do Painel ou com um favorito, em navegador sem login.

**B7. Avisos do controle.**
- "Sessão restaurada…" fica fixo até "Fechar", inclusive depois do fim e de "Reiniciar sessão" (`control.js:87`).
- `onWaiting` não esconde o formulário de login (`control.js:85`): no mesmo navegador, login e "O servidor reiniciou…" aparecem juntos por alguns segundos.
- Cosmético.

**B8. README não atualizado para a 4.1.** Continua descrevendo a barra do telão como único controle (`README.md:61`). Pendência aceita pelo PM.

### Observações (não são defeitos da 4.1)

- Cópia de segurança com atraso de 5 s durante a pergunta (`SNAPSHOT_DELAY_QUESTION_MS`, igual à 4.0): um reinício até cerca de 5 s depois de abrir a pergunta volta para a etapa anterior, e as respostas dessa pergunta se perdem.
- O papel é declarado pela própria tela: um socket de telão com o token de admin pode refazer o `host:watch` como `control` e passar a receber a visão completa. A proteção real é o login, o que é coerente com o desenho.

## 7. Critérios de homologação da 4.1

| # | Critério | Situação |
|---|---|---|
| 1 | "Abrir sala" → "Como você vai apresentar?"; duas telas e modo simples abrem; lembra a última escolha | **OK** |
| 2 | Telão sem botão, aviso ou dado de operação; tela cheia pelo clique ou F; Espaço/P/F invisíveis | **OK**, com ressalva B6. A tela cheia não pôde ser concedida no painel embutido: o aviso some, mas o `requestFullscreen` é negado pelo ambiente |
| 3 | Gabarito e votos parciais só no controle, conferidos no payload | **OK** no `host:state`. A cópia vai ao telão quando ele é o dono (R-02/B3) |
| 4 | Notebook + celular juntos: 20 toques duplos sem pular nem reiniciar duas vezes | **OK** (30 etapas com 2 ou 3 comandos simultâneos + 10 no loadtest; reiniciar uma vez). Ressalva B1 |
| 5 | QR: entra com login; recusado depois de usado, de 10 min e de gerar outro | **OK**. Ressalva B2 |
| 6 | Reinício com telão + controle aqui + celular: tudo volta; uma cópia, um ping e um resultado por navegador | **OK depois do novo login** (M1). Uma restauração por reinício, 1 resultado salvo, 1 dono por navegador (conferido por `isOwner`) |
| 7 | Palco igual à 4.0; `npm test`, E2E e loadtest 250 (1 telão + 2 controles) com 0 erros; `/api/version` = 4.1.0 | **OK** (160/160, 0 erros, 4.1.0). A comparação visual foi feita pelo diff e pelos testes de design, não pixel a pixel |

## 8. O que não pôde ser verificado

- **Tela cheia real e segundo monitor.** O painel nega `requestFullscreen` e `window.open` com nome substitui a aba em vez de abrir uma janela. O pop-up bloqueado foi simulado com `window.open = () => null`.
- **Celular físico lendo o QR com a câmera.** O resgate foi feito abrindo o link `/controle/{código}#c=<token>` em outra origem (127.0.0.1, sem login), com o token lido do servidor auxiliar. Os 10 min de validade foram forçados no mapa, sem esperar.
- **PageDown e → no telão pelo navegador.** O nome de tecla do painel não gerou PageDown. A regra foi conferida no código (`host.js:341`).
- Navegador sem Web Locks (só revisão de código, `live.js:41-65`).
- Leitor de tela e contraste do controle (só `role="status"`, foco inicial em "Cancelar" e tamanhos de alvo).
- Comparação visual pixel a pixel com a 4.0.
- Download de Excel/CSV pelo botão no navegador (download não autorizado nesta sessão). A exportação pelo servidor foi conferida no loadtest (CSV com 250 linhas).
- DT-06 (o Render Free dorme só com o controle no celular conectado?): exige o ambiente real.

## 9. Casos de teste sugeridos que ainda faltam

1. Teste automatizado para B1: `next` do telão e do controle simultâneos devem dar `ignored`, nunca erro.
2. Teste de servidor: socket `display` não recebe `host:snapshot` quando houver outra tela com guarda (se o PM aceitar a sugestão de B3).
3. Teste de `control.js` (vm) para B2: depois de um QR recusado, o recarregamento não deve virar controle de notebook sem confirmação.
4. E2E com dois navegadores separados (logins diferentes) para M1, medindo o tempo até a volta depois do novo login no notebook e no celular.
5. Reinício nos primeiros 5 s de uma pergunta (observação 1), para documentar o comportamento esperado.
6. Teste de `host:report` vindo de um socket `display` (B3), se o PM decidir restringir.

---

## Reconferência (13/12/2026)

**Base:** working tree ainda não commitado sobre a 4.0.0 (7a3cde3). São 21 arquivos alterados ou novos, e nenhum commit foi feito pelo QA.
**Decisões do PM consideradas:**
- M1 aceito: depois de um reinício, o apresentador entra de novo com a senha. O Gherkin da T09 foi ajustado em `docs/backlog-v4.md:1145-1162`.
- B4 aceito: cada aparelho tem o próprio login.
- Desvio aceito: o servidor confia no flag `remote` declarado pelo controle do celular.

### Veredito final: APROVADO COM RESSALVAS

As correções B1, B2, B3, B5, B6, B7 e B8 foram conferidas e estão **OK**. A segurança não regrediu: telão sem gabarito e sem votos parciais no payload, inclusive depois da restauração. `npm test`, loadtest 250 e reinício no meio da pergunta passaram.

Ficam como ressalva **1 defeito novo médio (N1)**, que não bloqueia e não vaza dados, e 1 observação.

### Testes executados

| Comando / roteiro | Resultado |
|---|---|
| `npm test` | **166/166 passaram**, 0 falhas, ~39 s |
| `node loadtest.js http://localhost:3421 250` (ADMIN_PASSWORD de teste com 21 caracteres em variável de ambiente; 1 telão + 2 controles; com marca), rodada 1 | 250/250 entradas em 3,5 s (join p50 = 1, p95 = 2, máx. = 7 ms). 1.250 respostas (p50 = 1, p95 = 1, p99 = 2, máx. = 4 ms). 250/250 encerrados com posição. CSV com 250 linhas. Telão: 184 estados, **0 com gabarito ou votos parciais**. Controles: 10 duplos ignorados, **0 aplicados duas vezes**. **Cópias: celular 0, telão 0**. "Nenhum erro." |
| Loadtest, rodada 2 | join p95 = 2 ms. Respostas p95 = 1, p99 = 2, máx. = 3 ms. Telão: 185 estados, 0 vazamentos. Cópias: celular 0, telão 0. "Nenhum erro." |
| Sondagem por socket (script do QA, B1/B3/segurança) | **29/29 OK** |
| Reinício do servidor no meio da pergunta, por socket (antes/depois) | **13/13 OK** |
| E2E no navegador embutido (abas criadas pelo QA, fechadas no fim) | Telão + controle no mesmo navegador (localhost:3421). Celular (QR real, origem 127.0.0.1:3422, viewport 375 px, 12 robôs). Controle do notebook (localhost:3422) e telão em contexto diferente (127.0.0.1:3422) |

Os servidores locais e os robôs foram encerrados no fim (nenhuma porta 3421, 3422 ou 3423 escutando). O log do servidor não contém os tokens de QR usados (`grep` = 0).

### Conferência das correções

| Item | Situação | Evidência |
|---|---|---|
| **B1** | **OK** | Corrida na espera: `[{ok:true},{ok:true,ignored:true}]`. Revelação com o controle primeiro: o telão recebe `ignored`. Classificação com o telão primeiro: o controle recebe `ignored`. Nenhuma etapa pulada. Comandos do telão que continuam com "Não autorizado.": `next` na pergunta aberta com o `from` atual, `next` sem `from`, sem payload ou com `from` string e `closeQuestion`. Comandos que voltam `ignored` sem mudar a fase: `from` velho e `from: {}` na pergunta |
| **B2** | **OK** | QR inválido leva a "QR do controle recusado" (marca `refused` em sessionStorage). Ao recarregar, continua recusado: `room` não é criado e nada da sala é gravado. QR válido (na mesma aba, depois do recusado) abre `remote = true`, `owner = false`, com a marca `1`. Ao recarregar, continua em modo celular: 0 cópias, nenhum fetch de ping e nenhuma restauração |
| **B3** | **OK** | Por socket: telão sozinho recebe a cópia. Quando o controle do notebook entra, o telão para de receber, mesmo com `host:backup {on:true}` e com pergunta e respostas acontecendo. `host:report` do telão é ignorado. Com o modo simples conectado, o telão também fica sem cópia. Quando o controle ou o simples fecha, o telão recebe a cópia na hora. O celular recebe 0 cópias, mesmo pedindo. Telão novo com o controle presente: 0 cópias. No navegador, com telão e controle **em contextos diferentes**: telão `owner = true` no navegador dele, mas 0 cópias e `LiveStore` vazio enquanto o controle do notebook estava aberto. Depois que o controle fechou, recebeu a cópia (fase revelação). Ver N1 |
| **B5** | **OK** | O celular mostra "Perg. 1/2" no cabeçalho, visível a 375 px, e o Top 5 (12 participantes). O notebook mostra Top 10. Sem rolagem horizontal |
| **B6** | **OK** | Telão sem token: "Aguardando o apresentador", sem campo de senha (`input[type=password]` = 0) e sem redirecionamento depois de 10 s. Focáveis: só "Abrir o controle" e "Abrir o controle nesta janela". O clique abre `/controle/{código}` (no painel embutido a janela nomeada substitui a aba, uma limitação já registrada no §8; `window.open(..., 'popup,...')` conferido no código, `host.js:46-49`). Ver observação O1 |
| **B7** | **OK** | Depois do reinício e do login, "Sessão restaurada" aparece e some sozinho (amostras a cada 250 ms: visível até cerca de 8 s depois do login, ausente no fim). "Reiniciar sessão" remove o aviso na hora (sessionId novo). Em 44 amostras, **0** com login e espera visíveis juntos |
| **B8** | **OK** | O README descreve telão só de exibição, controle, QR de uso único, Top 5 e "Perg. 3/10" no celular, logins independentes (B4), "Aguardando o apresentador" (B6) e reinício com novo login (M1). Os números do loadtest no README (p95 = 3, p99 = 2) são compatíveis com os medidos |

### Segurança e reinício

- `host:state` do telão durante a pergunta, em todas as situações (sondagem, loadtest, navegador, reconexão e depois da restauração): **0** com `correctIds`, `liveCounts`, `"correct"` ou `fullRanking`.
- Reinício no meio da pergunta 2 (navegador):
  - controle: formulário "Sua sessão de apresentador expirou…" (M1);
  - telão: "Aguardando o apresentador", sem login;
  - depois do login no controle, o log mostra **uma** restauração ("fase question"), com a pergunta pausada;
  - o telão voltou sozinho, com "Pausado", sem cópia e sem vazamento.
- Por socket:
  - token antigo responde "Faça login novamente."; sala inexistente responde `notFound`;
  - restore 200, e o restore repetido volta `restored: false`;
  - o participante volta com o token;
  - P no telão retoma a pergunta, sem vazamento.

### Defeito novo

**N1 (média). A cópia de segurança fica sem dono quando o telão herda a guarda e ainda há um controle do notebook de reserva aberto.**
- Passos (mesmo navegador):
  1. Abrir o telão, depois o controle (aba A) e depois outro controle da mesma sala (aba B, por exemplo "Abrir controle" de novo).
  2. Fechar a aba B.
- Esperado: a aba A (controle) volta a guardar a cópia (`backup.holders` = 1).
- Obtido:
  - O Web Lock passa para o **telão**, que entrou antes na fila de reserva (`live.js:46-58`, `claim(false)` reenfileira cada aba que perde a guarda).
  - O telão pede a cópia, mas o servidor não a envia a ele porque existe um controle do notebook conectado (`session.js:244-253`, `syncBackup`, regra do B3).
  - O controle A continua com `snapshot: false`.
  - Resultado: **`holders` = 0**. A cópia em `localStorage` parou na pergunta 1 enquanto o servidor já estava na pergunta 2 (medido no navegador).
  - O controle não mostra nenhum aviso durante o jogo (só "Nenhuma tela… para salvar" na tela final).
- Efeito: se o servidor reiniciar nesse estado, a sala é restaurada desatualizada (ou de uma etapa antiga), sem o apresentador ter sido avisado. Não há vazamento: o telão não recebe a cópia.
- Contorno: recarregar o controle devolve a guarda (conferido: `holders` = 1).
- Reprodução no servidor: telão `host:backup {on:true}` + controle `snapshot:false` resulta em `holders` 0 (script do QA).
- Sugestão ao Dev: quando o dono do lock for o telão e houver controle no mesmo navegador, devolver a guarda ao controle. Outra opção é o servidor, sem nenhum holder, pedir a cópia ao controle do notebook. No mínimo, o controle deveria avisar quando `holders` = 0 durante o jogo.

### Observação

**O1 (cosmética).** No telão sem login, antes do primeiro clique, o aviso de tela cheia (`.fs-hint`, `host.html:149`, tela inteira) cobre "Aguardando o apresentador" e o link "Abrir o controle". O caminho continua existindo, pelo link "Abrir o controle nesta janela" dentro do próprio aviso.

### Casos de teste sugeridos que ainda faltam

1. Teste automatizado para N1: telão com `wants` + controle do notebook com `snapshot:false` → alguém precisa guardar a cópia (ou o controle precisa ser avisado).
2. Teste de vm de `control.js` para B2 (recarregar depois de `refused` e de `1`), hoje coberto só no E2E.
3. E2E com celular físico lendo o QR e tela cheia real em segundo monitor (continuam fora do alcance do painel embutido).
