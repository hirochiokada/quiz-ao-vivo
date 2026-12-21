// Hirozilla 5.0: Ao vivo. Telão e controle na MESMA janela do notebook (compartilhada no Teams; "Ampliar" deixa só o
// telão). Os slides são desenhados aqui, com o que está salvo neste navegador: nunca passam pelo servidor.
// Modos: notebook (padrão, guarda a cópia de segurança e salva o resultado), ?telao=1 (só o telão, em outra janela)
// e ?remoto=1 (controle no celular: sem telão, porque os slides ficam no notebook).
const code = location.pathname.split('/').pop().toUpperCase();
const qs = new URLSearchParams(location.search);
const REMOTE = qs.get('remoto') === '1';
const TELAO = !REMOTE && qs.get('telao') === '1';
const stage = $('#stage');
let S = null, endsAt = 0, tick = null, lastStageKey = '', localEv = null, joinUrl = null, qrSvg = null;
const OPT_COLORS = ['#c8303a', '#2f6fec', '#e9a100', '#0b7f3e', '#8e4ec6', '#c2501a'];
const OPT_INK = i => (i === 2 ? '#14142b' : '#fff');

if (!Auth.token && !TELAO) location.href = '/admin?next=' + encodeURIComponent(location.pathname + location.search);
$('#home').innerHTML = HZ.wordmark();
$('#codePill').textContent = fmtCode(code);
if (REMOTE) { document.body.classList.add('hz-remote'); $('#ctlQr').remove(); }
if (TELAO) {
  document.body.classList.add('hz-telao');
  $('#top').remove(); $('#cBox').remove();
  $('#ppt').classList.add('big');
  $('#pbarTxt').textContent = 'Clique no telão (ou aperte F) para tela cheia';
  $('#winBtn').remove(); $('#bigBtn').remove();
}

// ---------- conexão (cópia de segurança, restauração e salvamento do resultado: live.js)
const room = openLiveRoom({
  code, role: REMOTE ? 'control' : TELAO ? 'display' : 'simple', remote: REMOTE, interactive: !TELAO,
  onState: s => {
    const prev = S;
    S = s;
    HZ.setSeason(s.ev.season);
    if (s.question && s.phase === 'question' && (!prev || prev.phase !== 'question' || prev.question.index !== s.question.index || prev.paused !== s.paused || prev.ev.cur !== s.ev.cur || !endsAt)) endsAt = performance.now() + s.question.remainingMs;
    if (s.phase !== 'question') endsAt = 0;
    if (!localEv || localEv.id !== s.ev.id) localEv = s.ev.id ? HZ.Events.get(s.ev.id) : null;
    draw();
    if (!prev || prev.phase !== s.phase || prev.ev.cur !== s.ev.cur) announce();
  },
  onDisconnect: () => message('Reconectando…'),
  onWaiting: msg => message(msg),
  onRestoring: () => message('Restaurando a sala com a cópia guardada neste navegador…'),
  onRestored: msg => toast(msg),
  onFatal: msg => message(msg, true),
  onLoginError: () => { if (TELAO) return message('Aguardando o apresentador'); Auth.token = null; location.href = '/admin?next=' + encodeURIComponent(location.pathname + location.search); },
  onRevoked: () => message('Você saiu da área do apresentador.', true),
  onNotice: (msg, retry) => notice(msg, retry),
  onNoticeClear: () => notice(null),
  onToast: (msg, bad) => { if (!TELAO) toast(msg, bad); },
});
const act = (a, p) => room.act(a, p);

function message(msg, fatal) {
  lastStageKey = '';
  stage.innerHTML = `<div class="sc cen sMid"><p class="sT">${esc(msg)}</p></div>`;
  if (!TELAO) $('#cBox').innerHTML = `<p class="hz-notice ${fatal ? 'bad' : ''}" role="status">${esc(msg)}</p>${fatal ? '<a class="btn" href="/admin">Voltar aos eventos</a>' : ''}`;
}
let noticeHtml = '', noticeRetry = null;
function notice(msg, retry) {
  noticeRetry = retry || null;
  noticeHtml = msg ? `<div class="hz-notice bad" role="alert">${esc(msg)}${retry ? ' <button class="small" data-a="noticeRetry">Tentar de novo</button>' : ''}</div>` : '';
  if (S) renderCtl();
}

// ---------- endereço público e QR da sala (o mesmo do convite)
fetch(`/api/sessions/${code}/info`).then(r => (r.ok ? r.json() : null)).then(i => { if (i) { joinUrl = i.joinUrl; if (S) { lastStageKey = ''; draw(); } } }).catch(() => {});
fetch(`/api/sessions/${code}/qr.svg`).then(r => (r.ok ? r.text() : null)).then(t => { if (t) { qrSvg = t; if (S && S.phase === 'lobby') { lastStageKey = ''; draw(); } } }).catch(() => {});
const joinHost = () => (joinUrl ? new URL(joinUrl).host + '/j' : location.host + '/j');

// ---------- etapas
const steps = () => (S && S.ev.steps) || [];
const stepAt = i => steps()[i] || null;
const localStep = () => (S && S.ev.step && localEv ? localEv.steps.find(x => x.id === S.ev.step.id) : null);
const label = s => (s ? s.title || HZ.TYPES[s.type].name : '');
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

// rótulo do botão principal: diz o que o próximo Avançar faz
function primaryLabel() {
  if (!S) return 'Avançar';
  const nxt = stepAt(S.ev.cur + 1);
  const go = nxt ? `Avançar: ${label(nxt)}` : 'Encerrar evento';
  switch (S.phase) {
    case 'lobby': return nxt ? `Começar: ${label(nxt)}` : 'Encerrar evento';
    case 'ended': return 'Ver resultados';
    case 'question': return 'Mostrar resposta';
    case 'reveal': {
      const last = S.question.index >= S.question.total - 1;
      if (S.question.rankingNext) return 'Ver classificação';
      return last ? 'Ver pódio' : 'Próxima pergunta';
    }
    case 'leaderboard': return S.question.index >= S.question.total - 1 ? 'Ver pódio' : 'Próxima pergunta';
    default: return (HZ_LIVE.primary[S.phase] && HZ_LIVE.primary[S.phase](go)) || go;
  }
}
// extensões por dinâmica (opinião e roleta acrescentam palco, controle e rótulo)
const HZ_LIVE = { stage: {}, ctl: {}, primary: {}, key: {} };

async function advance() {
  if (!S) return;
  if (S.phase === 'ended') { location.href = '/admin'; return; }
  await room.advance();
}

// ---------- palco
function draw() {
  document.title = `${S.ev.title} · ${fmtCode(code)} · Hirozilla`;
  if (!TELAO) { $('#evTitle').textContent = S.ev.title; $('#people').textContent = `${plural(S.connected, 'pessoa', 'pessoas')} na sala`; }
  $('#pos').textContent = S.phase === 'lobby' ? 'Entrada' : S.phase === 'ended' ? 'Fim' : `${S.ev.cur + 1} de ${S.ev.total}`;
  $('#prevBtn').disabled = S.phase === 'lobby' || TELAO;
  $('#nextBtn').textContent = S.phase === 'ended' ? 'Fim' : 'Avançar ›';
  $('#nextBtn').disabled = S.phase === 'ended' && TELAO;
  if (!REMOTE) drawStage();
  if (!TELAO) renderCtl();
}

const topLine = right => `<div class="sTop"><span>Entre em ${esc(joinHost())} · ${esc(fmtCode(code))}</span><span>${right || ''}</span></div>`;
function stageKey() {
  const k = [S.sessionId, S.phase, S.ev.cur, S.paused];
  if (S.question) k.push(S.question.index);
  if (S.phase === 'reveal' || S.phase === 'leaderboard') k.push(JSON.stringify(S.reveal), JSON.stringify(S.leaderboard));
  if (S.phase === 'podium') k.push(JSON.stringify(S.podium));
  if (S.phase === 'lobby') k.push(!!qrSvg, joinUrl, S.locked);
  if (S.phase === 'slide') { const l = localStep(); k.push(l ? JSON.stringify(l) : ''); }
  if (HZ_LIVE.key[S.phase]) k.push(HZ_LIVE.key[S.phase]());
  return k.join('|');
}
async function drawStage() {
  const key = stageKey();
  if (key !== lastStageKey) {
    lastStageKey = key;
    let html = '';
    if (S.phase === 'lobby') html = lobbyHtml();
    else if (S.phase === 'slide') html = await slideStage(key);
    else if (S.phase === 'question' || S.phase === 'reveal') html = questionHtml();
    else if (S.phase === 'leaderboard') html = leaderboardHtml();
    else if (S.phase === 'podium') html = podiumHtml();
    else if (S.phase === 'ended') html = `<div class="sc cen sMid end"><div class="lg">${HZ.logo()}</div><p>Obrigado!</p></div>`;
    else if (HZ_LIVE.stage[S.phase]) html = HZ_LIVE.stage[S.phase]();
    if (html == null || key !== lastStageKey) return; // outro desenho começou enquanto a mídia carregava
    stage.innerHTML = html + (S.phase === 'question' && S.paused ? '<div class="paused">⏸ Pausado</div>' : '');
    if (HZ_LIVE.after && HZ_LIVE.after[S.phase]) HZ_LIVE.after[S.phase]();
  }
  patchStage();
}
// números que mudam sem redesenhar o palco (o vídeo continua tocando)
function patchStage() {
  $$('.pp', stage).forEach(e => { e.textContent = S.connected; });
  $$('.ppl', stage).forEach(e => { e.textContent = S.connected === 1 ? 'pessoa' : 'pessoas'; });
  const t = $('.timer', stage);
  if (t) updateTimer();
  joinOverlay();
  if (HZ_LIVE.patch && HZ_LIVE.patch[S.phase]) HZ_LIVE.patch[S.phase]();
}
// 5.1: QR da sala por cima da etapa, para quem chega atrasado (o lobby e o fim já têm o próprio)
function joinOverlay() {
  const on = !!S.ev.showJoin && S.phase !== 'lobby' && S.phase !== 'ended' && !S.locked;
  let o = $('.joinov', stage);
  if (!on) { if (o) o.remove(); return; }
  const html = `<div class="qr" aria-hidden="true">${qrSvg || ''}</div><div><p>Entre na sala</p><p class="url">${esc(joinHost())}</p><b class="cd">${esc(fmtCode(code))}</b></div>`;
  if (!o) { o = document.createElement('div'); o.className = 'joinov'; stage.appendChild(o); }
  if (o.dataset.h !== html) { o.innerHTML = html; o.dataset.h = html; }
}
function lobbyHtml() {
  return `<div class="sc"><div class="sTop"><span>${esc(S.ev.title)}</span><span></span></div><div class="join"><div class="qr" aria-hidden="true">${qrSvg || ''}</div>
    <div><p class="sT">${S.locked ? 'Entradas fechadas' : 'Entre na sala'}</p><p>Aponte a câmera ou abra o link do convite</p>
    <p class="url">${esc(joinHost())}</p><b class="cd">${esc(fmtCode(code))}</b><p style="font-weight:700"><span class="pp">${S.connected}</span> <span class="ppl">${S.connected === 1 ? 'pessoa' : 'pessoas'}</span> na sala</p></div></div>
    <div class="corner-logo">${HZ.logo()}</div></div>`;
}
async function slideStage(key) {
  const l = localStep();
  if (!l) return `<div class="sc cen sMid"><p class="sT">${esc(S.ev.step.title || 'Slide')}</p><p class="note">Este slide está no navegador em que o evento foi montado. Abra o Ao vivo naquele computador.</p></div>`;
  const url = l.media ? await HZ.Media.url(l.media) : null;
  if (key !== lastStageKey) return null;
  return HZ.slideHtml(l, url);
}
function questionHtml() {
  const q = S.question, rv = S.phase === 'reveal' ? S.reveal : null;
  const correct = rv && rv.correctIds ? new Set(rv.correctIds) : null;
  return `<div class="sc">${topLine(`Pergunta ${q.index + 1} de ${q.total}`)}<p class="sT">${esc(q.text)}</p>
    ${q.image ? `<img class="qimg" src="${esc(q.image)}" alt="">` : ''}
    ${rv ? `<p class="timer">${plural(rv.answered, 'resposta', 'respostas')}</p>` : '<p class="timer" aria-hidden="true"></p>'}
    <div class="opts">${q.options.map((o, i) => `<div class="${correct ? (correct.has(o.id) ? 'ok' : 'no') : ''}" style="background:${OPT_COLORS[i]};color:${OPT_INK(i)}"><b class="l">${LETTERS[i]}</b> ${esc(o.text)}${rv ? `<span class="n">${rv.counts[o.id] || 0}</span>` : ''}</div>`).join('')}</div></div>`;
}
function leaderboardHtml() {
  const lb = S.leaderboard || [];
  return `<div class="sc">${topLine(`Depois da pergunta ${S.question.index + 1} de ${S.question.total}`)}<p class="sT">Classificação</p>
    <div class="sMid"><div class="lb">${lb.map(r => `<div><span>${r.rank}º</span><span>${esc(r.name)}</span><span>${r.score}</span></div>`).join('') || '<p>Ninguém respondeu ainda.</p>'}</div></div></div>`;
}
function podiumHtml() {
  const p = S.podium || [];
  const col = (i, h, c) => (p[i] ? `<div style="height:${h}cqw;background:${c}"><big>${p[i].rank}º</big>${esc(p[i].name)}<small>${p[i].score} pontos</small></div>` : `<div style="height:${h}cqw;background:${c};opacity:.35"></div>`);
  return `<div class="sc">${topLine(esc(S.quiz.title))}<p class="sT" style="text-align:center">Pódio</p>
    <div class="pod">${col(1, 17, '#c3ccd8')}${col(0, 23, '#f5b301')}${col(2, 14.5, '#dd9a61')}</div></div>`;
}
function updateTimer() {
  const t = $('.timer', stage);
  if (!t || S.phase !== 'question') return;
  const ms = S.paused ? S.question.remainingMs : Math.max(0, endsAt - performance.now());
  const s = Math.ceil(ms / 1000);
  t.textContent = `${s} s`;
  t.classList.toggle('low', s <= 5);
}
clearInterval(tick);
tick = setInterval(() => { if (S && S.phase === 'question') { updateTimer(); if (!TELAO) { const c = $('#qLeft'); if (c) c.textContent = Math.ceil((S.paused ? S.question.remainingMs : Math.max(0, endsAt - performance.now())) / 1000) + ' s'; } } }, 250);

// ---------- controle
const cache = {};
const setHtml = (el, html) => {
  if (!el || cache[el.id] === html) return;
  // o painel é redesenhado a cada mudança da sala: o campo que está sendo usado continua com o foco
  const a = document.activeElement, id = a && el.contains(a) && a.id, sel = id && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
  el.innerHTML = html; cache[el.id] = html;
  const b = id && document.getElementById(id);
  if (b) { b.focus({ preventScroll: true }); if (sel && b.setSelectionRange) try { b.setSelectionRange(sel[0], sel[1]); } catch {} }
};
function renderCtl() {
  const box = $('#cBox');
  const s = S.ev.step;
  const title = S.phase === 'lobby' ? 'Sala aberta' : S.phase === 'ended' ? 'Evento encerrado' : S.phase === 'podium' ? `Pódio: ${S.quiz.title}` : label(stepAt(S.ev.cur)) || label(s);
  let x = '';
  if (S.phase === 'lobby') x = `<p class="hz-hint">Os participantes entram com o QR ou o link. Quando estiver pronto, aperte o botão (ou → / passador de slides).</p>
    <button data-a="invite">✉ Convidar pelo WhatsApp ou Teams</button>`;
  if (S.phase === 'slide') x = `<p class="hz-hint">Os participantes veem "Olhe para a apresentação".</p>`;
  if (S.phase === 'question') {
    const q = S.question;
    const right = (q.correctIds || []).map(id => LETTERS[q.options.findIndex(o => o.id === id)]).join(', ');
    x = `<p style="margin:0"><b>${S.answered}</b> de ${S.connected} responderam · correta: <b>${esc(right)}</b> · <span id="qLeft" class="tnum"></span></p>
      <div class="row"><button data-a="${S.paused ? 'resume' : 'pause'}">${S.paused ? '▶ Retomar' : '⏸ Pausar'}</button></div>`;
  }
  if (S.phase === 'reveal') x = `<p style="margin:0">${plural(S.reveal.answered, 'resposta', 'respostas')} · ${plural(S.reveal.correct, 'acerto', 'acertos')}</p>`;
  if (S.phase === 'podium') x = (HZ_LIVE.ctl.podium && HZ_LIVE.ctl.podium()) || '';
  if (S.phase === 'ended') x = resultStatus();
  if (HZ_LIVE.ctl[S.phase] && S.phase !== 'podium') x += HZ_LIVE.ctl[S.phase]();
  const roteiro = `<div><h3 style="margin-bottom:.3rem">Roteiro</h3><div class="hz-steps">${steps().map((y, i) => `<button data-a="jump" data-v="${i}" ${i === S.ev.cur ? 'aria-current="step"' : ''}>${HZ.ic(y.type)}<span class="t">${esc(label(y))}</span><small>${i === S.ev.cur ? 'no ar' : y.done ? 'feito' : ''}</small></button>`).join('')}</div></div>`;
  const people = `<details><summary>Participantes (${S.total})</summary><div style="display:grid;gap:.3rem;margin-top:.5rem;max-height:30vh;overflow:auto">${S.participants.map(p => `<div class="row" style="gap:.4rem;flex-wrap:nowrap"><span class="grow" style="overflow-wrap:anywhere">${p.connected ? '' : '<span title="desconectado">⚪ </span>'}${esc(p.name)}</span><button class="small ghost" data-a="kick" data-v="${esc(p.id)}" aria-label="Remover ${esc(p.name)}">Remover</button></div>`).join('') || '<p class="muted small" style="margin:0">Ninguém entrou ainda.</p>'}</div></details>`;
  const qrBtn = S.phase !== 'lobby' && S.phase !== 'ended' && !S.locked ? `<button class="small" data-a="showJoin" aria-pressed="${!!S.ev.showJoin}">${S.ev.showJoin ? '✕ Esconder QR do telão' : '▦ Mostrar QR no telão'}</button>` : '';
  const foot = `<div class="row" style="gap:.5rem">${qrBtn}${S.phase !== 'ended' ? `<button class="small" data-a="lock">${S.locked ? '🔓 Liberar entradas' : '🔒 Bloquear entradas'}</button>` : ''}
    ${S.phase !== 'ended' && S.phase !== 'lobby' ? '<button class="small danger-outline" data-a="end">■ Encerrar evento</button>' : ''}
    ${S.phase === 'ended' ? '<button class="small" data-a="xlsx">⬇ Excel</button>' : ''}</div>`;
  setHtml(box, `${noticeHtml}<div class="row between" style="gap:.4rem"><h2>${esc(title)}</h2><span class="muted small">${plural(S.connected, 'pessoa', 'pessoas')}</span></div>
    <button class="pri" data-a="next">${esc(primaryLabel())}</button>${x}${(HZ_LIVE.winners && HZ_LIVE.winners()) || ''}${roteiro}${people}${foot}`);
  if (S.phase === 'question') updateTimerCtl();
}
const updateTimerCtl = () => { const c = $('#qLeft'); if (c) c.textContent = Math.ceil((S.paused ? S.question.remainingMs : Math.max(0, endsAt - performance.now())) / 1000) + ' s'; };
function resultStatus() {
  if (REMOTE) return '<p class="hz-hint">O resultado fica salvo no notebook, em Resultados.</p>';
  const saved = ResultStore.has(S.sessionId);
  return saved ? '<p class="badge ok" style="justify-self:start">✓ Resultado salvo em Resultados</p>' : '<p class="hz-hint">Salvando o resultado neste navegador…</p>';
}

const A = {
  next: () => advance(),
  async jump(v) { await act('goto', { to: +v }); },
  pause: () => act('pause'),
  resume: () => act('resume'),
  lock: () => act('lock', { locked: !S.locked }),
  showJoin: () => act('showJoin', { on: !S.ev.showJoin }),
  async kick(v) {
    const p = S.participants.find(x => x.id === v);
    if (p && await confirmDialog(`${p.name} sai da sala e não consegue entrar de novo com este aparelho.`, 'Remover participante', true, { title: `Remover ${p.name}?`, icon: '✕' })) act('kick', { pid: v });
  },
  async end() { if (await confirmDialog('O evento termina para todos e o resultado é salvo neste navegador.', 'Encerrar evento', true, { title: 'Encerrar o evento agora?', icon: '■' })) act('end'); },
  xlsx: () => downloadSessionExport(code, 'xlsx'),
  invite: () => HZ.invite(code, S.ev.title),
  noticeRetry: () => noticeRetry && noticeRetry(),
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const f = A[b.dataset.a] || (HZ_LIVE.actions && HZ_LIVE.actions[b.dataset.a]);
  if (f) f(b.dataset.v, b);
});
$('#nextBtn').onclick = () => advance();
$('#prevBtn').onclick = () => act('prev');
$('#ctlQr') && ($('#ctlQr').onclick = () => showControlQr(code));
$('#invBtn') && ($('#invBtn').onclick = () => HZ.invite(code, S ? S.ev.title : ''));

// ---------- ampliar (só o telão na janela) e tela cheia
function setBig(on) {
  $('#ppt').classList.toggle('big', on);
  const b = $('#bigBtn');
  if (b) { b.textContent = on ? 'Fechar' : 'Ampliar'; b.setAttribute('aria-pressed', String(on)); }
}
$('#bigBtn') && ($('#bigBtn').onclick = () => setBig(!$('#ppt').classList.contains('big')));
const toggleFs = () => (document.fullscreenElement ? document.exitFullscreen() : $('#ppt').requestFullscreen().catch(() => {}));
if (TELAO) stage.addEventListener('click', () => { if (!document.fullscreenElement) toggleFs(); });
$('#winBtn') && ($('#winBtn').onclick = () => {
  const w = window.open(`/admin/ao-vivo/${code}?telao=1`, 'hirozilla-telao-' + code, 'popup,width=1280,height=760');
  if (!w) toast('O navegador bloqueou a janela. Permita pop-ups para este site e tente de novo.', true);
});

// ---------- opinião (bloco 3): votos anônimos; o telão mostra % por opção
HZ_LIVE.patch = HZ_LIVE.patch || {};
HZ_LIVE.actions = HZ_LIVE.actions || {};
HZ_LIVE.key.opinion = () => `${S.ev.step.id}:${S.ev.step.show}`;
HZ_LIVE.stage.opinion = () => {
  const st = S.ev.step;
  return HZ.opinionStage(st, { counts: st.counts, show: st.show, top: topLine(`<span class="nv">${st.votes}</span> <span class="nvl">${st.votes === 1 ? 'voto' : 'votos'}</span>`) });
};
HZ_LIVE.patch.opinion = () => {
  const st = S.ev.step;
  $$('.nv', stage).forEach(e => { e.textContent = st.votes; });
  $$('.nvl', stage).forEach(e => { e.textContent = st.votes === 1 ? 'voto' : 'votos'; });
  if (st.show) HZ.patchOpinion(stage, st.counts);
};
HZ_LIVE.primary.opinion = () => (S.ev.step.show ? null : 'Mostrar resultado');
HZ_LIVE.ctl.opinion = () => {
  const st = S.ev.step;
  const state = st.closed ? 'votação encerrada' : 'votação aberta';
  const hint = !st.show && !st.live && !st.closed ? '<p class="hz-hint">O telão mostra o resultado quando você apertar o botão. A votação encerra nessa hora.</p>'
    : st.live && !st.closed ? '<p class="hz-hint">O resultado aparece no telão enquanto votam. A votação encerra quando você avançar.</p>' : '';
  return `<div class="row between" style="gap:.5rem"><p style="margin:0"><b>${st.votes}</b> de ${S.connected} votaram · ${state}</p>
    <button class="small" data-a="opShow" aria-pressed="${st.show}">${st.show ? 'Esconder resultado' : 'Mostrar resultado'}</button></div>${hint}`;
};
HZ_LIVE.actions.opShow = () => act('opinionShow', { show: !S.ev.step.show });

// ---------- nuvem de palavras (5.1): o telão mostra só as aprovadas; a fila de aprovação fica só no controle
HZ_LIVE.key.cloud = () => JSON.stringify([S.ev.step.id, S.ev.step.words]);
HZ_LIVE.stage.cloud = () => {
  const st = S.ev.step;
  return HZ.cloudStage(st, { words: st.words || [], top: topLine(`<span class="nw">${st.people || 0}</span> <span class="nwl">${st.people === 1 ? 'pessoa' : 'pessoas'}</span>`) });
};
HZ_LIVE.after = HZ_LIVE.after || {};
HZ_LIVE.after.cloud = () => HZ.fitCloud(stage);

// ---------- intervalo (5.1): o servidor manda quanto falta; aqui o relógio conta sozinho
let breakEnd = 0;
let breakSynced = null;
// só com estado novo do servidor (um redesenho por outro motivo não pode usar o "falta" antigo)
const syncBreak = () => { if (breakSynced !== S) { breakSynced = S; breakEnd = Date.now() + S.ev.step.endsIn; } };
// corrida das boias (bloco 4): o servidor já sabe a ordem de chegada; o telão anima e mostra o pódio
const raceOn = () => { const st = S.ev.step; return st.view === 'race' && st.race ? st.race : null; };
HZ_LIVE.key.break = () => { const r = raceOn(); return JSON.stringify([S.ev.step.id, r ? r.id : 0, r ? r.done : 0]); };
let stopRace = null;
HZ_LIVE.stage.break = () => {
  syncBreak();
  if (stopRace) { stopRace(); stopRace = null; }
  const r = raceOn(), head = `Voltamos em <span class="bclock" data-end="${breakEnd}">${HZ.clockText(breakEnd - Date.now())}</span>`;
  if (r && !r.done) return HZ.raceStage(r, { head });
  if (r) return HZ.racePodium(r.runners.filter(x => x.r < 3).sort((a, b) => a.r - b.r), { head });
  return HZ.breakStage(S.ev.step, { end: breakEnd, top: topLine('') });
};
HZ_LIVE.after.break = () => { const r = raceOn(); if (r && !r.done) stopRace = HZ.runRace(stage, r); };
HZ_LIVE.patch.break = () => {
  syncBreak();
  $$('[data-end]', stage).forEach(e => { if (Math.abs(+e.dataset.end - breakEnd) > 1500) e.dataset.end = breakEnd; });
  HZ.tickClocks(stage);
};
HZ_LIVE.ctl.break = () => { syncBreak(); return breakCtl(); };
const breakCtl = () => `<p style="margin:0">Faltam <b class="bclock tnum" data-end="${breakEnd}">${HZ.clockText(breakEnd - Date.now())}</b> · <span class="bmsg" data-end="${breakEnd}">Voltamos às ${HZ.backAt(breakEnd)}</span></p>
  <div class="row" style="gap:.4rem"><button class="small" data-a="brAdd" data-v="-1">−1 min</button><button class="small" data-a="brAdd" data-v="1">+1 min</button><button class="small" data-a="brAdd" data-v="5">+5 min</button></div>${raceCtl()}`;
function raceCtl() {
  const st = S.ev.step, r = st.race, running = r && !r.done;
  const btn = running ? '<button class="pri2" disabled>🏁 Correndo…</button>'
    : `<button class="pri2" data-a="raceGo" ${st.ready < 2 ? 'disabled' : ''}>🏁 Largar a corrida${st.ready ? ` (${st.ready} ${st.ready === 1 ? 'boia pronta' : 'boias prontas'})` : ''}</button>`;
  const hint = running ? '<p class="hz-hint">O resultado aparece no telão e no celular quando as boias chegarem.</p>'
    : st.ready < 2 ? `<p class="hz-hint">${st.avatars ? `${plural(st.avatars, 'pessoa montou', 'pessoas montaram')} o avatar.` : 'Ninguém montou o avatar ainda.'} No celular, cada um escolhe o bicho e confirma o nome; precisa de pelo menos 2 para largar.</p>`
    : `<p class="hz-hint">Até 10 boias por largada, sorteadas entre as prontas. Os 3 primeiros ganham brinde e código.</p>`;
  return `<div class="hz-race"><h3>Corrida das boias</h3>${btn}${hint}
    ${st.view === 'race' && r && r.done ? '<button class="small" data-a="raceClock">⏱ Voltar o telão para o relógio</button>' : ''}
    <label class="check"><input type="checkbox" data-w="ex" ${st.exclude ? 'checked' : ''}>Quem já ganhou fica fora da próxima</label></div>`;
}
HZ_LIVE.actions.brAdd = v => act('breakAdd', { min: Number(v) });
HZ_LIVE.actions.raceGo = () => act('raceStart');
HZ_LIVE.actions.raceClock = () => act('raceClock');
setInterval(() => { if (S && S.phase === 'break') HZ.tickClocks(document); }, 500);
HZ_LIVE.patch.cloud = () => {
  const st = S.ev.step;
  $$('.nw', stage).forEach(e => { e.textContent = st.people || 0; });
  $$('.nwl', stage).forEach(e => { e.textContent = st.people === 1 ? 'pessoa' : 'pessoas'; });
};
HZ_LIVE.ctl.cloud = () => {
  const st = S.ev.step, pend = st.pending || [], words = st.words || [];
  const chip = ([w, n, bad]) => `<span class="hz-chip ${bad ? 'bad' : ''}"><span class="w">${esc(w)}${n > 1 ? ` <small>×${n}</small>` : ''}${bad ? ' <small>(filtro)</small>' : ''}</span>`
    + `<button data-a="clOk" data-v="${esc(w)}" aria-label="Aprovar ${esc(w)}" class="ok">✓</button><button data-a="clNo" data-v="${esc(w)}" aria-label="Esconder ${esc(w)}" class="no">✕</button></span>`;
  const queue = st.mod || pend.length
    ? `<div class="row between" style="gap:.5rem"><h3>Esperando aprovação (${st.pendingCount || 0})</h3>${st.okCount ? `<button class="small" data-a="clAll">✓ Aprovar todas (${st.okCount})</button>` : ''}</div>
      <div class="hz-chips">${pend.map(chip).join('') || '<span class="muted small">Nenhuma palavra esperando aprovação.</span>'}${st.pendingCount > pend.length ? `<span class="muted small">e mais ${st.pendingCount - pend.length}…</span>` : ''}</div>`
    : '';
  const shown = words.length ? `<details><summary>No telão (${words.length})</summary><div class="hz-chips" style="margin-top:.4rem">${words.map(([w, n]) =>
    `<span class="hz-chip"><span class="w">${esc(w)} <small>×${n}</small></span><button data-a="clNo" data-v="${esc(w)}" aria-label="Tirar ${esc(w)} do telão" class="no">✕</button></span>`).join('')}</div></details>` : '';
  return `<p style="margin:0"><b>${st.received || 0}</b> ${st.received === 1 ? 'palavra recebida' : 'palavras recebidas'} de ${plural(st.people || 0, 'pessoa', 'pessoas')} · até ${st.max} por pessoa</p>${queue}${shown}
    ${st.mod ? '' : '<p class="hz-hint">Sem aprovação: as palavras vão direto para o telão. O filtro segura palavrões aqui para você decidir.</p>'}`;
};
HZ_LIVE.actions.clOk = v => act('cloudOk', { w: v });
HZ_LIVE.actions.clNo = v => act('cloudNo', { w: v });
HZ_LIVE.actions.clAll = () => act('cloudAll');

// ---------- roleta (bloco 4): o servidor sorteia antes; o telão gira até a fatia sorteada e revela
let spinSeen = 0, spinEnd = 0, spinTimer = null;
const wheelDraft = { to: '', free: '', list: null, listFor: '' };
function spinState() {
  const c = S.ev.step.current;
  if (!c) return { c: null, revealed: false };
  if (c.id !== spinSeen) { spinSeen = c.id; spinEnd = performance.now() + c.msLeft; }
  return { c, revealed: performance.now() >= spinEnd - 20 };
}
HZ_LIVE.key.wheel = () => {
  const st = S.ev.step, { c, revealed } = spinState();
  // durante e depois de um giro, a roleta é a do giro (quem entra ou sai da sala não reinicia a animação)
  return JSON.stringify(c ? [st.id, c.id, revealed] : [st.id, st.source, st.count, st.labels]);
};
HZ_LIVE.stage.wheel = () => {
  const st = S.ev.step, { c, revealed } = spinState();
  return HZ.wheelStage(st, { spin: c, revealed, top: topLine(st.source === 'brindes' ? 'Roleta de brindes' : esc(st.title || 'Roleta de sorteio')) });
};
HZ_LIVE.after = HZ_LIVE.after || {};
HZ_LIVE.after.wheel = () => {
  const w = $('#wheel', stage), { c, revealed } = spinState();
  clearTimeout(spinTimer);
  if (!w || !c) return;
  const end = HZ.wheelAngle(c.index, c.count);
  const left = spinEnd - performance.now();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (revealed || left < 400 || reduce) w.style.transform = `rotate(${end}deg)`;
  else {
    w.style.transform = 'rotate(0deg)';
    w.getBoundingClientRect(); // aplica o ponto de partida antes da transição
    w.style.transition = `transform ${Math.round(left)}ms cubic-bezier(.12,.7,.1,1)`;
    w.style.transform = `rotate(${end}deg)`;
  }
  if (!revealed) spinTimer = setTimeout(() => { lastStageKey = ''; draw(); }, Math.max(0, left) + 30);
};
HZ_LIVE.ctl.wheel = () => {
  const st = S.ev.step, { c, revealed } = spinState(), spinning = c && !revealed;
  const P = st.source === 'brindes', dis = spinning ? 'disabled' : '';
  const seg = `<div class="hz-seg" role="group" aria-label="O que sortear">${[['sala', 'Sala'], ['lista', 'Lista'], ['brindes', 'Brindes']].map(([k, l]) =>
    `<button type="button" data-a="wSrc" data-v="${k}" aria-pressed="${st.source === k}" ${dis}>${l}</button>`).join('')}</div>`;
  let x = seg;
  if (P) {
    x += `<div><label for="wTo">Brinde para quem?</label><select id="wTo" data-w="to" ${dis}><option value="">Escolha um ganhador</option>${st.open.map(w =>
      `<option value="${esc(w.code)}" ${wheelDraft.to === w.code ? 'selected' : ''}>${esc(w.name)} (${esc(w.code)})</option>`).join('')}</select></div>
      <div><label for="wFree">Ou digite o nome</label><input type="text" id="wFree" data-w="free" maxlength="40" value="${esc(wheelDraft.free)}" ${dis}></div>`;
  }
  const n = st.count;
  x += `<button class="spin" data-a="wSpin" ${dis || (n ? '' : 'disabled')}>${spinning ? 'Girando…' : P ? '🎁 Girar brindes' : '🎡 Girar e sortear'}</button>
    <p class="small muted" style="margin:0">${n} ${P ? (n === 1 ? 'brinde' : 'brindes') : n === 1 ? 'nome' : 'nomes'} na roleta${st.source === 'sala' ? ' (quem está conectado agora)' : ''}${st.draws ? ` · ${st.draws} ${st.draws === 1 ? 'sorteio' : 'sorteios'} nesta etapa` : ''}</p>`;
  if (c && revealed) x += `<p class="badge ok" style="justify-self:start;margin:0">${P ? `${esc(c.result)} para ${esc(c.to || '')}` : `Saiu: ${esc(c.result)}`} · ${esc(c.code || '')}${c.here ? '' : ' · não está na sala'}</p>`;
  if (st.source !== 'sala' && !REMOTE) {
    const key = st.id + st.source;
    if (wheelDraft.listFor !== key) { wheelDraft.listFor = key; wheelDraft.list = null; }
    const l = localStep(), text = wheelDraft.list != null ? wheelDraft.list : l ? (P ? l.prizes : l.names) : '';
    x += `<details ${n ? '' : 'open'}><summary>Editar lista</summary><div style="display:grid;gap:.4rem;margin-top:.4rem">
      <label for="wList">${P ? 'Brindes, um por linha (cada linha é um brinde)' : 'Nomes, um por linha'}</label>
      <textarea id="wList" data-w="list" rows="5" ${dis}>${esc(text || '')}</textarea>
      <div class="row" style="gap:.4rem"><button class="small" data-a="wSave" ${dis}>Salvar lista</button>
      <label class="btn small">Importar do Excel ou CSV<input type="file" class="sr-only" data-f="wImport" accept=".xlsx,.csv,.txt"></label></div></div></details>`;
  }
  x += `<label class="check"><input type="checkbox" id="wEx" data-w="ex" ${st.exclude ? 'checked' : ''}>Quem já ganhou fica fora do próximo</label>`;
  return `<div style="display:grid;gap:.6rem">${x}</div>`;
};
HZ_LIVE.ctl.podium = () => (S.podiumGave ? '<p class="hz-hint">Os três do pódio estão na lista de ganhadores.</p>'
  : (S.podium || []).some(p => p.score > 0) ? '<button data-a="podPrize">🎁 Dar brinde aos três</button>' : '');
HZ_LIVE.winners = () => {
  const w = S.winners || [];
  if (!w.length) return '';
  return `<details open><summary>Ganhadores (${w.length})</summary><div style="overflow:auto;max-height:32vh;margin-top:.4rem"><table class="hz-wins"><thead><tr><th>Nome e origem</th><th>Brinde</th><th>Código</th></tr></thead><tbody>${w.map(x =>
    `<tr><td><b>${esc(x.name)}</b>${x.here ? '' : ' <span class="muted small">(fora da sala)</span>'}<small>${esc(x.origin)}</small></td><td>${x.pending ? '<span class="pend">sorteando…</span>' : x.prize ? esc(x.prize) : '<span class="pend">a definir</span>'}</td><td class="c">${esc(x.code)}</td></tr>`).join('')}</tbody></table></div></details>`;
};
HZ_LIVE.patch.wheel = () => {};
Object.assign(HZ_LIVE.actions, {
  wSrc: v => act('wheelSource', { source: v }),
  async wSpin() {
    const st = S.ev.step;
    const to = st.source === 'brindes' ? (wheelDraft.free.trim() || wheelDraft.to) : undefined;
    if (st.source === 'brindes' && !to) return toast('Escolha quem vai ganhar o brinde ou digite o nome.', true);
    const r = await act('wheelSpin', { to });
    if (r && r.ok && !r.ignored) { wheelDraft.to = ''; wheelDraft.free = ''; }
  },
  async wSave() {
    const st = S.ev.step, P = st.source === 'brindes', text = $('#wList') ? $('#wList').value : '';
    const r = await act('wheelList', P ? { prizes: text } : { names: text });
    if (r && r.ok) {
      wheelDraft.list = null;
      // guarda também no evento deste navegador (a próxima vez já abre com a lista nova)
      const l = localStep();
      if (l && localEv) { l[P ? 'prizes' : 'names'] = text; HZ.Events.save(localEv); }
      toast('Lista salva.');
    }
  },
  podPrize: () => act('podiumPrize'),
});
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.w;
  if (k === 'to') wheelDraft.to = e.target.value;
  if (k === 'free') wheelDraft.free = e.target.value;
  if (k === 'list') wheelDraft.list = e.target.value;
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.w === 'ex') act('wheelExclude', { on: t.checked });
  if (t.dataset.w === 'to') wheelDraft.to = t.value;
  if (t.dataset.f === 'wImport' && t.files[0]) {
    const f = t.files[0]; t.value = '';
    try {
      const r = await HZ.readList(f);
      const cur = $('#wList') ? $('#wList').value.trim() : '';
      wheelDraft.list = (cur ? cur + '\n' : '') + r.items.join('\n');
      if ($('#wList')) $('#wList').value = wheelDraft.list;
      toast(`${r.items.length} ${r.items.length === 1 ? 'linha importada' : 'linhas importadas'}${r.column ? ` (coluna "${r.column}")` : ''}. Confira e aperte Salvar lista.`);
    } catch (err) { toast(err.message, true); }
  }
});

// ---------- teclado e passador de slides: →, PageDown e Espaço avançam; ←, PageUp voltam; F tela cheia; Esc fecha
document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (/INPUT|TEXTAREA|SELECT|VIDEO/.test(e.target.tagName) || e.target.isContentEditable || document.querySelector('.modal-bg')) return;
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) {
    if (e.key === ' ' && e.target.tagName === 'BUTTON') return;
    e.preventDefault(); advance();
  } else if (['ArrowLeft', 'PageUp'].includes(e.key) && !TELAO) { e.preventDefault(); if (S && S.phase !== 'lobby') act('prev'); }
  else if (e.key === 'f' || e.key === 'F') toggleFs();
  else if (e.key === 'Escape' && !TELAO && $('#ppt').classList.contains('big') && !document.fullscreenElement) setBig(false);
});

// anúncio para leitor de tela do apresentador (etapa nova)
function announce() {
  const a = $('#announce');
  if (!a || !S) return;
  a.textContent = S.phase === 'lobby' ? 'Sala de espera' : S.phase === 'ended' ? 'Evento encerrado' : `Etapa ${S.ev.cur + 1} de ${S.ev.total}: ${label(stepAt(S.ev.cur)) || label(S.ev.step)}`;
}
let resizeT;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (S) patchStage(); }, 150); });
