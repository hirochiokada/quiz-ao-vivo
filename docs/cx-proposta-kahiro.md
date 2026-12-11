# Proposta CX/UX: QuizHiro, admin vermelho, editor em abas, telão + controle e celular

**Autor:** CX/UX · **Data:** 11/12/2026 · **Status:** proposta para aprovação do investidor (nada implementado). Nome já decidido: **QuizHiro**.
**Documento visual:** `docs/cx-proposta-kahiro.html`, com mockups de todas as telas. Abrir no Chrome ou no Edge.

## Já decidido

- **Nome: QuizHiro** (decidido pelo investidor).
  - O anel "Q de votos" da 3.2 é o próprio "Q". "uiz" vem em peso 700 e "Hiro" em destaque (peso 900).
  - Cores do wordmark:
    - sobre branco: "Hiro" em #C8102E (5,9:1) e "uiz" em #14142B;
    - sobre o vermelho: "Hiro" em branco (5,9:1), "uiz" em #FFD9DE (4,6:1) e o Q numa placa branca.
  - O favicon continua sendo só o Q.
  - KaHiro só como apelido interno ou mote de lançamento, nunca em uso externo (imita "Kahoot!").
  - Busca no INPI (classes 9 e 41) antes de qualquer uso fora da empresa.
- **Ordem de entrega (PM):**
  1. Nome + vermelho
  2. Telão/controle separados
  3. Celular com tema e pergunta
  4. Editor em abas

## Decisões propostas e justificativas

1. **Manter as letras A/B/C/D nas alternativas.** Não adotar triângulo, losango, círculo e quadrado: essa combinação é a identidade do Kahoot!.
2. **Vermelho #C8102E como cor de marca na área do apresentador** (admin, editor e controle).
   - Contrastes: hover #A30D25 8,0:1; #14142B sobre o suave #FDECEE 15,8:1.
   - **Perigo:** usa #A8202A (7,2:1) e sempre leva contorno, ícone de lixeira e verbo. Vermelho sólido de perigo só no diálogo de confirmação, que abre com o foco em "Cancelar".
   - **Pendência:** passa a ser âmbar.
   - **Erro de sistema:** faixa com ícone, título e caminho de saída.
   - Regra geral: vermelho nunca é o único sinal.
   - Os cabeçalhos foram ajustados ao nome mais longo:
     - o logo não quebra de linha;
     - no controle do celular, o logo fica menor e os dados da sala vão em texto menor, cortados com "…" se faltar espaço.
3. **Editor em 4 abas numeradas com status** (Informações · Perguntas · Aparência · Regras).
   - Barra de ações fixa e salvamento automático.
   - Aba Perguntas em duas colunas: lista à esquerda e pergunta aberta à direita.
   - Aba Aparência em duas colunas:
     - à esquerda, temas prontos (Claro, Noite, Oceano, QuizHiro, Minha cor), logo, cores com selo de contraste e fonte;
     - opções avançadas recolhidas;
     - à direita, prévia ao vivo fixa do telão e do celular.
4. **Três telas.**
   - **Telão:** só exibição, em tela cheia.
   - **Controle:** no notebook ou no celular do apresentador, com identidade QuizHiro vermelha. Gabarito e distribuição parcial dos votos aparecem só ali.
   - **Celular do participante.**
   - Ao clicar em "Abrir sala", o apresentador vê a tela "Como você vai apresentar?":
     - Duas telas (recomendado): Abrir telão, Controle aqui ou QR do controle;
     - Uma tela só (modo simples).
5. **Celular com a identidade do telão** em todos os estados.
   - Pergunta e alternativas aparecem no celular: opção por quiz, ligada por padrão.
   - Ranking completo e pódio ficam só no telão. No celular, cada pessoa vê só a própria posição.
6. **Regras de operação:**
   - QR do controle com token de uso único, validade de 10 min e login do admin;
   - atalhos invisíveis de reserva no telão;
   - situação do telão visível só no controle;
   - com vários controles abertos, vale o primeiro comando.

## Decisões em aberto para o investidor

| # | Decisão | Recomendação do CX |
|---|---|---|
| 1 | Tom do vermelho | #C8102E; alternativa mais sóbria #A30D25 |
| 2 | Tema vale no jogo inteiro (revê a 3.1, "pergunta em branco e preto")? | Sim, com bloqueio de contraste (texto ≥ 4,5:1) |
| 3 | Temas prontos | Claro, Noite, Oceano, QuizHiro + "Minha cor" |
| 4 | Atalhos de reserva no telão | Sim, invisíveis |
| 5 | Acesso ao controle no celular | Login + QR de uso único (PIN fica para depois) |
| 6 | Distribuição dos votos durante a pergunta | Só no controle, nunca no telão |
| 7 | Resposta correta no celular | Seguir a regra "Mostrar a resposta correta" existente |
| 8 | Logo do produto no celular | Só na tela de código; nunca dentro do quiz (regra da 3.2) |

## Pontos de acessibilidade (resumo)

- Cor nunca é o único sinal.
- Contrastes principais calculados (≥ 4,5:1 para texto e ≥ 3:1 para elementos gráficos).
- Anel de foco duplo: branco + vermelho.
- Abas acessíveis por teclado.
- No celular, a pergunta é anunciada pelo leitor de tela e o timer só nos 10 s e 5 s finais.
- Alvos de toque: 44 px no celular do participante e 56 px no botão principal do controle no celular.
- Animações respeitam `prefers-reduced-motion`.
- Pergunta no celular ligada por padrão.
