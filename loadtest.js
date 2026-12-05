#!/usr/bin/env node
'use strict';
// Teste de carga: N participantes simulados entram, respondem todas as perguntas
// e o resultado é conferido. Uso:
//   npm run loadtest -- [url] [participantes] [senhaAdmin]
//   npm run loadtest -- http://localhost:3000 250 "sua-senha-de-12+"
// Sem a senha no 3º argumento, usa a variável ADMIN_PASSWORD. Não há senha padrão.
// Por padrão o quiz usa a marca do cliente ligada, com logo PNG transparente de ~80 KB (critério 23 da 3.0.0):
// cada participante busca /info e o logo antes de entrar, como o celular de verdade. "--sem-marca" desliga.
const { io } = require('socket.io-client');
const { noisyLogo, dataUrl } = require('./tools/png');

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const WITH_BRAND = !process.argv.includes('--sem-marca');
const BASE = args[0] || 'http://localhost:3000';
const N = Number(args[1] || 250);
const PASS = args[2] || process.env.ADMIN_PASSWORD;
if (!PASS) {
  console.error('Informe a senha do administrador: npm run loadtest -- <url> <participantes> <senha>  (ou defina ADMIN_PASSWORD).');
  process.exit(1);
}
const QUESTIONS = 5;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const api = async (path, opts = {}, token) => {
  const r = await fetch(BASE + path, {
    ...opts,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
  });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
  return r.headers.get('content-type').includes('json') ? r.json() : r.text();
};
const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))] || 0; };

(async () => {
  const { token } = await api('/api/login', { method: 'POST', body: JSON.stringify({ password: PASS }) });
  const quiz = {
      title: `Teste de carga ${N}`,
      settings: { speedScoring: true, rankingMode: 'during', rankingSize: 10 },
      branding: WITH_BRAND ? { enabled: true, bg: '#0b4fa8', logo: dataUrl(noisyLogo(76)), logoPlate: 'auto', scope: 'all', logoLum: 0.5, logoOpaque: false } : undefined,
      questions: Array.from({ length: QUESTIONS }, (_, i) => ({
        text: `Pergunta ${i + 1}`, timeLimit: 8, points: 1000, multiple: i === 2,
        options: [{ text: 'A', correct: true }, { text: 'B', correct: i === 2 }, { text: 'C' }, { text: 'D' }],
      })),
  };
  const { code } = await api('/api/sessions', { method: 'POST', body: JSON.stringify({ quiz }) }, token);
  console.log(`Sessão ${code} criada${WITH_BRAND ? ' com a marca do cliente ligada' : ' sem marca'}. Conectando ${N} participantes…`);
  const info0 = await api(`/api/sessions/${code}/info`);
  if (WITH_BRAND && !(info0.branding && info0.branding.logo)) throw new Error('a sessão deveria ter a marca com logo: ' + JSON.stringify(info0.branding));
  let logoBytes = 0;

  const host = io(BASE, { transports: ['websocket'] });
  let hostState = null;
  host.on('host:state', s => { hostState = s; });
  await new Promise(r => host.emit('host:watch', { code, token }, r));
  const act = (action, payload) => new Promise(r => host.emit('host:action', { action, payload }, r));

  const joinLat = [], ansLat = [], errors = [];
  const expected = new Map(); // nome -> pontos esperados (mín.) apenas para conferir corretas
  const clients = [];
  const t0 = Date.now();
  await Promise.all(Array.from({ length: N }, async (_, i) => {
    await sleep(Math.random() * 3000); // chegadas espalhadas em 3 s
    const pname = `Pessoa ${String(i + 1).padStart(3, '0')}`;
    try { // como o celular: /info (tela de nome com a marca) e o logo
      const info = await api(`/api/sessions/${code}/info`);
      if (info.branding && info.branding.logo) {
        const r = await fetch(BASE + info.branding.logo);
        if (!r.ok) throw new Error('logo ' + r.status);
        logoBytes = (await r.arrayBuffer()).byteLength;
      } else if (WITH_BRAND) throw new Error('sem marca no /info');
    } catch (e) { errors.push(`${pname} info/logo: ${e.message}`); }
    const c = io(BASE, { transports: ['websocket'], forceNew: true });
    const name = `Pessoa ${String(i + 1).padStart(3, '0')}`;
    c.state = null; c.name = name; c.correct = 0;
    c.on('state', s => {
      c.state = s;
      if (s.phase === 'question' && s.question && !s.myAnswer && c.answeredIdx !== s.question.index) {
        c.answeredIdx = s.question.index;
        const q = s.question;
        const right = Math.random() < 0.6;
        const ids = right
          ? (q.multiple ? q.options.filter(o => o.text === 'A' || o.text === 'B') : q.options.filter(o => o.text === 'A')).map(o => o.id)
          : [q.options.find(o => o.text === 'C').id];
        setTimeout(() => {
          const t = Date.now();
          c.emit('answer', { optionIds: ids }, r => {
            ansLat.push(Date.now() - t);
            if (r.error) errors.push(`${name} q${q.index + 1}: ${r.error}`);
            else if (right) c.correct++;
          });
        }, 200 + Math.random() * 5000);
      }
    });
    await new Promise(r => c.on('connect', r));
    const t = Date.now();
    const res = await new Promise(r => c.emit('join', { code, name }, r));
    joinLat.push(Date.now() - t);
    if (res.error) errors.push(`${name} join: ${res.error}`);
    clients.push(c);
  }));
  await sleep(500);
  console.log(`Entradas: ${clients.length} em ${Date.now() - t0} ms | latência join p50=${pct(joinLat, .5)} p95=${pct(joinLat, .95)} máx=${Math.max(...joinLat)} ms`);
  console.log(`Telão vê: ${hostState.connected} conectados / ${hostState.total} inscritos`);
  if (WITH_BRAND) console.log(`Marca: estado do telão com branding ${JSON.stringify({ ...hostState.quiz.branding, logo: hostState.quiz.branding && hostState.quiz.branding.logo ? '(url)' : null })}; logo baixado por participante: ${(logoBytes / 1024).toFixed(1)} KB`);

  const waitFor = async (pred, ms = 15000) => {
    const t = Date.now();
    while (!pred(hostState) && Date.now() - t < ms) await sleep(50);
    if (!pred(hostState)) throw new Error('timeout aguardando estado; fase=' + hostState.phase);
  };
  await act('next'); // começa
  for (let q = 0; q < QUESTIONS; q++) {
    await waitFor(s => s.phase === 'question' && s.question.index === q);
    const start = Date.now();
    // fecha sozinha quando todos respondem (ou quando o tempo esgota)
    await waitFor(s => s.phase === 'reveal');
    console.log(`P${q + 1}: ${hostState.reveal.answered} respostas, ${hostState.reveal.correct} corretas, fechou em ${Date.now() - start} ms`);
    // reveal -> classificação, próxima pergunta ou fim: o servidor só mostra a classificação no modo "durante",
    // nas perguntas marcadas e nunca depois da última (showsRankingAfter em session.js)
    await act('next');
    await waitFor(s => s.phase === 'leaderboard' || s.phase === 'ended' || (s.phase === 'question' && s.question.index === q + 1));
    if (hostState.phase === 'leaderboard') await act('next'); // leaderboard -> próxima / fim
  }
  await waitFor(s => s.phase === 'ended');
  await sleep(500);

  const finalStates = clients.map(c => c.state);
  const ended = finalStates.filter(s => s && s.phase === 'ended').length;
  const withRank = finalStates.filter(s => s && s.me && s.me.rank).length;
  const csv = await api(`/api/export/${code}.csv`, {}, token);
  const lines = csv.trim().split(/\r?\n/).length - 1;
  const totalCorrect = clients.reduce((s, c) => s + c.correct, 0);
  const serverCorrect = hostState.fullRanking ? null : null;

  console.log(`Latência de resposta p50=${pct(ansLat, .5)} p95=${pct(ansLat, .95)} p99=${pct(ansLat, .99)} máx=${Math.max(...ansLat)} ms (${ansLat.length} respostas)`);
  console.log(`Fim: ${ended}/${N} clientes viram "encerrado", ${withRank}/${N} receberam a própria posição`);
  console.log(`Top 3: ${hostState.leaderboard.slice(0, 3).map(r => `${r.rank}º ${r.name} ${r.score}`).join(' | ')}`);
  console.log(`CSV exportado com ${lines} linhas de participantes; acertos enviados pelos clientes: ${totalCorrect}`);
  console.log(errors.length ? `ERROS (${errors.length}):\n  ` + errors.slice(0, 10).join('\n  ') : 'Nenhum erro.');
  void serverCorrect;

  clients.forEach(c => c.close()); host.close();
  process.exit(errors.length || ended !== N || lines !== N ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
