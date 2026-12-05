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

test('restauração exige login e valida a cópia', async () => {
  const t = await getToken('10.0.7.1');
  const post = (body, headers = {}) => fetch(`${base}/api/sessions/restore`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  assert.strictEqual((await post({ snapshot: {} })).status, 401);
  const bad = await post({ snapshot: { v: 1, code: 'XX' } }, auth(t));
  assert.strictEqual(bad.status, 400);
  assert.ok((await bad.json()).error);
});
