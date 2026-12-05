'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createLoginLimiter } = require('./loginlimit');

const MIN = 60e3;
const make = () => {
  let t = 1_000_000;
  const clock = { now: () => t, advance: ms => { t += ms; } };
  const lim = createLoginLimiter({ maxAttempts: 5, windowMs: 15 * MIN, blockMs: 15 * MIN, now: clock.now });
  return { lim, clock };
};

test('abaixo do limite: login certo zera o contador', () => {
  const { lim } = make();
  for (let i = 0; i < 4; i++) assert.strictEqual(lim.fail('A').blocked, false);
  assert.strictEqual(lim.check('A'), null);
  lim.success('A');
  // contador zerado: precisa de 5 novos erros para bloquear
  for (let i = 0; i < 4; i++) assert.strictEqual(lim.fail('A').blocked, false);
  assert.strictEqual(lim.check('A'), null);
});

test('5ª senha errada bloqueia por 15 min; até a senha certa recebe bloqueio', () => {
  const { lim, clock } = make();
  for (let i = 0; i < 4; i++) lim.fail('A');
  const r = lim.fail('A');
  assert.strictEqual(r.blocked, true);
  assert.strictEqual(r.attempts, 5);
  assert.strictEqual(r.retryAfterSec, 15 * 60);
  clock.advance(5 * MIN);
  assert.deepStrictEqual(lim.check('A'), { retryAfterSec: 10 * 60 });
});

test('outro IP não é afetado', () => {
  const { lim } = make();
  for (let i = 0; i < 5; i++) lim.fail('A');
  assert.ok(lim.check('A'));
  assert.strictEqual(lim.check('B'), null);
});

test('fim do bloqueio libera o IP e começa do zero', () => {
  const { lim, clock } = make();
  for (let i = 0; i < 5; i++) lim.fail('A');
  clock.advance(15 * MIN);
  assert.strictEqual(lim.check('A'), null);
  assert.strictEqual(lim.fail('A').attempts, 1);
});

test('janela deslizante: erros com mais de 15 min não contam', () => {
  const { lim, clock } = make();
  for (let i = 0; i < 4; i++) lim.fail('A');
  clock.advance(15 * MIN + 1);
  assert.strictEqual(lim.fail('A').attempts, 1);
});

test('tentativas em sequência síncrona (como requisições em paralelo): só 5 são avaliadas', () => {
  const { lim } = make();
  let evaluated = 0, rejected = 0;
  for (let i = 0; i < 10; i++) {
    if (lim.check('A')) { rejected++; continue; }
    evaluated++;
    lim.fail('A');
  }
  assert.strictEqual(evaluated, 5);
  assert.strictEqual(rejected, 5);
});

test('limpeza remove registros vencidos da memória', () => {
  const { lim, clock } = make();
  for (let i = 0; i < 1000; i++) lim.fail('10.0.' + Math.floor(i / 250) + '.' + (i % 250));
  for (let i = 0; i < 5; i++) lim.fail('bloqueado');
  assert.strictEqual(lim.size, 1001);
  clock.advance(15 * MIN + 1);
  lim.sweep();
  assert.strictEqual(lim.size, 0);
});
