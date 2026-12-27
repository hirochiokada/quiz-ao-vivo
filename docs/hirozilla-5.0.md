# Hirozilla 5.0 — especificação

Fonte única para executar a 5.0. Leia este arquivo antes de mexer no código; não é preciso reler conversas antigas.

- Proposta completa: https://claude.ai/artifact/4xA9gZd5gpKZbnesdYRSkp
- Protótipo aprovado em 20/12/2026: `docs/prototipo-hirozilla.html` (abra no navegador; consulte só para copiar layout ou textos)

## Objetivo

Evoluir o KaHiro 4.4 para o Hirozilla: um roteiro único com slides e dinâmicas, conduzido por um botão, para encontros com jovens de 16 a 22 anos, na sala e pelo Teams. Uso interno. O KaHiro vira o módulo de quiz.

## Como trabalhar

- Desenvolver na branch `hirozilla-5.0`. A `main` continua com o KaHiro 4.4 no ar até a 5.0 ser aprovada.
- Executar em blocos, nesta ordem, com um commit por bloco: (1) roteiro, Avançar e slides; (2) importar PDF; (3) opinião; (4) roleta; (5) convite, logo e acabamento.
- Testes completos só no fim de cada bloco. Não criar documentos extras (backlog, QA, CX); registrar decisões no fim deste arquivo.
- Dúvidas pequenas: decidir, seguir o protótipo e anotar em "Decisões de execução".

## Restrições

- Hospedagem gratuita no Render (512 MB). O servidor guarda só as sessões ativas, em memória.
- Eventos, slides e resultados ficam no navegador do apresentador. Imagens, vídeos e páginas do PDF em IndexedDB (localStorage não comporta). Backup/Importar do evento inclui os slides.
- Slides nunca passam pelo servidor: o telão roda no mesmo navegador do apresentador; o participante vê "Olhe para a apresentação".
- Até 250 participantes simultâneos, como hoje.
- Participante entra só com apelido. Nada de nome completo, e-mail ou telefone.
- Quizzes salvos no KaHiro 4.4 precisam continuar abrindo.
- Pode manter a estrutura de arquivos plana atual.

## Escopo da 5.0

**Roteiro**
- Evento = lista ordenada de etapas: Slide, Opinião, Quiz, Roleta. Criar, editar, reordenar, excluir e duplicar evento.
- Um botão "Avançar" passa slides e dinâmicas; a dinâmica abre sozinha quando chega a vez dela. Voltar e pular para qualquer etapa pelo roteiro.
- Controle pelo notebook ou pelo celular (como hoje).
- Participante entra uma vez e a tela dele muda a cada etapa. Funciona no celular e no computador (layout mais largo no computador).

**Slides**
- Tipos: capa (título, subtítulo, cor), texto (título e tópicos), imagem e vídeo (arquivo local).
- Importar PowerPoint salvo em PDF: cada página vira um slide de imagem (pdf.js no navegador). Sem animações nem transições. Se vier .pptx, explicar como salvar em PDF.

**Opinião**
- Sim/Não ou Concordo/Discordo, com "Em dúvida" opcional. Sem pontos nem resposta certa.
- Opção de mostrar o resultado enquanto votam; se desligada, o primeiro Avançar mostra o resultado.
- Voto anônimo no telão; pode mudar até encerrar.

**Quiz**
- O KaHiro atual como etapa do roteiro, com pódio.
- No pódio, botão "Dar brinde aos três" (entram na lista de ganhadores).

**Roleta de sorteio**
- Sorteia: pessoas da sala; uma lista colada (um por linha) ou importada do Excel/CSV (coluna "Nome" se existir, senão a primeira); ou qual brinde um vencedor leva (lista de brindes; escolher o vencedor ou digitar o nome).
- "Quem já ganhou fica fora do próximo", ligado por padrão.
- Cada vencedor recebe um código (ex.: HZ-4821) que aparece no celular dele, se estiver na sala, e na lista de ganhadores.
- Lista de ganhadores (nome, brinde, origem, código) no controle e em Resultados; entra no Excel.
- O resultado é sorteado no servidor ou no apresentador antes da animação; a roleta só revela.

**Convite**
- Botões: "Compartilhar no WhatsApp" (link wa.me com mensagem pronta e editável), "Copiar convite para o Teams" e "Copiar só o link". QR Code e código da sala, como hoje.

**Marca**
- Nome Hirozilla. Logo: foca gigante entre prédios (desenho original, ver protótipo). Cores atuais do KaHiro.

**Resultados**
- Resumo por dinâmica e lista de ganhadores; exportar Excel como hoje.

## Fora da 5.0

- 5.1: corrida das boias com avatares (foca, pato, cavalo-marinho, duende, robô; cor, boia, expressão, acessório; 3 vencedores com brinde), intervalo com relógio, nuvem de palavras com aprovação, visual do período (Natal, Carnaval, São João, Halloween).
- Depois: avaliação final, app dentro do Teams, suplemento do PowerPoint para manter animações.

## Pronto quando

- Um evento inteiro (capa, texto, PDF importado, opinião, quiz, roleta) roda sem trocar de janela, com o telão compartilhado no Teams.
- 250 robôs entram e respondem sem recusa (usar a página de teste de carga existente).
- Recarregar o navegador do apresentador não perde eventos nem slides.
- Backup de um evento com slides importa em outro navegador.
- Testado no celular (390 px) e no computador.

## Pendências fora do código

- Jurídico: sorteio com brinde e participantes de 16 e 17 anos.

## Decisões de execução

(Anotar aqui, uma linha por decisão.)

- Bloco 1: o servidor guarda o evento numa sala própria (`EventSession`, em event.js) que herda a sala do quiz; o KaHiro 4.4 continua igual.
- Bloco 1: a etapa Quiz aponta para um quiz salvo (editado no editor de sempre); o backup do evento leva os quizzes junto.
- Bloco 1: dentro do evento o quiz usa as cores do Hirozilla (sem tema próprio) e ignora o aviso de contraste do tema.
- Bloco 1: o servidor só recebe tipo, formato e título (até 120 caracteres) de cada slide; texto, imagem e vídeo ficam no navegador do apresentador.
- Bloco 1: voltar a um quiz já feito mostra o pódio (ou a resposta da última pergunta, se ele não terminou); sair no meio de uma pergunta fecha a pergunta.
- Bloco 1: Avançar no pódio do quiz vai para a próxima etapa; o pódio aparece depois do placar da última pergunta.
- Bloco 1: controle no celular = mesma página do apresentador com `?remoto=1`, sem o telão; entra pelo QR de uso único do 4.4.
- Bloco 1: além de "Ampliar", há "Telão em outra janela" (`?telao=1`) para quem usa dois monitores.
- Bloco 1: a trava de 800 ms do Avançar do 4.4 vale também para slides (evita pular duas etapas com o passador).
- Bloco 1: o título da aba da administração já diz Hirozilla; o resto da marca muda no bloco 5.
- Bloco 2: pdf.js (pdfjs-dist 4.10.38, versão "legacy" para navegadores mais antigos) vem do npm e o próprio app serve; nenhum CDN.
- Bloco 2: cada página vira JPEG de até 1600×1200 px no IndexedDB; as páginas entram depois da etapa selecionada.
- Bloco 2: o título de cada slide importado é o maior texto da página (o título do slide); sem texto, "Página N".
- Bloco 2: a importação para no limite de 200 etapas do roteiro e pode ser interrompida ("Parar"), mantendo o que já foi lido.
- Bloco 2: corrigido teste antigo da 4.3 (E08) que falhava quando a hora mudava de milissegundo.
- Bloco 3: sem "resultado ao vivo", o primeiro Avançar mostra o resultado e encerra a votação (o telão diz "O resultado aparece quando a votação encerrar", como no protótipo).
- Bloco 3: com "resultado ao vivo", a votação fica aberta até sair da etapa; voltar a uma opinião já feita mostra o resultado, sem reabrir a votação.
- Bloco 3: o controle tem "Esconder/Mostrar resultado"; a trava contra Avançar repetido também considera se o resultado já está à mostra.
- Bloco 3: os votos ficam por apelido só no servidor (para trocar o voto); telão, controle, resultado e Excel recebem só a contagem.
- Bloco 3: celular marca o voto escolhido com ✓ e contorno (sem apagar as outras opções, para manter o contraste).
- Bloco 4: o servidor sorteia sempre (pessoas da sala, lista ou brindes) e avisa o telão; o celular só recebe o resultado e o código quando a roleta para (5 s).
- Bloco 4: as listas de nomes e brindes vão com o evento para o servidor ao apresentar (até 1000 itens), para o controle no celular também poder girar; editar a lista ao vivo fica no notebook.
- Bloco 4: as listas ficam em cada roleta do roteiro (o protótipo tinha uma lista por evento).
- Bloco 4: "Pessoas da sala" = quem está conectado na hora do giro.
- Bloco 4: na roleta de brindes cada linha é um brinde; o que já saiu não volta (repita a linha para ter mais de um).
- Bloco 4: nome da lista ou digitado recebe o código no celular quando há na sala exatamente um apelido igual (sem diferenciar maiúsculas).
- Bloco 4: Excel/CSV lidos no servidor, só em memória, com o mesmo leitor protegido da planilha de perguntas; .xls antigo pede para salvar como .xlsx ou .csv.
- Bloco 4: "Dar brinde aos três" entra só quem pontuou; os três ficam na lista "a definir" e aparecem em "Brinde para quem?" da roleta de brindes.
- Bloco 4: códigos HZ- com 4 dígitos, únicos na sala (5 ou 6 dígitos se faltar).
- Bloco 5: o convite é uma janela no Ao vivo (botão "Convidar" no topo e na sala aberta), não uma página à parte; a mensagem é editável e vale para WhatsApp e Teams.
- Bloco 5: "Copiar para o Teams" copia texto e HTML (link clicável); sem permissão de área de transferência, usa a cópia antiga do navegador.
- Bloco 5: o favicon passou a ser o selo do Hirozilla; a marca no topo é selo + "Hiro" + "zilla" (em vermelho).
- Bloco 5: o tema de cores "KaHiro" passou a se chamar "Vinho" (mesmas cores; quem já usava não perde nada).
- Bloco 5: resultado de evento em /admin/resultado/:sessão, com ganhadores, resumo por dinâmica e o mesmo Excel/CSV.
- Bloco 5: versão 5.0.0; quizzes, backups e resultados da 4.4 continuam abrindo.
- Bloco 5: no celular (até 640px) os títulos de seção ficam acima dos botões.

## 5.1 (branch hirozilla-5.1)

Blocos, um commit cada: (1) QR no telão quando quiser e permanecer na sala; (2) nuvem de palavras com aprovação; (3) intervalo com relógio; (4) corrida das boias com avatares no intervalo, com o nome de quem corre; (5) visual do período.

### Decisões de execução (5.1)

- Bloco 1: "Mostrar QR no telão" no controle (notebook e celular) põe o QR e o código num canto do telão em qualquer etapa, até esconder; some sozinho se as entradas forem bloqueadas. O celular do participante não recebe nada disso.
- Bloco 1: permanecer na sala já existia: o celular guarda o lugar por sala; fechar e abrir o link ou o QR de novo volta como a mesma pessoa, com pontos e brindes. Nome repetido continua recusado.
- Bloco 1: não há "entrar como Ana" para quem trocou de aparelho ou navegador: isso deixaria alguém pegar o lugar (e o brinde) de outra pessoa. Se precisar, o apresentador remove o nome antigo.
- Bloco 2: nuvem de palavras é uma etapa do roteiro (pergunta, 1 a 3 palavras por pessoa, aprovação ligada por padrão), como no protótipo.
- Bloco 2: palavra = até 20 caracteres, minúsculas, sem pontuação nas pontas; pode ter espaço ("frio na barriga"). A mesma pessoa não manda a mesma palavra duas vezes.
- Bloco 2: a fila de aprovação junta palavras iguais (×2); aprovada uma vez, quem mandar de novo soma direto. Escondida não volta, nem se outra pessoa mandar.
- Bloco 2: o filtro de palavrões (lista própria, sem acento, com p0rr4 e letras repetidas) sempre segura a palavra para o apresentador, mesmo sem aprovação; "Aprovar todas" não inclui o que o filtro segurou.
- Bloco 2: o controle também lista o que já está no telão, com ✕ para tirar.
- Bloco 2: o telão recebe só as 60 mais repetidas e diminui a letra até caber; as maiores ficam no meio. A fila de aprovação não vai para a janela do telão.
- Bloco 2: resultado e Excel trazem as palavras que foram ao telão, com contagem e %.
- Bloco 3: intervalo é uma etapa (título e duração de 5 a 30 min no Montar); o relógio começa quando vai ao ar, e voltar à etapa continua o mesmo relógio (também depois de restaurar a sala).
- Bloco 3: telão, controle e celular contam sozinhos a partir do que falta (o servidor não manda mensagem por segundo); cada tela mostra "Voltamos às" na hora do próprio aparelho.
- Bloco 3: no controle, −1, +1 e +5 min; depois de zerar, +1 min conta a partir de agora. Zerado, o telão diz "Já vamos voltar" e espera o Avançar.
- Bloco 3: a roleta "dentro do intervalo" do protótipo não entrou: para sortear na pausa, use uma etapa de roleta antes ou depois. A corrida entra no intervalo no bloco 4.
- Bloco 4: a corrida acontece dentro de qualquer intervalo: o controle tem "Largar a corrida" quantas vezes quiser; o relógio continua no alto do telão.
- Bloco 4: no intervalo, o celular abre "Monte sua boia": bicho, cor, boia, expressão, acessório e o nome na corrida (vem o apelido, pode trocar pelo nome completo). Esse nome aparece na boia e na lista de ganhadores, com o apelido entre parênteses quando é diferente.
- Bloco 4: nome na corrida não pode repetir o de outra pessoa da sala (nem o apelido dela), para não confundir quem ganhou.
- Bloco 4: até 10 boias por largada, sorteadas entre quem montou o avatar e está conectado; "Quem já ganhou fica fora" vale para corrida e roleta juntas. Precisa de pelo menos 2 boias.
- Bloco 4: o servidor define a ordem de chegada antes da largada e guarda os 3 primeiros como ganhadores (Corrida: Intervalo, 1º lugar…); o celular só mostra o lugar e o código quando as boias chegam (12 s).
- Bloco 4: depois da chegada o telão mostra o pódio com os avatares até o apresentador voltar para o relógio ou largar de novo.
- Bloco 4: avatares e a última corrida voltam com a cópia de segurança; com movimento reduzido no sistema, as boias pulam direto para a chegada.
- Bloco 5: o visual do período é escolhido em Montar, abaixo do nome do evento (Padrão, Natal, Carnaval, São João, Halloween); vale para o evento inteiro e não muda durante a apresentação.
- Bloco 5: a época muda as cores do lago da corrida e libera o acessório da época (Gorro, Máscara, Chapéu de palha, Chapéu de bruxa), desenhos do protótipo; a foca do logo usa o mesmo acessório no telão, no celular e no editor.
- Bloco 5: com época, o "Sortear outro" puxa mais vezes o acessório da época; sem época, o servidor troca "acessório da época" por "nada".
- Bloco 5: eventos antigos abrem como Padrão.
- Ajuste: a opinião ganhou "Escrever as opções" (2 a 6 opções, uma por linha, sem repetir); começa com as opções que já estavam e "Em dúvida" continua opcional e sempre cinza.
- Ajuste: com mais de 4 opções o telão usa título e barras menores para caber tudo.
- Ajuste: no teste de carga os robôs também votam na opinião, mandam palavras na nuvem e montam a boia no intervalo (o nome na corrida é o nome do robô), cada um com atraso aleatório.
- Ajuste: versão 5.1.0.

## 5.2 (branch hirozilla-5.2)

Blocos, um commit cada: (1) servidor da corrida longa; (2) telão com câmeras e painel do apresentador; (3) celular, editor e teste de carga. Desenho combinado com a simulação animada (câmeras, zoom, lista de todas as boias).

### Decisões de execução (5.2)
- Bloco 1: intervalo com corrida começa pela montagem (1 min, 1min30, 2 min ou 3 min; padrão 1min30). A contagem é só referência; quem larga é o apresentador (+30 s se precisar).
- Bloco 1: na largada correm todas as boias prontas (quem não montou fica fora); o relógio do intervalo começa na largada e a corrida termina quando ele zera. −1/+1/+5 min mudam o fim da corrida; os ganhadores continuam escondidos até a chegada.
- Bloco 1: uma largada por intervalo. "Começar sem corrida" inicia só o relógio. Intervalo sem corrida (opção da etapa) funciona como na 5.1.
- Bloco 1: a ordem de chegada é sorteada na largada; o meio da prova sai de uma fórmula igual no servidor e no telão. O celular recebe só a própria posição (agora e 15 s antes), a cada 15 s, nunca a ordem final.
- Bloco 1: câmera ('auto', líderes, pelotão do meio, fundo, lanterninhas) e zoom numa boia ficam no servidor, para o telão e a tela principal mostrarem o mesmo.
- Bloco 1: a corrida em andamento volta com a cópia de segurança (continua correndo, ganhadores escondidos).
- Bloco 2: o telão desenha a corrida num canvas (1600×900); o Automático troca de câmera a cada 20 s pela sequência líderes, meio, zoom, fundo, líderes, lanterninhas, zoom. Como só depende do tempo de corrida, a janela do telão e a tela principal mostram o mesmo.
- Bloco 2: pelotão em telas de 13 boias (uma por raia), virando a cada 10 s; na simulação, 25 por tela ficou embolado.
- Bloco 2: zoom automático em quem mais subiu no último minuto; zoom do apresentador dura 10 s. Na reta final (2 min) o telão fica nos líderes com aviso "Volte para a sala". Chegada: foto dos 6 primeiros e, 4 s depois, o pódio.
- Bloco 2: painel com botões de câmera (manual fica até clicar em Automático), "quem mais subiu" com zoom, lista de todas as boias em ordem alfabética com filtro, posição atualizada a cada segundo e botão de zoom.
- Bloco 2: até a chegada, nem o painel mostra o nome e o código dos ganhadores da corrida ("aparece na chegada"), para não estragar a surpresa no telão compartilhado.
- Bloco 3: no celular, durante a montagem aparece "A corrida larga em uns 1:29"; com a boia pronta, o aviso de que pode sair e que avisamos na reta final.
- Bloco 3: durante a corrida o celular mostra "Nº de N" e quanto subiu ou caiu nos últimos 15 s; na reta final (2 min) aparece o aviso laranja e o celular vibra uma vez (onde o navegador deixa). Quem não montou vê "A corrida já largou. Você corre na próxima" e o relógio.
- Bloco 3: no editor, "Corrida das boias no intervalo" vem marcada; intervalos de eventos antigos também passam a ter corrida (dá para desmarcar).
- Bloco 3: teste com 220 robôs pelo /teste-carga: todos entraram, 220 boias montadas, 866 respostas, 0 recusas, p95 2 ms; servidor com 83 MB.
- Versão 5.2.0.

## 5.3 (Hiroka Eventos)

- O produto passa a se chamar Hiroka Eventos e segue o Hiroka Design System (pasta `design-system/`): fonte Outfit, tema Céu na área de trabalho e tema Noite na sala ao vivo, botões em pílula e nada de sombra.
- Os nomes dos tokens (`--qh-*`, `--hz-red`) ficaram; só os valores mudaram, para não mexer na lógica. As cores de conteúdo (alternativas, opinião, nuvem, boias, pódio) não mudaram.
- Cabeçalho na cor field (#b9def5), com tinta, e não no azul-noite: assim o símbolo claro funciona em todas as telas. O texto de apoio no cabeçalho fica na tinta, porque o ink-muted sobre o field dá só 4,50:1.
- "Avançar" usa o sol (#ff6b3d) com tinta: é o único destaque da tela, como pede o design system.
- Raios um pouco menores que os do design system (cartão 22 em vez de 28, campo 14 em vez de 16), porque as telas de edição são densas.
- As telas de espera do celular mostram a mascote "colina que sonha"; a capa do /admin vira o grid do Cover (blocos field, meias-luas e sóis).
- Favicon = ícone Céu do design system; símbolo do logo escrito = simbolo-ceu.svg, servido em /simbolo.svg.
- O nome do banco no navegador ('hirozilla') e as chaves salvas não mudaram, para que eventos e quizzes já salvos continuem abrindo.
- Teste com 220 robôs pelo /teste-carga: todos entraram, 220 boias montadas, 860 respostas, 0 recusas, p95 2 ms.
- Versão 5.3.0 (só a troca de marca, sem dinâmica nova).
- Ajuste: tirado o banner (grade de blocos) de "Seus eventos" no /admin; parecia um evento e quebrava a leitura da lista.
- Ajuste: em Sessões ao vivo, o status do intervalo aparecia como "break" (e a nuvem como "cloud"); agora "Intervalo" e "Nuvem de palavras".
- 5.4: "Excluir" em cada sala de Sessões ao vivo, com confirmação (e aviso de quantas pessoas estão na sala). O servidor tira a sala, o celular mostra "Esta sala foi fechada" e o telão/controle apagam a cópia do navegador, para ninguém restaurá-la.
- 5.4: no Montar, as etapas também mudam de lugar arrastando (as setas ficam, para teclado e celular). No Ao vivo do notebook, arrastar no Roteiro muda a ordem na sala aberta e no evento salvo; a etapa no ar continua no ar. No controle pelo celular, só pular para a etapa.
- 5.4: corrida sem brinde é o padrão: o pódio diz "Chegaram na frente!" e ninguém recebe código. No Montar e no controle (até com o pódio no telão) dá para escrever a frase do pódio e o brinde de cada lugar; só lugar com brinde entra na lista de ganhadores, com código, e o telão mostra o brinde embaixo do nome.
- 5.4: eventos antigos: o intervalo abre sem brinde (antes os 3 primeiros entravam como "brinde a definir"). Para manter, escreva os brindes no Montar.
- 5.4: roleta de pessoas (sala ou lista) ganhou "Brindes em ordem", campo separado da lista da roleta de brindes. Cada giro vale o próximo; o telão mostra "Valendo: Mochila" e depois "Fulano ganhou Mochila". No controle: Pular este, digitar outro (não gasta a lista), Sem brinde e editar a fila. Acabou a lista, sorteia só o nome.
- 5.4: "Atualizar apresentação (PDF novo)" no Montar (aparece quando o roteiro tem slides de PDF): cada página troca a imagem do slide com o mesmo número, no lugar dele; página nova entra depois do último slide do PDF e a que sumiu sai. Dinâmicas e slides feitos à mão não mudam. Com a sala aberta neste navegador, a página trocada já aparece no telão; página nova ou removida vale na próxima vez que apresentar. Ler .pptx direto e SharePoint ficaram para depois.
- 5.4: Manual de uso em /admin/manual, com link no cabeçalho do painel ao lado de "Entrar como participante"; página só de texto, sem login, explicando cada parte do app. Versão 5.4.0.
