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
    '--stage-bg': '#0f1535', '--stage-bg-2': '#1d2a6b', '--stage-ink': '#ffffff', '--stage-ink-2': '#c9cdf2',
    '--stage-surface': 'rgba(255,255,255,.10)', '--stage-cta-bg': '#ffffff', '--stage-cta-ink': '#3b3fd8', '--focus-ring-stage': '#ffd166',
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
    ['--stage-ink', '--stage-bg', 17.7], ['--stage-ink', '--stage-bg-2', 13.2],
    ['--stage-ink-2', '--stage-bg', 11.4], ['--stage-ink-2', '--stage-bg-2', 8.5], ['--focus-ring-stage', '--stage-bg', 12.3],
    ['--opt-ink', '--opt-1', 5.33], ['--opt-ink', '--opt-2', 4.56], ['--opt-3-ink', '--opt-3', 8.0], ['--opt-ink', '--opt-4', 5.10],
    ['--opt-ink', '--opt-5', 5.18], ['--opt-ink', '--opt-6', 4.71],
    ['--rank-ink', '--rank-1', 9.5], ['--rank-ink', '--rank-2', 8.4], ['--rank-ink', '--rank-3', 6.2],
    // complementos usados nesta versão
    ['--stage-cta-ink', '--stage-cta-bg', 7.27], ['--warning', '--stage-bg', 3], ['--warning', '--stage-bg-2', 3],
    ['--bar-ink', '--bar-bg', 4.5], ['--bar-ink-2', '--bar-bg', 4.5], ['--danger-ink', '--danger-soft', 4.5],
  ];
  for (const [fg, bg, min] of pairs) {
    const r = contrastRatio(hex(fg), hex(bg));
    assert.ok(r >= min - 0.05 && r >= 3, `${fg} sobre ${bg}: ${r.toFixed(2)}:1 (esperado ≥ ${min})`);
  }
  // camadas translúcidas sobre o palco e sobre a barra de controles
  assert.ok(contrastRatio(hex('--stage-ink'), over('--stage-surface', '--stage-bg-2')) >= 9.8 - 0.05, 'texto branco sobre --stage-surface');
  assert.ok(contrastRatio(hex('--stage-ink-2'), over('--stage-surface', '--stage-bg-2')) >= 4.5, '--stage-ink-2 sobre --stage-surface');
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
