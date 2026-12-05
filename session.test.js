'use strict';
// Cópia de segurança (snapshot) e restauração da sessão ao vivo, sem servidor de verdade.
const test = require('node:test');
const assert = require('node:assert');
const { SessionManager, sanitizeSnapshot, ENDED_TTL_MS, MAX_AGE_MS } = require('./session');
const { normalizeQuiz } = require('./quiz');

const fakeIo = () => {
  const emitted = [];
  return {
    emitted,
    to: room => ({ emit: (ev, data) => emitted.push({ room, ev, data }) }),
    sockets: { sockets: new Map(), adapter: { rooms: new Map() } },
  };
};
let nextId = 0;
const fakeSocket = () => ({ id: 's' + (++nextId), data: {}, join() {}, leave() {}, emit() {} });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const roundTrip = v => JSON.parse(JSON.stringify(v)); // como fica depois de passar pelo localStorage

const makeQuiz = (extra = {}) => normalizeQuiz({
  title: 'Quiz de teste',
  questions: [
    { id: 'q1', text: 'Um', points: 1000, timeLimit: 20, options: [{ id: 'a', text: 'A', correct: true }, { id: 'b', text: 'B' }] },
    { id: 'q2', text: 'Dois', points: 500, timeLimit: 10, options: [{ id: 'c', text: 'C', correct: true }, { id: 'd', text: 'D' }] },
  ],
  ...extra,
});

test('restaura após a revelação mantendo código, participantes, pontuações e pergunta atual', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz());
  const ana = fakeSocket(), bia = fakeSocket();
  const ja = s.join(ana, { name: 'Ana' });
  s.join(bia, { name: 'Bia' });
  s.action('next');
  assert.deepStrictEqual(s.answer(ana, ['a']), { ok: true });
  assert.deepStrictEqual(s.answer(bia, ['b']), { ok: true });
  s.action('closeQuestion');
  assert.strictEqual(s.phase, 'reveal');

  const { session: r, restored } = new SessionManager(fakeIo()).restore(roundTrip(s.snapshot()));
  assert.strictEqual(restored, true);
  assert.strictEqual(r.code, s.code);
  assert.strictEqual(r.sessionId, s.sessionId);
  assert.strictEqual(r.phase, 'reveal');
  assert.strictEqual(r.index, 0);
  assert.strictEqual(r.participants.size, 2);
  assert.deepStrictEqual(r.toResult(), s.toResult()); // mesmo resultado, inclusive respostas e ranking

  // o participante volta com o mesmo token, sem digitar o nome
  assert.deepStrictEqual(r.join(fakeSocket(), { token: ja.token }), { ok: true, token: ja.token, name: 'Ana' });
  // nome já usado continua bloqueado para novos participantes
  assert.match(r.join(fakeSocket(), { name: 'ana' }).error, /em uso/);

  // a sessão restaurada continua funcionando até o fim
  r.action('next'); // classificação
  assert.strictEqual(r.phase, 'leaderboard');
  r.action('next'); // pergunta 2
  assert.strictEqual(r.phase, 'question');
  assert.strictEqual(r.index, 1);
  r.action('end');
  s.action('end');
  assert.strictEqual(r.toResult().participants.find(p => p.name === 'Ana').score, 1000);
});

test('pergunta em andamento volta pausada, com tempo cheio e respostas já dadas', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz());
  const ana = fakeSocket(), bia = fakeSocket();
  s.join(ana, { name: 'Ana' });
  const jb = s.join(bia, { name: 'Bia' });
  s.action('next');
  s.answer(ana, ['a']);
  const snap = roundTrip(s.snapshot());
  s.action('end');

  const { session: r } = new SessionManager(fakeIo()).restore(snap);
  assert.strictEqual(r.phase, 'question');
  assert.strictEqual(r.paused, true);
  assert.strictEqual(r.remainingMs, 20000);
  const anaP = [...r.participants.values()].find(p => p.name === 'Ana');
  assert.deepStrictEqual(anaP.answers.q1.ids, ['a']);

  const bia2 = fakeSocket();
  assert.ok(r.join(bia2, { token: jb.token }).ok);
  assert.match(r.answer(bia2, ['a']).error, /pausado/);
  r.action('resume');
  assert.deepStrictEqual(r.answer(bia2, ['b']), { ok: true });
  r.action('end');
  assert.strictEqual(r.phase, 'ended');
});

test('sessão encerrada restaurada continua exportável e com prazo de 6 h', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz());
  s.join(fakeSocket(), { name: 'Ana' });
  s.action('next');
  s.action('end');
  const { session: r } = new SessionManager(fakeIo()).restore(roundTrip(s.snapshot()));
  assert.strictEqual(r.phase, 'ended');
  assert.strictEqual(r.endedAt, s.endedAt);
  assert.strictEqual(r.expiresAt(), Math.min(s.endedAt + ENDED_TTL_MS, s.createdAt + MAX_AGE_MS));
  assert.deepStrictEqual(r.toResult(), s.toResult());
});

test('código já em uso: mesma sessão é ignorada, outra sessão é recusada (409)', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz());
  const snap = roundTrip(s.snapshot());
  const m = new SessionManager(fakeIo());
  assert.strictEqual(m.restore(snap).restored, true);
  assert.strictEqual(m.restore(snap).restored, false);
  assert.throws(() => m.restore({ ...snap, sessionId: 'outra' }), e => e.status === 409);
});

test('cópia inválida é recusada com 400', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz());
  const snap = roundTrip(s.snapshot());
  const m = new SessionManager(fakeIo());
  for (const bad of [null, {}, { ...snap, v: 2 }, { ...snap, code: 'abc' }, { ...snap, code: 'IIIIII' }, { ...snap, quiz: { title: 'x', questions: [] } }]) {
    assert.throws(() => m.restore(bad), e => e.status === 400);
  }
  assert.throws(() => m.restore({ ...snap, createdAt: Date.now() - MAX_AGE_MS - 1000 }), e => e.status === 410);
});

test('sanitização: descarta respostas inválidas, tokens repetidos e limita números', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz());
  const snap = roundTrip(s.snapshot());
  snap.phase = 'reveal';
  snap.index = 99; // fora do intervalo → volta para a sala de espera
  snap.participants = [
    { id: 'p1', token: 't1', name: '<Ana>', joinedAt: 1, score: -50, answers: { q1: { ids: ['a', 'zzz'], points: 999999, elapsedMs: 1e9 }, qX: { ids: ['a'] } } },
    { id: 'p2', token: 't1', name: 'Bia' },   // token repetido
    { id: 'p3', token: 't3', name: 'X' },     // nome curto demais
    { id: 'p4', token: 't4', name: 'ANA' },   // nome repetido
  ];
  const d = sanitizeSnapshot(snap);
  assert.strictEqual(d.phase, 'lobby');
  assert.strictEqual(d.index, -1);
  assert.strictEqual(d.participants.length, 1);
  const p = d.participants[0];
  assert.strictEqual(p.name, 'Ana'); // limpo como na entrada (sem < >)
  assert.strictEqual(p.score, 0);
  assert.deepStrictEqual(Object.keys(p.answers), ['q1']);
  assert.deepStrictEqual(p.answers.q1, { ids: ['a'], elapsedMs: 20000, correct: false, points: 1000 });
});

test('imagens: data URL enviada pelo telão é servida de novo; referência antiga é descartada', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const s = new SessionManager(fakeIo()).create(makeQuiz());
  const snap = roundTrip(s.snapshot());
  snap.quiz.questions[0].image = png;
  snap.quiz.questions[1].image = `/img/${s.code}/antiga`;
  const { session: r } = new SessionManager(fakeIo()).restore(snap);
  assert.strictEqual(r.images.size, 1);
  assert.match(r.questions[0].image, new RegExp(`^/img/${r.code}/`));
  assert.strictEqual(r.questions[1].image, null);
});

test('snapshot é enviado ao telão só quando há telão conectado', async () => {
  const io = fakeIo();
  const s = new SessionManager(io).create(makeQuiz());
  s.join(fakeSocket(), { name: 'Ana' });
  await sleep(1150);
  assert.ok(!io.emitted.some(e => e.ev === 'host:snapshot'));
  io.sockets.adapter.rooms.set(s.hostRoom, new Set(['h1']));
  s.join(fakeSocket(), { name: 'Bia' });
  await sleep(1150);
  const snaps = io.emitted.filter(e => e.ev === 'host:snapshot');
  assert.strictEqual(snaps.length, 1);
  assert.strictEqual(snaps[0].room, s.hostRoom);
  assert.strictEqual(snaps[0].data.participants.length, 2);
  assert.ok(snaps[0].data.participants.every(p => p.token)); // tokens necessários para a reconexão
});
