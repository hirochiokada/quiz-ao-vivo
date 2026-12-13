#!/usr/bin/env node
'use strict';
// Teste de carga: N participantes simulados entram, respondem todas as perguntas
// e o resultado é conferido. Uso:
//   npm run loadtest -- [url] [participantes] [senhaAdmin]
//   npm run loadtest -- http://localhost:3000 250 "sua-senha-de-12+"
// Sem a senha no 3º argumento, usa a variável ADMIN_PASSWORD. Não há senha padrão.
// Por padrão o quiz usa a capa personalizada (3.1.0): logo PNG transparente de ~80 KB, imagem de fundo de ~250 KB
// escurecida, fonte Oswald, tamanho 150% e cor de texto própria. Cada participante busca /info e o logo antes de
// entrar, como o celular de verdade (o celular NÃO recebe a imagem de fundo: conferido). "--sem-marca" desliga.
// 4.1 (T10): conecta 1 telão (papel display) e 2 controles (notebook, dono da cópia, e celular, sem cópia). Os dois
// controles mandam cada "avançar" juntos (vale um só, T05) e todo estado recebido pelo telão é conferido: durante a
// pergunta, nada de gabarito nem de votos parciais (T02). O telão pede a cópia (como quando é dono no navegador dele),
// mas com o controle do notebook conectado o servidor não a envia (B3 do QA 4.1).
// 4.2 (C08): tema Noite com logo e fonte Montserrat em todas as fases; mede o tamanho (médio e máximo) do estado do
// participante em cada fase e confere em todo estado do celular: sem gabarito antes da revelação, sem lista de
// classificação, tema presente e sem imagem de fundo. Opções: "--sem-pergunta" (C03 desligada: confere que o celular
// não recebe os textos), "--ranking-todos" (classificação com todos os participantes) e "--base-41" (mede um servidor
// 4.1.0 com o mesmo quiz, sem as conferências da 4.2, para comparar latência e tamanho das mensagens).
const { io } = require('socket.io-client');
const { noisyLogo, dataUrl } = require('./tools/png');

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const WITH_BRAND = !process.argv.includes('--sem-marca');
const NO_TEXT = process.argv.includes('--sem-pergunta');
const ALL_RANK = process.argv.includes('--ranking-todos');
const BASE41 = process.argv.includes('--base-41');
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
      settings: { speedScoring: true, rankingMode: 'during', rankingSize: ALL_RANK ? 0 : 10, showQuestionOnPhone: !NO_TEXT },
      // tema Noite (cores repetidas para o servidor 4.1, que não conhece "theme"), logo de ~76 KB e fonte Montserrat
      branding: WITH_BRAND ? {
        enabled: true, theme: 'noite', bg: '#1a1240', textColor: '#ffffff', logo: dataUrl(noisyLogo(76)), logoPlate: 'auto', logoLum: 0.5, logoOpaque: false,
        font: 'montserrat', scale: 150,
      } : undefined,
      questions: Array.from({ length: QUESTIONS }, (_, i) => ({
        text: `Pergunta ${i + 1}`, timeLimit: 8, points: 1000, multiple: i === 2,
        options: [{ text: 'A', correct: true }, { text: 'B', correct: i === 2 }, { text: 'C' }, { text: 'D' }],
      })),
  };
  const { code } = await api('/api/sessions', { method: 'POST', body: JSON.stringify({ quiz }) }, token);
  console.log(`Sessão ${code} criada${WITH_BRAND ? ' com a marca do cliente ligada' : ' sem marca'}. Conectando ${N} participantes…`);
  const info0 = await api(`/api/sessions/${code}/info`);
  if (WITH_BRAND && !(info0.branding && info0.branding.logo)) throw new Error('a sessão deveria ter a marca com logo: ' + JSON.stringify(info0.branding));
  if (info0.branding && 'bgImage' in info0.branding) throw new Error('o celular não pode receber a imagem de fundo');
  let logoBytes = 0;

  const host = io(BASE, { transports: ['websocket'] });            // controle no notebook (dono da cópia)
  const host2 = io(BASE, { transports: ['websocket'], forceNew: true }); // controle no celular (sem cópia)
  const display = io(BASE, { transports: ['websocket'], forceNew: true }); // telão (só exibição)
  let hostState = null, snapsPhone = 0, snapsDisplay = 0, displayLeaks = 0, displayStates = 0, ignoredDup = 0, doubleApplied = 0;
  host.on('host:state', s => { hostState = s; });
  host2.on('host:snapshot', () => { snapsPhone++; });
  display.on('host:snapshot', () => { snapsDisplay++; });
  display.on('host:state', s => {
    displayStates++;
    if (s.phase === 'question' && /correctIds|liveCounts|"correct"|"counts"|fullRanking/.test(JSON.stringify(s))) displayLeaks++;
  });
  await new Promise(r => host.emit('host:watch', { code, token, role: 'control' }, r));
  await new Promise(r => host2.emit('host:watch', { code, token, role: 'control', snapshot: false, remote: true }, r));
  await new Promise(r => display.emit('host:watch', { code, token, role: 'display', snapshot: true }, r));
  await sleep(300);
  if (WITH_BRAND && !(hostState.quiz.branding && hostState.quiz.branding.font === 'montserrat')) {
    throw new Error('o telão deveria receber o tema com a fonte: ' + JSON.stringify(hostState.quiz.branding && { ...hostState.quiz.branding, logo: '…' }));
  }
  // conferências do estado do celular (4.2) e tamanho das mensagens por fase
  const bad = { bgImage: 0, noBrand: 0, answerKey: 0, leaderboard: 0, texts: 0 };
  const sizes = {}; // fase -> { n, sum, max } (bytes do JSON do estado)
  // os dois controles mandam o mesmo comando, com a etapa atual, ao mesmo tempo: exatamente um deve valer
  const stepOf = st => ({ phase: st.phase, index: st.question ? st.question.index : -1, sessionId: st.sessionId });
  const act = async action => {
    const from = stepOf(hostState);
    const rs = await Promise.all([host, host2].map(c => new Promise(r => c.emit('host:action', { action, payload: { from } }, r))));
    const ok = rs.filter(r => r && r.ok && !r.ignored).length, ign = rs.filter(r => r && r.ignored).length;
    if (rs.some(r => !r || r.error)) errors.push(`${action}: ${JSON.stringify(rs)}`);
    if (ok > 1) doubleApplied++;
    ignoredDup += ign;
  };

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
      const json = JSON.stringify(s), bytes = Buffer.byteLength(json);
      const z = sizes[s.phase] || (sizes[s.phase] = { n: 0, sum: 0, max: 0 });
      z.n++; z.sum += bytes; z.max = Math.max(z.max, bytes);
      if (s.quiz.branding && 'bgImage' in s.quiz.branding) bad.bgImage++;
      if (!BASE41) {
        if (WITH_BRAND && !s.quiz.branding) bad.noBrand++;
        if ('leaderboard' in s) bad.leaderboard++;
        const q = s.question;
        if (s.phase === 'question' && (/"correct"|correctIds|"counts"/.test(json) || (q && q.options.some(o => 'correct' in o)))) bad.answerKey++;
        if (NO_TEXT && q && ('text' in q || 'image' in q || q.options.some(o => 'text' in o))) bad.texts++;
      }
      if (s.phase === 'question' && s.question && !s.myAnswer && c.answeredIdx !== s.question.index) {
        c.answeredIdx = s.question.index;
        const q = s.question;
        const right = Math.random() < 0.6;
        // pela ordem (sem embaralhar: A e B corretas na múltipla, A nas demais, C errada): funciona também só com as letras
        const ids = right ? (q.multiple ? [q.options[0].id, q.options[1].id] : [q.options[0].id]) : [q.options[2].id];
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
  if (WITH_BRAND) {
    const hb = hostState.quiz.branding || {};
    console.log(`Capa: telão com ${JSON.stringify({ ...hb, logo: hb.logo ? '(url)' : null, bgImage: hb.bgImage ? '(url)' : null })}; logo baixado por participante: ${(logoBytes / 1024).toFixed(1)} KB; imagem de fundo: só o telão`);
  }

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
  for (const [k, n] of Object.entries(bad)) if (n) errors.push(`${n} estados do celular com problema: ${k}`);
  console.log(`Telão: ${displayStates} estados recebidos, ${displayLeaks} com gabarito ou votos parciais durante a pergunta (esperado 0)`);
  console.log(`Controles: comandos duplos ignorados ${ignoredDup}, aplicados duas vezes ${doubleApplied} (esperado 0); cópias recebidas pelo celular: ${snapsPhone}, pelo telão: ${snapsDisplay} (esperado 0 e 0)`);
  if (displayLeaks) errors.push(`${displayLeaks} estados do telão com gabarito ou votos parciais`);
  if (doubleApplied) errors.push(`${doubleApplied} comandos aplicados duas vezes`);
  if (snapsPhone) errors.push(`${snapsPhone} cópias de segurança enviadas ao controle no celular`);
  if (snapsDisplay) errors.push(`${snapsDisplay} cópias de segurança enviadas ao telão com o controle do notebook conectado`);
  console.log(`Celular (${BASE41 ? 'base 4.1: só imagem de fundo conferida' : '4.2'}): ${JSON.stringify(bad)} (esperado tudo 0)`);
  console.log('Tamanho do estado do participante por fase (bytes do JSON): ' + Object.entries(sizes)
    .map(([ph, z]) => `${ph} média=${Math.round(z.sum / z.n)} máx=${z.max} (${z.n})`).join(' | '));
  console.log(`Configuração: ${N} participantes, tema ${WITH_BRAND ? 'Noite + logo + Montserrat' : 'nenhum'}, pergunta no celular ${NO_TEXT ? 'desligada' : 'ligada'}, ranking ${ALL_RANK ? 'Todos' : 'Top 10'}${BASE41 ? ', modo base 4.1' : ''}`);
  console.log(errors.length ? `ERROS (${errors.length}):\n  ` + errors.slice(0, 10).join('\n  ') : 'Nenhum erro.');
  void serverCorrect;

  clients.forEach(c => c.close()); host.close(); host2.close(); display.close();
  process.exit(errors.length || ended !== N || lines !== N ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
