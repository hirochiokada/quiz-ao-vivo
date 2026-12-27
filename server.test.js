'use strict';
// Rotas HTTP do servidor: senha, limite de login, token só no cabeçalho, logout, teste de carga desligado.
const { test, before, after } = require('node:test');
const assert = require('node:assert');

const PASSWORD = 'senha-de-teste-123';
process.env.ADMIN_PASSWORD = PASSWORD;
process.env.LOGIN_MAX_ATTEMPTS = '3';
process.env.TRUST_PROXY = '1';
delete process.env.ENABLE_LOAD_TEST;
const { server, io } = require('./server');

let base;
before(() => new Promise(r => server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
after(() => { if (server.closeAllConnections) server.closeAllConnections(); io.close(); });

// Com TRUST_PROXY=1 o IP do cliente é o último do X-Forwarded-For (o que o proxy confiável acrescentou).
// Nos testes, o próprio cliente faz o papel do proxy: cada teste usa IPs diferentes para não interferir.
const login = (password, xff) => fetch(base + '/api/login', {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': xff }, body: JSON.stringify({ password }),
});
const getToken = async xff => (await (await login(PASSWORD, xff)).json()).token;
const auth = t => ({ authorization: 'Bearer ' + t });

test('login: senha errada 401, senha certa devolve token', async () => {
  assert.strictEqual((await login('errada', '10.0.0.1')).status, 401);
  const r = await login(PASSWORD, '10.0.0.1');
  assert.strictEqual(r.status, 200);
  assert.ok((await r.json()).token);
});

test('token só vale no cabeçalho; ?t= na URL recebe 401', async () => {
  const t = await getToken('10.0.0.2');
  assert.strictEqual((await fetch(`${base}/api/me`, { headers: auth(t) })).status, 200);
  assert.strictEqual((await fetch(`${base}/api/me?t=${t}`)).status, 401);
  assert.strictEqual((await fetch(`${base}/api/export/ABCDEF.xlsx?t=${t}`)).status, 401);
  const nf = await fetch(`${base}/api/export/ABCDEF.xlsx`, { headers: auth(t) });
  assert.strictEqual(nf.status, 404);
  assert.match((await nf.json()).error, /não encontrada/);
});

test('limite de login: bloqueia após N erros, mesmo com a senha certa, e não afeta outro IP', async () => {
  for (let i = 0; i < 3; i++) assert.strictEqual((await login('errada', '10.0.1.1')).status, 401);
  const r = await login(PASSWORD, '10.0.1.1');
  assert.strictEqual(r.status, 429);
  assert.ok(Number(r.headers.get('retry-after')) > 0);
  assert.match((await r.json()).error, /^Muitas tentativas\. Tente de novo em 15 minutos\.$/);
  assert.strictEqual((await login(PASSWORD, '10.0.1.2')).status, 200);
});

test('X-Forwarded-For forjado à esquerda não escapa do bloqueio', async () => {
  for (let i = 0; i < 3; i++) await login('errada', `1.2.3.${i}, 10.0.2.1`);
  assert.strictEqual((await login(PASSWORD, '9.9.9.9, 10.0.2.1')).status, 429);
  assert.strictEqual((await login(PASSWORD, '9.9.9.9, 10.0.2.2')).status, 200);
});

test('tentativas em paralelo: no máximo N avaliadas, o resto recebe 429', async () => {
  const codes = (await Promise.all(Array.from({ length: 6 }, () => login('errada', '10.0.3.1')))).map(r => r.status);
  assert.strictEqual(codes.filter(c => c === 401).length, 3);
  assert.strictEqual(codes.filter(c => c === 429).length, 3);
});

test('logout invalida o token no servidor', async () => {
  const t = await getToken('10.0.4.1');
  assert.strictEqual((await fetch(`${base}/api/logout`, { method: 'POST', headers: auth(t) })).status, 200);
  assert.strictEqual((await fetch(`${base}/api/me`, { headers: auth(t) })).status, 401);
});

test('logout tira o telão da sala: o socket daquele token não recebe mais host:state nem host:snapshot', async () => {
  const { io: ioc } = require('socket.io-client');
  const tA = await getToken('10.0.4.2'), tB = await getToken('10.0.4.3');
  const quiz = { title: 'Q', questions: [{ text: 'P', options: [{ text: 'A', correct: true }, { text: 'B' }] }] };
  const { code } = await (await fetch(`${base}/api/sessions`, { method: 'POST', headers: { ...auth(tA), 'content-type': 'application/json' }, body: JSON.stringify({ quiz }) })).json();
  const connect = () => new Promise(r => { const c = ioc(base, { transports: ['websocket'], forceNew: true }); c.on('connect', () => r(c)); });
  const a = await connect(), b = await connect(), p = await connect();
  try {
    const gotA = [];
    a.onAny(ev => gotA.push(ev));
    for (const [c, token] of [[a, tA], [b, tB]]) assert.deepStrictEqual(await new Promise(r => c.emit('host:watch', { code, token }, r)), { ok: true });
    assert.strictEqual((await fetch(`${base}/api/logout`, { method: 'POST', headers: auth(tA) })).status, 200);
    gotA.length = 0;
    // a entrada de um participante gera host:state e, logo depois, host:snapshot para a sala do apresentador
    const snapB = new Promise((r, j) => {
      const tm = setTimeout(() => j(new Error('o telão válido não recebeu host:snapshot')), 5000);
      b.on('host:snapshot', s => { if (s.participants && s.participants.length) { clearTimeout(tm); r(); } });
    });
    assert.ok(!(await new Promise(r => p.emit('join', { code, name: 'Ana' }, r))).error);
    await snapB;
    await new Promise(r => setTimeout(r, 200));
    assert.deepStrictEqual(gotA.filter(ev => ev.startsWith('host:')), []);
    assert.match((await new Promise(r => a.emit('host:action', { action: 'next' }, r))).error, /não autorizado|login/i);
  } finally { a.close(); b.close(); p.close(); }
});

test('erro no corpo da requisição: JSON genérico, sem stack nem caminho do servidor', async () => {
  const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.8.1' }, body });
  const bad = await post('/api/login', '{"password": ');
  assert.strictEqual(bad.status, 400);
  assert.match(bad.headers.get('content-type'), /json/);
  const txt = await bad.text();
  assert.deepStrictEqual(JSON.parse(txt), { error: 'Requisição inválida.' });
  assert.doesNotMatch(txt, /at |node_modules|\\|\//);
  const big = await post('/api/login', JSON.stringify({ password: 'x'.repeat(200e3) }));
  assert.strictEqual(big.status, 413);
  assert.deepStrictEqual(await big.json(), { error: 'Conteúdo grande demais.' });
});

test('teste de carga desligado por padrão: página e script respondem 404', async () => {
  const t = await getToken('10.0.5.1');
  assert.strictEqual((await fetch(`${base}/teste-carga`)).status, 404);
  assert.strictEqual((await fetch(`${base}/api/load-test/stress.js`, { headers: auth(t) })).status, 404);
});

test('lista de sessões traz sessionId e prazo no servidor; exportação pelo cabeçalho', async () => {
  const t = await getToken('10.0.6.1');
  const quiz = { title: 'Q', questions: [{ text: 'P', options: [{ text: 'A', correct: true }, { text: 'B' }] }] };
  const c = await fetch(`${base}/api/sessions`, { method: 'POST', headers: { ...auth(t), 'content-type': 'application/json' }, body: JSON.stringify({ quiz }) });
  const { code } = await c.json();
  const list = await (await fetch(`${base}/api/sessions`, { headers: auth(t) })).json();
  const s = list.find(x => x.code === code);
  assert.ok(s.sessionId);
  assert.ok(Date.parse(s.expiresAt) > Date.now());
  assert.strictEqual(s.endedAt, null);
  const csv = await fetch(`${base}/api/export/${code}.csv`, { headers: auth(t) });
  assert.strictEqual(csv.status, 200);
  assert.match(csv.headers.get('content-disposition'), /attachment/);
});

test('H03: fonte servida pelo próprio servidor, font/woff2, cache longo; licença e contraste públicos', async () => {
  const f = await fetch(`${base}/fonts/atkinson-next-var.woff2`);
  assert.strictEqual(f.status, 200);
  assert.strictEqual(f.headers.get('content-type'), 'font/woff2');
  const maxAge = Number((/max-age=(\d+)/.exec(f.headers.get('cache-control')) || [])[1]);
  assert.ok(maxAge >= 30 * 24 * 3600, `Cache-Control: ${f.headers.get('cache-control')}`);
  const buf = Buffer.from(await f.arrayBuffer());
  assert.ok(buf.length <= 100 * 1000);
  assert.strictEqual(buf.toString('latin1', 0, 4), 'wOF2');
  const lic = await fetch(`${base}/fonts/OFL.txt`);
  assert.strictEqual(lic.status, 200);
  assert.match(lic.headers.get('content-type'), /^text\/plain/);
  const js = await fetch(`${base}/js/contrast.js`);
  assert.strictEqual(js.status, 200);
  assert.match(js.headers.get('content-type'), /javascript/);
  // só os arquivos listados são públicos
  assert.strictEqual((await fetch(`${base}/fonts/`)).status, 404);
  assert.strictEqual((await fetch(`${base}/tools/woff2.js`)).status, 404);
});

test('H06: servidor recusa pergunta sem alternativa correta', async () => {
  const t = await getToken('10.0.9.1');
  const quiz = { title: 'Q', questions: [{ text: 'P', options: [{ text: 'A' }, { text: 'B' }] }] };
  const r = await fetch(`${base}/api/sessions`, { method: 'POST', headers: { ...auth(t), 'content-type': 'application/json' }, body: JSON.stringify({ quiz }) });
  assert.strictEqual(r.status, 400);
  assert.deepStrictEqual((await r.json()).errors, ['Pergunta 1: marque a alternativa correta.']);
});

test('restauração exige login e valida a cópia', async () => {
  const t = await getToken('10.0.7.1');
  const post = (body, headers = {}) => fetch(`${base}/api/sessions/restore`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  assert.strictEqual((await post({ snapshot: {} })).status, 401);
  const bad = await post({ snapshot: { v: 1, code: 'XX' } }, auth(t));
  assert.strictEqual(bad.status, 400);
  assert.ok((await bad.json()).error);
});

// ---------- capa personalizada (3.1.0) e versão (H10)
const { testLogo, noisyLogo, dataUrl } = require('./tools/png');
const brandQuiz = branding => ({ title: 'Marca', branding, questions: [{ text: 'P', options: [{ text: 'A', correct: true }, { text: 'B' }] }, { text: 'P2', options: [{ text: 'A', correct: true }, { text: 'B' }] }] });
const startSession = async (t, quiz) => (await fetch(`${base}/api/sessions`, { method: 'POST', headers: { ...auth(t), 'content-type': 'application/json' }, body: JSON.stringify({ quiz }) })).json();

// Revisão 4.2 (C01): "nada fora da capa" muda DE PROPÓSITO para "o tema em todas as fases" (telão, celular e /info)
test('H04/H08/C01: telão recebe o tema com imagem; /info e o celular só tema, cor, texto, fonte e logo, em todas as fases', async () => {
  const { io: ioc } = require('socket.io-client');
  const t = await getToken('10.0.10.1');
  const logo = testLogo(), bg = noisyLogo(200);
  const { code } = await startSession(t, brandQuiz({ enabled: true, bg: '0B4FA8', logo: dataUrl(logo), logoPlate: 'auto', logoLum: 0.9, logoOpaque: false, script: 'x',
    textColor: '#ffd84d', font: 'oswald', scale: 150, bgImage: dataUrl(bg), bgImageLum: 0.4, overlay: 60, scope: 'all' })); // 40% daria 4,1:1 (bloqueado na 4.2)
  const info = await (await fetch(`${base}/api/sessions/${code}/info`)).json();
  assert.deepStrictEqual(Object.keys(info.branding).sort(), ['bg', 'enabled', 'font', 'logo', 'logoPlate', 'plate', 'textColor', 'theme']);
  assert.strictEqual(info.branding.bg, '#0b4fa8');
  assert.match(info.branding.logo, new RegExp(`^/img/${code}/[\\w-]+$`));
  const img = await fetch(base + info.branding.logo);
  assert.strictEqual(img.status, 200);
  assert.strictEqual(img.headers.get('content-type'), 'image/png');
  assert.strictEqual(img.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(Buffer.from(await img.arrayBuffer()).equals(logo));
  const connect = () => new Promise(r => { const c = ioc(base, { transports: ['websocket'], forceNew: true }); c.on('connect', () => r(c)); });
  const h = await connect(), p = await connect();
  try {
    const hostState = new Promise(r => h.once('host:state', r));
    assert.deepStrictEqual(await new Promise(r => h.emit('host:watch', { code, token: t }, r)), { ok: true });
    const hb = (await hostState).quiz.branding;
    assert.deepStrictEqual({ ...hb, bgImage: 0 }, { ...info.branding, scale: 150, overlay: 60, bgImage: 0 });
    assert.match(hb.bgImage, new RegExp(`^/img/${code}/[\\w-]+$`));
    const bgr = await fetch(base + hb.bgImage); // a imagem de fundo é validada e servida como o logo
    assert.strictEqual(bgr.headers.get('content-type'), 'image/png');
    assert.strictEqual(bgr.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(Buffer.from(await bgr.arrayBuffer()).equals(bg));
    const st = new Promise(r => p.once('state', r));
    assert.ok((await new Promise(r => p.emit('join', { code, name: 'Ana' }, r))).ok);
    const ps = await st;
    assert.deepStrictEqual(ps.quiz.branding, info.branding);
    assert.ok(!JSON.stringify(ps).includes(hb.bgImage), 'o celular não recebe a imagem de fundo');
    // primeira pergunta: telão com imagem e celular com o tema (sem imagem)
    const hq = new Promise(r => h.on('host:state', s => { if (s.phase === 'question') r(s); }));
    const pq = new Promise(r => p.on('state', s => { if (s.phase === 'question') r(s); }));
    assert.deepStrictEqual(await new Promise(r => h.emit('host:action', { action: 'next' }, r)), { ok: true });
    assert.deepStrictEqual((await hq).quiz.branding, hb);
    const pqs = await pq;
    assert.deepStrictEqual(pqs.quiz.branding, info.branding);
    assert.ok(!JSON.stringify(pqs).includes(hb.bgImage));
    // celular que entra durante a pergunta vê a tela de nome no tema
    const iq = await (await fetch(`${base}/api/sessions/${code}/info`)).json();
    assert.strictEqual(iq.phase, 'question');
    assert.deepStrictEqual(iq.branding, info.branding);
    // encerrado: "Este quiz já foi encerrado" também no tema do quiz (/info leva o tema)
    const pe = new Promise(r => p.on('state', s => { if (s.phase === 'ended') r(s); }));
    await new Promise(r => h.emit('host:action', { action: 'end' }, r));
    assert.deepStrictEqual((await pe).quiz.branding, info.branding);
    assert.deepStrictEqual((await (await fetch(`${base}/api/sessions/${code}/info`)).json()).branding, info.branding);
  } finally { h.close(); p.close(); }
});

test('H08: imagem de fundo inválida (SVG, GIF, MIME trocado, URL externa, grande demais) é descartada sem recusar a sessão', async () => {
  const t = await getToken('10.0.10.4');
  const bad = [
    'data:image/svg+xml;base64,' + Buffer.from('<svg/>').toString('base64'),
    'data:image/gif;base64,' + Buffer.from('GIF89a\x01\x00\x01\x00', 'latin1').toString('base64'),
    'data:image/png;base64,' + Buffer.from('<html>x</html>').toString('base64'),
    'https://externo.example/x.jpg',
    dataUrl(noisyLogo(320)),
  ];
  for (const bgImage of bad) {
    const r = await startSession(t, brandQuiz({ enabled: true, bg: '#0b4fa8', bgImage }));
    assert.ok(r.code, bgImage.slice(0, 30));
    const { io: ioc } = require('socket.io-client');
    const h = await new Promise(res => { const c = ioc(base, { transports: ['websocket'], forceNew: true }); c.on('connect', () => res(c)); });
    try {
      const hs = new Promise(res => h.once('host:state', res));
      await new Promise(res => h.emit('host:watch', { code: r.code, token: t }, res));
      assert.strictEqual((await hs).quiz.branding.bgImage, null, bgImage.slice(0, 30));
    } finally { h.close(); }
  }
});

test('H04 (crit. 7 da 3.0.0): marca desligada não expõe logo nem imagem em /info', async () => {
  const t = await getToken('10.0.10.2');
  const { code } = await startSession(t, brandQuiz({ enabled: false, bg: '#0b4fa8', logo: dataUrl(testLogo()), bgImage: dataUrl(testLogo()) }));
  const info = await (await fetch(`${base}/api/sessions/${code}/info`)).json();
  assert.strictEqual(info.branding, null);
  // quiz antigo, sem o campo: sessão abre normalmente, com a capa padrão
  const old = await startSession(t, { title: 'Antigo', questions: [{ text: 'P', options: [{ text: 'A', correct: true }, { text: 'B' }] }] });
  assert.strictEqual((await (await fetch(`${base}/api/sessions/${old.code}/info`)).json()).branding, null);
});

test('H01: logo inválido (SVG) e fonte fora da lista são descartados sem recusar a sessão (PD-12)', async () => {
  const t = await getToken('10.0.10.3');
  const svg = 'data:image/svg+xml;base64,' + Buffer.from('<svg/>').toString('base64');
  const r = await startSession(t, brandQuiz({ enabled: true, bg: '#ffe680', logo: svg, font: 'comic', scale: 999 }));
  assert.ok(r.code);
  const info = await (await fetch(`${base}/api/sessions/${r.code}/info`)).json();
  assert.deepStrictEqual(info.branding, { enabled: true, theme: 'custom', bg: '#ffe680', textColor: '#000000', font: 'atkinson', logo: null, logoPlate: 'auto', plate: false });
});

test('C01: quiz com contraste < 4,5:1 enviado direto à API: 400 com a pendência e sala não criada', async () => {
  const t = await getToken('10.0.10.5');
  const before = (await (await fetch(`${base}/api/sessions`, { headers: auth(t) })).json()).length;
  const r = await fetch(`${base}/api/sessions`, { method: 'POST', headers: { ...auth(t), 'content-type': 'application/json' },
    body: JSON.stringify({ quiz: brandQuiz({ enabled: true, theme: 'custom', bg: '#ffffff', textColor: '#ffff00' }) }) });
  assert.strictEqual(r.status, 400);
  const body = await r.json();
  assert.strictEqual(body.error, 'Corrija o quiz antes de iniciar.');
  assert.deepStrictEqual(body.errors, ['Aparência: o texto tem contraste de 1,0:1 com o fundo. O mínimo é 4,5:1.']);
  assert.strictEqual((await (await fetch(`${base}/api/sessions`, { headers: auth(t) })).json()).length, before);
  // com a cor sugerida (preto) a sala abre; um tema pronto também
  assert.ok((await startSession(t, brandQuiz({ enabled: true, theme: 'custom', bg: '#ffffff', textColor: '#000000' }))).code);
  assert.ok((await startSession(t, brandQuiz({ enabled: true, theme: 'quizhiro' }))).code);
});

test('H06: as 4 fontes servidas pelo próprio servidor como font/woff2, no teto de peso, com as licenças OFL', async () => {
  const sizes = {};
  for (const f of ['atkinson-next-var', 'montserrat-latin-var', 'domine-var', 'oswald-var']) {
    const r = await fetch(`${base}/fonts/${f}.woff2`);
    assert.strictEqual(r.status, 200, f);
    assert.strictEqual(r.headers.get('content-type'), 'font/woff2', f);
    const buf = Buffer.from(await r.arrayBuffer());
    assert.strictEqual(buf.toString('latin1', 0, 4), 'wOF2', f);
    sizes[f] = buf.length;
  }
  for (const f of ['montserrat-latin-var', 'domine-var', 'oswald-var']) assert.ok(sizes[f] <= 90 * 1024, `${f}: ${sizes[f]} bytes`);
  assert.ok(sizes['montserrat-latin-var'] + sizes['domine-var'] + sizes['oswald-var'] <= 250 * 1024, JSON.stringify(sizes));
  for (const lic of ['OFL', 'OFL-montserrat', 'OFL-domine', 'OFL-oswald']) {
    const r = await fetch(`${base}/fonts/${lic}.txt`);
    assert.strictEqual(r.status, 200, lic);
    assert.match(await r.text(), /SIL OPEN FONT LICENSE Version 1\.1/, lic);
  }
});

test('H10/X15/K10/T10/C08: versão 5.3.0 vem do package.json e não aparece escrita à mão no cliente', async () => {
  const pkg = require('./package.json');
  assert.strictEqual(pkg.version, '5.3.0');
  const r = await fetch(`${base}/api/version`);
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(await r.json(), { version: '5.3.0' });
  const fs = require('fs');
  for (const f of ['admin.html', 'editor.html', 'host.html', 'play.html', 'preview.html', 'common.js', 'editor.js', 'host.js', 'play-ui.js', 'branding.js', 'contrast.js',
    'live.js', 'control.html', 'control.js', 'launch.html']) { // + 4.1
    assert.ok(!fs.readFileSync(require('path').join(__dirname, f), 'utf8').includes(pkg.version), `${f} não pode ter a versão escrita à mão`);
  }
  // só o /admin busca a versão; telão, celular e prévia não
  for (const f of ['host.html', 'host.js', 'live.js', 'control.html', 'control.js', 'launch.html', 'play.html', 'play-ui.js', 'preview.html']) {
    assert.ok(!fs.readFileSync(require('path').join(__dirname, f), 'utf8').includes('/api/version'), f);
  }
  assert.match(fs.readFileSync(require('path').join(__dirname, 'admin.html'), 'utf8'), /fetch\('\/api\/version'\)/);
});
test('L01: GET /favicon.svg responde 200 image/svg+xml com cache público; /favicon.ico continua 204', async () => {
  const r = await fetch(`${base}/favicon.svg`);
  assert.strictEqual(r.status, 200);
  assert.match(r.headers.get('content-type'), /^image\/svg\+xml/);
  assert.strictEqual(r.headers.get('cache-control'), 'public, max-age=600');
  const body = await r.text();
  for (const c of ['#b9def5', '#17324d', '#ff6b3d']) assert.ok(body.includes(c), c); // ícone do Hiroka (5.3)
  assert.match(body, /aria-label="Hiroka"/);
  assert.strictEqual((await fetch(`${base}/simbolo.svg`)).status, 200);
  assert.strictEqual((await fetch(`${base}/fonts/outfit-var.woff2`)).status, 200);
  assert.strictEqual((await fetch(`${base}/favicon.ico`)).status, 204);
  assert.strictEqual((await fetch(`${base}/tools/woff2.js`)).status, 404);
  assert.strictEqual((await fetch(`${base}/docs/logo/conceito-B-icone.svg`)).status, 404);
});

test('5.0: pdf.js servido pelo próprio app (importar PowerPoint salvo em PDF), como JavaScript', async () => {
  for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
    const r = await fetch(`${base}/js/${f}`);
    assert.strictEqual(r.status, 200, f);
    assert.match(r.headers.get('content-type'), /javascript/, f);
    assert.ok((await r.text()).length > 100000, f);
  }
  const pkg = require('./package.json');
  assert.match(pkg.dependencies['pdfjs-dist'], /^\d+\.\d+\.\d+$/, 'versão fixa');
});

test('5.4: excluir sala ao vivo avisa telão e participante, tira a sala e exige login', async () => {
  const { io: ioc } = require('socket.io-client');
  const t = await getToken('10.0.9.1');
  const quiz = { title: 'Teste', questions: [{ text: 'P', options: [{ text: 'A', correct: true }, { text: 'B' }] }] };
  const { code } = await (await fetch(`${base}/api/sessions`, { method: 'POST', headers: { ...auth(t), 'content-type': 'application/json' }, body: JSON.stringify({ quiz }) })).json();
  const connect = () => new Promise(r => { const c = ioc(base, { transports: ['websocket'], forceNew: true }); c.on('connect', () => r(c)); });
  const h = await connect(), p = await connect();
  try {
    await new Promise(r => h.emit('host:watch', { code, token: t }, r));
    assert.ok(!(await new Promise(r => p.emit('join', { code, name: 'Ana' }, r))).error);
    const closed = c => new Promise((r, j) => { const tm = setTimeout(() => j(new Error('sem session:closed')), 3000); c.on('session:closed', () => { clearTimeout(tm); r(); }); });
    const both = Promise.all([closed(h), closed(p)]);
    assert.strictEqual((await fetch(`${base}/api/sessions/${code}`, { method: 'DELETE' })).status, 401);
    assert.strictEqual((await fetch(`${base}/api/sessions/${code}`, { method: 'DELETE', headers: auth(t) })).status, 200);
    await both;
    const list = await (await fetch(`${base}/api/sessions`, { headers: auth(t) })).json();
    assert.ok(!list.some(s => s.code === code));
    assert.strictEqual((await fetch(`${base}/api/sessions/${code}`, { method: 'DELETE', headers: auth(t) })).status, 404);
  } finally { h.close(); p.close(); }
});
