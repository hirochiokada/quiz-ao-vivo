# Escopo da versão 3.1.0: Quiz ao Vivo

**Autor:** Product Manager · **Data:** 05/12/2026 · **Status:** decidido, aprovado pelo investidor
**Base:** 3.0.0 publicada (commit `cb72d26`), `docs/escopo-v3.md`, `docs/backlog-v3.md` (Validação do PM), esclarecimento do investidor.
**Natureza:** "versão final de hoje". O escopo é enxuto de propósito. Tudo o que não está na seção 2 fica para depois.

## Resumo
A marca do cliente passa a valer **só na capa** (tela de entrada). Durante o quiz, o palco é **branco com letras pretas**, no telão e no celular. A capa padrão também é branca e preta, e o apresentador pode personalizar com fundo (cor ou imagem com escurecer/clarear), logo e **uma fonte, uma cor e um tamanho para todos os textos**. Os avisos orientam, mas não bloqueiam.

---

## 1. Decisões (substituem as da 3.0.0 onde houver conflito)

| # | Decisão | Substitui |
|---|---|---|
| 1 | **Marca só na capa**: sala de espera do telão (com QR e código) e, no celular, telas de nome e de aguardo. As telas de código (`/join` sem código) e de encerramento usam o padrão branco | Decisão 2.1 do escopo 3.0.0, PD-15, opção "usar também durante as perguntas" (deixa de existir) |
| 2 | **Palco padrão branco e preto em todo lugar** (capa sem marca, perguntas, revelação, classificação, pódio, telão e celular). Não existe mais azul-noite como padrão no palco | Direção "palco azul-noite" (decisão 2.2 do escopo 3.0.0). A primária `#3b3fd8` e a área de trabalho (painel/editor) não mudam |
| 3 | **Tokens do palco padrão:** `--stage-bg: #ffffff`; `--stage-ink: #14142b` (18:1); `--stage-ink-2` cinza com ≥ 7:1 sobre branco (CX define o valor; referência `#3f3f55`); superfícies (pílulas, chips) em cinza claro sólido com o texto em ≥ 7:1; timer dos últimos 5 s volta a mudar de cor, usando `--danger-ink` (≥ 4,5:1 sobre branco) | Tokens `--stage-*` da tabela 6.3 do CX |
| 4 | **As cores das alternativas e do pódio continuam fixas**, com o texto como está (branco; escuro na C; escuro em ouro/prata/bronze). Novidade: **borda fina de 2 px em `#5c5c75`** (6,48:1 sobre branco) em todas as alternativas e blocos do pódio, para que a amarela (C) e a prata não sumam no fundo branco. O contorno de seleção/correta passa a usar `--stage-ink` (preto) | — |
| 5 | **Contraste automático na capa deixa de ser regra e vira sugestão.** Ao trocar a cor ou a imagem de fundo, o sistema sugere branco ou preto para o texto, **enquanto o apresentador não tiver escolhido uma cor de texto**. Depois que ele escolhe, a escolha dele prevalece | Regra 5.3 do CX ("sem escolha manual") |
| 6 | **Aviso de contraste sem bloqueio** (cor do texto contra a cor de fundo ou contra a luminância média da imagem já escurecida/clareada): **≥ 4,5:1** sem aviso ("Bom contraste"); **3 a 4,5:1** "Contraste baixo: pode ficar difícil de ler no projetor"; **< 3:1** "Contraste muito baixo: o texto pode ficar ilegível". Nenhuma combinação é impedida | — |
| 7 | **QR sempre na caixa branca**, com margem, fora de qualquer personalização | — |
| 8 | **Uma fonte, uma cor e um tamanho para todos os textos da capa** (título, instrução de entrada, código, "Aguardando participantes", nomes). Estilo texto a texto fica para depois | — |
| 9 | **Tamanho:** escala única de **80% a 200%** (padrão 100%). No telão, nenhum texto da capa fica abaixo de `--tv-caption`, mesmo em 80%. **No celular a escala não se aplica** (tamanhos fixos garantem o formulário e o uso com uma mão); fonte e cor sim, nos textos fora do cartão branco | — |
| 10 | **Fontes: lista fechada de 4 fontes SIL OFL 1.1, auto-hospedadas, sem CDN e sem envio de arquivo de fonte.** Ver 1.1 | Decisão 2.3 do escopo 3.0.0 (é ampliada) |
| 11 | **Imagem de fundo só no telão.** No celular, a capa usa a **cor de fundo** (que sempre existe, mesmo com imagem). Motivo: 250 celulares baixando 300 KB cada, no Wi-Fi do evento, somam ~75 MB no momento mais crítico, que é a entrada | — |
| 12 | Versão no `package.json`: **3.1.0** (função nova e mudança de comportamento) | — |

### 1.1 Fontes da capa
| Fonte | Estilo | Por que está na lista |
|---|---|---|
| **Atkinson Hyperlegible Next** (padrão, já hospedada) | Sem serifa, alta legibilidade | Padrão do produto e a mais legível a distância |
| **Montserrat** | Sem serifa geométrica | Estilo comum em marcas corporativas |
| **Merriweather** | Serifada | Tom institucional/editorial, legível em tela |
| **Oswald** | Condensada | Títulos de impacto e nomes longos de evento |

- Subconjunto latino em woff2, pesos 400 e 700 (ou variável, se for menor). **Teto: ≤ 90 KB por fonte nova e ≤ 250 KB para as três novas somadas**, com arquivo de licença OFL junto.
- **Carregamento sob demanda:** telão e celular baixam **só** a fonte escolhida na capa daquele quiz. Quem não personaliza não baixa nada a mais.
- Se uma fonte passar do teto ou não tiver a acentuação completa do português, ela sai da lista (mínimo de 3 fontes). Não se troca por outra hoje.

### 1.2 Migração do `branding` da 3.0.0 (quizzes antigos continuam funcionando)
Mantém o mesmo objeto `branding` (sem campo novo na raiz do quiz e backup em `version: 1`), com estes campos acrescentados. Um normalizador único roda no navegador (ao abrir, importar ou duplicar) e no servidor (ao iniciar e ao restaurar a sessão):

| Campo 3.1.0 | Valor para quiz da 3.0.0 | Valor para quiz sem `branding` |
|---|---|---|
| `enabled` | mantém | `false` |
| `bg` | mantém | `#ffffff` |
| `logo`, `logoPlate` | mantêm | `null`, `'auto'` |
| `textColor` (novo) | branco ou preto pela regra automática sobre `bg` (o mesmo visual que o cliente já via na 3.0.0) | `#14142b` |
| `font` (novo) | `'atkinson'` | `'atkinson'` |
| `scale` (novo) | `100` | `100` |
| `bgImage` (novo) | `null` | `null` |
| `overlay` (novo, de −60 = clarear a +60 = escurecer) | `0` | `0` |
| `scope` | **descartado** (a marca agora é sempre só na capa) | — |

Valores inválidos voltam ao padrão sem erro: fonte fora da lista, escala fora de 80 a 200, cor que não seja hexadecimal (aceitando sem "#", como na PD-25), imagem que não seja PNG/JPEG/WebP válida.

---

## 2. Entra hoje (3.1.0)
1. Palco padrão branco e preto (decisões 2, 3 e 4), no telão e no celular, inclusive pausa, reconexão e telas de estado. Verde/vermelho de acerto e erro no celular não mudam.
2. Marca restrita à capa (decisão 1), com a migração 1.2.
3. Cartão "Aparência" no editor, simplificado: interruptor; **cor de fundo**; **imagem de fundo** (adicionar, trocar, remover) com o controle **"Escurecer / clarear o fundo"**; **logo** (como na 3.0.0); **cor do texto** (com sugestão automática até o apresentador escolher); **fonte** (lista 1.1, com o nome escrito na própria fonte); **tamanho do texto** (80% a 200%); aviso de contraste (decisão 6); prévia da capa no telão e no celular; "Voltar ao padrão" (volta ao branco e preto).
4. **Imagem de fundo:** PNG, JPEG ou WebP; reduzida no navegador para **lado maior 1920 px** e **≤ 300 KB** (refaz em 1280 px se passar; se ainda passar, mensagem e a imagem não é aceita); exibida em `cover` no telão; guardada no quiz como as imagens das perguntas (separada ao iniciar a sessão, servida pelo servidor, reposta do quiz local na restauração); recusa SVG, GIF e URL externa com as mesmas proteções do logo. Se faltar espaço no navegador, vale a mensagem atual do salvamento.
5. As 4 fontes auto-hospedadas (1.1).
6. `package.json` em 3.1.0 (aparece no rodapé e no login do `/admin`, como na 3.0.0).

## 3. Fica para depois
- Estilo texto a texto na capa (cor, fonte e tamanho por elemento) e posição/tamanho do logo.
- Imagem de fundo no celular (exige uma versão leve separada).
- Mais fontes e envio de fonte própria (licença e segurança).
- Temas reaproveitáveis entre quizzes.
- Pendências da 3.0.0 já registradas: UX-06, UX-07 parte B, aviso de texto longo no editor (H08), escurecer `--opt-2`, UX-11, UX-12, UX-13 e UX-22.

---

## 4. Critérios de homologação (verificáveis pelo time; bloqueiam a publicação)
1. `npm test` passa, incluindo testes novos do normalizador (casos da tabela 1.2 e valores inválidos) e do aviso de contraste (limites 3 e 4,5). E2E com reinício passa. Loadtest de 250 com 0 erros, com e sem capa personalizada e com imagem de fundo.
2. **Sem marca:** capa, perguntas, revelação, classificação e pódio brancos com texto `#14142b`, no telão e no celular (estilos computados). Nenhum resquício de azul-noite no palco (grep pelos valores antigos de `--stage-*`).
3. **Com marca:** a personalização aparece só na sala de espera do telão e nas telas de nome e aguardo do celular. Da primeira pergunta em diante, tudo volta ao branco e preto, inclusive ao reconectar e após reinício com restauração.
4. Alternativas e blocos do pódio com as cores fixas e a borda de 2 px; contraste do texto das alternativas igual ao da 3.0.0; contorno de seleção/correta em preto.
5. Contraste ≥ 7:1 para texto do palco padrão (`--stage-ink`, `--stage-ink-2`, superfícies) e ≥ 4,5:1 para o timer em alerta (DevTools).
6. Aviso de contraste aparece nas três faixas certas e **nunca impede** salvar ou iniciar; a sugestão automática deixa de mudar a cor do texto depois que o apresentador escolhe uma.
7. Escala: em 80%, nenhum texto da capa no telão fica abaixo de `--tv-caption`; em 200%, nada é cortado em 16:9 e 4:3 (emulação). No celular a escala não tem efeito.
8. Fontes: as 4 carregam do próprio servidor (nenhuma requisição externa na aba Rede), dentro do teto de peso, com licença OFL presente e acentos corretos; só a fonte escolhida é baixada.
9. Imagem de fundo: arquivo grande sai com ≤ 1920 px e ≤ 300 KB; SVG, GIF, MIME trocado e URL externa recusados; o celular **não** baixa a imagem (aba Rede); escurecer/clarear altera a prévia e o aviso de contraste.
10. QR na caixa branca com qualquer fundo, cor ou imagem.
11. **Compatibilidade:** quiz da 3.0.0 com marca abre com a mesma cor, o mesmo logo e o mesmo texto automático, agora só na capa; quiz e backup da 1.0.0 abrem no padrão branco e preto; restauração de sessão iniciada na 3.0.0 funciona.
12. Regressões da 3.0.0 e da Sprint 1 continuam passando (gabarito, avanço duplo, exportação segura, segurança do logo). `package.json` = 3.1.0 e `/api/version` = 3.1.0 após o deploy.

## 5. Verificação do investidor (pós-publicação; não bloqueia)
Numa sala com projetor e 3 celulares, cerca de 30 minutos:
1. Fazer um quiz sem marca: do fundo da sala, com a luz acesa, ler pergunta, alternativas (atenção à amarela C e à prata no pódio), código e ranking no fundo branco.
2. Personalizar a capa com a cor e o logo de um cliente, uma imagem de fundo e outra fonte: a capa fica como o cliente espera, e o QR é lido por 3 celulares a cerca de 5 m.
3. Confirmar que, a partir da primeira pergunta, telão e celulares ficam brancos e pretos.
4. Abrir um quiz feito na 3.0.0 e conferir se continua com a marca na capa.
5. Pedir a opinião de 2 clientes sobre a capa personalizada.

Se algo falhar: anotar tela, aparelho e foto. A correção vai numa 3.1.x.

---

## Homologação 3.1.0 (PM, 06/12/2026)

### Decisão: **APROVADA para publicar**

**Base:** QA aprovado sem bug bloqueante. `npm test` 95/95 e os 12 critérios da seção 4 passaram:
- palco branco sem azul-noite;
- marca só na capa, inclusive em reconexão, restauração e encerramento;
- borda `#5c5c75` nas alternativas e no pódio;
- contrastes entre 6,48 e 18:1;
- avisos de contraste nos limites certos, sem bloquear;
- escala de 80% a 200% sem corte em 16:9 e 4:3;
- fontes somando 166,4 KB, com OFL presentes, sem domínio externo e baixando só a escolhida;
- imagem de fundo com até 300 KB, que não vai ao celular;
- migração DP-02 nos dois casos e quiz da 1.0.0 ok;
- regressões ok e `/api/version` = 3.1.0.

O loadtest de 250 deu 0 erros, com e sem capa estilizada. O bug B1 (celular entrando durante a pergunta via a capa com a marca) foi corrigido: `/info` só envia a marca na fase `lobby`, com teste. O CX não viu nada bloqueante, e os ajustes 2a, 2b e 4a foram implementados.

**Decisão registrada: Domine substitui Merriweather** como a fonte serifada da lista 1.1. Motivos:
- a licença da Merriweather tem nome de fonte reservado, o que complica o subconjunto auto-hospedado;
- os arquivos dela somavam 4,6 MB.

A Domine é SIL OFL 1.1, serifada, legível em tela e cabe no teto de peso. O arquivo foi conferido como idêntico ao do repositório oficial (google/fonts) e a licença está junto. A lista final da capa é: Atkinson Hyperlegible Next (padrão), Montserrat, Domine e Oswald.

### Verificação do investidor (pós-publicação; não bloqueia)
Em sala com projetor e 3 celulares, cerca de 30 minutos:
1. **QR:** capa com imagem de fundo e com cor clara; 3 celulares reais leem o QR a cerca de 5 m.
2. **Projetor:** num projetor 16:9 e, se houver, num 4:3, com a luz acesa, ler do fundo da sala a pergunta, as alternativas (amarela C), o pódio (prata) e o código.
3. **Fontes:** testar as 4 fontes na capa e conferir os acentos (ç, ã, é, ô) no telão e no celular.
4. **Logo sobre imagem (DP-09):** com uma imagem de fundo, o logo aparece visível, com placa branca quando preciso.
5. **Wi-Fi do evento:** entrar com vários celulares na rede real; a entrada é rápida e a capa do celular aparece só com a cor de fundo.

Se algo falhar: anotar tela, aparelho e foto. A correção vai numa 3.1.x.
