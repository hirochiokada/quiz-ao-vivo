'use strict';
// Capa personalizada (3.1.0): normalizador e migração do campo branding (1.0.0, 3.0.0), lista fechada de fontes,
// tamanho, imagem de fundo, sugestão do texto, aviso de contraste, placa do logo e "marca só na capa".
// Mesma implementação usada no navegador (branding.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const B = require('./branding');
const { contrastRatio, luminance, contrastFromLuminance } = require('./contrast');
const { testLogo, noisyLogo, dataUrl } = require('./tools/png');

// 4.2 (C02): campo novo "theme"; quiz sem tema = Claro (revisão: o DEF ganha theme: 'claro')
const DEF = {
  enabled: false, theme: 'claro', bg: '#ffffff', logo: null, logoPlate: 'auto', logoLum: null, logoOpaque: false,
  textColor: '#14142b', font: 'atkinson', scale: 100, bgImage: null, bgImageLum: null, overlay: 0,
};
const png = dataUrl(testLogo());

// ---------- H01: migração (escopo 3.1 §1.2)
// 4.2 (revisão): "branco e preto" passa a ser "tema Claro, igual à 4.1"
test('H01/C02: quiz/backup da 1.0.0 (sem branding) abre no tema Claro, igual à 4.1', () => {
  for (const v of [undefined, null, 'x', [], {}]) assert.deepStrictEqual(B.normalize(v), DEF, JSON.stringify(v));
  assert.deepStrictEqual(B.DEFAULTS, DEF);
});

test('H01: quiz da 3.0.0 com a marca ligada mantém cor, logo e o texto automático; scope some', () => {
  const old = { enabled: true, bg: '#7a1f3d', logo: png, logoPlate: 'white', scope: 'all', logoLum: 0.1, logoOpaque: false };
  const n = B.normalize(old);
  assert.deepStrictEqual(n, { ...DEF, enabled: true, theme: 'custom', bg: '#7a1f3d', logo: png, logoPlate: 'white', logoLum: 0.1, textColor: '#ffffff' });
  assert.ok(!('scope' in n));
  // o mesmo branco/preto que Branding.textOn dava na 3.0.0, também para fundos claros
  assert.strictEqual(B.normalize({ enabled: true, bg: '#ffe680' }).textColor, '#000000');
  // DP-02 refinada (PM): com a marca LIGADA o azul-noite é escolha do cliente e fica
  assert.deepStrictEqual(B.normalize({ enabled: true, bg: '#1d2a6b', scope: 'entry' }), { ...DEF, enabled: true, theme: 'custom', bg: '#1d2a6b', textColor: '#ffffff' });
});

test('H01/DP-02: quiz da 3.0.0 com a marca desligada e bg #1d2a6b migra como "sem marca", mantendo o logo', () => {
  const n = B.normalize({ enabled: false, bg: '#1d2a6b', logo: png, logoPlate: 'auto', scope: 'all', logoLum: 0.02, logoOpaque: false });
  assert.deepStrictEqual(n, { ...DEF, logo: png, logoLum: 0.02 });
  // sem a cor padrão antiga, a cor é mantida (só o azul-noite padrão é descartado)
  assert.strictEqual(B.normalize({ enabled: false, bg: '#7a1f3d' }).bg, '#7a1f3d');
  // com cor de texto definida (quiz da 3.1.0), não é migração: fica como está
  assert.deepStrictEqual(B.normalize({ enabled: false, bg: '#1d2a6b', textColor: '#ffffff' }).bg, '#1d2a6b');
  // o normalizador é idempotente (abrir, salvar e abrir de novo não muda nada)
  for (const v of [{ enabled: false, bg: '#1d2a6b', logo: png }, { enabled: true, bg: '#7a1f3d' }, undefined]) {
    assert.deepStrictEqual(B.normalize(B.normalize(v)), B.normalize(v));
  }
});

test('H01: valores inválidos voltam ao padrão sem erro (tabela do backlog)', () => {
  const n = b => B.normalize(b);
  assert.strictEqual(n({ font: 'comic' }).font, 'atkinson');
  assert.strictEqual(n({ font: 'merriweather' }).font, 'atkinson'); // fora da lista final (ver docs): volta à Atkinson
  assert.strictEqual(n({ font: 'toString' }).font, 'atkinson');
  for (const s of [79, 201, 'abc', '150', NaN, Infinity, null]) assert.strictEqual(n({ scale: s }).scale, 100, String(s));
  for (const o of [61, -61, '40', NaN]) assert.strictEqual(n({ overlay: o }).overlay, 0, String(o));
  assert.strictEqual(n({ textColor: 'azul' }).textColor, '#14142b');                 // sem fundo: o texto padrão
  assert.strictEqual(n({ enabled: true, bg: '#0b4fa8', textColor: 'azul' }).textColor, '#ffffff'); // automático sobre o fundo
  assert.strictEqual(n({ textColor: 'ffffff' }).textColor, '#ffffff');               // PD-25: sem "#"
  assert.strictEqual(n({ bg: 'vermelho' }).bg, '#ffffff');
  assert.strictEqual(n({ bg: '0B4FA8' }).bg, '#0b4fa8');
  assert.strictEqual(n({ enabled: 'true' }).enabled, false);
  assert.strictEqual(n({ logoPlate: 'verde' }).logoPlate, 'auto');
  // campos desconhecidos (inclusive "scope") são descartados
  assert.deepStrictEqual(Object.keys(n({ script: 'x', scope: 'all', bg: '#000' })).sort(), Object.keys(DEF).sort());
  // 4.2 (C02): tema desconhecido → "Minha cor" com as cores gravadas, ou Claro sem cor válida; nunca erro
  assert.deepStrictEqual([n({ enabled: true, theme: 'neon', bg: '#0b4fa8' }).theme, n({ enabled: true, theme: 'neon', bg: '#0b4fa8' }).bg], ['custom', '#0b4fa8']);
  assert.strictEqual(n({ enabled: true, theme: 'neon', bg: 'x' }).theme, 'claro');
  assert.strictEqual(n({ enabled: true, theme: 42 }).theme, 'claro');
  assert.strictEqual(n({ enabled: true, theme: '__proto__' }).theme, 'claro');
});

test('H01/H07/H09: limites aceitos (80 e 200, -60 e 60)', () => {
  const img = dataUrl(testLogo());
  assert.strictEqual(B.normalize({ scale: 80 }).scale, 80);
  assert.strictEqual(B.normalize({ scale: 200 }).scale, 200);
  assert.strictEqual(B.normalize({ bgImage: img, overlay: 60 }).overlay, 60);
  assert.strictEqual(B.normalize({ bgImage: img, overlay: -60 }).overlay, -60);
  assert.deepStrictEqual([B.SCALE_MIN, B.SCALE_MAX, B.OVERLAY_MAX], [80, 200, 60]);
});

// ---------- H06: lista fechada de fontes
test('H06: só as 4 fontes da lista são aceitas', () => {
  assert.deepStrictEqual(Object.keys(B.FONTS), ['atkinson', 'montserrat', 'domine', 'oswald']);
  for (const f of Object.keys(B.FONTS)) assert.strictEqual(B.normalize({ font: f }).font, f);
  for (const f of ['Oswald', 'arial', '', 1, null, '"Oswald"; }', '__proto__']) assert.strictEqual(B.normalize({ font: f }).font, 'atkinson', String(f));
});

// ---------- H08: imagem de fundo (mesmas proteções do logo, teto de 300 KB)
test('H08: imagem de fundo aceita só PNG/JPEG/WebP de até 300 KB, com assinatura conferida', () => {
  const ok = noisyLogo(250);
  assert.ok(ok.length <= 300 * 1024 && ok.length > 200 * 1024);
  assert.strictEqual(B.normalize({ bgImage: dataUrl(ok) }).bgImage, dataUrl(ok));
  const heavy = noisyLogo(310);
  assert.ok(heavy.length > 300 * 1024);
  assert.strictEqual(B.normalize({ bgImage: dataUrl(heavy) }).bgImage, null);
  const svg = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64');
  const gif = 'data:image/gif;base64,' + Buffer.from('GIF89a\x01\x00\x01\x00', 'latin1').toString('base64');
  const fakePng = 'data:image/png;base64,' + Buffer.from('<html>não sou png</html>').toString('base64');
  const jpegAsPng = 'data:image/png;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]).toString('base64');
  const jpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]).toString('base64');
  for (const bad of [svg, gif, fakePng, jpegAsPng, 'https://externo/x.jpg', '//externo/x.jpg', 'javascript:alert(1)', 'url(x)', 42]) {
    assert.strictEqual(B.normalize({ bgImage: bad }).bgImage, null, String(bad).slice(0, 40));
  }
  assert.strictEqual(B.normalize({ bgImage: jpeg }).bgImage, jpeg);
  assert.strictEqual(B.normalize({ bgImage: '/img/ABC234/x_Y-1' }).bgImage, '/img/ABC234/x_Y-1'); // já separada (cópia de segurança)
  // luminância só existe com imagem; overlay sem imagem é ignorado
  assert.strictEqual(B.normalize({ bgImageLum: 0.5 }).bgImageLum, null);
  assert.strictEqual(B.normalize({ bgImage: jpeg, bgImageLum: 7 }).bgImageLum, null);
  assert.strictEqual(B.normalize({ bgImage: jpeg, bgImageLum: 0.25 }).bgImageLum, 0.25);
});

test('H08/decisão 11: a imagem de fundo e a escala vão só para o telão; o celular recebe a cor', () => {
  const b = { enabled: true, bg: '#0b4fa8', textColor: '#ffd84d', font: 'oswald', scale: 150, bgImage: png, bgImageLum: 0.4, overlay: 40, logo: png, logoLum: 0.9, scope: 'all' };
  const host = B.publicView(b, 'host'), player = B.publicView(b, 'player');
  assert.deepStrictEqual(Object.keys(host).sort(), ['bg', 'bgImage', 'enabled', 'font', 'logo', 'logoPlate', 'overlay', 'plate', 'scale', 'textColor', 'theme']);
  assert.deepStrictEqual(Object.keys(player).sort(), ['bg', 'enabled', 'font', 'logo', 'logoPlate', 'plate', 'textColor', 'theme']);
  assert.strictEqual(host.bgImage, png);
  assert.strictEqual(host.scale, 150);
  assert.strictEqual(player.bg, '#0b4fa8');
  assert.strictEqual(player.font, 'oswald');
  // marca desligada: nada vai para telão nem celular
  assert.strictEqual(B.publicView({ ...b, enabled: false }, 'host'), null);
  assert.strictEqual(B.publicView({ ...b, enabled: false }, 'player'), null);
  assert.strictEqual(B.publicView(null, 'host'), null);
});

// ---------- onde o tema aparece. Revisão 4.2 (C01): o teste da 3.1 ("marca só na capa") muda DE PROPÓSITO:
// o tema vale no jogo inteiro; só a tela de código do celular fica no padrão (o quiz ainda não é conhecido)
test('C01: tema em todas as fases do telão e do celular; nunca na tela de código; desligado = nada', () => {
  const on = { enabled: true };
  for (const ph of ['lobby', 'entry', 'question', 'reveal', 'leaderboard', 'ended', undefined]) assert.strictEqual(B.activeFor(on, ph), true, String(ph));
  assert.strictEqual(B.activeFor(on, 'code'), false);
  assert.strictEqual(B.activeFor({ enabled: false }, 'lobby'), false);
  assert.strictEqual(B.activeFor({ enabled: false }, 'question'), false);
  assert.strictEqual(B.activeFor(null, 'lobby'), false);
});

// ---------- H05/H09: sugestão do texto e aviso de contraste
test('H05/DP-01: sugestão automática do texto segue o fundo até o apresentador escolher', () => {
  assert.strictEqual(B.suggestText({ bg: '#0b4fa8' }), '#ffffff');
  assert.strictEqual(B.suggestText({ bg: '#ffd84d' }), '#000000');
  assert.strictEqual(B.suggestText({ bg: '#ffffff' }), '#14142b'); // capa padrão: o texto do palco padrão
  // regra do editor: troca só se o texto ainda for a sugestão do fundo anterior
  const change = (b, bg) => { const prev = B.suggestText(b); const n = { ...b, bg }; if (b.textColor === prev) n.textColor = B.suggestText(n); return n; };
  let b = B.normalize({ enabled: true });
  b = change(b, '#0b4fa8'); assert.strictEqual(b.textColor, '#ffffff');
  b = change(b, '#ffd84d'); assert.strictEqual(b.textColor, '#000000');
  const chosen = { ...b, textColor: '#f5a524' };
  assert.strictEqual(change(chosen, '#0b4fa8').textColor, '#f5a524');
  // com imagem: sugere pela luminância da imagem já escurecida/clareada
  assert.strictEqual(B.suggestText({ bg: '#ffffff', bgImage: png, bgImageLum: 0.9, overlay: 0 }), '#000000');
  assert.strictEqual(B.suggestText({ bg: '#ffffff', bgImage: png, bgImageLum: 0.9, overlay: 60 }), '#ffffff');
});

// Revisão 4.2 (C01): os níveis continuam, mas "low" e "verylow" agora BLOQUEIAM (contrastError); a regra
// "orienta, nunca impede" (decisão 6 da 3.1) saiu. O normalizador continua guardando a escolha (não corrige sozinho).
test('H05/C01: níveis de contraste (limites 4,5 e 3)', () => {
  assert.strictEqual(B.contrastLevel(4.5), 'ok');
  assert.strictEqual(B.contrastLevel(4.49), 'low');
  assert.strictEqual(B.contrastLevel(3), 'low');
  assert.strictEqual(B.contrastLevel(2.99), 'verylow');
  assert.strictEqual(B.contrastInfo(B.normalize({})).level, 'ok');
  assert.strictEqual(B.contrastInfo({ bg: '#ffffff', textColor: '#777777' }).level, 'low');   // 4,48:1
  assert.strictEqual(B.contrastInfo({ bg: '#ffffff', textColor: '#ffff00' }).level, 'verylow');
  // nada no normalizador impede uma combinação ruim: ela é guardada como o apresentador escolheu
  assert.strictEqual(B.normalize({ enabled: true, bg: '#ffffff', textColor: '#ffff00' }).textColor, '#ffff00');
});

test('H09/DP-10/DP-11: escurecer/clarear muda a luminância do telão; o aviso mostra o pior caso telão × celular', () => {
  const l = 0.5;
  assert.ok(B.overlayLum(l, 60) < B.overlayLum(l, 30) && B.overlayLum(l, 30) < l);
  assert.ok(B.overlayLum(l, -60) > B.overlayLum(l, -30) && B.overlayLum(l, -30) > l);
  assert.strictEqual(B.overlayLum(l, 0), l);
  assert.ok(Math.abs(B.overlayLum(0.2, 100) - B.overlayLum(0.2, 60)) < 1e-12); // limitado a 60
  // sem imagem o overlay não afeta a cor de fundo
  assert.strictEqual(B.tvLum({ bg: '#0b4fa8', overlay: 60 }), luminance('#0b4fa8'));
  // imagem clara + texto branco: ruim no telão sem ajuste, bom com +60; o celular (cor) entra no pior caso
  const b = { bg: '#000000', textColor: '#ffffff', bgImage: png, bgImageLum: 0.8, overlay: 0 };
  assert.strictEqual(B.contrastInfo(b).level, 'verylow');
  const dark = B.contrastInfo({ ...b, overlay: 60 });
  assert.ok(dark.tv > 3 && dark.phone === 21, JSON.stringify(dark));
  assert.strictEqual(B.contrastInfo({ ...b, overlay: 60, bg: '#ffffff' }).level, 'verylow'); // celular com fundo branco
});

// ---------- H05/DP-09: placa do logo
test('DP-09 (PM): com imagem, a placa automática usa a imagem escurecida/clareada no telão e a cor no celular', () => {
  const dark = B.logoStats([20, 30, 90, 255, 0, 0, 0, 0]).lum; // logo azul-escuro transparente
  const b = { enabled: true, bg: '#ffffff', logo: png, logoLum: dark, logoOpaque: false, logoPlate: 'auto', bgImage: png, bgImageLum: 0.03, overlay: 0 };
  assert.strictEqual(B.publicView(b, 'host').plate, true);    // logo escuro sobre imagem escura: placa no telão
  assert.strictEqual(B.publicView(b, 'player').plate, false); // sobre a cor branca do celular: sem placa
  assert.strictEqual(B.publicView({ ...b, overlay: -60 }, 'host').plate, false); // imagem clareada: visível
  assert.strictEqual(B.publicView({ ...b, bgImage: null }, 'host').plate, false); // sem imagem: vale a cor
  assert.strictEqual(B.publicView({ ...b, logoPlate: 'none' }, 'host').plate, false);
  assert.strictEqual(B.publicView({ ...b, logoPlate: 'white', bgImage: null }, 'player').plate, true);
});

test('H21 (3.0.0, mantido): placa automática pelo contraste do logo com a cor de fundo', () => {
  const dark = B.logoStats([20, 30, 90, 255, 20, 30, 90, 255, 0, 0, 0, 0, 0, 0, 0, 0]);
  const base = { logo: png, logoLum: dark.lum, logoOpaque: false };
  assert.strictEqual(B.needsPlate({ ...base, bg: '#1d2a6b', logoPlate: 'auto' }), true);
  assert.strictEqual(B.needsPlate({ ...base, bg: '#ffe680', logoPlate: 'auto' }), false);
  assert.strictEqual(B.needsPlate({ ...base, bg: '#1d2a6b', logoPlate: 'none' }), false);
  assert.strictEqual(B.needsPlate({ ...base, bg: '#ffe680', logoPlate: 'white' }), true);
  assert.strictEqual(B.needsPlate({ ...base, bg: '#1d2a6b', logoOpaque: true }), false);
  assert.strictEqual(B.needsPlate({ ...base, bg: '#1d2a6b', logoLum: null }), false);
  assert.strictEqual(B.needsPlate({ bg: '#1d2a6b', logoPlate: 'white', logo: null }), false);
  const light = { logo: png, logoLum: B.logoStats([255, 255, 255, 255, 0, 0, 0, 0]).lum, logoOpaque: false, logoPlate: 'auto' };
  assert.strictEqual(B.needsPlate({ ...light, bg: '#ffe680' }), false);
  assert.strictEqual(B.lightLogoLowVisibility({ ...light, bg: '#ffe680' }), true);
  assert.strictEqual(B.needsPlate({ ...light, logoLum: 0.29, bg: '#999999' }), true);
  assert.strictEqual(B.needsPlate({ ...light, logoLum: 0.31, bg: '#999999' }), false);
});

test('H21: luminância média ignora pixels transparentes', () => {
  const px = (...list) => list.flat();
  assert.deepStrictEqual(B.logoStats(px([0, 0, 0, 255], [0, 0, 0, 255])), { lum: 0, opaque: true });
  assert.deepStrictEqual(B.logoStats(px([255, 255, 255, 255], [0, 0, 0, 0])), { lum: 1, opaque: false });
  assert.deepStrictEqual(B.logoStats([]), { lum: null, opaque: false });
});

test('logo válido como na 3.0.0 (PNG/WebP/JPEG ≤ 150 KB, assinatura conferida)', () => {
  assert.strictEqual(B.normalize({ logo: png }).logo, png);
  const svg = 'data:image/svg+xml;base64,' + Buffer.from('<svg/>').toString('base64');
  assert.strictEqual(B.normalize({ logo: svg }).logo, null);
  assert.strictEqual(B.normalize({ logo: dataUrl(noisyLogo(160)) }).logo, null);
  assert.deepStrictEqual(B.normalize({ logoLum: 0.5, logoOpaque: true }), DEF); // dados do logo só existem com logo
});

test('texto automático branco/preto: pior caso ≥ 4,58:1 (sugestões e amostragem)', () => {
  for (const s of B.SUGGESTIONS) assert.ok(contrastRatio(B.textOn(s.bg), s.bg) >= 7, s.bg);
  let worst = 99;
  for (let v = 0; v < 256; v++) { const hex = '#' + v.toString(16).padStart(2, '0').repeat(3); worst = Math.min(worst, contrastRatio(B.textOn(hex), hex)); }
  assert.ok(worst >= 4.58, worst.toFixed(3));
  assert.strictEqual(B.textOnLum(0), '#ffffff');
  assert.strictEqual(B.textOnLum(1), '#000000');
  assert.ok(contrastFromLuminance(1, 0.179) > 4.5);
});

test('app.css: a capa personalizada só muda tokens do palco; tokens antigos do cliente saíram', () => {
  const css = fs.readFileSync(path.join(__dirname, 'app.css'), 'utf8');
  const rules = [...css.matchAll(/\[data-brand-ink[^\]]*\]\s*\{([^}]*)\}/g)].map(m => m[1]).join(';');
  const set = [...rules.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]);
  assert.ok(set.length >= 8);
  for (const name of set) assert.ok(/^--(stage-|focus-ring-stage$)/.test(name), `a capa não pode mudar ${name}`);
  assert.doesNotMatch(css, /--client-(light|dark)-surface/);
  assert.doesNotMatch(css, /data-brand-surface/);
  // a caixa do QR não depende de token do palco (fica branca com qualquer capa)
  const host = fs.readFileSync(path.join(__dirname, 'host.html'), 'utf8');
  assert.match(host, /\.qrbox \{[^}]*background: var\(--surface\)/);
});

test('logoHtml: sem logo não reserva espaço; placa vira classe; aspas escapadas', () => {
  assert.strictEqual(B.logoHtml({ logo: null }), '');
  assert.strictEqual(B.logoHtml(null), '');
  assert.match(B.logoHtml({ logo: '/img/ABC234/x', plate: true }, 'lobby-logo'), /class="brand-logo plate lobby-logo"><img src="\/img\/ABC234\/x"/);
  assert.doesNotMatch(B.logoHtml({ logo: '/img/ABC234/x', plate: false }), /plate/);
  assert.doesNotMatch(B.logoHtml({ logo: '/img/a"onerror="x' }), /"onerror="/);
});
