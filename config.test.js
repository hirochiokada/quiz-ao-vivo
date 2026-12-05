'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadConfig, parseTrustProxy } = require('./config');

const PW = 'uma-senha-forte-123';

test('ADMIN_PASSWORD ausente ou vazia impede a subida, com mensagem clara', () => {
  for (const env of [{}, { ADMIN_PASSWORD: '' }]) {
    const { errors } = loadConfig(env);
    assert.strictEqual(errors.length, 1);
    assert.match(errors[0], /ADMIN_PASSWORD/);
    assert.match(errors[0], /12 caracteres/);
  }
});

test('ADMIN_PASSWORD com menos de 12 caracteres é recusada e não aparece na mensagem', () => {
  for (const pw of ['admin', '12345678901']) {
    const { errors } = loadConfig({ ADMIN_PASSWORD: pw });
    assert.strictEqual(errors.length, 1);
    assert.ok(!errors[0].includes(pw), 'a senha não pode aparecer no log');
    assert.match(errors[0], new RegExp(`\\(${pw.length} caracteres\\)`));
  }
});

test('senha válida (12+) e padrões de segurança', () => {
  const { config, errors, warnings } = loadConfig({ ADMIN_PASSWORD: '123456789012' });
  assert.deepStrictEqual(errors, []);
  assert.deepStrictEqual(warnings, []);
  assert.strictEqual(config.adminPassword, '123456789012');
  assert.strictEqual(config.trustProxy, 1);          // Render: 1 proxy na frente
  assert.strictEqual(config.enableLoadTest, false);   // teste de carga desligado por padrão
  assert.strictEqual(config.loginMaxAttempts, 5);
  assert.strictEqual(config.loginWindowMs, 15 * 60e3);
  assert.strictEqual(config.loginBlockMs, 15 * 60e3);
});

test('limites de login configuráveis; valores inválidos impedem a subida', () => {
  const ok = loadConfig({ ADMIN_PASSWORD: PW, LOGIN_MAX_ATTEMPTS: '3', LOGIN_WINDOW_MINUTES: '10', LOGIN_BLOCK_MINUTES: '30' });
  assert.deepStrictEqual(ok.errors, []);
  assert.strictEqual(ok.config.loginMaxAttempts, 3);
  assert.strictEqual(ok.config.loginWindowMs, 10 * 60e3);
  assert.strictEqual(ok.config.loginBlockMs, 30 * 60e3);
  for (const v of ['0', '-1', 'abc', '2.5']) {
    const bad = loadConfig({ ADMIN_PASSWORD: PW, LOGIN_MAX_ATTEMPTS: v });
    assert.strictEqual(bad.errors.length, 1, `deveria recusar LOGIN_MAX_ATTEMPTS=${v}`);
    assert.match(bad.errors[0], /LOGIN_MAX_ATTEMPTS/);
  }
});

test('ENABLE_LOAD_TEST só liga com valor explícito', () => {
  for (const v of ['true', 'TRUE', '1', 'sim']) assert.strictEqual(loadConfig({ ADMIN_PASSWORD: PW, ENABLE_LOAD_TEST: v }).config.enableLoadTest, true);
  for (const v of ['', 'false', '0', 'nao']) assert.strictEqual(loadConfig({ ADMIN_PASSWORD: PW, ENABLE_LOAD_TEST: v }).config.enableLoadTest, false);
});

test('TRUST_PROXY: número, false, lista; "true" gera aviso', () => {
  const w = [];
  assert.strictEqual(parseTrustProxy(undefined, w), 1);
  assert.strictEqual(parseTrustProxy('', w), 1);
  assert.strictEqual(parseTrustProxy('0', w), 0);
  assert.strictEqual(parseTrustProxy('2', w), 2);
  assert.strictEqual(parseTrustProxy('false', w), false);
  assert.strictEqual(parseTrustProxy('loopback, 10.0.0.0/8', w), 'loopback, 10.0.0.0/8');
  assert.strictEqual(w.length, 0);
  assert.strictEqual(parseTrustProxy('true', w), true);
  assert.strictEqual(w.length, 1);
  assert.match(w[0], /forj/);
});
