# Hiroka

Hiroka junta Hiro e Oka, de Okada. Oka (岡) é colina, e o símbolo é isso: a colina forma a letra h, com o sol no canto. Este sistema dá a mesma cara aos projetos próprios da Hiroka, em sites, aplicativos e extensões do Chrome.

## Nome

- A empresa é **Hiroka**. Cada produto é **Hiroka + o que faz**: Hiroka Eventos, Hiroka Quiz.
- No logo, tudo em minúsculas: `hiroka` em peso 600 e o produto em peso 300.
- No meio de um texto, escreva com maiúscula: Hiroka Eventos.

## Como escrever

Tom curto, direto e gentil. Frases com maiúscula só no começo.

- Botão diz a ação: “Enviar convites”, não “OK”.
- Erro diz como resolver: “Não deu para salvar. Confira a internet e tente de novo.”
- Tela vazia convida: “Crie o primeiro e ele aparece nesta tela.”
- Fale com “você”. Evite termos técnicos e emoji.

## Cores

Há dois temas. **Céu** é o claro e o padrão. **Noite** é o escuro, ligado com `data-theme="noite"` no `<html>`.

- `bg` é o fundo e `surface` são os cartões. `field` é a área de cor da marca.
- `ink` é o texto e `ink-muted` é o apoio.
- `accent` é o sol: um destaque por tela, nunca como cor de texto.
- Cada produto pode ter seu destaque: `accent-eventos`, `accent-quiz`, com texto em `on-product`. O resto não muda, e é isso que mantém a família.

## Tipografia

Só **Outfit**, com o arquivo incluído para funcionar também dentro de extensões. Títulos em 600, frase de apoio em 300, texto em 400, botões em 500. Um `display` por tela. Texto nunca menor que 14px.

## Forma e espaço

- Formas redondas: botões em `radius-full`, cartões em `radius-lg`, campos em `radius-md`.
- Sem sombra e sem degradê. O que separa é a cor do fundo.
- `space-4` entre elementos, `space-6` dentro de cartões, `space-8` entre blocos.
- Controles com `control-height`. `control-height-sm` só em popup de extensão.

## Logo e mascote

- Use os arquivos em `assets/Logos`. No tema Céu, os que terminam em `-ceu`; no Noite, os `-noite`.
- Deixe em volta do logo um espaço livre do tamanho do sol. Símbolo com no mínimo 16px de altura.
- Não gire, não contorne e não troque a cor do sol fora das versões prontas.
- A **colina que sonha** é a mascote: telas vazias, carregamento e boas-vindas. Ela não substitui o logo.

## Ícones

Traço de 2px, pontas redondas, área de 24px e a cor do texto ao lado. Ícone sozinho precisa de `aria-label`.

## Onde não usar

Projetos de clientes ou da empresa onde a pessoa trabalha seguem a marca deles.
