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
    '--color-primary': '#3b3fd8', '--color-primary-hover': '#2f32b0', '--color-primary-soft': '#e8e9fc', '--on-primary': '#ffffff',
    '--ink': '#14142b', '--ink-2': '#5c5c75', '--surface': '#ffffff', '--surface-2': '#f4f4f8', '--border': '#dcdce6', '--border-input': '#8a8aa3',
    '--success': '#0b7f3e', '--success-ink': '#0a6b34', '--success-soft': '#dcf7e7',
    '--danger': '#c8303a', '--danger-ink': '#a8202a', '--danger-soft': '#fde3e4',
    '--warning': '#f5a524', '--warning-ink': '#3b2500', '--warning-soft': '#fff3d6', '--warning-soft-ink': '#8a5a00',
    // palco 3.1.0: branco e preto (escopo 3.1, decisão 3); --stage-ink-2 e --stage-surface: valores do Dev, a revisar pelo CX
    '--stage-bg': '#ffffff', '--stage-bg-2': '#ffffff', '--stage-ink': '#14142b', '--stage-ink-2': '#3f3f55',
    '--stage-surface': '#ececf2', '--stage-cta-bg': '#3b3fd8', '--stage-cta-ink': '#ffffff', '--focus-ring-stage': '#3b3fd8', '--opt-border': '#5c5c75',
    '--opt-1': '#c8303a', '--opt-2': '#2f6fec', '--opt-3': '#e9a100', '--opt-4': '#0b7f3e', '--opt-5': '#8e4ec6', '--opt-6': '#c2501a',
    '--opt-ink': '#ffffff', '--opt-3-ink': '#14142b',
    '--rank-1': '#f5b301', '--rank-2': '#a9b4c2', '--rank-3': '#d08a4f', '--rank-ink': '#14142b',
    '--tv-caption': 'clamp(1.125rem, 2.8vh, 2.25rem)', '--tv-body': 'clamp(1.25rem, 3.4vh, 2.75rem)', '--tv-option': 'clamp(1.375rem, 4.2vh, 3.25rem)',
    '--tv-question': 'clamp(1.75rem, 5.8vh, 4.5rem)', '--tv-title': 'clamp(2rem, 7vh, 5.5rem)', '--tv-display': 'clamp(3rem, 13vh, 9rem)',
    '--space-1': '.25rem', '--space-8': '4rem', '--radius-sm': '8px', '--radius-md': '12px', '--radius-lg': '16px', '--radius-xl': '24px', '--radius-pill': '999px',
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
    ['--on-primary', '--color-primary', 7.27], ['--on-primary', '--color-primary-hover', 9.5], ['--color-primary', '--color-primary-soft', 6.06],
    ['--ink', '--surface', 18.0], ['--ink-2', '--surface', 6.48], ['--ink-2', '--surface-2', 5.90], ['--ink', '--surface-2', 16.4],
    ['--border-input', '--surface', 3.36],
    ['--on-primary', '--success', 5.10], ['--success-ink', '--success-soft', 5.84],
    ['--on-primary', '--danger', 5.33], ['--danger-ink', '--danger-soft', 5.95], ['--danger-ink', '--surface', 7.23],
    ['--warning-ink', '--warning', 7.09], ['--warning-soft-ink', '--warning-soft', 5.37],
    ['--stage-ink', '--stage-bg', 18.0], ['--stage-ink', '--stage-bg-2', 18.0],
    ['--stage-ink-2', '--stage-bg', 7], ['--stage-ink-2', '--stage-bg-2', 7], ['--focus-ring-stage', '--stage-bg', 3],
    ['--opt-ink', '--opt-1', 5.33], ['--opt-ink', '--opt-2', 4.56], ['--opt-3-ink', '--opt-3', 8.0], ['--opt-ink', '--opt-4', 5.10],
    ['--opt-ink', '--opt-5', 5.18], ['--opt-ink', '--opt-6', 4.71],
    ['--rank-ink', '--rank-1', 9.5], ['--rank-ink', '--rank-2', 8.4], ['--rank-ink', '--rank-3', 6.2],
    // complementos usados nesta versão
    ['--stage-cta-ink', '--stage-cta-bg', 7.27], ['--stage-alert', '--stage-bg', 4.5], ['--opt-border', '--stage-bg', 6.48],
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
const STAGE_FILES = ['host.html', 'host.js', 'play.css', 'play-ui.js', 'play.html', 'preview.html'];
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
  const files = ['admin.html', 'editor.html', 'host.html', 'play.html', 'preview.html', 'app.css', 'play.css', 'common.js', 'editor.js', 'host.js', 'play-ui.js', 'contrast.js', 'branding.js'];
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
const PAGES_6 = ['admin.html', 'editor.html', 'preview.html', 'stress.html', 'host.html', 'play.html'];
const HEADER_PAGES = ['admin.html', 'editor.html', 'preview.html', 'stress.html'];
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

test('L01: favicon.svg é o ícone do Conceito B, com troca de cor em aba escura e sem URL externa nem fonte', () => {
  const svg = read('favicon.svg');
  assert.match(svg, /viewBox="0 0 64 64"/);
  for (const c of ['#3b3fd8', '#c8303a', '#e9a100', '#8e4ec6', '#14142b']) assert.ok(svg.includes(c), c);
  assert.match(svg, /@media \(prefers-color-scheme: dark\)[\s\S]*#a9abff[\s\S]*#ffffff/);
  assert.doesNotMatch(svg, /url\(|href=|@import|@font-face|font-family|<text/);
  assert.doesNotMatch(svg, /#0b7f3e|--opt-4/); // sem verde
});

test('L02: header das 4 telas com símbolo (28 px) e wordmark em texto; bolinha antiga removida', () => {
  for (const f of HEADER_PAGES) {
    assert.doesNotMatch(read(f), /class="dot"/, f);
    const inner = logoLink(f);
    const svg = (/<svg[\s\S]*?<\/svg>/.exec(inner) || [''])[0];
    assertMark(svg, 28, f);
    assert.ok(inner.indexOf('<svg') < inner.indexOf('Quiz'), `${f}: símbolo antes do wordmark`);
    assert.match(inner, /<span class="wm">Quiz <span class="wm-ao">ao<\/span> Vivo<\/span>/, f);
    assert.doesNotMatch(inner, /<img|®|™/, f);
  }
  assert.doesNotMatch(appCss, /\.logo \.dot/);
  // tokens próprios do logo, em hexadecimal fixo (não seguem --opt-* nem a marca do cliente)
  for (const [k, v] of Object.entries(LOGO_COLORS)) assert.strictEqual(tokens[k], v, k);
  for (let i = 0; i <= 4; i++) assert.ok(appCss.includes(`.logo-mark .m${i} { stroke: var(${i ? '--logo-' + i : '--logo-ink'}); }`), `regra .logo-mark .m${i}`);
  // wordmark: estilo só em app.css, Montserrat 800 / "ao" 500 em --ink-2, 1,15 rem, sem caixa alta
  assert.match(appCss, /\.logo \.wm \{[^}]*font-family: "Montserrat", var\(--font-sans\);[^}]*font-weight: 800;[^}]*\}/);
  assert.match(appCss, /\.logo \.wm-ao \{[^}]*font-weight: 500;[^}]*color: var\(--ink-2\);[^}]*\}/);
  assert.match(appCss, /\.logo \{[^}]*font-size: 1\.15rem;[^}]*\}/);
  assert.doesNotMatch(/\.logo[^{]*\{[^}]*\}/g.exec(appCss)[0], /text-transform/);
});

test('L03: link do logo com nome "Quiz ao Vivo", sem aria-label, símbolo aria-hidden e 44 px de toque', () => {
  for (const f of HEADER_PAGES) {
    assert.strictEqual(textOf(logoLink(f)), 'Quiz ao Vivo', f);
    assert.doesNotMatch(read(f), /<a class="logo"[^>]*aria-label/, f);
    assert.match(logoLink(f), /<svg[^>]*aria-hidden="true"/, f);
  }
  assert.match(appCss, /\.logo \{[^}]*min-height: var\(--tap-min\);[^}]*\}/);
});

test('L04: barra do topo pode ir para a segunda linha e itens não quebram', () => {
  assert.match(appCss, /\.topbar \.inner \{[^}]*flex-wrap: wrap;[^}]*\}/);
  assert.match(appCss, /\.logo \{[^}]*white-space: nowrap;[^}]*\}/);
  assert.match(appCss, /\.badge \{[^}]*white-space: nowrap;[^}]*\}/);
});

test('L05: símbolo de 32 px, aria-hidden, acima de "Entrar no quiz" só na tela de código do celular', () => {
  const play = read('play.html');
  const code = /function screenCode\(err\) \{([\s\S]*?)\n\}/.exec(play)[1];
  const svg = (/<svg[\s\S]*?<\/svg>/.exec(code) || [''])[0];
  assertMark(svg, 32, 'play.html (screenCode)');
  assert.ok(code.indexOf('<svg') < code.indexOf('<h1>Entrar no quiz</h1>'), 'símbolo acima do título');
  assert.ok(Buffer.byteLength(svg) <= 1024, `SVG inline com ${Buffer.byteLength(svg)} bytes`);
  assert.doesNotMatch(code, /Quiz ao Vivo|class="wm/, 'sem wordmark no celular');
  // só na tela de código: nenhuma outra tela do celular nem do telão leva o símbolo do produto
  assert.strictEqual((play.match(/<svg class="logo-mark/g) || []).length, 1, 'play.html');
  for (const f of ['play-ui.js', 'host.html', 'host.js', 'branding.js']) assert.doesNotMatch(read(f), /logo-mark|class="wm/, f);
});
