'use strict';
// Hirozilla 5.0: sala de evento (roteiro, Avançar, quiz como etapa, cópia de segurança), sem servidor de verdade.
const test = require('node:test');
const assert = require('node:assert');
const { SessionManager } = require('./session');
const { normalizeEvent, validateEvent } = require('./event');

const fakeIo = () => {
  const emitted = [];
  return {
    emitted,
    to: room => ({ emit: (ev, data) => emitted.push({ room, ev, data }) }),
    sockets: { sockets: new Map(), adapter: { rooms: new Map() } },
  };
};
let nextId = 0;
const fakeSocket = () => {
  const s = { id: 'e' + (++nextId), data: {}, sent: [], join() {}, leave() {} };
  s.emit = (ev, data) => s.sent.push({ ev, data });
  return s;
};
const roundTrip = v => JSON.parse(JSON.stringify(v));
const quiz = {
  title: 'Quiz do evento',
  settings: { rankingMode: 'during' },
  questions: [
    { id: 'q1', text: 'Um', points: 1000, timeLimit: 20, options: [{ id: 'a', text: 'A', correct: true }, { id: 'b', text: 'B' }] },
    { id: 'q2', text: 'Dois', points: 500, timeLimit: 10, options: [{ id: 'c', text: 'C', correct: true }, { id: 'd', text: 'D' }] },
  ],
};
const makeEvent = (extra = {}) => normalizeEvent({
  id: 'ev1', title: 'Comunicação no trabalho',
  steps: [
    { id: 's1', type: 'slide', kind: 'capa', title: 'Capa', image: 'data:image/png;base64,AAAA', text: 'não vai' },
    { id: 's2', type: 'quiz', title: 'Quiz', quiz },
    { id: 's3', type: 'slide', kind: 'texto', title: 'Dicas' },
  ],
  ...extra,
});

test('normaliza o evento: slide leva só tipo, formato e título', () => {
  const ev = makeEvent();
  assert.deepStrictEqual(ev.steps[0], { id: 's1', type: 'slide', title: 'Capa', kind: 'capa' });
  assert.strictEqual(ev.steps[1].quiz.questions.length, 2);
  assert.strictEqual(ev.steps[1].quiz.branding, null);
  assert.deepStrictEqual(validateEvent(ev), []);
  assert.deepStrictEqual(validateEvent(normalizeEvent({ title: '', steps: [] })), ['O evento precisa de um nome.', 'Adicione pelo menos uma etapa ao roteiro.']);
  const noQ = normalizeEvent({ title: 'X', steps: [{ type: 'quiz', title: 'Vazio', quiz: { title: 'V', questions: [] } }] });
  assert.match(validateEvent(noQ)[0], /não tem perguntas/);
  assert.strictEqual(normalizeEvent({ title: 'X', steps: [{ type: 'desconhecido' }, null] }).steps.length, 0);
});

test('Avançar passa slides e abre o quiz sozinho; pódio e próxima etapa', () => {
  const s = new SessionManager(fakeIo()).createEvent(makeEvent());
  const ana = fakeSocket(), bia = fakeSocket();
  s.join(ana, { name: 'Ana' }); s.join(bia, { name: 'Bia' });
  assert.strictEqual(s.phase, 'lobby');
  s.action('next');
  assert.strictEqual(s.phase, 'slide'); assert.strictEqual(s.cur, 0);
  // celular: só "olhe para a apresentação" (sem o título do slide)
  const v = s.viewFor(s.participants.get(ana.data.pid));
  assert.strictEqual(v.ev.step.type, 'slide'); assert.strictEqual(v.ev.step.title, ''); assert.strictEqual(v.question, null);
  assert.strictEqual(v.ev.steps, undefined);
  s.action('next');
  assert.strictEqual(s.phase, 'question'); assert.strictEqual(s.cur, 1); assert.strictEqual(s.index, 0);
  assert.deepStrictEqual(s.answer(ana, ['a']), { ok: true });
  s.action('next'); // fecha a pergunta
  assert.strictEqual(s.phase, 'reveal');
  s.action('next'); // classificação parcial
  assert.strictEqual(s.phase, 'leaderboard');
  s.action('next');
  assert.strictEqual(s.phase, 'question'); assert.strictEqual(s.index, 1);
  assert.deepStrictEqual(s.answer(bia, ['c']), { ok: true });
  s.action('closeQuestion');
  s.action('next');
  assert.strictEqual(s.phase, 'podium');
  const hv = s.hostView();
  assert.strictEqual(hv.podium[0].name, 'Ana');
  assert.strictEqual(hv.podium[0].pid, undefined);
  const pv = s.viewFor(s.participants.get(ana.data.pid));
  assert.strictEqual(pv.me.rank, 1); assert.strictEqual(pv.me.podium, true);
  s.action('next');
  assert.strictEqual(s.phase, 'slide'); assert.strictEqual(s.cur, 2);
  // hostView de etapa sem quiz não quebra (pergunta antiga não vaza)
  assert.strictEqual(s.hostView().question, null);
  s.action('next');
  assert.strictEqual(s.phase, 'ended');
  const r = s.toResult();
  assert.strictEqual(r.kind, 'event');
  assert.strictEqual(r.steps[1].quiz.participants[0].name, 'Ana');
  assert.strictEqual(r.steps[1].quiz.participants.length, 2);
});

test('voltar e pular pelo roteiro; quiz retomado de onde parou', () => {
  const s = new SessionManager(fakeIo()).createEvent(makeEvent());
  const ana = fakeSocket();
  s.join(ana, { name: 'Ana' });
  s.action('goto', { to: 1 });
  assert.strictEqual(s.phase, 'question');
  s.answer(ana, ['a']);
  s.action('goto', { to: 2 }); // sai no meio: a pergunta fecha e o quiz fica guardado
  assert.strictEqual(s.phase, 'slide');
  s.action('prev');
  assert.strictEqual(s.cur, 1); assert.strictEqual(s.phase, 'reveal'); assert.strictEqual(s.index, 0);
  assert.strictEqual(s.participants.get(ana.data.pid).score > 0, true);
  s.action('prev'); s.action('prev');
  assert.strictEqual(s.phase, 'lobby'); assert.strictEqual(s.cur, -1);
  assert.strictEqual(s.action('prev'), false);
  assert.strictEqual(s.action('goto', { to: 9 }), false);
});

test('comando repetido para uma etapa que já passou é ignorado', () => {
  const s = new SessionManager(fakeIo()).createEvent(makeEvent());
  const from = { phase: 'lobby', index: -1, step: -1, sessionId: s.sessionId };
  assert.strictEqual(s.action('next', { from }), true);
  assert.strictEqual(s.action('next', { from }), false);
  assert.strictEqual(s.cur, 0);
});

test('cópia de segurança: evento restaurado no meio do quiz, com quizzes anteriores', () => {
  const io = fakeIo();
  const m = new SessionManager(io);
  const s = m.createEvent(makeEvent());
  const ana = fakeSocket();
  const j = s.join(ana, { name: 'Ana' });
  s.action('goto', { to: 1 });
  s.answer(ana, ['a']);
  s.action('closeQuestion');
  const snap = roundTrip(s.snapshot());
  assert.strictEqual(snap.kind, 'event');
  m.sessions.delete(s.code);
  const { session: r, restored } = m.restore(snap);
  assert.strictEqual(restored, true);
  assert.strictEqual(r.kind, 'event');
  assert.strictEqual(r.code, s.code);
  assert.strictEqual(r.phase, 'reveal'); assert.strictEqual(r.cur, 1);
  assert.strictEqual([...r.participants.values()][0].score, s.participants.get(ana.data.pid).score);
  const again = fakeSocket();
  assert.strictEqual(r.join(again, { token: j.token }).ok, true);
  r.action('next'); r.action('next');
  assert.strictEqual(r.phase, 'question'); assert.strictEqual(r.index, 1);

  // depois do quiz, numa etapa de slide: o quiz feito vai junto
  r.action('goto', { to: 2 });
  const snap2 = roundTrip(r.snapshot());
  m.sessions.delete(r.code);
  const r2 = m.restore(snap2).session;
  assert.strictEqual(r2.phase, 'slide'); assert.strictEqual(r2.cur, 2);
  assert.ok(r2.quizRuns.s2);
  assert.strictEqual(r2.toResult().steps[1].quiz.participants[0].name, 'Ana');
});

test('cópia de evento com etapa e fase incoerentes volta para a sala de espera', () => {
  const m = new SessionManager(fakeIo());
  const s = m.createEvent(makeEvent());
  s.action('next');
  const snap = roundTrip(s.snapshot());
  snap.phase = 'question'; // etapa 0 é slide
  m.sessions.delete(s.code);
  const r = m.restore(snap).session;
  assert.strictEqual(r.phase, 'lobby'); assert.strictEqual(r.cur, -1);
  assert.throws(() => m.restore({ ...snap, code: 'ZZZZZZ', ev: { title: 'x', steps: [] } }), /roteiro vazio/);
});
