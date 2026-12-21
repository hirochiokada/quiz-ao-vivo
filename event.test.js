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

// ---------------- bloco 3: opinião
const opinionEvent = (live, doubt = true) => normalizeEvent({
  id: 'ev2', title: 'Evento com opinião',
  steps: [
    { id: 'o1', type: 'opinion', title: 'Falar em público me dá medo', mode: 'cd', doubt, live },
    { id: 's9', type: 'slide', kind: 'texto', title: 'Depois' },
  ],
});
const lastState = sock => [...sock.sent].reverse().find(x => x.ev === 'state');

test('opinião: voto anônimo, pode mudar o voto, contagem só para o apresentador', () => {
  const s = new SessionManager(fakeIo()).createEvent(opinionEvent(true));
  const ana = fakeSocket(), bia = fakeSocket();
  s.join(ana, { name: 'Ana' }); s.join(bia, { name: 'Bia' });
  assert.match(s.vote(ana, { step: 'o1', option: 0 }).error, /terminou/, 'sala de espera: não vota');
  s.action('next');
  assert.strictEqual(s.phase, 'opinion');
  const pv = s.viewFor(s.participants.get(ana.data.pid));
  assert.deepStrictEqual(pv.ev.step.options, ['Concordo', 'Discordo', 'Em dúvida']);
  assert.strictEqual(pv.ev.step.title, 'Falar em público me dá medo');
  assert.strictEqual(pv.ev.step.counts, undefined, 'o celular não recebe a contagem');
  assert.strictEqual(pv.me.vote, null);
  assert.deepStrictEqual(s.vote(ana, { step: 'o1', option: 0 }), { ok: true, vote: 0 });
  assert.deepStrictEqual(s.vote(ana, { step: 'o1', option: 2 }), { ok: true, vote: 2 }, 'muda o voto');
  s.vote(bia, { step: 'o1', option: 1 });
  assert.match(s.vote(bia, { step: 'o1', option: 3 }).error, /Escolha/);
  assert.match(s.vote(bia, { step: 'outra', option: 0 }).error, /terminou/);
  const hv = s.hostView();
  assert.deepStrictEqual(hv.ev.step.counts, [0, 1, 1]);
  assert.strictEqual(hv.ev.step.votes, 2);
  assert.ok(!JSON.stringify(hv.ev.step).includes('Ana'), 'anônima: sem nomes no telão');
  assert.strictEqual(s.viewFor(s.participants.get(ana.data.pid)).me.vote, 2);
  // ao vivo: o resultado já aparece; Avançar sai da etapa e encerra a votação
  assert.strictEqual(hv.ev.step.show, true);
  s.action('next');
  assert.strictEqual(s.phase, 'slide');
  s.action('prev');
  assert.strictEqual(s.phase, 'opinion');
  assert.match(s.vote(ana, { step: 'o1', option: 0 }).error, /encerrada/);
  assert.deepStrictEqual(s.hostView().ev.step.counts, [0, 1, 1], 'voltar mantém o resultado');
  // resultado e Excel
  s.action('end');
  const r = s.toResult();
  assert.deepStrictEqual(r.steps[0].opinion, { options: ['Concordo', 'Discordo', 'Em dúvida'], counts: [0, 1, 1] });
});

test('opinião sem resultado ao vivo: o primeiro Avançar mostra o resultado e encerra; Esconder/Mostrar pelo controle', () => {
  const s = new SessionManager(fakeIo()).createEvent(opinionEvent(false, false));
  const ana = fakeSocket();
  s.join(ana, { name: 'Ana' });
  s.action('next');
  const st = () => s.hostView().ev.step;
  assert.deepStrictEqual(st().options, ['Concordo', 'Discordo']);
  assert.strictEqual(st().show, false);
  s.vote(ana, { step: 'o1', option: 1 });
  const from = () => ({ sessionId: s.sessionId, step: s.cur, phase: s.phase, index: s.index, sub: s.hostView().ev.sub });
  const f = from();
  assert.strictEqual(s.action('next', { from: f }), true);
  assert.strictEqual(s.phase, 'opinion', 'continua na opinião');
  assert.strictEqual(st().show, true);
  assert.strictEqual(st().closed, true);
  assert.strictEqual(s.action('next', { from: f }), false, 'Avançar repetido (outro controle, passador): ignorado');
  assert.strictEqual(s.phase, 'opinion');
  assert.strictEqual(s.action('next', { from: from() }), true, 'com a situação nova: segue para a próxima etapa');
  assert.strictEqual(s.phase, 'slide');
  s.action('prev');
  assert.strictEqual(s.action('opinionShow', { show: false }), true);
  assert.strictEqual(st().show, false);
  assert.strictEqual(s.action('opinionShow', { show: false }), false, 'repetido: ignorado');
  assert.match(s.vote(ana, { step: 'o1', option: 0 }).error, /encerrada/);
});

test('opinião: cópia de segurança guarda os votos e restaura no meio da votação', () => {
  const io = fakeIo(), m = new SessionManager(io);
  const s = m.createEvent(opinionEvent(true));
  const ana = fakeSocket(), bia = fakeSocket();
  s.join(ana, { name: 'Ana' }); s.join(bia, { name: 'Bia' });
  s.action('next');
  s.vote(ana, { step: 'o1', option: 0 }); s.vote(bia, { step: 'o1', option: 0 });
  const snap = roundTrip(s.snapshot());
  snap.stepState.o1.votes.intruso = 1;
  snap.stepState.o1.votes[ana.data.pid] = 99;
  const m2 = new SessionManager(fakeIo());
  const { session: r } = m2.restore(snap);
  assert.strictEqual(r.phase, 'opinion');
  assert.deepStrictEqual(r.hostView().ev.step.counts, [1, 0, 0], 'voto inválido e pessoa desconhecida caem fora');
});
