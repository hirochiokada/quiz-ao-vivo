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

test('H05: dois pedidos de avanço para a mesma etapa avançam uma vez só', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz());
  s.join(fakeSocket(), { name: 'Ana' });
  const at = () => ({ phase: s.phase, index: s.index });
  let from = at(); // sala de espera
  s.action('next', { from }); s.action('next', { from });
  assert.deepStrictEqual(at(), { phase: 'question', index: 0 });
  s.action('closeQuestion');
  from = at(); // revelação da 1
  s.action('next', { from }); s.action('next', { from }); s.action('next', { from });
  assert.deepStrictEqual(at(), { phase: 'leaderboard', index: 0 }); // não pulou a classificação
  s.action('next', { from: at() });
  assert.deepStrictEqual(at(), { phase: 'question', index: 1 });
  // sem "from" (ou com valor inválido) continua avançando como antes
  s.action('next', null);
  assert.strictEqual(s.phase, 'reveal');
  s.action('end');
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

// ---------- marca do cliente (H15) e métricas (H26)
const { testLogo, dataUrl } = require('./tools/png');
const logoBuf = testLogo();
const LOGO = dataUrl(logoBuf);
const BRAND = { enabled: true, bg: '#0B4FA8', logo: LOGO, logoPlate: 'auto', scope: 'all', logoLum: 0.8, logoOpaque: false }; // logo claro: sem placa sobre azul

test('H15 (crit. 8): sessão guarda o branding, separa o logo em /img e o envia ao telão e aos celulares', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz({ branding: BRAND }));
  const b = s.quiz.branding;
  assert.strictEqual(b.bg, '#0b4fa8');
  assert.strictEqual(b.scope, 'all');
  assert.strictEqual(b.logoPlate, 'auto');
  const m = new RegExp(`^/img/${s.code}/([\\w-]+)$`).exec(b.logo);
  assert.ok(m, `logo vira /img/<código>/<id>: ${b.logo}`);
  const img = s.images.get(m[1]);
  assert.strictEqual(img.type, 'image/png');
  assert.ok(img.buf.equals(logoBuf), 'mesmo conteúdo enviado');
  const view = { enabled: true, bg: '#0b4fa8', logo: b.logo, logoPlate: 'auto', scope: 'all', plate: false };
  assert.deepStrictEqual(s.baseView().quiz.branding, view);
  assert.deepStrictEqual(s.hostView().quiz.branding, view);
  const ana = fakeSocket();
  s.join(ana, { name: 'Ana' });
  assert.deepStrictEqual(s.viewFor([...s.participants.values()][0]).quiz.branding, view);
  // placa automática: logo escuro sobre azul-marinho
  const navy = new SessionManager(fakeIo()).create(makeQuiz({ branding: { ...BRAND, bg: '#1d2a6b', logoLum: 0.02 } }));
  assert.strictEqual(navy.baseView().quiz.branding.plate, true);
});

test('H15 (crit. 7): marca desligada não separa nem serve o logo e não aparece no estado', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz({ branding: { ...BRAND, enabled: false } }));
  assert.strictEqual(s.images.size, 0);
  assert.strictEqual(s.quiz.branding.logo, null);
  assert.strictEqual(s.baseView().quiz.branding, null);
  assert.strictEqual(s.hostView().quiz.branding, null);
});

test('H14/H15 (crit. 9): quiz antigo sem branding inicia com a aparência padrão', () => {
  const s = new SessionManager(fakeIo()).create(normalizeQuiz({ title: 'Antigo', questions: makeQuiz().questions }));
  assert.strictEqual(s.quiz.branding.enabled, false);
  assert.strictEqual(s.baseView().quiz.branding, null);
});

test('H15 (crit. 8): restauração preserva cor, abrangência, fundo do logo e repõe o logo do quiz local', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz({ branding: { ...BRAND, scope: 'entry', logoPlate: 'white' } }));
  s.join(fakeSocket(), { name: 'Ana' });
  const snap = roundTrip(s.snapshot());
  assert.match(snap.quiz.branding.logo, /^\/img\//); // a cópia não leva a imagem
  // como o telão faz em withLocalImages: logo atual do quiz salvo no navegador
  const withLogo = roundTrip(snap);
  Object.assign(withLogo.quiz.branding, { logo: LOGO, logoLum: 0.02, logoOpaque: false });
  const { session: r } = new SessionManager(fakeIo()).restore(withLogo);
  const v = r.baseView().quiz.branding;
  assert.strictEqual(v.bg, '#0b4fa8');
  assert.strictEqual(v.scope, 'entry');
  assert.strictEqual(v.logoPlate, 'white');
  assert.match(v.logo, new RegExp(`^/img/${r.code}/`));
  assert.ok(r.images.get(v.logo.split('/').pop()).buf.equals(logoBuf));
  // quiz local sem o logo (removido ou excluído): volta com a cor e sem logo, sem erro
  const noLogo = roundTrip(snap);
  noLogo.quiz.branding.logo = null;
  const { session: r2 } = new SessionManager(fakeIo()).restore(noLogo);
  assert.deepStrictEqual(r2.baseView().quiz.branding, { enabled: true, bg: '#0b4fa8', logo: null, logoPlate: 'white', scope: 'entry', plate: false });
  // referência /img antiga que sobrou na cópia é descartada (não aponta para imagem inexistente)
  const { session: r3 } = new SessionManager(fakeIo()).restore(snap);
  assert.strictEqual(r3.baseView().quiz.branding.logo, null);
  assert.strictEqual(r3.images.size, 0);
});

test('H15: cópia de segurança antiga (sessão da 1.0.0, sem branding) restaura com a aparência padrão', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz());
  const snap = roundTrip(s.snapshot());
  delete snap.quiz.branding;
  const { session: r } = new SessionManager(fakeIo()).restore(snap);
  assert.strictEqual(r.baseView().quiz.branding, null);
  assert.strictEqual(r.quiz.branding.enabled, false);
});

const captureLog = fn => {
  const lines = [], orig = console.log;
  console.log = (...a) => lines.push(a.join(' '));
  try { fn(); } finally { console.log = orig; }
  return lines.map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(x => x && x.metrica === 'sessao_encerrada');
};

test('H26: métrica com marca, abrangência e respostas com troca; valor inválido do celular é ignorado', () => {
  const quiz = makeQuiz({ branding: BRAND });
  quiz.questions.push(...Array.from({ length: 4 }, (_, i) => ({ id: 'x' + i, text: 'Extra ' + i, image: null, timeLimit: 20, points: 100, multiple: false, showRanking: false,
    options: [{ id: 'y' + i, text: 'S', correct: true }, { id: 'z' + i, text: 'N', correct: false }] })));
  const s = new SessionManager(fakeIo()).create(quiz);
  const a = fakeSocket(), b = fakeSocket();
  s.join(a, { name: 'Ana' }); s.join(b, { name: 'Bia' });
  // 5 perguntas × 2 participantes = 10 respostas; 2 com troca; inválidos contam como sem troca
  const trocasA = [1, 0, -3, 'muitas', 1e9], trocasB = [0, 2, 0.5, null, undefined];
  for (let i = 0; i < 5; i++) {
    s.action('next', { from: { phase: s.phase, index: s.index } });
    if (s.phase === 'leaderboard') s.action('next');
    assert.strictEqual(s.phase, 'question');
    const ids = s.question.options.map(o => o.id);
    assert.deepStrictEqual(s.answer(a, [ids[0]], trocasA[i]), { ok: true });
    assert.deepStrictEqual(s.answer(b, [ids[1]], trocasB[i]), { ok: true });
    s.action('closeQuestion');
  }
  const [m] = captureLog(() => s.action('end'));
  assert.ok(m, 'linha sessao_encerrada');
  assert.strictEqual(m.marca, true);
  assert.strictEqual(m.marcaEscopo, 'all');
  assert.strictEqual(m.respostas, 10);
  assert.strictEqual(m.respostasComTroca, 2);
  assert.strictEqual(m.participantes, 2);
  const txt = JSON.stringify(m);
  for (const secret of ['Ana', 'Bia', 'Extra', [...s.participants.values()][0].token]) assert.ok(!txt.includes(secret), `sem dados pessoais/textos: ${secret}`);
  // a troca sobrevive à cópia de segurança
  const { session: r } = new SessionManager(fakeIo()).restore(roundTrip(s.snapshot()));
  assert.strictEqual(r.metrics().respostasComTroca, 2);
});

test('H26: sem marca, marca false e escopo null', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz());
  s.join(fakeSocket(), { name: 'Ana' });
  s.action('next');
  const [m] = captureLog(() => s.action('end'));
  assert.strictEqual(m.marca, false);
  assert.strictEqual(m.marcaEscopo, null);
  assert.strictEqual(m.respostas, 0);
  assert.strictEqual(m.respostasComTroca, 0);
});
