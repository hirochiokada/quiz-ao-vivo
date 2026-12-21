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
