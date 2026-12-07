# Proposta de logo: Quiz ao Vivo

Autor: CX/UX · Para: Product Manager (aprovação) · Pedido: investidor ("o logo atual é genérico demais")

Arquivos:

- `docs/logo/proposta.html`: página de comparação (abre direto no navegador). Mostra cada conceito sobre o branco, sobre o `--ink`, em mono, no header atual, como favicon 16/32 px (aba clara e escura), ao lado de uma marca de cliente fictícia, no telão com capa do cliente e na tela de código do celular.
- `docs/logo/conceito-A.svg`, `conceito-B.svg`, `conceito-C.svg`: símbolo + wordmark.
- `docs/logo/conceito-A-icone.svg`, `conceito-B-icone.svg`, `conceito-C-icone.svg`: só o símbolo, desenhado para favicon de 32 e 16 px. Cada um já troca as cores sozinho quando a aba do navegador está escura (`prefers-color-scheme`).

Tudo é SVG escrito à mão: só formas e texto, nada de imagem externa. O wordmark usa as fontes que o projeto já tem em `/fonts`. Na arte final, ele precisa virar curvas (ver "Próximos passos").

---

## 1. Diagnóstico do logo atual

`<a class="logo" href="/admin"><span class="dot"></span>Quiz ao Vivo</a>` em `admin.html:11`, `editor.html:11`, `preview.html:27` e `stress.html:21`, com estilo em `app.css:167-168`.

- A "bolinha" é um quadrado de 26 px com gradiente cônico. Não fala de pergunta, de plateia nem de transmissão. É o tipo de marcador que qualquer template traz.
- Não existe favicon. Com várias abas abertas (painel, editor, telão, prévia), o apresentador não acha o Quiz ao Vivo na barra do navegador. Isso é um problema de uso, não só de estética.
- Não há versão negativa, mono nem regra de convivência com a marca do cliente.

## 2. Restrição principal: a marca do produto não compete com a do cliente

Desde a 3.1, o telão e o celular podem levar a marca do CLIENTE (cor, fonte, logo, imagem de fundo via `branding.js`). Daí saem três regras que guiaram os três conceitos:

1. Na capa do cliente (telão e celular), quem manda é o cliente. O logo do produto não entra nela, ou aparece só como assinatura mínima e monocromática.
2. O logo do produto vive nas áreas do produto: painel, editor, prévia, teste de carga, favicon, barra do apresentador e telas sem marca do cliente.
3. Por isso, todo conceito precisa funcionar em **uma cor só** (mono), para a assinatura discreta perto de qualquer paleta de cliente.

---

## 3. Os três conceitos

### Conceito A · "Pergunta no ar"

**Ideia:** um balão de fala azul (`--color-primary`) com um ponto de interrogação branco. No canto superior direito, um sinal vermelho de "no ar", como o REC de uma transmissão. Wordmark em Atkinson Hyperlegible Next: "Quiz" em 800 `--ink`, "ao Vivo" em 600 `--color-primary`.

**O que comunica:** pergunta (balão + ?) e ao vivo (sinal vermelho). Participação e competição quase não aparecem.

**Riscos:**
- **Lê como "Ajuda/FAQ" ou "Chat".** Balão com "?" é o ícone universal de suporte. No header do painel, o usuário pode achar que o logo é um botão de ajuda. É o risco mais grave, porque repete justamente a crítica do investidor (genérico).
- O ponto vermelho no canto parece **selo de notificação** ("1 mensagem não lida").
- O vermelho `#c8303a` é o mesmo de `--danger` (erro) e da alternativa A.

**Favicon:** bom em 16 px (forma grande e simples). O sinal vermelho vira um pixel de 3 px, mas ainda aparece.

### Conceito B · "Q de votos" (recomendado)

**Ideia:** a letra Q desenhada como um **gráfico de rosca com os votos da plateia**. O anel tem quatro fatias de tamanhos diferentes (40/25/20/15 %), separadas por pequenas frestas, e a perna do Q (em `--ink`) sai por uma dessas frestas. As fatias usam a cor do produto e cores das alternativas: `--color-primary` na maior fatia, `--opt-1` vermelho, `--opt-3` âmbar e `--opt-5` roxo. Wordmark em Montserrat: "Quiz" e "Vivo" em 800 `--ink`, "ao" em 500 `--ink-2`, para "Quiz" e "Vivo" serem lidos primeiro.

**O que comunica:**
- Quiz: o Q é a inicial e a forma principal.
- Participação: cada fatia é a fatia da plateia que escolheu uma alternativa. É exatamente o gráfico de resultado que o telão mostra depois de cada pergunta.
- Ao vivo: um resultado "em formação", com fatias desiguais, como uma votação acontecendo agora.
- Ligação direta com o produto: as cores são o código visual das alternativas que o participante já vê no celular.

**Riscos e mitigação:**
- **Quatro cores em anel podem lembrar o "G" do Google** (vermelho/azul/amarelo/verde). Mitigação já aplicada: sem verde, roxo no lugar, azul do produto dominante, fatias desiguais com frestas e a perna escura do Q. Vale uma checagem rápida de anterioridade de marca antes de registrar.
- Pode lembrar ícone de "analytics". A perna do Q e o wordmark resolvem isso no lockup. Sozinho, no favicon, o contexto (aba "Quiz ao Vivo") resolve.
- É colorido. Perto da marca do cliente, pode disputar atenção. Regra: perto do cliente, usar **sempre a versão mono** (ver seção 6).
- A fatia âmbar tem 2,2:1 sobre o branco. A forma continua reconhecível pelas outras três fatias e pela perna escura (ver seção 4).

**Favicon:** bom. Em 16 px, as frestas ficam com menos de 1 px e o símbolo vira um anel colorido com uma perna escura. Continua sendo um Q e é inconfundível numa fileira de abas. Na aba escura, a perna vira branca e o azul vira `#a9abff` (o próprio SVG troca).

### Conceito C · "Pódio ao vivo"

**Ideia:** pódio de três degraus (2-1-3) no azul do produto. Sobre o degrau mais alto, o "vencedor" é um ponto vermelho de transmissão, com ondas de sinal na versão grande. Wordmark em Oswald 600 caixa alta: "QUIZ" `--ink` e "AO VIVO" vermelho, com cara de vinheta de TV.

**O que comunica:** competição (pódio, que existe no fim de cada jogo), ao vivo (ponto e ondas) e participação (o ponto também lê como "uma pessoa no pódio"). Não comunica pergunta.

**Riscos:**
- Sem o vermelho, lê como **ícone genérico de gráfico de barras/estatística**.
- "AO VIVO" vermelho em caixa alta lembra plantão de telejornal. É chamativo e **compete com a capa do cliente** se aparecer perto dela.
- O vermelho é o mesmo de erro (`--danger`).
- Oswald caixa alta pesa mais que o resto da interface do painel (que é Atkinson).

**Favicon:** o melhor dos três em 16 px (blocos sólidos, sem detalhe fino). A versão de favicon não tem as ondas.

---

## 4. Legibilidade e contraste (WCAG 2.1 AA)

Logotipos são isentos do 1.4.3 (contraste de texto). Mesmo assim, adotei a meta de 4,5:1 para as letras do wordmark e 3:1 para as formas que definem o símbolo, porque o logo aparece pequeno, em projetor e em celular sob luz forte.

| Par de cores | Contraste | Uso |
|---|---|---|
| `--ink` #14142b sobre branco | 18,0:1 | wordmark (A, B, C), perna do Q (B) |
| `--color-primary` #3b3fd8 sobre branco | 7,3:1 | "ao Vivo" (A), balão (A), fatia maior (B), pódio (C) |
| `--ink-2` #5c5c75 sobre branco | 6,5:1 | "ao" (B), versão mono cinza |
| `#c8303a` sobre branco | 5,3:1 | sinal (A), fatia (B), "AO VIVO" (C) |
| `#8e4ec6` sobre branco | 5,2:1 | fatia roxa (B) |
| `#e9a100` sobre branco | 2,2:1 | fatia âmbar (B): só decorativa, a forma é definida pelas outras fatias e pela perna |
| branco sobre `#3b3fd8` | 7,3:1 | "?" dentro do balão (A) |
| `--color-primary` sobre `--ink` | **2,5:1, reprova** | por isso o negativo troca o azul por `#a9abff` |
| `#a9abff` sobre `--ink` | 8,5:1 | azul no negativo (A texto, B fatia, C pódio) |
| `#c9cdf2` (`--bar-ink-2`) sobre `--ink` | 11,6:1 | "ao" no negativo (B), mono claro na barra do telão |
| `#c8303a` sobre `--ink` | 3,4:1 | sinal/fatia no negativo (gráfico, passa 3:1) |
| `#ff6b73` sobre `--ink` | 6,5:1 | "AO VIVO" no negativo (C), texto pequeno |

Outros pontos de acessibilidade para a implementação:

- **Nome acessível:** no header, o SVG do símbolo leva `aria-hidden="true"` e o texto "Quiz ao Vivo" continua sendo texto HTML de verdade. O link já tem nome. Se algum dia o wordmark virar imagem, usar `aria-label="Quiz ao Vivo, ir para o painel"`.
- **Alvo de toque:** o link do logo hoje mede cerca de 28 px de altura. Recomendo `min-height: var(--tap-min)` (44 px) no `.logo`, sem mudar o tamanho visual.
- **Foco:** manter o anel de foco do link (`--focus-ring`) visível em volta do lockup inteiro.
- **Movimento:** se o logo do B for animado (ver "Oportunidade" abaixo), respeitar `prefers-reduced-motion`.

---

## 5. Onde o logo aparece

| Lugar | Hoje | Proposta |
|---|---|---|
| Header de `admin.html`, `editor.html`, `preview.html`, `stress.html` | bolinha + texto | símbolo 28 px + wordmark 1,15 rem, cores cheias |
| Favicon (todas as páginas, inclusive `host.html` e `play.html`) | não existe | `/favicon.svg` (o `-icone.svg` do conceito escolhido) + `/favicon.ico` 32 px de reserva + `apple-touch-icon` 180 px PNG com fundo branco e margem |
| `play.html`, tela do código, **sem** marca do cliente | só texto | lockup pequeno no topo. Dá ao participante a confirmação de "entrei no lugar certo" (heurística de Nielsen: visibilidade do estado do sistema e confiança) |
| `play.html`, tela do código, **com** marca do cliente | só texto | o logo do cliente fica no topo. O produto aparece no máximo como assinatura mono de 12 px no rodapé, ou some (decisão do PM) |
| Telão (`host.html`), capa **padrão** (sem cliente) | só texto | lockup pequeno num canto, sem disputar com o código e o QR |
| Telão, capa **do cliente** | n/a | **nunca na capa.** Só na barra do apresentador (`--bar-bg`, que some com H), em mono claro `#c9cdf2` |
| Telão durante perguntas e pódio | n/a | não aparece: a atenção é da pergunta |
| Rodapé de versão do `/admin` | "Quiz ao Vivo x.y" | pode levar o símbolo mono de 16 px antes do texto |
| `<title>` das páginas e exportação (xlsx) | texto | sem mudança (nome por extenso) |

---

## 6. Recomendação do CX: seguir o Conceito B, "Q de votos"

Por quê:

1. **É o único que não é genérico.** A lembra o ícone de Ajuda e C lembra um ícone de gráfico. B junta a inicial do nome com a imagem mais própria do produto: a plateia votando e o resultado se formando na tela.
2. **Conta a história do produto sem texto:** pergunta (Q), participação (fatias da plateia) e ao vivo (resultado em formação). Usa o código de cores que o participante já conhece pelas alternativas.
3. **Funciona pequeno:** anel + perna é reconhecível em 16 px e se destaca numa fileira de abas.
4. **Convive com o cliente:** tem uma versão mono forte, que é a que deve aparecer perto de qualquer marca de cliente.

Se o PM preferir algo mais "evento/competição", a alternativa é o **C**, com a condição de que o "AO VIVO" vermelho nunca apareça perto da capa do cliente.

**Oportunidade (opcional, depois):** as fatias do B podem virar o indicador de carregamento do telão e do celular, com as fatias crescendo até formar o Q. Isso dá personalidade ao produto sem custo de atenção na capa do cliente. Precisa respeitar `prefers-reduced-motion`.

### Regras de uso do Conceito B

**Versões**

- **Positiva colorida:** fundos brancos ou claros do produto (painel, editor, prévia, teste de carga, capa padrão, favicon em aba clara).
- **Negativa:** fundos escuros do produto (`--ink`, barra do telão). Fatia azul em `#a9abff`, perna e "Quiz"/"Vivo" em branco, "ao" em `#c9cdf2`. As demais fatias não mudam.
- **Mono escura** (`--ink`) e **mono clara** (branco): uma cor só, para impressão, gravação e fundo de foto.
- **Mono cinza** (`--ink-2` #5c5c75 no claro, `#c9cdf2` no escuro): assinatura discreta perto da marca do cliente.

**Área de respiro:** espaço livre mínimo de **1/4 da altura do símbolo** em volta do lockup inteiro (no header, 28 px de símbolo dão 7 px; o padding atual do `.topbar` já cobre). Nada de texto, borda ou outro logo dentro dessa área. Ao lado da marca do cliente, o respiro mínimo é **1 altura de símbolo**, com um divisor de 1 px `--border` se as duas marcas estiverem lado a lado.

**Tamanho mínimo**

- Lockup (símbolo + wordmark): símbolo de **20 px** e wordmark de **14 px**.
- Só o símbolo: **16 px**, usando o arquivo `conceito-B-icone.svg`.
- Abaixo de 16 px: não usar.

**Não fazer**

- Girar o anel, trocar a ordem ou as cores das fatias, ou usar verde (aproxima do Google).
- Aplicar a versão colorida sobre a cor, a foto ou a imagem de fundo do cliente. Nesses casos, usar mono.
- Esticar, contornar, sombrear ou colocar o símbolo dentro de outra forma (exceto o ícone de app com fundo branco).
- Escrever o wordmark em caixa alta ou em outra fonte.
- Colocar o logo do produto na capa do cliente, nas perguntas ou no pódio.

---

## 7. Itens para o PO (sugestão de histórias)

1. **Arte final do logo escolhido:** converter o wordmark em curvas (Inkscape "Objeto em caminho" ou um script com opentype.js a partir de `/fonts`) e gerar `favicon.svg`, `favicon.ico` (32 px) e `apple-touch-icon.png` (180 px). Critério de aceite: nenhum arquivo depende de fonte instalada.
2. **Favicon em todas as páginas** (`admin`, `editor`, `preview`, `stress`, `host`, `play`) com `<link rel="icon" type="image/svg+xml">` e o `.ico` de reserva. Critério de aceite: aparece em aba clara e escura.
3. **Novo logo no header** das quatro telas: trocar `<span class="dot">` pelo SVG inline (`aria-hidden="true"`), manter o texto como HTML, `.logo` com `min-height: 44px` e foco visível. Adicionar o token `--color-primary-on-dark: #a9abff`.
4. **Logo na tela de código do `play.html` sem marca do cliente** e regra de assinatura mono (ou ausência) quando há marca do cliente. Decisão do PM.
5. **Assinatura mono na barra do apresentador** do telão. Nunca na capa do cliente.
6. (Opcional) **Indicador de carregamento** com as fatias do Q, respeitando `prefers-reduced-motion`.

## 8. Limitações desta proposta

- Os SVGs foram escritos e conferidos pela geometria (coordenadas, comprimento dos arcos e contrastes calculados), mas **não foram renderizados nesta sessão**. Antes da aprovação final, o PM deve abrir `docs/logo/proposta.html` num navegador e conferir.
- Ao abrir a página direto do disco, alguns navegadores (Firefox, por exemplo) podem bloquear a fonte em `../../fonts`. Nesse caso, o wordmark aparece numa fonte de sistema; os símbolos não mudam. Servido pelo app (`/fonts`), carrega normalmente.
- A busca de anterioridade de marca (INPI) não foi feita. É recomendada antes de registrar.
