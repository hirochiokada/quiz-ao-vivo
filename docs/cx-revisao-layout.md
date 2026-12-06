# Revisão de layout e experiência: Quiz ao Vivo

**Autor:** CX/UX · **Data:** 05/12/2026 · **Base:** Sprint 1 (commit `ef758ef`), arquivos da raiz (`archive/` ignorado)
**Arquivos lidos:** `play.html`, `play-ui.js`, `play.css`, `host.html`, `host.js`, `editor.html`, `editor.js`, `admin.html`, `preview.html`, `app.css`, `common.js`. Para conferir as mensagens também li `server.js` (login/429, entrada) e `session.js` (`join`).
**Contexto:** `docs/benchmark-quiz.md` e a seção "Decisões" de `docs/backlog-agora.md`.
**Escopo ampliado (pedido de clientes, via investidor):** seção 5, **Personalização de marca** (UX-26), e seção 6, **Identidade visual 3.0** (UX-27 a UX-30), para decisão do PM.

**Sumário:** 1. Resumo por tela · 2. Problemas por gravidade · 3. Melhorias propostas (UX-01 a UX-30) · 4. Parecer da história 1.3 · 5. Personalização de marca · 6. Identidade visual 3.0

> **Método.** Análise estática do código: não houve teste com usuários nem em aparelho real. Os contrastes foram calculados com a fórmula de luminância relativa da WCAG 2.1 a partir das cores declaradas no CSS. Sobre fundo translúcido, calculei a cor resultante da mistura. Em projetor, o contraste real é **menor** que o calculado, porque a luz ambiente clareia os pretos. Por isso, para o telão, recomendo mirar em **7:1** sempre que der, e não só nos 4,5:1 do AA.
> **Regra AA usada:** texto normal ≥ 4,5:1. Texto grande (≥ 24 px, ou ≥ 18,66 px em negrito) ≥ 3:1. Componentes e ícones ≥ 3:1.

---

## 1. Resumo da experiência atual por tela

### 1.1 Participante no celular (`play.html`, `play-ui.js`, `play.css`)
A base é boa e no nível do mercado. A entrada é curta (código → nome, e o QR leva direto ao nome). O nome usado da última vez já vem preenchido, os campos usam ≥ 16 px (o iOS não dá zoom), as alternativas têm letra e cor (não dependem só da cor) e alvos de 62 px. Há confirmação de resposta, vibração, feedback de acerto/erro com pontos, posição, pausa e mensagem de remoção. Os textos são claros e em pt-BR natural.
Os pontos fracos aparecem quando a rede está ruim ou o servidor reinicia. Há estados sem saída ("Entrando…" e "Reconectando…" sem prazo), a pergunta antiga continua clicável durante a desconexão e a mensagem depois dos 10 min de espera está errada. No uso com uma mão, o botão **Confirmar** sai da tela em celulares pequenos quando a pergunta tem imagem e 5 ou 6 alternativas. A tela inteira é redesenhada a cada toque, o que faz o leitor de tela perder a posição. Três das seis cores de alternativa não passam no contraste AA com texto branco, e a amarela não passa nem como texto grande.

### 1.2 Telão / apresentador (`host.html`, `host.js`)
A hierarquia está correta: o QR e o código são grandes (o código usa até 5,5 rem), a pergunta e as alternativas usam `clamp()` com vw e o timer é grande. Há contador "X de Y responderam", barras de distribuição, pódio, gaveta de participantes, atalhos de teclado e controles que podem ser ocultados. Os fluxos da Sprint 1 (restauração, aviso fixo com "Tentar de novo", "Salvar e reiniciar") estão bem pensados.
Problemas que o público percebe: as linhas de 1º, 2º e 3º lugar têm texto branco sobre ouro, prata e bronze (contraste de 1,9:1 a 2,8:1). O gabarito, quando ligado, **continua ligado nas perguntas seguintes** e aparece na barra projetada. A instrução "ou acesse …/join" usa 14 px. Com 250 pessoas, os nomes mais recentes ficam fora da área visível da sala de espera. Não há proteção contra avanço duplo (passador de slides ou dois toques no Espaço), e o passador comum (PageDown) não funciona.

### 1.3 Editor de quiz (`editor.html`, `editor.js`)
É completo: salvamento automático com status no topo, Ctrl+S, aviso ao sair, reordenação por arrastar **e** por botões ↑↓ (boa alternativa para teclado), validação com pendências e opção de classificação por pergunta.
Riscos: uma pergunta nova já vem com a **alternativa A marcada como correta**, e assim a validação nunca acusa "marque a correta" (gabarito errado sem aviso). Vários campos não têm rótulo associado (pergunta, tempo, pontos, alternativas). As pendências são uma lista solta, sem link para a pergunta. O status "Alterações não salvas…" aparece a cada tecla e soa como erro.

### 1.4 Admin, login e lista de sessões (`admin.html`)
O login é simples e mostra o erro do servidor, inclusive "Muitas tentativas. Tente de novo em X minutos.", num `role="alert"`. O painel tem três blocos claros (Sessões ao vivo, Meus quizzes, Resultados), bons estados vazios (com quiz de exemplo) e status "Encerrado · salvo / não salvo / Interrompida" com explicação e ação ao lado. Isso é muito bom.
Problemas: a tabela é redesenhada a cada 10 s, o que tira o foco de quem navega por teclado. Quando o servidor não responde, o bloco "Sessões ao vivo" some em silêncio. A ajuda do login é técnica ("variável `ADMIN_PASSWORD`"). Quem chega ao login vindo do telão depois de um reinício não recebe nenhuma explicação. Os status misturam gêneros ("Encerrado" e "Interrompida").

### 1.5 Pré-visualização (`preview.html`)
Simula bem o celular com as configurações reais e permite navegar por etapas. Falta mostrar o **telão**, que é o que o apresentador mais quer conferir (tamanho do texto, imagem, 6 alternativas). A lista de etapas não funciona por teclado (são `<li>` clicáveis) e a prévia não se atualiza quando o quiz é editado em outra aba.

### 1.6 Estilos e utilitários comuns (`app.css`, `common.js`)
Os componentes são consistentes (botões, badges, cards, modal, toast) e as variáveis de cor ficam centralizadas, o que facilita as correções. Lacunas transversais:
- Nenhum `prefers-reduced-motion` em todo o projeto.
- Foco visível só em campos (`app.css:57`); botões dependem do padrão do navegador.
- O toast some em 2,8 s, seja qual for o tamanho do texto, e não é anunciado por leitor de tela.
- Os diálogos não têm `role="dialog"`, não prendem o foco, não fecham com Esc, e nos destrutivos o foco inicial cai no botão de **confirmar**.
- `--bad` (#e5484d) é usado como cor de texto com contraste de 3,9:1.

### 1.7 Textos e diálogos novos da Sprint 1 (parecer rápido)
| Texto / diálogo | Onde | Parecer |
|---|---|---|
| "Muitas tentativas. Tente de novo em X minutos." | `server.js:98`, exibido em `admin.html:74` | **Aprovado.** Diz o que houve e quando tentar. Sugestão opcional em UX-13 |
| "Senha incorreta." | `server.js:109` | Aprovado. Avaliar "restam N tentativas" (decisão de Segurança, UX-13) |
| "Encerrado · salvo" / "Encerrado · não salvo" + "Fica no servidor até …" | `admin.html:102-104` | **Aprovado**, com ajuste de gênero (UX-19) |
| "Salvar e reiniciar" / "Reiniciar sem salvar" / "Cancelar" | `host.js:281-286` | **Aprovado.** Ordem e destaque corretos (primário = ação segura) |
| Aviso de espaço cheio (3 opções + "Nada foi apagado ainda.") | `common.js:270-277` | **Aprovado com ajuste:** dizer o que acontece ao Cancelar. **Risco de perda** em "Exportar os antigos" (UX-03) |
| "Não há espaço neste navegador nem para este resultado." | `common.js:264-266` | **Aprovado.** Claro e com ação |
| "Interrompida" + "O servidor reiniciou. Abra o telão para restaurar…" | `admin.html:116-119` | **Aprovado com ajuste** de concisão (UX-19) |
| "Restaurando a sessão…" / "Sessão restaurada. A pergunta foi pausada: clique em Retomar…" | `host.js:74`, `host.js:78-80` | Texto bom, mas é um toast de 2,8 s: **precisa virar aviso fixo** (UX-11) |
| "Reconectando… aguardando o apresentador retomar a sala." | `play.html:110` | **Ajustar.** Não tranquiliza nem diz que os pontos estão garantidos (UX-06) |
| "Salvo neste navegador ✓" / "Alterações não salvas…" / "Erro ao salvar" | `editor.js:10,18,20` | **Ajustar** (UX-14) |
| "JPG, PNG, GIF ou WebP (reduzida automaticamente) — ou arraste aqui" | `editor.js:43` | **Aprovado com ajuste.** Parecer completo na seção 4 |

---

## 2. Problemas por gravidade

Legenda: **Alta** = o usuário erra, perde dado, fica travado, o público não consegue ler ou há falha AA grave. **Média** = atrito real ou falha AA localizada. **Baixa** = polimento.

### 2.1 Gravidade ALTA

#### A1. Alternativas com contraste insuficiente (celular e telão)
- **Onde:** `app.css:15` (cores), aplicadas em `play.css:22` (texto 1,05 rem em negrito ≈ 16,8 px, que **não** conta como texto grande) e `host.html:39`.
- **Contraste calculado (texto branco):**

| Alternativa | Cor | Contraste | Celular (precisa 4,5) | Telão (texto grande, precisa 3) |
|---|---|---|---|---|
| A | #e5484d | 3,91:1 | Falha | Passa |
| B | #2f6fec | 4,56:1 | Passa (no limite) | Passa |
| **C** | **#e9a100** | **2,20:1** | **Falha** | **Falha** |
| D | #12a150 | 3,37:1 | Falha | Passa |
| E | #8e4ec6 | 5,18:1 | Passa | Passa |
| F | #e5662b | 3,35:1 | Falha | Passa |

- **Impacto:** quem tem baixa visão, ou está sob sol ou em sala clara, lê mal as alternativas A, C, D e F. No projetor, a C (amarela) praticamente desaparece. É o conteúdo principal do produto.
- **Sugestão:** texto escuro na amarela e tons um pouco mais escuros nas demais. A identidade (6 cores vivas + letra) se mantém.
```css
:root {
  --o1: #c8303a; /* 5,33:1 com branco */
  --o2: #2f6fec; /* 4,56:1 (mantida) */
  --o3: #e9a100; /* amarela mantida, mas com texto escuro (8,0:1) */
  --o4: #0b7f3e; /* 5,10:1 */
  --o5: #8e4ec6; /* 5,18:1 (mantida) */
  --o6: #c2501a; /* 4,71:1 */
}
.o3, .pv-opt.o3, .hopt.o3, .opt-chip.o3 { color: #17172b; }
.pv-opt.o3 .l, .hopt.o3 .l { background: rgba(0,0,0,.12); }
```
> Atenção: `--o1` e `--o4` também são usados em `--bad`/`--ok` e no logotipo (`app.css:73`). Trocar só as variáveis `--oN` não afeta os outros usos.

#### A2. Linhas de 1º, 2º e 3º lugar ilegíveis no telão
- **Onde:** `host.html:53-55` (gradientes da classificação), `host.html:84` + `host.js:140` (blocos do pódio com "1º/2º/3º" em branco).
- **Contraste calculado (texto branco):** ouro #f5b301 = **1,86:1**, prata #a9b4c2 = **2,10:1**, bronze #d08a4f = **2,83:1**. Os três falham até como texto grande (3:1).
- **Impacto:** é o momento de maior atenção da sala, e o nome de quem ganhou é justamente o mais difícil de ler, principalmente com projetor.
- **Sugestão:** texto escuro nas três primeiras linhas e nos blocos do pódio.
```css
.lbrow:nth-child(-n+3), .pod .blk { color: #17172b; } /* ouro 9,5:1 · prata 8,4:1 · bronze 6,2:1 */
```

#### A3. O gabarito fica ligado nas perguntas seguintes e aparece no telão projetado
- **Onde:** `host.js:6` (`showGab` global), `host.js:193-195` (renderiza as letras corretas na barra de controles), `host.js:212`.
- **Impacto:** o apresentador liga o gabarito para conferir, esquece, e nas próximas perguntas as letras corretas aparecem na barra, **que é projetada** quando a tela está espelhada (caso mais comum em sala de treinamento). O quiz fica estragado diante de todos. O benchmark diz que "o gabarito é visível só no painel do apresentador", mas isso só vale com tela estendida.
- **Sugestão:** (1) desligar `showGab` sempre que a pergunta mudar; (2) mudar o rótulo para deixar o risco explícito; (3) opcional: mostrar o gabarito só na gaveta de participantes.
```js
// em host:state, quando muda a pergunta
if (prevIdx !== (s.question && s.question.index)) showGab = false;
```
Texto do botão: **"Mostrar gabarito (aparece no telão)"** / **"Ocultar gabarito"**.

#### A4. "Exportar os antigos e liberar espaço" pode apagar resultados que não foram baixados
- **Onde:** `common.js:278-282` + `downloadBlob` (`common.js:293-298`).
- **Impacto:** cada resultado antigo vira um download automático. Depois do primeiro, o Chrome e o Edge pedem permissão para "baixar vários arquivos". Se o apresentador negar ou ignorar, os downloads seguintes são bloqueados **em silêncio**, mas `downloadPost` retorna `true` (o `fetch` deu certo e o `a.click()` foi chamado). O código então **apaga** os resultados. É perda irreversível, exatamente o que a 7.4 quer evitar. Também não há progresso durante os downloads.
- **Sugestão:** avisar antes e confirmar depois, apagando só com o "sim" do apresentador.
  - Antes: "Vamos baixar **3 arquivos Excel**. Se o navegador pedir, clique em **Permitir** downloads múltiplos."
  - Durante: "Baixando 2 de 3…"
  - Depois: **"Os 3 arquivos aparecem na sua pasta Downloads?"** → [**Sim, liberar espaço**] [Não, manter os resultados]
  - Alternativa técnica para avaliar com o Desenvolvedor: um único Excel com uma aba por resultado (um download só).

#### A5. Avanço duplo e passador de slides
- **Onde:** `host.js:248` (Espaço/→ chama `act('next')` sem trava). Os botões se desabilitam (`host.js:204`), mas o teclado não.
- **Impacto:** dois toques rápidos, ou um passador que repete a tecla, pulam a revelação ou a classificação, e não há como voltar. Os passadores corporativos mais comuns enviam **PageDown/PageUp**, que hoje não fazem nada. O apresentador fica preso ao notebook, o oposto do que um treinador faz.
- **Sugestão:** aceitar `PageDown` e `Enter` como "avançar", e ignorar novos avanços até a resposta da ação ou por ~800 ms.
```js
let busy = false;
const advance = async () => { if (busy) return; busy = true; await act('next'); setTimeout(() => busy = false, 800); };
// teclas: ' ', 'ArrowRight', 'PageDown', 'Enter'
```

#### A6. Celular: estados de espera sem prazo nem saída, e pergunta antiga clicável durante a desconexão
- **Onde:**
  - `play.html:68`: "Entrando…" não tem prazo. Com rede ruim, o socket não conecta e o botão fica preso.
  - `play.html:134`: "Reconectando…" em tela cheia, sem subtítulo nem prazo.
  - `play.html:83`, `play.html:110-112`: durante a desconexão ou a espera da restauração, a tela anterior (inclusive uma pergunta) continua ativa. O timer local vai a zero e o toque em "Confirmar" dá "Você não está em uma sala.".
  - `play.html:116-120`: depois de 10 min de espera, a pessoa cai na tela de código com **"Sala não encontrada. Confira o código."**, o que dá a entender que ela digitou errado.
  - `play.html:53`: sala bloqueada é um beco sem saída (não há "Tentar de novo"; é preciso recarregar a página).
- **Impacto:** em evento com 250 pessoas no Wi-Fi corporativo, quem fica preso desiste ou chama o apresentador, que não tem como ajudar.
- **Sugestão de comportamento e texto:**
  - "Entrando…": depois de 8 s, mostrar abaixo do botão "A conexão está lenta. Continuamos tentando…". Depois de 20 s, liberar o botão como **"Tentar de novo"**.
  - Reconexão com o socket caído: sobrepor a tela atual (como o overlay de pausa) e desabilitar as alternativas. Título **"Reconectando…"**, subtítulo **"Sua resposta e seus pontos estão guardados. Não feche esta página."**
  - Espera da restauração (`play.html:110`): **"O quiz foi interrompido por um instante. Aguarde: você volta automaticamente, com seus pontos."**
  - Fim dos 10 min: **"O quiz não foi retomado. Se o apresentador abrir uma nova sala, digite o novo código abaixo."** (na tela de código, sem usar o texto de "Confira o código").
  - Sala bloqueada: **"A entrada está fechada no momento. Peça ao apresentador para liberar e toque em Tentar de novo."** + botão **"Tentar de novo"**.
  - Banner `#conn` (`play.html:12`): incluir `role="status" aria-live="polite"`.

#### A7. Celular: "Confirmar" fora da tela e foco perdido a cada toque
- **Onde:** `play-ui.js:93-96` (o botão vem depois da lista), `play.css:20` (imagem até 32vh), `play-ui.js:142` + `play-ui.js:155-156` (cada toque recria o HTML da tela).
- **Impacto:**
  - Num celular de 667 px de altura (iPhone SE e Androids de entrada), uma pergunta com imagem e 6 alternativas soma ~880 px: é preciso rolar até o botão **com o tempo correndo e a pontuação caindo**. Com uma mão, isso custa segundos e gera respostas fora do tempo.
  - Recriar o DOM tira o foco: no TalkBack ou VoiceOver, cada seleção manda o leitor de tela de volta ao topo (falha em WCAG 2.4.3 Ordem do foco e 3.2.2 Em entrada).
- **Sugestão:**
  - Botão fixo no rodapé, na zona do polegar:
```css
.pv-confirm { position: sticky; bottom: 0; padding: .6rem 0 max(.6rem, env(safe-area-inset-bottom));
  background: linear-gradient(transparent, rgba(42,26,143,.95) 35%); }
```
  - Na seleção, só alternar classes e `aria-pressed` nos botões existentes, sem `innerHTML`. Se mantiver o redesenho, devolver o foco ao mesmo `[data-opt]`.
  - Avaliar com o PO a **resposta com um toque** para escolha única (Kahoot faz assim). O "Confirmar" continuaria para "várias corretas" (decisão de produto, ver UX-07).

#### A8. Editor: nova pergunta já vem com a alternativa A marcada como correta
- **Onde:** `editor.js:66` (`{ correct: true }` na primeira alternativa).
- **Impacto:** a pendência "marque a alternativa correta" (`common.js:181`) nunca aparece em perguntas novas. Quem esquece de trocar a correta inicia o quiz com **gabarito errado**, e o problema só aparece ao vivo, com participantes reclamando. Com quizzes importados ou longos, o risco cresce.
- **Sugestão:** criar as alternativas sem correta marcada (`correct: false` em todas). A validação já existente cuida do resto. Ver UX-08 (decisão de produto pequena).

### 2.2 Gravidade MÉDIA

| # | Onde | Problema e impacto | Sugestão |
|---|---|---|---|
| M1 | `host.js:109`, `host.html:18` | A instrução alternativa ao QR ("ou acesse **…/join** e digite") usa `.small` (14 px). A URL usa no máximo 20 px. Muitos celulares não leem o QR projetado (reflexo, distância) e essa é a saída deles. Depois que o quiz começa, a forma de entrar some, e quem chega atrasado não acha | Faixa fixa no alto do telão em todas as fases enquanto as entradas estiverem liberadas: **"Entre em quiz.empresa.com/join · código ABC 123"**, ≥ 2,2vw na sala de espera e ≥ 1,4vw durante as perguntas (padrão do Mentimeter). Ver UX-05 |
| M2 | `host.js:114`, `host.html:21` | Sala de espera com 250 pessoas: os nomes são acrescentados no fim de uma área com rolagem (48vh). No projetor ninguém rola, e quem acabou de entrar **não vê o próprio nome**, que é a confirmação que a pessoa procura | Mostrar os mais recentes primeiro (ou só os últimos ~60, com "+190 participantes"). Chips com ≥ 1,2vw. Ver UX-09 |
| M3 | `common.js:32-39`, `app.css:115` | O toast some em 2,8 s qualquer que seja o tamanho do texto. `SESSION_GONE_MSG` (~150 caracteres) não dá para ler nesse tempo (WCAG 2.2.1). Sem `aria-live`, o leitor de tela não anuncia | Duração `max(4 s, 60 ms × caracteres)`, pausa no hover, `role="status"` (sucesso) e `role="alert"` (erro). Mensagens críticas viram aviso fixo |
| M4 | `host.js:78-80` | "Sessão restaurada. A pergunta foi pausada: clique em Retomar…" é uma instrução **necessária** e fica só 2,8 s na tela | Usar `showNotice` (fixo, com ✕), não toast |
| M5 | `common.js:41-54`, `common.js:213-227`, `common.js:233-252` | Diálogos sem `role="dialog"`/`aria-modal`/título acessível, sem foco preso, sem Esc. Clique fora = cancelar, mas sem retorno do foco. Em `confirmDialog` o foco inicial vai para o botão **destrutivo** (`common.js:52`): um Enter apressado exclui o quiz, remove o participante ou encerra o quiz | `role="dialog" aria-modal="true" aria-labelledby`, foco preso no diálogo, Esc = Cancelar, foco inicial em **Cancelar** nos destrutivos e devolução do foco a quem abriu |
| M6 | `app.css:46`, `play.css:13`, `admin.html:22`, `common.js:117` | `--bad` (#e5484d) como **cor de texto** sobre branco = 3,91:1 (falha). Afeta "Excluir"/"Remover", os erros do celular, o erro do login e o toast vermelho (texto branco sobre #e5484d, também 3,91:1) | Criar `--bad-ink: #b4232a` (6,5:1) para texto e usar no fundo do toast de erro |
| M7 | `play.html:31-32` | O campo de código não tem rótulo (só `placeholder`). O erro (`.pv-err`) não é anunciado | `aria-label="Código da sala"` (ou `<label class="sr-only">`) e `aria-live="polite"` no `.pv-err`. Também `inputmode="text"` e `autocomplete="one-time-code"` não ajudam aqui; manter `autocapitalize` |
| M8 | `editor.js:94`, `editor.js:98-101`, `editor.js:118-119`, `editor.html:23` | `<label>` sem `for`, ou sem campo: Pergunta, Tempo, Pontuação, Imagem de capa. As alternativas só têm `placeholder`. Todos os rádios se chamam "Correta" (o leitor de tela diz "Correta, 1 de 4") | Associar `for`/`id` (ou envolver o campo no label). `aria-label="Texto da alternativa A"` e `aria-label="Alternativa A é a correta"` |
| M9 | `editor.js:6-23`, `editor.html:14` | "Alterações não salvas…" aparece a cada tecla e parece erro. "Erro ao salvar" não diz o motivo nem o que fazer (o toast de espaço some em 2,8 s). O status não tem `aria-live` | **"Salvando…"** → **"Salvo neste navegador às 14:32"** → erro fixo: **"Não salvo: o espaço do navegador está cheio. Faça um Backup e exclua quizzes antigos."** `role="status"` |
| M10 | `editor.js:25-31` | As pendências são uma lista sem link. Em um quiz de 30 perguntas, achar "Pergunta 17: há alternativas sem texto" exige rolar e contar | Cada pendência vira link que rola até o cartão e o destaca. Badge "Pendente" no cabeçalho do cartão da pergunta (o Kahoot marca o slide incompleto) |
| M11 | `admin.html:236`, `admin.html:131-159` | O painel recria as três listas a cada 10 s: quem navega por teclado ou leitor de tela perde o foco e a posição (WCAG 2.4.3) | Só trocar o HTML se o conteúdo mudou (como o telão já faz em `host.js:148`) e preservar o foco pelo `data-*` do elemento focado |
| M12 | `admin.html:123`, `admin.html:150` | Se `/api/sessions` falha (servidor dormindo ou reiniciando), "Sessões ao vivo" simplesmente some. O apresentador conclui que não há sessão | Faixa: **"Não foi possível falar com o servidor. Tentando de novo a cada 10 s…"** |
| M13 | `admin.html:18-26`, `host.js:9`, `common.js:20` | Depois de um reinício, o telão manda para o login **sem explicar o motivo**, e o login aparece no projetor. A ajuda "É a senha que você definiu na hospedagem (variável `ADMIN_PASSWORD`)" é técnica para o apresentador que não instalou a ferramenta. O botão Entrar não mostra estado de carregamento | Com `?next=/host/…`: **"O servidor foi reiniciado e você precisa entrar de novo. Depois do login, voltamos ao telão para retomar o quiz."** Ajuda: **"Use a senha da ferramenta. Se não souber, fale com quem administra o Quiz ao Vivo na sua área."** Botão "Entrando…" desabilitado durante o envio. Dica operacional: tirar o projetor do espelhamento antes de digitar |
| M14 | `play.css:55-58`, `host.html:23,27,43,50,56`, `host.html:59,69` | Não há `prefers-reduced-motion`. O texto pulsa indefinidamente (`.pulse`) e há spinner, "pop" dos nomes, deslizamento da classificação e transições. O pulso infinito também conflita com WCAG 2.2.2 | Ver trecho em UX-15 |
| M15 | `app.css:57`, `host.html:25-26` | Foco visível só em campos. Nos chips da sala de espera, o "✕ Remover" tem `opacity: 0` e só aparece no hover: é invisível ao foco e inacessível no toque | `:focus-visible` padronizado (ver UX-15). `.chip button:focus-visible { opacity: 1 }` |
| M16 | `host.js:30` | Se o **telão** perde a conexão, só a barra de controles (14 px, às vezes oculta) mostra "Reconectando…". O palco continua com o estado velho e o timer local continua correndo | Indicador discreto no `.s-top` ("Sem conexão: reconectando…") e timer congelado até voltar |
| M17 | `host.js:25` | Sem cópia neste navegador, o telão mostra "Sessão não encontrada (o servidor pode ter sido reiniciado)." sem dizer o que fazer | **"Esta sessão não está mais no servidor e não há cópia dela neste navegador (a cópia fica no navegador que iniciou a sessão). Inicie uma nova sessão pelo painel."** |
| M18 | `common.js:62`, `common.js:68`, `editor.js:46-48` | Erros de imagem genéricos. Um HEIC no desktop dá "Não foi possível ler a imagem." O processamento só deixa o quadro a 50% de opacidade, sem texto | **"Não foi possível abrir esta imagem. Se ela veio de um iPhone (HEIC), salve como JPG e tente de novo."** · **"Esse arquivo não é uma imagem. Use JPG, PNG, WebP ou GIF."** · Durante o processamento: **"Preparando imagem…"** |
| M19 | `play-ui.js:75`, `play-ui.js:88`, `host.js:123`, `editor.js:42` | Todas as imagens têm `alt=""`. Quando a imagem **é** a pergunta ("Qual é este equipamento?"), quem usa leitor de tela fica sem a pergunta | Campo opcional "Descrição da imagem (lida por leitores de tela)" por pergunta e na capa. Decisão de produto (UX-21) |
| M20 | `admin.html:139` | As pendências do quiz ficam num `title` (tooltip), que não abre por teclado nem no toque | Link "Ver pendências" que abre o editor (ou expande a lista) |

### 2.3 Gravidade BAIXA

| # | Onde | Problema | Sugestão |
|---|---|---|---|
| B1 | `admin.html:50,102,109,117` | Status com gênero misturado: "Encerrado · salvo" e "Interrompida" | Tudo referente a *sessão*: **"Encerrada · salva"**, **"Encerrada · não salva"**, **"Encerrada · sem respostas"**, **"Interrompida"** |
| B2 | `host.js:272`, `common.js:209`, `admin.html:111`, `admin.html:119` | Nomes variam: "Administração › Resultados", "painel", "telão", "Abrir painel", "Apresentação" (título da aba). O admin não tem nenhum título "Administração" | Glossário: **Painel** (`/admin`), **Telão** (`/host`), **Sala** (código). "Resultado salvo em **Painel › Resultados**." Botão "Abrir telão" |
| B3 | `admin.html:91` | "Não foi possível salvar **sozinho** o resultado…" | **"Não foi possível salvar automaticamente o resultado de {quiz}: falta espaço. Clique em Salvar resultado para escolher o que fazer."** |
| B4 | `admin.html:117` | Texto de "Interrompida" longo para uma célula de tabela | **"O servidor reiniciou. Abra o telão para retomar de onde parou (cópia de {hora})."** |
| B5 | `common.js:270-273` | O diálogo de espaço não diz o que acontece ao **Cancelar** | Acrescentar: **"Se cancelar, este resultado não é salvo, mas você pode exportá-lo em Excel ou CSV enquanto a sessão estiver no servidor."** |
| B6 | `play-ui.js:106` | Na resposta incorreta não há subtítulo nem incentivo | **"Não foi dessa vez. Bora para a próxima!"** e, com pontuação individual ligada, "Você está em 12º". Ver UX-20 |
| B7 | `host.js:189` | "↻ Reiniciar" na sala de espera ("Remove as pontuações") quando ainda não há pontuação confunde | Esconder na sala de espera ou renomear "Limpar sala" (se esse é o objetivo) |
| B8 | `app.css:50`, `editor.js:87-90`, `admin.html:142-146` | Botões-ícone do editor com ~29×37 px, colados ao "✕ Excluir". Os botões pequenos do painel têm ~42 px de altura (abaixo de 44). Uso de desktop, risco baixo | `.icon { min-width: 40px; min-height: 40px }`, com espaçamento maior antes do ✕ |
| B9 | `host.html:95,103-104,108`, `editor.js:84-90` | Botões só com símbolo (⛶ ▾ ☰ ✕ ⧉) usam `title`, e o leitor de tela lê o caractere ("multiplicação") | `aria-label` em cada um |
| B10 | `preview.html:117`, `preview.html:55` | Etapas são `<li>` clicáveis (sem teclado). A indentação com espaços some no HTML | `<button>` dentro do `<li>`. Recuo via CSS |
| B11 | `preview.html:139` | A prévia não se atualiza quando o editor salva em outra aba | Escutar o evento `storage` e redesenhar a etapa atual |
| B12 | `host.js:157-164` | O timer do telão não muda de cor nos últimos 5 s (o do celular muda) | Mesma classe `.low` com cor de alerta e contraste ≥ 3:1 |
| B13 | `host.js:243-250` | Atalhos (Espaço/→, P, F, H) não aparecem na tela | Linha de ajuda no rodapé dos controles ou tecla "?" com lista |
| B14 | `admin.html:209` | "Excluir este quiz?" sem o nome do quiz | **"Excluir “{título}”? Isso não pode ser desfeito. Se quiser guardar, faça um Backup antes."** |
| B15 | `host.js:109` | Código com 6 caracteres seguidos | Agrupar visualmente 3+3 ("ABC 123"), sem mudar o código digitado |

---

## 3. Melhorias propostas (para aprovação do PM)

Ordenadas por **recomendação** (impacto ÷ esforço, com prioridade para quem protege o evento ao vivo e os dados).
**Esforço:** P = até 2 dias · M = 3 a 5 dias · G = 6 a 10 dias (1 desenvolvedor). **Decisão** = precisa de decisão de produto (PO/PM) ou de outra área antes de implementar.

**Coluna "Versão":** **Agora** = correção da versão atual, pode entrar já. **3.0.0** = faz parte da nova versão (identidade visual nova + marca do cliente, seções 5 e 6). **Agora → 3.0.0** = recomendo fazer já e a 3.0.0 absorve (os valores já são compatíveis com os tokens da seção 6).

| ID | Melhoria | Problemas | Esforço | Impacto | Decisão? | Versão |
|---|---|---|---|---|---|---|
| **UX-01** | **Contraste AA nas cores das alternativas, na classificação/pódio e nas mensagens de erro** (texto escuro na amarela e no ouro/prata/bronze, tons mais escuros em A/D/F, `--bad-ink` para texto) | A1, A2, M6 | P | Alto | Não (só validar visualmente as cores com o PO) | Agora → 3.0.0 |
| **UX-02** | **Gabarito seguro:** desligar a cada pergunta, rótulo "aparece no telão", opção de exibir só na gaveta | A3 | P | Alto | Não | Agora |
| **UX-03** | **"Exportar os antigos" só apaga depois de confirmar o download** (aviso de permissão, progresso, pergunta final). Avaliar um Excel único com várias abas | A4, B5 | P | Alto | Não (formato único é opcional, com o Desenvolvedor) | Agora |
| **UX-04** | **Passador de slides e trava contra avanço duplo** (PageDown/Enter, ~800 ms) | A5 | P | Alto | Não | Agora |
| **UX-05** | **Faixa de entrada grande e persistente no telão** ("Entre em …/join · código") em todas as fases com entradas liberadas. Código agrupado 3+3 | M1, B15 | P | Alto | Não | Agora → 3.0.0 |
| **UX-06** | **Estados de conexão no celular:** prazo e "Tentar de novo" em "Entrando…", overlay que bloqueia a tela antiga durante a desconexão, textos novos de espera e de fim dos 10 min, "Tentar de novo" na sala bloqueada, `aria-live` | A6 | M | Alto | Não | Agora |
| **UX-07** | **Responder com uma mão:** "Confirmar" fixo no rodapé e seleção sem recriar a tela (foco preservado) | A7 | M | Alto | **Sim**, só a parte opcional: resposta com **um toque** na escolha única | Agora |
| **UX-08** | **Pergunta nova sem correta pré-marcada** (a validação passa a acusar) | A8 | P | Alto | **Sim** (pequena: muda o comportamento padrão do editor) | Agora |
| **UX-09** | **Sala de espera para 250:** mais recentes primeiro (ou últimos N + "+X"), nomes maiores | M2 | P | Médio | Não | Agora |
| **UX-10** | **Textos e erros de imagem do editor** (texto da 1.3 ajustado, HEIC, não-imagem, "Preparando imagem…") | 1.3, M18 | P | Médio | Não | Agora |
| **UX-11** | **Toast e avisos:** duração proporcional ao texto, `aria-live`, mensagens críticas (restauração) como aviso fixo | M3, M4 | P | Médio | Não | Agora |
| **UX-12** | **Diálogos acessíveis:** `role="dialog"`, foco preso, Esc, foco inicial em Cancelar nos destrutivos, retorno do foco | M5 | P | Médio | Não | Agora |
| **UX-13** | **Login com contexto:** mensagem ao vir do telão, ajuda não técnica, estado "Entrando…". Opcional: "restam N tentativas" | M13 | P | Médio | **Sim**, só a parte "restam N tentativas" (Segurança) | Agora |
| **UX-14** | **Editor acessível e status de salvamento claro** (rótulos associados, nomes das alternativas/corretas, "Salvando… / Salvo às HH:MM / Não salvo: motivo", `aria-live`) | M8, M9, B8, B9 | P | Médio | Não | Agora |
| **UX-15** | **Movimento reduzido e foco visível** em todas as telas (`prefers-reduced-motion`, `:focus-visible`, ✕ dos chips visível ao foco) | M14, M15 | P | Médio | Não | Agora → 3.0.0 |
| **UX-16** | **Painel estável:** não redesenhar sem mudança (foco preservado) e faixa "servidor não responde" | M11, M12 | P | Médio | Não | Agora |
| **UX-17** | **Telão ciente da conexão:** indicador de desconexão no palco, timer congelado, mensagem com orientação quando não há cópia. Timer muda de cor nos últimos 5 s | M16, M17, B12 | P | Médio | Não | Agora |
| **UX-18** | **Pendências clicáveis** que levam à pergunta e badge "Pendente" no cartão. "Ver pendências" no painel | M10, M20 | M | Médio | Não | Agora |
| **UX-19** | **Terminologia e microcopy unificados** (Painel/Telão/Sala, status no feminino, textos B3, B4, B14, B7) | B1, B2, B3, B4, B7, B14 | P | Baixo | Não (o glossário deve ser validado pelo PO) | Agora |
| **UX-20** | **Feedback motivacional no celular:** incentivo no erro, posição e "a X pts do Nº lugar" depois de cada pergunta (se a pontuação individual estiver ligada) | B6 | P | Médio | **Sim** (mostrar posição a cada pergunta muda a dinâmica) | Agora |
| **UX-21** | **Descrição de imagem (texto alternativo)** opcional por pergunta e na capa | M19 | M | Médio | **Sim** (novo campo no quiz, entra em `quiz.js:32-40`, no backup e na planilha do E3) | Agora |
| **UX-22** | **Prévia do telão** ao lado da prévia do celular, com atualização automática e etapas navegáveis por teclado. Na 3.0.0, mostra a marca do cliente | B10, B11 | M | Médio | **Sim** (escopo da prévia) | 3.0.0 |
| **UX-23** | **Pré-leitura antes das alternativas:** a pergunta aparece sozinha por 3 a 5 s com "Prepare-se" e depois as alternativas e o tempo (padrão Kahoot) | — | M | Médio | **Sim** (muda o fluxo da pergunta e o cálculo do tempo no servidor; configurável por quiz?) | Agora |
| **UX-24** | **Pódio com suspense** (revela 3º, 2º e 1º em sequência). Combina com o épico E6 (som) | — | M | Médio | **Sim** (junto com E6) | 3.0.0 |
| **UX-25** | **Atalhos visíveis no telão** (linha de ajuda ou tecla "?") | B13 | P | Baixo | Não | Agora |
| **UX-26** | **Personalização de marca por quiz:** cor de fundo + logo, texto legível calculado automaticamente, avisos de contraste e de logo pouco visível, prévia. Aplicada na entrada (sala de espera do telão, tela de nome e de aguardo no celular) e, como opção, nas perguntas e no pódio. Detalhes na seção 5 | Pedido de clientes | G | Alto | **Sim** (abrangência, cor de destaque, tema reaproveitável, SVG; ver 5.8) | 3.0.0 |
| **UX-27** | **Tokens de design 3.0** (cores, superfícies, estados, alternativas, espaçamento, raio, sombra) em CSS custom properties, com camada de tema que a marca do cliente sobrescreve. Migração das cores fixas de `host.html`, `play.css` e `preview.html` para tokens. Detalhes na seção 6 | A1, A2, M6 + base do UX-26 | M | Alto | **Sim** (aprovar a direção visual e a cor primária) | 3.0.0 |
| **UX-28** | **Fonte nova:** Atkinson Hyperlegible Next (SIL OFL 1.1), hospedada no próprio servidor, com a pilha do sistema como reserva | — | P | Médio | **Sim** (fonte web ou só a do sistema; ver 6.2) | 3.0.0 |
| **UX-29** | **Escala tipográfica do telão baseada na altura da tela (vh)** e tamanho mínimo de texto projetado (inclusive pílulas, contador e nomes) | M1, M2 + legibilidade a distância | P | Alto | Não | 3.0.0 (pode antecipar) |
| **UX-30** | **Biblioteca de componentes 3.0:** botões, campos, cartões, badges, toast, diálogo, botão de alternativa, chip e timer com medidas padronizadas (alvo ≥ 44 px, ≥ 48 px no celular) | B8 + consistência | M | Médio | Não | 3.0.0 |

**Pacote mínimo recomendado para a próxima sprint (≈ 6 a 8 dias):** UX-01 a UX-05, UX-08 e UX-10. São todos P, de alto impacto, e quase nenhum depende de decisão.

**Pacote da versão 3.0.0 (≈ 4 a 5 semanas, 1 desenvolvedor), nesta ordem:** UX-27 (tokens) → UX-28 (fonte) → UX-29 (escala do telão) → UX-30 (componentes) → **UX-26 (marca do cliente, que depende dos tokens)** → UX-22 (prévia do telão com marca) → UX-24 (pódio, junto com o E6). A marca do cliente fica muito mais barata e segura **depois** dos tokens: sem eles, as cores do palco estão espalhadas em ~30 valores fixos em `host.html`, `play.css` e `preview.html`, e cada um teria de ser sobrescrito à mão.

### 3.1 O que Kahoot!, Mentimeter e Slido fazem bem e como trazer para cá (sem copiar a identidade)
| Prática do mercado | Quem | Como fica aqui |
|---|---|---|
| Instrução de entrada sempre visível no alto da tela ("acesse … e use o código …"), inclusive durante as perguntas, para quem chega atrasado | Mentimeter, Slido | UX-05 |
| Sala de espera que destaca quem acabou de entrar, para a pessoa se ver no telão | Kahoot! | UX-09 |
| Pergunta exibida sozinha por alguns segundos antes das alternativas (todos leem ao mesmo tempo, o que é justo com a pontuação por velocidade) | Kahoot! | UX-23 |
| Resposta com um toque na escolha única | Kahoot! | UX-07 (decisão) |
| Feedback no celular depois de cada pergunta com posição e distância para o próximo ("você está a 120 pts do 3º") | Kahoot! | UX-20 |
| Revelação do pódio em sequência, com tensão | Kahoot! | UX-24 |
| Tipografia grande e enxuta no telão, com alto contraste | Mentimeter | UX-01, UX-05 |
| Declaração e cuidado com acessibilidade (leitor de tela no celular do participante) | Mentimeter | UX-07, UX-12, UX-14, UX-15, UX-21 |
| Prévia do que o público vê no telão durante a criação | Mentimeter, Kahoot! | UX-22 |

**O que já fazemos melhor e deve ser mantido:** o texto das alternativas aparece **no celular** (no Kahoot só aparecem formas e cores, o que obriga a olhar o telão e é pior para baixa visão). A pessoa reconecta com a mesma pontuação. Há gabarito privado (com a correção de UX-02), classificação controlada por pergunta e "Salvar e reiniciar".

### 3.2 Trechos de referência

**UX-15: movimento reduzido e foco (em `app.css`):**
```css
:focus-visible { outline: 3px solid #fff; outline-offset: 2px; box-shadow: 0 0 0 6px #17172b; } /* visível sobre claro e escuro */
input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--brand); box-shadow: none; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; scroll-behavior: auto !important; }
  .pulse { animation: none; }
}
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
```

**UX-05: faixa de entrada no telão (estrutura):**
```html
<div class="joinbar" aria-hidden="false">
  Entre em <b>quiz.empresa.com/join</b> · código <b class="code">ABC 123</b>
</div>
```
```css
.joinbar { font-size: clamp(1rem, 1.4vw, 1.6rem); font-weight: 800; background: rgba(255,255,255,.14); border-radius: 999px; padding: .4rem 1.2rem; }
.lobby .joinbar { font-size: clamp(1.4rem, 2.2vw, 2.4rem); }
```

**UX-11: toast (em `common.js`):**
```js
el.setAttribute('role', bad ? 'alert' : 'status');
const ms = Math.max(4000, msg.length * 60);
```

**UX-12: foco inicial seguro (em `confirmDialog`):**
```js
bg.querySelector(danger ? '[data-r="0"]' : '[data-r="1"]').focus();
bg.addEventListener('keydown', e => { if (e.key === 'Escape') { bg.remove(); resolve(false); } });
```

---

## 4. Parecer sobre o texto da história 1.3

**Texto atual** (`editor.js:43`): "JPG, PNG, GIF ou WebP (reduzida automaticamente) — ou arraste aqui"

**Parecer: APROVADO COM AJUSTES.** A troca cumpre o critério de aceite da 1.3: não diz mais "até 5 MB" e informa a redução automática. Antes de fechar a história, peço três ajustes:

1. **Concordância e clareza:** "(reduzida automaticamente)" fica solto depois de uma lista de formatos (plural), e o leitor não sabe *o que* é reduzido. Também vale dizer que arquivos grandes são aceitos, porque essa era a dúvida que o "até 5 MB" criava.
2. **Comportamentos que surpreendem:** a imagem é convertida para JPEG com fundo branco (`common.js:76-78`). Assim, **GIF animado fica parado** e **fundo transparente de PNG fica branco**. Quem escolhe GIF quase sempre espera animação.
3. **Ordem dos formatos:** os mais comuns primeiro (JPG, PNG, WebP) e o GIF por último, porque é o que tem ressalva.

**Texto aprovado para implementar:**

- Linha de ajuda (abaixo do botão "Adicionar imagem" / "Adicionar capa"):
  > **JPG, PNG, WebP ou GIF. Imagens grandes são reduzidas automaticamente. Você também pode arrastar o arquivo até aqui.**
- Segunda linha, menor e em cinza (`.muted`):
  > **GIFs animados ficam sem animação e fundos transparentes ficam brancos.**

Versão curta, se o espaço do cartão da pergunta for um problema (coluna 1fr em telas estreitas):
> **JPG, PNG, WebP ou GIF · reduzimos o tamanho automaticamente · ou arraste aqui**
> (com a segunda linha sobre GIF e transparência mantida)

Fora do escopo da 1.3, mas no mesmo componente (UX-10): mensagens de erro para HEIC e para arquivo que não é imagem, e o estado "Preparando imagem…". Também recomendo, numa história futura, avisar que **cada imagem ocupa espaço do navegador** (por volta de 100 a 250 KB depois da redução), já que o limite real é o `localStorage`, e não o tamanho do arquivo.

---

## 5. Personalização de marca (UX-26, versão 3.0.0)

**Objetivo:** o cliente reconhece a própria marca no telão e no celular, sem que o apresentador consiga, sem querer, deixar a tela ilegível. O princípio é: **o apresentador escolhe a cor e o logo; o sistema garante a legibilidade.**

### 5.1 Onde aplicar

| Tela | O que muda | Recomendação |
|---|---|---|
| **Sala de espera do telão** (`host.js:106-115`) | Fundo na cor do cliente, logo grande acima do título, texto em cor automática | **Sempre**, quando a marca estiver ligada. É o pedido central e a tela que fica mais tempo projetada |
| **QR code e código da sala** | O QR **continua preto sobre a caixa branca** (`host.html:15`). Nunca tingir o QR nem colocá-lo direto sobre a cor do cliente: QR colorido ou sem margem branca falha na leitura com projetor | Caixa branca fixa. O código grande usa a cor de texto automática |
| **Celular: tela de nome** (`play.html:49-58`) | Fundo na cor do cliente, logo acima do cartão branco. O cartão (campo e botão) continua branco | Sempre. O cartão branco garante o contraste do formulário seja qual for a cor |
| **Celular: aguardo e encerramento** (`play-ui.js:73-81`, `play-ui.js:130-138`) | Fundo + logo + texto automático | Sempre |
| **Celular: tela de código** (`/join` sem código, `play.html:28-39`) | Nenhuma: ainda não se sabe qual é o quiz | Tema padrão |
| **Telão: perguntas, revelação, classificação** | Fundo na cor do cliente e logo **pequeno** no canto superior (no `.s-top`). As **cores das alternativas não mudam**: são o código visual da resposta (letra + cor) e já têm contraste calculado | **Opção** "Usar também durante as perguntas e no pódio", **ligada por padrão**. A troca de identidade no meio da apresentação estranha mais do que ajuda |
| **Telão: pódio** | Fundo do cliente + logo. Ouro, prata e bronze fixos, com texto escuro (UX-01) | Junto com a opção acima |
| **Celular: perguntas e resultado** | Só o fundo. Sem logo, porque a tela é pequena e o espaço é da pergunta e do botão Confirmar. As telas verde e vermelha de acerto/erro não mudam | Junto com a opção acima |
| **Painel e editor** | Nenhuma (área de trabalho do apresentador) | Tema padrão 3.0 |

### 5.2 Campos no editor (novo cartão "Aparência", ao lado de "Configurações" em `editor.html:28`)

| Campo | Controle | Padrão | Regras |
|---|---|---|---|
| **Usar a marca do cliente neste quiz** | Interruptor (checkbox `role="switch"`) | Desligado | Desligado = tema padrão 3.0. Quizzes antigos e backups sem o campo abrem desligados |
| **Logo** | Mesmo componente de imagem do editor, com "Adicionar logo", "Trocar" e "Remover" | Vazio | Opcional. Formatos e redução em 5.4 |
| **Fundo do logo** | Botões de opção: "Automático" · "Sem fundo" · "Placa branca" | Automático | "Placa branca" põe o logo sobre um retângulo branco arredondado. "Automático" decide pelo contraste (5.3) |
| **Cor de fundo** | Seletor de cor (`<input type="color">`) + campo de texto com o código + 8 sugestões prontas | Cor primária do tema 3.0 (`#1d2a6b`) | Aceita `#RGB` e `#RRGGBB`. Código inválido → mensagem no campo e a última cor válida é mantida |
| **Usar também durante as perguntas e no pódio** | Checkbox | Ligado | Desligado = marca só na entrada e no encerramento |
| **Prévia** | Miniaturas lado a lado: "Telão: sala de espera" e "Celular: entrada", atualizadas na hora | — | Mostra o resultado do contraste (5.3) |
| **Voltar ao padrão** | Botão secundário | — | Limpa cor e logo, com confirmação |

**Sugestões de cor prontas** (todas com contraste ≥ 7:1 para o texto automático): azul-marinho `#1d2a6b`, azul `#0b4fa8`, petróleo `#0d5c63`, verde `#14532d`, vinho `#7a1f3d`, grafite `#2b2f36`, laranja-escuro `#9a3412`, roxo `#4c1d95`. São só atalhos: qualquer cor pode ser digitada.

### 5.3 Legibilidade automática e avisos

**Cor do texto calculada, sem escolha manual.** Sobre a cor do cliente, o sistema usa **branco (#ffffff) ou preto (#000000)**, o que der mais contraste. Matematicamente, o pior caso dessa regra é **4,58:1** (cor de luminância relativa ≈ 0,18). Ou seja, **o texto sempre passa no AA**, seja qual for a cor escolhida.
```js
const lin = c => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const lum = hex => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const textOn = bg => contrast('#ffffff', bg) >= contrast('#000000', bg) ? '#ffffff' : '#000000';
```

**Regras para o tema aplicado (o Desenvolvedor deve seguir):**
1. **Sobre a cor do cliente, nunca usar `opacity` em texto.** Hoje vários textos usam opacidade .75 a .9 (`host.js:109`, `play.css:17`). Com cor livre, isso derruba o contraste abaixo de 4,5:1. A hierarquia vem do tamanho e do peso, não da transparência.
2. Superfícies (pílulas, chips, caixas de mensagem) usam a **cor do texto com 12% de opacidade** sobre o fundo. Assim combinam com qualquer cor e o texto em cima mantém ≥ 4,5:1, porque o fundo muda pouco.
3. Fundo **sólido**. O gradiente atual (`play.css:2`, `host.html:10`) não entra no tema do cliente, porque um gradiente que clareia pode quebrar o contraste calculado numa das pontas. Se o PM quiser profundidade, só uma vinheta que **escurece** as bordas, e só quando o texto for branco (assim o contraste aumenta).
4. Botões primários sobre o fundo do cliente (celular: "Confirmar resposta") usam **fundo = cor do texto e texto = cor do cliente**. O contraste é o mesmo, ≥ 4,58:1.
5. Elementos de estado (verde/vermelho do resultado, alternativas, ouro/prata/bronze, aviso de reconexão) **não seguem o tema**: têm cores próprias com contraste já resolvido.

**Mensagens de contraste no editor (embaixo da cor):**

| Situação | Mensagem | Estilo |
|---|---|---|
| Contraste ≥ 7:1 | **"Texto em branco · contraste 9,8:1. Ótimo para projetor."** (ou "em preto") | Badge verde |
| 4,58 a 7:1 | **"Texto em preto · contraste 5,2:1. Legível, mas em sala muito clara o projetor pode apagar a tela. Cores mais escuras ou mais claras funcionam melhor."** | Badge amarelo |
| Cor muito clara (luminância > 0,7, ex.: amarelo-claro, branco) | **"Fundos muito claros perdem força no projetor. Se puder, teste na sala antes do evento."** | Aviso informativo |
| Cor parecida com o verde ou vermelho de acerto/erro | Sem aviso: essas telas têm fundo próprio | — |

> Nenhuma cor é **bloqueada**: a regra branco/preto garante o AA. Os avisos só orientam para o projetor, onde o contraste real cai.

**Logo pouco visível sobre o fundo.** Ao enviar o logo, o navegador calcula a luminância média dos pixels **não transparentes** e compara com a cor de fundo:
- Contraste < 3:1 (por exemplo, logo azul-escuro sobre fundo azul-marinho): em "Automático", o sistema usa a **placa branca** e mostra **"Seu logo ficaria pouco visível sobre esta cor, então ele aparece sobre uma placa branca. Para mudar, escolha Sem fundo."**
- Logo sem transparência (JPG ou PNG com fundo sólido): placa desnecessária. Mostrar **"Este logo tem fundo próprio. Para ficar integrado à cor escolhida, use um PNG com fundo transparente."**

### 5.4 Logo: formatos, redução e espaço no navegador

Hoje `uploadImage` (`common.js:66-79`) converte **tudo** para JPEG com fundo branco. Para logo isso não serve: a transparência some e o logo vira um retângulo branco. O logo precisa de um caminho próprio:

| Item | Regra |
|---|---|
| Formatos aceitos | PNG (recomendado, com transparência), WebP, JPG e SVG. O SVG é **convertido em PNG no navegador** e nunca é guardado nem servido como SVG, para evitar scripts embutidos e diferenças de renderização |
| Redução | Lado maior **512 px** (cobre a exibição de até ~12vh com folga em tela 1080p). Saída em **WebP com transparência** quando o navegador suportar e **PNG** quando não (o Safari não gera WebP pelo `canvas`) |
| Tamanho guardado | Meta ≤ **80 KB**. Se passar de **150 KB**, reduzir para 384 px e tentar de novo. Se ainda passar, mensagem: **"Não conseguimos deixar o logo leve o suficiente. Use um arquivo mais simples (PNG com poucas cores) e tente de novo."** |
| Recomendação ao usuário (ajuda do campo) | **"PNG com fundo transparente, na horizontal, com pelo menos 400 px de largura. Também aceita WebP, JPG e SVG. O logo é reduzido automaticamente."** |
| Exibição: sala de espera do telão | Altura máx. **12vh**, largura máx. 30vw, proporção mantida |
| Exibição: canto do telão nas perguntas | Altura máx. **6vh** |
| Exibição: celular | Altura máx. **56 px**, largura máx. 60% da tela |
| Espaço | O logo fica dentro do quiz no `localStorage`, como as imagens. Se faltar espaço, vale a mesma mensagem do `QuizStore.save` (`common.js:97`) |
| Reuso entre quizzes | Fora da v1. Hoje o apresentador pode **duplicar** um quiz que já tem a marca. Ver decisão D-UX26-3 |

### 5.5 Dados e impacto técnico (para o Desenvolvedor e o PO)
- Novo objeto no quiz: `branding: { enabled: false, bg: '#1d2a6b', logo: null, logoPlate: 'auto' | 'none' | 'white', scope: 'all' | 'entry' }`.
- **Precisa entrar na lista fechada de campos aceitos pelo servidor** (`quiz.js:32-40` e padrões em `common.js:103,110`), senão é descartado ao iniciar a sessão. A mesma armadilha está registrada no E4.
- O logo deve seguir o caminho das imagens (separado ao iniciar a sessão e servido em `/img/:code/:id`, com o tipo PNG/WebP preservado) e entrar em `/api/sessions/:code/info` (o celular precisa dele antes de entrar).
- **Restauração depois de reinício:** como as imagens, o logo não vai na cópia de segurança. `withLocalImages` (`host.js:60-68`) também precisa repor o logo a partir do quiz local.
- Backup JSON, duplicação e importação levam o campo. Quizzes antigos abrem com `enabled: false`.
- Pré-visualização (`preview.html`) aplica a marca no celular simulado e, com a UX-22, no telão.
- Testes: contraste calculado (unitário) para as 8 cores sugeridas + casos-limite (`#777777`, `#ffff00`, `#000000`, `#ffffff`).

### 5.6 Como o tema do cliente sobrescreve os tokens
A marca do cliente só troca **os tokens do palco** (seção 6.3). Não toca nos tokens de estado, de alternativas nem da área de trabalho.
```js
// ao renderizar o telão ou o celular de um quiz com branding.enabled
const root = document.documentElement.style;
const ink = textOn(b.bg);
root.setProperty('--stage-bg', b.bg);
root.setProperty('--stage-bg-2', b.bg);                 // sólido: sem gradiente no tema do cliente
root.setProperty('--stage-ink', ink);
root.setProperty('--stage-ink-2', ink);                 // sem texto "apagado" sobre cor livre
root.setProperty('--stage-surface', ink === '#ffffff' ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.10)');
root.setProperty('--stage-cta-bg', ink);
root.setProperty('--stage-cta-ink', b.bg);
document.body.dataset.theme = 'client';
```

### 5.7 Textos (microcopy) do cartão "Aparência"
- Título: **"Aparência"** · subtítulo: **"Mostre a marca do cliente no telão e no celular dos participantes."**
- Interruptor: **"Usar a marca do cliente neste quiz"**
- Logo: botão **"Adicionar logo"**. Ajuda: o texto da tabela 5.4.
- Fundo do logo: **"Automático"** (dica: "Usamos uma placa branca se o logo ficar pouco visível") · **"Sem fundo"** · **"Placa branca"**
- Cor: rótulo **"Cor de fundo"** · campo de texto **"Código da cor"** com placeholder **"#1D2A6B"** · erro: **"Use o formato #RRGGBB, por exemplo #0B4FA8."**
- Abrangência: **"Usar também durante as perguntas e no pódio"** · dica: **"Desmarcado, a marca aparece só na entrada e no encerramento."**
- Prévia: **"Prévia: telão"** / **"Prévia: celular"**
- Restaurar: **"Voltar ao padrão"** → confirmação: **"Remover o logo e a cor deste quiz e voltar à aparência padrão?"** [Cancelar] [Voltar ao padrão]

### 5.8 Decisões pendentes para o PM
| # | Pergunta | Recomendação de CX |
|---|---|---|
| D-UX26-1 | A marca vale só na entrada (pedido literal) ou na apresentação inteira? | Opção por quiz, **ligada por padrão para a apresentação inteira** (5.1) |
| D-UX26-2 | Permitir uma segunda cor (destaque) para botões? | **Não na v1.** Uma cor + texto automático cobre o pedido e não abre espaço para combinações ilegíveis |
| D-UX26-3 | Guardar "temas de cliente" reaproveitáveis entre quizzes? | **Depois.** Duplicar o quiz resolve hoje. Um tema compartilhado depende do armazenamento no servidor (item 10 do RICE) |
| D-UX26-4 | Aceitar SVG? | Sim, **sempre convertido em PNG** no navegador |
| D-UX26-5 | Uso da marca de terceiros | Lembrete ao Jurídico: a marca é do cliente e fica só no navegador do apresentador e na memória do servidor durante a sessão. Nenhuma ação de produto é necessária |

---

## 6. Identidade visual 3.0 (UX-27 a UX-30, para decisão do PM)

### 6.1 Diagnóstico da identidade atual
- **Cor:** a primária roxa (`#5b3df5`) e o fundo roxo do palco (`#120b3a` → `#3a24c4` → `#7a2fb8`) deixam o produto **visualmente parecido com o Kahoot!**, cuja marca é roxa. Para uma ferramenta corporativa que vai receber a marca do cliente, uma base mais neutra e sóbria funciona melhor.
- **Cores fixas espalhadas:** há ~30 valores fixos fora das variáveis (`host.html:9-86`, `play.css:2`, `preview.html:10-12`, gradientes do pódio em `host.js:140`). Sem centralizar, a marca do cliente vira remendo.
- **Tipografia:** só a fonte do sistema (Segoe UI no Windows, Roboto no Android, SF no iOS). Cada telão e cada celular mostram uma fonte diferente. No telão, o tamanho se baseia em **largura** (vw), o que é ruim para projetor: em 4:3 ou 16:10 o texto encolhe, e o fator que limita a leitura a distância é a **altura** da tela.
- **Contraste:** falhas em alternativas, pódio e texto de erro (A1, A2, M6).
- **Espaçamentos e raios:** valores soltos (10, 12, 14, 16, 18, 20, 22 px de raio; espaçamentos em rem, vh e px misturados).

### 6.2 Tipografia

**Recomendação (opção A): Atkinson Hyperlegible Next**, com a pilha do sistema como reserva.
- **Licença:** SIL Open Font License 1.1 (Braille Institute). Uso comercial, embutir e hospedar no próprio servidor são permitidos. É preciso manter o arquivo de licença junto da fonte.
- **Por quê:** foi desenhada para **leitura por pessoas com baixa visão**. Ela diferencia bem os caracteres que se confundem (I/l/1, O/0, rn/m), o que ajuda em nomes no ranking e em leitura a distância no telão. É neutra o bastante para não competir com a marca do cliente. Tem família variável (pesos de 200 a 800) e acentuação completa do português.
- **Peso na página:** hospedar só o subconjunto latino em **woff2 variável** (estimativa de 40 a 80 KB, a medir), servido pelo próprio Express com cache longo, mais `font-display: swap` (o texto aparece na hora com a fonte do sistema e troca quando a fonte chega; na rede ruim do celular, ninguém espera). **Não usar o CDN do Google Fonts:** evita enviar o IP dos participantes a terceiros (LGPD) e bloqueio por firewall corporativo.
- **Números:** ranking, pontos e timer usam `font-variant-numeric: tabular-nums`. Se o Desenvolvedor confirmar que a fonte não tem algarismos tabulares, esses elementos usam a fonte do sistema.

**Opção B (custo zero): manter a pilha do sistema** (`ui-sans-serif, system-ui, "Segoe UI", Roboto, …`), aplicando só a nova escala e os pesos. Não acrescenta nenhum byte, mas a aparência continua variando por aparelho e não ganha a legibilidade extra.

**Opção descartada:** Inter (OFL 1.1). É excelente em interfaces, mas não traz vantagem de legibilidade a distância sobre a opção A e é muito comum em produtos SaaS (não diferencia).

```css
@font-face {
  font-family: "Atkinson Hyperlegible Next";
  src: url("/fonts/atkinson-next-latin-var.woff2") format("woff2");
  font-weight: 200 800; font-style: normal; font-display: swap;
}
```

**Escala tipográfica:**

| Token | Área de trabalho (painel/editor) | Celular | Uso |
|---|---|---|---|
| `--fs-xs` | 0,8125rem (13 px) | 0,875rem (14 px) | Legendas, badges. **Mínimo absoluto** |
| `--fs-sm` | 0,875rem (14 px) | 0,9375rem (15 px) | Ajuda de campo, metadados |
| `--fs-md` | 1rem (16 px) | 1rem (16 px) | Corpo, campos (≥ 16 px evita zoom no iOS) |
| `--fs-lg` | 1,25rem (20 px) | 1,2rem (19,2 px) | Alternativa no celular (negrito = **texto grande**, só precisa de 3:1, folga extra) |
| `--fs-xl` | 1,5rem (24 px) | 1,375rem (22 px) | Pergunta no celular, títulos de seção |
| `--fs-2xl` | 2rem (32 px) | 1,75rem (28 px) | Títulos de página, "Resposta correta!" |

**Telão: escala baseada na altura (vh)**, com mínimo e máximo em rem. Valores aproximados para uma tela de 1080 px de altura entre parênteses.

| Token | Valor | Uso |
|---|---|---|
| `--tv-caption` | `clamp(1.125rem, 2.8vh, 2.25rem)` (≈ 30 px) | **Mínimo do telão:** pílulas, contador, nomes nos chips, "X de Y responderam" |
| `--tv-body` | `clamp(1.25rem, 3.4vh, 2.75rem)` (≈ 37 px) | Mensagens, instrução de entrada, linhas do ranking |
| `--tv-option` | `clamp(1.375rem, 4.2vh, 3.25rem)` (≈ 45 px) | Texto das alternativas |
| `--tv-question` | `clamp(1.75rem, 5.8vh, 4.5rem)` (≈ 63 px) | Pergunta |
| `--tv-title` | `clamp(2rem, 7vh, 5.5rem)` (≈ 76 px) | Título do quiz, "Classificação", "Fim do quiz!" |
| `--tv-display` | `clamp(3rem, 13vh, 9rem)` (≈ 140 px) | Código da sala, timer |

> **Regra prática para o telão:** a altura da letra deve ser de pelo menos ~1/150 da distância até a última fileira. Numa sala com a última fileira a 12 m e uma tela de ~2 m de altura, isso dá algo em torno de 40 px de fonte em 1080p, que é o `--tv-body`. Por isso nada no telão fica abaixo de `--tv-caption`. Hoje, pílulas e chips usam 16 px e a instrução de entrada usa 14 px (UX-29).

**Pesos:** 400 corpo · 600 rótulos e botões · 700 ênfase e alternativas · 800 títulos do telão e código. **Entrelinha:** 1,5 corpo · 1,2 títulos e telão. **Largura de linha:** pergunta no telão com no máximo ~38 caracteres por linha (`max-width: 38ch`).

### 6.3 Paleta e tokens (CSS custom properties prontos para o Dev)

**Direção proposta: "Palco azul-noite, trabalho neutro".** O palco (telão e celular) passa a ter fundo azul-noite profundo e alto contraste. A área de trabalho (painel e editor) fica neutra e clara. Primária **índigo-azul**, que se afasta do roxo do Kahoot! e combina com a maioria das marcas corporativas que o cliente vai aplicar por cima. As 6 cores das alternativas continuam vivas e reconhecíveis (com os ajustes da UX-01).

Contrastes calculados pela fórmula da WCAG 2.1 (texto normal ≥ 4,5:1; grande ≥ 3:1; componentes ≥ 3:1):

| Token | Valor | Par avaliado | Contraste | Resultado |
|---|---|---|---|---|
| `--color-primary` | `#3b3fd8` | texto branco sobre ele / ele sobre branco | **7,27:1** | AAA |
| `--color-primary-hover` | `#2f32b0` | texto branco | **9,5:1** | AAA |
| `--color-primary-soft` | `#e8e9fc` | `--color-primary` sobre ele | **6,06:1** | AA |
| `--ink` | `#14142b` | sobre `--surface` (#fff) | **18,0:1** | AAA |
| `--ink-2` (texto secundário) | `#5c5c75` | sobre `#fff` / sobre `--surface-2` | **6,48:1** / **5,90:1** | AA |
| `--surface-2` (fundo da área de trabalho) | `#f4f4f8` | `--ink` sobre ele | **16,4:1** | AAA |
| `--border-input` | `#8a8aa3` | borda de campo sobre `#fff` | **3,36:1** | AA (componente, 1.4.11) |
| `--border` (divisórias decorativas) | `#dcdce6` | — | decorativo | Isento |
| `--success` | `#0b7f3e` | texto branco | **5,10:1** | AA |
| `--success-ink` / `--success-soft` | `#0a6b34` / `#dcf7e7` | texto sobre o fundo suave | **5,84:1** | AA |
| `--danger` | `#c8303a` | texto branco | **5,33:1** | AA |
| `--danger-ink` / `--danger-soft` | `#a8202a` / `#fde3e4` | texto sobre o fundo suave / sobre branco | **5,95:1** / **7,23:1** | AA |
| `--warning` / `--warning-ink` | `#f5a524` / `#3b2500` | texto escuro sobre âmbar | **7,09:1** | AAA |
| `--warning-soft` / `--warning-soft-ink` | `#fff3d6` / `#8a5a00` | texto sobre o fundo suave | **5,37:1** | AA |
| `--stage-bg` | `#0f1535` | texto branco | **17,7:1** | AAA |
| `--stage-bg-2` (fim do gradiente padrão) | `#1d2a6b` | texto branco | **13,2:1** | AAA |
| `--stage-ink-2` (texto secundário no palco) | `#c9cdf2` | sobre `--stage-bg` / `--stage-bg-2` | **11,4:1** / **8,5:1** | AAA (sem `opacity`) |
| `--stage-surface` | `rgba(255,255,255,.10)` | texto branco sobre a mistura com `--stage-bg-2` | **9,8:1** | AAA |
| `--focus-ring-stage` | `#ffd166` | anel de foco sobre `--stage-bg` | **12,3:1** | AA (componente) |
| `--opt-1` A | `#c8303a` | texto branco | **5,33:1** | AA |
| `--opt-2` B | `#2f6fec` | texto branco | **4,56:1** | AA (no limite: no celular a alternativa em negrito ≥ 19,2 px conta como texto grande, então sobra margem) |
| `--opt-3` C | `#e9a100` | **texto escuro** `#14142b` | **8,0:1** | AAA |
| `--opt-4` D | `#0b7f3e` | texto branco | **5,10:1** | AA |
| `--opt-5` E | `#8e4ec6` | texto branco | **5,18:1** | AA |
| `--opt-6` F | `#c2501a` | texto branco | **4,71:1** | AA |
| `--rank-1/2/3` | `#f5b301` / `#a9b4c2` / `#d08a4f` | **texto escuro** `#14142b` | **9,5 / 8,4 / 6,2:1** | AAA / AAA / AA |

```css
/* ===== Quiz ao Vivo 3.0.0: tokens ===== */
:root {
  /* tipografia */
  --font-sans: "Atkinson Hyperlegible Next", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --fw-regular: 400; --fw-medium: 600; --fw-bold: 700; --fw-black: 800;
  --fs-xs: .8125rem; --fs-sm: .875rem; --fs-md: 1rem; --fs-lg: 1.25rem; --fs-xl: 1.5rem; --fs-2xl: 2rem;
  --lh-body: 1.5; --lh-tight: 1.2;
  --tv-caption: clamp(1.125rem, 2.8vh, 2.25rem);
  --tv-body:    clamp(1.25rem, 3.4vh, 2.75rem);
  --tv-option:  clamp(1.375rem, 4.2vh, 3.25rem);
  --tv-question:clamp(1.75rem, 5.8vh, 4.5rem);
  --tv-title:   clamp(2rem, 7vh, 5.5rem);
  --tv-display: clamp(3rem, 13vh, 9rem);

  /* área de trabalho (painel/editor) */
  --color-primary: #3b3fd8; --color-primary-hover: #2f32b0; --color-primary-soft: #e8e9fc; --on-primary: #ffffff;
  --ink: #14142b; --ink-2: #5c5c75;
  --surface: #ffffff; --surface-2: #f4f4f8;
  --border: #dcdce6; --border-input: #8a8aa3;
  --focus-ring: var(--color-primary);

  /* estados (não mudam com a marca do cliente) */
  --success: #0b7f3e; --success-ink: #0a6b34; --success-soft: #dcf7e7;
  --danger:  #c8303a; --danger-ink:  #a8202a; --danger-soft:  #fde3e4;
  --warning: #f5a524; --warning-ink: #3b2500; --warning-soft: #fff3d6; --warning-soft-ink: #8a5a00;

  /* palco (telão e celular): SÓ estes tokens são sobrescritos pela marca do cliente */
  --stage-bg: #0f1535; --stage-bg-2: #1d2a6b;
  --stage-ink: #ffffff; --stage-ink-2: #c9cdf2;
  --stage-surface: rgba(255,255,255,.10);
  --stage-cta-bg: #ffffff; --stage-cta-ink: #3b3fd8;
  --focus-ring-stage: #ffd166;

  /* alternativas (fixas: código visual da resposta) */
  --opt-1: #c8303a; --opt-2: #2f6fec; --opt-3: #e9a100; --opt-4: #0b7f3e; --opt-5: #8e4ec6; --opt-6: #c2501a;
  --opt-ink: #ffffff; --opt-3-ink: #14142b;

  /* pódio */
  --rank-1: #f5b301; --rank-2: #a9b4c2; --rank-3: #d08a4f; --rank-ink: #14142b;

  /* espaçamento (base 4 px) */
  --space-1: .25rem; --space-2: .5rem; --space-3: .75rem; --space-4: 1rem;
  --space-5: 1.5rem; --space-6: 2rem; --space-7: 3rem; --space-8: 4rem;

  /* raio, sombra, alvo de toque, movimento */
  --radius-sm: 8px; --radius-md: 12px; --radius-lg: 16px; --radius-xl: 24px; --radius-pill: 999px;
  --shadow-1: 0 1px 2px rgba(15,21,53,.08), 0 2px 8px rgba(15,21,53,.06);
  --shadow-2: 0 8px 32px rgba(15,21,53,.18);
  --tap-min: 44px; --tap-min-mobile: 48px;
  --dur-fast: 120ms; --dur-base: 220ms; --ease: cubic-bezier(.2,.8,.2,1);

  /* compatibilidade com o CSS atual (migração gradual; remover ao fim da 3.0.0) */
  --brand: var(--color-primary); --brand-ink: var(--on-primary); --brand-soft: var(--color-primary-soft);
  --ok: var(--success); --bad: var(--danger); --warn: var(--warning);
  --muted: var(--ink-2); --line: var(--border); --card: var(--surface); --bg: var(--surface-2);
  --o1: var(--opt-1); --o2: var(--opt-2); --o3: var(--opt-3); --o4: var(--opt-4); --o5: var(--opt-5); --o6: var(--opt-6);
}
@media (prefers-reduced-motion: reduce) { :root { --dur-fast: 0ms; --dur-base: 0ms; } }

/* palco padrão; com a marca do cliente, --stage-bg-2 = --stage-bg (sólido) */
.stage, body.play { background: linear-gradient(160deg, var(--stage-bg) 0%, var(--stage-bg-2) 100%); color: var(--stage-ink); }
.o3, .pv-opt.o3, .hopt.o3, .opt-chip.o3 { color: var(--opt-3-ink); }
.lbrow:nth-child(-n+3), .pod .blk { color: var(--rank-ink); }
```

> **Importante para o Dev:** o bloco de compatibilidade no fim de `:root` permite trocar os tokens **sem reescrever todo o CSS de uma vez**. Os seletores atuais (`var(--brand)`, `var(--o1)`…) passam a receber os valores novos. Depois, os valores fixos de `host.html`, `play.css` e `preview.html` migram para os tokens do palco, e esse é o passo que habilita a marca do cliente.

### 6.4 Componentes (UX-30): medidas e estados

| Componente | Especificação 3.0 |
|---|---|
| **Botão** (primário, secundário, fantasma, perigo) | Altura mín. `--tap-min` (44 px) no desktop e `--tap-min-mobile` (48 px) no celular. Raio `--radius-md`. Peso 600. Perigo = texto `--danger-ink` (secundário) ou fundo `--danger` (confirmação). Desabilitado: `opacity .5` + `cursor: not-allowed` (isento de contraste, mas manter rótulo claro). Foco: anel de 3 px `--focus-ring` com afastamento de 2 px |
| **Botão-ícone** | 44×44 px mínimo, com `aria-label`. Ícones destrutivos separados dos demais por `--space-3` |
| **Campo** | Altura 48 px, borda 1 px `--border-input` (3,36:1), raio `--radius-md`, rótulo sempre visível acima (nunca só placeholder), ajuda em `--fs-sm` `--ink-2`, erro em `--danger-ink` com ícone + texto, ligado por `aria-describedby` |
| **Cartão** | `--surface`, borda `--border`, `--shadow-1`, raio `--radius-lg`, padding `--space-5` |
| **Badge** | `--fs-xs` peso 700, pares suaves da tabela 6.3 (todos ≥ 4,5:1) |
| **Toast** | Fundo `--ink` (sucesso/info) ou `--danger` (erro), texto branco (18:1 / 5,33:1), `role="status"`/`"alert"`, duração ≥ 4 s proporcional (UX-11) |
| **Diálogo** | `role="dialog"`, `aria-modal`, título `--fs-xl`, ações à direita com a segura como primária e foco inicial em Cancelar nos destrutivos (UX-12). Largura 480 px, raio `--radius-xl` |
| **Alternativa (celular)** | Altura mín. 64 px, `--fs-lg` peso 700, raio `--radius-lg`, letra em selo de 36 px, seleção = borda 3 px `--stage-ink` + ✓ no selo (não só cor) |
| **Alternativa (telão)** | `--tv-option`, padding `2.2vh 1.6vw`, raio `--radius-lg`. Correta = contorno 6 px `--stage-ink` + ✓. Demais = opacidade .35 |
| **Chip de participante (telão)** | `--tv-caption` peso 700, `--stage-surface`, raio `--radius-pill` |
| **Pílula de informação (telão)** | `--tv-caption`, `--stage-surface`, sem `opacity` no texto |
| **Timer** | Número `--tv-display` no telão, 48 px no celular. Nos últimos 5 s, anel em `--warning` (contraste com `--stage-bg` ≥ 3:1) e número com o mesmo tom claro |
| **Faixa de entrada (telão)** | `--tv-body` (sala de espera: `--tv-title`), `--stage-surface`, código em `--tv-display` na sala de espera (UX-05) |

### 6.5 Como avaliar a direção antes de implementar (sugestão ao PM)
1. O Desenvolvedor aplica só o bloco `:root` acima (com o bloco de compatibilidade) num ambiente de teste: cerca de meio dia, sem mexer em layout.
2. Teste em uma sala real com projetor: última fileira lê a pergunta, as alternativas, o código e o ranking? Conferir as alternativas C (amarela) e B (azul) com a luz acesa.
3. Teste no celular ao sol (área externa) e com o tamanho de fonte do sistema no máximo.
4. Testar três marcas de cliente reais com a regra da seção 5.3 (uma escura, uma clara e uma de saturação média) e verificar o aviso de logo.
5. Decisões do PM: **(a)** aprovar a direção "palco azul-noite" e a primária `#3b3fd8`; **(b)** fonte A (Atkinson Hyperlegible Next) ou B (sistema); **(c)** abrangência da marca do cliente (D-UX26-1).

---

## Parecer CX sobre a 3.0.0 (05/12/2026)

Revisão rápida das decisões visuais tomadas pelo Desenvolvedor sem passar pelo CX. **Nenhum item é bloqueante para publicar a 3.0.0.** Dois ajustes são recomendados (itens 3 e 4), de preferência ainda na 3.0.0 por serem curtos; se não couberem, vão para a 3.0.1.

| # | Decisão | Parecer | Gravidade se não ajustar |
|---|---|---|---|
| 1 | Superfície no sentido oposto em cores médias | **Aprovada** | — |
| 2 | Pausa escurece/clareia conforme a cor do texto | **Aprovada** | — |
| 3 | "Automático" do fundo do logo | **Aprovada com ajuste** (logo claro) | Média, não bloqueante |
| 4 | Barra superior quebra em 1280×720 com logo | **Aceitável na 3.0.0**, correção de CSS recomendada | Baixa, não bloqueante |
| 5 | Sem a versão curta da ajuda da H24 em 375 px | **Aceitável** | Baixa |

### 1. Superfícies sobre a cor do cliente: aprovada
A regra da 5.3 tinha um erro meu: em cores de luminância média, escurecer sob texto preto (ou clarear sob texto branco) aproxima a superfície do texto. Conferi `branding.js:98-110` e os tokens `app.css:72-73, 259-260`: o sistema calcula a mistura padrão e, se ela der menos de 4,5:1, usa a mistura no sentido oposto (14%), que só **afasta** a superfície do texto. Em `#777777` (texto preto) a pílula vai de ~3,9:1 para ~6,1:1. Para o usuário, o efeito é só uma pílula um pouco mais clara que o fundo em vez de mais escura, o que não muda a leitura. A decisão é feita por cálculo, não por lista de cores, e o teste confere que os valores de `branding.js` e de `app.css` são os mesmos. Atualizar a regra 2 da 5.3 com esse comportamento.

### 2. Pausa com marca: aprovada
`app.css:75`: texto branco recebe sobreposição preta a 80%; texto preto recebe branca a 85%. Nos dois casos o fundo se afasta do texto e o contraste só aumenta, inclusive sobre as alternativas coloridas que ficam por baixo (a sobreposição deixa passar só 15 a 20% da cor). Efeito colateral aceito: durante a pausa a cor do cliente quase some e, com texto preto, o telão fica quase branco (mais luz na sala escura). Como a pausa é curta e o objetivo dela é "ninguém responde agora", isso é aceitável.

### 3. "Automático" do fundo do logo: aprovada com ajuste
A forma de calcular está correta e é a que a 5.3 pediu: média de luminância dos pixels visíveis, ponderada pela transparência, calculada uma vez no editor (`branding.js:124-135`), placa só quando o contraste com o fundo for < 3:1 (`branding.js:114-119`), e logo sem transparência nunca ganha placa (`logoOpaque`) e recebe a mensagem de "fundo próprio". Também está certo o servidor não decodificar a imagem e só confiar no número calculado.

**Ajuste necessário:** só existe placa **branca** (não há placa escura no código). Com um logo **claro** (versão negativa/branca, muito comum em manuais de marca) sobre uma cor **clara** (amarelo, por exemplo), o "Automático" coloca o logo branco sobre a placa branca: continua invisível e a mensagem do editor (`editor.js:284`) diz que o problema foi resolvido, o que é falso.
- **Correção mínima (recomendada na 3.0.0):** em `needsPlate`, só usar a placa branca se o logo tiver contraste ≥ 3:1 com o branco (`Contrast.contrastFromLuminance(b.logoLum, 1) >= 3`). Quando o logo é claro e o fundo também, sem placa e com outra mensagem: **"Seu logo é claro e ficaria pouco visível sobre esta cor. Escolha uma cor de fundo mais escura ou envie a versão colorida do logo."**
- **Melhoria (3.1):** placa escura (por exemplo, `--color-ink` com o mesmo raio) para logos claros, com a opção "Placa escura" no rádio.
- Não é bloqueante porque a prévia do editor mostra o resultado na hora e o caso já era ilegível sem a placa; mas a mensagem enganosa deve sair.

### 4. Barra superior em 1280×720 com logo: aceitável, com correção simples recomendada
Em 1280×720 a linha precisa de cerca de 1.250 a 1.450 px (logo até 20vw = 256 px, duas pílulas, faixa de entrada em `--tv-body` e a pílula "👥") e só há ~1.200 px. Como `.s-top` usa `flex-wrap: wrap` (`host.html:21`), o último item desce sozinho. Nada fica escondido nem sobreposto e o `fitStage` desconta a altura, então **não bloqueia**; o custo é visual (uma pílula solta) e ~4vh a menos para a pergunta.

**Correção (só CSS, `host.html`, logo abaixo da regra `.joinbar` da linha 24):**
```css
/* barra superior: a faixa de entrada quebra por dentro (2 linhas) antes de empurrar a pílula 👥 para baixo */
.s-top > .joinbar { flex: 1 1 0; min-width: min-content; max-width: max-content; }
```
- Por que funciona: na distribuição em linhas, a faixa passa a contar pelo menor tamanho possível (o endereço sem quebra), então tudo cabe numa linha; depois ela cresce até o tamanho natural. Em 1080p o resultado é **idêntico** ao atual (`max-width: max-content`); em 1280×720 a faixa vira duas linhas ("Entre em …/join" / "· código ABC 123", que já é `nowrap`) e a "👥" fica no lugar.
- Limite: com endereço muito longo ou em projetor 4:3 (1024×768) a quebra ainda pode acontecer. Nesse caso o comportamento atual (descer de linha, sem cortar) é o desejado; **não** trocar por `flex-wrap: nowrap`, que cortaria conteúdo na lateral (`body { overflow-x: hidden }`).
- Verificar em 1280×720 com o `PUBLIC_URL` real e logo horizontal, e em 1920×1080 (sem mudança).

### 5. Versão curta da ajuda da H24 em 375 px: aceitável
O critério era opcional ("pode ser usada", `backlog-v3.md:756`) e o editor é usado quase sempre no computador. Condição: em 375 px o texto longo quebra em linhas sem sair do cartão e a segunda linha mantém ≥ 4,5:1. Se isso estiver ok, fica para a 3.1 sem prejuízo.

### Para o Product Owner (se o PM aprovar)
- **Ajuste 3.0.0 ou 3.0.1:** logo claro sobre cor clara: não aplicar a placa branca e trocar a mensagem (item 3). P (< 0,5 d).
- **Ajuste 3.0.0 ou 3.0.1:** regra `.s-top > .joinbar` em `host.html` (item 4). P (< 1 h com verificação).
- **3.1:** opção "Placa escura" no fundo do logo; versão curta da ajuda da H24.
- **Documentação:** atualizar a regra 2 da seção 5.3 com a superfície no sentido oposto (item 1).

---

## Parecer CX sobre a 3.1.0 (06/12/2026)

Revisão rápida para a homologação do PM, feita no código (`app.css`, `host.html`/`host.js`, `play.css`, `editor.html`/`editor.js`, `branding.js`, `preview.html`) e comparada com `docs/escopo-v3.1.md` e a Validação do PM em `docs/backlog-v3.1.md`. **Nenhum item é bloqueante.** Há três ajustes curtos recomendados ainda na 3.1.0 (2a, 2b e 4a, só texto e CSS). Se não couberem, vão para a 3.1.1.

| # | Tema | Parecer | Gravidade se não ajustar |
|---|---|---|---|
| 1 | Palco branco (tokens, borda, seleção) | **Aprovar** | — |
| 2 | Cartão "Aparência" | **Aprovar com ajuste** (aviso de contraste com imagem; prévia do telão corta o código) | Média, não bloqueante |
| 3 | Domine no lugar da Merriweather | **Aprovar** (o PM precisa registrar o desvio do escopo) | — |
| 4 | Capa: QR, escala 80–200%, código | **Aprovar com ajuste** (fundo do código sobre imagem) | Média, não bloqueante |

### 1. Palco branco: aprovar
Conferi os valores em `app.css:55-61`. `#3f3f55` dá 10,2:1 sobre o branco e 8,7:1 sobre `#ececf2`. `#14142b` dá 15,3:1 sobre `#ececf2`, e o CTA `#3b3fd8` com texto branco fica em ~7,3:1. O timer em alerta (`--danger-ink`) fica em 7,2:1. Tudo passa do mínimo de 7:1 do escopo, com folga para a perda de contraste do projetor com a luz acesa.
- **Borda de 2 px `#5c5c75`** (`play.css:28`, `--opt-border`): 6,5:1 contra o branco. É o que separa a amarela C (~2,2:1 contra o branco) e a prata do pódio (~2,1:1) do fundo. Resolve o risco de a forma da alternativa sumir no telão.
- **Seleção no celular** (`play.css:33`): a borda passa de cinza para quase preto, ganha um contorno de 3 px, o selo mostra ✓ e a alternativa cresce 1%. São quatro sinais, e nenhum depende só de cor (WCAG 1.4.1). Fica bem distinguível da borda cinza das não selecionadas, inclusive na amarela. A correta (`play.css:38`) segue a mesma lógica.
- Observação sem ajuste: `#ececf2` contra o branco dá só 1,19:1. No projetor, pílulas, chips e linhas da classificação viram "texto solto", sem forma visível. O texto continua com 15:1, então a leitura não piora. Se o investidor estranhar na verificação em sala, escurecer para `#e2e2ea` (texto ~14:1, secundário ~8:1) numa 3.1.x.

### 2. Cartão "Aparência": aprovar com ajuste
**O que está bom:**
- A introdução (`editor.html:52`) diz com clareza que a personalização vale só para a capa e que durante o quiz tudo fica branco e preto.
- O rótulo "Imagem de fundo (só no telão)" (`editor.html:65`) e a nota "No celular a capa usa sempre esta cor" (`:63`) deixam claro onde a imagem aparece.
- A nota do tamanho, "No celular os tamanhos não mudam" (`:91`), está correta.
- As fontes aparecem escritas na própria fonte, com "(padrão)" na Atkinson.
- "Escurecer / clarear" tem os extremos rotulados e mostra o valor em texto ("20% mais escuro").
- O "Voltar ao padrão" pede confirmação e explica o que será removido.
- O aviso de contraste tem as três faixas certas (`editor.js:243-247`), não bloqueia nada e mostra a razão numérica.
- A sugestão automática deixa de mudar a cor do texto depois que o apresentador escolhe uma (`editor.js:263-267`), e o texto de ajuda (`:83`) explica esse comportamento.

**Ajuste 2a (média): o aviso com imagem não diz onde está o problema.** Hoje, com imagem, o aviso aparece assim: "Contraste baixo: … (pior caso entre o telão, com a imagem, e o celular, com a cor de fundo: 3,8:1)" (`editor.js:290`). O texto é técnico e não diz se o apresentador deve mexer na cor de fundo ou no escurecer/clarear. Correção em `editor.js:290` (os valores `c.tv` e `c.phone` já existem em `Branding.contrastInfo`):
```js
const where = !b.bgImage ? ` · ${fmtRatio(c.ratio)}:1`
  : c.level === 'ok' ? ` no telão e no celular · ${fmtRatio(c.ratio)}:1`
  : c.phone < c.tv ? ` no celular, que usa a cor de fundo · ${fmtRatio(c.phone)}:1`
  : ` no telão, sobre a imagem · ${fmtRatio(c.tv)}:1`;
```
Na mesma linha de microcopy, em `editor.js:246`: **"Contraste muito baixo: o texto e o código da sala podem ficar ilegíveis"**. Assim o apresentador entende o que perde se ignorar o aviso.

**Ajuste 2b (média): a prévia do telão corta o código a partir de ~120%.** `.mini-join` (`app.css:230`) usa `nowrap` com reticências. Com o tamanho acima de ~120%, a miniatura mostra "código AB…". No telão real, o `fitLobby` quebra a linha e reduz a escala, e nada é cortado. O apresentador pode achar que o código vai sumir e desistir de aumentar a escala. Isso também fere a Definição de Pronto ("prévia = palco real"). Correção:
- `app.css:230`: em `.mini-join`, trocar `white-space: nowrap; overflow: hidden; text-overflow: ellipsis;` por `white-space: normal; overflow-wrap: anywhere;`.
- `editor.js:324`: envolver `código ABC 123` em `<b class="nowrap">…</b>`, como já é feito no telão.

**Baixa (pode ficar para depois):**
- Com o controle "Escurecer / clarear" desabilitado, a saída mostra só "–" (`editor.js:280`). Trocar por "adicione uma imagem".
- Em `editor.html:91`, acrescentar "Se não couber, o telão reduz o texto automaticamente".
- O `#bContrast` com `aria-live` anuncia a cada passo dos controles deslizantes. Aceitável por enquanto.
- Não há como voltar à sugestão automática de cor do texto depois de escolher uma. Sugestão para depois: link "Usar branco/preto automático".

### 3. Domine no lugar da Merriweather: aprovar
A Domine é serifada, foi desenhada para leitura em tela e tem altura-x grande e traço mais encorpado que a Merriweather. Isso favorece a leitura a distância no telão e mantém o tom institucional/editorial que justificava a serifada na lista. A licença é SIL OFL (`fonts/OFL-domine.txt` presente), o arquivo é variável 400–700 e é auto-hospedado. Como opção de capa, é equivalente ou melhor.
**Condição de processo, sem impacto de UX:** o escopo 1.1 diz que "não se troca por outra hoje". O PM precisa registrar a troca como decisão. Hoje nenhum documento em `docs/` cita a Domine; só o comentário em `branding.js:19`. Também falta conferir os acentos (critério 8) com "Ação, Atenção, Pódio, Ç" em 400 e 700.

### 4. Capa: aprovar com ajuste
- **QR:** fica fora de qualquer personalização. Caixa `var(--surface)` branca (`host.html:44`), QR preto, sombra. Largura `min(40vh, 34vw)`: ~430 px em 1080p e ~307 px em 1024×768 (4:3), o equivalente a ~60 cm numa tela de 2 m, o que dá leitura folgada a 5 m. O QR não encolhe com a escala: quando falta altura, é o texto que reduz (`host.js:238-246`). Essa é a prioridade certa. Observação baixa: a zona de silêncio dá ~2 módulos (`server.js:195` com `margin: 1` mais `padding: 1.4vh`), abaixo dos 4 recomendados. Na prática, os leitores de celular aceitam, porque a caixa é branca. Se algum celular falhar na verificação em sala, subir `margin` para 2 em `server.js:195`.
- **Escala 80–200%:** o piso `max(var(--tv-caption), …)` está em todos os textos da capa (`host.html:36-40`). O `fitLobby` reduz a escala até caber, sem cortar nada, em 16:9 e em 4:3. A medição é refeita quando a fonte da capa termina de carregar (`host.js:262`) e quando a tela muda de tamanho. O código usa `nowrap`, e a frase de entrada quebra antes dele. Aprovado.
- **Ajuste 4a (média): código da sala sobre imagem de fundo.** O código fica numa faixa com só 10–12% da cor do texto por cima do fundo (`--client-surface`). O aviso de contraste usa a luminância **média** da imagem. Uma imagem com áreas claras e escuras pode dar "Bom contraste" e, mesmo assim, deixar o código sobre uma área clara, ilegível do fundo da sala justamente para quem não consegue usar o QR. Correção (só CSS, `host.html`, logo após a linha 40):
  ```css
  /* capa com imagem: a faixa do código ganha a cor de fundo (quase sólida), cujo contraste com o texto o aviso já garante (caso do celular) */
  [data-brand-image] .lobby .joinbar.big { background: color-mix(in srgb, var(--client-bg) 88%, transparent); }
  ```
  A faixa continua com a cor do cliente, e o contraste do código fica igual ao do celular, que já entra no aviso. Sem imagem, nada muda. Aplicar a mesma regra à `.mini-join` em `app.css` para a prévia acompanhar.
- Quando o apresentador ignora um aviso "muito baixo", o código fica ilegível por decisão dele (decisão 6 do escopo: avisar sem bloquear). O QR na caixa branca continua funcionando como saída. Isso é aceitável, e o microcopy da 2a deixa a consequência explícita.

### Para o Product Owner (se o PM aprovar)
- **3.1.0 ou 3.1.1:** aviso de contraste diz onde está o problema (telão ou celular) e cita o código no "muito baixo" (2a). P (< 1 h).
- **3.1.0 ou 3.1.1:** prévia do telão quebra a linha em vez de cortar o código (2b). P (< 1 h).
- **3.1.0 ou 3.1.1:** faixa do código com fundo quase sólido quando há imagem, no telão e na prévia (4a). P (< 1 h com verificação em 16:9 e 4:3).
- **Decisão do PM:** registrar a troca Merriweather → Domine no escopo e conferir os acentos.
- **Depois:** textos auxiliares do cartão (baixa), "usar branco/preto automático", `--stage-surface` mais escura se o projetor apagar as pílulas, zona de silêncio do QR se algum celular falhar.
