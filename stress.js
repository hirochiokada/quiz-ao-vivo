// Robôs do teste de carga. NÃO é um arquivo público: o servidor só entrega este código pela rota
// /api/load-test/stress.js, com token de administrador válido e ENABLE_LOAD_TEST ligado.
// O servidor acrescenta antes deste texto a constante MAX_BOTS (= MAX_PARTICIPANTS).
const bots = [];
const lat = [];
let joined = 0, answers = 0, errors = 0, retries = 0, total = 0; const perQ = {};
let tag = Math.random().toString(36).slice(2, 5).toUpperCase();
const log = msg => { const el = $('#log'); el.textContent += `[${new Date().toLocaleTimeString('pt-BR')}] ${msg}\n`; el.scrollTop = el.scrollHeight; };
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };

$('#n').max = MAX_BOTS;
$('#n').value = Math.min(250, MAX_BOTS);
$('#maxBots').textContent = MAX_BOTS;
$('#go').disabled = false;

function refresh() {
  $('#sConn').textContent = bots.filter(b => b.s.connected).length;
  $('#sJoin').textContent = joined;
  $('#sAns').textContent = answers;
  $('#sLat').textContent = lat.length ? pct(lat, .95) + ' ms' : '–';
  $('#sMax').textContent = lat.length ? Math.max(...lat) + ' ms' : '–';
  $('#sErr').textContent = errors;
  $('#sRetry').textContent = retries;
  const failed = bots.filter(b => !b.token && b.gaveUp).length;
  $('#sFail').textContent = failed;
  const qs = Object.keys(perQ).sort((a, b) => a - b);
  $('#perQ').innerHTML = qs.length ? 'Respostas aceitas: ' + qs.map(k => `${isNaN(k) ? k : 'P' + (+k + 1)}: <b>${perQ[k]}</b>${isNaN(k) || k === 'Nuvem' ? '' : '/' + joined}`).join(' · ') : '';
  if (total && (joined + failed === total) && (lat.length >= 20 || failed)) {
    const p95 = pct(lat, .95);
    const ok = failed === 0 && errors === 0 && p95 < 1500;
    $('#verdict').innerHTML = `<div class="verdict ${ok ? 'ok' : 'bad'}">${ok
      ? `✅ Funcionando: ${joined}/${total} robôs entraram, ${answers} respostas aceitas, 95% confirmadas em até ${p95} ms.`
      : `⚠️ Atenção: ${failed} robô(s) não entraram, ${errors} resposta(s) recusada(s). Veja o registro abaixo.`}</div>`;
  }
}
setInterval(refresh, 500);

function makeBot(i, code) {
  const name = `Robô ${tag}${String(i + 1).padStart(3, '0')}`;
  // timeout maior e várias tentativas: o navegador abre as conexões uma de cada vez
  const s = io({ transports: ['websocket'], forceNew: true, reconnection: true, timeout: 60000, reconnectionAttempts: 8, reconnectionDelayMax: 5000 });
  const bot = { s, name, done: -1 };
  s.on('connect_error', () => { if (!bot.token) retries++; });
  s.io.on('reconnect_failed', () => { bot.gaveUp = true; log(`${name}: NÃO conseguiu entrar depois de 8 tentativas.`); });
  s.on('connect', () => {
    s.emit('join', { code, name, token: bot.token }, r => {
      if (r.ok) { if (!bot.token) joined++; bot.token = r.token; }
      else { errors++; log(`${name}: ${r.error}`); }
    });
  });
  s.on('kicked', () => log(`${name} foi removido pelo apresentador.`));
  // 5.1: os robôs também participam das dinâmicas do evento (opinião, nuvem e corrida das boias)
  s.on('state', v => { if (v.ev) eventBot(bot, v); });
  s.on('state', v => {
    if (v.phase !== 'question' || !v.question || v.paused || v.myAnswer || bot.done === v.question.index) return;
    bot.done = v.question.index;
    const q = v.question;
    const opts = q.options.map(o => o.id);
    let pick = [opts[Math.floor(Math.random() * opts.length)]];
    if (q.multiple) pick = opts.filter(() => Math.random() < .5).concat(pick).filter((x, k, a) => a.indexOf(x) === k);
    const delay = 500 + Math.random() * Math.max(1000, Math.min(q.remainingMs, q.timeLimit * 1000) * 0.7);
    setTimeout(() => {
      const t = performance.now();
      s.emit('answer', { optionIds: pick }, r => {
        lat.push(Math.round(performance.now() - t));
        if (r.ok) { answers++; perQ[q.index] = (perQ[q.index] || 0) + 1; }
        else if (!/acabou|pausado|já respondeu/.test(r.error || '')) { errors++; log(`${name}: ${r.error}`); }
      });
    }, delay);
  });
  return bot;
}

// --- dinâmicas do evento: cada robô responde uma vez por etapa, com atraso aleatório (como gente de verdade)
const WORDS = ['curioso', 'animado', 'ansioso', 'feliz', 'cansado', 'focado', 'tranquilo', 'nervoso', 'motivado', 'com sono', 'empolgado', 'confiante'];
const AV = { p: ['foca', 'pato', 'cavalo', 'duende', 'robo'], c: ['#7f93ad', '#ffd23f', '#ff8fa3', '#7fd069', '#ffa75e', '#b79bff', '#5cc8c0', '#ee82d8'], b: ['#c8102e', '#2f6fec', '#e9a100', '#0b7f3e', '#8e4ec6'], e: ['feliz', 'bravo', 'sono', 'amor'], a: ['nada', 'oculos', 'bone', 'coroa', 'fone', 'cachecol'] };
const any = a => a[Math.floor(Math.random() * a.length)];
function hz(bot, type, data, what) {
  const t = performance.now();
  bot.s.emit('hz', { type, data }, r => {
    lat.push(Math.round(performance.now() - t));
    if (r && r.ok) { answers++; perQ[what] = (perQ[what] || 0) + 1; }
    else if (!/terminou|encerrada|já mandou|já está/.test((r && r.error) || '')) { errors++; log(`${bot.name}: ${r && r.error}`); }
  });
}
function eventBot(bot, v) {
  const st = v.ev.step;
  if (!st) return;
  const key = v.phase + ':' + st.id;
  if (bot.did === key) return;
  if (v.phase === 'opinion' && !st.closed && v.me.vote == null && st.options) {
    bot.did = key;
    setTimeout(() => hz(bot, 'vote', { step: st.id, option: Math.floor(Math.random() * st.options.length) }, 'Opinião'), 500 + Math.random() * 8000);
  } else if (v.phase === 'cloud' && !(v.me.words || []).length) {
    bot.did = key;
    const n = 1 + Math.floor(Math.random() * (st.max || 1));
    for (let k = 0; k < n; k++) setTimeout(() => hz(bot, 'word', { step: st.id, text: any(WORDS) }, 'Nuvem'), 800 + k * 1500 + Math.random() * 8000);
  } else if (v.phase === 'break' && v.ev.step.stage === 'build' && !v.me.av) {
    // nome na corrida = o nome do robô (único na sala)
    bot.did = key;
    const av = { p: any(AV.p), c: any(AV.c), b: any(AV.b), e: any(AV.e), a: v.ev.season && v.ev.season !== 'padrao' && Math.random() < .4 ? 'epoca' : any(AV.a) };
    setTimeout(() => hz(bot, 'avatar', { av, name: bot.name }, 'Boias'), 1000 + Math.random() * 15000);
  }
}

$('#go').onclick = async () => {
  const code = $('#code').value.trim().toUpperCase();
  // nunca mais robôs do que o limite de participantes da sala (somando os já conectados)
  const n = Math.max(0, Math.min(MAX_BOTS - bots.length, parseInt($('#n').value, 10) || 0));
  if (!code) return toast('Informe o código da sala.', true);
  if (!n) return toast(`O limite é de ${MAX_BOTS} robôs (MAX_PARTICIPANTS).`, true);
  const info = await fetch('/api/sessions/' + encodeURIComponent(code) + '/info');
  if (!info.ok) return toast('Sala não encontrada. Confira o código.', true);
  $('#go').disabled = true; $('#stop').disabled = false;
  total += n;
  log(`Conectando ${n} robôs na sala ${code} (cerca de 5 por segundo, como pessoas chegando)…`);
  for (let i = 0; i < n; i++) {
    bots.push(makeBot(bots.length, code));
    await new Promise(r => setTimeout(r, 200));
  }
  log('Todos os robôs foram disparados. Conduza a apresentação: eles votam na opinião, mandam palavras na nuvem, montam a boia no intervalo e respondem o quiz.');
};
$('#stop').onclick = () => {
  bots.forEach(b => b.s.disconnect());
  log(`${bots.length} robôs desconectados.`);
  $('#stop').disabled = true; $('#go').disabled = false;
  bots.length = 0; total = 0; joined = 0; answers = 0; errors = 0; retries = 0; lat.length = 0; for (const k in perQ) delete perQ[k];
  $('#verdict').innerHTML = '';
};
window.addEventListener('beforeunload', () => bots.forEach(b => b.s.disconnect()));
