// Controle da sala (4.1, T04 e T07): no notebook ("Abrir controle aqui") ou no celular (QR de uso único, T06).
// Mostra só ao apresentador o que o público não pode ver: gabarito, votos parciais, situação do telão e avisos.
// Área do apresentador: identidade vermelha do Hirozilla (body.presenter-area). Conexão e comandos em live.js.
const code = location.pathname.split('/').pop().toUpperCase();
const REMOTE_KEY = 'quizhiro_ctl_remote_' + code;
const QR_EXPIRED = 'Este QR do controle expirou. Gere outro no notebook, em Sala aberta.';
const TELAO_WIN = 'quizhiro-telao-' + code;
const LOGIN_AGAIN_NOTEBOOK = 'Sua sessão de apresentador expirou (por exemplo, o servidor reiniciou). Entre de novo com a senha: se o servidor reiniciou, a sala é restaurada com a cópia guardada neste navegador.';
const LOGIN_AGAIN_PHONE = 'Seu login neste celular expirou (por exemplo, o servidor reiniciou). Entre de novo com a senha. Se o servidor reiniciou, a sala volta quando o apresentador também entrar de novo no notebook.';

// T06 (PT-07): o token de uso único vem no fragmento (#c=...). Sai da barra de endereço na hora (histórico, favoritos,
// captura de tela) e fica só na memória desta página até ser usado no corpo de um POST autenticado.
let pendingQr = new URLSearchParams(location.hash.slice(1)).get('c');
if (location.hash) history.replaceState(null, '', location.pathname);
// Modo celular (B2): a aba que chegou por um QR fica marcada nesta aba (sessionStorage) ANTES de usar o token:
// 'qr' = QR lido, ainda não aceito · 'refused' = QR recusado · '1' = QR aceito (controle no celular).
// Recarregar depois de um QR recusado (ou com o token perdido) nunca abre o controle completo de notebook: mostra
// de novo "QR do controle recusado". O celular nunca guarda cópia, nunca faz ping e nunca restaura (live.js, remote).
let qrMark = null;
try { qrMark = sessionStorage.getItem(REMOTE_KEY); } catch {}
const setQrMark = v => { qrMark = v; try { sessionStorage.setItem(REMOTE_KEY, v); } catch {} };
if (pendingQr) setQrMark('qr');
let remote = qrMark === '1' || qrMark === 'qr' || qrMark === 'refused';

let room = null, S = null, endsAt = 0, tick = null, seenDisplay = false, lastPhaseKey = '';
const cache = {}; // último HTML de cada área (só troca o que mudou: o foco do teclado não se perde)
const setHtml = (el, html) => { if (cache[el.id] !== html) { el.innerHTML = html; cache[el.id] = html; } };

function applyDevice() {
  document.body.classList.toggle('is-remote', remote);
  $('#logoutBtn').classList.toggle('hidden', !remote);
  $('#howLink').href = '/admin/sala/' + code;
}
applyDevice();
$('#ctlTitle').textContent = fmtCode(code);
document.title = `Controle · ${fmtCode(code)} · Hiroka Eventos`;

// ---------- mensagens fora do fluxo (login, espera, erro)
function showMsg(html) { $('#ctlMsg').innerHTML = html; }
const sysError = (title, text, extra = '') => `<div class="sys-error"><p class="sys-error-title"><span aria-hidden="true">⛔</span> ${esc(title)}</p>${text ? `<p>${esc(text)}</p>` : ''}${extra}</div>`;
function showApp(on) {
  $('#ctlApp').classList.toggle('hidden', !on);
  $('#ctlBar').classList.toggle('hidden', !on);
}
function showLogin(why) {
  showApp(false);
  showMsg('');
  setHtml($('#dispStatus'), ''); // sem login não há situação do telão confiável
  clearTimeout(restoredTimer); removeNotice('restored');
  $('#ctlLogin').classList.remove('hidden');
  $('#loginWhy').textContent = why || (pendingQr ? 'Entre com a sua senha para abrir o controle neste celular.' : '');
  $('#pw').value = '';
  $('#pw').focus();
}
$('#loginForm').onsubmit = async e => {
  e.preventDefault();
  $('#loginErr').textContent = '';
  let r, d = null;
  try {
    r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) });
    try { d = await r.json(); } catch {}
  } catch { $('#loginErr').textContent = '⛔ Sem conexão com o servidor. Tente de novo.'; return; }
  if (!r.ok) { $('#loginErr').textContent = '⛔ ' + ((d && d.error) || 'Erro ' + r.status); return; } // "Senha incorreta." (o QR continua válido)
  Auth.token = d.token;
  $('#ctlLogin').classList.add('hidden');
  start();
};
$('#logoutBtn').onclick = async () => {
  try { await fetch('/api/logout', { method: 'POST', headers: { authorization: 'Bearer ' + Auth.token } }); } catch {}
  Auth.token = null;
  showLogin('Você saiu. Para voltar a comandar a sala, entre de novo.');
};

// ---------- início: login, QR de uso único e conexão
const qrRefused = msg => { showApp(false); $('#ctlLogin').classList.add('hidden'); showMsg(sysError('QR do controle recusado', msg || QR_EXPIRED)); };
async function start() {
  if (!pendingQr && (qrMark === 'qr' || qrMark === 'refused')) return qrRefused(); // B2: nada da sala é revelado
  if (!Auth.token) return showLogin();
  if (pendingQr) {
    let r, d = null;
    try {
      r = await fetch('/api/control-qr/redeem', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + Auth.token }, body: JSON.stringify({ code, token: pendingQr }) });
      try { d = await r.json(); } catch {}
    } catch { showMsg(sysError('Sem conexão com o servidor', 'Confira a internet do celular e leia o QR de novo.')); return; }
    if (r.status === 401) { Auth.token = null; return showLogin(); }
    pendingQr = null;
    if (!r.ok) { setQrMark('refused'); return qrRefused(d && d.error); } // nada da sala é revelado
    remote = true;
    setQrMark('1');
    applyDevice();
  }
  if (room) { room.retry(); return; }
  room = openLiveRoom({
    code, role: 'control', remote,
    onState: s => {
      // 5.0: sala de evento do Hirozilla: o controle é o do Ao vivo (no celular, sem o telão)
      if (s.ev) return location.replace(`/admin/ao-vivo/${code}${remote ? '?remoto=1' : ''}`);
      $('#ctlLogin').classList.add('hidden'); showMsg(''); showApp(true); render(s);
    }, // login feito em outra aba: volta sozinho
    onDisconnect: () => { showMsg('<div class="ctl-wait" role="status">Reconectando…</div>'); setBusy(true); },
    // B7: login e mensagem de espera nunca aparecem juntos
    onWaiting: msg => { showApp(false); $('#ctlLogin').classList.add('hidden'); showMsg(`<div class="ctl-wait" role="status">${esc(msg)}</div>`); },
    onRestoring: () => { showApp(false); $('#ctlLogin').classList.add('hidden'); showMsg('<div class="ctl-wait" role="status">Restaurando a sessão com a cópia guardada neste navegador…</div>'); },
    onRestored: msg => {
      toast(msg);
      addNotice('restored', `<div class="sys-ok" role="status">${esc(msg)} <button class="small ghost" data-notice-close="restored">Fechar</button></div>`);
      // B7: some sozinho (e ao reiniciar a sessão, em render)
      clearTimeout(restoredTimer);
      restoredTimer = setTimeout(() => removeNotice('restored'), RESTORED_NOTICE_MS);
    },
    onFatal: msg => { showApp(false); showMsg(sysError('Não foi possível abrir o controle desta sala', msg, '<a class="btn" href="/admin">Voltar ao painel</a>')); },
    // M1 (aceito): o servidor esquece os logins ao reiniciar; o controle diz que é preciso entrar de novo
    onLoginError: () => showLogin(remote ? LOGIN_AGAIN_PHONE : LOGIN_AGAIN_NOTEBOOK),
    onRevoked: () => showLogin('Você saiu da área do apresentador. Entre de novo para continuar.'),
    onNotice: (msg, retry) => { noticeRetry = retry || null; addNotice('op', sysError('Atenção', msg, retry ? '<button class="small" data-notice-retry>Tentar de novo</button>' : '')); },
    onNoticeClear: () => removeNotice('op'),
    onToast: (msg, bad) => toast(msg, bad),
  });
}

// ---------- avisos de operação (só aqui, nunca no telão)
const RESTORED_NOTICE_MS = 8000;
let restoredTimer = null;
let noticeRetry = null;
const notices = new Map();
function addNotice(key, html) { notices.set(key, html); setHtml($('#notices'), [...notices.values()].join('')); }
function removeNotice(key) { if (notices.delete(key)) setHtml($('#notices'), [...notices.values()].join('')); }

// ---------- desenho
const TOP_PHONE = 5, TOP_NOTEBOOK = 10;
const stepLabel = s => (s.question && ['question', 'reveal', 'leaderboard'].includes(s.phase) ? `Perg. ${s.question.index + 1}/${s.question.total}` : '');
const PHASE_NAMES = { lobby: 'Sala de espera', question: 'Pergunta', reveal: 'Resultado da pergunta', leaderboard: 'Classificação', ended: 'Encerrado' };
const startBlocker = () => (!S.quiz.total ? 'Importe as perguntas para iniciar' : !S.total ? 'Aguardando participantes' : null);
const lettersOf = (q, ids) => q.options.map((o, j) => (ids.includes(o.id) ? LETTERS[j] : null)).filter(Boolean);
const fmtUntil = t => {
  const d = new Date(t);
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
};
const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
// barras: letra (com a cor da alternativa) + barra + número; a correta com ✓ (letra e número, não só cor)
const voteRows = (q, counts, correct) => {
  const max = Math.max(1, ...Object.values(counts));
  return `<ul class="ctl-votes">${q.options.map((o, j) => {
    const n = counts[o.id] || 0, ok = correct && correct.includes(o.id);
    return `<li${ok ? ' class="is-right"' : ''}><span class="ctl-letter o${j + 1}" aria-hidden="true">${LETTERS[j]}</span><span class="sr-only">${LETTERS[j]}${ok ? ', correta' : ''}:</span>
      <span class="ctl-vbar"><span style="width:${(n / max) * 100}%"></span></span><b class="tnum">${n}</b>${ok ? '<span class="ctl-ck" aria-hidden="true">✓</span>' : ''}</li>`;
  }).join('')}</ul>`;
};

function render(s) {
  const prev = S;
  const prevIdx = prev && prev.question && prev.question.index, prevPhase = prev && prev.phase, prevPaused = prev && prev.paused;
  S = s;
  setBusy(false);
  if (s.question && s.phase === 'question' && (prevPhase !== 'question' || prevIdx !== s.question.index || prevPaused !== s.paused || !endsAt)) {
    endsAt = performance.now() + s.question.remainingMs;
  }
  if (s.phase !== 'question') endsAt = 0;
  // B5 (T07): código e etapa no cabeçalho ("Perg. 3/10"); o título do quiz só no notebook
  setHtml($('#ctlTitle'), `<span class="only-notebook">${esc(s.quiz.title)} · </span>${esc(fmtCode(code))}`);
  $('#ctlStep').textContent = stepLabel(s);
  // B7: "Sessão restaurada" sai ao reiniciar a sessão
  if (prev && prev.sessionId !== s.sessionId) { clearTimeout(restoredTimer); removeNotice('restored'); }
  document.title = `Controle · ${s.quiz.title} · Hiroka Eventos`;
  // fase anunciada a leitores de tela quando muda
  const pk = `${s.phase}|${s.question ? s.question.index : -1}|${s.paused}`;
  if (pk !== lastPhaseKey) {
    lastPhaseKey = pk;
    $('#phaseAnnounce').textContent = s.phase === 'question'
      ? `Pergunta ${s.question.index + 1} de ${s.question.total}${s.paused ? ', pausada' : ''}` : PHASE_NAMES[s.phase];
  }
  renderDisplayStatus();
  renderBackup();
  renderPhase();
  renderBar();
  renderPeople();
  clearInterval(tick);
  if (s.phase === 'question') { updateTimer(); if (!s.paused) tick = setInterval(updateTimer, 200); }
}

// situação do telão: só no controle (T04). O modo simples também conta como telão.
function renderDisplayStatus() {
  const on = S.displays > 0;
  if (on) seenDisplay = true;
  setHtml($('#dispStatus'), on ? '<span class="ctl-dot" aria-hidden="true"></span> Telão conectado' : 'Telão desconectado');
  if (on) return removeNotice('display');
  const reopen = remote ? '' : ' <button class="small" data-open-display>Reabrir telão ↗</button>';
  const html = seenDisplay
    ? `<div class="sys-warn" role="status"><span aria-hidden="true">⚠</span> O telão desconectou. Os participantes continuam na sala.${remote ? ' Reabra o telão no notebook.' : reopen}</div>`
    : `<div class="sys-warn" role="status">O telão ainda não foi aberto.${remote ? ' Abra o telão no notebook.' : ' <button class="small" data-open-display>Abrir telão ↗</button>'}</div>`;
  addNotice('display', html);
}
function openDisplay() {
  const w = window.open('/host/' + code, TELAO_WIN);
  if (!w) addNotice('popup', sysError('O navegador bloqueou a janela do telão.', 'Permita pop-ups para este site e clique de novo.'));
  else removeNotice('popup');
}

// avisos que vêm da aba dona da cópia (pode ser o telão, que nunca os mostra)
function renderBackup() {
  if (S.backup && S.backup.snapFailed) addNotice('snap', sysError('Cópia de segurança não gravada', SNAP_FAIL_MSG));
  else removeNotice('snap');
  // N1: nenhuma tela do notebook está guardando a cópia (o servidor avisa depois de alguns segundos sem guardião)
  if (S.backup && S.backup.stalled) {
    addNotice('stalled', sysError('Cópia de segurança parada', 'Nenhuma tela do notebook está guardando a cópia da sessão. Se o servidor reiniciar agora, a sala pode não voltar.',
      '<button class="small" data-backup-retry>Tentar de novo</button>'));
  } else removeNotice('stalled');
}

function resultStatus() {
  if (!S.startedAt) return '<p class="muted">Encerrado antes de começar: não há resultado para salvar.</p>';
  const b = S.backup || {};
  const saved = b.result === 'saved' || (!remote && ResultStore.has(S.sessionId));
  if (saved) return '<p class="ctl-saved" role="status"><span aria-hidden="true">✓</span> Resultado salvo em Resultados</p>';
  if (b.result === 'failed' || (!b.holders && !remote)) {
    return `<div class="sys-error" role="status"><p class="sys-error-title"><span aria-hidden="true">⚠</span> O resultado NÃO foi salvo neste navegador. Exporte agora em Excel ou CSV.</p>${remote ? '' : '<button class="small" data-retry-save>Tentar de novo</button>'}</div>`;
  }
  if (!b.holders) return '<div class="sys-warn" role="status"><span aria-hidden="true">⚠</span> Nenhuma tela do notebook está aberta para salvar o resultado. Exporte em Excel ou CSV.</div>';
  return '<p class="muted" role="status">Salvando o resultado no notebook…</p>';
}

function renderPhase() {
  const q = S.question;
  let h = '';
  if (S.phase === 'lobby') {
    const n = S.quiz.total;
    h = `<h2 class="ctl-h" id="phaseTitle">Sala de espera</h2>
      <p class="ctl-big"><span class="tnum">${S.total}</span> <span class="ctl-unit">${S.total === 1 ? 'participante' : 'participantes'}</span></p>
      <p class="muted small">${S.connected} conectado${S.connected === 1 ? '' : 's'}${S.locked ? ' · <span class="badge warn">entradas bloqueadas</span>' : ''}</p>
      <p>${n ? `<span class="badge ok">${plural(n, 'pergunta pronta', 'perguntas prontas')} ✓</span>` : '<span class="badge warn">⚠ Sem perguntas</span>'}
        <span class="muted small">· Vale até ${fmtUntil(S.expiresAt)}</span></p>
      ${n ? '' : '<p class="small muted">Importe as perguntas pela planilha no Painel (Sessões ao vivo › Importar perguntas).</p>'}
      <p class="small muted only-notebook">Dica: arraste o telão para o projetor e aperte F para tela cheia.</p>`;
  } else if (S.phase === 'question') {
    const pct = S.connected ? Math.round((S.answered / S.connected) * 100) : 0;
    const missing = S.participants.filter(p => !p.answered && p.connected);
    const names = missing.slice(0, 3).map(p => esc(p.name)).join(', ');
    const correct = q.correctIds || [];
    h = `<div class="row between"><p class="ctl-kicker" id="phaseTitle">Pergunta ${q.index + 1} de ${q.total}${S.paused ? ' · <span class="badge warn">⏸ Pausada</span>' : ''}</p>
        <p class="ctl-timer tnum" aria-label="Tempo restante"><span id="ctlTimer"></span> s</p></div>
      <h2 class="ctl-q">${esc(q.text)}</h2>
      <p class="ctl-count"><b class="tnum">${S.answered}</b> de <b class="tnum">${S.connected}</b> responderam</p>
      <div class="ctl-progress" role="progressbar" aria-label="Respostas recebidas" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
      <h3 class="ctl-sub">Votos parciais · só você vê</h3>
      ${voteRows(q, S.liveCounts || {}, null)}
      <p class="ctl-gab"><span class="ctl-sub">Gabarito</span> <b>✓ ${lettersOf(q, correct).join(', ')}</b><span class="only-notebook"> · ${esc(q.options.filter(o => correct.includes(o.id)).map(o => o.text).join(' · '))}</span></p>
      <p class="small">Ainda sem resposta · <b class="tnum">${missing.length}</b>${missing.length ? `: ${names}${missing.length > 3 ? `, +${missing.length - 3}` : ''}` : ''}</p>`;
  } else if (S.phase === 'reveal' || S.phase === 'leaderboard') {
    const rv = S.reveal, correct = q.correctIds || [];
    const pct = rv.answered ? Math.round((rv.correct / rv.answered) * 100) : 0;
    const none = Math.max(0, S.total - rv.answered);
    const top = (S.fullRanking || []).slice(0, remote ? TOP_PHONE : TOP_NOTEBOOK); // B5: Top 5 no celular (T07)
    h = S.phase === 'reveal'
      ? `<p class="ctl-kicker" id="phaseTitle">Resultado da pergunta ${q.index + 1} de ${q.total}</p>
        <h2 class="ctl-q">${esc(q.text)}</h2>
        <p class="ctl-big"><span class="tnum">${pct}%</span> <span class="ctl-unit">acertaram</span></p>
        <p class="small">${rv.correct} de ${rv.answered} · ${plural(none, 'sem resposta', 'sem resposta')}</p>
        ${voteRows(q, rv.counts, correct)}`
      : `<h2 class="ctl-h" id="phaseTitle">Classificação <span class="muted small">depois da pergunta ${q.index + 1} de ${q.total}</span></h2>
        <ol class="ctl-top">${top.map(r => `<li><span class="tnum ctl-pos">${r.rank}º</span><span class="grow ctl-nm">${esc(r.name)}</span><b class="tnum">${r.score}</b></li>`).join('')}</ol>
        <p class="small muted">Busque qualquer pessoa em Participantes (posição e pontos).</p>`;
  } else if (S.phase === 'ended') {
    h = `<h2 class="ctl-h" id="phaseTitle">🏁 Quiz encerrado</h2>
      <p>${plural(S.total, 'participante', 'participantes')}</p>
      ${resultStatus()}`;
  }
  setHtml($('#phase'), h);
}

function updateTimer() {
  const t = $('#ctlTimer');
  if (!t || !S || !S.question) return;
  const left = S.paused ? S.question.remainingMs : Math.max(0, endsAt - performance.now());
  t.textContent = Math.ceil(left / 1000);
}

function renderBar() {
  const last = S.question && S.question.index >= S.question.total - 1;
  const during = !!(S.question && S.question.rankingNext);
  const sec = [], lockBtn = `<button class="small" data-a="lock" data-locked="${S.locked ? 0 : 1}">${S.locked ? '🔓 Liberar entradas' : '🔒 Bloquear entradas'}</button>`;
  const people = '<button class="small only-phone" data-people>👥 Pessoas</button>';
  let primary = '';
  if (S.phase === 'lobby') {
    sec.push(lockBtn, '<button class="small only-notebook" data-copy-link>⧉ Copiar link de entrada</button>', people);
    if (!remote) sec.push('<button class="small" data-qr>📱 Controle no celular</button>');
    if (S.total) sec.push('<button class="small" data-a="restart" title="Remove as pontuações; mantém os inscritos">↻ Reiniciar</button>');
    const why = startBlocker();
    primary = why
      ? `<span id="startWhy" class="ctl-why">${esc(why)}</span><button class="primary" data-a="next" disabled aria-describedby="startWhy">▶ Iniciar quiz</button>`
      : '<button class="primary" data-a="next">▶ Iniciar quiz</button>';
  } else if (S.phase === 'question') {
    sec.push(S.paused ? '<button class="warnb" data-a="resume">▶ Retomar</button>' : '<button data-a="pause">⏸ Pausar</button>');
    sec.push('<button class="small" data-a="end">■ Encerrar quiz</button>', lockBtn, people);
    primary = '<button class="primary" data-a="closeQuestion">Encerrar pergunta</button>';
  } else if (S.phase === 'reveal') {
    sec.push('<button class="small" data-a="end">■ Encerrar quiz</button>', people);
    primary = `<button class="primary" data-a="next">${during ? 'Classificação →' : last ? 'Resultado final →' : 'Próxima pergunta →'}</button>`;
  } else if (S.phase === 'leaderboard') {
    sec.push('<button class="small" data-a="end">■ Encerrar quiz</button>', people);
    primary = `<button class="primary" data-a="next">${last ? 'Resultado final →' : 'Próxima pergunta →'}</button>`;
  } else if (S.phase === 'ended') {
    // download via fetch com o token no cabeçalho (nunca na URL); no celular baixa no próprio celular
    sec.push('<button class="small" data-exp="xlsx">⬇ Excel</button>', '<button class="small" data-exp="csv">⬇ CSV</button>',
      '<button class="small" data-a="restart">↻ Reiniciar sessão</button>', people, '<a class="btn small only-notebook" href="/admin">Voltar aos quizzes</a>');
  }
  setHtml($('#ctlSecondary'), sec.join(''));
  setHtml($('#ctlPrimary'), primary);
  $('#ctlBar').classList.toggle('no-primary', !primary);
}

// sem conexão: botões de ação desabilitados até chegar o estado atual (nenhum comando com etapa velha)
function setBusy(on) {
  document.body.classList.toggle('ctl-offline', on);
  $$('#ctlBar button').forEach(b => { if (on) b.dataset.off = '1', b.disabled = true; else if (b.dataset.off) { delete b.dataset.off; b.disabled = false; } });
  if (!on && S) { cache.ctlSecondary = cache.ctlPrimary = null; renderBar(); }
}

// ---------- participantes (busca, conectado, respondeu, posição e pontos, Remover)
function renderPeople() {
  const term = $('#pSearch').value.trim().toLowerCase();
  const ranks = new Map((S.fullRanking || []).map(r => [r.name, r.rank]));
  const list = S.participants.filter(p => !term || p.name.toLowerCase().includes(term));
  $('#pCount').textContent = `(${S.connected} conectados / ${S.total})`;
  setHtml($('#pList'), list.map(p => `<div class="prow"><span class="dotc ${p.connected ? '' : 'off'}" aria-hidden="true"></span>
    <span class="grow ctl-nm">${esc(p.name)}<span class="sr-only">${p.connected ? ', conectado' : ', desconectado'}</span></span>
    ${S.phase === 'question' ? (p.answered ? '<span class="badge ok">respondeu</span>' : '<span class="badge">aguardando</span>') : ''}
    ${S.phase !== 'lobby' ? `<span class="small muted tnum" title="Posição · pontos">${ranks.get(p.name) || '–'}º · ${p.score}</span>` : ''}
    <button class="small danger-outline" data-kick="${esc(p.id)}" aria-label="Remover ${esc(p.name)}">Remover</button></div>`).join('')
    || `<div class="empty">${term ? 'Ninguém com esse nome.' : 'Ninguém por aqui ainda.'}</div>`);
}
$('#pSearch').oninput = () => S && renderPeople();
const togglePeople = on => { document.body.classList.toggle('people-open', on); if (on) $('#pSearch').focus(); };
$('#peopleClose').onclick = () => togglePeople(false);

// ---------- cliques
let joinUrl = null;
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-a]');
  if (a && room && S) {
    const action = a.dataset.a;
    if (action === 'next') { a.disabled = true; await room.advance(); a.disabled = false; return; }
    if (action === 'end' && !await confirmDialog('Encerrar o quiz agora? Os participantes verão o resultado final.', 'Encerrar quiz', true, { icon: '■' })) return;
    if (action === 'restart' && !await room.confirmRestart()) return;
    a.disabled = true;
    await room.act(action, action === 'lock' ? { locked: a.dataset.locked === '1' } : undefined);
    a.disabled = false;
    return;
  }
  const k = e.target.closest('[data-kick]');
  if (k && S) {
    const p = S.participants.find(x => x.id === k.dataset.kick);
    if (p && await confirmDialog(`Remover "${p.name}" da sessão?`, 'Remover participante', true, { icon: '✕' })) room.act('kick', { pid: p.id });
    return;
  }
  const ex = e.target.closest('[data-exp]');
  if (ex) { ex.disabled = true; await downloadSessionExport(code, ex.dataset.exp); ex.disabled = false; return; }
  if (e.target.closest('[data-open-display]')) return openDisplay();
  if (e.target.closest('[data-qr]')) return showControlQr(code);
  if (e.target.closest('[data-people]')) return togglePeople(!document.body.classList.contains('people-open'));
  if (e.target.closest('[data-retry-save]')) { const b = e.target.closest('[data-retry-save]'); b.disabled = true; await room.saveResult(true); cache.phase = null; if (S) renderPhase(); return; }
  if (e.target.closest('[data-backup-retry]') && room) { room.retryBackup(); return; }
  if (e.target.closest('[data-notice-retry]')) { removeNotice('op'); if (noticeRetry) noticeRetry(); return; }
  const nc = e.target.closest('[data-notice-close]');
  if (nc) return removeNotice(nc.dataset.noticeClose);
  if (e.target.closest('[data-copy-link]')) {
    try {
      if (!joinUrl) joinUrl = (await (await fetch(`/api/sessions/${code}/info`)).json()).joinUrl;
      await navigator.clipboard.writeText(joinUrl);
      toast('Link de entrada copiado.');
    } catch { toast(joinUrl ? `Não foi possível copiar. O link é ${joinUrl}` : 'Não foi possível copiar o link.', true); }
  }
});

// ---------- atalhos (PT-06): Espaço, →, PageDown e Enter avançam com as regras de hoje; P pausa/retoma.
// Durante a pergunta o teclado não encerra a pergunta (DT-03). Nada com diálogo aberto ou foco num campo de texto.
const ADVANCE_KEYS = [' ', 'ArrowRight', 'PageDown', 'Enter'];
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.classList.contains('people-open') && !document.querySelector('.modal-bg')) return togglePeople(false);
  if (e.target.matches('input, textarea, select, [contenteditable]') || document.querySelector('.modal-bg')) return;
  if (e.ctrlKey || e.metaKey || e.altKey || !S || !room) return;
  if (ADVANCE_KEYS.includes(e.key)) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('button, a, [role="button"]')) return; // aciona só o botão
    e.preventDefault();
    if (e.repeat) return;
    if (['lobby', 'reveal', 'leaderboard'].includes(S.phase) && (S.phase !== 'lobby' || !startBlocker())) room.advance();
  }
  if ((e.key === 'p' || e.key === 'P') && S.phase === 'question' && !e.repeat) room.act(S.paused ? 'resume' : 'pause');
});

start();
