'use strict';
// 4.1 "Telão só exibição + controle separado" (docs/backlog-v4.md, T02, T05, T06 e T09):
// papéis das telas, conteúdo enviado ao telão (conferido no payload), comandos repetidos por dois controles,
// QR de uso único do controle no celular e cópia de segurança "só se mais nova".
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PASSWORD = 'senha-de-teste-4-1-papeis';
process.env.ADMIN_PASSWORD = PASSWORD;
process.env.TRUST_PROXY = '1';
delete process.env.ENABLE_LOAD_TEST;
const { server, io } = require('./server');
const { io: ioc } = require('socket.io-client');

let base;
before(() => new Promise(r => server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
after(() => { if (server.closeAllConnections) server.closeAllConnections(); io.close(); });

let ipSeq = 0;
const getToken = async () => (await (await fetch(base + '/api/login', {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.41.0.${++ipSeq}` }, body: JSON.stringify({ password: PASSWORD }),
})).json()).token;
const auth = t => ({ authorization: 'Bearer ' + t });
const QUIZ = {
  title: 'Papéis', settings: { rankingMode: 'during', showCorrectAnswer: true },
  questions: [
    { text: 'Capital?', timeLimit: 30, options: [{ text: 'Rio' }, { text: 'Brasília', correct: true }, { text: 'Recife' }] },
    { text: 'Dois?', timeLimit: 30, options: [{ text: 'Sim', correct: true }, { text: 'Não' }] },
  ],
};
const openSession = async (t, quiz = QUIZ) => (await (await fetch(`${base}/api/sessions`, {
  method: 'POST', headers: { ...auth(t), 'content-type': 'application/json' }, body: JSON.stringify({ quiz }),
})).json()).code;
const connect = () => new Promise(r => { const c = ioc(base, { transports: ['websocket'], forceNew: true }); c.on('connect', () => r(c)); });
const emit = (c, ev, data) => new Promise(r => c.emit(ev, data, r));
const sleep = ms => new Promise(r => setTimeout(r, ms));
// guarda tudo o que o socket recebe (para conferir o payload, não só a tela)
const record = c => { const got = []; c.onAny((ev, data) => got.push({ ev, data })); return got; };
const waitFor = async (pred, ms = 4000) => {
  const t = Date.now();
  while (!pred() && Date.now() - t < ms) await sleep(20);
  assert.ok(pred(), 'tempo esgotado esperando a condição');
};
const lastState = got => { const s = got.filter(x => x.ev === 'host:state'); return s.length ? s[s.length - 1].data : null; };

test('T02 (a, g): telão sem gabarito e sem votos parciais no payload; controle e host:watch sem papel recebem tudo', async () => {
  const t = await getToken();
  const code = await openSession(t);
  const display = await connect(), control = await connect(), legacy = await connect(), p1 = await connect(), p2 = await connect();
  try {
    const gotD = record(display), gotC = record(control), gotL = record(legacy);
    assert.deepStrictEqual(await emit(display, 'host:watch', { code, token: t, role: 'display', snapshot: false }), { ok: true });
    assert.deepStrictEqual(await emit(control, 'host:watch', { code, token: t, role: 'control', snapshot: false }), { ok: true });
    assert.deepStrictEqual(await emit(legacy, 'host:watch', { code, token: t }), { ok: true }); // 4.0: sem papel = modo simples
    assert.ok((await emit(p1, 'join', { code, name: 'Ana' })).ok);
    assert.ok((await emit(p2, 'join', { code, name: 'Bia' })).ok);
    await waitFor(() => lastState(gotC) && lastState(gotC).total === 2);
    // sala de espera: o telão recebe os nomes (como hoje) e a situação do telão vai para o controle
    await waitFor(() => lastState(gotD) && lastState(gotD).participants.length === 2);
    assert.strictEqual(lastState(gotC).displays, 2, 'telão + modo simples contam como palco');

    const pq = new Promise(r => p1.on('state', s => { if (s.phase === 'question') r(s); }));
    assert.deepStrictEqual(await emit(control, 'host:action', { action: 'next' }), { ok: true });
    const q = await pq;
    const right = q.question.options[1].id;
    assert.ok((await emit(p1, 'answer', { optionIds: [right] })).ok);
    await waitFor(() => lastState(gotC).answered === 1 && lastState(gotD).answered === 1);

    // controle: gabarito e votos parciais
    const c = lastState(gotC);
    assert.deepStrictEqual(c.question.correctIds, [right]);
    assert.strictEqual(c.liveCounts[right], 1);
    assert.strictEqual(Object.values(c.liveCounts).reduce((a, b) => a + b, 0), 1);
    assert.strictEqual(c.participants.find(p => p.name === 'Ana').answered, true);
    // host:watch sem papel: igual à 4.0 (visão completa + cópia de segurança)
    const l = lastState(gotL);
    assert.deepStrictEqual(l.question.correctIds, [right]);
    assert.ok(gotL.some(x => x.ev === 'host:snapshot'), 'sem papel continua recebendo a cópia');

    // telão: nada de gabarito nem de votos em NENHUM payload recebido durante a pergunta
    const duringQuestion = gotD.filter(x => x.data && x.data.phase === 'question');
    assert.ok(duringQuestion.length >= 1);
    for (const { ev, data } of gotD) {
      assert.notStrictEqual(ev, 'host:snapshot', 'telão que não é dono não recebe a cópia');
      if (data && data.phase === 'question') {
        const txt = JSON.stringify(data);
        assert.doesNotMatch(txt, /correctIds|liveCounts|"correct"|"counts"|fullRanking|rankingNext/, txt.slice(0, 200));
        assert.strictEqual(data.reveal, null);
        assert.deepStrictEqual(data.participants, [], 'sem lista de quem respondeu');
        assert.deepStrictEqual(Object.keys(data.question.options[0]).sort(), ['id', 'text']);
      }
    }

    // revelação: o telão recebe contagens finais e a correta (configuração "mostrar a resposta correta")
    assert.deepStrictEqual(await emit(control, 'host:action', { action: 'closeQuestion' }), { ok: true });
    await waitFor(() => lastState(gotD).phase === 'reveal');
    const d = lastState(gotD);
    assert.deepStrictEqual(d.reveal.correctIds, [right]);
    assert.strictEqual(d.reveal.counts[right], 1);
    assert.strictEqual(d.question.correctIds, undefined);
  } finally { [display, control, legacy, p1, p2].forEach(x => x.close()); }
});

test('T02 (b): telão só executa os atalhos de reserva; o resto é recusado sem mudar nada', async () => {
  const t = await getToken();
  const code = await openSession(t);
  const display = await connect(), control = await connect(), p = await connect();
  try {
    const gotC = record(control);
    await emit(display, 'host:watch', { code, token: t, role: 'display', snapshot: false });
    await emit(control, 'host:watch', { code, token: t, role: 'control', snapshot: false });
    const pj = await emit(p, 'join', { code, name: 'Caio' });
    const pid = () => lastState(gotC).participants[0].id;
    await waitFor(() => lastState(gotC) && lastState(gotC).total === 1);
    const step = () => { const s = lastState(gotC); return { phase: s.phase, index: s.question ? s.question.index : -1, sessionId: s.sessionId }; };
    for (const [action, payload] of [['closeQuestion'], ['end'], ['restart'], ['lock', { locked: true }], ['kick', { pid: pid() }], ['next']]) {
      assert.deepStrictEqual(await emit(display, 'host:action', { action, payload }), { error: 'Não autorizado.' }, action);
    }
    await sleep(250);
    assert.strictEqual(lastState(gotC).phase, 'lobby');
    assert.strictEqual(lastState(gotC).locked, false);
    assert.strictEqual(lastState(gotC).total, 1);
    // reserva: avançar com a etapa, pausar e retomar
    assert.deepStrictEqual(await emit(display, 'host:action', { action: 'next', payload: { from: step() } }), { ok: true });
    await waitFor(() => lastState(gotC).phase === 'question');
    // durante a pergunta, o avançar do telão não encerra a pergunta (só o controle encerra)
    assert.deepStrictEqual(await emit(display, 'host:action', { action: 'next', payload: { from: step() } }), { error: 'Não autorizado.' });
    assert.deepStrictEqual(await emit(display, 'host:action', { action: 'pause', payload: { from: step() } }), { ok: true });
    await waitFor(() => lastState(gotC).paused === true);
    assert.deepStrictEqual(await emit(display, 'host:action', { action: 'resume', payload: { from: step() } }), { ok: true });
    await waitFor(() => lastState(gotC).paused === false);
    assert.strictEqual(lastState(gotC).phase, 'question');
    assert.ok(pj.ok);
  } finally { [display, control, p].forEach(x => x.close()); }
});

test('T05 (c): dois controles repetindo a mesma ação para a mesma etapa: executa uma vez, o segundo é "ignorado"', async () => {
  const t = await getToken();
  const code = await openSession(t);
  const c1 = await connect(), c2 = await connect(), p = await connect();
  try {
    const got = record(c1);
    await emit(c1, 'host:watch', { code, token: t, role: 'control', snapshot: false });
    await emit(c2, 'host:watch', { code, token: t, role: 'control', snapshot: false });
    assert.ok((await emit(p, 'join', { code, name: 'Duda' })).ok);
    await waitFor(() => lastState(got).total === 1);
    const step = () => { const s = lastState(got); return { phase: s.phase, index: s.question ? s.question.index : -1, sessionId: s.sessionId }; };
    const both = async (action, extra = {}) => {
      const from = step();
      return Promise.all([c1, c2].map(c => emit(c, 'host:action', { action, payload: { ...extra, from } })));
    };
    const outcome = rs => rs.map(r => (r.ignored ? 'ignorado' : r.ok ? 'ok' : r.error)).sort();

    assert.deepStrictEqual(outcome(await both('next')), ['ignorado', 'ok']); // inicia uma vez
    await waitFor(() => lastState(got).phase === 'question' && lastState(got).question.index === 0);
    assert.deepStrictEqual(outcome(await both('pause')), ['ignorado', 'ok']);
    await waitFor(() => lastState(got).paused);
    assert.deepStrictEqual(outcome(await both('resume')), ['ignorado', 'ok']);
    await waitFor(() => !lastState(got).paused);
    assert.deepStrictEqual(outcome(await both('closeQuestion')), ['ignorado', 'ok']);
    await waitFor(() => lastState(got).phase === 'reveal');
    // revelação da pergunta 1 → classificação (e não direto para a pergunta 2)
    assert.deepStrictEqual(outcome(await both('next')), ['ignorado', 'ok']);
    await waitFor(() => lastState(got).phase === 'leaderboard');
    await sleep(300);
    assert.strictEqual(lastState(got).phase, 'leaderboard');
    assert.deepStrictEqual(outcome(await both('next')), ['ignorado', 'ok']);
    await waitFor(() => lastState(got).phase === 'question' && lastState(got).question.index === 1);
    assert.deepStrictEqual(outcome(await both('end')), ['ignorado', 'ok']);
    await waitFor(() => lastState(got).phase === 'ended');
    const sid = lastState(got).sessionId;
    assert.deepStrictEqual(outcome(await both('restart')), ['ignorado', 'ok']); // reinicia uma vez só
    await waitFor(() => lastState(got).phase === 'lobby');
    assert.notStrictEqual(lastState(got).sessionId, sid);
    // comando com a etapa antiga (controle desatualizado) é ignorado
    assert.deepStrictEqual(await emit(c2, 'host:action', { action: 'restart', payload: { from: { phase: 'ended', index: 1, sessionId: sid } } }), { ok: true, ignored: true });
    // idempotentes por natureza: bloquear com o valor desejado e remover a mesma pessoa
    assert.deepStrictEqual(outcome(await Promise.all([c1, c2].map(c => emit(c, 'host:action', { action: 'lock', payload: { locked: true } })))), ['ignorado', 'ok']);
    await waitFor(() => lastState(got).locked === true);
    const pid = lastState(got).participants[0].id;
    assert.deepStrictEqual(outcome(await Promise.all([c1, c2].map(c => emit(c, 'host:action', { action: 'kick', payload: { pid } })))), ['ignorado', 'ok']);
    await waitFor(() => lastState(got).total === 0);
  } finally { [c1, c2, p].forEach(x => x.close()); }
});

test('T09 (e): controle no celular (snapshot: false) não recebe host:snapshot; a aba dona recebe, com seq crescente', async () => {
  const t = await getToken();
  const code = await openSession(t);
  const phone = await connect(), owner = await connect(), reserve = await connect(), p = await connect();
  try {
    const gotP = record(phone), gotO = record(owner), gotR = record(reserve);
    await emit(phone, 'host:watch', { code, token: t, role: 'control', snapshot: false, remote: true });
    await emit(owner, 'host:watch', { code, token: t, role: 'control', snapshot: true });
    await emit(reserve, 'host:watch', { code, token: t, role: 'control', snapshot: false }); // aba de reserva no notebook
    assert.ok((await emit(p, 'join', { code, name: 'Eva' })).ok);
    await waitFor(() => gotO.filter(x => x.ev === 'host:snapshot').length >= 2, 4000);
    const seqs = gotO.filter(x => x.ev === 'host:snapshot').map(x => x.data.seq);
    assert.ok(seqs.every((s, i) => i === 0 || s > seqs[i - 1]), `seq crescente: ${seqs}`);
    assert.ok(!gotP.some(x => x.ev === 'host:snapshot'), 'celular sem cópia');
    assert.ok(!gotR.some(x => x.ev === 'host:snapshot'), 'reserva sem cópia');
    // a reserva vira dona (a aba dona fechou): passa a receber na hora; a situação vai para o controle
    reserve.emit('host:backup', { on: true });
    await waitFor(() => gotR.some(x => x.ev === 'host:snapshot'));
    owner.emit('host:report', { snapFailed: true });
    await waitFor(() => lastState(gotP) && lastState(gotP).backup.snapFailed === true);
    assert.strictEqual(lastState(gotP).backup.holders, 2);
    // o celular nunca recebe a cópia, mesmo pedindo como a reserva? (não pede: confere que nada chegou até aqui)
    assert.ok(!gotP.some(x => x.ev === 'host:snapshot'));
  } finally { [phone, owner, reserve, p].forEach(x => x.close()); }
});

test('T02/T06: logout tira telão e controles da sala; o telão recebe host:revoked e mais nada', async () => {
  const t = await getToken();
  const code = await openSession(t);
  const display = await connect(), control = await connect();
  try {
    const gotD = record(display);
    await emit(display, 'host:watch', { code, token: t, role: 'display' });
    await emit(control, 'host:watch', { code, token: t, role: 'control', snapshot: false });
    assert.strictEqual((await fetch(`${base}/api/logout`, { method: 'POST', headers: auth(t) })).status, 200);
    await waitFor(() => gotD.some(x => x.ev === 'host:revoked'));
    gotD.length = 0;
    const p = await connect();
    assert.ok((await emit(p, 'join', { code, name: 'Fred' })).ok);
    await sleep(1300);
    assert.deepStrictEqual(gotD.map(x => x.ev), []);
    assert.match((await emit(control, 'host:action', { action: 'next' })).error, /não autorizado/i);
    p.close();
  } finally { [display, control].forEach(x => x.close()); }
});

test('T01: /api/sessions informa quantos telões estão conectados; rotas novas respondem', async () => {
  const t = await getToken();
  const code = await openSession(t);
  const list = async () => (await (await fetch(`${base}/api/sessions`, { headers: auth(t) })).json()).find(s => s.code === code);
  assert.strictEqual((await list()).displays, 0);
  const d = await connect();
  try {
    await emit(d, 'host:watch', { code, token: t, role: 'display', snapshot: false });
    assert.strictEqual((await list()).displays, 1);
    d.close();
    await sleep(300);
    assert.strictEqual((await list()).displays, 0);
  } finally { d.close(); }
  for (const u of [`/admin/sala/${code}`, `/host/${code}`, `/host/${code}?modo=simples`, `/controle/${code}`, '/js/live.js', '/js/control.js']) {
    assert.strictEqual((await fetch(base + u)).status, 200, u);
  }
});

// ---------- T06: QR do controle no celular (token de uso único, 10 min, login)
const genQr = (t, code) => fetch(`${base}/api/sessions/${code}/control-qr`, { method: 'POST', headers: auth(t) });
const redeem = (t, code, token) => fetch(`${base}/api/control-qr/redeem`, {
  method: 'POST', headers: { ...(t ? auth(t) : {}), 'content-type': 'application/json' }, body: JSON.stringify({ code, token }),
});
const EXPIRED = 'Este QR do controle expirou. Gere outro no notebook, em Sala aberta.';

test('T06 (d): QR de uso único: sem login, válido, usado, substituído, sala errada e expirado', async () => {
  const t = await getToken();
  const code = await openSession(t), other = await openSession(t);
  // sem login: 401 (para gerar e para usar)
  assert.strictEqual((await fetch(`${base}/api/sessions/${code}/control-qr`, { method: 'POST' })).status, 401);
  assert.strictEqual((await redeem(null, code, 'x')).status, 401);
  // nunca existe GET com o token
  assert.strictEqual((await fetch(`${base}/api/sessions/${code}/control-qr`, { headers: auth(t) })).status, 404);

  const r1 = await genQr(t, code);
  assert.strictEqual(r1.status, 200);
  assert.strictEqual(r1.headers.get('cache-control'), 'no-store');
  const b1 = await r1.json();
  assert.match(b1.svg, /^<svg/);
  assert.strictEqual(b1.ttlMs, 10 * 60e3);
  assert.ok(Math.abs(Date.parse(b1.expiresAt) - (Date.now() + 10 * 60e3)) < 5000);
  // o token não vem em campo próprio da resposta: só dentro do QR. O teste lê o token no mapa em memória do servidor.
  assert.deepStrictEqual(Object.keys(b1).sort(), ['expiresAt', 'svg', 'ttlMs']);
  const { controlQrsForTest } = require('./server');
  const tok1 = controlQrsForTest.get(code).token;
  assert.ok(Buffer.from(tok1, 'base64url').length >= 16, 'pelo menos 128 bits');
  // gerar outro invalida o anterior
  await genQr(t, code);
  const tok2 = controlQrsForTest.get(code).token;
  assert.notStrictEqual(tok1, tok2);
  let r = await redeem(t, code, tok1);
  assert.strictEqual(r.status, 410);
  assert.deepStrictEqual(await r.json(), { error: EXPIRED, expired: true });
  // token de outra sala
  r = await redeem(t, other, tok2);
  assert.strictEqual(r.status, 410);
  assert.strictEqual((await r.json()).error, EXPIRED);
  // válido: uma vez
  r = await redeem(t, code, tok2);
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(await r.json(), { ok: true, code });
  r = await redeem(t, code, tok2);
  assert.strictEqual(r.status, 410, 'usado');
  // expirado (10 min)
  await genQr(t, code);
  const q = controlQrsForTest.get(code);
  q.exp = Date.now() - 1;
  r = await redeem(t, code, q.token);
  assert.strictEqual(r.status, 410);
  assert.strictEqual((await r.json()).error, EXPIRED);
  // sala inexistente
  assert.strictEqual((await genQr(t, 'ZZZZZZ')).status, 404);
});

test('T06: o link do QR leva o token no fragmento de /controle/{código} (nunca no caminho nem na query)', async () => {
  const src = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
  assert.match(src, /`\$\{publicBase\(req\)\}\/controle\/\$\{s\.code\}#c=\$\{token\}`/);
  assert.doesNotMatch(src, /console\.(log|warn|error)\([^)]*token/i, 'o token nunca vai para o log');
  // a página do controle tira o token da barra de endereço na hora e o envia no corpo de um POST autenticado
  const ctl = fs.readFileSync(path.join(__dirname, 'control.js'), 'utf8');
  assert.match(ctl, /history\.replaceState\(null, '', location\.pathname\)/);
  assert.match(ctl, /'\/api\/control-qr\/redeem'/);
});

// ---------- T09 (f): LiveStore grava a cópia só se for mais nova (common.js rodando com um localStorage falso)
test('T09 (f): cópia de segurança nunca regride (seq 41 guardada: 40 e 41 não gravam, 42 grava)', () => {
  const store = new Map();
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k),
    key: i => [...store.keys()][i] ?? null, get length() { return store.size; },
  };
  const ctx = vm.createContext({ localStorage, document: {}, console });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'common.js'), 'utf8') + '\n;this.LiveStore = LiveStore;', ctx);
  const LS = ctx.LiveStore;
  const snap = (seq, extra = {}) => ({ v: 1, code: 'ABCDEF', sessionId: 's1', seq, ...extra });
  assert.strictEqual(LS.saveSnap('ABCDEF', snap(41)), true);
  assert.strictEqual(LS.get('ABCDEF').snap.seq, 41);
  assert.strictEqual(LS.saveSnap('ABCDEF', snap(40, { phase: 'velha' })), true, 'atrasada: não é falha, só não grava');
  assert.strictEqual(LS.get('ABCDEF').snap.seq, 41);
  assert.strictEqual(LS.get('ABCDEF').snap.phase, undefined);
  LS.saveSnap('ABCDEF', snap(41, { phase: 'repetida' }));
  assert.strictEqual(LS.get('ABCDEF').snap.phase, undefined);
  LS.saveSnap('ABCDEF', snap(42, { phase: 'nova' }));
  assert.strictEqual(LS.get('ABCDEF').snap.seq, 42);
  assert.strictEqual(LS.get('ABCDEF').snap.phase, 'nova');
  // cópia da 4.0 (sem seq) guardada: a primeira cópia da 4.1 grava
  store.clear();
  LS.saveSnap('ABCDEF', { v: 1, code: 'ABCDEF' });
  LS.saveSnap('ABCDEF', snap(5));
  assert.strictEqual(LS.get('ABCDEF').snap.seq, 5);
  // espaço cheio continua sendo falha (false)
  localStorage.setItem = () => { throw new Error('QuotaExceeded'); };
  assert.strictEqual(LS.saveSnap('ABCDEF', snap(6)), false);
});

test('T09: restauração continua a sequência da cópia (o navegador aceita as cópias depois do reinício)', () => {
  const { SessionManager } = require('./session');
  const fakeIo = { to: () => ({ emit() {} }), sockets: { sockets: new Map(), adapter: { rooms: new Map() } } };
  const { normalizeQuiz } = require('./quiz');
  const s = new SessionManager(fakeIo).create(normalizeQuiz(QUIZ, null));
  const a = s.snapshot(), b = s.snapshot();
  assert.ok(b.seq > a.seq);
  const future = JSON.parse(JSON.stringify({ ...b, seq: b.seq + 1e9 })); // cópia com seq bem à frente do relógio
  const { session: r } = new SessionManager(fakeIo).restore(future);
  assert.ok(r.snapshot().seq > future.seq);
});

test('T09: o controle no celular nunca guarda cópia, nunca faz ping e nunca restaura (live.js)', () => {
  const live = fs.readFileSync(path.join(__dirname, 'live.js'), 'utf8');
  assert.match(live, /navigator\.locks\.request\(`quizhiro-sala-\$\{code\}`/, 'dono único por navegador (Web Locks)');
  assert.match(live, /snapshot: owner/);
  assert.match(live, /if \(remote\)/);
  assert.match(live, /O servidor reiniciou\. A sala volta assim que o apresentador entrar de novo no notebook \(controle ou telão\), com a senha\./);
  assert.match(live, /role, snapshot: owner, remote \}/, 'o celular se declara ao servidor (nunca recebe a cópia)');
});

// ---------- correções do QA 4.1 (docs/qa-v4.1.md)
test('B1: telão e controle avançando juntos (mesma etapa): um vale e o outro é "ignorado", nunca "Não autorizado."', async () => {
  const t = await getToken();
  const code = await openSession(t);
  const display = await connect(), control = await connect(), p = await connect();
  try {
    const got = record(control);
    await emit(display, 'host:watch', { code, token: t, role: 'display', snapshot: false });
    await emit(control, 'host:watch', { code, token: t, role: 'control', snapshot: false });
    assert.ok((await emit(p, 'join', { code, name: 'Gil' })).ok);
    await waitFor(() => lastState(got) && lastState(got).total === 1);
    const step = () => { const s = lastState(got); return { phase: s.phase, index: s.question ? s.question.index : -1, sessionId: s.sessionId }; };
    const outcome = rs => rs.map(r => (r.ignored ? 'ignorado' : r.ok ? 'ok' : r.error)).sort();
    // as duas ordens de chegada: telão primeiro e controle primeiro
    const both = async displayFirst => {
      const from = step();
      const order = displayFirst ? [display, control] : [control, display];
      return outcome(await Promise.all(order.map(c => emit(c, 'host:action', { action: 'next', payload: { from } }))));
    };
    assert.deepStrictEqual(await both(true), ['ignorado', 'ok'], 'sala de espera');
    await waitFor(() => lastState(got).phase === 'question');
    // o controle encerra a pergunta; na revelação o controle chega primeiro (o telão perde a corrida)
    assert.deepStrictEqual(await emit(control, 'host:action', { action: 'closeQuestion', payload: { from: step() } }), { ok: true });
    await waitFor(() => lastState(got).phase === 'reveal');
    assert.deepStrictEqual(await both(false), ['ignorado', 'ok'], 'revelação');
    await waitFor(() => lastState(got).phase === 'leaderboard');
    assert.deepStrictEqual(await both(true), ['ignorado', 'ok'], 'classificação');
    await waitFor(() => lastState(got).phase === 'question' && lastState(got).question.index === 1);
    // pedido do telão para a etapa velha (a revelação já passou, a pergunta 2 está aberta): ignorado, sem erro
    assert.deepStrictEqual(await emit(display, 'host:action', { action: 'next', payload: { from: { phase: 'leaderboard', index: 0, sessionId: lastState(got).sessionId } } }), { ok: true, ignored: true });
    // mas avançar durante a pergunta atual continua recusado (o telão nunca encerra a pergunta)
    assert.deepStrictEqual(await emit(display, 'host:action', { action: 'next', payload: { from: step() } }), { error: 'Não autorizado.' });
    await sleep(200);
    assert.strictEqual(lastState(got).phase, 'question');
  } finally { [display, control, p].forEach(x => x.close()); }
});

test('B3: o telão só guarda a cópia quando é a única tela do apresentador no notebook (o celular não conta)', async () => {
  const t = await getToken();
  const code = await openSession(t);
  const display = await connect(), phone = await connect(), control = await connect(), p = await connect();
  const snaps = got => got.filter(x => x.ev === 'host:snapshot').length;
  try {
    const gotD = record(display), gotP = record(phone);
    // telão + só o controle no celular: o telão é o dono (recebe a cópia e informa a situação)
    await emit(display, 'host:watch', { code, token: t, role: 'display', snapshot: true });
    await emit(phone, 'host:watch', { code, token: t, role: 'control', snapshot: true, remote: true }); // mesmo pedindo, o celular não recebe
    await waitFor(() => snaps(gotD) >= 1);
    display.emit('host:report', { snapFailed: true });
    await waitFor(() => lastState(gotP) && lastState(gotP).backup.snapFailed === true);
    assert.strictEqual(lastState(gotP).backup.holders, 1);
    display.emit('host:report', { snapFailed: false });
    await waitFor(() => lastState(gotP).backup.snapFailed === false);

    // um controle do notebook entra: o telão perde a guarda na hora, mesmo pedindo de novo
    const gotC = record(control);
    await emit(control, 'host:watch', { code, token: t, role: 'control', snapshot: true });
    await waitFor(() => snaps(gotC) >= 1);
    await waitFor(() => lastState(gotP).backup.holders === 1);
    display.emit('host:backup', { on: true });
    await emit(display, 'host:watch', { code, token: t, role: 'display', snapshot: true }); // refazer o watch também não dá a cópia
    const before = snaps(gotD);
    assert.ok((await emit(p, 'join', { code, name: 'Hugo' })).ok);
    await waitFor(() => snaps(gotC) >= 2, 4000); // nova cópia agendada (sala de espera) chegou ao controle
    await sleep(100);
    assert.strictEqual(snaps(gotD), before, 'o telão não recebe cópia com o controle do notebook conectado');
    assert.strictEqual(lastState(gotC).backup.holders, 1);
    // o telão não altera a situação "cópia/resultado" mostrada no controle
    display.emit('host:report', { snapFailed: true, result: 'saved' });
    await sleep(300);
    assert.strictEqual(lastState(gotC).backup.snapFailed, false);
    assert.strictEqual(lastState(gotC).backup.result, null);
    // o controle informa normalmente
    control.emit('host:report', { snapFailed: true });
    await waitFor(() => lastState(gotP).backup.snapFailed === true);
    control.emit('host:report', { snapFailed: false });
    await waitFor(() => lastState(gotP).backup.snapFailed === false);

    // o controle do notebook fecha: o telão (que continua pedindo) volta a ser o dono e recebe a cópia na hora
    control.close();
    await waitFor(() => snaps(gotD) > before);
    await waitFor(() => lastState(gotP).backup.holders === 1);
    assert.ok(!gotP.some(x => x.ev === 'host:snapshot'), 'o celular nunca recebe a cópia');
  } finally { [display, phone, control, p].forEach(x => x.close()); }
});

test('B3: modo simples conectado também tira a cópia do telão', async () => {
  const t = await getToken();
  const code = await openSession(t);
  const display = await connect(), simple = await connect();
  try {
    const gotD = record(display), gotS = record(simple);
    await emit(simple, 'host:watch', { code, token: t }); // sem papel = modo simples (4.0), com cópia
    await emit(display, 'host:watch', { code, token: t, role: 'display', snapshot: true });
    await waitFor(() => gotS.some(x => x.ev === 'host:snapshot'));
    await sleep(200);
    assert.ok(!gotD.some(x => x.ev === 'host:snapshot'));
    simple.close();
    await waitFor(() => gotD.some(x => x.ev === 'host:snapshot'));
  } finally { [display, simple].forEach(x => x.close()); }
});

// ---------- control.js rodando num DOM falso (vm): QR recusado (B2) e cabeçalho/Top 5 no celular (B5)
function loadControl({ hash = '', token = 'tok', session = new Map(), redeemStatus = 200 } = {}) {
  const els = new Map();
  const mkEl = id => {
    const cls = new Set();
    return {
      id, innerHTML: '', textContent: '', value: '', href: '', disabled: false, dataset: {},
      classList: {
        add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)), contains: c => cls.has(c),
        toggle: (c, on) => { if (on === undefined) on = !cls.has(c); if (on) cls.add(c); else cls.delete(c); return on; },
      },
      focus() {}, addEventListener() {}, insertAdjacentHTML() {}, appendChild() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [],
    };
  };
  const el = sel => { if (!els.has(sel)) els.set(sel, mkEl(sel.replace(/^#/, ''))); return els.get(sel); };
  const store = new Map([['quiz_admin_token', token]].filter(([, v]) => v));
  const localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), key: i => [...store.keys()][i] ?? null, get length() { return store.size; } };
  const sessionStorage = { getItem: k => (session.has(k) ? session.get(k) : null), setItem: (k, v) => session.set(k, String(v)), removeItem: k => session.delete(k) };
  const rooms = [], fetches = [], body = mkEl('body');
  const ctx = vm.createContext({
    console, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval, performance,
    localStorage, sessionStorage,
    location: { pathname: '/controle/ABCDEF', hash, search: '' },
    history: { replaceState: () => {} },
    navigator: {},
    document: { title: '', body, querySelector: el, querySelectorAll: () => [], getElementById: id => el('#' + id), createElement: () => mkEl(''), addEventListener() {} },
    fetch: async (url, opts) => { fetches.push(url); return { status: redeemStatus, ok: redeemStatus === 200, json: async () => (redeemStatus === 200 ? { ok: true } : { error: EXPIRED, expired: true }) }; },
    openLiveRoom: o => { rooms.push(o); return { retry() {}, act: async () => ({}), advance: async () => ({}), saveResult: async () => true }; },
    window: { open: () => null, addEventListener() {} },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'common.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'control.js'), 'utf8'), ctx);
  return { el, rooms, fetches, session, body };
}
const flush = () => new Promise(r => setTimeout(r, 20));

test('B2: QR recusado + recarregar não abre o controle de notebook; QR aceito vira modo celular (sem cópia)', async () => {
  const session = new Map();
  // 1) QR recusado (expirado, usado, de outra sala…): nada da sala abre
  let c = loadControl({ hash: '#c=tokenvelho', session, redeemStatus: 410 });
  await flush();
  assert.deepStrictEqual(c.fetches, ['/api/control-qr/redeem']);
  assert.strictEqual(c.rooms.length, 0);
  assert.match(c.el('#ctlMsg').innerHTML, /QR do controle recusado/);
  assert.strictEqual(session.get('quizhiro_ctl_remote_ABCDEF'), 'refused');
  // 2) recarregar a página (mesma aba, sem o fragmento): continua recusado, não vira controle de notebook
  c = loadControl({ session });
  await flush();
  assert.strictEqual(c.rooms.length, 0, 'o controle não abre');
  assert.deepStrictEqual(c.fetches, []);
  assert.match(c.el('#ctlMsg').innerHTML, /QR do controle recusado/);
  assert.ok(c.body.classList.contains('is-remote'), 'continua em modo celular');
  // 3) QR lido e página recarregada antes de usar o token (token perdido): também recusa
  const s2 = new Map([['quizhiro_ctl_remote_ABCDEF', 'qr']]);
  c = loadControl({ session: s2 });
  await flush();
  assert.strictEqual(c.rooms.length, 0);
  // 4) um QR novo e válido na mesma aba: abre como celular (remote = true) e continua assim ao recarregar
  c = loadControl({ hash: '#c=tokennovo', session, redeemStatus: 200 });
  await flush();
  assert.strictEqual(c.rooms.length, 1);
  assert.strictEqual(c.rooms[0].remote, true);
  assert.strictEqual(session.get('quizhiro_ctl_remote_ABCDEF'), '1');
  c = loadControl({ session });
  await flush();
  assert.strictEqual(c.rooms[0].remote, true, 'recarregado: continua celular');
  // 5) aba do notebook (sem QR): controle completo
  c = loadControl({ session: new Map() });
  await flush();
  assert.strictEqual(c.rooms[0].remote, false);
});

test('B5: controle no celular mostra a etapa no cabeçalho ("Perg. 3/10") e a classificação Top 5', async () => {
  const st = phase => ({
    phase, sessionId: 's1', paused: false, locked: false, startedAt: 1, expiresAt: Date.now() + 3600e3, displays: 1, backup: { holders: 1 },
    quiz: { title: 'Quiz <b>longo</b>', total: 10 }, connected: 8, total: 8, answered: 8, participants: [], liveCounts: null,
    question: { index: 2, total: 10, text: 'Q3', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correctIds: ['a'], rankingNext: true },
    reveal: { answered: 8, correct: 4, counts: { a: 4, b: 4 }, correctIds: ['a'] },
    fullRanking: Array.from({ length: 8 }, (_, i) => ({ rank: i + 1, name: 'P' + i, score: 100 - i })),
  });
  const phone = loadControl({ session: new Map([['quizhiro_ctl_remote_ABCDEF', '1']]) });
  await flush();
  phone.rooms[0].onState(st('leaderboard'));
  assert.strictEqual(phone.el('#ctlStep').textContent, 'Perg. 3/10');
  assert.match(phone.el('#ctlTitle').innerHTML, /<span class="only-notebook">Quiz &lt;b&gt;longo&lt;\/b&gt; · <\/span>ABC DEF/);
  assert.strictEqual((phone.el('#phase').innerHTML.match(/ctl-pos/g) || []).length, 5, 'Top 5 no celular');
  phone.rooms[0].onState(st('lobby'));
  assert.strictEqual(phone.el('#ctlStep').textContent, '', 'sala de espera sem etapa');
  const notebook = loadControl({ session: new Map() });
  await flush();
  notebook.rooms[0].onState(st('leaderboard'));
  assert.strictEqual(notebook.el('#ctlStep').textContent, 'Perg. 3/10');
  assert.strictEqual((notebook.el('#phase').innerHTML.match(/ctl-pos/g) || []).length, 8, 'notebook: até 10');
});

test('B6/M1: telão sem login não vai para a tela de login do /admin; mostra "Aguardando o apresentador" e espera sem prazo', () => {
  const host = fs.readFileSync(path.join(__dirname, 'host.js'), 'utf8');
  assert.doesNotMatch(host, /^if \(!Auth\.token\) location\.href/m, 'sem redirecionar o telão para o login');
  assert.match(host, /if \(!Auth\.token && SIMPLE\) location\.href = '\/admin\?next='/, 'o modo simples continua indo para o login');
  const fn = host.match(/function awaitPresenter\(\) \{[\s\S]*?\n\}/)[0];
  assert.match(host, /const AWAIT_PRESENTER = 'Aguardando o apresentador';/);
  assert.match(fn, /Para continuar, abra o controle neste computador e entre com a senha\./);
  assert.match(fn, /href="\/controle\/\$\{encodeURIComponent\(code\)\}"/, 'o link leva ao controle, onde a senha é digitada');
  assert.doesNotMatch(fn, /type="password"|\/admin/, 'nada de senha nem do painel no projetor');
  const onLogin = host.match(/onLoginError: \(\) => \{[\s\S]*?\n  \},/)[0];
  assert.match(onLogin, /awaitPresenter\(\)/);
  assert.doesNotMatch(onLogin, /60e3|NEUTRAL_UNAVAILABLE/, 'espera sem prazo: volta quando o apresentador entrar');
});

// ---------- reconferência do QA 4.1: N1 (sempre um guardião da cópia com controle do notebook) e O1
test('N1: telão + controles A e B; B (dono) fecha: o servidor pede a guarda ao controle A e a cópia nunca fica sem guardião', async () => {
  const t = await getToken();
  const code = await openSession(t);
  const display = await connect(), a = await connect(), b = await connect(), p = await connect();
  try {
    const gotA = record(a);
    // A responde ao pedido como o live.js: toma a trava do navegador e pede a cópia
    a.on('host:backup-needed', () => a.emit('host:backup', { on: true }));
    await emit(display, 'host:watch', { code, token: t, role: 'display', snapshot: true }); // trava herdada pelo telão
    await emit(b, 'host:watch', { code, token: t, role: 'control', snapshot: true });      // dono (tomou a trava)
    await emit(a, 'host:watch', { code, token: t, role: 'control', snapshot: false });     // reserva
    assert.ok((await emit(p, 'join', { code, name: 'Ivo' })).ok);
    await waitFor(() => lastState(gotA) && lastState(gotA).total === 1 && lastState(gotA).backup.holders === 1);
    assert.ok(!gotA.some(x => x.ev === 'host:backup-needed'), 'com guardião, ninguém é chamado');
    b.close();
    await waitFor(() => gotA.some(x => x.ev === 'host:backup-needed'));
    await waitFor(() => gotA.some(x => x.ev === 'host:snapshot'));
    await waitFor(() => lastState(gotA).backup.holders === 1);
    await sleep(3300); // passa do prazo do aviso: continua com guardião e sem aviso
    assert.strictEqual(lastState(gotA).backup.holders, 1);
    assert.ok(gotA.filter(x => x.ev === 'host:state').every(x => !x.data.backup.stalled), 'nunca mostrou "Cópia de segurança parada"');
  } finally { [display, a, b, p].forEach(x => x.close()); }
});

test('N1: sem guardião por alguns segundos, o controle recebe "stalled"; "Tentar de novo" pede de novo e reativa a guarda', async () => {
  const t = await getToken();
  const code = await openSession(t);
  const display = await connect(), a = await connect(), phone = await connect();
  try {
    const gotA = record(a), gotP = record(phone);
    await emit(display, 'host:watch', { code, token: t, role: 'display', snapshot: true });
    await emit(phone, 'host:watch', { code, token: t, role: 'control', snapshot: false, remote: true });
    await emit(a, 'host:watch', { code, token: t, role: 'control', snapshot: false }); // A não responde (forçado)
    await waitFor(() => gotA.some(x => x.ev === 'host:backup-needed'));
    await waitFor(() => lastState(gotP) && lastState(gotP).backup.stalled === true, 5000);
    assert.strictEqual(lastState(gotA).backup.holders, 0);
    assert.ok(!gotP.some(x => x.ev === 'host:backup-needed'), 'o celular nunca é chamado para guardar');
    // "Tentar de novo" (do celular): o servidor pede de novo ao notebook; A agora assume
    const asked = gotA.filter(x => x.ev === 'host:backup-needed').length;
    a.on('host:backup-needed', () => a.emit('host:backup', { on: true }));
    phone.emit('host:backup-retry');
    await waitFor(() => gotA.filter(x => x.ev === 'host:backup-needed').length > asked);
    await waitFor(() => lastState(gotP).backup.stalled === false && lastState(gotP).backup.holders === 1);
    // o telão não pode pedir "Tentar de novo"
    const n = gotA.filter(x => x.ev === 'host:backup-needed').length;
    display.emit('host:backup-retry');
    await sleep(200);
    assert.strictEqual(gotA.filter(x => x.ev === 'host:backup-needed').length, n);
  } finally { [display, a, phone].forEach(x => x.close()); }
});

test('N1/O1: live.js assume a guarda quando pedida; o controle mostra o aviso; o aviso de tela cheia não cobre o telão sem login', () => {
  const live = fs.readFileSync(path.join(__dirname, 'live.js'), 'utf8');
  assert.match(live, /socket\.on\('host:backup-needed', takeBackup\)/);
  const take = live.match(/function takeBackup\(\) \{[\s\S]*?\n  \}/)[0];
  assert.match(take, /if \(remote \|\| role === 'display'\) return;/, 'celular e telão nunca assumem');
  assert.match(take, /claim\(true\)/, 'toma a trava deste navegador');
  assert.match(live, /if \(ac && ac\.signal\.aborted\) return;/, 'o pedido antigo da fila sai sem virar "dono perdido"');
  const ctl = fs.readFileSync(path.join(__dirname, 'control.js'), 'utf8');
  assert.match(ctl, /S\.backup\.stalled/);
  assert.match(ctl, /'Cópia de segurança parada'/);
  assert.match(ctl, /data-backup-retry[\s\S]*room\.retryBackup\(\)/);
  const host = fs.readFileSync(path.join(__dirname, 'host.js'), 'utf8');
  const fn = host.match(/function awaitPresenter\(\) \{[\s\S]*?\n\}/)[0];
  assert.match(fn, /fsHintVisible\(false\)/);
});
