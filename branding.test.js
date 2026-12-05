'use strict';
// Marca do cliente (UX-26): normalização/validação do campo branding, texto automático branco/preto,
// superfícies, placa branca do logo e onde a marca aparece. Mesma implementação usada no navegador (branding.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const B = require('./branding');
const { contrastRatio, luminance, parseHex, blend } = require('./contrast');
const { testLogo, noisyLogo, dataUrl } = require('./tools/png');

const DEF = { enabled: false, bg: '#1d2a6b', logo: null, logoPlate: 'auto', scope: 'all', logoLum: null, logoOpaque: false };
const png = dataUrl(testLogo());

test('H14: quiz novo/antigo sem o campo e valores inválidos voltam ao padrão (marca desligada)', () => {
  assert.deepStrictEqual(B.normalize(undefined), DEF);
  assert.deepStrictEqual(B.normalize(null), DEF);
  assert.deepStrictEqual(B.normalize('x'), DEF);
  assert.deepStrictEqual(B.normalize([]), DEF);
  assert.deepStrictEqual(B.normalize({ enabled: 'sim', bg: 'vermelho', logoPlate: 'x', scope: 3 }), DEF);
});

test('H15: tabela de validação do servidor', () => {
  const n = b => B.normalize(b);
  assert.strictEqual(n({ bg: '#0B4FA8' }).bg, '#0b4fa8');
  assert.strictEqual(n({ bg: '#fa0' }).bg, '#ffaa00');
  assert.strictEqual(n({ bg: '0B4FA8' }).bg, '#0b4fa8');   // PD-25 ajustada: sem "#" é aceito e normalizado
  assert.strictEqual(n({ bg: 'fa0' }).bg, '#ffaa00');
  for (const bad of ['red', '#12345', '', '#ggg', '#1234567', 123, null]) assert.strictEqual(n({ bg: bad }).bg, '#1d2a6b', String(bad));
  assert.strictEqual(n({}).bg, '#1d2a6b');
  assert.strictEqual(n({ enabled: 'true' }).enabled, false);
  assert.strictEqual(n({ enabled: 1 }).enabled, false);
  assert.strictEqual(n({ enabled: true }).enabled, true);
  assert.strictEqual(n({ logoPlate: 'verde' }).logoPlate, 'auto');
  for (const p of ['auto', 'none', 'white']) assert.strictEqual(n({ logoPlate: p }).logoPlate, p);
  assert.strictEqual(n({ scope: 'tudo' }).scope, 'all');
  assert.strictEqual(n({ scope: 'entry' }).scope, 'entry');
  // extra descartado
  assert.deepStrictEqual(Object.keys(n({ script: 'x', bg: '#000' })).sort(), Object.keys(DEF).sort());
});

test('H15/H19: logo aceito só como PNG/WebP/JPEG de até 150 KB, com assinatura conferida', () => {
  assert.strictEqual(B.normalize({ logo: png }).logo, png);
  const svg = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64');
  const gif = 'data:image/gif;base64,' + Buffer.from('GIF89a\x01\x00\x01\x00', 'latin1').toString('base64');
  const fakePng = 'data:image/png;base64,' + Buffer.from('<html>não sou png</html>').toString('base64');
  const jpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]).toString('base64');
  const webp = 'data:image/webp;base64,' + Buffer.concat([Buffer.from('RIFF'), Buffer.from([10, 0, 0, 0]), Buffer.from('WEBPVP8L')]).toString('base64');
  assert.strictEqual(B.normalize({ logo: svg }).logo, null);
  assert.strictEqual(B.normalize({ logo: gif }).logo, null);
  assert.strictEqual(B.normalize({ logo: fakePng }).logo, null);
  assert.strictEqual(B.normalize({ logo: 'javascript:alert(1)' }).logo, null);
  assert.strictEqual(B.normalize({ logo: jpeg }).logo, jpeg);
  assert.strictEqual(B.normalize({ logo: webp }).logo, webp);
  const heavy = noisyLogo(160);
  assert.ok(heavy.length > 150 * 1024, `logo de teste com ${heavy.length} bytes`);
  assert.strictEqual(B.normalize({ logo: dataUrl(heavy) }).logo, null);
  const ok = noisyLogo(80);
  assert.ok(ok.length <= 150 * 1024 && ok.length > 60 * 1024);
  assert.strictEqual(B.logoBytes(dataUrl(ok)), ok.length);
  assert.strictEqual(B.normalize({ logo: dataUrl(ok) }).logo, dataUrl(ok));
  // URL já separada pelo servidor (vinda da cópia de segurança) é aceita; o servidor depois a descarta ou repõe
  assert.strictEqual(B.normalize({ logo: '/img/ABC234/x_Y-1' }).logo, '/img/ABC234/x_Y-1');
  // dados do logo só existem com logo
  assert.deepStrictEqual(B.normalize({ logoLum: 0.5, logoOpaque: true }), DEF);
  const withLogo = B.normalize({ logo: png, logoLum: 0.02, logoOpaque: true });
  assert.strictEqual(withLogo.logoLum, 0.02);
  assert.strictEqual(withLogo.logoOpaque, true);
  assert.strictEqual(B.normalize({ logo: png, logoLum: 7, logoOpaque: 'sim' }).logoLum, null);
  assert.strictEqual(B.normalize({ logo: png, logoOpaque: 'sim' }).logoOpaque, false);
});

test('H15 (crit. 7): marca desligada não expõe nada; ligada expõe só o necessário', () => {
  assert.strictEqual(B.publicView(null), null);
  assert.strictEqual(B.publicView({ enabled: false, logo: png }), null);
  const v = B.publicView({ enabled: true, bg: '#0B4FA8', logo: png, logoPlate: 'white', scope: 'entry', logoLum: 0.1 });
  assert.deepStrictEqual(v, { enabled: true, bg: '#0b4fa8', logo: png, logoPlate: 'white', scope: 'entry', plate: true });
});

const TABLE = [
  ['#1d2a6b', '#ffffff'], ['#0b4fa8', '#ffffff'], ['#0d5c63', '#ffffff'], ['#14532d', '#ffffff'], ['#7a1f3d', '#ffffff'],
  ['#2b2f36', '#ffffff'], ['#9a3412', '#ffffff'], ['#4c1d95', '#ffffff'], ['#777777', '#000000'], ['#ffff00', '#000000'],
  ['#000000', '#ffffff'], ['#ffffff', '#000000'], ['#ffe680', '#000000'],
];

test('H16 (crit. 2): texto automático da tabela e contraste ≥ 4,5:1', () => {
  for (const [bg, ink] of TABLE) {
    assert.strictEqual(B.textOn(bg), ink, bg);
    assert.ok(contrastRatio(ink, bg) >= 4.5, `${bg}: ${contrastRatio(ink, bg).toFixed(2)}:1`);
    assert.strictEqual(B.theme(bg).ink, ink);
  }
});

test('H16: as 8 sugestões têm contraste ≥ 7:1 com o texto automático', () => {
  assert.strictEqual(B.SUGGESTIONS.length, 8);
  for (const s of B.SUGGESTIONS) {
    const r = contrastRatio(B.textOn(s.bg), s.bg);
    assert.ok(r >= 7, `${s.name} ${s.bg}: ${r.toFixed(2)}:1`);
  }
});

// todos os cinzas, a vizinhança da luminância ≈ 0,18 (ponto em que branco e preto empatam) e uma grade de cores
function* sampleColors() {
  for (let v = 0; v < 256; v++) yield [v, v, v];
  for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) yield [r, g, b];
  for (let r = 0; r < 256; r += 3) for (let g = 100; g < 140; g += 2) yield [r, g, 255 - r];
}
const toHex = rgb => '#' + rgb.map(c => c.toString(16).padStart(2, '0')).join('');

test('H16: pior caso matemático ≥ 4,58:1 (amostragem, incluindo luminância ≈ 0,18) e casos-limite', () => {
  let worst = 99, worstColor = null, nearTie = 0;
  for (const rgb of sampleColors()) {
    const hex = toHex(rgb), r = contrastRatio(B.textOn(hex), hex);
    if (Math.abs(luminance(rgb) - 0.179) < 0.01) nearTie++;
    if (r < worst) { worst = r; worstColor = hex; }
  }
  assert.ok(nearTie > 20, 'a amostra cobre a região de luminância ≈ 0,18');
  assert.ok(worst >= 4.58, `pior caso ${worstColor}: ${worst.toFixed(3)}:1`);
  // limítrofes: logo abaixo/acima do ponto de empate continuam ≥ 4,58 com o lado escolhido
  for (const hex of ['#757575', '#767676', '#777777', '#787878', '#7f7f7f', '#808080']) {
    assert.ok(contrastRatio(B.textOn(hex), hex) >= 4.58, hex);
  }
});

test('H16: superfícies sobre a cor do cliente (pílulas, chips, caixas) mantêm o texto ≥ 4,5:1', () => {
  let alt = 0;
  for (const rgb of sampleColors()) {
    const t = B.theme(toHex(rgb));
    const r = contrastRatio(t.ink, B.surfaceColor(t));
    assert.ok(r >= 4.5, `${t.bg} (${t.surface}): ${r.toFixed(2)}:1`);
    if (t.surface === 'alt') alt++;
  }
  assert.ok(alt > 0, 'cores médias usam a superfície no sentido oposto');
  assert.strictEqual(B.theme('#1d2a6b').surface, 'tint'); // marcas escuras usam o branco 12% do CX
  assert.strictEqual(B.theme('#ffe680').surface, 'tint');
  assert.strictEqual(B.theme('#777777').surface, 'alt');
});

test('H16: tokens do tema do cliente em app.css batem com branding.js e mantêm o contraste', () => {
  const css = fs.readFileSync(path.join(__dirname, 'app.css'), 'utf8');
  const tok = name => (new RegExp(`${name}:\\s*([^;]+);`).exec(css) || [])[1];
  const rgba = name => { const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(tok(name)); assert.ok(m, name); return { rgb: [+m[1], +m[2], +m[3]], a: +m[4] }; };
  assert.strictEqual(tok('--client-ink-light'), '#ffffff');
  assert.strictEqual(tok('--client-ink-dark'), '#000000');
  assert.deepStrictEqual(rgba('--client-light-surface'), { rgb: [255, 255, 255], a: B.SURFACE_ALPHA.light });
  assert.deepStrictEqual(rgba('--client-dark-surface'), { rgb: [0, 0, 0], a: B.SURFACE_ALPHA.dark });
  assert.deepStrictEqual(rgba('--client-light-surface-alt'), { rgb: [0, 0, 0], a: B.SURFACE_ALPHA.alt });
  assert.deepStrictEqual(rgba('--client-dark-surface-alt'), { rgb: [255, 255, 255], a: B.SURFACE_ALPHA.alt });
  // sobreposição de pausa: afasta o fundo do texto, então o contraste nunca cai abaixo do da própria cor
  for (const [bg] of TABLE.concat([['#767676'], ['#7f7f7f']])) {
    const t = B.theme(bg);
    const o = rgba(t.tone === 'light' ? '--client-light-overlay' : '--client-dark-overlay');
    const r = contrastRatio(t.ink, blend(o.rgb, o.a, parseHex(bg)));
    assert.ok(r >= 4.5 && r >= t.contrast - 0.01, `pausa sobre ${bg}: ${r.toFixed(2)}:1`);
  }
  // só tokens do palco são sobrescritos pelo tema do cliente
  const rules = [...css.matchAll(/\[data-brand-ink[^\]]*\](?:\[data-brand-surface[^\]]*\])?\s*\{([^}]*)\}/g)].map(m => m[1]).join(';');
  const set = [...rules.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]);
  assert.ok(set.length >= 10);
  for (const name of set) assert.ok(/^--(stage-|focus-ring-stage$)/.test(name), `o tema do cliente não pode mudar ${name}`);
});

test('H21: placa branca automática pelo contraste do logo com o fundo', () => {
  const dark = B.logoStats([20, 30, 90, 255, 20, 30, 90, 255, 0, 0, 0, 0, 0, 0, 0, 0]); // logo azul-escuro transparente
  const base = { logo: png, logoLum: dark.lum, logoOpaque: false };
  assert.strictEqual(B.needsPlate({ ...base, bg: '#1d2a6b', logoPlate: 'auto' }), true);   // azul-escuro sobre azul-marinho
  assert.strictEqual(B.needsPlate({ ...base, bg: '#ffe680', logoPlate: 'auto' }), false);  // recalcula ao trocar a cor
  assert.strictEqual(B.needsPlate({ ...base, bg: '#1d2a6b', logoPlate: 'none' }), false);  // "Sem fundo" respeitado
  assert.strictEqual(B.needsPlate({ ...base, bg: '#ffe680', logoPlate: 'white' }), true);  // "Placa branca" sempre
  assert.strictEqual(B.needsPlate({ ...base, bg: '#1d2a6b', logoOpaque: true }), false);   // fundo próprio: sem placa
  assert.strictEqual(B.needsPlate({ ...base, bg: '#1d2a6b', logoLum: null }), false);      // todo transparente
  assert.strictEqual(B.needsPlate({ bg: '#1d2a6b', logoPlate: 'white', logo: null }), false); // sem logo
  assert.strictEqual(B.lowVisibility({ ...base, bg: '#1d2a6b', logoPlate: 'none' }), true);
  assert.strictEqual(B.lightLogoLowVisibility({ ...base, bg: '#1d2a6b' }), false);           // logo escuro: a placa resolve
});

test('H21 (parecer CX item 3): logo claro sobre cor clara não ganha placa branca e tem aviso próprio', () => {
  const light = B.logoStats([255, 255, 255, 255, 250, 250, 245, 255, 0, 0, 0, 0]); // logo branco transparente
  const base = { logo: png, logoLum: light.lum, logoOpaque: false, logoPlate: 'auto' };
  assert.strictEqual(B.lowVisibility({ ...base, bg: '#ffe680' }), true);             // pouco visível sobre amarelo
  assert.strictEqual(B.needsPlate({ ...base, bg: '#ffe680' }), false);                // placa branca não resolve: não aplica
  assert.strictEqual(B.lightLogoLowVisibility({ ...base, bg: '#ffe680' }), true);     // editor pede cor mais escura/logo colorido
  assert.strictEqual(B.publicView({ ...base, enabled: true, bg: '#ffe680' }).plate, false);
  assert.strictEqual(B.needsPlate({ ...base, bg: '#1d2a6b' }), false);                // sobre cor escura já é visível
  assert.strictEqual(B.lightLogoLowVisibility({ ...base, bg: '#1d2a6b' }), false);
  assert.strictEqual(B.needsPlate({ ...base, bg: '#ffe680', logoPlate: 'white' }), true); // escolha explícita respeitada
  // limiar em torno de 3:1 com o branco (luminância 0,30), sobre um cinza de luminância parecida (#999999 ≈ 0,32)
  assert.strictEqual(B.needsPlate({ ...base, logoLum: 0.29, bg: '#999999' }), true);  // ~3,07:1 com o branco
  assert.strictEqual(B.needsPlate({ ...base, logoLum: 0.31, bg: '#999999' }), false); // ~2,93:1 com o branco
});

test('H21: luminância média ignora pixels transparentes', () => {
  const px = (...list) => list.flat();
  assert.deepStrictEqual(B.logoStats(px([0, 0, 0, 255], [0, 0, 0, 255])), { lum: 0, opaque: true });
  assert.deepStrictEqual(B.logoStats(px([255, 255, 255, 255], [0, 0, 0, 0])), { lum: 1, opaque: false });
  const mixed = B.logoStats(px([255, 255, 255, 255], [0, 0, 0, 255], [9, 9, 9, 0]));
  assert.ok(Math.abs(mixed.lum - 0.5) < 1e-9);
  assert.strictEqual(mixed.opaque, false);
  assert.deepStrictEqual(B.logoStats(px([10, 20, 30, 0], [40, 50, 60, 0])), { lum: null, opaque: false }); // sem pixel visível
  assert.deepStrictEqual(B.logoStats([]), { lum: null, opaque: false });
});

test('H17/H18: onde a marca aparece (abrangência e PD-15)', () => {
  const all = { enabled: true, scope: 'all' }, entry = { enabled: true, scope: 'entry' };
  for (const ph of ['entry', 'lobby', 'question', 'reveal', 'leaderboard', 'ended']) assert.strictEqual(B.activeFor(all, ph), true, ph);
  for (const ph of ['entry', 'lobby', 'ended']) assert.strictEqual(B.activeFor(entry, ph), true, ph); // entrada e pódio final sempre
  for (const ph of ['question', 'reveal', 'leaderboard']) assert.strictEqual(B.activeFor(entry, ph), false, ph);
  for (const ph of ['lobby', 'question', 'ended']) assert.strictEqual(B.activeFor({ enabled: false, scope: 'all' }, ph), false);
  assert.strictEqual(B.activeFor(null, 'lobby'), false);
});

test('logoHtml: sem logo não reserva espaço; placa vira classe', () => {
  assert.strictEqual(B.logoHtml({ logo: null }), '');
  assert.strictEqual(B.logoHtml(null), '');
  assert.match(B.logoHtml({ logo: '/img/ABC234/x', plate: true }, 'top-logo'), /class="brand-logo plate top-logo"><img src="\/img\/ABC234\/x"/);
  assert.doesNotMatch(B.logoHtml({ logo: '/img/ABC234/x', plate: false }), /plate/);
  assert.doesNotMatch(B.logoHtml({ logo: '/img/a"onerror="x' }), /"onerror="/);
});
