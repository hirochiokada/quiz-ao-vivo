# QA da versão 3.2.0: logo novo (Conceito B, "Q de votos")

**Autor:** QA · **Data:** 07/12/2026 · **Base:** working tree não commitado sobre 3.1.0 (`git status`: 12 arquivos modificados, `favicon.svg` e docs novos)
**Referências:** `docs/backlog-v3.2.md` (L01–L06, DoD, critérios de homologação), `docs/decisao-logo.md`

## Status geral: APROVADO COM RESSALVAS

Nenhum defeito bloqueante no escopo do logo. Os critérios de homologação 1, 3, 4, 5, 6, 7 e 8 (a parte local) foram verificados. Ressalvas: o E2E com reinício não existe como script no repositório e não foi rodado; o favicon no Firefox e o leitor de tela real não foram verificados; há 1 defeito médio já existente na 3.1.0 que fere a letra do PR-04 em `/admin` após o login, em 360 px (ver D1).

## 1. Testes executados

| Comando | Resultado |
|---|---|
| `npm test` | **102/102 passaram**, 0 falhas, ~8,4 s |
| `npm run loadtest -- http://localhost:3123 250 <senha>` (com capa personalizada) | 250/250 entradas (join p95 = 2 ms); 1.250 respostas (p99 = 4 ms); 250/250 viram "encerrado"; CSV com 250 linhas; "Marca fora da capa nos celulares: 0"; **Nenhum erro** |
| `npm run loadtest -- ... --sem-marca` | 250/250 entradas (p95 = 2 ms); 1.250 respostas (p99 = 4 ms); **Nenhum erro** |
| E2E com reinício | **Não executado.** Não existe script de E2E no repositório (só `loadtest.js`; o `archive/test` está fora do escopo, PR-08). Nas versões anteriores o E2E foi um roteiro ad hoc do QA. Reescrever esse roteiro agora não sai barato, e a mudança da 3.2.0 não mexe em sessão, socket nem restauração (`server.js` só ganhou uma entrada na lista `STATIC`). |

Servidor local: `node server.js` na porta 3123, com `ADMIN_PASSWORD` de teste gerada só para esta sessão (descartada depois), `ENABLE_LOAD_TEST=true`. O servidor foi parado no fim.

## 2. Revisão do diff

- **Produção:** `admin.html`, `editor.html`, `preview.html` e `stress.html` trocam `<span class="dot">` pelo SVG inline (28 px) + `<span class="wm">`. As 6 páginas ganharam `<link rel="icon">`. `play.html` recebe o símbolo de 32 px só em `screenCode`. `server.js` adiciona `/favicon.svg` à lista `STATIC`. `app.css` ganha os tokens `--logo-*`, as regras `.logo`/`.wm`/`.logo-mark`, `flex-wrap` na barra e `white-space: nowrap` no `.badge`. `package.json` vai para 3.2.0.
- `favicon.svg` é cópia fiel de `docs/logo/conceito-B-icone.svg` (só sem o comentário), com o bloco `prefers-color-scheme: dark`. Geometria idêntica no SVG inline (viewBox 64, `rotate(-90 28 28)`, dasharrays e ordem das fatias iguais).
- **H06 sem alteração:** no `design.test.js`, o diff só acrescenta linhas depois do fim do arquivo. Em `server.test.js`, só o H10 mudou (3.1.0 → 3.2.0), mais um teste novo `L01`. Nenhuma dependência nova.
- Sem ® nem ™. Nenhum `class="dot"` sobrou. O telão (`host.html`) só ganhou o `<link rel="icon">`.
- **Testes novos:** cobrem os itens (a) a (e) da DoD. Eles verificam o código-fonte por regex: estrutura, tokens, regras CSS. Não são de fachada, mas não verificam layout. O L04 confere apenas a presença de `flex-wrap`/`nowrap`, e a verificação real de 360/1280 px foi manual (seção 3). Uma asserção é fraca: em L02, `doesNotMatch(/\.logo[^{]*\{[^}]*\}/g.exec(appCss)[0], /text-transform/)` olha só a primeira regra `.logo` do arquivo. Hoje ela é a regra certa, mas um `text-transform` em `.logo .wm` passaria despercebido (D4).
- **Desvio do PR-02 (tokens em vez de hex inline), para o PM decidir:** funciona e mantém o H07 verde. Efeito colateral: o símbolo passa a depender do `app.css`. Sem a regra `.logo-mark .mN`, o `stroke` padrão do SVG é `none` e o símbolo some (D3).

## 3. Verificação no navegador (painel do navegador embutido do app, Chromium, emulação de viewport)

Medição por script na página: `scrollWidth` × `clientWidth`, caixa de cada item da barra contida na `.topbar`, sobreposição entre itens e número de linhas de texto de cada item (via `Range.getClientRects`).

| Página | 360 px | 1280 px |
|---|---|---|
| `/admin` antes do login | OK: logo na linha 1, "Entrar como participante" na linha 2, dentro da barra (123 px); sem rolagem horizontal | OK |
| `/admin` após o login | Barra OK ("Entrar como participante" e "Sair" na linha 2, cada um numa linha só). **Página com rolagem horizontal de 89 px**, causada pela tabela "Resultados" (D1) | OK, barra de 71 px, tudo numa linha |
| editor `/admin/quiz/:id` | OK com "Salvo neste navegador ✓" e "Alterações não salvas…" (3 linhas de barra, 152 px). A barra cresce 29 px quando o status aparece (D2) | OK |
| prévia `/admin/preview/:id` | OK: selo "Pré-visualização" ao lado do logo (16 px de folga), "Editar quiz" na linha 2 | OK |
| teste de carga `/teste-carga` | OK: logo e selo "Teste de carga" na mesma linha | OK |

Em todos os casos: wordmark numa linha só e alinhado ao símbolo (28 px); Montserrat 800 em "Quiz"/"Vivo" e 500 em "ao"; 18,4 px (1,15 rem); nenhum item cortado (`scrollWidth ≤ clientWidth`) nem sobreposto.

- **Foco:** o primeiro Tab após carregar `/admin` vai para o link do logo. `:focus-visible` mostra o anel sólido de 2,4 px em `--focus-ring` (#3b3fd8), envolvendo o símbolo e o wordmark juntos. Altura do link: 44 px. `href="/admin"`.
- **Nome acessível:** o link não tem `aria-label`, o SVG é `aria-hidden="true"` e o `textContent`/`innerText` é exatamente "Quiz ao Vivo" (com espaços). Pela regra de nome a partir do conteúdo, o nome é "Quiz ao Vivo". Observação: a árvore simplificada da ferramenta mostrou o `span` interno como "Quiz Vivo", porque ela só junta os nós de texto diretos. É limitação da ferramenta, não do HTML. Não houve teste com leitor de tela real.
- **Favicon:** `GET /favicon.svg` → 200 `image/svg+xml`, decodifica em 64×64. Com `prefers-color-scheme: dark` emulado, o ícone renderizado troca a perna para branco (255,255,255) e a fatia azul para #a9abff. No mesmo modo escuro, o header continua branco e a perna do símbolo inline continua #14142b.
- **Rede:** nenhuma requisição a domínio externo em nenhuma página (lista de rede e `performance` conferidas).
- **/join (360 px):** símbolo de 32×32, centralizado, 8 px acima de "Entrar no quiz", `aria-hidden`; o primeiro texto do cartão é "Entrar no quiz". Também confere com o erro "Sala não encontrada. Confira o código." (`/j/ZZZZZZ`). **Montserrat não é baixada:** numa aba nova, só `atkinson-next-var.woff2` foi requisitada, e `document.fonts` mostra Montserrat/Domine/Oswald como `unloaded`. Cuidado na homologação: numa aba que já abriu o editor, o Chromium lista as 4 fontes como requisições vindas do cache de memória (transferSize 0, FontFace `unloaded`). Isso é artefato de medição, não download.
- **Marca do cliente ligada** (quiz de exemplo com fundo #7a1f3d, logo PNG próprio, fonte Oswald): sessão ao vivo com 1 participante. Telão: capa, pergunta 1 e pódio "Fim do quiz!". Celular: tela de nome, aguardo ("Você está dentro!"), pergunta e fim. Em nenhuma dessas telas há `.logo-mark`, `.logo`, `.wm` nem o texto "Quiz ao Vivo". Os loadtests confirmam "Marca fora da capa nos celulares: 0".
- **Versão:** rodapé do `/admin` mostra "Quiz ao Vivo 3.2.0"; o log de início mostra 3.2.0.

Capturas foram feitas durante a sessão (header do admin em 360 px antes e depois do login, foco no logo, `/join` com erro, capa e pódio do telão, fim no celular). Elas não foram salvas como arquivo no repositório. Se a homologação exigir as 8 capturas como anexo (DoD L04), é preciso refazê-las e salvá-las.

## 4. Defeitos (por gravidade)

**D1 · Média · já existia na 3.1.0, fora do código do logo. `/admin` após o login tem rolagem horizontal em 360 px.**
Passos: entrar no `/admin` → viewport 360×740 → `document.documentElement.scrollWidth` = 449 contra `clientWidth` = 360. Esperado (PR-04): sem rolagem horizontal da página. Obtido: rolagem de 89 px. Causa: a tabela `table.list` de "Resultados" (6 colunas) dentro de `div.card`, sem `overflow-x: auto` (`admin.html`, seção Resultados). A barra do topo em si está correta. O diff não mexe nessa tabela, então a 3.1.0 provavelmente já tinha esse comportamento (não foi comparado na 3.1.0 rodando). PM decide se bloqueia, porque o PR-04 fala de "página".

**D2 · Baixa. Barra do editor muda de altura em 360 px quando aparece o status de salvamento.**
Passos: editor em 360 px → editar qualquer campo → o `#saveStatus` passa de vazio a "Alterações não salvas…" e a barra fixa (sticky) cresce de 123 para 152 px, empurrando o conteúdo (mudança de layout durante a digitação). A barra fixa ocupa cerca de 20% da altura de um celular de 740 px. Arquivos: `editor.html:11-15` e `app.css` (`.topbar .inner`). Sugestão: reservar espaço para o status ou escondê-lo em telas estreitas. Não fere o PR-04.

**D3 · Baixa (consequência do desvio de tokens). O símbolo depende do `app.css` e fica invisível se o CSS estiver desatualizado ou falhar.**
O `stroke` vem só das regras `.logo-mark .mN { stroke: var(--logo-N) }`. Com hex inline (PR-02), o SVG seria autossuficiente. Cenário real: depois do deploy, um navegador com o `app.css` da 3.1.0 em cache (`Cache-Control: public, max-age=600`) e o HTML novo mostra o símbolo vazio e o wordmark sem estilo por até 10 min. A janela é curta e passa sozinha. Nada a fazer se o PM aceitar o desvio. Se não aceitar, a alternativa é hex inline com isenção explícita no H07.

**D4 · Baixa (teste). A asserção de "sem caixa alta" do L02 cobre só a primeira regra `.logo`.**
`design.test.js` (bloco L02, última linha): `/\.logo[^{]*\{[^}]*\}/g.exec(appCss)[0]`. Um `text-transform: uppercase` em `.logo .wm` não seria pego. Sugestão: rodar a asserção em todas as regras que começam com `.logo`.

## 5. Não verificado

- E2E com reinício: não há script (ver seção 1).
- Favicon em aba clara/escura no **Firefox** e no Edge real (só o Chromium do painel, com emulação de `prefers-color-scheme`). A troca de cor na aba do navegador em si (fora da página) não foi observada, só o SVG renderizado como imagem.
- Leitor de tela real (NVDA/VoiceOver) anunciando "Quiz ao Vivo".
- Aparelho físico (só emulação de viewport).
- Telas de revelação e classificação intermediária com marca: o quiz foi encerrado direto da pergunta 1 para o pódio. As telas de capa, pergunta e pódio foram vistas, e o loadtest cobre as demais pelo estado.
- `/api/version` depois do deploy no Render (critério 8, pós-publicação).

## 6. Casos de teste sugeridos que faltam

1. Teste automatizado de layout em 360 px sem dependência nova. Não é viável só com `node --test`. Fica manual, mas vale um roteiro fixo com o script de medição desta seção 3.
2. Teste que garanta que nenhum `Branding.apply` sobrescreve `--logo-*` (hoje é verdade, mas nada impede no futuro).
3. Teste de que o `screenCode` reaparece com o símbolo após erro (`err` preenchido). Hoje ele é coberto só porque o template é o mesmo.
4. Asserção de `overflow-x` na tabela de resultados, se D1 for corrigido.
