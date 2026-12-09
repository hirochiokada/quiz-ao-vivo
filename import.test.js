'use strict';
// 3.3.0: sala aberta com 0 perguntas (X02), importação da planilha na sala de espera (X04), restauração (X05) e modelo (X09).
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const ExcelJS = require('exceljs');

process.env.ADMIN_PASSWORD = 'senha-de-teste-123';
process.env.TRUST_PROXY = '1';
delete process.env.ENABLE_LOAD_TEST;
const { server, io } = require('./server');
const { SessionManager, sanitizeSnapshot } = require('./session');
const { normalizeQuiz } = require('./quiz');
const { buildTemplate } = require('./sheet');
const { io: ioc } = require('socket.io-client');

let base, token;
before(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  token = (await (await fetch(base + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.9.0.1' }, body: JSON.stringify({ password: process.env.ADMIN_PASSWORD }) })).json()).token;
});
after(() => { if (server.closeAllConnections) server.closeAllConnections(); io.close(); });

const auth = (t = token) => ({ authorization: 'Bearer ' + t });
const openRoom = async quiz => fetch(`${base}/api/sessions`, { method: 'POST', headers: { ...auth(), 'content-type': 'application/json' }, body: JSON.stringify({ quiz }) });
const listSessions = async () => (await fetch(`${base}/api/sessions`, { headers: auth() })).json();
const send = (code, body, headers = auth()) => fetch(`${base}/api/sessions/${code}/import`, {
  method: 'POST', headers: { ...headers, 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }, body,
});
async function sheet(n, { bad = false, settings = false } = {}) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Perguntas');
  ws.addRow(['Pergunta', 'A', 'B', 'C', 'Correta']);
  for (let i = 1; i <= n; i++) ws.addRow([`Pergunta ${i}`, 'a', 'b', 'c', i === n && bad ? 'G' : 'B']);
  if (settings) wb.addWorksheet('Configurações').addRow(['Pontuação por tempo', 'Sim']);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const connect = () => new Promise(r => { const c = ioc(base, { transports: ['websocket'], forceNew: true }); c.on('connect', () => r(c)); });
const emit = (c, ev, data) => new Promise(r => c.emit(ev, data, r));
const sessionOf = async code => (await listSessions()).find(s => s.code === code);

test('X02: POST /api/sessions aceita quiz com título e 0 perguntas; sala no lobby com 0 perguntas', async () => {
  const r = await openRoom({ title: 'Reunião', questions: [] });
  assert.strictEqual(r.status, 200);
  const { code } = await r.json();
  const s = await sessionOf(code);
  assert.strictEqual(s.phase, 'lobby');
  assert.strictEqual(s.questions, 0);
});

test('X02: os demais erros continuam valendo (sem título; pergunta sem correta)', async () => {
  const a = await openRoom({ title: '', questions: [] });
  assert.strictEqual(a.status, 400);
  assert.deepStrictEqual((await a.json()).errors, ['O quiz precisa de um título.']);
  const b = await openRoom({ title: 'Q', questions: [{ text: 'P', options: [{ text: 'A' }, { text: 'B' }] }] });
  assert.strictEqual(b.status, 400);
  assert.deepStrictEqual((await b.json()).errors, ['Pergunta 1: marque a alternativa correta.']);
});

test('X04/X09: modelo baixado (com token) e importado numa sala vazia; telão recebe cópia imediata; depois de iniciar, 409', async () => {
  assert.strictEqual((await fetch(`${base}/api/sheet-template.xlsx`)).status, 401);
  const tpl = await fetch(`${base}/api/sheet-template.xlsx`, { headers: auth() });
  assert.strictEqual(tpl.status, 200);
  assert.match(tpl.headers.get('content-disposition'), /modelo-quiz-ao-vivo\.xlsx/);
  const file = Buffer.from(await tpl.arrayBuffer());

  const { code } = await (await openRoom({ title: 'Reunião', questions: [] })).json();
  const host = await connect(), player = await connect();
  try {
    assert.deepStrictEqual(await emit(host, 'host:watch', { code, token }), { ok: true });
    assert.ok((await emit(player, 'join', { code, name: 'Ana' })).ok);
    const snaps = [];
    host.on('host:snapshot', s => snaps.push(s));
    const playerEvents = [];
    player.onAny(ev => playerEvents.push(ev));

    const r = await send(code, file);
    assert.strictEqual(r.status, 200);
    const d = await r.json();
    assert.strictEqual(d.imported, 2);
    assert.strictEqual(d.previous, 0);
    assert.strictEqual(d.participants, 1);
    assert.deepStrictEqual(d.warnings, ['Configurações da planilha ignoradas: a sessão já está aberta.']);
    assert.deepStrictEqual(d.preview.map(p => p.correct), [['B'], ['A', 'C']]);
    assert.deepStrictEqual(d.preview.map(p => [p.timeLimit, p.points]), [[20, 1000], [20, 1000]]);
    assert.strictEqual(d.shuffleQuestions, false);
    assert.strictEqual(d.questions.length, 2);
    assert.ok(d.questions.every(q => q.id));
    await new Promise(res => setTimeout(res, 300));
    // X05: cópia de segurança imediata com as perguntas importadas
    assert.ok(snaps.some(s => s.quiz.questions.length === 2), 'host:snapshot com 2 perguntas');
    assert.deepStrictEqual(playerEvents, [], 'o público não recebe nada');
    assert.strictEqual((await sessionOf(code)).questions, 2);

    // inicia: a importação passa a ser recusada (D1) e nada muda
    assert.deepStrictEqual(await emit(host, 'host:action', { action: 'next', payload: { from: { phase: 'lobby', index: -1 } } }), { ok: true });
    assert.strictEqual((await sessionOf(code)).phase, 'question');
    const late = await send(code, await sheet(5));
    assert.strictEqual(late.status, 409);
    assert.strictEqual((await late.json()).error, 'O quiz já começou. Não é possível trocar as perguntas.');
    assert.strictEqual((await sessionOf(code)).questions, 2);

    // PR-10: encerrar e reiniciar volta à sala de espera e reabre a importação
    await emit(host, 'host:action', { action: 'end' });
    await emit(host, 'host:action', { action: 'restart' });
    const again = await send(code, await sheet(3));
    assert.strictEqual(again.status, 200);
    assert.strictEqual((await again.json()).previous, 2);
    assert.strictEqual((await sessionOf(code)).questions, 3);
  } finally { host.close(); player.close(); }
});

test('X04: várias importações seguidas, vale a última; código e participantes mantidos', async () => {
  const { code } = await (await openRoom({ title: 'Q', questions: [] })).json();
  for (const n of [5, 8, 6]) assert.strictEqual((await send(code, await sheet(n))).status, 200);
  const s = await sessionOf(code);
  assert.strictEqual(s.code, code);
  assert.strictEqual(s.questions, 6);
  assert.strictEqual(s.phase, 'lobby');
});

test('X04: tudo ou nada; 401, 404, 415 e 413; nada muda na sessão', async () => {
  const { code } = await (await openRoom({ title: 'Q', questions: [] })).json();
  assert.strictEqual((await send(code, await sheet(10))).status, 200);
  const bad = await send(code, await sheet(12, { bad: true }));
  assert.strictEqual(bad.status, 400);
  const b = await bad.json();
  assert.deepStrictEqual(b.errors, ['Linha 13, coluna E (Correta): "G" não é válido. Use letras de A a F (ex.: B, ou A,C).']);
  assert.strictEqual(b.previous, 10);
  assert.strictEqual((await sessionOf(code)).questions, 10);

  assert.strictEqual((await send(code, await sheet(2), {})).status, 401);
  assert.strictEqual((await send(code, await sheet(2), auth('token-invalido'))).status, 401);
  const before = (await listSessions()).length;
  const nf = await send('ZZZZZZ', await sheet(2));
  assert.strictEqual(nf.status, 404);
  assert.strictEqual((await listSessions()).length, before, 'nenhuma sessão nova');

  const csv = await send(code, Buffer.from('Pergunta;A;B;Correta\nP;a;b;A\n'));
  assert.strictEqual(csv.status, 415);
  assert.match((await csv.json()).error, /^Salve como Excel \(\.xlsx\)/);
  const big = await send(code, Buffer.concat([await sheet(2), Buffer.alloc(1.2 * 1024 * 1024)]));
  assert.strictEqual(big.status, 413);
  assert.strictEqual((await big.json()).error, 'A planilha passa de 1 MB. Apague abas, imagens ou linhas que não são usadas e envie de novo.');
  const broken = await send(code, (await sheet(2)).subarray(0, 300));
  assert.strictEqual(broken.status, 400);
  assert.strictEqual((await broken.json()).error, 'Não foi possível ler esta planilha. Salve no Excel (Ctrl+S), feche o arquivo e envie de novo.');
  assert.strictEqual((await sessionOf(code)).questions, 10);
});

// ---------- motor da sessão, sem servidor
const fakeIo = () => ({ to: () => ({ emit() {} }), sockets: { sockets: new Map(), adapter: { rooms: new Map() } } });
const fakeSocket = (() => { let n = 0; return () => ({ id: 'x' + (++n), data: {}, join() {}, leave() {}, emit() {} }); })();
const roundTrip = v => JSON.parse(JSON.stringify(v));

test('X02: next com 0 perguntas é ignorado (fase, índice e startedAt não mudam)', () => {
  const s = new SessionManager(fakeIo()).create(normalizeQuiz({ title: 'Q', questions: [] }));
  for (const n of ['Ana', 'Bia', 'Caio']) s.join(fakeSocket(), { name: n });
  s.action('next');
  s.action('next', { from: { phase: 'lobby', index: -1 } });
  assert.strictEqual(s.phase, 'lobby');
  assert.strictEqual(s.index, -1);
  assert.strictEqual(s.startedAt, null);
});

test('X04: importação com embaralhamento: quiz.questions guarda a ordem da planilha; sessionId e participantes mantidos', async () => {
  const s = new SessionManager(fakeIo()).create(normalizeQuiz({ title: 'Q', questions: [], settings: { shuffleQuestions: true, shuffleOptions: true } }));
  s.join(fakeSocket(), { name: 'Ana' });
  const sid = s.sessionId;
  const qs = normalizeQuiz({ title: 'x', questions: Array.from({ length: 6 }, (_, i) => ({ text: `P${i}`, options: [{ text: 'a', correct: true }, { text: 'b' }] })) }).questions;
  assert.strictEqual(s.importQuestions(qs), 0);
  assert.deepStrictEqual(s.quiz.questions.map(q => q.text), ['P0', 'P1', 'P2', 'P3', 'P4', 'P5']);
  assert.deepStrictEqual(s.questions.map(q => q.text).sort(), ['P0', 'P1', 'P2', 'P3', 'P4', 'P5']);
  assert.strictEqual(s.sessionId, sid);
  assert.strictEqual(s.participants.size, 1);
  s.action('next');
  assert.strictEqual(s.phase, 'question');
  assert.strictEqual(s.importQuestions(qs), null, 'fora do lobby é recusada');
});

test('X05: cópia com 0 perguntas é aceita no lobby e restaurada com código e participantes', () => {
  const s = new SessionManager(fakeIo()).create(normalizeQuiz({ title: 'Q', questions: [] }));
  for (const n of ['Ana', 'Bia', 'Caio']) s.join(fakeSocket(), { name: n });
  const snap = roundTrip(s.snapshot());
  assert.strictEqual(sanitizeSnapshot(snap).quiz.questions.length, 0);
  const { session: r, restored } = new SessionManager(fakeIo()).restore(snap);
  assert.ok(restored);
  assert.strictEqual(r.code, s.code);
  assert.strictEqual(r.participants.size, 3);
  assert.strictEqual(r.questions.length, 0);
  assert.strictEqual(r.phase, 'lobby');
});

test('X05: cópia com 0 perguntas fora do lobby é recusada (pela fase original); menos de 2 alternativas também', () => {
  const s = new SessionManager(fakeIo()).create(normalizeQuiz({ title: 'Q', questions: [] }));
  const snap = roundTrip(s.snapshot());
  for (const phase of ['question', 'reveal', 'leaderboard', 'ended']) {
    assert.throws(() => sanitizeSnapshot({ ...snap, phase, index: 0 }), /^Error: Cópia da sessão inválida \(perguntas\)\.$/, phase);
  }
  const one = roundTrip(snap);
  one.quiz.questions = [{ id: 'q1', text: 'P', options: [{ id: 'a', text: 'A', correct: true }] }];
  assert.throws(() => sanitizeSnapshot(one), /perguntas/);
});

test('X05: reinício logo após importar volta com as perguntas importadas (não as anteriores)', async () => {
  const s = new SessionManager(fakeIo()).create(normalizeQuiz({ title: 'Q', questions: Array.from({ length: 10 }, (_, i) => ({ text: `Old${i}`, options: [{ text: 'a', correct: true }, { text: 'b' }] })) }));
  s.join(fakeSocket(), { name: 'Ana' });
  const { readQuestionsSheet } = require('./sheet');
  const r = await readQuestionsSheet(await sheet(6));
  s.importQuestions(r.questions);
  const back = new SessionManager(fakeIo()).restore(roundTrip(s.snapshot())).session;
  assert.deepStrictEqual(back.questions.map(q => q.text), r.questions.map(q => q.text));
  assert.strictEqual(back.participants.size, 1);
});

test('X09: modelo gerado é um .xlsx válido de até 1 MB', async () => {
  const b = await buildTemplate();
  assert.ok(b.length < 1024 * 1024);
  assert.strictEqual(b.readUInt32LE(0), 0x04034b50);
});

// ---------- 3.3.1: pergunta totalmente em branco (a que o editor cria sozinho) não conta
const blankQ = () => ({ id: 'b1', text: '', image: null, multiple: false, timeLimit: 20, points: 1000,
  options: [{ id: 'o1', text: '', correct: false }, { id: 'o2', text: '', correct: false }, { id: 'o3', text: '', correct: false }, { id: 'o4', text: '', correct: false }] });

test('3.3.1: POST /api/sessions descarta pergunta totalmente em branco (200, sala com 0 perguntas)', async () => {
  const r = await openRoom({ title: 'Só título', questions: [blankQ()] });
  assert.strictEqual(r.status, 200);
  assert.strictEqual((await sessionOf((await r.json()).code)).questions, 0);
});

test('3.3.1: em branco no meio de perguntas válidas é descartada; as válidas ficam', async () => {
  const ok = { text: 'P', options: [{ text: 'A', correct: true }, { text: 'B' }] };
  const r = await openRoom({ title: 'Q', questions: [ok, blankQ(), ok] });
  assert.strictEqual(r.status, 200);
  assert.strictEqual((await sessionOf((await r.json()).code)).questions, 2);
});

test('3.3.1: pergunta parcialmente preenchida continua bloqueando (400)', async () => {
  const soCorreta = blankQ(); soCorreta.options[0].correct = true; // nenhuma correta conta como preenchimento
  const soTexto = { ...blankQ(), text: 'Qual?' };
  const soAlt = blankQ(); soAlt.options[1].text = 'B';
  for (const q of [soCorreta, soTexto, soAlt]) {
    const r = await openRoom({ title: 'Q', questions: [q] });
    assert.strictEqual(r.status, 400);
    assert.ok((await r.json()).errors.length > 0);
  }
});
