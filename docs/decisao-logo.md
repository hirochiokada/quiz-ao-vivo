# Decisão do logo e escopo da versão 3.2.0: Quiz ao Vivo

**Autor:** Product Manager · **Data:** 07/12/2026 · **Status:** 3.2.0 HOMOLOGADA pelo PM em 07/12/2026 (ver seção 8), liberada para push e deploy
**Base:** pedido do investidor ("o logo atual é genérico"), `docs/proposta-logo.md` (CX/UX), `docs/logo/conceito-*.svg`, conferência visual da `docs/logo/proposta.html` no navegador pelo orquestrador e leitura do código (`server.js`, `design.test.js`, páginas HTML).

## Resumo
**Aprovado o Conceito B, "Q de votos"**, com os ajustes da seção 2. A 3.2.0 é enxuta: favicon em todas as páginas, novo logo no header das 4 telas do produto e o símbolo na tela de código do celular. Telão, arquivos raster, conversão do wordmark em curvas e busca no INPI ficam para depois.

---

## 1. Decisão

| Conceito | Decisão | Motivo |
|---|---|---|
| A "Pergunta no ar" | Reprovado | Balão com "?" é o ícone universal de Ajuda/Chat, e o ponto vermelho parece aviso de notificação. Repete a crítica do investidor ("genérico") |
| **B "Q de votos"** | **Aprovado, com ajustes** | É o único que é próprio do produto: o Q é a inicial e o anel é o gráfico de votos que o telão mostra. Usa as cores das alternativas que o participante já conhece. Fica legível como favicon de 16/32 px, no negativo e em mono ao lado da marca do cliente (conferido no navegador) |
| C "Pódio ao vivo" | Reprovado | Sem o vermelho, vira ícone de gráfico de barras. O "AO VIVO" em caixa alta compete com a capa do cliente |

**Fatos conferidos:**
- A geometria do anel fecha: 4 fatias e 4 frestas de 3,5 somam 119,38, que é a circunferência de r = 19.
- A perna do Q passa pela fresta entre a fatia azul e a vermelha.
- O favicon troca as cores sozinho em aba escura. O roxo `#8e4ec6` sobre `--ink` dá cerca de 3,5:1 e passa os 3:1 de forma gráfica. Esse valor não estava na tabela do CX.

**Hipóteses a validar:**
- Não confunde com o "G" do Google. A mitigação está feita (sem verde, azul dominante, frestas, perna escura), mas não foi testada com usuários.
- Não há marca anterior parecida registrada. O INPI não foi consultado.

**O defeito na página de comparação** (o mock do header aperta "Teste de carga" e o "Sair" vaza do card) não afeta o logo e não será corrigido no documento. O risco equivalente no produto real vira critério de aceite (ajuste 5).

## 2. Ajustes obrigatórios (condição da aprovação)

1. **Wordmark no header como texto HTML em Montserrat** ("Quiz" 800, "ao" 500 `--ink-2`, "Vivo" 800), com estilo em `app.css`. O símbolo entra como SVG inline com `aria-hidden="true"`. Não usar imagem para o wordmark. A fonte já está hospedada e só é baixada nas telas do produto.
2. **No celular e no telão, nada de Montserrat por causa do logo.** O teste `design.test.js` (H06) proíbe citar as fontes da capa em `play.html`, `host.html`, `play-ui.js`, `play.css`, `host.js` e `preview.html`, e precisa continuar passando. Também não se baixa fonte a mais em 250 celulares. Por isso **o celular recebe só o símbolo, sem wordmark**.
3. **As cores do símbolo ficam fixas no SVG, em hexadecimal**, sem `var(--opt-*)`. Se as alternativas mudarem de cor no futuro (há pendência de escurecer `--opt-2`), o logo não muda junto. Não usar verde, não girar o anel e não trocar a ordem das fatias (regras da seção 6 da proposta).
4. **Acessibilidade do link do logo:** `.logo` com `min-height: var(--tap-min)` (44 px) sem mudar o tamanho visual, anel de foco visível em volta do lockup inteiro e o texto "Quiz ao Vivo" continuando como nome do link.
5. **O header não pode quebrar.** No `stress.html`, o selo "Teste de carga" e o botão "Sair" ficam inteiros e dentro da barra em 360 px e em 1280 px de largura, e o mesmo vale para as outras 3 páginas. É o defeito visto no mock e não pode chegar ao produto.
6. **O logo do produto nunca aparece na capa do cliente, nas perguntas, na revelação, na classificação nem no pódio.** As telas de nome e de aguardo do celular **com** marca do cliente não levam o símbolo do produto.
7. **Não usar ® nem ™** até a busca no INPI (seção 3, "Depois").

## 3. Escopo

| Fase | Item | Onde | Dono | Por que nesta fase |
|---|---|---|---|---|
| **Agora (3.2.0)** | Favicon SVG: `/favicon.svg` a partir de `docs/logo/conceito-B-icone.svg`, com troca de cor em aba escura | `<link rel="icon" type="image/svg+xml" href="/favicon.svg">` em `admin`, `editor`, `preview`, `stress`, `host`, `play`; rota pública na lista `STATIC` do `server.js` | Dev | Resolve um problema de uso real (achar a aba entre painel, editor, telão e prévia), é barato e é o lugar onde o investidor vai ver o logo primeiro |
| **Agora** | Novo logo no header: trocar `<span class="dot">` pelo símbolo (28 px) + wordmark (ajustes 1, 4 e 5) e remover o estilo `.dot` | `admin.html`, `editor.html`, `preview.html`, `stress.html`, `app.css` | Dev | É o pedido direto do investidor |
| **Agora** | Símbolo de 32 px acima de "Entrar no quiz" na tela de código do celular (SVG inline com cerca de 1 KB, `aria-hidden`, sem wordmark). Essa tela usa sempre o padrão branco (decisão 1 da 3.1.0), então não há conflito com a marca do cliente | `play.html` | Dev (CX confere) | Dá ao participante a confirmação de "entrei no lugar certo" a custo quase zero |
| **Agora** | `package.json` em **3.2.0** | — | Dev | Função nova visível, sem mudança de comportamento nem de dados (o padrão é o mesmo da 3.1.0) |
| Próximo (3.2.x) | `favicon.ico` de 32 px e `apple-touch-icon.png` de 180 px (fundo branco, margem). Até lá, `/favicon.ico` continua respondendo 204 | raiz | Dev | Exige gerar imagem raster sem dependência nova. Todos os navegadores atuais de desktop já usam o SVG |
| Próximo | Assinatura mono clara (`#c9cdf2`) na barra do apresentador do telão. Exige o token `--color-primary-on-dark: #a9abff` | `host.html` | CX + Dev | Precisa de verificação de layout em 16:9 e 4:3 e não pode usar Montserrat no `host.html` (ajuste 2) |
| Próximo | Lockup pequeno na capa padrão do telão (sem cliente) | `host.html` | CX + Dev | Mesmo motivo, e não pode disputar espaço com o código e o QR |
| Próximo | Símbolo mono de 16 px no rodapé de versão do `/admin` | `admin.html` | Dev | Acabamento, sem valor de uso |
| Depois | Converter o wordmark em curvas e gerar os arquivos mestre (lockup positivo, negativo, mono escura, clara e cinza) em `docs/logo/final/` | docs | CX | Só é necessário para uso fora do app (telão com lockup, material comercial, registro). No header o wordmark é texto HTML |
| Depois | Busca de anterioridade no INPI (nominativa "Quiz ao Vivo" e figurativa, classes 9, 41 e 42) antes de registrar ou de usar em material comercial | — | Investidor (com apoio jurídico) | Não bloqueia o uso dentro do produto, que é reversível. Bloqueia o registro e o ® |
| Depois | Indicador de carregamento com as fatias do Q, respeitando `prefers-reduced-motion` | telão e celular | CX + Dev | Opcional, para dar personalidade. Sem urgência |

## 4. Critérios de homologação da 3.2.0 (bloqueiam a publicação)

1. `npm test` passa, inclusive o H06 sem mudança. Testes novos cobrem três pontos:
   - as 6 páginas têm o `<link rel="icon">` do SVG;
   - `GET /favicon.svg` responde 200 com `image/svg+xml`;
   - nenhum header contém `class="dot"`.
   Os E2E e o loadtest de 250 continuam com 0 erros.
2. O favicon aparece em aba clara e escura no Chrome/Edge e no Firefox, e nenhuma requisição sai para domínio externo (aba Rede).
3. O header das 4 páginas mostra o símbolo e o wordmark em Montserrat. Em 360 px e 1280 px, nada é cortado ou vaza, inclusive "Teste de carga" e "Sair" no `stress.html`.
4. O link do logo tem 44 px de área de toque, foco visível pelo teclado e nome acessível "Quiz ao Vivo". O SVG fica `aria-hidden`.
5. O símbolo aparece na tela de código do celular, e o celular não baixa nenhuma fonte a mais (aba Rede).
6. Com a marca do cliente ativa, o logo do produto não aparece na capa do telão nem nas telas de nome e aguardo do celular. Também não aparece nas perguntas nem no pódio.
7. As cores do símbolo estão fixas em hexadecimal, sem verde.
8. `package.json` está em 3.2.0 e `/api/version` responde 3.2.0 depois do deploy.

## 5. Métricas de sucesso

| Métrica | Como medir | Meta |
|---|---|---|
| Aprovação do investidor | Verificação pós-publicação (seção 6) | Ele não considera mais o logo "genérico" |
| Reconhecimento na aba | Com 5 ou mais abas abertas, o apresentador acha o Quiz ao Vivo de primeira | 3 de 3 pessoas testadas |
| Leitura certa do símbolo | Perguntar a 5 pessoas "o que este ícone parece?" | Nenhuma responde "Google". A maioria cita Q, quiz ou votação |
| Nenhuma regressão | QA e `npm test` | 0 bugs bloqueantes |

## 6. Verificação do investidor (pós-publicação; não bloqueia)
1. Abrir o painel, o editor, a prévia e o telão em abas diferentes e conferir se acha o Quiz ao Vivo pelo ícone.
2. Ver o novo logo no header do painel, no computador e no celular.
3. Abrir `/join` no celular e ver o símbolo acima de "Entrar no quiz".
4. Mostrar o ícone sozinho a 2 ou 3 pessoas e perguntar o que ele parece.

Se algo falhar: anotar tela, aparelho e foto. A correção vai numa 3.2.x.

## 7. Próximos passos
- **PO:** escrever as histórias da fase "Agora" com os critérios da seção 4. Use como base os itens 2 e 3 da seção 7 da proposta e o item 4, já com a decisão "só símbolo, sem wordmark".
- **Dev:** implementar, sem dependência nova.
- **QA:** validar a seção 4.
- **PM:** homologar e publicar (push para a `main` e deploy automático no Render).
- **CX:** conferir o header e a tela de código antes da homologação. Os itens "Próximo" e "Depois" voltam ao PM para priorização depois da 3.2.0.

---

## 8. Homologação da 3.2.0 (PM, 07/12/2026)

**Base:** `docs/qa-v3.2.md` (APROVADO COM RESSALVAS), diff não commitado sobre a 3.1.0.

### Veredito: HOMOLOGADO. Publica como está, sem correção antes do push.

Nenhum defeito bloqueia. Os quatro pontos em aberto não afetam o comportamento que o investidor vai ver, e corrigir qualquer um deles agora obrigaria a refazer o QA sem reduzir o risco de forma relevante.

### Decisões sobre os pontos em aberto

| Ponto | Decisão | Motivo |
|---|---|---|
| **Desvio do Dev: cores do símbolo nos tokens `--logo-*` do `:root` de `app.css`, e não em hex inline** | **Aceito.** O ajuste 2.3 e o critério 4.7 passam a dizer: "cores do símbolo fixas em hexadecimal, **em tokens próprios `--logo-*`** declarados só no `:root` de `app.css`, sem `var(--opt-*)` nem `var(--color-primary)`". | A intenção do ajuste 3 era desacoplar o logo das cores das alternativas, e os tokens dedicados cumprem isso. Também mantêm o H07 (nenhuma cor fixa fora do `:root`) sem abrir exceção, que seria um precedente pior. |
| **D3: símbolo invisível por até 10 min para quem tem o `app.css` 3.1.0 em cache** | **Aceito como risco conhecido.** Mitigação operacional: o push não é feito durante um evento ao vivo. Não haverá cache-busting agora. | A janela é curta e se resolve sozinha. No pior caso, o wordmark aparece sem estilo e o símbolo some. Nenhuma função quebra. Pôr `?v=3.2.0` na URL do CSS fere a regra do H10 (versão escrita à mão no cliente), e uma solução genérica de cache-busting é trabalho de plataforma, não desta versão. Vai para o backlog (3.2.x-5). |
| **D1: `/admin` logado rola 89 px na horizontal a 360 px (tabela de Resultados)** | **Não bloqueia. Vai para a 3.2.1 como prioridade 1.** | Está fora do código do logo e quase certamente já existia na 3.1.0. A barra do topo, que é o objeto do PR-04, passou. O uso do painel no celular é secundário: o apresentador opera no notebook. Mesmo assim é um defeito real e barato de corrigir, então entra primeiro na fila. |
| **D2: barra do editor cresce de 123 para 152 px a 360 px com o status de salvamento** | **Não bloqueia. 3.2.x.** | Não fere o PR-04. Editar quiz no celular é caso raro. |
| **D4: teste L02 de "sem caixa alta" só olha a primeira regra `.logo`** | **Não bloqueia. 3.2.1, junto com D1.** | O CSS de hoje está correto (verificado no navegador). É uma lacuna de teste, não de produto. |
| **E2E com reinício não executado** | **Risco aceito para esta versão.** | O `server.js` só ganhou uma entrada na lista `STATIC`. Não houve mudança em sessão, socket nem restauração, e o loadtest de 250 (com e sem capa) passou sem erros. Vira item de backlog: o E2E precisa deixar de ser roteiro ad hoc (3.2.x-4). |
| **Favicon no Firefox/Edge reais e leitor de tela real** | **Passam para a verificação pós-publicação** (seção 6), feita pelo QA e pelo PM em produção. | Se o favicon falhar em algum navegador, a aba fica como era na 3.1.0 (`/favicon.ico` 204). Não há regressão possível. O nome acessível foi conferido pelo conteúdo do link, e o HTML segue a regra padrão. |
| **8 capturas da DoD L04 não salvas** | **Dispensadas.** | A medição por script (largura de rolagem, contenção, sobreposição e linhas de cada item), registrada na seção 3 do relatório do QA, é uma evidência mais forte que as capturas. Nas próximas versões, a DoD passa a pedir "medição registrada **ou** captura". |

### Critérios da seção 4

| # | Situação |
|---|---|
| 1 | OK (102/102, H06 sem mudança, loadtest 250 com e sem capa sem erros). E2E com reinício: risco aceito (ver acima) |
| 2 | Parcial: Chromium OK, sem requisição externa. Firefox/Edge vão para a verificação pós-publicação |
| 3 | OK |
| 4 | OK |
| 5 | OK |
| 6 | OK |
| 7 | OK, com a redação ajustada (tokens `--logo-*`) |
| 8 | Local OK. `/api/version` = 3.2.0 deve ser conferido depois do deploy |

### Pós-publicação (responsável: orquestrador/QA, avisar o PM)
1. `GET https://quiz-ao-vivo-36lq.onrender.com/api/version` responde `3.2.0`.
2. Recarregar `/admin` e `/join` e conferir se o símbolo aparece. Se não aparecer, esperar 10 min (D3) e conferir de novo antes de abrir defeito.
3. Favicon em aba clara e escura no Firefox e no Edge.
4. Avisar o investidor só depois dos passos 1 e 2, com o roteiro da seção 6.

### Backlog 3.2.x (priorizado pelo PM)

| Ordem | Item | Versão | Dono | Motivo |
|---|---|---|---|---|
| 3.2.x-1 | **D1:** tabela de Resultados do `/admin` com rolagem horizontal própria (`overflow-x: auto` no contêiner), para a página não rolar para o lado a 360 px. Incluir teste da regra | **3.2.1** | PO → Dev | É um defeito visível, barato de corrigir e que fere o PR-04 |
| 3.2.x-2 | **D4:** aplicar a asserção de "sem `text-transform`" a todas as regras que começam com `.logo` (inclui `.logo .wm`) | **3.2.1** | Dev | Fecha a lacuna do teste. Custo de minutos |
| 3.2.x-3 | Teste de que nenhum `Branding.apply` sobrescreve `--logo-*` | **3.2.1** | Dev | Protege a decisão de tokens aceita nesta homologação |
| 3.2.x-4 | E2E com reinício como script versionado (sem dependência nova), rodando no fluxo de QA | 3.2.x | PO → Dev/QA | Hoje é ad hoc, então é pulado quando "não sai barato". Isso já aconteceu nesta versão |
| 3.2.x-5 | Estratégia de cache do `app.css` no deploy (ex.: nome ou hash derivado no servidor, sem versão escrita à mão no cliente) | 3.2.x | Dev (proposta técnica) → PM | Elimina a classe de problema do D3 para qualquer mudança futura de CSS |
| 3.2.x-6 | **D2:** reservar espaço para o status de salvamento ou encurtá-lo em telas estreitas, para a barra do editor não pular | 3.2.x | CX → Dev | Acabamento, caso raro |
| 3.2.x-7 | `favicon.ico` 32 px e `apple-touch-icon.png` 180 px (já previsto na seção 3) | 3.2.x | Dev | Já estava em "Próximo" |
| — | Demais itens "Próximo" da seção 3 (assinatura e lockup no telão, símbolo no rodapé do `/admin`) | depois da 3.2.1 | CX + Dev | Sem mudança de prioridade |
