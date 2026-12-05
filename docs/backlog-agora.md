# Backlog do pacote "Agora": Quiz ao Vivo

**Autor:** Product Owner · **Data:** 05/12/2026 · **Base:** commit `49a1d7a` (código da raiz) e relatório do PM `docs/benchmark-quiz.md` (seções 6 e 8)
**Escopo:** itens 1 a 7 da fase "Agora" do RICE (~5,25 pessoa-semana estimadas pelo PM).

> Todas as referências `arquivo:linha` apontam para os arquivos **da raiz**, que são os que o servidor usa. As pastas `src/`, `public/`, `scripts/` e `test/` são legadas e não devem ser alteradas por nenhuma história, exceto a 1.1, que as remove.

---

## Decisões

### Aprovadas pelo usuário (05/12/2026)

| # | Decisão | Responde a |
|---|---|---|
| 1 | **Senha:** `ADMIN_PASSWORD` é obrigatória **sempre** (produção e desenvolvimento). Sem ela, o servidor não sobe e explica o motivo no log. Mínimo de **12 caracteres**. Não existe mais senha padrão (`admin`) em nenhum lugar, inclusive no `loadtest.js`. | D-2.1, D-2.2 |
| 2 | **Limite de login:** 5 tentativas erradas em 15 min → bloqueio de 15 min por IP, resposta HTTP 429 com `Retry-After`. Números configuráveis (`LOGIN_MAX_ATTEMPTS`, `LOGIN_WINDOW_MINUTES`, `LOGIN_BLOCK_MINUTES`). Em memória, sem dependência nova. Pré-requisito: `trust proxy` configurável por `TRUST_PROXY`, padrão `1` (1 salto, caso do Render). | D-2.3, D-2.7 |
| 3 | **`/teste-carga`:** só com `ENABLE_LOAD_TEST=true` (padrão desligado → 404) **e** administrador logado, conferido no servidor. **Não** limitar entradas de participantes por IP. | D-2.4, D-2.5 |
| 4 | **Snapshot da sessão (item 8)** entra na Sprint 1. Como o disco do Render Free é efêmero, a cópia fica no **navegador do telão** (localStorage) e, se o servidor reiniciar, o telão reidrata a sessão no servidor (mesmo código, participantes, pontuações e pergunta atual). | D-G1 (e reduz D-7.2) |
| 5 | **Legado:** `src/`, `public/`, `scripts/` e `test/` foram movidas para `archive/` (não apagadas). `Dockerfile`, `.dockerignore` e `package.json` não dependem delas. `.env.example` sem `DATA_DIR` e com as variáveis novas. | D-1.1, D-1.2 |

### Decisões técnicas do Desenvolvedor na Sprint 1 (validar com PO/Segurança)

- **Snapshot:** o servidor envia a cópia ao telão (evento `host:snapshot`) até 1 s depois de cada mudança (5 s durante uma pergunta, quando chegam respostas). Imagens não entram na cópia: na restauração vêm do quiz salvo no navegador, pelo id da pergunta. Pergunta em andamento volta **pausada e com o tempo cheio**. A cópia contém os tokens dos participantes (necessários para a reconexão) e fica só no navegador do apresentador. Restauração por `POST /api/sessions/restore` (exige login).
- **Logins não sobrevivem ao reinício** (tokens continuam em memória): depois de um reinício o apresentador faz login de novo e volta ao telão, que então restaura a sessão. Alternativa para o futuro: token assinado (sobrevive a reinício, mas o logout no servidor deixaria de valer após um reinício).
- **Participante durante o reinício:** se tinha entrado na sala nas últimas 24 h, espera até 10 min por "Reconectando… aguardando o apresentador" em vez de perder o token.
- **2.5 (logout no servidor):** feita. O telão aberto com o token invalidado recebe "Faça login novamente" na próxima ação.
- **2.7 (métricas):** feita como uma linha JSON no log ao encerrar a sessão (`metrica: sessao_encerrada`, data, perguntas, perguntas realizadas, participantes). Sem nomes nem textos. Enquete/identificação entram quando E4/E5 existirem. Retenção = a do log da hospedagem (D-2.8 continua aberta para onde guardar a longo prazo).
- **7.3 (salvamento automático pelo /admin):** feita **só para sessões iniciadas ou conduzidas neste navegador** (registro em `quiz_live_<código>`), o que evita gravar resultado de outro apresentador que usa a mesma senha (D-7.1).
- **D-7.3 (exportar antigos ao faltar espaço):** "Exportar os antigos e liberar espaço" baixa **um Excel por resultado** e só apaga depois que todos foram baixados. Backup JSON de resultados continua fora do escopo.
- **1.3:** texto do editor trocado para "JPG, PNG, GIF ou WebP (reduzida automaticamente)". Pendente de aprovação de CX/UX.
- Nenhuma configuração nova de quiz foi criada (nada a incluir em `quiz.js:32-40`).

---

## 0. Conferência com o relatório do PM

A lista de itens bate com o RICE (seção 6, linhas 219 a 225). Há três diferenças em relação ao pedido:

| Diferença | O que o relatório diz | Como ficou no backlog |
|---|---|---|
| **Ordem de execução** | A recomendação final (seção 8) manda executar na ordem **limpeza → hardening → garantia do resultado → Excel/CSV → identificação → enquete/V-F → som**. A garantia do resultado sobe para 3º lugar, mesmo com RICE menor (38), porque perder um resultado é irreversível | Épicos numerados como no pedido (E1 a E7). A ordem de sprints segue o relatório (E7 entra na Sprint 1) |
| **Escopo do hardening é maior** | Além dos 4 pontos do pedido, inclui `requireAdmin` sem query string e `trust proxy` configurável | Entraram as histórias 2.3 e 2.6. O `trust proxy` é **pré-requisito** do limite por IP (veja 2.2) |
| **Escopo da limpeza é maior** | Inclui o `.dockerignore` sem legado | Entrou na história 1.2 |
| Item 8 (snapshot da sessão) | Fica no "Próximo", com a ressalva de **puxar para o Agora se houver evento grande ou uso em Render Free** | Fora deste backlog. Fica como dúvida D-G1 |
| Métricas mínimas | A seção 8 recomenda "instrumentar métricas mínimas junto com o item 2" | História opcional 2.7, que depende de decisão |

---

## 1. Definição de Pronto (vale para todas as histórias)

Uma história só está **pronta** quando:

1. Todos os critérios de aceite em Gherkin passam, verificados por alguém que não foi quem desenvolveu.
2. A alteração foi feita **só nos arquivos da raiz** (ou no destino definido na 1.1), sem tocar no código legado.
3. `npm test` passa. Regras novas do servidor (validação, pontuação, limite de login, exportação) têm teste automatizado em `node:test`, no mesmo padrão do `scoring.test.js`.
4. `npm run loadtest -- <url> 250 <senha>` continua com 0 erros quando a história mexe em `session.js`, `server.js` ou no fluxo de entrada e resposta.
5. Foi testado ponta a ponta em: Chrome e Edge no desktop (telão e admin), Chrome no Android e Safari no iOS (participante).
6. A pré-visualização (`/admin/preview/:id`) reflete a mudança quando ela afeta o celular do participante.
7. Quizzes e resultados **já salvos no localStorage** e arquivos de backup JSON antigos continuam abrindo sem erro (compatibilidade com dados anteriores).
8. Textos em pt-BR revisados. Mensagens de erro dizem o que aconteceu e o que fazer.
9. README e `.env.example` atualizados quando houver variável, rota ou comportamento novo.
10. Nenhum segredo ou token em URL, log ou arquivo versionado.
11. Funciona na hospedagem de referência (Render Free) com o deploy padrão (`npm install` / `npm start`).

---

## 2. Resumo do backlog

| Épico | Histórias | Estimativa do épico | Prioridade (MoSCoW) | Sprint sugerida |
|---|---|---|---|---|
| E1. Limpeza do repositório | 3 | P | Deve | 1 |
| E2. Hardening de segurança | 7 (1 opcional) | M | Deve | 1 |
| E7. Garantia de salvamento do resultado | 5 | M | Deve | 1 |
| E3. Importar perguntas por Excel/CSV | 5 | G | Deve | 2 |
| E4. Identificação na entrada | 4 | M | Deve | 2 |
| E5. Enquete e Verdadeiro/Falso | 4 | G (enquete) + P (V/F) | Deveria | 3 |
| E6. Som e música | 3 | M | Deveria | 3 |
| **Total** | **31** | | | |

**Escala:** P = até 2 dias · M = 3 a 5 dias · G = 6 a 10 dias (1 desenvolvedor). Calibrar com o Desenvolvedor no refinamento.

---

## E1. Limpeza do repositório

**Objetivo:** que exista uma única versão do código, para ninguém corrigir o arquivo errado.
**Contexto real:** o servidor usa só a raiz (`server.js:13-15` faz `require('./quiz')`, `./session`, `./export`, e `server.js:133-139` serve só arquivos da raiz). O `Dockerfile` copia tudo (`COPY . .`), inclusive o legado. O `.env.example:5` cita `DATA_DIR=./data`, que não é usado. O `.dockerignore` só exclui `node_modules` e `data`.

### 1.1 Remover ou arquivar o código legado
*Como* equipe de TI/desenvolvimento, *quero* que as pastas `src/`, `public/`, `scripts/` e `test/` saiam da branch principal, *para* não corrigir nem analisar um arquivo que não roda.

**Estimativa:** P · **Prioridade:** 1 · **Dependências:** nenhuma

```gherkin
Funcionalidade: Repositório com uma única versão do código

  Cenário: Pastas legadas fora da branch principal
    Dado o repositório na branch principal
    Quando eu listar as pastas da raiz
    Então não devem existir as pastas "src", "public", "scripts" e "test"
    E o conteúdo removido deve continuar recuperável pelo histórico do git ou no destino de arquivamento decidido

  Cenário: Nada do que roda depende do legado
    Dado o repositório sem as pastas legadas
    Quando eu executar "npm install", "npm test" e "npm start"
    Então os testes devem passar
    E o servidor deve subir e responder 200 em "/healthz", "/admin", "/join", "/admin/quiz/x", "/host/XXXXXX"
    E todos os arquivos do mapa de estáticos (server.js:135-139) devem responder 200

  Cenário: Teste de carga continua funcionando
    Dado o servidor rodando localmente com uma senha definida
    Quando eu executar "npm run loadtest -- http://localhost:3000 250 <senha>"
    Então o teste deve terminar com 0 erros

  Cenário: Nenhuma referência órfã
    Quando eu buscar no repositório por "src/", "public/", "scripts/" e "test/"
    Então não deve haver referência em package.json, Dockerfile, README ou código da raiz
```

### 1.2 Corrigir `.env.example` e `.dockerignore`
*Como* equipe de TI, *quero* que o `.env.example` liste só as variáveis que o servidor realmente lê e que a imagem Docker não leve arquivos desnecessários, *para* configurar a hospedagem sem adivinhar.

**Estimativa:** P · **Prioridade:** 2 · **Dependências:** 1.1. Revisar de novo ao fim do E2, que cria variáveis novas

```gherkin
Funcionalidade: Configuração documentada e imagem enxuta

  Cenário: Variáveis documentadas são as variáveis usadas
    Dado o arquivo ".env.example"
    Então ele não deve conter "DATA_DIR"
    E deve conter "ADMIN_PASSWORD", "PUBLIC_URL", "PORT" e "MAX_PARTICIPANTS", cada uma com um comentário explicando o uso
    E deve conter as variáveis criadas no épico E2, com o valor padrão e o efeito de cada uma

  Cenário: Imagem Docker sem legado nem arquivos de desenvolvimento
    Dado o ".dockerignore"
    Quando eu gerar a imagem com "docker build"
    Então a imagem não deve conter a pasta "docs", a pasta ".git" nem arquivos ".env"
    E o container deve subir com "docker run -e ADMIN_PASSWORD=..." e responder em "/healthz"
```

### 1.3 Corrigir textos desatualizados encontrados na análise
*Como* apresentador, *quero* que as instruções da tela digam o comportamento real, *para* não escolher arquivos com base em limites errados.

**Estimativa:** P · **Prioridade:** 3 · **Dependências:** nenhuma

```gherkin
Funcionalidade: Textos coerentes com o comportamento

  Cenário: Limite de imagem no editor
    Dado o editor de quiz
    Quando eu vir o campo de imagem de uma pergunta ou da capa
    Então o texto de ajuda não deve dizer "até 5 MB" (editor.js:43)
    E deve dizer que a imagem é reduzida automaticamente, com o texto aprovado por CX/UX
```

**Dúvidas do E1**
- **D-1.1** Arquivar como? Opções: apagar e confiar no histórico do git, criar uma tag/branch `legado`, ou mover para `archive/`. A última mantém o risco de confusão.
- **D-1.2** Algum script ou demonstração ainda usa `scripts/seed-demo.js`? O relatório diz que ele chama uma rota que não existe mais (`/api/quizzes`).

---

## E2. Hardening de segurança

**Objetivo:** passar na aprovação da Segurança da Informação e impedir sabotagem de evento.
**Contexto real:**
- A senha padrão é `admin` e o servidor só registra um aviso (`server.js:18-20`).
- O login não tem limite. O atraso de 400 ms é um `setTimeout` que não bloqueia requisições em paralelo (`server.js:58-65`).
- `requireAdmin` aceita `?t=` na URL (`server.js:50`). O telão exporta com `href="/api/export/CODE.xlsx?t=<token>"` (`host.js:125-126`). A lista de resultados do `/admin` já usa POST com cabeçalho (`common.js:143-148`).
- `/teste-carga` é servido sem autenticação (`server.js:148`). O `stress.html:61` só verifica no navegador se **existe** um token no localStorage, sem validar no servidor. Qualquer um pode remover essa verificação.
- `app.set('trust proxy', true)` é fixo (`server.js:23`). Com `true`, o Express considera o IP mais à esquerda do `X-Forwarded-For`, que o cliente pode forjar. Por isso, **o limite por IP só funciona depois da história 2.6**.
- O logout só apaga o token do navegador (`admin.html:74`). O token continua válido no servidor por 24 h (`server.js:36`).

### 2.1 Não subir em produção com a senha padrão
*Como* equipe de TI/Segurança, *quero* que o servidor se recuse a iniciar em produção sem `ADMIN_PASSWORD` definida, *para* que nenhuma instância fique exposta com a senha `admin`.

**Estimativa:** P · **Prioridade:** 1 · **Dependências:** nenhuma

```gherkin
Funcionalidade: Senha obrigatória em produção

  Cenário: Produção sem senha definida
    Dado que o ambiente está identificado como produção
    E a variável "ADMIN_PASSWORD" não está definida ou está vazia
    Quando o servidor iniciar
    Então o processo deve encerrar com código de saída diferente de 0
    E o log deve explicar que "ADMIN_PASSWORD" é obrigatória e como defini-la

  Cenário: Produção com a senha "admin"
    Dado que o ambiente está identificado como produção
    E "ADMIN_PASSWORD" é igual a "admin"
    Quando o servidor iniciar
    Então o processo deve encerrar com código de saída diferente de 0, com a mesma mensagem

  Cenário: Produção com senha definida
    Dado que o ambiente está identificado como produção
    E "ADMIN_PASSWORD" está definida e atende às regras de senha decididas (D-2.2)
    Quando o servidor iniciar
    Então o servidor deve subir normalmente
    E a senha não deve aparecer no log

  Cenário: Desenvolvimento local
    Dado que o ambiente NÃO está identificado como produção
    E "ADMIN_PASSWORD" não está definida
    Quando o servidor iniciar
    Então o comportamento deve seguir a decisão D-2.1 (subir com aviso ou recusar)

  Cenário: Documentação
    Então o README e o ".env.example" devem dizer que a senha é obrigatória em produção e como o ambiente é identificado
    E o "loadtest.js" não deve mais assumir "admin" como senha padrão sem avisar (loadtest.js:11)
```

### 2.2 Limitar tentativas de login por IP
*Como* equipe de Segurança, *quero* que o login bloqueie temporariamente um IP depois de várias senhas erradas, *para* impedir ataques de força bruta.

**Estimativa:** P · **Prioridade:** 2 · **Dependências:** **2.6** (sem ela, o IP pode ser forjado)

```gherkin
Funcionalidade: Limite de tentativas de login

  Contexto:
    Dado o limite configurado de N tentativas erradas por IP em uma janela de M minutos (valores em D-2.3)

  Cenário: Abaixo do limite
    Dado que o IP "A" errou a senha N-1 vezes na janela
    Quando o IP "A" enviar a senha correta
    Então o login deve ser aceito
    E o contador de erros do IP "A" deve ser zerado

  Cenário: Limite atingido
    Dado que o IP "A" errou a senha N vezes na janela
    Quando o IP "A" tentar de novo, mesmo com a senha correta
    Então a resposta deve ser HTTP 429
    E deve ter o cabeçalho "Retry-After" com os segundos restantes
    E a tela de login deve mostrar "Muitas tentativas. Tente de novo em X minutos."

  Cenário: Outro IP não é afetado
    Dado que o IP "A" está bloqueado
    Quando o IP "B" enviar a senha correta
    Então o login do IP "B" deve ser aceito

  Cenário: Tentativas em paralelo contam
    Dado que o IP "A" não tem erros na janela
    Quando o IP "A" enviar 2×N tentativas erradas ao mesmo tempo
    Então no máximo N devem ser avaliadas
    E as demais devem receber HTTP 429

  Cenário: Fim do bloqueio
    Dado que o IP "A" foi bloqueado
    Quando passar o tempo de bloqueio
    Então o IP "A" deve poder tentar de novo

  Cenário: Registro do bloqueio
    Quando um IP for bloqueado
    Então o log deve registrar data, IP e quantidade de tentativas, sem registrar as senhas tentadas

  Cenário: Memória não cresce sem limite
    Dado que milhares de IPs diferentes erraram a senha
    Quando as janelas desses IPs expirarem
    Então os registros expirados devem ser removidos da memória
```

### 2.3 Exportar do telão sem token na URL e remover `?t=` do servidor
*Como* equipe de Segurança, *quero* que nenhuma rota aceite o token de administrador na URL, *para* que o token não vaze em histórico do navegador, logs de proxy ou cabeçalho Referer.

**Estimativa:** P · **Prioridade:** 3 · **Dependências:** nenhuma

```gherkin
Funcionalidade: Token só no cabeçalho

  Cenário: Exportar Excel pelo telão
    Dado uma sessão encerrada aberta no telão (/host/CODIGO)
    Quando o apresentador clicar em "⬇ Excel"
    Então o arquivo .xlsx deve ser baixado com o mesmo nome e conteúdo de hoje
    E a requisição deve levar o token no cabeçalho "Authorization: Bearer"
    E a URL da requisição não deve conter o token

  Cenário: Exportar CSV pelo telão
    Dado uma sessão encerrada aberta no telão
    Quando o apresentador clicar em "⬇ CSV"
    Então o arquivo .csv deve ser baixado, com ";" e BOM, sem token na URL

  Cenário: Token na query string é recusado
    Dado um token válido
    Quando alguém chamar qualquer rota protegida passando "?t=<token>" e sem o cabeçalho
    Então a resposta deve ser HTTP 401

  Cenário: Falha na exportação
    Dado que a sessão foi removida do servidor (reinício ou limpeza automática)
    Quando o apresentador clicar em "⬇ Excel" no telão
    Então deve aparecer uma mensagem de erro, sem abrir uma página com JSON
    E a mensagem deve orientar a exportar pelo resultado salvo em /admin › Resultados, se houver
```

### 2.4 Proteger a página de teste de carga
*Como* apresentador, *quero* que só administradores autenticados (ou só ambientes autorizados) usem o teste de carga, *para* que ninguém lote minha sala com 250 robôs durante um evento.

**Estimativa:** P · **Prioridade:** 1 (risco de sabotagem) · **Dependências:** nenhuma

```gherkin
Funcionalidade: Teste de carga restrito

  Cenário: Rota desativada por configuração
    Dado que o teste de carga está desativado na configuração (padrão a decidir em D-2.4)
    Quando qualquer pessoa acessar "/teste-carga"
    Então a resposta deve ser HTTP 404

  Cenário: Acesso sem login com a rota ativa
    Dado que o teste de carga está ativado
    Quando uma pessoa sem token válido acessar "/teste-carga"
    Então ela não deve conseguir usar a página
    E deve ser levada ao login do /admin

  Cenário: Token inválido ou expirado
    Dado que o navegador tem um token salvo que o servidor não reconhece
    Quando a pessoa abrir "/teste-carga"
    Então a verificação deve ser feita no servidor e o acesso deve ser negado (hoje stress.html:61 só checa se o token existe)

  Cenário: Administrador autenticado
    Dado que o teste de carga está ativado
    E o apresentador está logado
    Quando ele abrir "/teste-carga" e conectar 250 robôs a uma sala
    Então o teste deve funcionar como hoje

  Cenário: Limite da quantidade de robôs
    Dado o administrador na página de teste de carga
    Quando ele pedir mais robôs que "MAX_PARTICIPANTS"
    Então a quantidade deve ser limitada a "MAX_PARTICIPANTS"
```

> **Atenção (para o Desenvolvedor):** proteger a página reduz o abuso casual, mas o evento `join` do WebSocket é público por natureza (`server.js:176-182`). Quem tiver o código da sala ainda pode escrever um script. Limitar entradas por IP afetaria redes corporativas atrás de NAT. Veja D-2.5.

### 2.5 Logout invalida o token no servidor
*Como* equipe de Segurança, *quero* que "Sair" invalide o token também no servidor, *para* que um token copiado deixe de funcionar depois do logout.

**Estimativa:** P · **Prioridade:** 5 · **Dependências:** nenhuma
*Observação:* não está explícito no RICE. Foi incluída porque complementa o item "token em URL". Pode sair se a Segurança não exigir (D-2.6).

```gherkin
Funcionalidade: Logout no servidor

  Cenário: Sair
    Dado que o apresentador está logado no /admin
    Quando ele clicar em "Sair"
    Então o token deve ser removido do navegador e do servidor
    E uma chamada posterior com esse token deve receber HTTP 401

  Cenário: Telão aberto em outra aba
    Dado que o telão de uma sessão está aberto com o mesmo token
    Quando o apresentador sair no /admin
    Então as próximas ações protegidas do telão devem pedir login de novo
    E a sessão ao vivo deve continuar existindo no servidor para os participantes
```

### 2.6 `trust proxy` configurável
*Como* equipe de TI, *quero* configurar quantos proxies existem na frente do servidor, *para* que o IP usado no limite de login e nos logs seja o IP real e não um valor forjado.

**Estimativa:** P · **Prioridade:** 2 (junto com a 2.2) · **Dependências:** nenhuma

```gherkin
Funcionalidade: Configuração de proxy reverso

  Cenário: Valor padrão
    Dado que a variável de configuração de proxy não está definida
    Então o servidor deve usar o padrão decidido em D-2.7
    E o padrão deve estar documentado no README e no ".env.example"

  Cenário: IP forjado não engana o limite
    Dado o servidor configurado com 1 proxy confiável
    Quando um cliente enviar "X-Forwarded-For: 1.2.3.4" forjado
    Então o IP considerado deve ser o informado pelo proxy confiável, não "1.2.3.4"

  Cenário: QR Code continua correto
    Dado o servidor atrás do proxy do Render e "PUBLIC_URL" vazia
    Quando o telão gerar o QR Code
    Então o link deve usar o protocolo e o host públicos corretos (https), como hoje (server.js:112)
```

### 2.7 (Opcional) Métricas mínimas de uso
*Como* Product Manager, *quero* contadores mínimos de uso, *para* validar as premissas de alcance do RICE, hoje sem telemetria.

**Estimativa:** P · **Prioridade:** a decidir (D-2.8) · **Dependências:** decisão de onde guardar, já que o servidor não grava em disco

```gherkin
Funcionalidade: Métricas de uso sem dados pessoais

  Cenário: Registro ao encerrar uma sessão
    Quando uma sessão for encerrada
    Então o servidor deve registrar no log uma linha estruturada com: data, quantidade de perguntas, quantidade de participantes, se havia enquete, se o campo de identificação estava ligado
    E a linha não deve conter nomes, identificação dos participantes nem textos das perguntas
```

**Dúvidas do E2**
- **D-2.1** Como identificar "produção"? Opções: `NODE_ENV=production`, presença de `RENDER`/`RENDER_EXTERNAL_URL`, ou exigir a senha **sempre**. Em desenvolvimento local, subir com aviso ou recusar?
- **D-2.2** Haverá regra mínima de senha (tamanho, complexidade)? Quem define é a Segurança da Informação.
- **D-2.3** Valores do limite de login: quantas tentativas (N), em qual janela (M) e por quanto tempo bloquear? Precisa de aprovação da Segurança.
- **D-2.4** `/teste-carga`: só administrador logado, só por flag (`ENABLE_LOAD_TEST`) ou os dois? Em produção o padrão é desligado?
- **D-2.5** É preciso algum limite de entradas por IP/sala contra robôs feitos por script? Risco de bloquear participantes atrás do mesmo NAT corporativo. Encaminhar ao Desenvolvedor e à Segurança.
- **D-2.6** A Segurança exige logout no servidor (2.5) e/ou um prazo de validade do token menor que 24 h?
- **D-2.7** Qual o padrão do `trust proxy`? No Render há 1 proxy na frente. Em servidor corporativo depende da infraestrutura (pergunta para a TI).
- **D-2.8** Fazer a 2.7 agora? Onde as métricas ficam, se o servidor não grava nada em disco (log do Render tem retenção curta)?

---

## E7. Garantia de salvamento do resultado

**Objetivo:** 0 sessões encerradas sem resultado salvo ou exportado.
**Contexto real:**
- O resultado só é salvo quando a aba do telão **presencia** a mudança para "encerrado": `if (s.phase === 'ended' && prevPhase && prevPhase !== 'ended') saveResult();` (`host.js:24`). Se o telão for recarregado ou reaberto depois do fim, o resultado **não** é salvo.
- `saveResult` ignora erros em silêncio (`host.js:197`) e só avisa quando dá certo.
- `ResultStore.add` descarta os resultados mais antigos, sem avisar, até caber (`common.js:117-120`). Se nem um resultado couber, retorna `false` sem mensagem.
- O `/admin` já lista as sessões vivas, inclusive as encerradas, mas só com o botão "Abrir painel" (`admin.html:100-105`), e atualiza a cada 10 s (`admin.html:175`).
- O servidor apaga sessões encerradas há mais de 6 h ou criadas há mais de 24 h (`session.js:432-437`). Um reinício ou o "sono" do Render apaga tudo antes disso.
- "Reiniciar sessão" depois do fim gera um novo `sessionId` e zera as respostas (`session.js:53-71`, botão em `host.js:127`). O resultado anterior se perde se não tiver sido salvo.

### 7.1 Salvar ao abrir o telão de uma sessão já encerrada
*Como* apresentador, *quero* que o resultado seja salvo quando eu abrir ou recarregar o telão de uma sessão já encerrada, *para* não perder o resultado se a aba fechou ou recarregou no fim.

**Estimativa:** P · **Prioridade:** 1 · **Dependências:** nenhuma

```gherkin
Funcionalidade: Salvamento ao reabrir o telão

  Cenário: Recarregar o telão depois do fim
    Dado uma sessão encerrada que ainda existe no servidor
    E o resultado dela NÃO está salvo neste navegador
    Quando o apresentador abrir ou recarregar "/host/CODIGO"
    Então o resultado deve ser salvo em /admin › Resultados
    E deve aparecer "Resultado salvo em Administração › Resultados."

  Cenário: Resultado já salvo
    Dado que o resultado daquela sessão já está salvo neste navegador
    Quando o apresentador reabrir o telão
    Então não deve ser criado um registro duplicado (mesmo sessionId)

  Cenário: Sessão encerrada sem ter começado
    Dado uma sessão encerrada sem nenhuma pergunta aberta (sem data de início)
    Quando o telão for aberto
    Então nada deve ser salvo, como hoje (host.js:196 exige startedAt)

  Cenário: Falha ao buscar o resultado
    Dado uma sessão encerrada
    Quando a busca do resultado falhar (rede ou servidor)
    Então deve aparecer uma mensagem de erro visível com a opção "Tentar de novo"
    E os botões de exportar Excel/CSV devem continuar disponíveis
```

### 7.2 Listar sessões encerradas no /admin com "Salvar" e "Exportar"
*Como* apresentador, *quero* ver no /admin as sessões encerradas que ainda estão no servidor e salvá-las ou exportá-las dali, *para* recuperar o resultado sem precisar do telão.

**Estimativa:** P · **Prioridade:** 2 · **Dependências:** 2.3 (a exportação deve usar POST/cabeçalho)

```gherkin
Funcionalidade: Recuperar resultado pelo painel

  Cenário: Sessão encerrada ainda não salva
    Dado uma sessão encerrada no servidor cujo resultado não está salvo neste navegador
    Quando o apresentador abrir o /admin
    Então a linha da sessão em "Sessões ao vivo" deve mostrar o status "Encerrado · não salvo"
    E deve oferecer os botões "Salvar resultado", "Excel" e "CSV"

  Cenário: Salvar pelo painel
    Dado a linha de uma sessão encerrada não salva
    Quando o apresentador clicar em "Salvar resultado"
    Então o resultado deve aparecer na lista "Resultados"
    E o status da sessão deve mudar para "Encerrado · salvo"

  Cenário: Sessão já salva
    Dado uma sessão encerrada cujo resultado já está salvo neste navegador
    Então a linha deve mostrar "Encerrado · salvo", sem o botão "Salvar resultado"

  Cenário: Prazo de permanência no servidor
    Dado uma sessão encerrada não salva
    Então a linha deve informar até quando a sessão fica no servidor (6 h após o fim, session.js:435)
    E avisar que um reinício do servidor apaga a sessão antes desse prazo
```

### 7.3 Salvar automaticamente pelo /admin aberto
*Como* apresentador, *quero* que o /admin aberto salve sozinho os resultados das sessões encerradas, *para* não depender de lembrar de clicar.

**Estimativa:** P · **Prioridade:** 3 · **Dependências:** 7.2 · **Depende de decisão:** D-7.1

```gherkin
Funcionalidade: Salvamento automático pelo painel

  Cenário: Sessão encerra com o /admin aberto
    Dado o /admin aberto neste navegador (atualiza a cada 10 s, admin.html:175)
    Quando uma sessão iniciada neste navegador for encerrada
    Então o resultado deve ser salvo automaticamente na próxima atualização
    E deve aparecer o aviso "Resultado de <quiz> salvo."

  Cenário: Telão e /admin salvam ao mesmo tempo
    Dado o telão e o /admin abertos no mesmo navegador
    Quando a sessão for encerrada
    Então deve existir só um registro desse resultado
```

### 7.4 Avisar antes de descartar resultados por falta de espaço
*Como* apresentador, *quero* ser avisado e poder exportar antes que resultados antigos sejam apagados por falta de espaço, *para* nunca perder um resultado sem saber.

**Estimativa:** M · **Prioridade:** 1 · **Dependências:** nenhuma · CX/UX define o diálogo

```gherkin
Funcionalidade: Descarte só com aviso

  Cenário: Espaço insuficiente para um novo resultado
    Dado que o localStorage não tem espaço para o novo resultado
    Quando o sistema tentar salvar
    Então nenhum resultado antigo deve ser apagado sem confirmação (hoje common.js:117-120 apaga em silêncio)
    E deve aparecer um aviso dizendo quantos e quais resultados antigos (data e quiz) seriam removidos
    E o aviso deve oferecer: "Exportar os antigos e liberar espaço", "Escolher o que excluir" e "Cancelar"

  Cenário: O apresentador cancela
    Dado o aviso de espaço insuficiente
    Quando o apresentador escolher "Cancelar"
    Então nenhum resultado antigo deve ser removido
    E o novo resultado deve continuar disponível para exportar (Excel/CSV) enquanto a sessão existir no servidor
    E a sessão deve continuar marcada como "não salvo" no /admin (7.2)

  Cenário: Nem um único resultado cabe
    Dado que, mesmo sem nenhum resultado antigo, o novo resultado não cabe
    Quando o sistema tentar salvar
    Então deve aparecer uma mensagem de erro clara orientando a exportar agora em Excel/CSV
    E deve sugerir liberar espaço (por exemplo, fazer backup e excluir quizzes com muitas imagens)

  Cenário: Falha silenciosa eliminada
    Quando qualquer gravação de resultado falhar
    Então o apresentador deve ver uma mensagem (hoje host.js:197 engole o erro)
```

### 7.5 Proteger o resultado ao reiniciar uma sessão encerrada
*Como* apresentador, *quero* ser avisado se eu reiniciar uma sessão cujo resultado não foi salvo nem exportado, *para* não apagar o resultado sem querer.

**Estimativa:** P · **Prioridade:** 2 · **Dependências:** 7.1

```gherkin
Funcionalidade: Reinício seguro

  Cenário: Reiniciar com resultado não salvo
    Dado uma sessão encerrada cujo resultado não está salvo neste navegador
    Quando o apresentador clicar em "↻ Reiniciar sessão"
    Então a confirmação deve avisar que o resultado atual será perdido
    E deve oferecer "Salvar e reiniciar", "Reiniciar sem salvar" e "Cancelar"

  Cenário: Reiniciar com resultado salvo
    Dado uma sessão encerrada cujo resultado já está salvo
    Quando o apresentador clicar em "↻ Reiniciar sessão"
    Então a confirmação deve ser a de hoje (host.js:144)
```

**Dúvidas do E7**
- **D-7.1** O salvamento automático pelo /admin (7.3) é desejado? O resultado vai para o navegador que estiver com o /admin aberto, que pode não ser o do apresentador dono do quiz se houver vários usando a mesma senha.
- **D-7.2** Limitação conhecida: sem armazenamento no servidor (item 10, "Próximo"), um reinício ou o "sono" do Render apaga a sessão antes de qualquer salvamento. Isso é aceito para o "Agora"? Pergunta técnica para o Desenvolvedor: o serviço pode dormir ~15 min depois do fim, quando todos se desconectam?
- **D-7.3** Para 7.4: exportar os antigos em qual formato (backup JSON dos resultados, que hoje não existe, ou Excel um por um)? Faz sentido incluir os resultados no Backup existente (`admin.html:127-131` só leva quizzes)?

---

## E3. Importar perguntas por Excel/CSV

**Objetivo:** criar um quiz de 20 perguntas em menos de 5 minutos a partir de uma planilha.
**Contexto real:** o único import aceita o JSON de backup (`admin.html:36`, `accept=".json"`; lógica em `admin.html:132-149`). O `exceljs` é usado só no servidor, para exportar (`export.js:3`). O quiz deve ser **gerado no navegador** e salvo no `QuizStore` (`common.js:84-110`), porque o servidor não grava nada. Limites que a importação precisa respeitar (`quiz.js:41-54`): até 200 perguntas, texto até 500 caracteres, 2 a 6 alternativas de até 200 caracteres, tempo de 5 a 120 s (padrão 20), pontos de 0 a 100.000 (padrão 1000).

**Proposta de modelo de planilha (para validar, D-3.1):**

| Coluna | Obrigatória | Regra (vinda do código atual) |
|---|---|---|
| Pergunta | Sim | até 500 caracteres |
| Alternativa A … Alternativa F | A e B sim, C a F não | até 200 caracteres. Sem buracos (não pode haver D preenchida com C vazia) |
| Correta(s) | Sim (exceto enquete, E5) | letras A–F. Mais de uma letra = "várias corretas" |
| Tempo (s) | Não | 5 a 120. Vazio = 20 |
| Pontos | Não | 0 a 100.000. Vazio = 1000 |
| Mostrar classificação depois | Não | Sim/Não. Vazio = Sim |
| Tipo | Não (entra com o E5) | múltipla / enquete / verdadeiro-falso |

### 3.1 Baixar o modelo de planilha
*Como* apresentador, *quero* baixar um modelo de planilha com as colunas e um exemplo preenchido, *para* montar as perguntas no formato que o sistema aceita.

**Estimativa:** P · **Prioridade:** 1 · **Dependências:** D-3.1 (colunas aprovadas)

```gherkin
Funcionalidade: Modelo de importação

  Cenário: Baixar o modelo em Excel
    Dado o apresentador no /admin
    Quando ele clicar em "Importar planilha" e depois em "Baixar modelo (.xlsx)"
    Então deve ser baixado um arquivo .xlsx com as colunas aprovadas, na ordem aprovada
    E com pelo menos 2 perguntas de exemplo (uma de resposta única e uma com várias corretas)
    E com uma aba ou linha de instruções explicando cada coluna e os limites

  Cenário: Baixar o modelo em CSV
    Quando ele clicar em "Baixar modelo (.csv)"
    Então o CSV deve usar ";" como separador e UTF-8 com BOM, como a exportação atual (export.js:30)
    E deve abrir corretamente no Excel em pt-BR, com acentos
```

### 3.2 Importar arquivo e ver a prévia
*Como* apresentador, *quero* enviar uma planilha .xlsx ou .csv e ver uma prévia das perguntas antes de confirmar, *para* conferir se a importação ficou certa.

**Estimativa:** M · **Prioridade:** 1 · **Dependências:** 3.1 · Viabilidade com o Desenvolvedor (D-3.3)

```gherkin
Funcionalidade: Importação com prévia

  Cenário: Arquivo válido
    Dado o modelo preenchido com 20 perguntas válidas
    Quando o apresentador importar o arquivo
    Então deve aparecer uma prévia com as 20 perguntas, as alternativas, a(s) correta(s), o tempo e os pontos
    E um resumo "20 perguntas prontas · 0 com erro"
    E nada deve ser gravado antes de ele confirmar

  Cenário: Confirmar a importação
    Dado a prévia sem erros
    Quando o apresentador informar o título do quiz e clicar em "Criar quiz"
    Então um novo quiz deve ser criado neste navegador com as configurações padrão (common.js:110)
    E ele deve ser levado ao editor desse quiz
    E nenhum quiz existente deve ser alterado

  Cenário: Cancelar
    Dado a prévia aberta
    Quando o apresentador clicar em "Cancelar"
    Então nenhum quiz deve ser criado

  Cenário: Formato não suportado
    Quando o apresentador escolher um arquivo que não seja .xlsx nem .csv
    Então deve aparecer "Formato não suportado. Use o modelo .xlsx ou .csv."

  Cenário: Arquivo vazio ou sem as colunas esperadas
    Quando o arquivo não tiver a linha de cabeçalho com as colunas obrigatórias
    Então deve aparecer quais colunas estão faltando
    E deve ser oferecido o link para baixar o modelo

  Cenário: Linhas em branco
    Dado um arquivo com linhas totalmente vazias entre as perguntas
    Quando ele for importado
    Então as linhas vazias devem ser ignoradas, sem contar como erro

  Cenário: CSV com vírgula ou outra codificação
    Dado um CSV separado por "," ou salvo em ANSI/Windows-1252
    Quando ele for importado
    Então o resultado deve seguir a decisão D-3.4 (detectar automaticamente ou recusar com mensagem clara)
```

### 3.3 Validar linha a linha e mostrar os erros
*Como* apresentador, *quero* ver exatamente qual linha e qual coluna têm problema, *para* corrigir a planilha sem adivinhar.

**Estimativa:** M · **Prioridade:** 1 · **Dependências:** 3.2

```gherkin
Funcionalidade: Erros por linha

  Esquema do Cenário: Regras de validação
    Dado uma planilha em que a linha <linha> tem <problema>
    Quando ela for importada
    Então a prévia deve marcar a linha <linha> como erro
    E mostrar a mensagem "<mensagem>"

    Exemplos:
      | linha | problema                                     | mensagem                                                        |
      | 3     | Pergunta vazia                               | Linha 3: informe o texto da pergunta.                           |
      | 4     | só a Alternativa A preenchida                | Linha 4: são necessárias pelo menos 2 alternativas.             |
      | 5     | Alternativa D preenchida com C vazia         | Linha 5: há alternativa vazia antes da D.                       |
      | 6     | Correta(s) vazia                             | Linha 6: informe a letra da alternativa correta.                |
      | 7     | Correta(s) = "E" sem Alternativa E           | Linha 7: a correta "E" não tem texto.                           |
      | 8     | Correta(s) = "X"                             | Linha 8: use letras de A a F na coluna Correta(s).              |
      | 9     | Tempo = 200                                  | Linha 9: o tempo deve ficar entre 5 e 120 segundos.             |
      | 10    | Pontos = "mil"                               | Linha 10: pontos devem ser um número entre 0 e 100.000.         |

  Cenário: Textos acima do limite
    Dado uma pergunta com mais de 500 caracteres ou uma alternativa com mais de 200
    Quando ela for importada
    Então o comportamento deve seguir D-3.5 (cortar com aviso ou recusar a linha)

  Cenário: Mais de 200 perguntas
    Dado uma planilha com 250 perguntas válidas
    Quando ela for importada
    Então a prévia deve avisar que só as 200 primeiras serão importadas (limite de quiz.js:41), ou recusar, conforme D-3.5

  Cenário: Importar com erros
    Dado uma prévia com 18 linhas válidas e 2 com erro
    Quando o apresentador clicar em "Criar quiz"
    Então o comportamento deve seguir D-3.6 (bloquear até corrigir ou importar só as válidas)

  Cenário: Baixar o relatório de erros
    Dado uma prévia com erros
    Quando o apresentador clicar em "Baixar erros"
    Então deve ser baixado um arquivo com a linha, a coluna e a mensagem de cada erro

  Cenário: Coerência com a validação do quiz
    Dado um quiz criado por importação sem erros
    Então ele deve aparecer como "Pronto" no /admin (validateQuiz, common.js:126)
    E deve ser aceito pelo servidor ao iniciar (validateForLive, quiz.js:62)
```

### 3.4 Adicionar perguntas importadas a um quiz existente
*Como* apresentador, *quero* importar uma planilha para dentro de um quiz que já existe, *para* complementar um quiz sem recriá-lo.

**Estimativa:** P · **Prioridade:** 4 · **Dependências:** 3.3 · **Depende de decisão:** D-3.7

```gherkin
Funcionalidade: Importar para quiz existente

  Cenário: Acrescentar ao fim
    Dado um quiz com 10 perguntas aberto no editor
    Quando o apresentador importar uma planilha com 5 perguntas válidas e confirmar
    Então o quiz deve ficar com 15 perguntas, com as novas no fim
    E as 10 originais não devem mudar

  Cenário: Ultrapassar 200 perguntas
    Dado um quiz com 195 perguntas
    Quando o apresentador importar 10 perguntas
    Então a prévia deve avisar que só cabem 5
```

### 3.5 Exportar as perguntas de um quiz para o modelo
*Como* apresentador, *quero* baixar as perguntas de um quiz no mesmo formato do modelo, *para* revisar ou editar em planilha e importar de novo.

**Estimativa:** P · **Prioridade:** 5 (Poderia) · **Dependências:** 3.1

```gherkin
Funcionalidade: Ida e volta pela planilha

  Cenário: Exportar e reimportar
    Dado um quiz sem imagens
    Quando o apresentador exportar as perguntas para o modelo e importar o arquivo sem alterações
    Então o novo quiz deve ter as mesmas perguntas, alternativas, corretas, tempos, pontos e opção de classificação

  Cenário: Quiz com imagens
    Dado um quiz com imagens nas perguntas
    Quando ele for exportado para o modelo
    Então deve aparecer o aviso de que as imagens não vão para a planilha
```

**Dúvidas do E3**
- **D-3.1** Aprovar as colunas e os nomes da proposta acima. As planilhas reais de treinamento têm outro formato que precisamos aceitar? Pedir 2 ou 3 exemplos aos apresentadores.
- **D-3.2** Imagens fora do escopo da importação (adicionadas depois no editor)? É a sugestão do PO, mas precisa de confirmação.
- **D-3.3** (Desenvolvedor) Ler .xlsx no navegador exige uma biblioteca no front-end. A alternativa é uma rota do servidor que só converte o arquivo, sem gravar nada. Qual é a escolha? Ela afeta o tamanho da página e a política de "sem dados no servidor".
- **D-3.4** Aceitar CSV com "," e codificação ANSI, ou só o padrão do modelo (";" e UTF-8)?
- **D-3.5** Textos acima do limite e mais de 200 perguntas: cortar com aviso ou recusar?
- **D-3.6** Com linhas inválidas: bloquear a importação inteira ou importar só as válidas?
- **D-3.7** A importação para quiz existente (3.4) é necessária agora?
- **D-3.8** Tamanho máximo do arquivo aceito?
- **D-3.9** A planilha pode trazer as configurações do quiz (pontuação por tempo, ranking etc.) ou elas ficam no padrão?

---

## E4. Campo de identificação na entrada

**Objetivo:** comprovar presença em treinamento sem retrabalho para casar nome com matrícula.
**Contexto real:**
- A tela de entrada tem só "Seu nome" (`play.html:54-55`, 24 caracteres, mínimo 2). O navegador lembra o último nome (`play.html:61-62`).
- O evento `join` recebe só `{ code, name, token }` (`server.js:176-181`, `play.html:87`). O servidor limpa o nome (`session.js:31`) e exige que seja único na sala (`session.js:92-95`).
- As configurações do quiz são uma lista fechada (`quiz.js:32-40`): uma configuração nova precisa ser incluída ali, senão é descartada ao iniciar a sessão. O mesmo vale para os padrões em `common.js:103,110`.
- O resultado (`session.js:401-405`) e a exportação (`export.js:6-11`) trazem só posição e nome.
- O resultado com os dados de identificação ficaria no localStorage do apresentador (`common.js:112-123`).

### 4.1 Configurar o campo de identificação no quiz
*Como* apresentador, *quero* ligar um campo de identificação no quiz e definir o rótulo e se ele é obrigatório, *para* coletar e-mail, matrícula ou área conforme o tipo de evento.

**Estimativa:** P · **Prioridade:** 1 · **Dependências:** nenhuma · CX/UX define o formulário

```gherkin
Funcionalidade: Configuração da identificação

  Cenário: Campo desligado por padrão
    Dado um quiz novo ou um quiz salvo antes desta funcionalidade
    Então o campo de identificação deve estar desligado
    E a entrada do participante deve continuar pedindo só o nome

  Cenário: Ligar o campo
    Dado o editor do quiz, em Configurações
    Quando o apresentador ligar "Pedir identificação", escolher o tipo (conforme D-4.1), informar o rótulo e marcar "obrigatório"
    Então a configuração deve ser salva com o quiz (salvamento automático)
    E deve ser mantida no backup JSON e na duplicação do quiz

  Cenário: A configuração chega à sessão
    Dado um quiz com a identificação ligada
    Quando o apresentador iniciar a sessão
    Então o servidor deve manter essa configuração (hoje quiz.js:32-40 descartaria campos desconhecidos)

  Cenário: Rótulo vazio
    Dado o campo ligado
    Quando o apresentador deixar o rótulo vazio
    Então o editor deve mostrar uma pendência e a sessão não deve poder ser iniciada, ou deve usar um rótulo padrão, conforme D-4.2

  Cenário: Pré-visualização
    Dado o campo ligado
    Quando o apresentador abrir a pré-visualização
    Então a tela de entrada simulada deve mostrar o campo com o rótulo configurado
```

### 4.2 Informar a identificação ao entrar
*Como* participante, *quero* informar minha identificação junto com o nome ao entrar, *para* que minha presença seja registrada corretamente.

**Estimativa:** M · **Prioridade:** 1 · **Dependências:** 4.1

```gherkin
Funcionalidade: Entrada com identificação

  Contexto:
    Dado uma sala de um quiz com o campo de identificação ligado, com rótulo "Matrícula"

  Cenário: Entrada válida
    Quando o participante informar o nome "Ana Souza" e a matrícula "12345" e tocar em "Entrar"
    Então ele deve entrar na sala de espera
    E o telão deve mostrar apenas "Ana Souza", sem a matrícula

  Cenário: Campo obrigatório vazio
    Dado que o campo é obrigatório
    Quando o participante deixar "Matrícula" vazio
    Então deve aparecer "Informe sua matrícula." e ele não deve entrar
    E o servidor também deve recusar uma entrada sem o campo, mesmo que alguém pule a tela

  Cenário: Campo opcional vazio
    Dado que o campo é opcional
    Quando o participante deixar "Matrícula" vazia
    Então ele deve entrar normalmente

  Cenário: Formato inválido
    Dado o tipo "E-mail"
    Quando o participante informar "ana@"
    Então o comportamento deve seguir as regras de formato de D-4.3

  Cenário: Tamanho máximo
    Quando o participante digitar mais caracteres que o limite (D-4.3)
    Então o campo não deve aceitar o excesso, na tela e no servidor

  Cenário: Caracteres perigosos
    Quando o participante informar "<script>" na identificação
    Então o valor deve ser limpo como o nome é hoje (session.js:31) e nunca executado em nenhuma tela ou exportação

  Cenário: Reconexão
    Dado que o participante já entrou com identificação
    Quando ele perder a conexão e voltar
    Então deve reconectar com o mesmo nome e a mesma identificação, sem digitar de novo (token no localStorage)

  Cenário: Identificação repetida
    Dado que já existe na sala um participante com a matrícula "12345"
    Quando outra pessoa tentar entrar com a matrícula "12345"
    Então o comportamento deve seguir D-4.4

  Cenário: Aviso de privacidade
    Então a tela deve exibir o texto de privacidade aprovado (D-4.5), se houver
```

### 4.3 Identificação na exportação e no resultado salvo
*Como* apresentador, *quero* que a identificação apareça no Excel, no CSV e no resultado salvo, *para* comprovar a presença sem casar nomes manualmente.

**Estimativa:** P · **Prioridade:** 1 · **Dependências:** 4.2

```gherkin
Funcionalidade: Identificação exportada

  Cenário: Excel e CSV com identificação
    Dado uma sessão encerrada de um quiz com o campo ligado (rótulo "Matrícula")
    Quando o apresentador exportar Excel ou CSV, pelo telão ou por /admin › Resultados
    Então a aba "Classificação" e o CSV devem ter a coluna "Matrícula" logo depois de "Nome"
    E participantes que não informaram (campo opcional) devem ficar com a célula vazia

  Cenário: Quiz sem identificação
    Dado uma sessão de um quiz com o campo desligado
    Quando o apresentador exportar
    Então as colunas devem ser exatamente as de hoje (export.js:6-8)

  Cenário: Resultado salvo no navegador
    Dado uma sessão com o campo ligado
    Quando o resultado for salvo em /admin › Resultados e exportado depois
    Então a coluna de identificação deve estar presente

  Cenário: Resultados antigos
    Dado um resultado salvo antes desta funcionalidade
    Quando ele for exportado
    Então a exportação deve funcionar, sem a coluna de identificação

  Cenário: Injeção de fórmula no Excel
    Dado um participante que informou "=HYPERLINK(...)" como identificação ou nome
    Quando o resultado for exportado
    Então o valor deve aparecer como texto e não ser executado como fórmula
```

### 4.4 Ver a identificação no painel do apresentador
*Como* apresentador, *quero* ver a identificação na gaveta de participantes (não no telão), *para* resolver dúvidas de presença durante o evento.

**Estimativa:** P · **Prioridade:** 4 (Poderia) · **Dependências:** 4.2 · **Depende de decisão:** D-4.6

```gherkin
Funcionalidade: Identificação na gaveta

  Cenário: Gaveta de participantes
    Dado uma sessão com o campo ligado
    Quando o apresentador abrir a gaveta de participantes (host.js:158-169)
    Então cada linha deve mostrar o nome e a identificação
    E a busca deve encontrar por nome ou por identificação

  Cenário: Telão projetado
    Então a sala de espera, o ranking e o pódio nunca devem exibir a identificação
```

**Dúvidas do E4**
- **D-4.1** Os tipos: e-mail, matrícula, área (texto livre?) e "texto livre com rótulo próprio"? Só um campo ou mais de um por quiz?
- **D-4.2** Rótulo vazio: bloquear ou usar o padrão do tipo?
- **D-4.3** Regras de formato e tamanho: validar e-mail? A matrícula é só numérica e tem tamanho fixo? "Área" vem de uma lista fixa?
- **D-4.4** Identificação repetida na mesma sala: bloquear, permitir ou só sinalizar na exportação?
- **D-4.5** LGPD: precisa de texto de finalidade/consentimento? Quem aprova (Jurídico/DPO)? Por quanto tempo o resultado com dados pessoais pode ficar no navegador do apresentador?
- **D-4.6** A identificação pode aparecer no painel do apresentador, que às vezes é o mesmo monitor projetado?
- **D-4.7** O navegador deve lembrar a identificação, como lembra o nome (`play.html:61`)? Em computador compartilhado isso expõe o dado.

---

## E5. Pergunta de enquete e atalho Verdadeiro/Falso

**Objetivo:** quebra-gelo e pesquisa de satisfação sem trocar de ferramenta.
**Contexto real:**
- O modelo de pergunta só tem `options` + `multiple` (`quiz.js:41-54`).
- A validação exige pelo menos uma correta, no servidor (`quiz.js:71-72`) e no editor (`common.js:135-136`).
- A pontuação compara com as corretas (`scoring.js:13-18`). Sem correta, toda resposta seria "incorreta".
- O celular mostra "Resposta incorreta" quando `correct === false` (`play-ui.js:105-106`).
- O telão destaca a correta e mostra "N acertos" (`host.js:65-73`).
- A exportação tem as colunas "Correta?" e "% acerto" (`export.js:8,60-70`).
- O embaralhamento de alternativas vale para todas as perguntas (`session.js:66`).
- Uma pergunta nova nasce com 4 alternativas e a primeira marcada como correta (`editor.js:61-66`).

### 5.1 Criar uma pergunta do tipo enquete
*Como* apresentador, *quero* marcar uma pergunta como enquete (sem resposta correta), *para* coletar a opinião do público dentro do quiz.

**Estimativa:** M · **Prioridade:** 1 · **Dependências:** nenhuma

```gherkin
Funcionalidade: Enquete no editor

  Cenário: Marcar como enquete
    Dado uma pergunta no editor
    Quando o apresentador escolher o tipo "Enquete"
    Então os controles "Correta" das alternativas devem sumir
    E o campo de pontos deve ficar oculto ou desabilitado
    E a pergunta não deve ter pendência por falta de correta

  Cenário: Validação no servidor
    Dado um quiz com uma enquete sem correta
    Quando o apresentador iniciar a sessão
    Então o servidor deve aceitar o quiz (hoje quiz.js:72 recusaria)
    E as demais regras devem continuar valendo: texto ou imagem, 2 a 6 alternativas, alternativas com texto

  Cenário: Voltar para múltipla escolha
    Dado uma pergunta do tipo enquete
    Quando o apresentador mudar para "Múltipla escolha"
    Então a pendência "marque a alternativa correta" deve aparecer até ele marcar uma

  Cenário: Enquete com várias escolhas
    Quando o apresentador quiser permitir mais de uma escolha na enquete
    Então o comportamento deve seguir D-5.2

  Cenário: Compatibilidade
    Dado quizzes e backups salvos antes desta funcionalidade
    Então todas as perguntas devem abrir como "Múltipla escolha", sem mudança

  Cenário: Pré-visualização
    Quando o apresentador pré-visualizar uma enquete
    Então o celular simulado deve mostrar a enquete como na sessão real (5.2)
```

### 5.2 Responder e ver o resultado da enquete ao vivo
*Como* participante, *quero* votar na enquete e ver o resultado geral sem ser julgado como certo ou errado, *para* participar à vontade.
*Como* apresentador, *quero* ver a distribuição dos votos no telão, *para* comentar o resultado com o público.

**Estimativa:** M · **Prioridade:** 1 · **Dependências:** 5.1

```gherkin
Funcionalidade: Enquete na sessão ao vivo

  Cenário: Votar
    Dado uma enquete aberta
    Quando o participante escolher uma alternativa e confirmar
    Então o voto deve ser registrado
    E o celular deve mostrar uma confirmação neutra (por exemplo, "Voto registrado"), sem certo ou errado

  Cenário: Não pontua
    Dado uma enquete com pontuação por tempo ligada
    Quando os participantes votarem
    Então ninguém deve ganhar pontos
    E a classificação e os desempates (scoring.js:32-41) não devem mudar por causa da enquete

  Cenário: Revelação no celular
    Quando a enquete for encerrada
    Então o celular não deve mostrar "Resposta correta!" nem "Resposta incorreta" (play-ui.js:105-106)
    E não deve mostrar "+N pontos"

  Cenário: Revelação no telão
    Quando a enquete for encerrada
    Então o telão deve mostrar as barras com a quantidade de votos por alternativa
    E não deve destacar nenhuma alternativa como correta nem mostrar "acertos"
    E o gabarito do painel do apresentador não deve aparecer durante a enquete

  Cenário: Percentuais
    Então o telão deve mostrar os votos em quantidade e/ou percentual, conforme D-5.3

  Cenário: Encerramento automático
    Dado uma enquete aberta
    Quando todos os conectados votarem
    Então a pergunta deve fechar sozinha, como as demais (session.js:220)

  Cenário: Classificação depois de uma enquete
    Dado uma enquete marcada com "Mostrar classificação depois desta pergunta"
    Então o comportamento deve seguir D-5.4

  Cenário: Quiz só com enquetes
    Dado um quiz em que todas as perguntas são enquetes
    Quando ele terminar
    Então o fim deve seguir D-5.5 (sem pódio, ou pódio com todos empatados em 0)
```

### 5.3 Enquete na exportação
*Como* apresentador, *quero* que as enquetes apareçam na exportação com os votos, sem acerto, *para* usar a opinião do público no relatório.

**Estimativa:** P · **Prioridade:** 2 · **Dependências:** 5.2

```gherkin
Funcionalidade: Exportar enquete

  Cenário: Aba Classificação e CSV
    Dado uma sessão com uma enquete na pergunta 3
    Quando o resultado for exportado
    Então a coluna "P3 - Resposta" deve ter a alternativa escolhida por cada participante
    E as colunas "P3 - Correta?" e "P3 - Pontos" devem ficar vazias ou com "—", conforme D-5.6

  Cenário: Aba Perguntas
    Então a linha da enquete deve mostrar o tipo "Enquete", a contagem de votos por alternativa
    E "Corretas" e "% acerto" vazias, em vez de 0%

  Cenário: Totais
    Então a coluna "Total de perguntas" e o resumo devem tratar as enquetes conforme D-5.7
```

### 5.4 Atalho para pergunta Verdadeiro/Falso
*Como* apresentador, *quero* criar uma pergunta Verdadeiro/Falso com um clique, *para* não digitar as duas alternativas toda vez.

**Estimativa:** P · **Prioridade:** 2 · **Dependências:** nenhuma (independe da enquete)

```gherkin
Funcionalidade: Verdadeiro ou Falso

  Cenário: Criar V/F
    Dado o editor de um quiz
    Quando o apresentador clicar em "+ Verdadeiro/Falso"
    Então deve ser criada uma pergunta com exatamente 2 alternativas, "Verdadeiro" e "Falso", nessa ordem
    E com resposta única
    E com tempo e pontos copiados da pergunta anterior, como já acontece em "+ Pergunta" (editor.js:65)
    E nenhuma alternativa marcada como correta, para obrigar uma escolha consciente (ou conforme D-5.8)

  Cenário: Pendência até marcar a correta
    Dado uma pergunta V/F recém-criada
    Então o editor deve mostrar "marque a alternativa correta" até o apresentador escolher

  Cenário: Embaralhar alternativas
    Dado um quiz com "Embaralhar a ordem das alternativas" ligado
    Quando uma pergunta V/F for exibida
    Então a ordem deve seguir D-5.9 (hoje session.js:66 embaralharia)

  Cenário: Pontuação e exportação
    Então a pergunta V/F deve pontuar e ser exportada como qualquer múltipla escolha

  Cenário: Importação por planilha
    Dado o épico E3 entregue
    Quando a coluna "Tipo" for "verdadeiro-falso"
    Então as alternativas devem ser criadas como "Verdadeiro" e "Falso", ignorando as colunas de alternativas
```

**Dúvidas do E5**
- **D-5.1** A enquete aparece no celular igual à múltipla escolha (cores e letras A–F) ou com um visual próprio? (CX/UX)
- **D-5.2** A enquete permite escolher mais de uma alternativa?
- **D-5.3** O telão mostra votos, percentual ou os dois?
- **D-5.4** Depois de uma enquete marcada com "mostrar classificação", o ranking aparece mesmo sem mudança de pontos, ou essa opção some nas enquetes?
- **D-5.5** Como termina um quiz só com enquetes (pódio, mensagem final, ranking)?
- **D-5.6** Na exportação, o que vai nas colunas "Correta?" e "Pontos" das enquetes?
- **D-5.7** As enquetes contam em "Total de perguntas" e em "Acertos x de y"?
- **D-5.8** No V/F, o texto "Verdadeiro"/"Falso" é fixo ou editável (por exemplo, "Certo"/"Errado")? Já vem com uma correta marcada?
- **D-5.9** O V/F respeita "embaralhar alternativas" ou mantém sempre Verdadeiro antes de Falso?
- **D-5.10** Uma enquete pode ter imagem e o mesmo limite de tempo (5 a 120 s)? Sugestão do PO: sim, igual às demais.

---

## E6. Som e música

**Objetivo:** dar energia de "quiz show" com pouco esforço. Métrica: ≥ 60% das sessões com som ligado.
**Contexto real:** não há nenhuma referência a áudio no front-end. O telão é o `host.html`/`host.js`. As fases são `lobby`, `question`, `reveal`, `leaderboard` e `ended` (`session.js:55`). Os arquivos servidos ficam numa lista fechada (`server.js:135-139`), então os arquivos de áudio precisam ser incluídos ali. Os navegadores bloqueiam som automático até o usuário interagir com a página.

### 6.1 Trilha e efeitos por fase no telão
*Como* apresentador, *quero* música na sala de espera e efeitos sonoros na contagem, na revelação e no pódio, *para* criar clima de competição.

**Estimativa:** M · **Prioridade:** 1 · **Dependências:** D-6.1 (arquivos de áudio com licença)

```gherkin
Funcionalidade: Som por fase

  Cenário: Sala de espera
    Dado o telão na sala de espera com o som ligado
    Então deve tocar a música de espera em repetição

  Cenário: Pergunta
    Quando uma pergunta abrir
    Então a música de espera deve parar
    E deve tocar o som da contagem conforme D-6.2 (música contínua e/ou alerta nos últimos 5 segundos)

  Cenário: Pausa
    Quando o apresentador pausar a pergunta
    Então o som da contagem deve pausar
    E deve voltar do mesmo ponto ao retomar

  Cenário: Revelação
    Quando a pergunta fechar (por tempo, por todos terem respondido ou pelo botão)
    Então deve tocar um efeito de revelação uma única vez

  Cenário: Pódio
    Quando o quiz chegar ao fim
    Então deve tocar o efeito de pódio uma única vez

  Cenário: Reconexão ou recarga não repete efeitos
    Dado o telão em uma fase que já tocou seu efeito
    Quando o telão reconectar ou receber uma nova atualização da mesma fase
    Então o efeito não deve tocar de novo (o telão recebe atualizações a cada 150 ms, session.js:10)

  Cenário: Bloqueio de som automático do navegador
    Dado que o navegador bloqueou o som porque ainda não houve interação
    Então o telão deve mostrar um aviso discreto "Clique para ativar o som"
    E depois do clique o som da fase atual deve começar
```

### 6.2 Controle de som no telão
*Como* apresentador, *quero* ligar, desligar e ajustar o volume pelo telão, inclusive por atalho de teclado, *para* adaptar ao ambiente (auditório, reunião online, sala silenciosa).

**Estimativa:** P · **Prioridade:** 1 · **Dependências:** 6.1

```gherkin
Funcionalidade: Mudo e volume

  Cenário: Mudo pelo botão
    Dado o telão com som tocando
    Quando o apresentador clicar no botão de som da barra de controles
    Então todo o som deve parar na hora e o ícone deve indicar "mudo"

  Cenário: Mudo pelo teclado
    Quando o apresentador apertar a tecla definida em D-6.3
    Então o som deve alternar entre ligado e mudo
    E a tecla não deve conflitar com os atalhos existentes (Espaço, →, P, F, H em host.js:180-187)
    E não deve funcionar enquanto o foco estiver em um campo de texto

  Cenário: Volume
    Quando o apresentador ajustar o volume
    Então todos os sons devem respeitar o novo volume

  Cenário: Preferência lembrada
    Dado que o apresentador deixou o telão no mudo
    Quando ele abrir o telão de outra sessão no mesmo navegador
    Então o telão deve começar no mudo

  Cenário: Controles ocultos
    Dado que o apresentador ocultou os controles (tecla H)
    Então o atalho de mudo deve continuar funcionando
```

### 6.3 Ligar ou desligar o som por quiz
*Como* apresentador, *quero* definir no quiz se o som começa ligado ou desligado, *para* que um quiz de reunião formal não comece com música.

**Estimativa:** P · **Prioridade:** 3 (Poderia) · **Dependências:** 6.1 · **Depende de decisão:** D-6.4

```gherkin
Funcionalidade: Som padrão por quiz

  Cenário: Quiz configurado sem som
    Dado um quiz com "Som no telão" desligado nas configurações
    Quando a sessão começar
    Então o telão deve começar no mudo
    E o apresentador deve poder ligar o som pelo controle (6.2)

  Cenário: Configuração preservada até a sessão
    Então a configuração deve ser salva com o quiz, ir no backup e ser mantida pelo servidor (quiz.js:32-40)
```

**Dúvidas do E6**
- **D-6.1** De onde vêm as músicas e os efeitos? Precisam de licença para uso corporativo (domínio público, banco de áudio pago ou produção interna). Quem aprova? Há limite de tamanho, considerando que o Render Free serve os arquivos?
- **D-6.2** Na pergunta: música contínua, tique-taque, alerta só no fim ou nada?
- **D-6.3** Qual tecla para o mudo (sugestão: M)?
- **D-6.4** Precisa da configuração por quiz (6.3) ou o controle no telão basta?
- **D-6.5** Haverá som ou vibração diferente no celular do participante? O relatório e o pedido falam só do telão. Sugestão do PO: fora do escopo agora.
- **D-6.6** O apresentador pode trocar a música (enviar o próprio arquivo)? Sugestão do PO: fora do escopo agora, por causa do limite do localStorage.

---

## 3. Dúvidas gerais

- **D-G1** Há evento grande agendado ou uso confirmado em Render Free nas próximas semanas? Se sim, o relatório recomenda puxar o **item 8 (snapshot da sessão)** para o "Agora". Isso também reduziria a limitação D-7.2.
- **D-G2** Quem dá a aprovação formal da Segurança da Informação (métrica do item 2) e quando?
- **D-G3** Há apresentadores para validar o modelo de planilha (E3) e o formulário de identificação (E4) antes da Sprint 2?

---

## 4. Dependências entre histórias

```
1.1 ──> 1.2 (revisar de novo ao fim do E2)
2.6 ──> 2.2                 (limite por IP precisa do IP real)
2.3 ──> 7.2                 (exportar pelo /admin sem ?t=)
7.1 ──> 7.5 ; 7.2 ──> 7.3
3.1 ──> 3.2 ──> 3.3 ──> 3.4 ; 3.1 ──> 3.5
4.1 ──> 4.2 ──> 4.3 ; 4.2 ──> 4.4
5.1 ──> 5.2 ──> 5.3
E5 (tipo enquete/V-F) ──> coluna "Tipo" da planilha (E3)
6.1 ──> 6.2 ; 6.1 ──> 6.3
E4 e E5 mexem em quiz.js, session.js, export.js e play-ui.js: fazer em sequência, não em paralelo
```

---

## 5. Ordem sugerida de sprints (2 semanas cada, 1 desenvolvedor)

A ordem segue a recomendação final do relatório do PM: limpeza → hardening → garantia do resultado → Excel/CSV → identificação → enquete/V-F → som.

| Sprint | Histórias | Meta da sprint |
|---|---|---|
| **Sprint 1: Base segura** | 1.1, 1.2, 1.3 · 2.1, 2.4, 2.6, 2.2, 2.3, 2.5 (2.7 se aprovada) · 7.1, 7.4, 7.2, 7.5 (7.3 se aprovada) | Repositório único, aprovação da Segurança encaminhada, nenhum resultado perdido sem aviso. Fazer 2.1 e 2.4 primeiro (maior risco: sabotagem de evento) |
| **Sprint 2: Criação e compliance** | 3.1, 3.2, 3.3 (3.4 e 3.5 se sobrar) · 4.1, 4.2, 4.3 (4.4 se sobrar) | Quiz de 20 perguntas criado em menos de 5 min por planilha. Presença comprovada com identificação no Excel. **Pré-requisito:** D-3.1 a D-3.6 e D-4.1 a D-4.5 decididas antes do planejamento |
| **Sprint 3: Engajamento** | 5.1, 5.2, 5.3, 5.4 · coluna "Tipo" na importação · 6.1, 6.2 (6.3 se sobrar) | Enquete e V/F usáveis ao vivo e na exportação. Telão com som e controle de mudo. **Pré-requisito:** áudios licenciados (D-6.1) |

**Observação de capacidade:** o PM estimou ~5,25 pessoa-semana para os 7 itens. Com as histórias opcionais (2.5, 2.7, 3.4, 3.5, 4.4, 6.3, 7.3), o total passa disso. Se a Sprint 1 atrasar, as primeiras a sair são 2.5, 2.7 e 7.3. Na Sprint 2, saem 3.4, 3.5 e 4.4.
