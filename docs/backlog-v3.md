# Backlog da versão 3.0.0: Quiz ao Vivo

**Autor:** Product Owner · **Data:** 05/12/2026 · **Status:** pronto para a sprint (histórias da semana 3 e 4 escritas antes da semana 3, como pede o roadmap)
**Fonte da verdade:** `docs/escopo-v3.md` (escopo, decisões 2.1 a 2.9, ordem, linha de corte, critérios de homologação 1 a 27).
**Detalhamento de UX:** `docs/cx-revisao-layout.md` (UX-xx, seção 4 texto da 1.3, seção 5 marca do cliente, seção 6 tokens).
**Código lido (raiz; `archive/` ignorado):** `app.css`, `play.css`, `host.html`, `host.js`, `play.html`, `play-ui.js`, `editor.html`, `editor.js`, `admin.html`, `preview.html`, `quiz.js`, `session.js`, `server.js`, `common.js`, `package.json`.

> As referências `arquivo:linha` abaixo foram conferidas no código atual (versão 1.0.0). Algumas diferem das citadas no documento de CX, que foi escrito sobre um commit anterior: valem as daqui.

---

## Validação do PM (05/12/2026)

**Status: backlog APROVADO para o Dev começar**, com os ajustes abaixo. Onde este quadro diverge do resto do documento, vale este quadro.

### V1. Decisões provisórias PD-01 a PD-27
**Aprovadas sem alteração (25):** PD-01, PD-02, PD-03, PD-04, PD-05, PD-06, PD-07, PD-08, PD-09, PD-10, PD-11, PD-12, PD-13, PD-14, PD-16, PD-17, PD-18, PD-19, PD-20, PD-21, PD-22, PD-23, PD-24, PD-26, PD-27.

Observações sobre as aprovadas de maior impacto visual:
- **PD-17:** confirmado. "Idênticas" = fundo, texto e letra das alternativas e cores de estado; o contorno de seleção/correta segue `--stage-ink` para continuar visível sobre qualquer marca.
- **PD-18:** confirmado como exceção única à regra "sem opacity". Condição: a alternativa **correta** na revelação nunca usa opacidade e mantém o contraste AA; só as esmaecidas (estado inativo) usam.
- **PD-20:** confirmado. Sem a cor de alerta, o sinal de "últimos 5 s" fica no próprio número que conta; não criar animação nova para compensar.

**Ajustadas (2):**
| # | Decisão do PM | Motivo |
|---|---|---|
| **PD-15** | Aprovada a regra (pódio final = encerramento, **sempre com a marca** quando ela está ligada), **mas ajustar o texto da opção** para não contradizer: rótulo **"Usar também durante as perguntas e a classificação"** e dica **"Desmarcado, a marca aparece só na entrada e no encerramento (pódio final)."** A classificação entre perguntas segue a opção; o pódio final, não. Vale também para a decisão 2.1 do `docs/escopo-v3.md` e para a microcopy 5.7 do CX | O rótulo do CX ("...e no pódio") contradiz a PD-15. O cliente vê a própria marca na abertura e no fechamento, que são os momentos mais fotografados |
| **PD-25** | **Aceitar o código sem "#"** (ex.: `1d2a6b` ou `0B4FA8`) e normalizar para `#RRGGBB` em minúsculas. `#RGB` é expandido para `#RRGGBB`. Continua recusado o que não for hexadecimal de 3 ou 6 dígitos, com a mensagem do CX | Quem copia a cor do manual de marca do cliente cola sem "#". Recusar gera atrito e custa o mesmo que aceitar |

### V2. Dúvida D1 (UX-26 com ~8,5 d; total ~26,5 d)
**Aceito o total de ~26,5 dias, sem cortes.** A folga de ~1,5 d sai da semana 5: como os critérios com pessoas/equipamento viraram verificação pós-publicação (V3), a homologação feita pelo time fica menor. A linha de corte do escopo continua valendo **só como contingência**, na mesma ordem (H24 → H11 → H12 parcial → H09 reduzida). A H22 está aprovada como está (miniaturas no cartão + marca no celular simulado do `/admin/preview`); a prévia do **telão** no `/admin/preview` (UX-22) continua fora.

### V3. Critérios que exigem pessoas ou equipamento
**Decisão formal:** o gate da semana 1 (projetor real e celular ao sol) e os critérios 3 (QR a 5 m), 10 (teste de 3 min com apresentadores), 13 (última fileira em projetor real), 18 e 24 em aparelhos físicos, 27 (demonstração) e as métricas do escopo §6 viram **verificação pós-publicação pelo investidor/PM** (seção 8.2). **Não bloqueiam a publicação da 3.0.0.**

- **O gate da semana 1 passa a ser substituído**, para efeito de seguir para a semana 2, por: contrastes da tabela 6.3 conferidos por teste [A] e DevTools [I] (critério 12), fonte com peso e algarismos tabulares confirmados pelo Dev (H03) e capturas do telão em 16:9, 4:3 e 16:10 por emulação. O PM aprova com base nisso.
- **Bloqueiam a publicação:** todos os critérios da seção 8.1 (verificáveis pelo time), em especial 2, 4, 7, 8, 9, 11, 12, 15, 19 a 23 e 25, mais a Definição de Pronto (itens 12 a 18).
- **Se a verificação pós-publicação falhar:** correção numa versão 3.0.x com prioridade sobre a 3.1. Problemas de legibilidade em projetor se corrigem só nos tokens. Se a fonte prejudicar, vale o plano B (fonte do sistema) da decisão 2.3 do escopo.
- O investidor deve receber, junto da publicação, a lista da seção 8.2 como "o que falta conferir na sala", para não confundir pendência com defeito.

### V5. Decisões da fase 1 (H01–H13, 54/54 testes)
| # | Decisão do PM | Motivo |
|---|---|---|
| **H08: texto que não cabe** | **Cede a regra "sem rolagem".** O telão nunca desce abaixo de `--tv-caption`. Só quando o conteúdo não cabe nesse tamanho mínimo (caso extremo: pergunta e alternativas muito longas, ou tela de pouca altura), a área da pergunta/alternativas ganha rolagem vertical, sem cortar texto; o timer, o contador e a faixa de entrada continuam visíveis fora da área rolável. Nos casos normais não há rolagem. **Para a 3.1 (não entra na 3.0.0):** aviso não bloqueante no editor quando a pergunta ou uma alternativa passar do tamanho que cabe no telão em 1080p (limites a medir pelo Dev) | Texto abaixo do mínimo não é lido da plateia, então reduzir não resolve. Bloquear no editor muda o comportamento e quebra quizzes existentes. A rolagem é a saída honesta para um caso raro, e o aviso no editor previne o caso na origem |
| **H11: quantidade de chips** | **Aprovado.** A quantidade de chips é **dinâmica, pelo espaço disponível** (41 em 1080p, menos em telas mais baixas), mantendo os mais recentes primeiro e o "+N" somando todo o resto. Isso **substitui a PD-07** ("exatamente 60"). Mínimo aceitável: os chips continuam em `--tv-caption` e a faixa de entrada não é reduzida para caber mais nomes | O objetivo (a pessoa que acabou de entrar se vê no telão sem rolagem) é cumprido; o número 60 era estimativa |
| **Trava de avanço duplo também no servidor** | **Aprovada.** Condições: a janela não passa de ~800 ms, não bloqueia um avanço legítimo depois dela, tem teste automatizado e o loadtest de 250 continua com 0 erros | Proteção extra com dois telões ou dois cliques; custo baixo |
| **Timer em `--tv-display` num círculo de ~20% da altura** | **Aprovado.** Se o círculo empurrar a pergunta para a rolagem do caso extremo (H08), ele pode ser reduzido, mas o número nunca fica abaixo de `--tv-title` | Leitura a distância do tempo restante é central no jogo |
| **"Aguardando participantes" em `--tv-body`** | **Aprovado** | Texto secundário da sala de espera; o destaque é da faixa de entrada e do código |

### V4. Perguntas de viabilidade para o Dev
Ficam a critério do Dev, com duas restrições de produto:
1. **"Automático" do fundo do logo:** calcular **no navegador do apresentador** (ao enviar o logo e ao trocar a cor), para o aviso aparecer na hora no editor. O servidor não decodifica pixels de imagem; ele só recebe e serve o resultado (`logoPlate` já resolvido ou o dado necessário para resolver).
2. **Função de contraste:** **uma única implementação**, usada pelo navegador e pelos testes `node:test`, sem cópia da fórmula em dois lugares. A forma (módulo compartilhado servido como arquivo estático, UMD ou outra) é escolha do Dev.

---

## 0. Convenções

**Formato:** *Como [persona], quero [ação], para [benefício].* Critérios de aceite em Gherkin.

**Estimativa:** P = até 2 dias · M = 3 a 5 dias · G = 6 a 10 dias (1 desenvolvedor). Entre parênteses, os dias estimados para conferir com o total do escopo.

**Personas:** *apresentador* (cria o quiz e conduz no telão), *participante* (celular), *público da sala* (só olha o telão), *cliente corporativo* (dono da marca), *suporte* (quem publica e mantém o servidor).

**Como cada critério é verificado** (marcação no fim de cada cenário):
- **[A] Automático:** teste `node:test` em `npm test`, script, `npm run loadtest` ou busca no código (grep). O time de agentes executa.
- **[I] Inspeção:** leitura de código ou navegador (DevTools: estilos computados, contraste, aba Rede, emulação de dispositivo, `prefers-reduced-motion`, viewport). O time de agentes executa.
- **[H] Humano/equipamento:** exige pessoas, projetor real, celulares físicos ou sala. O time de agentes **não** executa: fica como **verificação pós-publicação pelo investidor/PM** (seção 8.2).

**Decisões provisórias:** onde o escopo não decide, escolhi a opção mais simples coerente com ele, marcada como **"decisão provisória do PO — validar com PM"** (lista consolidada na seção 9).

---

## 1. Definição de Pronto da 3.0.0

Vale a Definição de Pronto de `docs/backlog-agora.md` (itens 1 a 11), **mais** estes itens novos:

12. **Contraste:** todo par texto/fundo novo ou alterado no palco (telão e celular), no painel e no editor tem ≥ 4,5:1 (texto normal) ou ≥ 3:1 (texto grande ≥ 24 px ou ≥ 18,66 px em negrito, e componentes), conferido no DevTools. **Nenhum texto usa `opacity` sobre o fundo do palco** (a hierarquia vem de tamanho, peso e do token `--stage-ink-2`).
13. **Cores só por token:** nenhum valor hexadecimal, `rgb()` ou `rgba()` novo fora do bloco `:root` de `app.css`. Exceções aceitas só se listadas e justificadas pelo Dev na própria história (ex.: caixa branca do QR).
14. **Campos novos do quiz** entram, na mesma história, em: lista fechada do servidor (`quiz.js:25-57`), padrões do navegador (`common.js:100-110`), backup/importação/duplicação (`admin.html:173-208`), cópia de segurança e restauração (`session.js:423-443`, `session.js:517-575`, `host.js:60-68`), com teste automatizado.
15. **Nenhuma requisição a domínio externo** (fontes, scripts, imagens) em nenhuma tela.
16. **Telão:** nenhum texto abaixo de `--tv-caption`.
17. **Versão:** o número só existe em `package.json`; nada escrito à mão em HTML.
18. Itens das Sprints 2/3 (importação Excel, identificação, enquete, som) **não** entram em nenhuma história desta versão.

---

## 2. Mapa do backlog (ordem de implementação)

| Ordem | Hist. | Item | Título | Est. | Semana | Depende de | Linha de corte |
|---|---|---|---|---|---|---|---|
| 1 | H01 | UX-27 | Tokens 3.0 com bloco de compatibilidade | M (1,5 d) | 1 | — | Nunca sai |
| 2 | H02 | UX-01 | Contraste AA: alternativas, classificação/pódio, texto de erro | P (0,5 d) | 1 | H01 | Nunca sai |
| 3 | H03 | UX-28 | Fonte Atkinson Hyperlegible Next auto-hospedada | P (1,5 d) | 1 | H01 | Nunca sai |
| 4 | H04 | UX-02 | Gabarito desliga a cada pergunta | P (0,5 d) | 1 | — | Nunca sai |
| 5 | H05 | UX-04 | Passador de slides e trava contra avanço duplo | P (0,5 d) | 1 | — | Nunca sai |
| 6 | H06 | UX-08 | Pergunta nova sem correta pré-marcada | P (0,5 d) | 1 | — | Nunca sai |
| — | GATE | — | **Gate da semana 1:** projetor real e celular ao sol (CX 6.5, passos 2 e 3), aprovação do PM | — | fim da 1 | H01-H03 | — |
| 7 | H07 | UX-27 | Migração das cores fixas do palco para tokens | M (2,5 d) | 2 | H01, H02 | Nunca sai |
| 8 | H08 | UX-29 | Escala tipográfica do telão em vh | P (2 d) | 2 | H01 | Nunca sai |
| 9 | H09 | UX-30 parcial | Componentes do palco | M (3 d) | 2 | H07, H08 | 4º a sair (reduz a alternativas, chip, timer) |
| 10 | H10 | UX-05 | Faixa de entrada persistente + código 3+3 | P (1,5 d) | 2 | H08 | Nunca sai |
| 11 | H11 | UX-09 | Sala de espera para 250 | P (1 d) | 2 | H08 | 2º a sair |
| 12 | H12 | UX-15 | Movimento reduzido e foco visível | P (1 d) | 2 | H01 | 3º a sair (fica só o reduced-motion) |
| 13 | H13 | UX-07 parte A | Confirmar fixo no rodapé do celular | P (0,5 d) | 2 | H07 | Pode sair (Should) |
| 14 | H14 | UX-26 | Campo `branding` no navegador: padrões, quizzes antigos, backup, duplicação | P (0,5 d) | 3 | — | Nunca sai |
| 15 | H15 | UX-26 | Servidor aceita, valida e serve o `branding` (sessão, `/info`, restauração) | M (1,5 d) | 3 | H14 | Nunca sai |
| 16 | H16 | UX-26 | Texto automático branco/preto e testes de contraste | P (0,5 d) | 3 | H01 | Nunca sai |
| 17 | H17 | UX-26 | Telão aplica a marca | P (1 d) | 3 | H07-H10, H15, H16 | Nunca sai |
| 18 | H18 | UX-26 | Celular aplica a marca | P (1 d) | 3 | H07, H13, H15, H16 | Nunca sai |
| 19 | H19 | UX-26 | Logo: formatos, redução e transparência (pipeline próprio) | M (1,5 d) | 3 | H14 | Nunca sai |
| 20 | H20 | UX-26 | Cartão "Aparência" no editor | M (1,5 d) | 4 | H14, H16, H19 | Nunca sai |
| 21 | H21 | UX-26 | Avisos de logo pouco visível e placa branca automática | P (0,5 d) | 4 | H19, H20 | Nunca sai |
| 22 | H22 | UX-26 | Prévia da marca (miniaturas no cartão e `/admin/preview`) | P (0,5 d) | 4 | H18, H20 | Nunca sai (ver dúvida D1) |
| 23 | H23 | UX-03 | "Exportar os antigos" só apaga após confirmação | P (1,5 d) | 4 | — | Nunca sai |
| 24 | H24 | UX-10 parte | Texto aprovado da história 1.3 | P (< 0,5 d) | 4 | — | 1º a sair |
| 25 | H25 | Escopo §3 | Versão 3.0.0 no painel, login e log | P (0,5 d) | 4 | — | Nunca sai |
| 26 | H26 | Escopo §2.4 e §6 | Métricas na linha `sessao_encerrada` | P (0,5 d) | 4 | H15 | Nunca sai (é como medimos a versão) |
| — | T01 | Escopo §3 e crit. 27 | Notas de versão e roteiro de demonstração (PO + CX, não é desenvolvimento) | — | 4-5 | H17, H18 | — |

**Total estimado:** ~26,5 dias. A UX-26 desdobrada soma ~8,5 d contra ~7 d do escopo (ver dúvida D1). A folga de ~1,5 d sai da semana 5 (homologação) ou da linha de corte.

**Contagem por item:** UX-27: 2 · UX-01: 1 · UX-28: 1 · UX-29: 1 · UX-30: 1 · UX-05: 1 · UX-26: 9 · UX-02: 1 · UX-04: 1 · UX-08: 1 · UX-03: 1 · UX-15: 1 · UX-09: 1 · UX-07A: 1 · UX-10 parte: 1 · Versão: 1 · Métricas: 1 → **26 histórias** + 1 tarefa de PO/CX.

---

## 3. Épico A: Fundação visual (UX-27, UX-01, UX-28, UX-29, UX-30, UX-15)

### H01. Tokens de design 3.0 com bloco de compatibilidade (UX-27, parte 1)
**Como** desenvolvedor do time, **quero** os tokens da tabela 6.3 do CX centralizados em `app.css`, com um bloco de compatibilidade para os nomes antigos, **para** trocar a identidade visual sem reescrever todo o CSS e preparar o terreno para a marca do cliente.

- **Prioridade:** Must · **Estimativa:** M (1,5 d) · **Depende de:** — · **Semana 1**
- **Código atual:** variáveis antigas em `app.css:1-19` (`--brand: #5b3df5`, `--bad: #e5484d`, `--o1..--o6`); botão primário com hover fixo `#4a2de0` (`app.css:45`); badges com cores fixas (`app.css:65-67`); toast `#17172b` (`app.css:115`).
- **Notas:** valores **exatamente** os do bloco CSS de CX 6.3 (decisão 2.2: "sem alteração"). Os nomes antigos (`--brand`, `--bad`, `--o1`…) passam a apontar para os novos. Área de trabalho (painel/editor) migra para `--color-primary`, `--ink`, `--ink-2`, `--surface`, `--surface-2`, `--border`, `--border-input`.

```gherkin
Funcionalidade: Tokens de design 3.0

  Cenário: Tokens novos disponíveis em todas as páginas
    Dado que abro /admin, /admin/quiz/:id, /host/:codigo e /j/:codigo
    Quando inspeciono :root no DevTools
    Então existem os tokens --color-primary #3b3fd8, --stage-bg #0f1535, --stage-bg-2 #1d2a6b, --stage-ink-2 #c9cdf2, --opt-1..--opt-6, --rank-1..--rank-3, --danger-ink #a8202a, --tv-caption..--tv-display, --space-*, --radius-*, --tap-min e --tap-min-mobile
    E os valores são idênticos aos da tabela 6.3 do CX                                      [A grep / I]

  Cenário: Compatibilidade com o CSS existente
    Dado um seletor antigo que usa var(--brand), var(--bad) ou var(--o3)
    Quando a página é renderizada
    Então ele recebe o valor do token novo correspondente (--color-primary, --danger, --opt-3)
    E nenhuma tela fica sem cor (nenhuma variável indefinida no DevTools)                   [I]

  Cenário: Área de trabalho com a primária nova
    Dado o painel e o editor
    Quando inspeciono botões primários, links, badges e o número da pergunta
    Então usam --color-primary (#3b3fd8) e o texto branco sobre ele tem 7,27:1
    E o hover do botão primário usa --color-primary-hover em vez de #4a2de0                [I]

  Cenário: Nenhum hexadecimal novo fora de :root em app.css
    Quando busco por "#[0-9a-fA-F]{3,6}" em app.css fora do bloco :root
    Então só restam exceções listadas pelo Dev na história                                  [A grep]
```

### H02. Contraste AA nas alternativas, classificação/pódio e texto de erro (UX-01)
**Como** participante com baixa visão (ou sob sol) e **como** público da sala, **quero** ler as alternativas, os três primeiros colocados e as mensagens de erro, **para** responder e acompanhar o resultado sem esforço.

- **Prioridade:** Must · **Estimativa:** P (0,5 d, absorvida na UX-27) · **Depende de:** H01 · **Semana 1**
- **Código atual:** cores em `app.css:15` aplicadas em `play.css:22` e `host.html:39`; ouro/prata/bronze com texto branco em `host.html:53-55` e `host.js:140` + `host.html:84`; `--bad` como cor de texto em `app.css:46`, `play.css:13`, `admin.html:22`, `common.js:218`; toast de erro `app.css:117`.

```gherkin
Funcionalidade: Contraste AA no conteúdo principal

  Esquema do Cenário: Texto das alternativas com contraste suficiente
    Dado uma pergunta com 6 alternativas no celular e no telão
    Quando inspeciono a alternativa <letra>
    Então o fundo é <cor> e o texto é <texto>
    E o contraste é pelo menos <contraste>                                                  [A unitário dos pares / I DevTools]
    Exemplos:
      | letra | cor     | texto   | contraste |
      | A     | #c8303a | #ffffff | 5,33:1    |
      | B     | #2f6fec | #ffffff | 4,56:1    |
      | C     | #e9a100 | #14142b | 8,0:1     |
      | D     | #0b7f3e | #ffffff | 5,10:1    |
      | E     | #8e4ec6 | #ffffff | 5,18:1    |
      | F     | #c2501a | #ffffff | 4,71:1    |

  Cenário: Selo da letra na alternativa C
    Dado a alternativa C no celular, no telão e no chip do editor
    Então a letra também usa texto escuro (--opt-3-ink), não branco                         [I]

  Cenário: 1º, 2º e 3º lugar legíveis
    Dado a classificação parcial e o pódio final no telão
    Quando inspeciono as três primeiras linhas e os blocos do pódio
    Então o texto usa --rank-ink (#14142b) sobre ouro, prata e bronze
    E os contrastes são 9,5:1, 8,4:1 e 6,2:1                                                [I]

  Cenário: Mensagens de erro como texto
    Dado o erro do login, o erro do celular (.pv-err), os botões "Excluir"/"Remover" e o diálogo de escolha destrutiva
    Então o texto vermelho usa --danger-ink (#a8202a), ≥ 5,95:1 sobre o fundo
    E o toast de erro usa fundo --danger com texto branco (5,33:1)                           [I]

  Cenário: Erro do celular sobre o palco
    Dado que o .pv-err aparece fora do cartão branco (ex.: abaixo do Confirmar, sobre o palco)
    Então ele não usa vermelho sobre o fundo azul-noite: usa texto --stage-ink com ícone/realce
    E o contraste é ≥ 4,5:1                                                                 [I]
```
> Último cenário: **decisão provisória do PO — validar com PM** (vermelho `--danger-ink` sobre `--stage-bg` não tem contraste calculado na tabela 6.3; uso a cor de texto do palco, que tem).

### H03. Fonte Atkinson Hyperlegible Next auto-hospedada (UX-28)
**Como** público da sala e participante, **quero** uma fonte desenhada para leitura a distância e que diferencie I/l/1 e O/0, **para** ler perguntas e nomes no ranking sem confusão.

- **Prioridade:** Must · **Estimativa:** P (1,5 d) · **Depende de:** H01 · **Semana 1**
- **Código atual:** só a pilha do sistema (`app.css:16`). Os arquivos estáticos públicos são uma lista fechada em `server.js:205-212`, com `Cache-Control: max-age=600`.
- **Regras do escopo (2.3):** woff2 variável, subconjunto latino, pesos 200-800, `font-display: swap`, servida pelo próprio Express com cache longo, `OFL.txt` junto, **proibido CDN**, teto **≤ 100 KB**. Sem algarismos tabulares ou acima do teto → timer, pontos e ranking usam a fonte do sistema com `tabular-nums`. Fonte falhando nos dois critérios → opção B (só sistema), sem bloquear a versão.

```gherkin
Funcionalidade: Fonte da identidade 3.0

  Cenário: Fonte servida pelo próprio servidor
    Dado que abro qualquer página (painel, editor, telão, celular)
    Quando observo a aba Rede
    Então a fonte vem do mesmo domínio da aplicação
    E não há nenhuma requisição a domínio externo                                            [I]

  Cenário: Rota da fonte na lista fechada com cache longo
    Quando peço a URL da fonte ao servidor
    Então a resposta é 200 com Content-Type font/woff2
    E o Cache-Control tem max-age de pelo menos 30 dias (ou immutable)                        [A teste em server.test.js]

  Cenário: Peso dentro do teto
    Então o arquivo woff2 (ou a soma dos arquivos de fonte) tem no máximo 100 KB              [A script/stat do arquivo]

  Cenário: Licença presente
    Então o arquivo OFL.txt está na mesma pasta da fonte e é servido ou distribuído junto      [A / I]

  Cenário: Sem texto invisível durante o carregamento
    Dado a rede emulada "Slow 3G"
    Quando abro /j/:codigo
    Então o texto aparece de imediato na fonte do sistema e troca quando a fonte chega (swap)   [I]

  Cenário: Acentos do português
    Quando exibo "Ação, coração, pé, você, à, ü, Ç" no telão e no celular
    Então todos os caracteres usam a fonte nova, sem trocar para a do sistema no meio da palavra [I]

  Cenário: Números tabulares
    Dado o timer, os pontos e o ranking
    Quando os números mudam (ex.: 9 → 10, 1111 → 8888)
    Então a largura das colunas não "pula"
    E, se a fonte não tiver algarismos tabulares, esses elementos usam a fonte do sistema com tabular-nums  [I]

  Cenário: Fonte não atende aos critérios (plano B)
    Dado que o subconjunto passa de 100 KB ou não tem tabulares nem com ajustes
    Então o Dev registra na história a decisão (parcial ou opção B)
    E a versão segue sem bloquear                                                             [I]

  Cenário: Arquivo de fonte ausente ou erro 404
    Dado que a fonte não carrega
    Então todas as telas funcionam com a pilha do sistema, sem texto invisível                 [I]
```

### H07. Migração das cores fixas do palco para tokens (UX-27, parte 2)
**Como** desenvolvedor, **quero** que telão, celular e pré-visualização usem só tokens do palco, **para** que a marca do cliente troque a aparência mudando poucos tokens, sem remendo em ~30 pontos.

- **Prioridade:** Must · **Estimativa:** M (2,5 d) · **Depende de:** H01, H02 · **Semana 2**
- **Código atual (cores fixas):** `host.html:9-86` (fundo `#120b3a` e gradientes `#3a24c4`/`#7a2fb8` em `host.html:10`, pílulas, chips, `.controls .primary` `#2a1a8f` em `host.html:63`, `.gab` em `host.html:77`, `.notice` em `host.html:79-80`, `.paused-banner` em `host.html:78`); `host.js:25` e `host.js:74` (`style="color:#fff"`), `host.js:121` (traços do timer), `host.js:140` (cores do pódio), `host.js:145` (`rgba(255,255,255,.12)`); `play.css:2` (gradiente roxo), `play.css:5,15,24,25,29,39,42-44,49-50,57,59`; `play-ui.js:18-19` (traços do timer); `play.html:6` (`theme-color` `#3b25b8`); `preview.html:10,12,18`.
- **Textos com `opacity`** que precisam sair (hierarquia por token `--stage-ink-2`): `host.html:11`, `host.html:18`, `host.html:86`, `host.js:109`, `host.js:114`, `host.js:146`, `host.js:188-189`, `play.css:4`, `play.css:17`, `play-ui.js:93`.

```gherkin
Funcionalidade: Palco 100% em tokens

  Cenário: Nenhuma cor fixa restante no palco (critério 11)
    Quando busco por hexadecimal, rgb( e rgba( em host.html, host.js, play.css, play-ui.js, play.html e preview.html
    Então só encontro var(--...) ou exceções listadas e justificadas pelo Dev                  [A grep]

  Cenário: Exceção da caixa do QR
    Então a caixa do QR continua branca (#fff ou --surface) e o QR preto, e isso consta da lista de exceções  [I]

  Cenário: Palco padrão azul-noite
    Dado um quiz sem marca do cliente
    Quando abro o telão e o celular
    Então o fundo é o gradiente de --stage-bg (#0f1535) para --stage-bg-2 (#1d2a6b)
    E o texto principal usa --stage-ink e o secundário --stage-ink-2, sem opacity              [I]

  Cenário: Nenhum texto com opacity no palco
    Quando inspeciono pílulas, contador, instrução de entrada, subtítulos (.pv-sub), "X participantes" e botões da barra
    Então nenhum elemento com texto tem opacity < 1 (exceto botões desabilitados, isentos)     [A grep / I]

  Cenário: Telas de estado não mudam de cor
    Dado as telas verde (acerto) e vermelha (erro) do celular e a sobreposição de pausa
    Então usam --success, --danger e um token de sobreposição, com texto ≥ 4,5:1               [I]

  Cenário: Pré-visualização igual ao celular
    Dado /admin/preview/:id
    Então o celular simulado usa os mesmos tokens de palco que /j/:codigo                      [I]

  Cenário: Barra de controles e gaveta do telão
    Dado a barra de controles e a gaveta de participantes
    Então usam tokens (sem #2a1a8f, #f5a524 ou #fde3e4 escritos à mão) e mantêm contraste ≥ 4,5:1  [I]
```

### H08. Escala tipográfica do telão baseada na altura (UX-29)
**Como** público da sala, inclusive na última fileira e com projetor 4:3, **quero** que o texto do telão tenha tamanho proporcional à altura da tela, **para** ler pergunta, alternativas, código e ranking a distância.

- **Prioridade:** Must · **Estimativa:** P (2 d) · **Depende de:** H01 · **Semana 2**
- **Código atual:** tamanhos em `vw` (`host.html:13,18,19,20,28,32,36,37,39,49,50,84,85`); pílulas e chips com 16 px (`host.html:12,22`); instrução de entrada 14 px (`host.js:109`, classe `.small`).
- **Tokens:** `--tv-caption` (mínimo) a `--tv-display` (CX 6.2). Pergunta com `max-width: 38ch`.

```gherkin
Funcionalidade: Escala do telão em vh

  Esquema do Cenário: Cada elemento usa o token certo
    Dado o telão em 1920×1080
    Quando inspeciono <elemento>
    Então o font-size computado vem de <token>                                                [I]
    Exemplos:
      | elemento                                   | token         |
      | pílulas, contador, chips, "X de Y"          | --tv-caption  |
      | mensagens, instrução de entrada, ranking    | --tv-body     |
      | texto das alternativas                      | --tv-option   |
      | pergunta                                    | --tv-question |
      | título do quiz, "Classificação", "Fim do quiz!" | --tv-title |
      | código da sala, número do timer             | --tv-display  |

  Cenário: Nada abaixo do mínimo (critério 14)
    Dado o telão em 1920×1080, 1280×800 e 1024×768
    Quando percorro sala de espera, pergunta, revelação, classificação e pódio
    Então nenhum texto do palco tem font-size computado menor que --tv-caption naquele tamanho de tela  [I]

  Cenário: Projetor 4:3 e 16:10 sem texto cortado
    Dado o telão emulado em 1024×768 e 1280×800
    E uma pergunta de 500 caracteres com imagem e 6 alternativas de 200 caracteres
    Então nada fica cortado nem sobreposto e as 6 alternativas aparecem sem rolar a página      [I]

  Cenário: Limites mínimos e máximos
    Dado uma janela de 1280×600 (notebook) e uma de 3840×2160 (TV 4K)
    Então os tamanhos respeitam o mínimo e o máximo em rem do clamp() de cada token           [I]

  Cenário: Pergunta com linha confortável
    Então a pergunta no telão tem no máximo ~38 caracteres por linha (max-width: 38ch)          [I]
```
> Verificação de leitura a 10 m em projetor real: critério 13, **[H]** (seção 8.2).

### H09. Componentes do palco (UX-30 parcial)
**Como** participante e público, **quero** botões, campos, alternativas, chips, pílulas, timer, faixa de entrada e toast com medidas e estados consistentes, **para** reconhecer as ações e tocar sem erro.

- **Prioridade:** Must · **Estimativa:** M (3 d, reduzido) · **Depende de:** H07, H08 · **Semana 2**
- **Escopo:** só os componentes da tabela 6.4 do CX listados na UX-30 do escopo. **Fora:** diálogo acessível (UX-12, 3.1), comportamento do toast (UX-11, 3.1; aqui só o visual).
- **Linha de corte:** se o cronograma escorregar, reduz-se a alternativas, chip e timer.

```gherkin
Funcionalidade: Componentes do palco 3.0

  Cenário: Alvo de toque no celular
    Dado o celular emulado em 375×667
    Então botões e alternativas têm altura mínima de 48 px e as alternativas 64 px             [I]

  Cenário: Alvo no desktop
    Então botões do painel, do editor e da barra do telão têm altura mínima de 44 px            [I]

  Cenário: Alternativa selecionada no celular não depende só de cor
    Quando toco numa alternativa
    Então ela ganha borda de 3 px em --stage-ink e ✓ no selo da letra
    E aria-pressed passa a "true"                                                             [I]

  Cenário: Alternativa correta no telão
    Dado a revelação
    Então a correta tem contorno de 6 px em --stage-ink e ✓, e as demais ficam esmaecidas      [I]

  Cenário: Chip e pílula sem opacity no texto
    Então chips e pílulas usam --tv-caption, fundo --stage-surface e raio --radius-pill
    E o chip de participante desconectado é sinalizado sem opacity no texto (borda tracejada)  [I]

  Cenário: Timer nos últimos 5 segundos
    Dado o tema padrão e uma pergunta com menos de 5 s restantes
    Então o anel do timer usa --warning (≥ 3:1 sobre --stage-bg) no telão e no celular         [I]

  Cenário: Toast com o visual novo
    Então o toast usa fundo --ink (sucesso) ou --danger (erro), texto branco, raio --radius-md  [I]

  Cenário: Campo com rótulo visível
    Dado os campos do celular (código, nome)
    Então cada um tem rótulo associado (visível ou sr-only), altura 48 px e borda --border-input  [I]
```
> "Chip desconectado com borda tracejada em vez de opacity": **decisão provisória do PO — validar com PM** (o critério 2 proíbe texto com `opacity` sobre a cor do cliente; hoje `host.html:24` usa `.chip.off { opacity: .45 }`). Encaminhar ao CX para o desenho.

### H12. Movimento reduzido e foco visível (UX-15)
**Como** pessoa sensível a movimento ou que navega por teclado, **quero** que nada pulse ou deslize quando peço menos movimento e que o foco seja sempre visível, **para** usar o painel, o editor e o telão sem desconforto e sem me perder.

- **Prioridade:** Should · **Estimativa:** P (1 d) · **Depende de:** H01 · **Semana 2**
- **Código atual:** nenhum `prefers-reduced-motion`; `.pulse` infinito e spinner (`play.css:55-58`), `pop` dos chips (`host.html:23,27`), `slide` do ranking (`host.html:50,56`), barras (`host.html:43`); foco só em campos (`app.css:57`); "✕" dos chips invisível ao foco (`host.html:25-26`).
- **Linha de corte:** se cortar, fica só o `prefers-reduced-motion`.

```gherkin
Funcionalidade: Movimento reduzido e foco visível

  Cenário: Movimento reduzido ativo (critério 16)
    Dado que emulo prefers-reduced-motion: reduce no DevTools
    Quando passo por sala de espera, pergunta, revelação, classificação e pódio, e pelo celular
    Então nada pulsa, gira continuamente, desliza ou "pula"
    E as informações continuam aparecendo (só sem animação)                                    [I]

  Cenário: Foco visível por teclado no painel e no editor
    Quando navego com Tab por todos os botões, links e campos de /admin e /admin/quiz/:id
    Então cada elemento focado mostra anel de foco visível (≥ 3:1 com o fundo)                 [I]

  Cenário: Foco visível no palco
    Quando navego com Tab pela barra de controles e pelos chips da sala de espera no telão
    Então o anel usa --focus-ring-stage (#ffd166, 12,3:1 sobre --stage-bg)
    E o "✕ Remover" do chip fica visível quando o chip ou o botão recebe foco                  [I]

  Cenário: Foco só com teclado
    Quando clico com o mouse num botão
    Então o anel de foco não aparece (só :focus-visible)                                        [I]

  Cenário: Anel de foco sobre a cor do cliente
    Dado um quiz com marca ligada e cor #ffe680
    Quando navego com Tab no telão
    Então o anel de foco do palco usa a cor de texto automática (--stage-ink), com contraste ≥ 3:1  [I]
```
> Último cenário: **decisão provisória do PO — validar com PM** (o amarelo `#ffd166` some sobre marcas amarelas; encaminhar ao CX).

---

## 4. Épico B: Palco (UX-05, UX-09, UX-07 parte A)

### H10. Faixa de entrada persistente no telão + código 3+3 (UX-05)
**Como** participante que chegou atrasado ou cujo celular não leu o QR, **quero** ver sempre no telão o endereço e o código da sala, **para** entrar a qualquer momento.

- **Prioridade:** Must · **Estimativa:** P (1,5 d) · **Depende de:** H08 · **Semana 2**
- **Código atual:** instrução "ou acesse …/join e digite" em 14 px com `opacity:.75` só na sala de espera (`host.js:109`); código com 6 caracteres seguidos (`host.js:109`, `host.html:19`); na pergunta só aparece a pílula "Sala ABC123" (`host.js:103`). O endereço público vem de `joinUrl` (`server.js:182`, entregue em `/info`, `server.js:186`).

```gherkin
Funcionalidade: Faixa de entrada

  Cenário: Faixa na sala de espera
    Dado uma sessão na sala de espera com entradas liberadas
    Então o telão mostra "Entre em <host>/join · código ABC 123"
    E o texto usa --tv-title e o código --tv-display, sobre --stage-surface                    [I]

  Cenário: Faixa durante as perguntas, revelação e classificação
    Dado uma sessão em pergunta, revelação ou classificação com entradas liberadas
    Então a faixa aparece no alto do telão em --tv-body, sem cobrir pergunta, timer nem alternativas  [I]

  Cenário: Entradas bloqueadas
    Quando o apresentador clica em "Bloquear entradas"
    Então a faixa some em todas as fases
    E na sala de espera continua o aviso "entradas bloqueadas"                                 [I]

  Cenário: Quiz encerrado
    Dado a fase "ended"
    Então a faixa não aparece                                                                 [I]

  Cenário: Código agrupado só na exibição
    Dado o código "K7M2QX"
    Então o telão mostra "K7M 2QX" (faixa, código grande e pílula)
    E o QR e o link /j/K7M2QX continuam sem espaço                                            [I]

  Cenário: Participante digita o código com o espaço
    Dado a tela de código do celular (/join)
    Quando digito "k7m 2qx"
    Então entro na sala K7M2QX normalmente                                                     [I]

  Cenário: Endereço público configurado
    Dado o servidor com PUBLIC_URL=https://quiz.empresa.com
    Então a faixa mostra "quiz.empresa.com/join" (host de joinUrl), e não o host local do navegador do telão  [I]

  Cenário: Sem opacity na instrução
    Então nenhum texto da faixa usa opacity                                                    [I]
```
> Decisões provisórias do PO — validar com PM: (a) faixa oculta na fase "ended"; (b) o host exibido vem de `joinUrl` (PUBLIC_URL) em vez de `location.host` (`host.js:109`); (c) o campo de código do celular aceita o espaço do agrupamento (hoje `maxlength="6"` em `play.html:31` cortaria "ABC 12").

### H11. Sala de espera para 250 participantes (UX-09)
**Como** participante que acabou de entrar, **quero** ver meu nome no telão sem que ninguém precise rolar a tela, **para** confirmar que entrei.

- **Prioridade:** Should · **Estimativa:** P (1 d) · **Depende de:** H08 · **Semana 2**
- **Código atual:** chips na ordem de entrada (`session.js:386`) acrescentados ao fim de uma área com rolagem de 48vh (`host.html:21`, `host.js:114`).

```gherkin
Funcionalidade: Sala de espera para muitos participantes

  Cenário: Mais recentes primeiro
    Dado 10 participantes na sala
    Quando entra "Joana"
    Então o chip de "Joana" é o primeiro da lista                                              [I]

  Cenário: Limite de 60 chips (critério 17)
    Dado 250 participantes (npm run loadtest -- <url> 250 <senha>)
    Então o telão mostra os 60 mais recentes, sem barra de rolagem
    E mostra "+190 participantes"                                                             [A loadtest / I captura]

  Esquema do Cenário: Contador "+N"
    Dado <total> participantes
    Então o telão mostra <texto>                                                               [I]
    Exemplos:
      | total | texto                |
      | 60    | nenhum "+N"          |
      | 61    | "+1 participante"    |
      | 250   | "+190 participantes" |

  Cenário: Chips no tamanho mínimo do telão
    Então os nomes dos chips usam --tv-caption                                                 [I]

  Cenário: Remover alguém que não está visível
    Dado um participante fora dos 60 mostrados
    Então o apresentador consegue removê-lo pela gaveta "Participantes"                         [I]

  Cenário: Sala vazia
    Dado nenhum participante
    Então aparece "Aguardando participantes… Aponte a câmera do celular para o QR Code." sem opacity  [I]
```
> "60 chips" (o escopo diz "~60"): **decisão provisória do PO — validar com PM**.

### H13. Botão Confirmar fixo no rodapé do celular (UX-07 parte A)
**Como** participante com celular pequeno, usando uma mão, **quero** que o botão "Confirmar resposta" fique sempre visível no rodapé, **para** responder sem rolar a tela com o tempo correndo.

- **Prioridade:** Should · **Estimativa:** P (0,5 d) · **Depende de:** H07 · **Semana 2**
- **Código atual:** botão depois da lista (`play-ui.js:95-96`, `play.css:32-34`), imagem até 32vh (`play.css:20`). **Fora (3.1):** seleção sem recriar a tela (`play-ui.js:147-157`). **Recusado (decisão 2.4):** resposta com um toque.

```gherkin
Funcionalidade: Confirmar fixo no rodapé

  Cenário: Celular de 667 px com imagem e 6 alternativas (critério 18)
    Dado o celular emulado em 375×667
    E uma pergunta com imagem e 6 alternativas de 200 caracteres
    Quando a pergunta aparece
    Então o botão "Confirmar resposta" está visível sem rolar                                  [I]

  Cenário: Área segura do iPhone
    Dado um aparelho com barra inferior (safe-area-inset-bottom > 0)
    Então o botão fica acima da área segura                                                    [I]

  Cenário: Mensagem de erro visível
    Quando o envio falha ("Sem conexão. Aguarde reconectar e tente de novo.")
    Então a mensagem aparece junto ao botão fixo, sem precisar rolar                            [I]

  Cenário: Alternativas não ficam escondidas atrás do botão
    Quando rolo até o fim da lista
    Então a última alternativa fica inteiramente visível acima do botão                         [I]

  Cenário: Fundo do rodapé acompanha o palco
    Dado o tema padrão ou a marca do cliente
    Então o fundo atrás do botão usa o token do palco (sem a cor roxa fixa do exemplo do CX)    [I]

  Cenário: Comportamento do Confirmar mantido
    Então o botão continua desabilitado sem seleção, mostra "Enviando…" durante o envio
    E escolha única e várias corretas continuam exigindo Confirmar                             [I]
```

---

## 5. Épico C: Correções de gravidade alta (UX-02, UX-04, UX-08, UX-03, UX-10 parte)

### H04. Gabarito desliga a cada pergunta (UX-02)
**Como** apresentador com a tela espelhada no projetor, **quero** que o gabarito desligue sozinho a cada pergunta e que o botão avise que ele aparece no telão, **para** não revelar a resposta diante de todos.

- **Prioridade:** Must · **Estimativa:** P (0,5 d) · **Depende de:** — · **Semana 1**
- **Código atual:** `showGab` global (`host.js:6`), botão "👁 Gabarito" e letras na barra (`host.js:193-195`), alternância em `host.js:212`; o estado é mantido entre perguntas (`host.js:31-41` não o reinicia).

```gherkin
Funcionalidade: Gabarito seguro

  Cenário: Desliga ao mudar de pergunta (critério 19)
    Dado que liguei o gabarito na pergunta 1
    Quando a sessão passa para a pergunta 2
    Então o gabarito está desligado e as letras corretas não aparecem na barra                 [I / A se houver teste de UI]

  Cenário: Rótulo deixa o risco explícito
    Dado uma pergunta em andamento
    Então o botão diz "Mostrar gabarito (aparece no telão)"
    E, quando ligado, diz "Ocultar gabarito"                                                   [I]

  Cenário: Recarregar a página do telão
    Dado o gabarito ligado
    Quando recarrego o telão
    Então o gabarito volta desligado                                                           [I]

  Cenário: Restauração após reinício
    Dado o gabarito ligado e o servidor reiniciado
    Quando a sessão é restaurada pelo telão
    Então o gabarito está desligado                                                            [I]

  Cenário: Mesma pergunta não desliga
    Dado o gabarito ligado na pergunta 3
    Quando pauso e retomo a pergunta 3
    Então o gabarito continua ligado                                                           [I]

  Cenário (opcional, se custar < 0,5 d): Gabarito só na gaveta
    Dado a gaveta de participantes aberta durante uma pergunta
    Então a gaveta mostra as letras corretas e a barra projetada não mostra                     [I]
```
> "Pausar/retomar não desliga": **decisão provisória do PO — validar com PM** (o escopo diz "a cada pergunta").

### H05. Passador de slides e trava contra avanço duplo (UX-04)
**Como** apresentador que usa um passador de slides, **quero** avançar com PageDown/Enter e não pular etapas com toques repetidos, **para** conduzir o quiz longe do notebook sem perder a revelação ou a classificação.

- **Prioridade:** Must · **Estimativa:** P (0,5 d) · **Depende de:** — · **Semana 1**
- **Código atual:** só Espaço e → avançam, sem trava (`host.js:248`); botões se desabilitam durante a ação (`host.js:204-206`), o teclado não.

```gherkin
Funcionalidade: Avanço por teclado e passador

  Esquema do Cenário: Teclas que avançam
    Dado a fase <fase> com pelo menos 1 participante
    Quando pressiono <tecla>
    Então a sessão avança uma etapa                                                            [I]
    Exemplos:
      | fase        | tecla      |
      | lobby       | PageDown   |
      | reveal      | Enter      |
      | leaderboard | Espaço     |
      | reveal      | →          |

  Cenário: Dois toques rápidos avançam uma vez só (critério 20)
    Dado a fase "reveal"
    Quando pressiono Espaço duas vezes em 200 ms
    Então a sessão avança exatamente uma etapa                                                 [I]

  Cenário: Passador que repete a tecla
    Dado a tecla PageDown mantida pressionada (repetição automática)
    Então só um avanço acontece até 800 ms depois da confirmação do servidor                    [I]

  Cenário: Clique e tecla juntos
    Quando clico em "Próxima pergunta →" e pressiono Espaço logo em seguida
    Então a sessão avança uma etapa só                                                         [I]

  Cenário: Sem participantes na sala de espera
    Dado a sala de espera vazia
    Quando pressiono PageDown ou Enter
    Então nada acontece (como hoje com Espaço)                                                 [I]

  Cenário: Durante a pergunta
    Dado uma pergunta em andamento
    Quando pressiono PageDown, Enter ou Espaço
    Então a pergunta não é encerrada (o encerramento continua só pelo botão)                   [I]

  Cenário: Digitando na busca da gaveta ou com diálogo aberto
    Quando o foco está num campo, ou há um diálogo aberto
    Então Enter e Espaço não avançam                                                          [I]

  Cenário: Enter sobre um botão focado
    Dado o foco por teclado no botão "Bloquear entradas"
    Quando pressiono Enter
    Então o botão é acionado e a sessão não avança                                             [I]

  Cenário: Falha no servidor
    Quando o avanço retorna erro
    Então aparece o erro e a trava é liberada para nova tentativa                              [I]
```
> Decisões provisórias do PO — validar com PM: (a) trava compartilhada entre teclado e botão de avanço, liberada 800 ms após a resposta do servidor; (b) Enter não avança quando o foco está num botão ou link; (c) PageUp continua sem ação (não há voltar).

### H06. Pergunta nova sem correta pré-marcada (UX-08)
**Como** apresentador, **quero** que perguntas novas venham sem alternativa correta marcada, **para** que o editor me avise se eu esquecer de marcar e eu não inicie o quiz com gabarito errado.

- **Prioridade:** Must · **Estimativa:** P (0,5 d) · **Depende de:** — · **Semana 1**
- **Código atual:** `editor.js:66` cria a alternativa A com `correct: true`. A validação já existe (`common.js:180-181`, `quiz.js:71-72`).

```gherkin
Funcionalidade: Correta não pré-marcada

  Cenário: Pergunta nova (critério 21)
    Quando clico em "+ Pergunta" no editor
    Então nenhuma das 4 alternativas está marcada como correta
    E a pendência "Pergunta N: marque a alternativa correta." aparece                          [I]

  Cenário: Primeira pergunta de um quiz novo
    Dado um quiz recém-criado (o editor cria a primeira pergunta sozinho, editor.js:264)
    Então ela também vem sem correta                                                           [I]

  Cenário: Botão Iniciar bloqueado até marcar
    Dado uma pergunta sem correta
    Então "Iniciar" fica desabilitado
    Quando marco a alternativa B
    Então a pendência some                                                                     [I]

  Cenário: Servidor também recusa
    Dado um quiz enviado com uma pergunta sem correta
    Quando chamo POST /api/sessions
    Então recebo 400 com "Pergunta N: marque a alternativa correta."                           [A teste existente/novo]

  Cenário: Duplicar pergunta mantém a correta
    Dado uma pergunta com a C marcada
    Quando clico em "Duplicar pergunta"
    Então a cópia vem com a C marcada                                                          [I]

  Cenário: Quizzes existentes não mudam
    Dado um quiz salvo antes da 3.0.0
    Então as corretas já marcadas continuam como estavam                                       [I]
```

### H23. "Exportar os antigos" só apaga após confirmação explícita (UX-03)
**Como** apresentador com o navegador cheio, **quero** que resultados antigos só sejam apagados depois que eu confirmar que os arquivos foram baixados, **para** nunca perder resultados por um download bloqueado.

- **Prioridade:** Must · **Estimativa:** P (1,5 d) · **Depende de:** — · **Semana 4**
- **Código atual:** `common.js:278-282` baixa cada resultado e apaga em seguida; `downloadFile` retorna `true` depois do `a.click()` (`common.js:201-203`, `common.js:293-298`) mesmo se o navegador bloquear os downloads seguintes. **Formato (decisão técnica do Dev):** vários arquivos ou um Excel único com uma aba por resultado.

```gherkin
Funcionalidade: Liberar espaço sem perder resultados

  Cenário: Aviso antes de baixar (vários arquivos)
    Dado o aviso de espaço cheio com 3 resultados antigos
    Quando clico em "Exportar os antigos e liberar espaço"
    Então vejo "Vamos baixar 3 arquivos Excel. Se o navegador pedir, clique em Permitir downloads múltiplos."  [I]

  Cenário: Progresso
    Durante os downloads
    Então vejo "Baixando 2 de 3…"                                                              [I]

  Cenário: Pergunta final
    Quando os downloads terminam
    Então vejo "Os 3 arquivos aparecem na sua pasta Downloads?" com [Sim, liberar espaço] e [Não, manter os resultados]
    E nada foi apagado até aqui                                                                [I]

  Cenário: Confirmação positiva
    Quando clico em "Sim, liberar espaço"
    Então só os 3 resultados exportados são apagados e o novo resultado é salvo                 [I]

  Cenário: Downloads múltiplos bloqueados (critério 22)
    Dado o navegador com downloads múltiplos bloqueados
    Quando passo pelo fluxo e respondo "Não, manter os resultados"
    Então nenhum resultado antigo é apagado
    E o novo resultado não é salvo e o aviso fixo do telão manda exportar em Excel ou CSV       [I]

  Cenário: Fechar a pergunta final sem responder
    Quando fecho a pergunta final (clique fora)
    Então nada é apagado                                                                       [I]

  Cenário: Falha de rede ou sessão expirada no meio
    Dado que o 2º download falha
    Então o fluxo para, mostra o erro e nada é apagado                                          [I]

  Cenário (se o Dev optar pelo Excel único): Um download só
    Quando clico em "Exportar os antigos e liberar espaço"
    Então baixa um único arquivo com uma aba por resultado
    E a pergunta final diz "O arquivo aparece na sua pasta Downloads?"                          [A teste de export.js / I]

  Cenário: O que acontece ao Cancelar
    Dado o aviso de espaço cheio
    Então ele inclui "Se cancelar, este resultado não é salvo, mas você pode exportá-lo em Excel ou CSV enquanto a sessão estiver no servidor."  [I]
```
> Último cenário (texto B5 do CX): **decisão provisória do PO — validar com PM** (B5 está na coluna de problemas da UX-03 no CX, mas o escopo cita só aviso, progresso e pergunta final; é só texto).

### H24. Texto aprovado da história 1.3 (UX-10 parte)
**Como** apresentador, **quero** saber quais formatos de imagem posso usar e o que acontece com GIF e transparência, **para** não ter surpresa ao ver a imagem no telão.

- **Prioridade:** Should · **Estimativa:** P (< 0,5 d) · **Depende de:** — · **Semana 4** · **1º item da linha de corte**
- **Código atual:** `editor.js:43` "JPG, PNG, GIF ou WebP (reduzida automaticamente) — ou arraste aqui". **Fora (3.1):** HEIC, não-imagem, "Preparando imagem…".

```gherkin
Funcionalidade: Ajuda do campo de imagem

  Cenário: Texto da linha de ajuda
    Dado o campo de imagem da pergunta e o de capa, sem imagem
    Então aparece "JPG, PNG, WebP ou GIF. Imagens grandes são reduzidas automaticamente. Você também pode arrastar o arquivo até aqui."
    E, numa segunda linha menor com a cor --ink-2, "GIFs animados ficam sem animação e fundos transparentes ficam brancos."  [I]

  Cenário: Espaço estreito
    Dado o editor em 375 px de largura
    Então pode ser usada a versão curta "JPG, PNG, WebP ou GIF · reduzimos o tamanho automaticamente · ou arraste aqui", mantendo a segunda linha  [I]

  Cenário: Campo de logo não usa este texto
    Dado o campo de logo do cartão "Aparência"
    Então ele usa o texto próprio da H19 (o logo mantém a transparência)                        [I]

  Cenário: Contraste da segunda linha
    Então a segunda linha tem ≥ 4,5:1 com o fundo do cartão                                    [I]
```

---

## 6. Épico D: Marca do cliente (UX-26)

**Regras gerais do épico** (escopo 2.1, 2.7, 2.9; CX 5.1 a 5.7; recusas do escopo 1.3):
- Uma cor de fundo sólida + logo opcional. **Sem** segunda cor, **sem** gradiente/vinheta, **sem** SVG, **sem** temas reaproveitáveis, **sem** logo no celular durante as perguntas.
- Texto sempre branco ou preto, o que der mais contraste (pior caso 4,58:1).
- Alternativas (fundo, texto, letra), verde/vermelho de resultado e ouro/prata/bronze **nunca** mudam.
- Abrangência: "Usar também durante as perguntas e no pódio", **ligada por padrão**. Entrada (sala de espera do telão, tela de nome e aguardo no celular) e encerramento **sempre** usam a marca quando ela está ligada.
- Painel, editor e tela de código do celular (`/join` sem código) **nunca** usam a marca.
- Formato: `branding: { enabled: false, bg: '#1d2a6b', logo: null, logoPlate: 'auto' | 'none' | 'white', scope: 'all' | 'entry' }` (CX 5.5).

### H14. Campo `branding` no navegador: padrões, quizzes antigos, backup e duplicação
**Como** apresentador, **quero** que a marca seja salva junto com o quiz e que meus quizzes e backups antigos continuem abrindo, **para** configurar uma vez e reaproveitar duplicando ou levando o backup para outro computador.

- **Prioridade:** Must · **Estimativa:** P (0,5 d) · **Depende de:** — · **Semana 3**
- **Código atual:** padrões do quiz em `QuizStore.create` (`common.js:100-110`); leitura em `QuizStore.get` (`common.js:93`); editor carrega em `editor.js:239`; backup `admin.html:173-177` (`version: 1`); importação salva o objeto como veio (`admin.html:178-195`); duplicação por cópia profunda (`admin.html:204-208`).

```gherkin
Funcionalidade: Marca guardada com o quiz

  Cenário: Quiz novo
    Quando crio um quiz em "+ Novo quiz"
    Então ele tem branding { enabled: false, bg: "#1d2a6b", logo: null, logoPlate: "auto", scope: "all" }  [I / A se houver teste do helper]

  Cenário: Quiz antigo sem o campo (critério 9)
    Dado um quiz salvo na versão 1.0.0, sem "branding"
    Quando abro o editor, a pré-visualização e inicio uma sessão
    Então tudo abre sem erro, com a marca desligada e a aparência padrão 3.0                    [I]

  Cenário: Backup antigo
    Dado um arquivo de backup gerado na 1.0.0
    Quando importo em "⬆ Importar"
    Então os quizzes entram sem erro, com a marca desligada                                     [I]

  Cenário: Campo com valores inválidos
    Dado um quiz importado com branding { enabled: "sim", bg: "vermelho", logoPlate: "x", scope: 3 }
    Então cada campo inválido volta ao padrão (enabled false, bg "#1d2a6b", logoPlate "auto", scope "all")
    E nenhum erro aparece                                                                      [A teste do normalizador / I]

  Cenário: Backup e reimportação levam a marca (critério 8)
    Dado um quiz com marca ligada, cor #0b4fa8 e logo
    Quando faço "⬇ Backup" e importo o arquivo em outro navegador
    Então o quiz importado tem a mesma cor, o mesmo logo, a mesma abrangência e o mesmo fundo do logo  [I]

  Cenário: Duplicar leva a marca (critério 8)
    Quando duplico um quiz com marca
    Então a cópia tem o mesmo branding                                                         [I]

  Cenário: Espaço cheio ao salvar
    Dado o localStorage quase cheio
    Quando salvo um quiz com logo
    Então aparece a mensagem existente "Espaço do navegador cheio. Use imagens menores ou exclua quizzes antigos (faça backup antes)."
    E a versão anterior do quiz continua salva                                                  [I]
```
> "Backup continua com `version: 1` (o campo é opcional e a importação da 1.0.0 segue aceitando)": **decisão provisória do PO — validar com PM**.

### H15. Servidor aceita, valida e serve o `branding`
**Como** apresentador, **quero** que a marca configurada chegue ao telão e aos celulares e sobreviva a um reinício do servidor, **para** que o cliente veja a marca do começo ao fim, mesmo se o servidor "dormir".

- **Prioridade:** Must · **Estimativa:** M (1,5 d) · **Depende de:** H14 · **Semana 3**
- **Código atual (onde o campo se perderia):**
  - Lista fechada `normalizeQuiz` (`quiz.js:25-57`) **descarta** campos desconhecidos; `imgUrl` aceita jpeg/png/webp/gif até ~3 MB (`quiz.js:14-20`).
  - Restauração passa pela mesma lista (`sanitizeSnapshot` → `normalizeQuiz`, `session.js:526`).
  - `extractImages` separa capa e imagens das perguntas (`session.js:500-513`) e devolve `null` para URLs `/img/...` já existentes (`session.js:504`); `/img/:code/:id` preserva o tipo (`server.js:194-199`).
  - Visão enviada a telão e celulares: `baseView().quiz` (`session.js:326-331`); `/api/sessions/:code/info` (`server.js:183-187`) não tem marca.
  - Cópia de segurança sem imagens (`session.js:421-443`); o telão repõe as imagens do quiz local em `withLocalImages` (`host.js:60-68`), mas não sabe do logo.

```gherkin
Funcionalidade: Marca no servidor

  Cenário: Campo não é descartado ao iniciar (critério 8)
    Dado um quiz com branding { enabled: true, bg: "#0b4fa8", logo: <PNG data URL>, logoPlate: "auto", scope: "all" }
    Quando chamo POST /api/sessions
    Então a sessão guarda o branding com os mesmos valores, exceto o logo, que vira /img/<código>/<id>  [A teste em session.test.js/server.test.js]

  Cenário: Logo servido como imagem com o tipo preservado
    Quando peço o /img/<código>/<id> do logo
    Então recebo image/png (ou image/webp) com o mesmo conteúdo enviado                        [A]

  Cenário: Marca disponível antes de entrar
    Quando o celular chama GET /api/sessions/<código>/info
    Então a resposta inclui branding { enabled, bg, logo (URL), logoPlate, scope }              [A]

  Cenário: Marca disponível no estado
    Então o estado enviado ao telão (host:state) e aos celulares (state) inclui o branding      [A]

  Cenário: Marca desligada não expõe logo (critério 7)
    Dado um quiz com branding.enabled = false e um logo guardado
    Quando inicio a sessão
    Então /info e o estado trazem branding nulo ou { enabled: false } sem logo
    E nenhuma rota /img serve o logo                                                           [A]

  Esquema do Cenário: Validação no servidor
    Dado um quiz com <campo> = <valor>
    Quando inicio a sessão
    Então o servidor guarda <resultado>                                                        [A]
    Exemplos:
      | campo     | valor                          | resultado                         |
      | bg        | "#0B4FA8"                      | "#0b4fa8"                         |
      | bg        | "#fa0"                         | "#ffaa00"                         |
      | bg        | "red" / "#12345" / ausente     | "#1d2a6b"                         |
      | enabled   | "true" (texto)                 | false                             |
      | logoPlate | "verde"                        | "auto"                            |
      | scope     | "tudo"                         | "all"                             |
      | logo      | data:image/svg+xml;base64,...  | null                              |
      | logo      | data:image/gif;base64,...      | null                              |
      | logo      | PNG com mais de 150 KB         | null                              |
      | (extra)   | branding.script = "x"          | campo descartado                  |

  Cenário: Restauração após reinício preserva a marca (critério 8)
    Dado uma sessão com marca e logo em andamento, com a cópia guardada no telão
    Quando o servidor reinicia e o telão restaura a sessão
    Então a sessão restaurada tem a mesma cor, abrangência e fundo do logo
    E o logo volta, reposto a partir do quiz salvo no navegador do telão                       [A teste de sanitizeSnapshot + I fluxo no navegador]

  Cenário: Restauração quando o quiz local não tem mais o logo
    Dado que o apresentador removeu o logo do quiz (ou excluiu o quiz) depois de iniciar
    Quando a sessão é restaurada
    Então a sessão volta com a cor e sem logo, sem erro                                         [I]

  Cenário: Cópia de segurança antiga (sessão iniciada na 1.0.0)
    Dado uma cópia de segurança sem branding
    Quando restauro
    Então a sessão volta com a aparência padrão, sem erro                                       [A]

  Cenário: Carga de 250 com marca (critério 23)
    Dado um quiz com marca ligada e logo de ~80 KB
    Quando rodo npm run loadtest -- <url> 250 <senha>
    Então há 0 erros                                                                           [A]
```
> Decisões provisórias do PO — validar com PM: (a) o servidor **descarta** silenciosamente um logo inválido (como já faz `imgUrl` com imagens), em vez de recusar a sessão: o editor já impede esses casos; (b) com a marca desligada, o servidor nem separa nem serve o logo; (c) se o apresentador trocar o logo depois de iniciar, a restauração usa o logo atual do quiz local (mesmo comportamento das imagens hoje).
> **Para o Desenvolvedor (viabilidade):** onde o resultado de "Automático" (placa ou não) é calculado: no editor, guardado num campo derivado, ou no palco, lendo os pixels do `/img`. Critério de aceite é o comportamento; o nome do campo é decisão técnica, mas se for campo novo entra na lista fechada (DoD 14).

### H16. Texto automático branco/preto e testes de contraste
**Como** cliente corporativo, **quero** que qualquer cor da minha marca deixe o texto legível, **para** não ter uma apresentação ilegível diante do meu público.

- **Prioridade:** Must · **Estimativa:** P (0,5 d) · **Depende de:** H01 · **Semana 3**
- **Regra:** `textOn(bg)` = branco ou preto, o que der maior contraste (CX 5.3). Tokens sobrescritos só os do palco (CX 5.6): `--stage-bg` = `--stage-bg-2` = cor (sólido), `--stage-ink` = `--stage-ink-2` = texto automático, `--stage-surface` = texto com 12%/10%, `--stage-cta-bg` = texto, `--stage-cta-ink` = cor.

```gherkin
Funcionalidade: Legibilidade garantida sobre qualquer cor

  Esquema do Cenário: Cor do texto e contraste (critério 2)
    Dado a cor de fundo <cor>
    Então o texto automático é <texto>
    E o contraste é pelo menos 4,5:1                                                           [A unitário]
    Exemplos:
      | cor     | texto   |
      | #1d2a6b | #ffffff |
      | #0b4fa8 | #ffffff |
      | #0d5c63 | #ffffff |
      | #14532d | #ffffff |
      | #7a1f3d | #ffffff |
      | #2b2f36 | #ffffff |
      | #9a3412 | #ffffff |
      | #4c1d95 | #ffffff |
      | #777777 | #000000 |
      | #ffff00 | #000000 |
      | #000000 | #ffffff |
      | #ffffff | #000000 |
      | #ffe680 | #000000 |

  Cenário: As 8 sugestões têm pelo menos 7:1
    Então cada cor sugerida tem contraste ≥ 7:1 com o seu texto automático                     [A unitário]

  Cenário: Pior caso matemático
    Dado qualquer cor #RRGGBB
    Então o contraste com o texto automático é ≥ 4,58:1 (teste com amostragem de cores, incluindo luminância ≈ 0,18)  [A unitário]

  Cenário: Pares dos tokens 6.3 conferidos
    Então um teste calcula os pares da tabela 6.3 (primária, ink, danger-ink, opt-1..6, rank-1..3, stage) e todos atingem o mínimo declarado  [A unitário]

  Cenário: Só tokens do palco mudam
    Dado um quiz com marca ligada
    Então --opt-*, --rank-*, --success*, --danger*, --warning* e os tokens da área de trabalho não mudam   [I]

  Cenário: Superfícies sobre a cor do cliente
    Então pílulas, chips e caixas de mensagem usam o texto automático com 12% (branco) ou 10% (preto) de opacidade no fundo
    E o texto sobre elas mantém ≥ 4,5:1                                                         [A unitário / I]
```
> **Para o Desenvolvedor (viabilidade):** a função precisa rodar no navegador e em `node:test`. Sugestão: módulo pequeno servido pela lista fechada de `server.js:205-212` e importável pelos testes; decisão técnica do Dev.

### H17. Telão aplica a marca
**Como** cliente corporativo, **quero** ver minha cor e meu logo no telão desde a sala de espera, **para** que o público reconheça a minha empresa no evento.

- **Prioridade:** Must · **Estimativa:** P (1 d) · **Depende de:** H07, H08, H09, H10, H15, H16 · **Semana 3**
- **Código atual:** sala de espera `host.js:106-115`, topo `host.js:103-104`, pergunta/revelação `host.js:116-133`, classificação `host.js:134-135`, pódio `host.js:136-146`; QR em caixa branca `host.html:15`. Tamanhos do logo: CX 5.4.

```gherkin
Funcionalidade: Marca do cliente no telão

  Cenário: Sala de espera com marca (critério 1)
    Dado um quiz com marca ligada, cor #0b4fa8 e logo PNG transparente
    Quando abro o telão na sala de espera
    Então o fundo é sólido #0b4fa8, sem gradiente nem vinheta
    E o logo aparece acima do título com altura máx. 12vh e largura máx. 30vw, proporção mantida
    E todo o texto é branco, sem opacity                                                       [I]

  Cenário: QR intocado (critério 3, parte de inspeção)
    Então o QR continua preto sobre a caixa branca, com a margem branca, em qualquer cor de marca  [I]

  Cenário: Abrangência ligada (critério 5)
    Dado scope = "all"
    Quando passo por pergunta, revelação, classificação e pódio
    Então o fundo é a cor do cliente e o logo aparece pequeno no topo (altura máx. 6vh)         [I]

  Cenário: Abrangência desligada (critério 5)
    Dado scope = "entry"
    Então pergunta, revelação e classificação usam o tema padrão 3.0
    E sala de espera e encerramento (pódio) usam a marca                                        [I]

  Cenário: Elementos fixos não mudam (critério 4)
    Dado o mesmo quiz com e sem marca
    Então fundo, texto e letra das 6 alternativas, e ouro/prata/bronze com texto escuro, são idênticos  [I comparação de estilos computados]

  Cenário: Contraste em todas as telas do palco (critério 2)
    Dado as cores #0b4fa8, #ffe680 e #777777
    Então todo texto do telão (inclusive faixa de entrada, contador, pílulas e mensagens) tem ≥ 4,5:1 com o fundo  [I DevTools]

  Cenário: Marca sem logo
    Dado marca ligada sem logo
    Então só a cor muda e não há espaço vazio reservado ao logo                                 [I]

  Cenário: Marca desligada
    Dado branding.enabled = false
    Então o telão usa o tema padrão 3.0 em todas as fases e não baixa nenhum logo               [I aba Rede]

  Cenário: Placa branca
    Dado logoPlate = "white" (ou "auto" resolvido como placa)
    Então o logo aparece sobre um retângulo branco arredondado                                  [I]

  Cenário: Restauração preserva a marca no telão
    Dado uma sessão com marca restaurada após reinício
    Então o telão volta com a cor e o logo                                                       [I]

  Cenário: Barra de controles, gaveta e avisos
    Então a barra de controles, a gaveta, a faixa de pausa e o aviso fixo não seguem a marca (mantêm tokens próprios com contraste resolvido)  [I]
```
> Decisões provisórias do PO — validar com PM: (a) o pódio final segue a regra do **encerramento** (sempre com marca, mesmo com `scope = "entry"`), porque é a mesma tela do "Fim do quiz!"; (b) barra de controles e gaveta (área do apresentador sobre o telão) não seguem a marca; (c) "idênticas" no critério 4 = fundo, texto e letra; o contorno de seleção/correta usa `--stage-ink` (CX 6.4) para continuar visível sobre qualquer cor; (d) alternativas esmaecidas (`.dim`, opacidade .35 na revelação) ficam como exceção documentada à regra "sem opacity", por serem estado inativo; encaminhar ao CX.

### H18. Celular aplica a marca
**Como** participante, **quero** ver a marca do cliente ao entrar e ao final, **para** saber que estou no quiz certo e reconhecer o evento.

- **Prioridade:** Must · **Estimativa:** P (1 d) · **Depende de:** H07, H13, H15, H16 · **Semana 3**
- **Código atual:** tela de código `play.html:28-39`, tela de nome `play.html:41-58` (lê `/info` em `play.html:44`), "encerrado" `play.html:48`, aguardo `play-ui.js:73-81`, pergunta `play-ui.js:84-98`, resultado `play-ui.js:101-118`, classificação `play-ui.js:121-127`, encerramento `play-ui.js:130-138`. Logo no celular: altura máx. 56 px, largura máx. 60%.

```gherkin
Funcionalidade: Marca do cliente no celular

  Cenário: Tela de código sem marca
    Dado /join sem código
    Então a tela usa o tema padrão 3.0                                                          [I]

  Cenário: Tela de nome com marca (critério 1)
    Dado /j/<código> de um quiz com marca #ffe680 e logo
    Então o fundo é #ffe680 sólido, o logo aparece acima do cartão branco (altura máx. 56 px)
    E o cartão do formulário continua branco, com campo e botão legíveis                       [I]

  Cenário: Aguardo e encerramento com marca (critério 1)
    Então "Você está dentro!" e "Fim do quiz!" mostram fundo, logo e texto em preto automático  [I]

  Cenário: Perguntas com abrangência ligada (critério 5)
    Dado scope = "all"
    Então pergunta, resultado e classificação têm o fundo do cliente e nenhum logo              [I]

  Cenário: Perguntas com abrangência desligada
    Dado scope = "entry"
    Então pergunta, resultado e classificação usam o tema padrão 3.0                           [I]

  Cenário: Telas de acerto e erro não mudam (critério 4)
    Então as caixas verde e vermelha do resultado e as 6 alternativas são idênticas com e sem marca  [I]

  Cenário: Botão primário sobre a cor do cliente
    Dado a marca #0b4fa8
    Então "Confirmar resposta" tem fundo branco (texto automático) e texto #0b4fa8 (≥ 4,58:1)    [I]

  Cenário: Sem marca, sem download do logo (critério 7)
    Dado um quiz com marca desligada
    Quando entro pelo celular
    Então a aba Rede não mostra nenhum pedido de logo                                           [I]

  Cenário: Logo leve (critério 7)
    Então o logo baixado pelo celular tem no máximo 150 KB                                     [I aba Rede / A]

  Cenário: Logo que não carrega
    Dado que o /img do logo responde 404 (ex.: servidor reiniciou e a sessão ainda não foi restaurada)
    Então a tela aparece com a cor e sem imagem quebrada                                         [I]

  Cenário: Pré-visualização
    Dado /admin/preview/:id de um quiz com marca
    Então o celular simulado aplica a mesma marca nas mesmas telas                              [I]

  Cenário: Quiz encerrado ao abrir o link
    Dado uma sessão já encerrada
    Quando abro /j/<código>
    Então "Este quiz já foi encerrado." aparece com a marca                                     [I]

  Cenário: Pausa e reconexão
    Então a sobreposição "Quiz pausado" e a faixa "Reconectando…" mantêm suas cores próprias, com contraste ≥ 4,5:1  [I]

  Cenário: Timer sobre a cor do cliente
    Dado uma marca clara (#ffe680) e menos de 5 s restantes
    Então o número e o anel do timer continuam legíveis (≥ 3:1), usando a cor de texto automática  [I]
```
> Decisões provisórias do PO — validar com PM: (a) a tela "Este quiz já foi encerrado." conta como encerramento e usa a marca; (b) com marca, o estado "últimos 5 s" do timer não troca de cor (hoje `play.css:39` usa `#ffd1d1`, ilegível sobre fundo claro); a sinalização colorida fica só no tema padrão; encaminhar ao CX.

### H19. Logo: formatos, redução e transparência
**Como** apresentador, **quero** enviar o logo do cliente em PNG, WebP ou JPG e que ele fique leve e mantenha a transparência, **para** que apareça integrado à cor escolhida e carregue rápido nos celulares.

- **Prioridade:** Must · **Estimativa:** M (1,5 d) · **Depende de:** H14 · **Semana 3**
- **Código atual:** `uploadImage` converte tudo para JPEG com fundo branco (`common.js:66-79`, fundo em `common.js:76`). O logo precisa de caminho próprio (CX 5.4). **Decisão 2.7:** sem SVG.

```gherkin
Funcionalidade: Upload do logo

  Esquema do Cenário: Formatos aceitos
    Quando envio um logo <formato>
    Então ele é aceito e guardado em WebP com transparência (ou PNG quando o navegador não gera WebP, ex.: Safari)  [I]
    Exemplos:
      | formato               |
      | PNG transparente      |
      | WebP transparente     |
      | JPG                   |

  Cenário: SVG recusado (critério 6)
    Quando escolho um arquivo .svg
    Então vejo "Use PNG com fundo transparente. SVG ainda não é aceito."
    E o logo anterior (se houver) continua                                                     [I]

  Cenário: Outros formatos (GIF, HEIC, PDF, arquivo que não é imagem)
    Quando escolho um desses arquivos
    Então vejo "Formato não aceito para o logo. Use PNG (de preferência com fundo transparente), WebP ou JPG."
    E o logo anterior continua                                                                 [I]

  Cenário: Transparência preservada
    Dado um PNG com fundo transparente
    Quando ele é processado
    Então os pixels transparentes continuam transparentes (sem fundo branco)                    [I]

  Cenário: Redução para 512 px
    Dado um PNG de 3000×1000 px
    Então o logo guardado tem lado maior de 512 px e proporção mantida                          [I]

  Cenário: Logo pequeno não é ampliado
    Dado um PNG de 200×80 px
    Então ele é guardado sem ampliação                                                          [I]

  Cenário: Logo pesado demais, segunda tentativa
    Dado um logo que passa de 150 KB em 512 px
    Então o sistema refaz em 384 px e guarda se ficar ≤ 150 KB                                  [I]

  Cenário: Logo pesado mesmo em 384 px
    Dado um logo que passa de 150 KB mesmo em 384 px (ex.: foto com muito detalhe)
    Então vejo "Não conseguimos deixar o logo leve o suficiente. Use um arquivo mais simples (PNG com poucas cores) e tente de novo."
    E o logo anterior continua                                                                 [I]

  Cenário: Meta de peso (critério 7)
    Dado os 3 logos de teste do CX
    Então cada logo guardado tem ≤ 150 KB (meta ≤ 80 KB)                                       [I]

  Cenário: Arquivo corrompido
    Quando envio um .png que o navegador não consegue abrir
    Então vejo "Não foi possível ler a imagem." e o logo anterior continua                     [I]

  Cenário: Imagens das perguntas não mudam
    Então capa e imagens das perguntas continuam usando uploadImage (JPEG, 1024 px)             [I]

  Cenário: Texto de ajuda
    Então o campo mostra "PNG com fundo transparente, na horizontal, com pelo menos 400 px de largura. Também aceita WebP e JPG. O logo é reduzido automaticamente."  [I]
```
> Decisões provisórias do PO — validar com PM: (a) mensagem para GIF/HEIC/outros (o escopo só define a do SVG); (b) texto de ajuda do CX 5.4 **sem** "e SVG", para obedecer a decisão 2.7; (c) logo pequeno aceito sem aviso. Encaminhar textos ao CX.

### H20. Cartão "Aparência" no editor
**Como** apresentador, **quero** um cartão no editor para ligar a marca, escolher a cor, enviar o logo e decidir a abrangência, **para** configurar a marca do cliente em menos de 3 minutos sem ajuda.

- **Prioridade:** Must · **Estimativa:** M (1,5 d) · **Depende de:** H14, H16, H19 · **Semana 4**
- **Código atual:** cartão "Configurações" em `editor.html:28-47`; campos ligados por `data-s` em `editor.js:247-256`; componente de imagem `editor.js:37-58`. Microcopy: CX 5.7. Campos: CX 5.2. Rótulos associados desde o início (escopo 1.2, UX-14).

```gherkin
Funcionalidade: Cartão Aparência

  Cenário: Cartão com os textos aprovados
    Quando abro o editor
    Então vejo, ao lado de "Configurações", o cartão "Aparência" com o subtítulo "Mostre a marca do cliente no telão e no celular dos participantes."
    E os controles "Usar a marca do cliente neste quiz", "Adicionar logo", "Fundo do logo" (Automático · Sem fundo · Placa branca), "Cor de fundo" com "Código da cor", 8 sugestões, "Usar também durante as perguntas e no pódio" e "Voltar ao padrão"  [I]

  Cenário: Padrões
    Dado um quiz novo ou antigo sem marca
    Então o interruptor está desligado, a cor é #1d2a6b, "Automático" está selecionado e a abrangência está marcada  [I]

  Cenário: Interruptor desligado
    Dado o interruptor desligado
    Então os demais controles ficam visíveis porém desabilitados, e o telão e o celular usam o tema padrão  [I]

  Cenário: Escolher uma sugestão
    Quando clico na sugestão "azul" (#0b4fa8)
    Então o seletor e o campo de texto mostram #0B4FA8 e o quiz é salvo automaticamente          [I]

  Esquema do Cenário: Código da cor digitado
    Quando digito <entrada> em "Código da cor"
    Então <resultado>                                                                          [I]
    Exemplos:
      | entrada   | resultado                                                                       |
      | #0b4fa8   | a cor é aplicada                                                                |
      | #FA0      | a cor #ffaa00 é aplicada                                                        |
      | 0b4fa8    | aparece "Use o formato #RRGGBB, por exemplo #0B4FA8." e a última cor válida é mantida |
      | #12345    | aparece a mesma mensagem e a última cor válida é mantida                        |
      | azul      | aparece a mesma mensagem e a última cor válida é mantida                        |
      | (vazio)   | aparece a mesma mensagem e a última cor válida é mantida                        |

  Esquema do Cenário: Mensagem de contraste (cor que gera baixo contraste)
    Quando escolho a cor <cor>
    Então vejo <mensagem> com estilo <estilo>                                                  [I]
    Exemplos:
      | cor     | mensagem                                                                                                       | estilo       |
      | #0b4fa8 | "Texto em branco · contraste N:1. Ótimo para projetor."                                                       | badge verde  |
      | #777777 | "Texto em preto · contraste N:1. Legível, mas em sala muito clara o projetor pode apagar a tela. Cores mais escuras ou mais claras funcionam melhor." | badge amarelo |
      | #ffe680 | badge verde e o aviso "Fundos muito claros perdem força no projetor. Se puder, teste na sala antes do evento." | verde + informativo |

  Cenário: Nenhuma cor é bloqueada
    Quando escolho qualquer cor válida, inclusive #ffffff ou #ffff00
    Então a cor é aceita (os avisos só orientam)                                               [I]

  Cenário: Abrangência
    Quando desmarco "Usar também durante as perguntas e no pódio"
    Então vejo a dica "Desmarcado, a marca aparece só na entrada e no encerramento." e scope passa a "entry"  [I]

  Cenário: Voltar ao padrão com confirmação
    Quando clico em "Voltar ao padrão"
    Então vejo "Remover o logo e a cor deste quiz e voltar à aparência padrão?" com [Cancelar] e [Voltar ao padrão]
    Quando confirmo
    Então o logo é removido, a cor volta a #1d2a6b, o fundo do logo a "Automático", a abrangência a marcada e o interruptor desliga  [I]

  Cenário: Cancelar o Voltar ao padrão
    Quando cancelo
    Então nada muda                                                                            [I]

  Cenário: Remover só o logo
    Quando clico em "Remover" no logo
    Então só o logo sai; cor e demais opções ficam                                             [I]

  Cenário: Acessibilidade do cartão
    Então cada controle tem rótulo associado (for/id ou envolvido), o interruptor tem role="switch" e estado anunciado
    E a mensagem de erro da cor está ligada ao campo por aria-describedby                       [I]

  Cenário: Salvamento automático e aviso ao sair
    Quando altero qualquer campo do cartão
    Então o quiz é salvo como os demais campos (status no topo, Ctrl+S, aviso ao sair sem salvar)  [I]

  Cenário: Mudança durante uma sessão ao vivo
    Dado uma sessão já iniciada com este quiz
    Quando altero a marca no editor
    Então a sessão em andamento não muda; a nova marca vale na próxima sessão                   [I]
```
> Decisões provisórias do PO — validar com PM: (a) "Voltar ao padrão" também **desliga** o interruptor (o texto da confirmação fala em "voltar à aparência padrão"); (b) código sem "#" é recusado (CX só define #RGB e #RRGGBB); (c) com o interruptor desligado, os controles ficam visíveis e desabilitados.
> Tempo de configuração ≤ 3 min com 3 pessoas: critério 10, **[H]**.

### H21. Avisos de logo pouco visível e placa branca automática
**Como** apresentador, **quero** ser avisado quando o logo some sobre a cor escolhida e que o sistema resolva sozinho, **para** não descobrir no evento que o logo do cliente não aparece.

- **Prioridade:** Must · **Estimativa:** P (0,5 d) · **Depende de:** H19, H20 · **Semana 4**
- **Regra (CX 5.3):** luminância média dos pixels **não transparentes** do logo comparada com a cor de fundo; contraste < 3:1 em "Automático" → placa branca. Logo sem transparência → placa desnecessária + dica.

```gherkin
Funcionalidade: Logo sempre visível

  Cenário: Logo escuro sobre fundo escuro (critério 6)
    Dado um logo PNG transparente azul-escuro e a cor de fundo #1d2a6b, com "Automático"
    Então o logo aparece sobre a placa branca no telão, no celular e nas miniaturas
    E vejo "Seu logo ficaria pouco visível sobre esta cor, então ele aparece sobre uma placa branca. Para mudar, escolha Sem fundo."  [I]

  Cenário: Recalcula ao trocar a cor
    Dado o caso acima
    Quando troco a cor para #ffe680
    Então a placa sai e a mensagem some                                                         [I]

  Cenário: Apresentador escolhe "Sem fundo"
    Dado o caso de baixa visibilidade
    Quando escolho "Sem fundo"
    Então o logo aparece sem placa, mesmo pouco visível (escolha respeitada)                   [I]

  Cenário: Apresentador escolhe "Placa branca"
    Então a placa aparece com qualquer cor e qualquer logo                                       [I]

  Cenário: Logo com fundo próprio (critério 6)
    Dado um JPG (ou PNG sem pixels transparentes)
    Então vejo "Este logo tem fundo próprio. Para ficar integrado à cor escolhida, use um PNG com fundo transparente."
    E em "Automático" não há placa                                                              [I]

  Cenário: Cálculo testável
    Dado pixels de teste (opacos escuros, opacos claros, todos transparentes)
    Então a função de luminância média ignora os transparentes e retorna o valor esperado        [A unitário, se o Dev isolar a função]

  Cenário: Logo totalmente transparente
    Dado um PNG sem nenhum pixel visível
    Então o logo é aceito sem placa e sem erro de cálculo                                        [I]
```

### H22. Prévia da marca no editor e na pré-visualização
**Como** apresentador, **quero** ver na hora como ficam o telão e o celular com a marca, **para** ajustar antes do evento sem precisar abrir uma sessão.

- **Prioridade:** Must · **Estimativa:** P (0,5 d) · **Depende de:** H18, H20 · **Semana 4**
- **Escopo:** miniaturas "Prévia: telão" (sala de espera) e "Prévia: celular" (entrada) no cartão; `/admin/preview/:id` aplica a marca no celular simulado (DoD 6). **Fora (3.1):** prévia do telão no `/admin/preview` (UX-22).

```gherkin
Funcionalidade: Prévia da marca

  Cenário: Miniaturas atualizadas na hora
    Dado o cartão "Aparência" com a marca ligada
    Quando troco a cor, o logo, o fundo do logo ou a abrangência
    Então as miniaturas "Prévia: telão" e "Prévia: celular" mostram o resultado em menos de 1 s, sem salvar  [I]

  Cenário: Miniaturas fiéis
    Então as miniaturas usam a mesma regra de texto automático, placa e posição do logo que o palco real  [I]

  Cenário: Marca desligada
    Então as miniaturas mostram o tema padrão 3.0                                               [I]

  Cenário: Pré-visualização do celular
    Dado /admin/preview/:id de um quiz com marca e scope "entry"
    Quando navego pelas etapas
    Então entrada e encerramento têm a marca e as perguntas usam o tema padrão                  [I]
```

---

## 7. Épico E: Versão e medição

### H25. Versão 3.0.0 no painel, no login e no log
**Como** suporte e apresentador, **quero** ver qual versão está publicada, **para** saber o que está no ar no Render e relatar problemas com precisão.

- **Prioridade:** Must · **Estimativa:** P (0,5 d) · **Depende de:** — · **Semana 4**
- **Código atual:** `package.json:3` `"version": "1.0.0"`; log de subida `server.js:293-294` sem versão; painel e login (`admin.html:17-28`) sem rodapé.

```gherkin
Funcionalidade: Número da versão

  Cenário: Fonte única
    Então package.json tem "version": "3.0.0"
    E nenhum HTML ou JS do cliente tem "3.0.0" escrito à mão                                    [A grep]

  Cenário: Rodapé do painel
    Quando abro /admin logado
    Então vejo no rodapé, discreto, "Quiz ao Vivo 3.0.0"                                        [I]

  Cenário: Tela de login
    Quando abro /admin sem login
    Então vejo "Quiz ao Vivo 3.0.0" também                                                       [I]

  Cenário: Muda junto com o package.json
    Dado que altero package.json para "3.0.1" e reinicio o servidor
    Então o rodapé e o log mostram 3.0.1 sem outra alteração                                    [A teste / I]

  Cenário: Log de inicialização
    Quando o servidor sobe
    Então o log tem uma linha com "Quiz ao Vivo 3.0.0"                                          [A / I]

  Cenário: Telão e celular sem versão (critério 25)
    Então /host/:codigo, /join, /j/:codigo e /admin/preview/:id não mostram a versão             [I]

  Cenário: Rodapé com contraste
    Então o texto do rodapé tem ≥ 4,5:1 (--ink-2 sobre --surface-2)                              [I]
```
> Endpoint de versão ou valor injetado: decisão técnica do Dev (escopo 3). Se for endpoint público, só retorna o número.

### H26. Métricas na linha `sessao_encerrada`
**Como** PM, **quero** saber quantas sessões usam a marca e quantas respostas têm troca de seleção, **para** medir a adoção da 3.0.0 e decidir sobre a resposta com um toque na 3.1.

- **Prioridade:** Must · **Estimativa:** P (0,5 d) · **Depende de:** H15 · **Semana 4**
- **Código atual:** linha de métrica em `session.js:267-270` (sem nomes); seleção no celular em `play-ui.js:149-156`; envio da resposta em `play.html:125-131` e `server.js:278-283`. **Metas:** escopo 6 (adoção ≥ 40%) e decisão 2.4 (trocas < 3% reabre o tema).

```gherkin
Funcionalidade: Métricas da 3.0.0

  Cenário: Marca na métrica
    Dado uma sessão com marca ligada e scope "all"
    Quando a sessão é encerrada
    Então a linha sessao_encerrada inclui "marca": true e "marcaEscopo": "all"                  [A]

  Cenário: Sem marca
    Então a linha inclui "marca": false e "marcaEscopo": null                                   [A]

  Cenário: Trocas de seleção
    Dado 10 respostas, das quais 2 tiveram troca antes de confirmar
    Quando a sessão é encerrada
    Então a linha inclui "respostas": 10 e "respostasComTroca": 2                               [A]

  Cenário: Sem dados pessoais
    Então a linha não contém nomes, textos de perguntas, tokens nem IPs                         [A]

  Cenário: Valor inválido vindo do celular
    Dado um cliente que envia um contador de trocas negativo, texto ou gigante
    Então o servidor ignora o valor (conta como sem troca) e a resposta é aceita normalmente      [A]

  Cenário: Carga
    Então npm run loadtest -- <url> 250 <senha> continua com 0 erros                            [A]
```
> Decisões provisórias do PO — validar com PM: (a) "troca" = em escolha única, tocar numa alternativa diferente da já selecionada; em várias corretas, desmarcar uma já marcada; (b) a métrica é o número de respostas com pelo menos uma troca (não o total de toques), que é o que a regra "< 3% das respostas" precisa.

### T01. Notas de versão e roteiro da demonstração (PO + CX; não é história de desenvolvimento)
- Resumo "o que mudou para o apresentador" (escopo 3).
- Roteiro de 10 minutos: mesmo quiz em três aparências (padrão 3.0, marca escura `#0b4fa8`, marca clara `#ffe680`), mostrando sala de espera com QR, entrada pelo celular, uma pergunta, revelação e pódio (critério 27).
- Capturas "antes (1.0.0) e depois (3.0.0)" das mesmas telas: o time de agentes pode gerar no navegador **[I]**; a apresentação ao investidor é **[H]**.

---

## 8. Critérios de homologação: quem verifica o quê

### 8.1 Verificáveis pelo time de agentes (automático ou inspeção de código/navegador)

| Crit. | O que | Como | Histórias |
|---|---|---|---|
| 1 | 3 marcas nas telas de entrada/encerramento com fundo, logo e texto automático | [I] navegador, estilos computados e capturas | H17, H18 |
| 2 | Contraste ≥ 4,5:1 sobre a cor do cliente; teste das 8 cores + `#777777`, `#ffff00`, `#000000`, `#ffffff` | [A] unitário + [I] DevTools | H16, H17, H18 |
| 3 (parte) | QR preto sobre caixa branca em qualquer marca | [I] inspeção | H17 |
| 4 | Alternativas, verde/vermelho, ouro/prata/bronze idênticos com e sem marca | [I] comparação de estilos computados | H17, H18 |
| 5 | Abrangência ligada/desligada | [I] | H17, H18 |
| 6 | Placa branca automática, dica do JPG, mensagem do SVG | [I] com arquivos de teste | H19, H21 |
| 7 | Logo ≤ 150 KB; sem marca não baixa logo | [I] aba Rede + [A] teste do servidor | H15, H18, H19 |
| 8 | Marca sobrevive a iniciar, reinício com restauração, duplicar, backup/reimportação | [A] testes de `quiz.js`/`session.js` + [I] fluxo | H14, H15 |
| 9 | Quizzes e backups antigos abrem com marca desligada | [A] normalizador + [I] | H14 |
| 11 | Nenhuma cor fixa no palco | [A] grep | H07 |
| 12 | Contrastes da tabela 6.3 (telão, celular, painel, editor) | [A] unitário + [I] DevTools | H01, H02, H16 |
| 13 (parte) | Telão em 16:9, 4:3 e 16:10 sem texto cortado | [I] emulação de viewport | H08 |
| 14 | Nada abaixo de `--tv-caption` | [I] estilos computados | H08 |
| 15 | Fonte local, ≤ 100 KB, OFL, acentos, `swap` | [A] tamanho/rota + [I] aba Rede | H03 |
| 16 | `prefers-reduced-motion` e foco visível | [I] emulação + Tab | H12 |
| 17 | Sala de espera com 250 (mais recentes, "+N") | [A] loadtest + [I] captura do telão | H11 |
| 18 | Confirmar visível em 667 px | [I] emulação 375×667 | H13 |
| 19 | Gabarito desliga na pergunta seguinte; rótulo | [I] | H04 |
| 20 | PageDown/Enter; dois toques = uma etapa | [I] | H05 |
| 21 | Pergunta nova sem correta + pendência | [I] + [A] servidor | H06 |
| 22 | Downloads bloqueados não apagam nada | [I] navegador com downloads múltiplos bloqueados | H23 |
| 23 | `npm test` e loadtest de 250 com marca, 0 erros | [A] | todas que mexem no servidor |
| 24 (parte) | Chrome e Edge desktop; emulação de Android/iOS | [I] | todas |
| 25 | `package.json` 3.0.0, rodapé, sem versão no palco | [A] grep + [I] | H25 |
| 26 | Nada das Sprints 2/3 na entrega | [I] revisão de código | todas |
| 27 (parte) | Capturas antes/depois e ensaio do roteiro no navegador | [I] | T01 |

### 8.2 Verificação pós-publicação pelo investidor/PM (exige pessoas ou equipamento)

| Crit. | O que | Quem / onde |
|---|---|---|
| Gate sem. 1 | Projetor real com luz acesa (alternativas B e C, código, ranking) e celular ao sol com fonte do sistema no máximo (CX 6.5, passos 2 e 3) | PM + CX, sala real |
| 3 | QR lido por **3 celulares diferentes a 5 m** da tela projetada, com cada uma das 3 marcas | PM, sala com projetor |
| 10 | Apresentador que não participou do projeto configura cor + logo em **até 3 min** sem ajuda (3 pessoas, pelo menos 2 conseguem) | PM/CX, teste moderado |
| 13 | Da última fileira (ou ≥ 10 m), com luz acesa, leem-se pergunta, 6 alternativas, código, faixa de entrada e ranking; projetor 16:9 e 4:3/16:10 reais | PM, sala com projetor |
| 18 (complemento) | Confirmar visível num iPhone SE (ou Android de 667 px) físico | PM, aparelho real |
| 24 (parte) | Chrome Android e Safari iOS em aparelhos físicos, ponta a ponta | PM, aparelhos reais |
| 27 | Demonstração de 10 minutos ao investidor | PO + CX apresentam; investidor avalia |
| Métricas (escopo 6) | Adoção ≥ 40% em 60 dias, mediana ≤ 3 min, percepção de 2 clientes | PM/investidor, após publicação |

---

## 9. Decisões provisórias do PO — validadas pelo PM em 05/12/2026 (consolidadas)

> **Resultado da validação:** 25 aprovadas sem alteração; **PD-15** aprovada com ajuste do rótulo da opção de abrangência; **PD-25** ajustada (aceitar o código sem "#" e normalizar). Detalhes em "Validação do PM", no topo deste documento. As linhas abaixo mostram o texto original do PO.

| # | História | Decisão provisória | Motivo (opção mais simples coerente com o escopo) |
|---|---|---|---|
| PD-01 | H02 | Erro do celular fora do cartão branco usa `--stage-ink` com ícone, não vermelho sobre azul-noite | Par vermelho/azul-noite não tem contraste calculado na 6.3 |
| PD-02 | H09 | Chip desconectado com borda tracejada, sem `opacity` no texto | Critério 2 proíbe texto com `opacity` sobre a cor do cliente |
| PD-03 | H12 | Com marca, anel de foco do palco = cor do texto automático | `#ffd166` some sobre marcas amarelas |
| PD-04 | H10 | Faixa de entrada oculta na fase "ended" | Não há como entrar num quiz encerrado |
| PD-05 | H10 | Host da faixa vem de `joinUrl` (PUBLIC_URL) | É o mesmo endereço do QR |
| PD-06 | H10 | Campo de código do celular aceita o espaço do "ABC 123" | O agrupamento 3+3 induz a digitar com espaço |
| PD-07 | H11 | Exatamente 60 chips | Escopo diz "~60" |
| PD-08 | H04 | Pausar/retomar não desliga o gabarito; recarregar e restaurar desligam | Escopo fala em "a cada pergunta" |
| PD-09 | H05 | Trava compartilhada teclado + botão, liberada 800 ms após a resposta do servidor; Enter não avança com foco em botão/link; PageUp sem ação | Evita duplo avanço e duplo acionamento |
| PD-10 | H23 | Diálogo de espaço cheio ganha o texto B5 ("Se cancelar…") | Só texto, da mesma UX-03 no CX |
| PD-11 | H14 | Backup continua `version: 1` | Campo opcional; importação antiga segue válida |
| PD-12 | H15 | Servidor descarta logo inválido em vez de recusar a sessão | Igual ao `imgUrl` atual; o editor já impede |
| PD-13 | H15 | Marca desligada: servidor não separa nem serve o logo | Atende ao critério 7 com o menor caminho |
| PD-14 | H15 | Restauração usa o logo atual do quiz local | Igual às imagens hoje |
| PD-15 | H17 | Pódio final segue a regra do encerramento (sempre com marca) | É a tela "Fim do quiz!" |
| PD-16 | H17 | Barra de controles e gaveta do telão não seguem a marca | Área do apresentador, como painel/editor |
| PD-17 | H17 | "Idênticas" (critério 4) = fundo, texto e letra; contorno de seleção/correta segue `--stage-ink` | CX 6.4; mantém o contorno visível |
| PD-18 | H17 | Alternativas `.dim` na revelação são exceção documentada à regra "sem opacity" | Estado inativo, já existente |
| PD-19 | H18 | "Este quiz já foi encerrado." usa a marca | Conta como encerramento |
| PD-20 | H18 | Com marca, timer dos últimos 5 s não muda de cor | `#ffd1d1`/âmbar podem sumir sobre cor clara |
| PD-21 | H19 | Mensagem para GIF/HEIC/outros: "Formato não aceito para o logo. Use PNG (de preferência com fundo transparente), WebP ou JPG." | Escopo só define a do SVG |
| PD-22 | H19 | Ajuda do logo sem "e SVG" | Decisão 2.7 |
| PD-23 | H19 | Logo pequeno aceito sem aviso e sem ampliação | Mais simples |
| PD-24 | H20 | "Voltar ao padrão" também desliga o interruptor | Texto da confirmação: "voltar à aparência padrão" |
| PD-25 | H20 | Código da cor sem "#" é recusado | CX define só #RGB e #RRGGBB |
| PD-26 | H20 | Interruptor desligado: controles visíveis e desabilitados | Mostra o que existe sem permitir edição inútil |
| PD-27 | H26 | "Troca" definida por tipo de pergunta; métrica = respostas com ≥ 1 troca | É o que a regra "< 3% das respostas" mede |

---

## 10. Dúvidas em aberto e dependências

**Para o PM**
- **D1. Prazo da UX-26:** desdobrada em histórias testáveis, soma ~8,5 d contra ~7 d do escopo (total ~26,5 d contra ~25 d). A UX-26 está em "nunca sai". Proposta: absorver na semana 5 ou aceitar que H24 e H11 saiam primeiro, como já prevê a linha de corte. Preciso da confirmação.
- **D2.** Validar as 27 decisões provisórias da seção 9 (as de maior impacto visual: PD-15, PD-17, PD-18, PD-20).

**Para o CX/UX**
- Desenho do chip desconectado (PD-02), anel de foco e timer sobre a cor do cliente (PD-03, PD-20), exceção das alternativas esmaecidas (PD-18), textos novos de PD-01, PD-21 e PD-22.
- Preparar os 3 temas de teste (escuro `#0b4fa8`, claro `#ffe680`, médio `#777777`) com logos PNG transparentes, incluindo um logo azul-escuro (para o caso da placa) e um JPG com fundo (para a dica).

**Para o Desenvolvedor (viabilidade técnica)**
- Onde calcular o "Automático" do fundo do logo (H15/H21) e como compartilhar `textOn`/contraste entre navegador e `node:test` (H16).
- Fonte: confirmar peso real do subconjunto e se há algarismos tabulares (H03), até o gate da semana 1.
- UX-03: um Excel único ou vários arquivos (H23). UX-02: gabarito só na gaveta, se < 0,5 d (H04).
- Endpoint ou injeção para a versão (H25).

**Para o Jurídico** (escopo 2.8, sem ação de produto): lembrete sobre o uso de marcas de terceiros já enviado pelo PM.

**Dependências críticas**
- H01 → todo o épico A e H16. H07 + H08 → H17/H18 (palco 100% em tokens antes da marca, como manda o roadmap).
- H14 → H15 → H17/H18/H26. H19 → H20 → H21/H22.
- Gate da semana 1 (pessoas + projetor) precisa acontecer antes de iniciar a semana 2; se a alternativa B ou C falhar, o CX ajusta **só o token** e H02/H07 absorvem.
