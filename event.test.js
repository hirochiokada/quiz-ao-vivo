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

// ---------------- bloco 4: roleta e ganhadores
const wheelEvent = (source = 'sala', extra = {}) => normalizeEvent({
  id: 'ev3', title: 'Evento com roleta',
  steps: [
    { id: 'qz', type: 'quiz', title: 'Quiz', quiz },
    { id: 'w1', type: 'wheel', title: 'Sorteio', source, names: 'Ana\nBia\nCaio\n\nDani', prizes: ['Camiseta', 'Caneca', 'Camiseta'], ...extra },
  ],
});
const connect = (s, name) => { const k = fakeSocket(); s.join(k, { name }); s.participants.get(k.data.pid).sockets.add(k.id); return k; };

test('roleta: sorteia no servidor antes da animação; o celular só vê o resultado quando para; código HZ', async () => {
  const s = new SessionManager(fakeIo()).createEvent(wheelEvent('sala'));
  const ana = connect(s, 'Ana'), bia = connect(s, 'Bia');
  s.goto(1);
  assert.strictEqual(s.phase, 'wheel');
  let hv = s.hostView().ev.step;
  assert.strictEqual(hv.count, 2);
  assert.deepStrictEqual(hv.labels.sort(), ['Ana', 'Bia']);
  assert.strictEqual(s.action('wheelSpin', {}), true);
  hv = s.hostView().ev.step;
  assert.ok(hv.current.msLeft > 4000, 'resultado já sorteado, animação pela frente');
  assert.match(hv.current.code, /^HZ-\d{4}$/);
  const winnerPid = s.winners[0].pid;
  const winSock = s.participants.get(winnerPid) === s.participants.get(ana.data.pid) ? ana : bia;
  const pv = s.viewFor(s.participants.get(winSock.data.pid));
  assert.strictEqual(pv.ev.step.spinning, true);
  assert.strictEqual(pv.ev.step.last, undefined, 'o celular não sabe o resultado durante o giro');
  assert.strictEqual(pv.me.won, false);
  assert.deepStrictEqual(pv.me.prizes, [], 'o código só aparece quando a roleta para');
  assert.strictEqual(s.action('wheelSpin', {}), false, 'girando: não gira de novo');
  assert.strictEqual(s.hostView().winners[0].pending, true);
  // a roleta para
  s.winners[0].revealAt = Date.now() - 1; s.stepState.w1.current.revealAt = Date.now() - 1;
  const after = s.viewFor(s.participants.get(winSock.data.pid));
  assert.strictEqual(after.me.won, true);
  assert.strictEqual(after.me.code, s.winners[0].code);
  assert.strictEqual(after.me.prizes[0].code, s.winners[0].code);
  assert.strictEqual(s.hostView().ev.step.count, 1, 'quem ganhou fica fora do próximo');
  s.action('wheelExclude', { on: false });
  assert.strictEqual(s.hostView().ev.step.count, 2);
  s.action('wheelExclude', { on: true });
  s.action('wheelSpin', {});
  s.stepState.w1.current.revealAt = 0;
  assert.notStrictEqual(s.winners[1].name, s.winners[0].name);
  assert.notStrictEqual(s.winners[1].code, s.winners[0].code);
  assert.throws(() => s.action('wheelSpin', {}), /Não há ninguém/);
});

test('roleta: lista colada e brindes para um ganhador (escolhido ou digitado)', () => {
  const s = new SessionManager(fakeIo()).createEvent(wheelEvent('lista'));
  const caio = connect(s, 'caio');
  s.goto(1);
  assert.strictEqual(s.hostView().ev.step.count, 4, 'linha vazia some');
  // sorteia até sair o Caio (apelido igual ao da lista: o código vai para o celular dele)
  let w;
  for (let i = 0; i < 4; i++) {
    s.action('wheelSpin', {});
    s.stepState.w1.current.revealAt = 0;
    w = s.winners[s.winners.length - 1];
    if (w.name === 'Caio') break;
  }
  assert.strictEqual(w.name, 'Caio');
  assert.strictEqual(w.pid, caio.data.pid);
  assert.strictEqual(s.hostView().ev.step.count, 4 - s.winners.length);
  // brindes
  assert.strictEqual(s.action('wheelSource', { source: 'brindes' }), true);
  assert.strictEqual(s.hostView().ev.step.count, 3);
  assert.throws(() => s.action('wheelSpin', {}), /Escolha quem vai ganhar/);
  s.action('wheelSpin', { to: w.code });
  s.stepState.w1.current.revealAt = 0;
  assert.ok(['Camiseta', 'Caneca'].includes(w.prize), 'o brinde vai para o ganhador escolhido');
  assert.strictEqual(s.hostView().ev.step.open.some(x => x.code === w.code), false);
  s.action('wheelSpin', { to: 'Zé Visitante' });
  s.stepState.w1.current.revealAt = 0;
  const z = s.winners[s.winners.length - 1];
  assert.strictEqual(z.name, 'Zé Visitante');
  assert.strictEqual(z.pid, null, 'não está na sala');
  assert.match(z.origin, /^Roleta/);
  assert.strictEqual(s.hostView().ev.step.count, 1, 'cada linha é um brinde: o que saiu não volta');
  // lista editada ao vivo
  s.action('wheelList', { prizes: 'Mochila\nFone' });
  assert.strictEqual(s.hostView().ev.step.count, 2, 'lista nova: Mochila e Fone (os que já saíram não estão nela)');
  s.action('end');
  const r = s.toResult();
  assert.strictEqual(r.steps[1].draws, s.stepState.w1.draws);
  assert.ok(r.winners.every(x => /^HZ-\d{4}$/.test(x.code) && x.origin));
});

test('pódio: "Dar brinde aos três" põe os três na lista de ganhadores uma vez só', () => {
  const s = new SessionManager(fakeIo()).createEvent(wheelEvent('brindes'));
  const socks = ['Ana', 'Bia', 'Caio', 'Dani'].map(n => connect(s, n));
  s.goto(0);
  // todos acertam; tempos diferentes
  socks.forEach((k, i) => { s.participants.get(k.data.pid).answers = {}; s.deadline = Date.now() + 20000 - i * 1000; s.answer(k, ['a']); });
  s.closeQuestion();
  while (s.phase !== 'podium') s.action('next');
  assert.strictEqual(s.action('podiumPrize', {}), true);
  assert.strictEqual(s.winners.length, 3);
  assert.ok(s.winners.every(w => w.origin.startsWith('Pódio: Quiz')));
  assert.strictEqual(s.action('podiumPrize', {}), false, 'repetido: ignorado');
  assert.strictEqual(s.hostView().podiumGave, true);
  const first = s.winners[0];
  assert.strictEqual(s.viewFor(s.participants.get(first.pid)).me.prizes[0].code, first.code);
  // na roleta de brindes, os três aparecem como ganhadores sem brinde
  s.action('next');
  assert.strictEqual(s.phase, 'wheel');
  assert.strictEqual(s.hostView().ev.step.open.length, 3);
  // cópia de segurança: ganhadores, giro e "já deu brinde" voltam
  s.action('wheelSpin', { to: first.code });
  const snap = roundTrip(s.snapshot());
  const r = new SessionManager(fakeIo()).restore(snap).session;
  assert.strictEqual(r.winners.length, 3);
  assert.strictEqual(r.winners[0].prize, first.prize);
  assert.strictEqual(r.hostView().ev.step.current.msLeft, 0, 'giro interrompido volta parado');
  assert.strictEqual(r.hostView().ev.step.count, 2, '3 brindes, 1 já saiu');
  assert.strictEqual(r.stepState.qz.gave, true);
});

test('lista da roleta do Excel/CSV: coluna "Nome" se existir, senão a primeira; .xls recusado', async () => {
  const ExcelJS = require('exceljs');
  const { readNameList } = require('./sheet');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Turma');
  ws.addRow(['Matrícula', 'Nome', 'Setor']);
  ws.addRow([101, 'Ana Souza', 'RH']); ws.addRow([102, '  Bia  ', 'TI']); ws.addRow([103, '', 'TI']); ws.addRow([104, 'Caio', 'Vendas']);
  const r = await readNameList(Buffer.from(await wb.xlsx.writeBuffer()));
  assert.deepStrictEqual(r.items, ['Ana Souza', 'Bia', 'Caio']);
  assert.strictEqual(r.column, 'Nome');
  // sem cabeçalho conhecido: primeira coluna, inclusive a linha 1
  const csv = await readNameList(Buffer.from('Dani;x\n"Edu ""Dudu""";y\r\nFabi;z\n', 'utf8'));
  assert.deepStrictEqual(csv.items, ['Dani', 'Edu "Dudu"', 'Fabi']);
  const brindes = await readNameList(Buffer.from('\uFEFFBrinde,Qtd\nCamiseta,1\nCaneca,2\n'));
  assert.deepStrictEqual(brindes.items, ['Camiseta', 'Caneca']);
  await assert.rejects(readNameList(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0])), /\.xls/);
  const many = await readNameList(Buffer.from(Array.from({ length: 1500 }, (_, i) => 'P' + i).join('\n')));
  assert.strictEqual(many.items.length, 1000);
  assert.strictEqual(many.more, true);
});

test('5.1: QR no telão quando o apresentador quiser; o celular não recebe; volta com a cópia de segurança', () => {
  const m = new SessionManager(fakeIo());
  const s = m.createEvent(makeEvent());
  const ana = fakeSocket();
  const r1 = s.join(ana, { name: 'Ana' });
  s.action('next');
  assert.strictEqual(s.hostView().ev.showJoin, false);
  assert.strictEqual(s.action('showJoin', { on: true }), true);
  assert.strictEqual(s.action('showJoin', { on: true }), false, 'repetido não muda nada');
  assert.strictEqual(s.hostView().ev.showJoin, true);
  assert.strictEqual(s.displayView().ev.showJoin, true);
  assert.strictEqual(s.baseView('player').ev.showJoin, undefined);
  const r = m.restore(roundTrip(s.snapshot())).session;
  assert.strictEqual(r.showJoin, true);
  // quem já está na sala volta com o mesmo token, sem virar outra pessoa
  const again = fakeSocket();
  const r2 = r.join(again, { token: r1.token });
  assert.strictEqual(r2.ok, true); assert.strictEqual(r2.name, 'Ana'); assert.strictEqual(r.participants.size, 1);
  assert.match(r.join(fakeSocket(), { name: 'ana' }).error, /já está em uso/);
});

const cloudEvent = (extra = {}) => normalizeEvent({ id: 'evc', title: 'Nuvem', steps: [{ id: 'c1', type: 'cloud', title: 'Como você se sente?', ...extra }, { id: 's9', type: 'slide', kind: 'texto', title: 'Fim' }] });
test('5.1 nuvem: normaliza, exige pergunta, filtro de palavrões', () => {
  const { isBadWord, cloudWord } = require('./event');
  const ev = cloudEvent();
  assert.deepStrictEqual(ev.steps[0], { id: 'c1', type: 'cloud', title: 'Como você se sente?', max: 3, mod: true });
  assert.deepStrictEqual(normalizeEvent({ title: 'X', steps: [{ type: 'cloud', title: 'Q', max: '1', mod: false }] }).steps[0].max, 1);
  assert.match(validateEvent(normalizeEvent({ title: 'X', steps: [{ type: 'cloud', title: '' }] }))[0], /nuvem de palavras/);
  for (const w of ['porra', 'P0RR4', 'caralhooo', 'filho da puta', 'merda', 'vsf', 'Cu']) assert.strictEqual(isBadWord(w), true, w);
  for (const w of ['ansioso', 'curioso', 'computador', 'feliz', 'cuidado', 'disputa', 'reputação', 'apaixonado']) assert.strictEqual(isBadWord(w), false, w);
  assert.strictEqual(cloudWord('  Ansioso!!  '), 'ansioso');
  assert.strictEqual(cloudWord('Frio   na barriga'), 'frio na barriga');
});

test('5.1 nuvem com aprovação: fila, aprovar, esconder, aprovar todas, limite por pessoa', () => {
  const m = new SessionManager(fakeIo());
  const s = m.createEvent(cloudEvent({ max: 2 }));
  const [a, b, c] = [fakeSocket(), fakeSocket(), fakeSocket()];
  s.join(a, { name: 'Ana' }); s.join(b, { name: 'Bia' }); s.join(c, { name: 'Caio' });
  assert.match(s.playerAction(a, 'word', { step: 'c1', text: 'oi' }).error, /terminou/);
  s.action('next');
  assert.strictEqual(s.phase, 'cloud');
  assert.deepStrictEqual(s.playerAction(a, 'word', { step: 'c1', text: 'Ansioso' }).words, ['ansioso']);
  assert.match(s.playerAction(a, 'word', { step: 'c1', text: 'ansioso' }).error, /já mandou essa/);
  s.playerAction(a, 'word', { step: 'c1', text: 'feliz' });
  assert.match(s.playerAction(a, 'word', { step: 'c1', text: 'calmo' }).error, /as 2 palavras/);
  s.playerAction(b, 'word', { step: 'c1', text: 'ANSIOSO' });
  s.playerAction(c, 'word', { step: 'c1', text: 'porra' });
  let h = s.hostView().ev.step;
  assert.deepStrictEqual(h.words, []);
  assert.deepStrictEqual(h.pending, [['ansioso', 2, false], ['feliz', 1, false], ['porra', 1, true]]);
  assert.strictEqual(h.received, 4); assert.strictEqual(h.people, 3);
  assert.strictEqual(s.displayView().ev.step.pending, undefined, 'a fila só vai para o controle');
  assert.strictEqual(s.baseView('player').ev.step.words, undefined, 'o celular não recebe a nuvem');
  assert.deepStrictEqual(s.viewFor(s.participants.get(a.data.pid)).me.words, ['ansioso', 'feliz']);
  assert.strictEqual(s.action('cloudOk', { w: 'ansioso' }), true);
  assert.strictEqual(s.action('cloudNo', { w: 'feliz' }), true);
  assert.strictEqual(s.action('cloudAll'), false, 'o que o filtro segurou não entra no "aprovar todas"');
  h = s.hostView().ev.step;
  assert.deepStrictEqual(h.words, [['ansioso', 2]]);
  assert.deepStrictEqual(h.pending, [['porra', 1, true]]);
  // escondida não volta; aprovada soma direto
  s.playerAction(c, 'word', { step: 'c1', text: 'feliz' });
  const d = fakeSocket(); s.join(d, { name: 'Davi' });
  s.playerAction(d, 'word', { step: 'c1', text: 'ansioso' });
  h = s.hostView().ev.step;
  assert.deepStrictEqual(h.words, [['ansioso', 3]]); assert.strictEqual(h.pendingCount, 1);
  // cópia de segurança
  const r = m.restore(roundTrip(s.snapshot())).session;
  assert.deepStrictEqual(r.hostView().ev.step.words, [['ansioso', 3]]);
  assert.deepStrictEqual(r.hostView().ev.step.pending, [['porra', 1, true]]);
  assert.match(r.playerAction(a, 'word', { step: 'c1', text: 'calmo' }).error, /as 2 palavras/, 'o limite por pessoa volta com a cópia');
  // resultado
  s.action('next');
  const res = s.toResult();
  assert.deepStrictEqual(res.steps[0].cloud, { words: [['ansioso', 3]], received: 6, people: 4 });
});

test('5.1 nuvem sem aprovação: entra direto, menos o que o filtro segura', () => {
  const s = new SessionManager(fakeIo()).createEvent(cloudEvent({ mod: false }));
  const a = fakeSocket(); s.join(a, { name: 'Ana' }); s.action('next');
  s.playerAction(a, 'word', { step: 'c1', text: 'feliz' });
  s.playerAction(a, 'word', { step: 'c1', text: 'merda' });
  const h = s.hostView().ev.step;
  assert.deepStrictEqual(h.words, [['feliz', 1]]);
  assert.deepStrictEqual(h.pending, [['merda', 1, true]]);
  assert.deepStrictEqual(s.displayView().ev.step.words, [['feliz', 1]]);
});

test('intervalo sem corrida: relógio começa ao entrar, +1/−1 min, continua ao voltar e com a cópia de segurança', () => {
  const m = new SessionManager(fakeIo());
  const s = m.createEvent(normalizeEvent({ id: 'evb', title: 'Pausa', steps: [{ id: 'b1', type: 'break', title: '', min: 10, race: false }, { id: 's2', type: 'slide', kind: 'texto', title: 'Volta' }] }));
  assert.deepStrictEqual(s.ev.steps[0], { id: 'b1', type: 'break', title: 'Intervalo', min: 10, race: false, build: 90, cheer: '', prizes: ['', '', ''] });
  const d = normalizeEvent({ title: 'X', steps: [{ type: 'break', min: 999, build: 7 }] }).steps[0];
  assert.strictEqual(d.min, 15); assert.strictEqual(d.race, true); assert.strictEqual(d.build, 90);
  const a = fakeSocket(); s.join(a, { name: 'Ana' });
  s.action('next');
  assert.strictEqual(s.phase, 'break');
  assert.strictEqual(s.hostView().ev.step.stage, 'clock');
  const left = () => s.hostView().ev.step.endsIn;
  assert.ok(left() > 599e3 && left() <= 600e3);
  assert.ok(s.viewFor(s.participants.get(a.data.pid)).ev.step.endsIn > 599e3, 'o celular também conta');
  assert.strictEqual(s.action('breakAdd', { min: 1 }), true);
  assert.ok(left() > 659e3);
  assert.strictEqual(s.action('breakAdd', { min: 7 }), false);
  s.action('breakAdd', { min: -5 }); s.action('breakAdd', { min: -5 }); s.action('breakAdd', { min: -5 });
  assert.strictEqual(left(), 0, 'nunca negativo');
  s.action('breakAdd', { min: 1 });
  assert.ok(left() > 59e3 && left() <= 60e3, 'depois de acabar, +1 min conta a partir de agora');
  const end = s.stepState.b1.endsAt;
  s.action('next'); s.action('prev');
  assert.strictEqual(s.stepState.b1.endsAt, end, 'voltar ao intervalo não reinicia o relógio');
  const r = m.restore(roundTrip(s.snapshot())).session;
  assert.strictEqual(r.stepState.b1.endsAt, end);
  assert.deepStrictEqual(s.toResult().steps[0].breakMin, 10);
});

test('5.2 corrida longa: montagem, largada com todos, relógio = corrida, posição ao vivo, câmera e zoom', () => {
  const m = new SessionManager(fakeIo());
  const s = m.createEvent(normalizeEvent({ id: 'evr', title: 'Corrida', steps: [{ id: 'b1', type: 'break', title: 'Intervalo', min: 15, build: 60, prizes: ['Mochila', 'Boné', 'Caneca'] }] }));
  const socks = [];
  for (let i = 0; i < 40; i++) { const k = fakeSocket(); s.join(k, { name: 'Pessoa' + i }); socks.push(k); s.participants.get(k.data.pid).sockets.add(k.id); }
  s.action('next');
  let h = s.hostView().ev.step;
  assert.strictEqual(h.stage, 'build'); assert.ok(h.buildIn > 59e3 && h.buildIn <= 60e3); assert.strictEqual(h.endsIn, undefined, 'o relógio do intervalo só começa na largada');
  assert.strictEqual(s.action('breakAdd', { min: 1 }), false, 'sem relógio ainda');
  assert.strictEqual(s.action('buildAdd', { sec: 30 }), true);
  assert.ok(s.hostView().ev.step.buildIn > 89e3);
  assert.throws(() => s.action('raceStart'), /Ninguém montou/);
  const av = { p: 'pato', c: '#ffd23f', b: '#2f6fec', e: 'feliz', a: 'bone' };
  assert.match(s.playerAction(socks[0], 'avatar', { av: { ...av, p: 'dragao' } }).error, /personagem/);
  assert.deepStrictEqual(s.playerAction(socks[0], 'avatar', { av, name: 'Ana Souza' }), { ok: true, av, name: 'Ana Souza' });
  assert.match(s.playerAction(socks[1], 'avatar', { av, name: 'ana souza' }).error, /Já tem alguém/);
  assert.match(s.playerAction(socks[1], 'avatar', { av, name: 'Pessoa2' }).error, /Já tem alguém/, 'nem o apelido de outra pessoa');
  assert.throws(() => s.action('raceStart'), /Só uma boia/);
  for (let i = 1; i < 30; i++) s.playerAction(socks[i], 'avatar', { av });
  h = s.hostView().ev.step;
  assert.strictEqual(h.ready, 30); assert.strictEqual(h.fleet.length, 30);
  assert.strictEqual(s.displayView ? s.displayView().ev.step.fleet.length : 30, 30);
  assert.strictEqual(s.action('raceStart'), true);
  assert.strictEqual(s.action('raceStart'), false, 'uma largada por intervalo');
  h = s.hostView().ev.step;
  assert.strictEqual(h.stage, 'clock'); assert.ok(h.endsIn > 899e3 && h.endsIn <= 900e3, 'o relógio de 15 min começa na largada');
  assert.strictEqual(h.race.runners.length, 30, 'todos que montaram correm');
  assert.deepStrictEqual(h.race.runners.map(x => x.r).sort((a, b) => a - b), [...Array(30).keys()]);
  assert.strictEqual(h.race.runners[0].pid, undefined, 'o telão não recebe ids');
  assert.strictEqual(h.race.total, 900e3); assert.strictEqual(h.race.cam, 'auto');
  assert.strictEqual(s.winners.length, 3);
  assert.ok(s.winners.every(w => /^Corrida: Intervalo, [123]º lugar$/.test(w.origin)));
  // celular: posição de 1 a 30, sem a ordem final nem o código
  const pv = k => s.viewFor(s.participants.get(k.data.pid));
  const v0 = pv(socks[0]);
  assert.ok(v0.me.inRace && v0.me.pos >= 1 && v0.me.pos <= 30 && v0.me.posPrev === v0.me.pos);
  assert.strictEqual(v0.me.place, undefined); assert.deepStrictEqual(v0.me.prizes, []);
  assert.strictEqual(v0.ev.step.race.runners, undefined); assert.strictEqual(v0.ev.step.race.top, undefined);
  assert.strictEqual(pv(socks[35]).me.inRace, false, 'quem não montou fica fora');
  assert.deepStrictEqual(socks.slice(0, 30).map(k => pv(k).me.pos).sort((a, b) => a - b), [...Array(30).keys()].map(i => i + 1));
  // câmera e zoom
  assert.strictEqual(s.action('raceCam', { cam: 'mid' }), true);
  assert.strictEqual(s.action('raceCam', { cam: 'xyz' }), false);
  assert.strictEqual(s.action('raceZoom', { i: 4 }), true);
  assert.strictEqual(s.action('raceZoom', { i: 99 }), false);
  h = s.hostView().ev.step; assert.strictEqual(h.race.cam, 'mid'); assert.strictEqual(h.race.zoom.i, 4);
  // +1 min: a corrida termina junto com o relógio, e o resultado continua escondido
  s.action('breakAdd', { min: 1 });
  assert.strictEqual(s.stepState.b1.race.endsAt, s.stepState.b1.endsAt);
  assert.ok(s.winners.every(w => w.revealAt === s.stepState.b1.endsAt));
  // cópia de segurança no meio da corrida: continua correndo e os ganhadores seguem escondidos
  const r = m.restore(roundTrip(s.snapshot())).session;
  assert.strictEqual(r.stepState.b1.race.runners.length, 30);
  assert.ok(r.winners.every(w => w.revealAt === r.stepState.b1.endsAt));
  clearInterval(r._raceTick); clearTimeout(r._raceEnd);
  // chegada
  const st = s.stepState.b1; st.race.startedAt -= 2e6; st.race.endsAt = st.endsAt = Date.now() - 1; s.winners.forEach(w => { w.revealAt = Date.now() - 1; });
  clearInterval(s._raceTick); clearTimeout(s._raceEnd);
  const first = st.race.runners.find(x => x.r === 0), fs = socks.find(k => k.data.pid === first.pid);
  const v = pv(fs);
  assert.strictEqual(v.me.place, 1); assert.match(v.me.raceCode, /^HZ-\d{4}$/);
  assert.strictEqual(v.ev.step.race.top.length, 3); assert.strictEqual(v.ev.step.race.done, true);
  assert.strictEqual(pv(socks[35]).me.place, undefined);
  assert.strictEqual(s.action('raceCam', { cam: 'lead' }), false, 'depois da chegada não troca câmera');
  if (first.name === 'Ana Souza') assert.strictEqual(s.winners.find(w => w.pid === first.pid).name, 'Ana Souza (Pessoa0)');
  assert.deepStrictEqual([s.toResult().steps[0].races, s.toResult().steps[0].runners], [1, 30]);
});

test('5.2 intervalo com corrida: começar só o relógio, sem largada', () => {
  const m = new SessionManager(fakeIo());
  const s = m.createEvent(normalizeEvent({ id: 'evs', title: 'T', steps: [{ id: 'b1', type: 'break', min: 5 }] }));
  s.action('next');
  assert.strictEqual(s.action('breakStart'), true);
  const h = s.hostView().ev.step;
  assert.strictEqual(h.stage, 'clock'); assert.ok(h.endsIn > 299e3); assert.strictEqual(h.race, undefined);
  assert.strictEqual(s.action('raceStart'), false);
});

test('5.2 fórmula da corrida: começa junta e chega na ordem sorteada', () => {
  const { raceX, racePositions } = require('./event');
  const rs = Array.from({ length: 250 }, (_, i) => ({ r: (i * 7) % 250, a: i, b: i * 2, s: 3 + (i % 4) }));
  assert.ok(rs.every(o => raceX(o, 0, 250) === 0));
  const end = racePositions(rs, 1);
  rs.forEach((o, i) => assert.strictEqual(end[i], o.r + 1));
  assert.deepStrictEqual([...racePositions(rs, 0.5)].sort((a, b) => a - b), [...Array(250).keys()].map(i => i + 1));
});

test('5.1 visual do período: vai para o telão e o celular, acessório da época só com época', () => {
  assert.strictEqual(normalizeEvent({ title: 'x', steps: [] }).season, 'padrao');
  assert.strictEqual(normalizeEvent({ title: 'x', season: 'pascoa', steps: [] }).season, 'padrao');
  const m = new SessionManager(fakeIo());
  const av = { p: 'foca', c: '#ffd23f', b: '#2f6fec', e: 'feliz', a: 'epoca' };
  const mk = (id, season) => {
    const s = m.createEvent(normalizeEvent({ id, title: 'T', season, steps: [{ id: 'b1', type: 'break', title: 'Intervalo', min: 15 }] }));
    const k = fakeSocket(); s.join(k, { name: 'Ana' }); s.action('next');
    return { s, k };
  };
  const a = mk('eva', 'natal');
  assert.strictEqual(a.s.hostView().ev.season, 'natal');
  assert.strictEqual(a.s.viewFor(a.s.participants.get(a.k.data.pid)).ev.season, 'natal');
  assert.strictEqual(a.s.playerAction(a.k, 'avatar', { av }).av.a, 'epoca');
  const r = m.restore(roundTrip(a.s.snapshot())).session;
  assert.strictEqual(r.ev.season, 'natal');
  const b = mk('evb', 'padrao');
  assert.strictEqual(b.s.playerAction(b.k, 'avatar', { av }).av.a, 'nada', 'sem época, vira "nada"');
});

test('5.1 opinião com opções escritas pelo apresentador', () => {
  const st = normalizeEvent({ title: 'T', steps: [{ id: 'o1', type: 'opinion', title: 'Qual turno?', mode: 'custom', opts: 'Manhã\n tarde \nmanhã\n\nNoite', doubt: true }] }).steps[0];
  assert.deepStrictEqual(st.opts, ['Manhã', 'tarde', 'Noite']);
  assert.deepStrictEqual(validateEvent({ title: 'T', steps: [st] }), []);
  assert.match(validateEvent(normalizeEvent({ title: 'T', steps: [{ type: 'opinion', title: 'x', mode: 'custom', opts: ['Só uma'] }] }))[0], /2 opções/);
  assert.strictEqual(normalizeEvent({ title: 'T', steps: [{ type: 'opinion', title: 'x', mode: 'custom', opts: Array.from({ length: 9 }, (_, i) => 'Op ' + i) }] }).steps[0].opts.length, 6);
  const m = new SessionManager(fakeIo());
  const s = m.createEvent(normalizeEvent({ id: 'evo', title: 'T', steps: [st] }));
  const k = fakeSocket(); s.join(k, { name: 'Ana' }); s.action('next');
  assert.deepStrictEqual(s.viewFor(s.participants.get(k.data.pid)).ev.step.options, ['Manhã', 'tarde', 'Noite', 'Em dúvida']);
  assert.strictEqual(s.playerAction(k, 'vote', { step: 'o1', option: 3 }).ok, true);
  assert.match(s.playerAction(k, 'vote', { step: 'o1', option: 4 }).error, /Escolha/);
  assert.deepStrictEqual(s.hostView().ev.step.counts, [0, 0, 0, 1]);
});

test('5.4: mudar a ordem do roteiro com a sala aberta mantém a etapa no ar', () => {
  const m = new SessionManager(fakeIo());
  const s = m.createEvent(normalizeEvent({ id: 'evm', title: 'Ordem', steps: ['a', 'b', 'c', 'd'].map(id => ({ id, type: 'slide', kind: 'texto', title: id.toUpperCase() })) }));
  s.action('next'); s.action('next'); // no ar: b
  assert.strictEqual(s.step.id, 'b');
  assert.strictEqual(s.action('moveStep', { from: 3, to: 0 }), true); // d, a, b, c
  assert.deepStrictEqual(s.ev.steps.map(x => x.id), ['d', 'a', 'b', 'c']);
  assert.strictEqual(s.step.id, 'b'); assert.strictEqual(s.cur, 2);
  s.action('moveStep', { from: 2, to: 3 }); // d, a, c, b
  assert.strictEqual(s.step.id, 'b'); assert.strictEqual(s.cur, 3);
  assert.strictEqual(s.action('moveStep', { from: 0, to: 9 }), false);
  assert.strictEqual(s.action('moveStep', { from: 1, to: 1 }), false);
  assert.deepStrictEqual(s.hostView().ev.steps.map(x => x.id), ['d', 'a', 'c', 'b']);
});

test('5.4: corrida sem brinde não cria ganhadores; brinde por lugar e frase mudam ao vivo', () => {
  const m = new SessionManager(fakeIo());
  const s = m.createEvent(normalizeEvent({ id: 'evp', title: 'Corrida', steps: [{ id: 'b1', type: 'break', title: 'Intervalo', min: 15, build: 60, cheer: '' }] }));
  const socks = [];
  for (let i = 0; i < 5; i++) { const k = fakeSocket(); s.join(k, { name: 'P' + i }); socks.push(k); s.participants.get(k.data.pid).sockets.add(k.id); }
  s.action('next');
  const av = { p: 'pato', c: '#ffd23f', b: '#2f6fec', e: 'feliz', a: 'bone' };
  for (const k of socks) s.playerAction(k, 'avatar', { av });
  s.action('raceStart');
  assert.strictEqual(s.winners.length, 0, 'sem brinde, ninguém ganha código');
  assert.deepStrictEqual(s.hostView().ev.step.race.prizes, ['', '', '']);
  assert.strictEqual(s.action('racePrize', { cheer: 'Voltem rápido!', prizes: ['Mochila', '', ''] }), true);
  assert.strictEqual(s.winners.length, 1);
  assert.strictEqual(s.winners[0].prize, 'Mochila'); assert.match(s.winners[0].origin, /1º lugar/);
  s.action('racePrize', { prizes: ['Mochila grande', 'Boné', ''] });
  assert.deepStrictEqual(s.winners.map(w => w.prize), ['Mochila grande', 'Boné']);
  s.action('racePrize', { prizes: ['', 'Boné', ''] });
  assert.deepStrictEqual(s.winners.map(w => w.prize), ['Boné']);
  const h = s.hostView().ev.step;
  assert.strictEqual(h.cheer, 'Voltem rápido!'); assert.strictEqual(h.race.cheer, 'Voltem rápido!');
  // chegada: o 1º (sem brinde) comemora sem código; o 2º vê o brinde
  const st = s.stepState.b1; st.race.startedAt -= 2e6; st.race.endsAt = st.endsAt = Date.now() - 1; s.winners.forEach(w => { w.revealAt = Date.now() - 1; });
  const byPlace = k => socks.find(x => st.race.runners.find(y => y.pid === x.data.pid).r === k);
  const p1 = s.viewFor(s.participants.get(byPlace(0).data.pid)).me, p2 = s.viewFor(s.participants.get(byPlace(1).data.pid)).me;
  assert.strictEqual(p1.place, 1); assert.strictEqual(p1.raceCode, null); assert.strictEqual(p1.cheer, 'Voltem rápido!');
  assert.strictEqual(p2.place, 2); assert.match(p2.raceCode, /^HZ-/); assert.strictEqual(p2.racePrize, 'Boné');
  assert.strictEqual(s.action('racePrize', { prizes: ['x'] }), true);
});

test('5.4: fila de brindes ao sortear pessoas: valendo, pular, digitar, sem brinde', () => {
  const m = new SessionManager(fakeIo());
  const s = m.createEvent(normalizeEvent({ id: 'evq', title: 'Fila', steps: [{ id: 'w1', type: 'wheel', title: 'Sorteio', source: 'lista', names: ['A', 'B', 'C', 'D', 'E', 'F'], prizes: ['Não usar'], queue: ['Mochila', 'Boné', 'Caneca'] }] }));
  s.action('next');
  const st = s.stepState.w1, done = () => { st.current.revealAt = Date.now() - 1; };
  const h = () => s.hostView().ev.step;
  assert.strictEqual(h().valendo, 'Mochila'); assert.deepStrictEqual(h().queue, ['Mochila', 'Boné', 'Caneca']);
  s.action('wheelSpin', {});
  assert.strictEqual(s.winners[0].prize, 'Mochila'); assert.strictEqual(st.current.prize, 'Mochila');
  assert.strictEqual(s.action('wheelPrize', { skip: true }), false, 'girando');
  done();
  assert.strictEqual(h().valendo, 'Boné');
  s.action('wheelPrize', { skip: true });
  assert.strictEqual(h().valendo, 'Caneca');
  s.action('wheelPrize', { text: 'Fone' });
  assert.strictEqual(h().valendo, 'Fone'); assert.strictEqual(h().typed, true);
  s.action('wheelSpin', {}); done();
  assert.strictEqual(s.winners[1].prize, 'Fone');
  assert.strictEqual(h().valendo, 'Caneca', 'digitado não gasta a lista');
  s.action('wheelPrize', { text: '' });
  s.action('wheelSpin', {}); done();
  assert.strictEqual(s.winners[2].prize, '');
  s.action('wheelSpin', {}); done();
  assert.strictEqual(s.winners[3].prize, 'Caneca');
  assert.strictEqual(h().valendo, '');
  s.action('wheelSpin', {}); done();
  assert.strictEqual(s.winners[4].prize, '', 'acabou a lista: sorteia sem brinde');
  const pv = s.viewFor([...s.participants.values()][0] || { name: 'x' }).ev; // sem participantes: só não quebra
  assert.ok(pv);
});
