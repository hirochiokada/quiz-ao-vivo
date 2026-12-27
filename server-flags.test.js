'use strict';
// Subida do servidor sem senha válida e teste de carga ligado por ENABLE_LOAD_TEST.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');

const startWith = env => spawnSync(process.execPath, ['server.js'], {
  cwd: __dirname,
  // ambiente mínimo (sem herdar ADMIN_PASSWORD de quem roda os testes); SystemRoot é necessário no Windows
  env: { PATH: process.env.PATH, ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}), PORT: '0', ...env },
  encoding: 'utf8', timeout: 15000,
});

test('servidor não sobe sem ADMIN_PASSWORD', () => {
  const r = startWith({});
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /ADMIN_PASSWORD é obrigatória/);
});

test('servidor não sobe com senha curta e não mostra a senha no log', () => {
  const r = startWith({ ADMIN_PASSWORD: 'curta-123' });
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /pelo menos 12 caracteres/);
  assert.ok(!(r.stderr + r.stdout).includes('curta-123'));
});

test('servidor não sobe com TRUST_PROXY inválido', () => {
  const r = startWith({ ADMIN_PASSWORD: 'senha-de-teste-123', TRUST_PROXY: 'isto-nao-e-ip' });
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /TRUST_PROXY/);
});

test('H25/K01: log de inicialização mostra "Hiroka Eventos <versão do package.json>"', () => {
  const r = spawnSync(process.execPath, ['server.js'], {
    cwd: __dirname,
    env: { PATH: process.env.PATH, ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}), PORT: '0', ADMIN_PASSWORD: 'senha-de-teste-123' },
    encoding: 'utf8', timeout: 4000, // o servidor fica no ar: é encerrado depois de subir
  });
  assert.ok(r.stdout.includes(`Hiroka Eventos ${require('./package.json').version} rodando`), r.stdout + r.stderr);
});

// --- teste de carga ligado (no mesmo processo dos testes)
const PASSWORD = 'senha-de-teste-123';
process.env.ADMIN_PASSWORD = PASSWORD;
process.env.ENABLE_LOAD_TEST = 'true';
process.env.TRUST_PROXY = '1';
const { server, io } = require('./server');
let base;
before(() => new Promise(r => server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
after(() => { if (server.closeAllConnections) server.closeAllConnections(); io.close(); });

test('teste de carga ligado: página abre, mas o código dos robôs exige token válido', async () => {
  assert.strictEqual((await fetch(`${base}/teste-carga`)).status, 200);
  assert.strictEqual((await fetch(`${base}/api/load-test/stress.js`)).status, 401);
  assert.strictEqual((await fetch(`${base}/api/load-test/stress.js`, { headers: { authorization: 'Bearer token-falso' } })).status, 401);
  const { token } = await (await fetch(`${base}/api/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: PASSWORD }),
  })).json();
  const js = await fetch(`${base}/api/load-test/stress.js`, { headers: { authorization: 'Bearer ' + token } });
  assert.strictEqual(js.status, 200);
  const body = await js.text();
  assert.match(body, /^const MAX_BOTS = 250;/);
  assert.match(body, /function makeBot/);
});
