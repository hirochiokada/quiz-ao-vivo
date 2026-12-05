# Escopo da versão 3.0.0: Quiz ao Vivo

**Autor:** Product Manager · **Data:** 05/12/2026 · **Status:** decidido (as decisões de produto são do PM, por delegação do investidor)
**Base:** `docs/cx-revisao-layout.md` (UX-01 a UX-30, seções 4, 5 e 6), `docs/benchmark-quiz.md`, seção "Decisões" de `docs/backlog-agora.md`, `package.json` (versão atual 1.0.0).

---

## Resumo

A 3.0.0 é a versão **"a marca do cliente no palco"**: nova identidade visual (tokens, fonte Atkinson Hyperlegible Next, escala do telão por altura, palco azul-noite) mais a personalização de marca por quiz (cor de fundo e logo), e junto entram as correções baratas de gravidade alta que protegem o evento ao vivo (contraste, gabarito, perda de dados, avanço duplo, correta pré-marcada). Ciclo: **4 semanas de desenvolvimento + 1 semana de homologação** (1 desenvolvedor), com linha de corte definida. Importação Excel, identificação, enquete e som (Sprints 2/3 originais) **não entram**.

**Por que "3.0.0" (e não 1.1 ou 2.0):** a versão muda a identidade visual de todas as telas e o formato do quiz (novo campo `branding`, que precisa entrar em `quiz.js` e no backup). É uma mudança visível e de formato de dados. O número foi pedido pelo investidor e é coerente com o tamanho da mudança; não há versão 2.x publicada, e isso fica registrado aqui para não gerar dúvida depois.

### Fatos e hipóteses
| Tipo | Item |
|---|---|
| Fato (código/docs) | Cores fixas espalhadas em ~30 valores (`host.html`, `play.css`, `preview.html`, `host.js:140`); falhas de contraste A1/A2/M6 calculadas; gabarito persistente (A3); exportação que pode apagar sem download (A4); sem trava de avanço (A5); correta pré-marcada (A8); `uploadImage` converte tudo em JPEG com fundo branco (não serve para logo) |
| Hipótese (validar) | Clientes corporativos valorizam a marca no telão a ponto de influenciar a compra/uso (pedido veio de conversas, não de dados); a direção azul-noite funciona em projetor real; a fonte nova pesa ≤ 80 KB e tem algarismos tabulares; apresentadores configuram a marca em menos de 3 minutos sem ajuda |

---

## 1. Decisão sobre cada UX-xx

Critério: **MoSCoW** para a 3.0.0. *Must* = obrigatório pelo objetivo da versão (marca + identidade) ou correção alta e barata (P). *Should* = barato e melhora diretamente as telas que o investidor vai ver. *Won't (3.0.0)* = fica para depois. *Recusada* = não faremos (ou não faremos da forma proposta).

### 1.1 Aprovadas para a 3.0.0

| Ordem | ID | Escopo aprovado | Esforço | MoSCoW | Justificativa |
|---|---|---|---|---|---|
| 1 | **UX-27** | Tokens de design 3.0 completos (tabela 6.3), com o bloco de compatibilidade e migração das cores fixas de `host.html`, `play.css`, `preview.html` e `host.js` para tokens do palco | M (~4 d) | Must | Base de tudo. Sem tokens, a marca do cliente vira remendo em ~30 pontos |
| 1 | **UX-01** | Contraste AA nas alternativas, classificação/pódio e texto de erro (`--danger-ink`) | absorvida na UX-27 | Must | Alta gravidade (A1, A2, M6); sai de graça com os tokens |
| 2 | **UX-28** | Atkinson Hyperlegible Next, woff2 variável, subconjunto latino, auto-hospedada, `font-display: swap`, arquivo de licença OFL junto | P (~1,5 d) | Must | Identidade visual nova é obrigatória; ganho real de legibilidade a distância e em nomes do ranking |
| 3 | **UX-29** | Escala tipográfica do telão em vh (tokens `--tv-*`), nada no telão abaixo de `--tv-caption` | P (~2 d) | Must | É o que torna a "nova identidade" perceptível no telão; resolve projetor 4:3/16:10 |
| 4 | **UX-30 (parcial)** | Só os componentes do **palco** e os básicos: botão, campo, alternativa (celular e telão), chip, pílula, timer, faixa de entrada, toast (visual). Diálogo acessível fica para a UX-12 | M → reduzido (~3 d) | Must | Consistência visual onde o público olha. O resto da biblioteca não é visível para o investidor |
| 5 | **UX-05** | Faixa de entrada persistente no telão + código agrupado 3+3 | P (~1,5 d) | Must | Alta; já especificada nos tokens; quem chega atrasado consegue entrar |
| 6 | **UX-26** | Personalização de marca por quiz (seção 5), com os ajustes das decisões da seção 2 deste documento (sem SVG, sem segunda cor, sem temas reaproveitáveis) | G (~7 d) | Must | Pedido central dos clientes. Depende da UX-27 |
| 7 | **UX-02** | Gabarito desliga a cada pergunta + rótulo "Mostrar gabarito (aparece no telão)". A opção "só na gaveta" fica a critério do Dev se custar < 0,5 d | P (~0,5 d) | Must | Alta: estraga o quiz diante de todos |
| 8 | **UX-04** | PageDown/Enter avançam; trava de ~800 ms contra avanço duplo | P (~0,5 d) | Must | Alta: avanço sem volta no meio do evento |
| 9 | **UX-08** | Pergunta nova sem correta pré-marcada (decisão de produto tomada: **aprovado**) | P (~0,5 d) | Must | Alta: gabarito errado sem aviso. A validação existente cobre o resto |
| 10 | **UX-03** | "Exportar os antigos" só apaga após confirmação explícita do apresentador (aviso de permissão, progresso, pergunta final). Excel único com várias abas: decisão técnica do Dev | P (~1,5 d) | Must | Alta: perda irreversível de resultados |
| 11 | **UX-15** | `prefers-reduced-motion` e `:focus-visible` padronizado (com o anel `--focus-ring-stage` no palco) | P (~1 d) | Should | Já marcada "Agora → 3.0.0"; barato com os tokens |
| 12 | **UX-09** | Sala de espera com mais recentes primeiro (últimos ~60 + "+N participantes"), chips em `--tv-caption` | P (~1 d) | Should | A sala de espera é a tela-vitrine da marca do cliente; precisa funcionar com 250 |
| 13 | **UX-07 (parte A)** | Só o botão **Confirmar fixo no rodapé** (zona do polegar, `safe-area`). Sem resposta com um toque | P (~0,5 d) | Should | Alta (A7) e é só CSS, já que o `play.css` será refeito. A parte "seleção sem recriar a tela" fica para a 3.1 |
| 14 | **UX-10 (parte)** | Só o texto aprovado da história 1.3 (seção 4 do CX: linha de ajuda + linha sobre GIF/transparência) | P (< 0,5 d) | Should | Fecha a história 1.3, que está pendente; custo de troca de texto |

**Total estimado:** ~25 dias de desenvolvimento, que cabem em 4 semanas com folga pequena + 1 semana de homologação e ajustes.

**Linha de corte** (se o cronograma escorregar, sai nesta ordem): UX-10 parte → UX-09 → UX-15 (fica só o `prefers-reduced-motion`) → UX-30 reduzida ao mínimo (alternativas, chip, timer). **Nunca saem:** UX-27, UX-01, UX-28, UX-29, UX-26, UX-02, UX-03, UX-04, UX-08, UX-05.

### 1.2 Ficam para depois

| ID | Destino | Justificativa |
|---|---|---|
| UX-06 (estados de conexão no celular) | **3.1 (primeiro item)** | Alta, mas M e não visual; sozinha já é meia sprint. Não cabe junto com a marca sem estourar o ciclo |
| UX-07 parte B (seleção sem recriar a tela, foco preservado) | 3.1 | Alta para leitor de tela; exige refatorar `play-ui.js`. A parte visual (Confirmar fixo) já entra |
| UX-11 (toast e avisos) | 3.1 | Média; na 3.0.0 o toast só ganha o visual novo |
| UX-12 (diálogos acessíveis) | 3.1 | Média; independente da identidade |
| UX-13 (login com contexto, sem o "restam N") | 3.1 | Média; ver decisão 2.5 |
| UX-14 (editor acessível e status de salvamento) | 3.1 | Média; o cartão "Aparência" novo já nasce com rótulos associados (critério de homologação) |
| UX-16, UX-17 (painel estável, telão ciente da conexão) | 3.1 | Médias, não visuais |
| UX-22 (prévia do telão no `/admin/preview`) | 3.1 | Na 3.0.0 a prévia da marca fica nas miniaturas do cartão "Aparência" (UX-26), o que basta para o apresentador e para a demonstração |
| UX-10 (restante: HEIC, não-imagem, "Preparando imagem…") | 3.1 | Média |
| UX-18, UX-19, UX-25 | Depois (backlog) | Médias/baixas, polimento |
| UX-20 (posição a cada pergunta) | Depois, com decisão própria | Muda a dinâmica do jogo; precisa de validação com clientes |
| UX-21 (descrição de imagem) | Depois, junto com a mudança de formato do E4 | Novo campo no quiz, backup e planilha; agrupar com a próxima mudança de formato |
| UX-23 (pré-leitura antes das alternativas) | Depois | Muda o fluxo e o cálculo de tempo no servidor; risco em `session.js` e no loadtest |
| UX-24 (pódio com suspense) | Junto com o E6 (som) | Sem som, o suspense perde força; E6 não entra na 3.0.0 |

### 1.3 Recusadas (no todo ou em parte)

| Item | Decisão | Justificativa |
|---|---|---|
| UX-07: resposta com **um toque** na escolha única | Recusada para a 3.0.0 | Ver decisão 2.4 |
| UX-13: "restam N tentativas" no login | Recusada | Ver decisão 2.5 |
| UX-26: segunda cor de destaque (D-UX26-2) | Recusada na v1 | Uma cor + texto automático cobre o pedido e impede combinações ilegíveis |
| UX-26: logo no celular durante as perguntas | Recusada (alinhado ao CX) | Espaço do celular é da pergunta e do Confirmar |
| UX-26: gradiente ou vinheta no tema do cliente | Recusada | Fundo sólido garante o contraste calculado; profundidade não foi pedida por ninguém |

---

## 2. Decisões abertas do CX: respostas do PM

| # | Pergunta | Decisão | Motivo |
|---|---|---|---|
| 2.1 (D-UX26-1) | Marca só na entrada ou na apresentação inteira? | **Opção por quiz, ligada por padrão para a apresentação inteira** ("Usar também durante as perguntas e no pódio"). A entrada (sala de espera do telão, tela de nome e aguardo no celular) e o encerramento sempre usam a marca quando ela está ligada. Cores das alternativas, verde/vermelho de resultado e ouro/prata/bronze **nunca** mudam | O pedido literal (entrada) fica atendido; trocar de identidade no meio da apresentação estranha mais do que ajuda; cliente que quiser só a entrada desmarca |
| 2.2 | Direção visual e cor primária | **Aprovada a direção "palco azul-noite, trabalho neutro"** e a primária **`#3b3fd8`**, com os tokens da tabela 6.3 sem alteração. Cor padrão da marca (quando ligada e sem cor escolhida): `#1d2a6b`. **Condição (gate da semana 1):** teste em projetor real conforme 6.5 (passos 2 e 3). Se a alternativa B (`#2f6fec`) ou a C (amarela) falharem na última fileira com luz acesa, o CX ajusta só o token e seguimos | Afasta o produto do roxo do Kahoot!, é neutra para receber a marca do cliente e todos os pares têm contraste calculado ≥ AA |
| 2.3 | Fonte web ou do sistema | **Atkinson Hyperlegible Next (SIL OFL 1.1), auto-hospedada** no próprio Express, woff2 variável só com o subconjunto latino, cache longo, `font-display: swap`, licença (`OFL.txt`) junto do arquivo. **Proibido CDN de terceiros** (LGPD e firewall corporativo). Teto: **≤ 100 KB** no total; se passar, ou se não houver algarismos tabulares, timer/pontos/ranking usam a fonte do sistema com `tabular-nums`. Se a fonte inteira falhar nesses critérios, cai para a opção B (sistema) sem bloquear a versão | Legibilidade a distância e em nomes (I/l/1, O/0) é o ganho que o investidor "vê"; custo de rede pequeno e sem espera graças ao `swap` |
| 2.4 | Resposta com um toque na escolha única (UX-07) | **Não na 3.0.0. Mantemos o "Confirmar"**, agora fixo no rodapé | (1) Nosso diferencial é o texto da alternativa no celular: a pessoa lê e às vezes troca de ideia; (2) toque acidental com o polegar vira resposta errada irreversível; (3) mesmo comportamento para escolha única e várias corretas; (4) muda a dinâmica sem dado que justifique. **Para reavaliar:** o Dev registra na linha de métrica de `sessao_encerrada` a quantidade de trocas de seleção antes de confirmar (agregado, sem nomes). Se for < 3% das respostas, reabrimos o tema na 3.1 |
| 2.5 | "Restam N tentativas" no login | **Não.** Mantém "Senha incorreta." e, no bloqueio, "Muitas tentativas. Tente de novo em X minutos." | Informar o saldo ajuda quem tenta adivinhar a senha e não ajuda o apresentador legítimo, que erra 1 ou 2 vezes. A mensagem do bloqueio já diz o que fazer |
| 2.6 (D-UX26-3) | Temas de cliente reaproveitáveis | **Depois.** Na 3.0.0, duplicar o quiz já leva a marca | Depende de armazenamento no servidor (item 10 do RICE) |
| 2.7 (D-UX26-4) | Aceitar SVG no logo | **Não na 3.0.0.** Aceita PNG (recomendado), WebP e JPG. Ao escolher SVG, mensagem: "Use PNG com fundo transparente. SVG ainda não é aceito." | Corta esforço e um vetor de risco (scripts embutidos, renderização variável). Reavaliar na 3.1 se clientes pedirem |
| 2.8 (D-UX26-5) | Uso da marca de terceiros | Sem ação de produto; lembrete enviado ao Jurídico (o logo fica no navegador do apresentador e na memória do servidor durante a sessão) | — |
| 2.9 | Logo: regras técnicas | Seguir a seção 5.4 do CX (512 px, WebP com transparência ou PNG, meta ≤ 80 KB, refaz em 384 px acima de 150 KB) e a 5.5 (campo `branding` na lista fechada de `quiz.js`, servido como as imagens, presente em `/api/sessions/:code/info`, restaurado por `withLocalImages` após reinício, levado no backup/duplicação, quizzes antigos com `enabled: false`) | Evita a mesma armadilha registrada no E4 (campo descartado pelo servidor) |

---

## 3. Versão: onde aparece

| Item | Decisão |
|---|---|
| `package.json` | `"version": "3.0.0"`. É a **única fonte** do número; nada de versão escrita à mão em HTML |
| Rodapé do `/admin` (painel) | Texto discreto: **"Quiz ao Vivo 3.0.0"**, lido do `package.json` pelo servidor (por exemplo, um endpoint de versão ou valor injetado na página, a critério do Dev). Visível também na tela de login do painel |
| Log de inicialização do servidor | Uma linha com a versão (ajuda o suporte a saber o que está publicado no Render) |
| Telão e celular | **Não mostram a versão.** O palco é do cliente; versão ali só polui |
| Notas de versão | O PO registra um resumo da 3.0.0 (o que mudou para o apresentador) para a demonstração ao investidor |

---

## 4. Roadmap do ciclo (1 desenvolvedor)

| Semana | Entregas | Responsável principal | Saída |
|---|---|---|---|
| 1 | UX-27 + UX-01 (tokens com compatibilidade), UX-28 (fonte), UX-02, UX-04, UX-08 | Dev; CX valida visual | **Gate:** teste em projetor e celular ao sol (seção 6.5, passos 2 e 3). Aprovação do PM para seguir |
| 2 | UX-29, UX-30 parcial, UX-05, UX-09, UX-15, UX-07 parte A, migração das cores fixas restantes | Dev | Telão e celular 100% em tokens (pré-requisito da marca) |
| 3 | UX-26: dados e servidor (`branding` em `quiz.js`, `/info`, imagens, restauração, backup), pipeline do logo | Dev; PO escreve as histórias antes da semana 3 | Marca aplicada de ponta a ponta com dados de teste |
| 4 | UX-26: cartão "Aparência" no editor (microcopy 5.7, avisos de contraste e de logo, miniaturas), UX-03, texto da 1.3, versão 3.0.0 | Dev; CX revisa textos e avisos | Candidata à publicação |
| 5 | Homologação (seção 5), correções, demonstração ao investidor | PM, PO, CX | Publicação |

**Trabalho a encaminhar:** PO, histórias com Gherkin para UX-26 (dados, editor, aplicação no palco, logo), UX-03 e versão, e a atualização da Definição de Pronto com os itens de contraste. CX/UX, valida o gate da semana 1, revisa o cartão "Aparência" e prepara os 3 temas de teste. Desenvolvedor, implementação na ordem acima e testes unitários de contraste.

---

## 5. Critérios de homologação da 3.0.0 (o PM só aprova a publicação com todos atendidos)

### 5.1 Marca do cliente (UX-26)
1. Com 3 marcas de teste (uma escura `#0b4fa8`, uma clara `#ffe680` e uma média `#777777`), cada uma com logo PNG transparente: sala de espera do telão, tela de nome, aguardo e encerramento no celular mostram fundo sólido na cor do cliente, logo nos tamanhos da 5.4 e texto em branco ou preto automático.
2. Contraste do texto sobre a cor do cliente **≥ 4,5:1 em todas as telas do palco**, inclusive textos secundários (nenhum texto com `opacity` sobre a cor do cliente). Teste unitário cobre as 8 cores sugeridas e os casos-limite `#777777`, `#ffff00`, `#000000`, `#ffffff`.
3. QR code continua preto sobre caixa branca e é lido por 3 celulares diferentes a 5 m da tela projetada com cada marca.
4. Alternativas, verde/vermelho de resultado e ouro/prata/bronze **idênticos** com e sem marca.
5. Opção "Usar também durante as perguntas e no pódio": ligada = fundo do cliente + logo pequeno no telão (só fundo no celular); desligada = tema padrão durante as perguntas.
6. Logo azul-escuro sobre fundo azul-marinho recebe placa branca automaticamente, com a mensagem prevista. JPG com fundo próprio mostra a dica de PNG transparente. SVG recebe a mensagem de "ainda não aceito".
7. Logo guardado ≤ 150 KB; sem marca, a página do celular não baixa logo.
8. A marca sobrevive a: iniciar sessão (campo não é descartado pelo servidor), **reinício do servidor com restauração pelo telão** (logo volta), duplicar quiz, backup JSON e reimportação.
9. Quizzes e backups criados antes da 3.0.0 abrem sem erro, com a marca desligada e a aparência padrão 3.0.
10. Um apresentador que não participou do projeto configura cor + logo em **até 3 minutos** sem ajuda (teste com 3 pessoas; pelo menos 2 de 3 conseguem).

### 5.2 Identidade visual (UX-27 a UX-30, UX-01, UX-05, UX-09, UX-15)
11. Nenhuma cor fixa restante no palco: busca por `#` hexadecimal em `host.html`, `play.css`, `preview.html` e `host.js` só encontra tokens (exceções listadas e justificadas pelo Dev).
12. Contrastes da tabela 6.3 conferidos com ferramenta (ex.: DevTools) no telão, celular, painel e editor: texto ≥ 4,5:1, texto grande e componentes ≥ 3:1. Alternativa C com texto escuro; 1º, 2º e 3º lugar com texto escuro.
13. Projetor real, sala com luz acesa: da última fileira (ou a ≥ 10 m), leem-se pergunta, as 6 alternativas, código da sala, faixa de entrada e ranking. Telão testado em 16:9 e em 4:3 (ou 16:10) sem texto cortado.
14. Nada no telão abaixo de `--tv-caption` (pílulas, contador, chips, faixa de entrada).
15. Fonte: carregada do próprio servidor (nenhuma requisição a domínio externo na aba Rede), arquivo ≤ 100 KB, licença OFL presente, acentos do português corretos, sem texto invisível durante o carregamento (`swap`).
16. Com `prefers-reduced-motion` ativo, nada pulsa nem desliza; foco visível em todos os botões do painel, editor e telão por teclado.
17. Sala de espera com 250 participantes (loadtest): os nomes mais recentes aparecem sem rolagem e o "+N participantes" está correto.
18. Celular de 667 px de altura (iPhone SE ou equivalente), pergunta com imagem e 6 alternativas: botão Confirmar visível sem rolar.

### 5.3 Correções de gravidade alta
19. UX-02: gabarito ligado na pergunta 1 está desligado ao passar para a pergunta 2; rótulo diz "(aparece no telão)".
20. UX-04: PageDown e Enter avançam; dois toques rápidos no Espaço (ou passador) avançam **uma** etapa só.
21. UX-08: pergunta nova não tem correta marcada e a validação acusa "marque a alternativa correta" até o apresentador marcar.
22. UX-03: com downloads múltiplos **bloqueados** no navegador, nenhum resultado é apagado; o apagamento só ocorre após "Sim, liberar espaço".

### 5.4 Qualidade e publicação
23. `npm test` passa; `npm run loadtest -- <url> 250 <senha>` com 0 erros, **com marca ligada** (logo incluído no `/info`).
24. Testado ponta a ponta em Chrome e Edge (desktop: telão, painel, editor), Chrome Android e Safari iOS (participante), conforme a Definição de Pronto.
25. `package.json` em 3.0.0 e rodapé do `/admin` mostrando "Quiz ao Vivo 3.0.0"; telão e celular sem versão.
26. Nenhum item das Sprints 2/3 (importação Excel, identificação, enquete, som) misturado na entrega.
27. **Demonstração ao investidor ("ver como ficou"):** roteiro de 10 minutos com o mesmo quiz em três aparências (padrão 3.0, marca escura, marca clara), mostrando sala de espera com QR, entrada pelo celular, uma pergunta, revelação e pódio; mais capturas de tela "antes (1.0.0) e depois (3.0.0)" das mesmas telas. Preparado pelo PO com o CX.

---

## 6. Métricas de sucesso

| Métrica | Meta | Como medir |
|---|---|---|
| Adoção da marca | ≥ 40% das sessões com marca ligada nos 60 dias após a publicação | Acrescentar `marca: true/false` e `marcaEscopo` à linha `sessao_encerrada` (já existente, sem nomes) |
| Tempo para configurar a marca | ≤ 3 min (mediana) | Teste moderado com 3 a 5 apresentadores na homologação |
| Falhas de contraste | 0 falhas AA no palco, com qualquer cor | Teste unitário + auditoria manual (critérios 2 e 12) |
| Legibilidade no projetor | 100% dos itens lidos da última fileira no teste de sala | Checklist do critério 13 |
| Estabilidade | 0 erros no loadtest de 250; 0 incidentes de gabarito exposto ou avanço duplo reportados | Loadtest + relato dos apresentadores |
| Peso no celular | Aumento ≤ 100 KB (fonte) na primeira carga; logo ≤ 150 KB | Aba Rede do navegador |
| Percepção do cliente | Pelo menos 2 dos clientes que pediram a marca confirmam que atende | Conversa conduzida pelo investidor/PM após a demonstração |

---

## 7. Riscos e mitigação

| Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|
| UX-26 (G) estourar o prazo | Média | Alto | Tokens antes (semanas 1-2); cortes definidos (sem SVG, sem 2ª cor, sem temas); linha de corte da seção 1.1 |
| Direção azul-noite não funcionar no projetor | Baixa | Médio | Gate da semana 1; ajuste só de tokens, sem retrabalho de layout |
| Campo `branding` descartado pelo servidor ou perdido na restauração | Média | Alto | Critério 8; teste automatizado do `quiz.js` com o campo |
| Cliente escolhe cor clara e o projetor "lava" a tela | Média | Médio | Avisos do editor (5.3); recomendação de testar na sala |
| Fonte pesada ou sem tabulares | Baixa | Baixo | Teto de 100 KB e plano B (sistema) já decididos |
| Expectativa do investidor além do escopo (ex.: temas, som) | Média | Médio | Este documento e a demonstração deixam claro o que é 3.0.0 e o que é 3.1 |
| Correções de alta gravidade adiadas (UX-06, UX-07 parte B) seguem afetando eventos em Wi-Fi ruim | Média | Alto | UX-06 é o primeiro item da 3.1; comunicar aos apresentadores a orientação de recarregar a página |

## 8. Recomendação

Executar a 3.0.0 exatamente com o escopo da seção 1.1, na ordem da seção 4, com o gate de projetor na semana 1, e aprovar a publicação só com os 27 critérios da seção 5. A 3.1 começa pela UX-06 e pela UX-07 parte B (eventos com rede ruim e acessibilidade), seguida de UX-11, UX-12, UX-13 e UX-22.

---

## Homologação 3.0.0 (PM, 05/12/2026)

### Decisão: **APROVADA para publicar no Render**, com duas conferências rápidas do time antes do deploy

**Base da decisão:** QA aprovado sem bug bloqueante (`npm test` 82/82; e2e com reinício 95/95; loadtest de 250 com 0 erros com e sem marca e nos modos de ranking `end`/`never`; trava de avanço duplo ok; segurança do logo sem achados; regressões da Sprint 1 ok). Defeito baixo do `.dockerignore` corrigido. CX sem bloqueios, com os ajustes recomendados já implementados (placa branca só quando o logo tem ≥ 3:1 com branco, mensagem para logo claro, barra superior em 1280×720). Os itens que exigem pessoas ou equipamento já estavam definidos como verificação pós-publicação (V3 do `docs/backlog-v3.md`).

**Antes do deploy (o time faz, sem pessoas nem equipamento; leva minutos):**
1. **Critério 22 (perda de dados, gravidade alta):** confirmar por inspeção de código ou teste que nenhum resultado é apagado sem o clique em "Sim, liberar espaço", seja qual for o resultado dos downloads. Se isso estiver garantido, o comportamento do navegador real deixa de ser risco de perda. **Este item bloqueia** se a conferência falhar.
2. **Critério 26:** revisar o diff da 3.0.0 e confirmar que não há nada de importação Excel, identificação, enquete ou som. **Bloqueia** se algo aparecer, até ser retirado.

**Itens não verificados ou parciais (não bloqueiam):**
| Crit. | Decisão |
|---|---|
| 16 (reduced-motion e foco visível) | Não bloqueia (risco baixo, sem efeito em dados ou no jogo). Conferir na lista pós-publicação. Se falhar, corrigir na 3.0.1 |
| 24 (Edge) | Não bloqueia: o Edge usa o mesmo motor do Chrome, que passou. Vai para a lista pós-publicação |
| 27 (capturas e roteiro) | Não bloqueia a publicação. **É pré-requisito da demonstração ao investidor**: PO + CX preparam com a versão publicada |
| 1 (3ª marca), 5, 6, 12 (parciais) | Aceitos com a evidência atual. A 3ª marca e os parciais entram no roteiro da demonstração |
| 13 (16:10 não testado) | Aceito: 16:9 e 4:3 passaram, e o 16:10 fica entre os dois. Vai para a lista pós-publicação |

**Observações do QA (aceitas):**
- **Letra B no celular com 3,01:1:** passa como texto grande (≥ 3:1), igual com e sem marca. Aceito para a 3.0.0. **Para a 3.1:** escurecer levemente `--opt-2` para ter folga (meta ≥ 4,5:1 com branco), a cargo do CX + Dev.
- **Superfície sobre `#1260de` com exatamente 4,500:1:** passa no AA. Aceito, sem ação; incluído na conferência em projetor abaixo.

**Versão:** `package.json` em 3.0.0, exibida no rodapé e no login do `/admin` (critério 25 passou).

### Lista de verificação pós-publicação (para o investidor; cerca de 1 hora numa sala com projetor)
Prepare: notebook ligado ao projetor, 3 celulares diferentes (pelo menos 1 iPhone e 1 Android, de preferência um de tela pequena) e 3 quizzes iguais: um sem marca, um com marca escura e um com marca clara, todos com logo.

1. **Sala de espera:** com cada um dos 3 quizzes, os 3 celulares leem o QR a cerca de 5 m da tela. O logo e a cor aparecem no telão e no celular.
2. **Leitura a distância:** com a luz acesa, do fundo da sala (ou a ≥ 10 m), dá para ler a pergunta, as 6 alternativas (atenção à azul B e à amarela C), o código da sala, a faixa "Entre em…" e o ranking.
3. **Jogo completo:** responder uma pergunta pelos celulares, ver a revelação e chegar ao pódio. O botão Confirmar aparece sem rolar no celular pequeno.
4. **Passador de slides:** avança com o passador (ou PageDown). Dois cliques rápidos avançam uma etapa só.
5. **Configurar a marca:** 3 pessoas que não participaram do projeto tentam colocar cor e logo num quiz, sem ajuda. Meta: pelo menos 2 conseguem em até 3 minutos.
6. **Navegadores:** abrir o painel e o telão no Edge, e conferir o projetor em 16:10, se houver.
7. **Acessibilidade rápida:** no notebook, navegar o painel com a tecla Tab (o foco aparece em todo botão); com "reduzir movimento" ligado no sistema, nada pisca nem desliza.
8. **Clientes:** mostrar a 2 dos clientes que pediram a marca e perguntar se atende.

**Se algo falhar:** anotar a tela, o aparelho e a foto. Correção numa 3.0.x, com prioridade sobre a 3.1. Problemas de cor ou legibilidade se corrigem nos tokens; se a fonte nova atrapalhar, vale o plano B (fonte do sistema). **Métricas** (escopo §6): o PM acompanha a adoção da marca (meta ≥ 40% das sessões em 60 dias) pela linha `sessao_encerrada`.
