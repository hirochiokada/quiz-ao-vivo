# Backlog da versão 3.2.0: Quiz ao Vivo (logo novo, Conceito B "Q de votos")

**Autor:** Product Owner · **Data:** 07/12/2026 · **Base:** produção 3.1.0
**Fonte da verdade:** `docs/decisao-logo.md` (citado como "Decisão §"). Apoio: `docs/proposta-logo.md` ("Proposta §"), `docs/logo/conceito-B.svg` e `docs/logo/conceito-B-icone.svg`.
**Escopo:** só a fase **"Agora" (3.2.0)** da Decisão §3. Itens "Próximo" e "Depois" (favicon.ico e apple-touch-icon raster, assinatura no telão, lockup na capa padrão do telão, símbolo no rodapé do `/admin`, wordmark em curvas, INPI, indicador de carregamento) **não entram**.
**Estimativa:** P = até meio dia · M = cerca de 1 dia · G = mais de 1 dia.
**IDs:** as histórias usam o prefixo **L** (L01 a L06) para não colidir com os nomes "H06" etc. já usados nos testes da 3.1.0 (`design.test.js`, `server.test.js`). Os testes novos devem citar o ID da história (ex.: `test('L01: ...')`).

## Premissas do PO (decididas conforme a Decisão do PM; registrar e seguir)
- **PR-01. Arquivo do favicon:** `favicon.svg` fica na **raiz do projeto** (mesma pasta de `server.js`, pois `pub = __dirname`, `server.js:207`) e é cópia fiel do desenho de `docs/logo/conceito-B-icone.svg`, **mantendo** o bloco `@media (prefers-color-scheme: dark)` (é ele que troca as cores na aba escura). Pode-se tirar o comentário interno. Rota pública **só** pela lista `STATIC` (`server.js:209-217`), com o mesmo cabeçalho de cache dos demais itens. `/favicon.ico` continua respondendo 204 (`server.js:247`).
- **PR-02. Símbolo inline (header e celular) sem troca de tema:** o SVG inline usa a mesma geometria do ícone (viewBox 64×64, 4 fatias, perna), **com as cores em hexadecimal fixas** (`#3b3fd8`, `#c8303a`, `#e9a100`, `#8e4ec6`, perna `#14142b`) e **sem** o `@media (prefers-color-scheme: dark)`. Motivo: o header (`--surface`) e a tela de código do celular são sempre brancos; com a media query, um sistema em modo escuro deixaria a perna branca sobre fundo branco. Sem `<title>` dentro do SVG inline (ele é `aria-hidden`).
- **PR-03. Montserrat só em `app.css`:** o estilo do wordmark (`font-family: "Montserrat"`) fica apenas em `app.css`, que já declara a `@font-face` (`app.css:9-13`). Nenhum dos arquivos verificados pelo teste H06 (`design.test.js:207-210`: `host.html`, `host.js`, `play.css`, `play-ui.js`, `play.html`, `preview.html`) pode conter a palavra "Montserrat", nem em comentário. O `preview.html` recebe o wordmark só pela classe CSS. Como o `preview.html` é uma tela do produto com header (Decisão §3), **é aceito** que ele passe a baixar a Montserrat; telão (`host.html`) e celular (`play.html`) **não** baixam.
- **PR-04. "Header sem quebra":** significa, em 360 px e 1280 px de largura: sem rolagem horizontal da página; nenhum item cortado, sobreposto ou fora da barra; wordmark "Quiz ao Vivo", selos ("Teste de carga", "Pré-visualização") e rótulos de botões ("Sair", "Entrar como participante", "← Voltar aos quizzes", "Editar quiz") **cada um em uma linha só**. Em 360 px é permitido que os itens da barra passem para uma segunda linha **dentro** da barra. *(CX confere o resultado visual antes da homologação, Decisão §7.)*
- **PR-05. Onde fica o "Sair":** no código atual o botão "Sair" existe só em `admin.html:14`; `stress.html:21` tem o logo e o selo "Teste de carga", sem "Sair". O critério da Decisão §2.5 é aplicado assim: em `stress.html`, o selo; em `admin.html`, o "Sair" e o "Entrar como participante"; nas demais, os itens existentes de cada barra.
- **PR-06. Celular:** o símbolo entra **só na tela de código** (`screenCode`, `play.html:34-47`), inclusive quando ela reaparece com mensagem de erro ("Sala não encontrada."). As telas de nome, aguardo, perguntas, resultado e encerramento do celular **não mudam** nesta versão, com ou sem marca do cliente. O `preview.html` não mostra a tela de código, então não ganha o símbolo.
- **PR-07. Tamanhos:** símbolo de 28 px e wordmark de 1,15 rem no header (Proposta §5, mesmo tamanho de texto do `.logo` atual, `app.css:167`); símbolo de 32 px no celular (Decisão §3).
- **PR-08. Pasta `archive/`:** fora do escopo; não é servida e não deve ser alterada.

## Definição de Pronto (vale para todas)
- Critérios Gherkin da história passam (manual ou automatizado).
- `npm test` passa, **incluindo o teste H06 de `design.test.js:207-213` sem nenhuma alteração**.
- Testes automatizados novos cobrem, no mínimo: (a) as 6 páginas (`admin`, `editor`, `preview`, `stress`, `host`, `play`) com `<link rel="icon" type="image/svg+xml" href="/favicon.svg">`; (b) `GET /favicon.svg` responde 200 com `Content-Type` `image/svg+xml`; (c) nenhum header contém `class="dot"` e `app.css` não tem mais `.logo .dot`; (d) presença do símbolo com `aria-hidden="true"` e do texto "Quiz ao Vivo" no link `.logo` das 4 páginas; (e) presença do símbolo `aria-hidden` na tela de código do `play.html`.
- Header das 4 páginas sem quebra em **360 px e 1280 px** (PR-04), conferido no navegador (emulação de dispositivo) e registrado pelo QA com captura.
- E2E com reinício e loadtest de 250 participantes continuam com 0 erros.
- Nenhuma requisição a domínio externo (aba Rede). Nenhuma dependência nova no `package.json`.
- Nenhum arquivo fora do escopo da história alterado. Sem ® nem ™ em lugar nenhum (Decisão §2.7).

## Ordem de implementação

| Ordem | História | Estim. | Prioridade | Depende de |
|---|---|---|---|---|
| 1 | L01 Favicon SVG em todas as páginas | P | 1 | — |
| 2 | L02 Novo logo no header das 4 telas do produto | M | 1 | — |
| 3 | L03 Acessibilidade do link do logo | P | 1 | L02 |
| 4 | L04 Header sem quebra em 360 px e 1280 px | P | 1 | L02, L03 |
| 5 | L05 Símbolo na tela de código do celular | P | 2 | — |
| 6 | L06 Versão 3.2.0, logo fora das telas do cliente e regressão | P | 3 | todas |

L01, L02 e L05 podem andar em paralelo. L03 e L04 mexem no mesmo trecho de `app.css` que L02 e devem ir juntas na mesma revisão.

---

## L01 Favicon SVG em todas as páginas — P (prioridade 1)
*Como apresentador com painel, editor, telão e prévia abertos em várias abas, quero ver o ícone do Quiz ao Vivo em cada aba, para achar a tela certa de primeira.*

Código: `docs/logo/conceito-B-icone.svg` (origem), `server.js:209-217` (lista `STATIC`), `server.js:247` (`/favicon.ico` 204), `<head>` de `admin.html`, `editor.html`, `preview.html`, `stress.html`, `host.html`, `play.html`. Testes: `server.test.js` (rota) e `design.test.js` (presença do `<link>`).

```gherkin
Cenário: favicon servido pelo próprio servidor
  Quando faço GET /favicon.svg
  Então a resposta é 200 com Content-Type image/svg+xml
  E o corpo é o símbolo do Conceito B (4 fatias #3b3fd8, #c8303a, #e9a100, #8e4ec6 e perna #14142b)
  E o arquivo não referencia nenhuma URL externa nem fonte

Cenário: rota pública só pela lista STATIC
  Então /favicon.svg está na lista STATIC do server.js
  E arquivos da raiz que não estão na lista continuam respondendo 404 (ex.: /tools/woff2.js)

Esquema do Cenário: link do ícone nas 6 páginas
  Quando abro <página>
  Então o <head> contém <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  E a aba do navegador mostra o símbolo do Q de votos
  Exemplos:
    | página                         |
    | /admin (admin.html)            |
    | /admin/quiz/:id (editor.html)  |
    | /admin/preview/:id (preview.html) |
    | /teste-carga (stress.html)     |
    | /host/:code (host.html)        |
    | /join e /j/:code (play.html)   |

Cenário: aba clara e aba escura
  Dado o navegador em tema claro
  Então o ícone mostra a fatia azul #3b3fd8 e a perna #14142b
  Dado o navegador em tema escuro
  Então o ícone mostra a fatia azul #a9abff e a perna branca, sem mudar as outras fatias
  E isso vale no Chrome/Edge e no Firefox

Cenário: favicon.ico continua como antes
  Quando faço GET /favicon.ico
  Então a resposta continua 204 (o .ico raster fica para a 3.2.x)

Cenário: sem requisição externa
  Quando abro qualquer uma das 6 páginas com a aba Rede aberta
  Então a única requisição do ícone é /favicon.svg no próprio domínio
```
- Ver PR-01. O teste novo de presença do `<link>` pode ler as 6 páginas como o `design.test.js` já faz com `read(f)`.

---

## L02 Novo logo no header das 4 telas do produto — M (prioridade 1)
*Como investidor e apresentador, quero ver o símbolo "Q de votos" com o nome Quiz ao Vivo no topo do painel, do editor, da prévia e do teste de carga, para o produto ter uma marca própria e não genérica.*

Código: `admin.html:11`, `editor.html:11`, `preview.html:27`, `stress.html:21` (`<span class="dot">`), `app.css:167` (`.logo`), `app.css:168` (`.logo .dot`, a remover), `app.css:9-13` (`@font-face` Montserrat já existente), `docs/logo/conceito-B.svg` (referência do lockup). Testes: `design.test.js`.

```gherkin
Cenário: lockup no header
  Quando abro /admin, o editor, a prévia ou o teste de carga
  Então o link .logo mostra o símbolo do Q de votos (28 px) seguido do texto "Quiz ao Vivo"
  E "Quiz" e "Vivo" aparecem em Montserrat peso 800 na cor --ink
  E "ao" aparece em Montserrat peso 500 na cor --ink-2
  E o wordmark tem 1,15 rem, em caixa normal (nunca caixa alta)

Cenário: wordmark é texto, não imagem
  Então "Quiz ao Vivo" é texto HTML dentro do link
  E não há <img>, background-image nem texto dentro de SVG para o wordmark

Cenário: estilo só em app.css
  Então a regra de fonte do wordmark está em app.css
  E nenhum dos arquivos host.html, host.js, play.css, play-ui.js, play.html e preview.html contém "Montserrat", "Domine" ou "Oswald"
  E o teste H06 de design.test.js passa sem alteração

Cenário: cores do símbolo fixas
  Então as fatias do símbolo usam #3b3fd8, #c8303a, #e9a100 e #8e4ec6, nessa ordem, e a perna #14142b
  E o símbolo não usa var(--opt-*) nem var(--color-primary)
  E não há verde, rotação diferente da original nem troca de ordem das fatias

Cenário: tema escuro do sistema não afeta o header
  Dado o sistema operacional em modo escuro
  Quando abro /admin
  Então o header continua branco e a perna do Q continua #14142b (visível)

Cenário: bolinha antiga removida
  Então nenhum header contém class="dot"
  E app.css não tem mais a regra .logo .dot

Cenário: fonte só nas telas do produto
  Quando abro /admin com a aba Rede aberta
  Então a Montserrat é baixada de /fonts/montserrat-latin-var.woff2 (mesmo domínio)
  E nenhuma requisição sai para domínio externo

Cenário: sem ® nem ™
  Então o lockup não tem ® nem ™
```
- Ver PR-02, PR-03 e PR-07. O título das páginas (`<title>`) não muda (Proposta §5).
- A área de respiro (1/4 da altura do símbolo, cerca de 7 px) já é coberta pelo padding do `.topbar .inner` (`app.css:166`); o `gap` entre o logo e o selo vizinho não pode ficar abaixo disso.

---

## L03 Acessibilidade do link do logo — P (prioridade 1)
*Como apresentador que usa teclado, leitor de tela ou celular, quero que o link do logo tenha nome claro, área de toque adequada e foco visível, para voltar ao painel sem dificuldade.*

Código: `app.css:167` (`.logo`), `app.css:78` (`--tap-min: 44px`), `app.css:155` (`:focus-visible` com `--focus-ring`), as 4 páginas de L02.

```gherkin
Cenário: nome acessível
  Quando um leitor de tela chega ao link do logo
  Então o nome anunciado é "Quiz ao Vivo" (com espaços entre as palavras, não "QuizaoVivo")
  E o SVG do símbolo tem aria-hidden="true" e não é anunciado
  E o link não tem aria-label que mude esse nome

Cenário: área de toque
  Então o link .logo tem altura mínima de 44 px (min-height: var(--tap-min))
  E o tamanho visual do símbolo (28 px) e do wordmark (1,15 rem) não muda por causa disso

Cenário: foco pelo teclado
  Quando navego com Tab até o link do logo
  Então o anel de foco (--focus-ring) aparece visível em volta do símbolo e do wordmark juntos
  E Enter leva para /admin

Cenário: foco não aparece no clique do mouse
  Quando clico no logo com o mouse
  Então o comportamento de foco segue a regra :focus-visible atual (sem anel extra)
```

---

## L04 Header sem quebra em 360 px e 1280 px — P (prioridade 1)
*Como apresentador no notebook ou no celular, quero que a barra do topo continue inteira com o logo novo, para não perder botões como "Sair".*

Código: `app.css:165-166` (`.topbar`, `.topbar .inner`), `app.css:159` (`.badge`), `app.css:123` (`.grow`), `admin.html:10-15`, `editor.html:10-15`, `preview.html:26-31`, `stress.html:20-22`.

```gherkin
Esquema do Cenário: barra inteira nas larguras-limite
  Dado a <página> aberta com largura de <largura>
  Então a página não tem rolagem horizontal
  E nenhum item da barra é cortado, sobreposto ou fica fora da barra
  E <itens> aparecem inteiros, cada um em uma linha só
  E o wordmark "Quiz ao Vivo" fica em uma linha só, ao lado do símbolo
  Exemplos:
    | página       | largura | itens                                              |
    | stress.html  | 360 px  | selo "Teste de carga"                              |
    | stress.html  | 1280 px | selo "Teste de carga"                              |
    | admin.html   | 360 px  | "Entrar como participante" e "Sair" (após login)   |
    | admin.html   | 1280 px | "Entrar como participante" e "Sair" (após login)   |
    | editor.html  | 360 px  | "← Voltar aos quizzes" e o status de salvamento    |
    | editor.html  | 1280 px | "← Voltar aos quizzes" e o status de salvamento    |
    | preview.html | 360 px  | selo "Pré-visualização" e "Editar quiz"            |
    | preview.html | 1280 px | selo "Pré-visualização" e "Editar quiz"            |

Cenário: segunda linha permitida só dentro da barra
  Dado a largura de 360 px
  Quando os itens não cabem em uma linha
  Então eles passam para uma segunda linha dentro da barra, sem sair dela
  E o header continua fixo no topo (sticky) sem cobrir o início do conteúdo

Cenário: login do admin
  Dado o /admin antes do login (sem "Sair")
  Então o header também cumpre as regras acima em 360 px e 1280 px
```
- Ver PR-04 e PR-05. Evidência: capturas do QA das 4 páginas nas 2 larguras (8 capturas) anexadas à homologação. CX confere antes da homologação.
- **Dúvida técnica para o Dev:** se for viável, um teste automatizado de layout (largura 360 px) sem dependência nova; senão, a verificação fica manual e registrada.

---

## L05 Símbolo na tela de código do celular — P (prioridade 2)
*Como participante que abriu o link no celular, quero ver o símbolo do Quiz ao Vivo acima de "Entrar no quiz", para ter certeza de que entrei no lugar certo.*

Código: `play.html:34-47` (`screenCode`, com `Branding.apply(document.body, null)` na linha 35: tela sempre no padrão branco, decisão 1 da 3.1.0), `play.html:49-70` (`screenName`, não muda), `play.css`, `design.test.js:207-210` (H06).

```gherkin
Cenário: símbolo acima do título
  Quando abro /join no celular
  Então vejo o símbolo do Q de votos com 32 px, centralizado, acima de "Entrar no quiz"
  E não há wordmark ("Quiz ao Vivo" escrito) junto do símbolo
  E o símbolo tem aria-hidden="true" e o título "Entrar no quiz" continua sendo o primeiro texto anunciado

Cenário: também com erro de código
  Dado que digitei um código inexistente
  Quando volto para a tela de código com "Sala não encontrada."
  Então o símbolo continua acima de "Entrar no quiz"

Cenário: nenhuma fonte a mais no celular
  Quando abro /join e /j/CODIGO com a aba Rede aberta
  Então nenhuma fonte além das que a 3.1.0 já baixava é requisitada (Montserrat não é baixada por causa do logo)
  E não há requisição extra para o símbolo (ele está inline no HTML) nem para domínio externo
  E o teste H06 de design.test.js passa sem alteração

Cenário: peso
  Então o SVG inline do símbolo tem cerca de 1 KB ou menos

Cenário: cores fixas e tema
  Então o símbolo usa as mesmas cores hexadecimais fixas do header (PR-02)
  E com o sistema em modo escuro a perna continua #14142b sobre o fundo branco da tela

Cenário: símbolo só na tela de código
  Quando passo para as telas de nome, aguardo, pergunta, resultado, pódio ou encerramento
  Então o símbolo do produto não aparece em nenhuma delas, com ou sem marca do cliente

Cenário: carga
  Então o loadtest com 250 participantes termina com 0 erros
```
- Ver PR-02 e PR-06. CX confere a tela antes da homologação (Decisão §3).

---

## L06 Versão 3.2.0, logo fora das telas do cliente e regressão — P (prioridade 3)
*Como investidor, quero a 3.2.0 publicada com o logo novo e sem que ele invada as telas do cliente, para ver a marca do produto sem perder nada do que já funcionava.*

Código: `package.json:3`, `server.js:119` (`/api/version`), `server.test.js:281-296` (teste H10 que hoje espera 3.1.0 e deve passar a esperar 3.2.0), `host.html`, `host.js`, `play-ui.js`, `branding.js`.

```gherkin
Cenário: versão
  Então package.json = 3.2.0
  E o rodapé e o login do /admin mostram 3.2.0
  E /api/version responde { "version": "3.2.0" } depois do deploy
  E a versão não aparece escrita à mão em nenhum arquivo do cliente (regra do teste H10)

Cenário: logo do produto nunca nas telas do cliente
  Dado um quiz com a marca do cliente ligada
  Então o logo do produto (símbolo ou wordmark) não aparece na capa do telão
  E não aparece nas telas de nome e de aguardo do celular
  E não aparece em perguntas, revelação, classificação nem pódio, no telão e no celular

Cenário: telão sem logo nesta versão
  Então host.html só ganha o <link rel="icon"> e nenhum elemento visível novo

Cenário: regressão
  Então npm test passa (com o H06 de design.test.js sem alteração e o H10 atualizado para 3.2.0)
  E o E2E com reinício e o loadtest de 250 (com e sem capa personalizada) terminam com 0 erros
  E nenhuma dependência nova foi adicionada ao package.json
```
- A única mudança esperada em teste existente é o valor da versão no H10 de `server.test.js`. Qualquer outra alteração em teste existente precisa de justificativa na revisão.

---

## Critérios de homologação (bloqueiam a publicação) — Decisão §4

| # | Critério | Histórias |
|---|---|---|
| 1 | `npm test` passa, H06 sem mudança; testes novos: `<link rel="icon">` nas 6 páginas, `GET /favicon.svg` 200 `image/svg+xml`, nenhum header com `class="dot"`, símbolo `aria-hidden` e texto "Quiz ao Vivo" no logo, símbolo na tela de código; E2E e loadtest 250 com 0 erros | L01, L02, L03, L05, L06 |
| 2 | Favicon em aba clara e escura no Chrome/Edge e Firefox; nenhuma requisição externa | L01 |
| 3 | Header das 4 páginas com símbolo e wordmark em Montserrat; nada cortado ou vazando em 360 px e 1280 px, inclusive "Teste de carga" (`stress.html`) e "Sair" (`admin.html`) | L02, L04 |
| 4 | Link do logo com 44 px de toque, foco visível e nome "Quiz ao Vivo"; SVG `aria-hidden` | L03 |
| 5 | Símbolo na tela de código do celular; nenhuma fonte a mais no celular | L05 |
| 6 | Com marca do cliente: logo do produto ausente da capa do telão, das telas de nome e aguardo, perguntas e pódio | L05, L06 |
| 7 | Cores do símbolo fixas em hexadecimal, sem verde | L01, L02, L05 |
| 8 | `package.json` e `/api/version` = 3.2.0 após o deploy | L06 |

## Verificação do investidor (pós-publicação; não bloqueia) — Decisão §6
1. Abrir painel, editor, prévia e telão em abas diferentes e achar o Quiz ao Vivo pelo ícone.
2. Ver o logo novo no header do painel, no computador e no celular.
3. Abrir `/join` no celular e ver o símbolo acima de "Entrar no quiz".
4. Mostrar o ícone sozinho a 2 ou 3 pessoas e perguntar o que ele parece (meta: ninguém responde "Google").

Falhas: anotar tela, aparelho e foto; correção numa 3.2.x.

## Dúvidas em aberto e dependências
- **CX:** confirmar PR-04 (segunda linha da barra em 360 px é aceitável) e conferir header e tela de código antes da homologação.
- **Dev:** viabilidade de teste automatizado de layout em 360 px sem dependência nova (L04); se não for viável, fica verificação manual com captura.
- **PM:** PR-03 (o `preview.html` passa a baixar a Montserrat por causa do header) foi assumida como aceita, pois a Decisão §3 inclui a prévia entre as 4 telas com wordmark.
- **Fora do escopo, sem bloqueio:** busca no INPI e hipótese "não confunde com o Google" seguem como hipóteses da Decisão §1; medidas na verificação do investidor.
