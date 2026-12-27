'use strict';
// Identidade 3.0: tokens da tabela 6.3, contrastes (mesma função usada no navegador), cores só por token,
// nada de opacity em texto do palco, nenhuma requisição a domínio externo e a fonte auto-hospedada.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { contrastRatio, blend, parseHex } = require('./contrast');
const { decodeWoff2, cmapCodepoints, featureTags, fvarAxes } = require('./tools/woff2');

const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const appCss = read('app.css');
const rootStart = appCss.indexOf(':root {');
const rootEnd = appCss.indexOf('\n}', rootStart) + 2;
const rootBlock = appCss.slice(rootStart, rootEnd);
const tokens = {};
for (const m of rootBlock.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tokens[m[1]] = m[2].trim();
// resolve var(--x) e devolve [r,g,b] de cores opacas
const val = name => { let v = tokens[name]; while (v && /^var\(/.test(v)) v = tokens[/var\((--[\w-]+)\)/.exec(v)[1]]; return v; };
const hex = name => { const v = val(name); assert.ok(parseHex(v), `${name} deveria ser uma cor hexadecimal (é ${v})`); return v; };
const rgba = name => { const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(val(name)); assert.ok(m, `${name} deveria ser rgba()`); return { rgb: [+m[1], +m[2], +m[3]], a: +m[4] }; };
const over = (name, bg) => { const { rgb, a } = rgba(name); return blend(rgb, a, parseHex(hex(bg))); };

test('H01: tokens com os valores exatos da tabela 6.3 do CX', () => {
  const expected = {
    // 5.3: área de trabalho no tema Céu do Hiroka Design System (design-system/tokens.json)
    '--color-primary': '#17324d', '--color-primary-hover': '#0f2438', '--color-primary-soft': '#e3f1fb', '--on-primary': '#ffffff',
    '--ink': '#17324d', '--ink-2': '#46627c', '--surface': '#ffffff', '--surface-2': '#f3f9fe', '--border': '#cfe2f1', '--border-input': '#6f8ca6',
    '--focus-ring': '#1f6fb2', '--hk-field': '#b9def5', '--hk-accent': '#ff6b3d',
    '--success': '#0b7f3e', '--success-ink': '#0a6b34', '--success-soft': '#dcf7e7',
    '--danger': '#c8303a', '--danger-ink': '#a8202a', '--danger-soft': '#fde3e4',
    '--warning': '#f5a524', '--warning-ink': '#3b2500', '--warning-soft': '#fff3d6', '--warning-soft-ink': '#8a5a00',
    // palco 3.1.0: branco e preto (escopo 3.1, decisão 3); --stage-ink-2 e --stage-surface: valores do Dev, a revisar pelo CX
    '--stage-bg': '#ffffff', '--stage-bg-2': '#ffffff', '--stage-ink': '#14142b', '--stage-ink-2': '#3f3f55',
    '--stage-surface': '#ececf2', '--stage-cta-bg': '#17324d', '--stage-cta-ink': '#ffffff', '--focus-ring-stage': '#1f6fb2', '--opt-border': '#5c5c75',
    '--opt-1': '#c8303a', '--opt-2': '#2f6fec', '--opt-3': '#e9a100', '--opt-4': '#0b7f3e', '--opt-5': '#8e4ec6', '--opt-6': '#c2501a',
    '--opt-ink': '#ffffff', '--opt-3-ink': '#14142b',
    '--rank-1': '#f5b301', '--rank-2': '#a9b4c2', '--rank-3': '#d08a4f', '--rank-ink': '#14142b',
    '--tv-caption': 'clamp(1.125rem, 2.8vh, 2.25rem)', '--tv-body': 'clamp(1.25rem, 3.4vh, 2.75rem)', '--tv-option': 'clamp(1.375rem, 4.2vh, 3.25rem)',
    '--tv-question': 'clamp(1.75rem, 5.8vh, 4.5rem)', '--tv-title': 'clamp(2rem, 7vh, 5.5rem)', '--tv-display': 'clamp(3rem, 13vh, 9rem)',
    '--space-1': '.25rem', '--space-8': '4rem', '--radius-sm': '10px', '--radius-md': '14px', '--radius-lg': '22px', '--radius-xl': '28px', '--radius-pill': '999px',
    '--tap-min': '44px', '--tap-min-mobile': '48px',
  };
  for (const [k, v] of Object.entries(expected)) assert.strictEqual(tokens[k], v, k);
  // compatibilidade: nomes antigos apontam para os novos
  for (const [old, neu] of Object.entries({ '--brand': '--color-primary', '--bad': '--danger', '--ok': '--success', '--o3': '--opt-3', '--muted': '--ink-2', '--line': '--border', '--bg': '--surface-2', '--card': '--surface' })) {
    assert.strictEqual(tokens[old], `var(${neu})`, old);
  }
});

test('H01/H02: contrastes da tabela 6.3 (texto ≥ 4,5:1, texto grande e componentes ≥ 3:1)', () => {
  const pairs = [
    // [texto, fundo, mínimo esperado (valor da tabela, arredondado para baixo)]
    ['--on-primary', '--color-primary', 13.1], ['--on-primary', '--color-primary-hover', 15.7], ['--color-primary', '--color-primary-soft', 11.4],
    ['--ink', '--surface', 13.1], ['--ink-2', '--surface', 6.37], ['--ink-2', '--surface-2', 6.0], ['--ink', '--surface-2', 12.3],
    ['--border-input', '--surface', 3.5], ['--ink', '--hk-field', 9.2], ['--qh-on-red-2', '--hk-field', 9.2], ['--ink', '--hk-accent', 4.6], ['--focus-ring', '--surface', 5.2],
    ['--on-primary', '--success', 5.10], ['--success-ink', '--success-soft', 5.84],
    ['--on-primary', '--danger', 5.33], ['--danger-ink', '--danger-soft', 5.95], ['--danger-ink', '--surface', 7.23],
    ['--warning-ink', '--warning', 7.09], ['--warning-soft-ink', '--warning-soft', 5.37],
    ['--stage-ink', '--stage-bg', 18.0], ['--stage-ink', '--stage-bg-2', 18.0],
    ['--stage-ink-2', '--stage-bg', 7], ['--stage-ink-2', '--stage-bg-2', 7], ['--focus-ring-stage', '--stage-bg', 3],
    ['--opt-ink', '--opt-1', 5.33], ['--opt-ink', '--opt-2', 4.56], ['--opt-3-ink', '--opt-3', 8.0], ['--opt-ink', '--opt-4', 5.10],
    ['--opt-ink', '--opt-5', 5.18], ['--opt-ink', '--opt-6', 4.71],
    ['--rank-ink', '--rank-1', 9.5], ['--rank-ink', '--rank-2', 8.4], ['--rank-ink', '--rank-3', 6.2],
    // complementos usados nesta versão
    ['--stage-cta-ink', '--stage-cta-bg', 13.1], ['--stage-alert', '--stage-bg', 4.5], ['--opt-border', '--stage-bg', 6.48],
    ['--bar-ink', '--bar-bg', 4.5], ['--bar-ink-2', '--bar-bg', 4.5], ['--danger-ink', '--danger-soft', 4.5],
  ];
  for (const [fg, bg, min] of pairs) {
    const r = contrastRatio(hex(fg), hex(bg));
    assert.ok(r >= min - 0.05 && r >= 3, `${fg} sobre ${bg}: ${r.toFixed(2)}:1 (esperado ≥ ${min})`);
  }
  // camadas translúcidas sobre o palco e sobre a barra de controles
  assert.ok(contrastRatio(hex('--stage-ink'), hex('--stage-surface')) >= 7, 'texto sobre --stage-surface');
  assert.ok(contrastRatio(hex('--stage-ink-2'), hex('--stage-surface')) >= 7, '--stage-ink-2 sobre --stage-surface');
  assert.ok(contrastRatio(hex('--bar-ink'), over('--bar-surface', '--bar-bg')) >= 4.5, 'botões da barra');
  assert.ok(contrastRatio(hex('--stage-ink'), over('--stage-overlay', '--stage-bg-2')) >= 4.5, 'sobreposição de pausa');
});

test('fórmula de contraste: valores conhecidos da WCAG', () => {
  assert.strictEqual(contrastRatio('#000000', '#ffffff'), 21);
  assert.strictEqual(contrastRatio('#fff', '#fff'), 1);
  assert.strictEqual(contrastRatio('777777', '#ffffff').toFixed(2), '4.48');
  assert.strictEqual(parseHex('#12345'), null);
});

// Arquivos do palco (telão, celular, prévia) + app.css fora do :root
// 4.1: live.js (conexão comum ao telão, ao modo simples e ao controle) é carregado pelo telão: entra na lista do palco.
// control.html/control.js e launch.html são área do apresentador (PT-03), com o escopo vermelho: não entram.
const STAGE_FILES = ['host.html', 'host.js', 'live.js', 'play.css', 'play-ui.js', 'play.html', 'preview.html'];
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\(/;
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('H07 (crit. 11) e DoD 13: nenhuma cor fixa fora do bloco :root de app.css', () => {
  const found = [];
  const check = (file, text) => text.split('\n').forEach((line, i) => {
    // "&#39;" e afins (escape de HTML) não são cores
    const l = line.replace(/&#\d+;/g, '');
    if (COLOR_RE.test(l)) found.push(`${file}:${i + 1}: ${line.trim()}`);
  });
  for (const f of STAGE_FILES) check(f, stripComments(read(f)));
  check('app.css (fora do :root)', stripComments(appCss.slice(0, rootStart) + appCss.slice(rootEnd)));
  assert.deepStrictEqual(found, []);
});

test('H07 e DoD 12: nenhum texto do palco com opacity (exceções listadas)', () => {
  const ALLOWED = [
    /\.hopt\.dim \{ opacity: \.35; \}/,              // PD-18: alternativas inativas na revelação (telão)
    /\.pv-opt\.dim \{ opacity: \.35; \}/,            // PD-18: alternativas inativas (celular)
    /:disabled \{ opacity: \.5; \}/,                 // botão desabilitado (isento)
    /\.chip button \{.*opacity: 0; \}/,              // "✕ Remover" invisível até hover/foco (não é texto esmaecido)
    /\.chip:hover button, \.chip button:focus-visible \{ opacity: 1; \}/,
  ];
  const bad = [];
  for (const f of STAGE_FILES) {
    stripComments(read(f)).split('\n').forEach((line, i) => {
      if (/opacity/.test(line) && !ALLOWED.some(re => re.test(line))) bad.push(`${f}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepStrictEqual(bad, []);
});

test('DoD 15: nenhuma referência a domínio externo nas páginas, estilos e scripts do navegador', () => {
  const files = ['admin.html', 'editor.html', 'host.html', 'play.html', 'preview.html', 'app.css', 'play.css', 'common.js', 'editor.js', 'host.js', 'play-ui.js', 'contrast.js', 'branding.js',
    'live.js', 'control.html', 'control.js', 'launch.html']; // 4.1
  const bad = [];
  for (const f of files) {
    stripComments(read(f)).split('\n').forEach((line, i) => {
      if (/(src|href)\s*=\s*["']?(https?:)?\/\/|url\(\s*["']?(https?:)?\/\/|@import|fetch\(\s*["'`]https?:/i.test(line)) bad.push(`${f}:${i + 1}`);
    });
  }
  assert.deepStrictEqual(bad, []);
});

test('H03: fonte woff2 ≤ 100 KB, variável 200–800, acentos do português, algarismos tabulares e licença OFL', () => {
  const file = path.join(__dirname, 'fonts', 'atkinson-next-var.woff2');
  const buf = fs.readFileSync(file);
  assert.ok(buf.length <= 100 * 1000, `fonte com ${buf.length} bytes`);
  const t = decodeWoff2(buf);
  assert.deepStrictEqual(fvarAxes(t.fvar).map(a => [a.tag, a.min, a.max]), [['wght', 200, 800]]);
  assert.ok(featureTags(t.GSUB).has('tnum'), 'a fonte tem algarismos tabulares (tnum)');
  const cps = cmapCodepoints(t.cmap);
  const missing = [...'Ação, coração, pé, você, à, ü, Ç ÁÀÂÃÉÊÍÓÔÕÚÜ áàâãéêíóôõú ªº°€0123456789'].filter(c => !cps.has(c.codePointAt(0)));
  assert.deepStrictEqual(missing, []);
  assert.match(read('fonts/OFL.txt'), /SIL OPEN FONT LICENSE Version 1\.1/);
  assert.match(appCss, /font-display: swap/);
  assert.match(appCss, /url\("\/fonts\/atkinson-next-var\.woff2"\)/);
});

// ---------- 3.1.0: palco branco e preto (H02), bordas (H03) e fontes da capa (H06)
test('H02 (crit. 5): palco padrão branco com texto #14142b, ≥ 7:1 para texto e superfícies, ≥ 4,5:1 no timer em alerta', () => {
  assert.strictEqual(hex('--stage-bg'), '#ffffff');
  assert.strictEqual(hex('--stage-ink'), '#14142b');
  for (const fg of ['--stage-ink', '--stage-ink-2']) {
    for (const bg of ['--stage-bg', '--stage-bg-2', '--stage-surface']) {
      const r = contrastRatio(hex(fg), hex(bg));
      assert.ok(r >= 7, `${fg} sobre ${bg}: ${r.toFixed(2)}:1`);
    }
  }
  assert.ok(contrastRatio(hex('--stage-alert'), hex('--stage-bg')) >= 4.5, 'timer nos últimos 5 s');
  assert.ok(contrastRatio(hex('--stage-cta-ink'), hex('--stage-cta-bg')) >= 4.5, 'botão Confirmar no celular');
  assert.ok(contrastRatio(hex('--stage-ink'), over('--stage-overlay', '--stage-bg')) >= 7, 'pausa');
  // o timer em alerta usa o token, no telão e no celular
  assert.match(read('host.html'), /\.htimer\.low \.arc \{ stroke: var\(--stage-alert\); \}/);
  assert.match(read('play.css'), /\.timer\.low \.arc \{ stroke: var\(--stage-alert\); \}/);
});

test('H02 (crit. 2): nenhum resquício do azul-noite nos tokens --stage-* e no palco', () => {
  for (const [k, v] of Object.entries(tokens)) {
    if (k.startsWith('--stage-')) assert.doesNotMatch(v, /#0f1535|#1d2a6b|#c9cdf2|#ffd166|rgba\(15,21,53/i, k);
  }
  for (const f of ['host.html', 'play.css', 'preview.html']) assert.doesNotMatch(read(f), /linear-gradient\(160deg/, f);
});

test('H03 (crit. 4): alternativas e blocos do pódio com borda 2 px #5c5c75; seleção/correta em --stage-ink; cores fixas', () => {
  assert.ok(contrastRatio(hex('--opt-border'), '#ffffff') >= 6.48 - 0.01);
  const host = read('host.html'), play = read('play.css');
  assert.match(host, /\.hopt \{ border: 2px solid var\(--opt-border\);/);
  assert.match(host, /\.pod \.blk \{ border: 2px solid var\(--opt-border\);/);
  assert.match(play, /\.pv-opt \{[^}]*border: 2px solid var\(--opt-border\);/);
  assert.match(host, /\.hopt\.right \{ outline: 6px solid var\(--stage-ink\);/);
  assert.match(play, /\.pv-opt\.sel \{ border-color: var\(--stage-ink\); outline: 3px solid var\(--stage-ink\);/);
  assert.match(play, /\.pv-opt\.right \{ border-color: var\(--stage-ink\); outline: 3px solid var\(--stage-ink\);/);
  // cores e textos das alternativas e do pódio iguais aos da 3.0.0 (o teste H01 confere os valores)
  assert.strictEqual(tokens['--opt-3'], '#e9a100');
  assert.strictEqual(tokens['--rank-2'], '#a9b4c2');
});

const NEW_FONTS = { montserrat: 'montserrat-latin-var.woff2', domine: 'domine-var.woff2', oswald: 'oswald-var.woff2' };
test('H06 (crit. 8): fontes da capa ≤ 90 KB cada e ≤ 250 KB somadas, acentos do português, licença OFL e @font-face local', () => {
  let total = 0;
  for (const [key, file] of Object.entries(NEW_FONTS)) {
    const buf = fs.readFileSync(path.join(__dirname, 'fonts', file));
    assert.ok(buf.length <= 90 * 1024, `${file}: ${buf.length} bytes`);
    total += buf.length;
    const t = decodeWoff2(buf);
    const cps = cmapCodepoints(t.cmap);
    const missing = [...'ãõçéêíóúàÂÊÔ Ação, coração, pé, você, à, ü, Ç ÁÀÂÃÉÊÍÓÔÕÚÜ áàâãéêíóôõú ªº°€0123456789“”‘’–—…'].filter(c => !cps.has(c.codePointAt(0)));
    assert.deepStrictEqual(missing, [], file);
    assert.ok(fvarAxes(t.fvar).some(a => a.tag === 'wght' && a.min <= 400 && a.max >= 700), `${file}: pesos 400 e 700`);
    assert.match(read(`fonts/OFL-${key}.txt`), /SIL OPEN FONT LICENSE Version 1\.1/);
    assert.match(appCss, new RegExp(`url\\("/fonts/${file.replace('.', '\\.')}"\\) format\\("woff2"\\)`));
  }
  assert.ok(total <= 250 * 1024, `total ${total} bytes`);
  // subconjunto só em fonte sem "Reserved Font Name" (o OFL proíbe o nome reservado em versão modificada)
  assert.doesNotMatch(read('fonts/OFL-montserrat.txt').split('\n')[0], /Reserved Font Name/i); // linha do copyright
  // a lista do normalizador e as @font-face batem
  const B = require('./branding');
  for (const k of Object.keys(B.FONTS).filter(k => k !== 'atkinson')) assert.match(appCss, new RegExp(`font-family: ${B.FONTS[k].css};`));
});

test('H06: só a fonte escolhida é usada no palco (por variável da capa); nenhuma página do palco cita as fontes novas', () => {
  for (const f of ['host.html', 'host.js', 'play.css', 'play-ui.js', 'play.html', 'preview.html']) {
    assert.doesNotMatch(read(f), /Montserrat|Domine|Oswald/, f);
  }
  assert.match(appCss, /font-family: var\(--client-font\), var\(--font-sans\)/);
  assert.match(appCss, /\.pv-card, \.mini-card \{ font-family: var\(--font-sans\); \}/); // cartão branco do celular fica na Atkinson
});
// ---------------- 3.2.0: logo novo (Conceito B, "Q de votos"), docs/backlog-v3.2.md
const PAGES_6 = ['manual.html', 'admin.html', 'editor.html', 'preview.html', 'stress.html', 'host.html', 'play.html', 'control.html', 'launch.html']; // + 4.1
const HEADER_PAGES = ['manual.html', 'admin.html', 'editor.html', 'preview.html', 'stress.html', 'control.html', 'launch.html']; // + 4.1 (controle e lançamento)
const LOGO_COLORS = { '--logo-1': '#3b3fd8', '--logo-2': '#c8303a', '--logo-3': '#e9a100', '--logo-4': '#8e4ec6', '--logo-ink': '#14142b' };
const logoLink = f => { const m = /<a class="logo" href="\/admin">([\s\S]*?)<\/a>/.exec(read(f)); assert.ok(m, `${f}: link .logo`); return m[1]; };
const textOf = html => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
// símbolo: viewBox 64, 4 fatias na ordem azul, vermelho, amarelo, roxo, mais a perna, cores só pelos tokens --logo-*
const assertMark = (svg, size, where) => {
  assert.match(svg, /aria-hidden="true"/, `${where}: aria-hidden`);
  assert.match(svg, /viewBox="0 0 64 64"/, where);
  assert.match(svg, new RegExp(`width="${size}" height="${size}"`), `${where}: ${size} px`);
  assert.doesNotMatch(svg, /<title|<text|var\(--opt-|--color-primary|prefers-color-scheme/, where);
  assert.deepStrictEqual([...svg.matchAll(/class="(m\d)"/g)].map(m => m[1]), ['m1', 'm2', 'm3', 'm4', 'm0'], `${where}: ordem das fatias e perna`);
  assert.match(svg, /rotate\(-90 28 28\)/, where);
};

test('L01: as 6 páginas têm o <link rel="icon"> do favicon SVG', () => {
  for (const f of PAGES_6) assert.match(read(f), /<head>[\s\S]*<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg">[\s\S]*<\/head>/, f);
});

test('5.3: favicon.svg é o ícone do Hiroka (colina que forma o h, com o sol), em path, sem URL externa nem fonte', () => {
  const svg = read('favicon.svg');
  assert.strictEqual(svg, read('design-system/assets/Icones/icone-ceu.svg'), 'o mesmo arquivo do design system');
  assert.match(svg, /viewBox="0 0 512 512"/);
  assert.match(svg, /aria-label="Hiroka"/);
  for (const c of ['#b9def5', '#17324d', '#ff6b3d']) assert.ok(svg.includes(c), c); // field, colina e sol
  assert.doesNotMatch(svg, /url\((?!#)|href=|@import|@font-face|font-family|<text/);
  assert.strictEqual(read('simbolo.svg'), read('design-system/assets/Logos/simbolo-ceu.svg'), 'símbolo do logo escrito');
});

test('L02/K02 (5.3): header das telas com o símbolo + "hiroka" + "eventos" (Outfit 600 e 300, minúsculas)', () => {
  for (const f of HEADER_PAGES) {
    assert.doesNotMatch(read(f), /class="dot"|logo-mark/, f);
    const inner = logoLink(f);
    assert.doesNotMatch(inner, /<svg/, f);
    assert.match(inner, /<span class="wm" aria-hidden="true"><img class="wm-seal" src="\/simbolo\.svg" alt="" width="36" height="38"><span class="wm-hiro">hiroka<\/span><span class="wm-zilla">eventos<\/span><\/span>/, f);
    assert.doesNotMatch(inner, /®|™|wm-ao|wm-uiz|wm-ka|wm-q/, f);
  }
  assert.doesNotMatch(appCss, /\.wm-ao|\.wm-uiz|\.logo-mark|\.wm-ka|\.wm-q/, 'classes antigas deixaram de existir');
  assert.doesNotMatch(appCss, /\.logo \.dot/);
  for (const [k, v] of Object.entries(LOGO_COLORS)) assert.strictEqual(tokens[k], v, k);
  assert.match(appCss, /\.logo \.wm \{[^}]*font-family: "Outfit", var\(--font-sans\);[^}]*\}/);
  assert.match(appCss, /\.logo \.wm-hiro \{[^}]*font-weight: 600;[^}]*color: var\(--ink\);[^}]*\}/);
  assert.match(appCss, /\.logo \.wm-zilla \{[^}]*font-weight: 300;[^}]*color: var\(--ink-2\);[^}]*\}/);
  assert.match(appCss, /\.logo \{[^}]*font-size: 1\.5rem;[^}]*\}/);
  for (const m of appCss.matchAll(/\.logo[^{]*\{[^}]*\}/g)) assert.doesNotMatch(m[0], /text-transform/);
});

// nome acessível: texto do link sem o que está em aria-hidden (símbolo e wordmark visível)
const accName = html => textOf(html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<span class="wm" aria-hidden="true">[\s\S]*<\/span>/, ''));
test('L03/K02: link do logo com nome acessível "Hiroka Eventos", sem aria-label, wordmark aria-hidden e 44 px de toque', () => {
  for (const f of HEADER_PAGES) {
    assert.strictEqual(accName(logoLink(f)), 'Hiroka Eventos', f);
    assert.match(logoLink(f), /<span class="sr-only">Hiroka Eventos<\/span>/, f);
    assert.doesNotMatch(read(f), /<a class="logo"[^>]*aria-label/, f);
    assert.match(logoLink(f), /<span class="wm" aria-hidden="true">/, f);
  }
  assert.match(appCss, /\.logo \{[^}]*min-height: var\(--tap-min\);[^}]*\}/);
});

test('L04: barra do topo pode ir para a segunda linha e itens não quebram', () => {
  assert.match(appCss, /\.topbar \.inner \{[^}]*flex-wrap: wrap;[^}]*\}/);
  assert.match(appCss, /\.logo \{[^}]*white-space: nowrap;[^}]*\}/);
  assert.match(appCss, /\.badge \{[^}]*white-space: nowrap;[^}]*\}/);
});

test('L05 (5.3): tela de código do celular mostra o logo "hiroka eventos" acima de "Entrar no quiz"; nenhuma outra tela do celular/telão', () => {
  const play = read('play.html');
  const code = /function screenCode\(err\) \{([\s\S]*?)\n\}/.exec(play)[1];
  assert.match(code, /<div class="logo pv-brand"><span class="sr-only">Hiroka Eventos<\/span><span class="wm" aria-hidden="true"><img class="wm-seal" src="\/simbolo\.svg" alt="" width="36" height="38"><span class="wm-hiro">hiroka<\/span><span class="wm-zilla">eventos<\/span><\/span><\/div>/);
  assert.ok(code.indexOf('class="wm"') < code.indexOf('<h1>Entrar no quiz</h1>'), 'wordmark acima do título');
  assert.doesNotMatch(play, /logo-mark|<svg/, 'sem símbolo Q');
  assert.strictEqual((play.match(/class="wm"/g) || []).length, 1, 'play.html');
  for (const f of ['play-ui.js', 'host.html', 'host.js', 'branding.js']) assert.doesNotMatch(read(f), /logo-mark|class="wm/, f);
});

// ---------------- 4.0.0 "identidade vermelha" (docs/backlog-v4.md, K01 a K10)
// 5.3: os nomes --qh-* ficaram; os valores são o primary do Hiroka (azul-noite) e o texto de apoio sobre o field
const QH = { '--qh-red': '#17324d', '--qh-red-hover': '#0f2438', '--qh-red-soft': '#e3f1fb', '--qh-on-red': '#ffffff', '--qh-on-red-2': '#17324d' };
const QH_TOKEN_RE = /--qh-/;

test('K01 (5.3): títulos das abas e favicon com o nome Hiroka Eventos; celular continua "Participar do quiz"', () => {
  const titles = {
    'admin.html': 'Hiroka Eventos · Administração', 'editor.html': 'Editar quiz · Hiroka Eventos', 'host.html': 'Apresentação · Hiroka Eventos',
    'preview.html': 'Pré-visualização · Hiroka Eventos', 'stress.html': 'Teste de carga · Hiroka Eventos', 'play.html': 'Participar do quiz',
  };
  for (const [f, t] of Object.entries(titles)) assert.strictEqual((/<title>([^<]*)<\/title>/.exec(read(f)) || [])[1], t, f);
  assert.match(read('favicon.svg'), /aria-label="Hiroka"/);
  assert.match(read('admin.html'), /textContent = `Hiroka Eventos \$\{v\.version\}`/, 'rodapé do /admin');
  assert.match(read('server.js'), /`Hiroka Eventos \$\{APP_VERSION\} rodando em/, 'log de inicialização');
  assert.match(read('server.js'), /res\.attachment\('modelo-quizhiro\.xlsx'\)/);
  for (const f of ['export.js', 'sheet.js']) assert.match(read(f), /wb\.creator = 'Hiroka Eventos';/, f);
  assert.match(read('sheet.js'), /crie o quiz no Hiroka Eventos/);
  const pkg = require('./package.json');
  assert.strictEqual(pkg.name, 'quiz-ao-vivo', 'nome técnico do pacote não muda (PK-04)');
  assert.match(pkg.description, /^Hiroka Eventos/);
  assert.match(read('README.md'), /^# Hiroka Eventos\n/);
  assert.match(read('README.md'), /modelo-quizhiro\.xlsx/);
  // backup continua compatível (PK-04)
  assert.match(read('admin.html'), /app: 'quiz-ao-vivo'/);
});

test('K01: nenhum "Quiz ao Vivo" nos arquivos do produto (fora as exceções da PK-04/PK-07)', () => {
  const files = fs.readdirSync(__dirname).filter(f => /\.(html|js|css|json|md|svg)$|^Dockerfile$/.test(f) && !/\.test\.js$|^package-lock\.json$/.test(f));
  files.push(...fs.readdirSync(path.join(__dirname, 'tools')).map(f => 'tools/' + f).filter(f => /\.js$/.test(f)));
  const bad = [];
  for (const f of files) {
    read(f).split('\n').forEach((line, i) => {
      if (!/quiz ao vivo/i.test(line)) return;
      if (f === 'admin.html' && /quando um quiz ao vivo é encerrado/.test(line)) return; // frase descritiva (PK-07)
      if (f === 'README.md' && /se chamava "Quiz ao Vivo"/.test(line)) return;       // menção histórica
      bad.push(`${f}:${i + 1}: ${line.trim().slice(0, 80)}`);
    });
  }
  assert.deepStrictEqual(bad, []);
});

test('K03 (5.3): tokens da marca no :root com os valores do Hiroka; perigo e alternativas não mudam', () => {
  for (const [k, v] of Object.entries(QH)) assert.strictEqual(tokens[k], v, k);
  assert.strictEqual(tokens['--danger-ink'], '#a8202a', 'perigo reaproveita --danger-ink');
  assert.strictEqual(tokens['--color-primary'], '#17324d');
  assert.strictEqual(tokens['--focus-ring'], '#1f6fb2');
  assert.strictEqual(tokens['--opt-1'], '#c8303a');
  assert.strictEqual(tokens['--logo-2'], '#c8303a');
  // o vermelho da marca não é alternativa nem logo
  for (const [k, v] of Object.entries(tokens)) if (/^--(opt|logo|stage|rank)-/.test(k)) assert.notStrictEqual(v.toLowerCase(), '#c8102e', k);
});

test('K03: escopo da área do apresentador só em admin.html e editor.html; palco não cita os tokens novos', () => {
  for (const f of ['admin.html', 'editor.html', 'launch.html']) assert.match(read(f), /<body class="presenter-area">/, f);
  assert.match(read('control.html'), /<body class="presenter-area ctl-page">/, 'controle: área do apresentador (4.1, PT-03)');
  for (const f of ['host.html', 'play.html', 'preview.html', 'stress.html']) assert.doesNotMatch(read(f), /presenter-area/, f);
  for (const f of STAGE_FILES) assert.doesNotMatch(read(f), QH_TOKEN_RE, `${f} não pode citar os tokens --qh-*`);
  const scope = /body\.presenter-area \{([^}]*)\}/.exec(appCss);
  assert.ok(scope, 'bloco de escopo body.presenter-area');
  for (const [k, v] of [['--color-primary', '--qh-red'], ['--color-primary-hover', '--qh-red-hover'], ['--color-primary-soft', '--qh-red-soft'], ['--focus-ring', '--qh-red'], ['--brand', '--qh-red']]) {
    assert.match(scope[1], new RegExp(`${k}: var\\(${k === '--brand' ? '--qh-red' : v}\\);`), k);
  }
  // fora do escopo, os tokens novos só aparecem no logo positivo e em regras .presenter-area (nunca em regra global do palco)
  const outside = stripComments(appCss.slice(0, rootStart) + appCss.slice(rootEnd));
  for (const rule of outside.match(/[^{}]+\{[^}]*--qh-[^}]*\}/g) || []) {
    const sel = rule.split('{')[0].trim();
    assert.ok(/presenter-area/.test(sel) || sel === '.logo .wm-zilla', `regra com --qh-* fora do escopo: ${sel}`);
  }
});

test('K03 (PK-03): miniatura do celular no editor usa o botão do palco, não o vermelho', () => {
  assert.match(appCss, /\.mini-btn \{[^}]*background: var\(--stage-cta-bg\);[^}]*color: var\(--stage-cta-ink\);/);
});

test('K04 (5.3): cabeçalho na área de cor da marca (field), anel de foco duplo, selos neutros e capa padrão clara', () => {
  assert.match(appCss, /\.presenter-area \.topbar \{[^}]*background: var\(--hk-field\);/);
  assert.match(appCss, /\.presenter-area \.topbar \.logo \.wm-hiro \{ color: var\(--ink\); \}/);
  assert.match(appCss, /\.presenter-area \.topbar \.logo \.wm-zilla \{ color: var\(--qh-on-red-2\); \}/);
  assert.match(appCss, /body\.presenter-area :focus-visible \{ outline: 2px solid var\(--focus-ring\); outline-offset: 2px; box-shadow: 0 0 0 2px var\(--surface\); \}/);
  assert.match(appCss, /\.presenter-area \.badge:not\(\.ok\):not\(\.warn\):not\(\.bad\) \{ background: var\(--surface-2\); color: var\(--ink-2\); \}/);
  assert.match(appCss, /\.quiz-card \.cover \{[^}]*background: linear-gradient\(135deg, var\(--surface-2\), var\(--surface\)\);/);
  assert.doesNotMatch(appCss, /var\(--color-primary\), var\(--opt-2\)/, 'sem o degradê azul da 3.3');
});

test('K05: diálogos de perigo abrem com foco em "Cancelar", alertdialog, Esc fecha e o botão tem ícone + verbo', () => {
  const common = read('common.js');
  assert.match(common, /role="\$\{alert \? 'alertdialog' : 'dialog'\}" aria-modal="true"/);
  assert.match(common, /e\.key === 'Escape'/);
  assert.match(common, /opener\.focus\(\)/, 'o foco volta para quem abriu');
  assert.match(common, /m\.bg\.querySelector\(danger \? '\[data-r="0"\]' : '\[data-r="1"\]'\)\.focus\(\)/, 'confirmDialog: Cancelar com perigo');
  assert.match(common, /class="danger-solid"><span aria-hidden="true">\$\{esc\(opts\.icon \|\| '🗑'\)\}<\/span>/);
  assert.match(common, /danger-solid"><span aria-hidden="true">🗑<\/span> Excluir selecionados/);
  assert.doesNotMatch(common, /style="background:var\(--danger\)/, 'o sólido de perigo vem da classe .danger-solid');
  // todas as chamadas de perigo usam "verbo + objeto" (nunca "OK", "Confirmar" ou só o verbo)
  const calls = ['admin.html', 'editor.js', 'host.js', 'control.js', 'live.js'].flatMap(f => [...read(f).matchAll(/confirmDialog\((?:(?!confirmDialog\()[\s\S]){0,400}?'([^']+)', true[,)]/g)].map(m => [f, m[1]]));
  assert.ok(calls.length >= 7, `chamadas de perigo encontradas: ${calls.length}`);
  for (const [f, label] of calls) {
    assert.ok(label && /^\S+ \S+/.test(label) && !/^(OK|Confirmar)$/.test(label), `${f}: botão "${label}"`);
  }
  for (const v of ['Excluir quiz', 'Excluir resultado', 'Descartar cópia']) assert.ok(read('admin.html').includes(`'${v}', true`), v);
  assert.ok(read('editor.js').includes("'Excluir pergunta', true"));
  // 4.1: o modo simples (host.js) e o controle (control.js) pedem confirmação; "Reiniciar sessão" fica em live.js (comum aos dois)
  for (const f of ['host.js', 'control.js']) for (const v of ['Encerrar quiz', 'Remover participante']) assert.ok(read(f).includes(`'${v}', true`), `${f}: ${v}`);
  assert.ok(read('live.js').includes("'Reiniciar sessão', true"), 'Reiniciar sessão');
  // texto da CX para "Excluir quiz"
  assert.match(read('admin.html'), /`As \$\{n\} perguntas e a aparência serão apagadas`/);
  assert.match(read('admin.html'), /\$\{what\} deste navegador\. Não dá para desfazer\. Os resultados já salvos continuam em Resultados\./);
  assert.match(read('admin.html'), /title: `Excluir "\$\{q\.title \|\| 'Sem título'\}"\?`/);
  // sólido de perigo: --danger-solid (na área do apresentador = #a8202a; no telão continua --danger, DK-02)
  assert.match(appCss, /\.danger-solid \{ background: var\(--danger-solid\);/);
  assert.strictEqual(tokens['--danger-solid'], 'var(--danger)');
  assert.match(/body\.presenter-area \{([^}]*)\}/.exec(appCss)[1], /--danger-solid: var\(--danger-ink\);/);
});

test('K06: cartão do quiz com "▶ Abrir sala", "Editar" e menu "⋯" (Pré-visualizar, Duplicar, separador, Excluir quiz…)', () => {
  const admin = read('admin.html');
  assert.match(admin, />▶ Abrir sala<\/button>/);
  assert.match(admin, /data-menu aria-haspopup="menu" aria-expanded="false" aria-controls="qm-\$\{esc\(q\.id\)\}" aria-label="Mais ações de \$\{esc\(q\.title \|\| 'Sem título'\)\}">⋯<\/button>/);
  const menu = /<div class="qmenu hidden" role="menu"[\s\S]*?<\/div>/.exec(admin)[0];
  const order = ['👁</span> Pré-visualizar', '⧉</span> Duplicar', '<hr>', 'class="menu-danger" data-act="del"><span aria-hidden="true">🗑</span> Excluir quiz…'];
  let at = -1;
  for (const o of order) { const i = menu.indexOf(o); assert.ok(i > at, `ordem do menu: ${o}`); at = i; }
  assert.strictEqual((menu.match(/role="menuitem"/g) || []).length, 3);
  // teclado: setas, Home/End, Esc devolve o foco ao "⋯", Tab e clique fora fecham
  for (const k of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape', 'Tab']) assert.ok(admin.includes(`e.key === '${k}'`), k);
  assert.match(appCss, /\.qmenu \[role="menuitem"\] \{[^}]*min-height: var\(--tap-min\);/);
  // aparência do perigo fora do diálogo: texto/contorno --danger-ink, nunca fundo sólido nem o vermelho da marca
  assert.match(appCss, /\.qmenu \.menu-danger \{ color: var\(--danger-ink\); \}/);
  assert.match(appCss, /\.danger-outline \{ background: var\(--surface\); border-color: var\(--danger-ink\); color: var\(--danger-ink\); \}/);
  for (const rule of appCss.match(/[^{}]*(danger-outline|menu-danger)[^{]*\{[^}]*\}/g)) assert.doesNotMatch(rule, /--qh-red|--color-primary|--danger-solid/, rule);
  // demais ações destrutivas: contorno + 🗑 + verbo; remover imagem/alternativa é neutro
  assert.match(admin, /class="small danger-outline" data-del-result=[^>]*><span aria-hidden="true">🗑<\/span> Excluir<\/button>/);
  assert.match(admin, /class="small danger-outline" data-discard=[^>]*><span aria-hidden="true">🗑<\/span> Descartar<\/button>/);
  const ed = read('editor.js');
  assert.match(ed, /class="small danger-outline" data-a="del" aria-label="Excluir pergunta \$\{i \+ 1\}"><span aria-hidden="true">🗑<\/span> Excluir<\/button>/);
  assert.match(ed, /class="icon ghost small opt-rm" data-rmopt="\$\{j\}" title="Remover alternativa \$\{LETTERS\[j\]\}" aria-label="Remover alternativa \$\{LETTERS\[j\]\}"/);
  for (const [f, t] of [['admin.html', admin], ['editor.js', ed]]) assert.doesNotMatch(t, /ghost danger/, `${f}: sem "ghost danger"`);
  assert.match(appCss, /\.opt-rm \{ color: var\(--ink-2\); \}/);
});

test('K07: pendência em âmbar com ⚠ (cartão, editor, sala sem perguntas e aviso de contraste)', () => {
  const admin = read('admin.html'), ed = read('editor.js');
  assert.match(admin, /<span class="badge warn"[^>]*>⚠ Incompleto: \$\{errors\.length\} pendência/);
  assert.match(admin, /<span class="badge warn">⚠ Sem perguntas<\/span>/);
  assert.match(ed, /<summary class="badge warn"[^>]*>⚠ \$\{errors\.length\} pendência/);
  assert.match(ed, /<span class="badge ok">✓ Pronto para iniciar<\/span>/);
  // 4.2 (C01): o aviso de contraste virou pendência que bloqueia, em âmbar com ⚠ e "Usar cor sugerida"
  assert.match(ed, /<div class="badge warn brand-note"><span aria-hidden="true">⚠<\/span> \$\{esc\(err\)\}/);
  assert.match(ed, /Usar cor sugerida/);
  assert.match(appCss, /\.errors \{ background: var\(--warning-soft\); border: 1px solid var\(--warning\); color: var\(--warning-soft-ink\);/);
});

test('K08: erro de sistema com faixa (ícone, título e saída), toast de erro e login com ⛔', () => {
  const ed = read('editor.js'), admin = read('admin.html');
  assert.match(read('editor.html'), /<div id="saveError" role="alert"><\/div>/);
  assert.match(ed, /<p class="sys-error-title"><span aria-hidden="true">⛔<\/span> Não foi possível salvar<\/p>/);
  assert.match(ed, /data-retry-save>Tentar de novo<\/button>/);
  assert.doesNotMatch(ed, /setStatus\('Erro ao salvar'\)/);
  assert.match(appCss, /\.sys-error \{[^}]*border-left: 6px solid var\(--danger-ink\);/);
  assert.match(appCss, /\.presenter-area #toast\.bad \{ background: var\(--danger-ink\); \}/);
  assert.match(appCss, /\.presenter-area #toast\.bad::before \{ content: "⛔ "; \}/);
  assert.match(appCss, /^#toast\.bad \{ background: var\(--danger\); \}/m, 'toast do telão continua como na 3.3.1');
  assert.match(admin, /\$\('#loginErr'\)\.textContent = '⛔ ' \+ err\.message;/);
  assert.match(admin, /id="loginErr" class="small" role="alert" style="color:var\(--danger-ink\)/);
  assert.match(appCss, /\.import-panel\.is-error \{[^}]*border-left: 6px solid var\(--danger-ink\);/);
  assert.strictEqual((admin.match(/<span aria-hidden="true">⛔<\/span>/g) || []).length, 3, 'painel de importação com ⛔ (DK-04)');
  assert.match(admin, /data-import-again="\$\{esc\(st\.code\)\}">Importar de novo<\/button>/);
});

test('K09: contrastes da tabela da CX §D (WCAG 2.1 AA), com contrast.js', () => {
  const rows = [
    // [texto, fundo, mínimo (valor da tabela, arredondado para baixo), uso]
    [QH['--qh-on-red'], QH['--qh-red'], 13.1, 'botão principal'],
    [QH['--qh-on-red'], QH['--qh-red-hover'], 15.7, 'hover/pressionado'],
    [QH['--qh-red'], hex('--surface'), 13.1, 'links no branco'],
    [QH['--qh-red'], hex('--surface-2'), 12.3, 'número da pergunta, barra inferior'],
    [QH['--qh-red'], QH['--qh-red-soft'], 11.4, 'seleção'],
    [hex('--ink'), QH['--qh-red-soft'], 11.4, 'texto sobre a marca suave'],
    [QH['--qh-on-red-2'], hex('--hk-field'), 9.2, '"eventos" e texto de apoio no cabeçalho'],
    [hex('--ink'), hex('--hk-field'), 9.2, 'texto do cabeçalho'],
    [hex('--danger-ink'), hex('--surface'), 7.22, 'perigo fora do diálogo, erro'],
    [hex('--on-primary'), hex('--danger-ink'), 7.22, 'botão do diálogo de perigo, toast de erro'],
    [hex('--danger-ink'), hex('--danger-soft'), 4.5, 'aviso de contraste muito baixo'],
    [hex('--warning-soft-ink'), hex('--warning-soft'), 4.5, 'pendência'],
    [hex('--ink-2'), hex('--surface-2'), 4.5, 'selos neutros'],
  ];
  for (const [fg, bg, min, uso] of rows) {
    const r = contrastRatio(fg, bg);
    assert.ok(r >= min && r >= 4.5, `${uso}: ${fg} sobre ${bg} = ${r.toFixed(2)}:1 (mínimo ${min})`);
  }
  // anel de foco duplo: vermelho contra o branco e branco contra o vermelho (componente gráfico ≥ 3:1)
  assert.ok(contrastRatio(QH['--qh-red'], hex('--surface')) >= 3);
  assert.ok(contrastRatio(hex('--surface'), QH['--qh-red']) >= 3);
});

// ---------------- ressalvas da QA da 4.0 (docs/qa-v4.0.md)
test('QA 4.0 D1: tabelas do /admin rolam dentro do cartão (a página não rola para o lado em 360 px)', () => {
  const admin = read('admin.html');
  assert.strictEqual((admin.match(/<div class="card table-wrap"><table class="list">/g) || []).length, 2);
  assert.doesNotMatch(admin, /<div class="card"><table class="list">/);
  assert.match(appCss, /\.table-wrap \{ overflow-x: auto;/);
});

test('QA 4.0 D2: diálogos modais prendem o foco (Tab e Shift+Tab circulam dentro do diálogo)', () => {
  const common = read('common.js');
  assert.match(common, /if \(e\.key !== 'Tab'\) return;/);
  assert.match(common, /if \(e\.shiftKey && \(document\.activeElement === first \|\| !inside\)\) \{ e\.preventDefault\(\); last\.focus\(\); \}/);
  assert.match(common, /else if \(!e\.shiftKey && \(document\.activeElement === last \|\| !inside\)\) \{ e\.preventDefault\(\); first\.focus\(\); \}/);
});

test('QA 4.0 D4/D5: faixa de erro sempre visível na barra inferior, foco volta após "Tentar de novo" e sem rejeição solta', () => {
  const html = read('editor.html'), ed = read('editor.js');
  assert.match(html, /<div class="savebar">[\s\S]*<div id="saveError" role="alert"><\/div>[\s\S]*<div class="inner">/);
  assert.match(html, /<span id="saveStatus" class="muted small" tabindex="-1"><\/span>/);
  assert.match(ed, /focusBeforeError && focusBeforeError\.isConnected \? focusBeforeError : \$\('#saveStatus'\)/);
  assert.doesNotMatch(ed, /setTimeout\(save,/);
  // toda chamada de save() trata a falha (await dentro de try, .catch, ou .then(...).catch)
  for (const m of ed.matchAll(/(?<!function |await )save\(\)(.{0,60})/g)) assert.match(m[1], /\.catch\(|\.then\(.*/, `save() sem tratamento: ${m[0]}`);
});

test('QA 4.0 D6: "Reiniciar sem salvar" (modo simples e controle, em live.js desde a 4.1) com ícone, como os demais botões de perigo', () => {
  assert.match(read('live.js'), /\{ value: 'nosave', label: 'Reiniciar sem salvar', danger: true, icon: '↻' \}/);
  assert.match(read('common.js'), /\$\{c\.icon \? `<span aria-hidden="true">\$\{esc\(c\.icon\)\}<\/span> ` : ''\}/);
});

test('5.3.1: Sessões ao vivo mostram todo status do evento em português (nada de "break" ou "cloud")', () => {
  const { EVENT_PHASES } = require('./event');
  const m = /const PHASES = (\{[^}]*\});/.exec(read('admin.html'));
  const phases = Function(`return ${m[1]}`)();
  for (const p of EVENT_PHASES) assert.ok(phases[p] && phases[p] !== p, p);
  assert.strictEqual(phases.break, 'Intervalo');
});
