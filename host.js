// Palco do apresentador (4.1): telão só de exibição (/host/{código}, T03) ou modo simples, com a barra de controles
// na mesma janela como na 4.0 (/host/{código}?modo=simples, T08). A conexão, os comandos, a cópia de segurança,
// o ping, a restauração e o salvamento do resultado ficam em live.js (comuns ao controle).
const code = location.pathname.split('/').pop().toUpperCase();
const SIMPLE = new URLSearchParams(location.search).get('modo') === 'simples';
const DISPLAY = !SIMPLE; // telão: sem barra, sem gaveta, sem avisos de operação e sem toasts (T03)
const stage = $('#stage');
let S = null;              // último estado recebido
let endsAt = 0, tick = null, lastStageKey = '', lastBrandKey = '';
let showGab = false;       // gabarito (modo simples): desliga a cada pergunta nova, ao recarregar e ao restaurar a sessão
const seenChips = new Set();
const MAX_CHIPS = 60;      // sala de espera: só os 60 mais recentes (o resto vira "+N participantes")
let joinHost = null, joinHostPending = false; // endereço público (PUBLIC_URL), o mesmo do QR Code

// fmtCode (código agrupado 3+3 só na exibição) fica em common.js desde a 3.3 (usado também no Painel); stepOf em live.js

const goLogin = () => { Auth.token = null; setTimeout(() => location.href = '/admin?next=' + encodeURIComponent(location.pathname + location.search), 1200); };
// B6: só o modo simples vai para o login. O telão sem login (favorito, "Abrir telão" do Painel, servidor reiniciado)
// nunca mostra a tela de login no projetor: mostra "Aguardando o apresentador" e volta sozinho quando alguém entra
// no controle neste navegador (evento storage, live.js).
if (!Auth.token && SIMPLE) location.href = '/admin?next=' + encodeURIComponent(location.pathname + location.search);

if (DISPLAY) {
  // nada de operação na frente do público: barra, gaveta, aviso fixo e "☰" saem da página
  ['#controls', '#drawer', '#notice', '#showCtl'].forEach(s => { const el = $(s); if (el) el.remove(); });
  document.body.classList.add('ctl-hidden', 'role-display');
}

// Telão: só texto neutro, nas cores do palco, sem botão e sem citar servidor, cópia ou navegador (T03)
const NEUTRAL_RECONNECT = 'Reconectando…';
const NEUTRAL_UNAVAILABLE = 'Esta sala não está disponível.';
function stageMessage(msg, withBack) {
  stage.classList.remove('is-lobby');
  stage.innerHTML = `<div class="empty" style="margin:auto"><h2>${esc(msg)}</h2>${withBack ? '<a class="btn" href="/admin">Voltar ao painel</a>' : ''}</div>`;
  lastStageKey = '';
  S = null;
  clearInterval(tick);
  $('#pausedBanner').classList.add('hidden');
  conn(false); // a conexão voltou (a mensagem substitui o selo "Reconectando…")
}
// Telão sem login válido (B6 e M1): tela neutra do palco, com orientação discreta. "Abrir o controle" abre o
// controle numa janela própria (a senha é digitada lá, fora do projetor); com pop-up bloqueado, segue o link.
const AWAIT_PRESENTER = 'Aguardando o apresentador';
function awaitPresenter() {
  stageMessage(AWAIT_PRESENTER);
  fsHintVisible(false); // O1: o aviso de tela cheia não cobre a orientação (volta quando a sala aparecer)
  const box = stage.querySelector('.empty');
  box.insertAdjacentHTML('beforeend', `<p class="await-hint">Para continuar, abra o controle neste computador e entre com a senha.</p>
    <a class="await-link" id="awaitCtl" href="/controle/${encodeURIComponent(code)}">Abrir o controle</a>`);
  $('#awaitCtl').addEventListener('click', e => {
    const w = window.open('/controle/' + encodeURIComponent(code), 'quizhiro-controle-' + code, 'popup,width=1100,height=780');
    if (w) e.preventDefault();
  });
}
// aviso de tela cheia (antes do primeiro clique): só existe enquanto não foi visto nesta janela
const fsHintVisible = on => { const h = $('#fsHint'); if (h && DISPLAY) h.classList.toggle('hidden', !on); };
const conn = on => { const c = $('#conn'); if (c) c.classList.toggle('hidden', !on); };

const room = openLiveRoom({
  code, role: SIMPLE ? 'simple' : 'display', interactive: SIMPLE,
  onState: s => {
    if (s.ev) return location.replace(`/admin/ao-vivo/${code}${DISPLAY ? '?telao=1' : ''}`); // 5.0: sala de evento
    conn(false);
    fsHintVisible(true);
    const prevPhase = S && S.phase, prevIdx = S && S.question && S.question.index, prevPaused = S && S.paused;
    if (stepOf(s).index !== (S ? stepOf(S).index : -1)) showGab = false; // pergunta mudou (pausar/retomar não desliga)
    S = s;
    if (s.question && s.phase === 'question' && (prevPhase !== 'question' || prevIdx !== s.question.index || prevPaused !== s.paused || !endsAt)) {
      endsAt = performance.now() + s.question.remainingMs;
    }
    if (s.phase !== 'question') endsAt = 0;
    draw();
  },
  onDisconnect: () => { if (DISPLAY) conn(true); else $('#stat').textContent = 'Reconectando…'; },
  onWaiting: msg => { showGab = false; if (DISPLAY) stageMessage(NEUTRAL_RECONNECT); else stageMessage(msg); },
  onRestoring: () => {
    showGab = false;
    if (DISPLAY) return stageMessage(NEUTRAL_RECONNECT);
    stage.classList.remove('is-lobby');
    stage.innerHTML = '<div class="empty" style="margin:auto"><h2>Restaurando a sessão…</h2><p>O servidor foi reiniciado. Usando a cópia guardada neste navegador.</p></div>';
    lastStageKey = '';
  },
  onRestored: msg => { if (SIMPLE) toast(msg); },
  onFatal: msg => { if (DISPLAY) stageMessage(NEUTRAL_UNAVAILABLE); else stageMessage(msg, true); },
  // sem login ou login vencido (ex.: o servidor reiniciou e não conhece mais os logins, M1). O telão projetado nunca
  // mostra o login: espera o apresentador entrar no controle (mesmo navegador) e volta sozinho, sem prazo.
  onLoginError: () => {
    if (SIMPLE) { stageMessage('Faça login novamente.', true); return goLogin(); }
    awaitPresenter();
  },
  onRevoked: () => { if (DISPLAY) stageMessage(NEUTRAL_UNAVAILABLE); else { stageMessage('Faça login novamente.', true); goLogin(); } },
  onNotice: (msg, retry) => { if (SIMPLE) showNotice(msg, retry); },
  onNoticeClear: () => { if (SIMPLE) hideNotice(); },
  onToast: (msg, bad) => { if (SIMPLE) toast(msg, bad); },
});
const act = (action, payload) => room.act(action, payload);
const advance = () => room.advance();

// ---------- aviso fixo (falhas que o apresentador não pode deixar passar) · só no modo simples
function showNotice(msg, retry) {
  const n = $('#notice');
  if (!n) return;
  n.innerHTML = `<span class="grow">${esc(msg)}</span>${retry ? '<button class="small" data-notice-retry>Tentar de novo</button>' : ''}<button class="small ghost" data-notice-close title="Fechar" aria-label="Fechar">✕</button>`;
  n.classList.remove('hidden');
  n._retry = retry || null;
}
const hideNotice = () => { const n = $('#notice'); if (n) n.classList.add('hidden'); };

// ---------- faixa de entrada: endereço público vem de /info (joinUrl), não do host do navegador do telão
function loadJoinHost() {
  if (joinHost || joinHostPending) return;
  joinHostPending = true;
  fetch(`/api/sessions/${code}/info`).then(r => (r.ok ? r.json() : null)).then(i => {
    if (!i || !i.joinUrl) return;
    joinHost = new URL(i.joinUrl).host;
    if (S) { lastStageKey = ''; draw(); }
  }).catch(() => {}).finally(() => { joinHostPending = false; });
}
// some com entradas bloqueadas e no encerramento
const joinBar = big => (!S || S.locked || S.phase === 'ended' || !joinHost ? '' :
  `<div class="joinbar${big ? ' big' : ''}"><span>Entre em <b>${esc(joinHost)}/join</b></span> <span class="nowrap">· código <b class="code">${esc(fmtCode(code))}</b></span></div>`);

// ---------- desenho do palco
function draw() {
  document.title = `${S.quiz.title} · ${code}`;
  $('#pausedBanner').classList.toggle('hidden', !(S.phase === 'question' && S.paused));
  if (SIMPLE) { renderControls(); renderDrawer(); }
  loadJoinHost();
  // tema do quiz (4.2, C01): fundo, imagem de fundo, cor do texto e fonte em TODAS as fases; logo do cliente só na sala de
  // espera e no encerramento (PC-06); escala do texto só na sala de espera (PC-05, regra do CSS .lobby).
  const brand = S.quiz.branding, branded = Branding.activeFor(brand, S.phase);
  const brandKey = branded ? Branding.key(brand) : '';
  if (brandKey !== lastBrandKey) { Branding.apply(document.body, branded ? brand : null); lastBrandKey = brandKey; lastStageKey = ''; }
  let html = '';
  const top = `<div class="s-top"><span class="pill">Sala <b class="code">${esc(fmtCode(code))}</b></span>${S.question && S.phase !== 'ended' ? `<span class="pill">Pergunta ${S.question.index + 1}/${S.question.total}</span>` : ''}
    <span class="grow"></span>${joinBar(false)}<span class="pill">👥 ${S.connected}</span></div>`;

  if (S.phase === 'lobby') {
    const recent = S.participants.slice().reverse(); // mais recentes primeiro
    const shown = recent.slice(0, MAX_CHIPS), extra = recent.length - shown.length;
    html = `<div class="lobby">${joinBar(true)}
      <div class="lobby-grid">
        <div class="qrbox"><img src="/api/sessions/${code}/qr.svg" alt="QR Code para entrar na sala ${esc(fmtCode(code))}"></div>
        <div class="lobby-info">
          ${branded ? Branding.logoHtml(brand, 'lobby-logo') : ''}
          <h1 class="title">${esc(S.quiz.title)}</h1>
          ${S.quiz.openingMessage ? `<div class="msg">${esc(S.quiz.openingMessage)}</div>` : S.quiz.description ? `<div class="msg">${esc(S.quiz.description)}</div>` : ''}
          <div class="count">👥 ${S.total} participante${S.total === 1 ? '' : 's'} ${S.locked ? '<span class="badge warn">entradas bloqueadas</span>' : ''}</div>
          <div class="names">${shown.map(p => `<span class="chip ${p.connected ? '' : 'off'} ${seenChips.has(p.id) ? '' : 'new'}">${esc(p.name)}${SIMPLE ? `<button data-kick="${p.id}" title="Remover ${esc(p.name)}" aria-label="Remover ${esc(p.name)}">✕</button>` : ''}</span>`).join('')
            || '<span class="wait">Aguardando participantes… Aponte a câmera do celular para o QR Code.</span>'}</div>
          <div class="more" data-extra="${extra}"></div>
        </div></div></div>`;
  } else if (S.phase === 'question' || S.phase === 'reveal') {
    const q = S.question, rv = S.reveal;
    const max = rv ? Math.max(1, ...Object.values(rv.counts)) : 1;
    // .qbody = pergunta + imagem + alternativas (a parte que rola no caso extremo); timer e contador ficam fora
    const opts = q.options.map((o, j) => {
      let cls = `hopt o${j + 1}`;
      const right = rv && rv.correctIds && rv.correctIds.includes(o.id);
      if (rv && rv.correctIds) cls += right ? ' right' : ' dim';
      const n = rv ? rv.counts[o.id] : 0;
      return `<div class="${cls}">${rv ? `<div class="bar" style="width:${(n / max) * 100}%"></div>` : ''}<span class="l">${LETTERS[j]}</span><span class="txt">${esc(o.text)}</span>${rv ? `<span class="n">${n}</span>` : ''}${right ? '<span class="ck">✓</span>' : ''}</div>`;
    }).join('');
    html = `${top}<div class="qwrap">
      <div class="qbody"><div class="qtext">${esc(q.text)}</div>
        ${q.image ? `<img class="qimg" src="${esc(q.image)}" alt="">` : ''}
        <div class="hopts">${opts}</div></div>
      ${S.phase === 'question' ? `<div class="htimer" id="htimer"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="44" stroke-width="9" fill="none"/><circle class="arc" id="arc" cx="50" cy="50" r="44" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="276.46"/></svg><span class="t" id="tt"></span></div>` : ''}
      <div class="answered">${S.phase === 'question'
        ? `${S.answered} de ${S.connected} responderam${q.multiple ? ' · várias respostas corretas' : ''}`
        : `${rv.answered} respostas${rv.correctIds ? ` · ${rv.correct} acerto${rv.correct === 1 ? '' : 's'}` : ''}`}</div></div>`;
  } else if (S.phase === 'leaderboard') {
    html = `${top}<div class="board"><h2>Classificação</h2><div class="lb-scroll">${S.leaderboard.map((r, i) => `<div class="lbrow${i < 3 ? ` r${i + 1}` : ''}" style="animation-delay:${i * 60}ms"><span class="pos">${r.rank}º</span><span class="nm">${esc(r.name)}</span><span class="sc">${r.score}</span></div>`).join('')}</div></div>`;
  } else if (S.phase === 'ended') {
    const showRank = S.settings.rankingMode !== 'never';
    const lb = S.leaderboard || [];
    const pod = [lb[1], lb[0], lb[2]];
    const hs = [26, 36, 18], places = ['r2', 'r1', 'r3'];
    html = `${top}<div class="board" style="text-align:center">
      ${branded ? Branding.logoHtml(brand, 'end-logo') : ''}
      <h2>🏁 Fim do quiz!</h2>
      ${showRank && lb.length ? `<div class="podium">${pod.map((r, i) => r ? `<div class="pod ${places[i]}"><div class="nm">${esc(r.name)}</div><div class="sc">${r.score} pts</div><div class="blk" style="height:${hs[i]}vh">${r.rank}º</div></div>` : '<div class="pod"></div>').join('')}</div>` : ''}
      ${S.quiz.closingMessage ? `<div class="msg" style="margin:1rem auto;max-width:800px">${esc(S.quiz.closingMessage)}</div>` : ''}
      ${showRank && lb.length > 3 ? `<div class="lb-scroll" style="text-align:left;max-height:30vh">${lb.slice(3).map(r => `<div class="lbrow"><span class="pos">${r.rank}º</span><span class="nm">${esc(r.name)}</span><span class="sc">${r.score}</span></div>`).join('')}</div>` : ''}
      <p class="final-count">${S.total} participante${S.total === 1 ? '' : 's'}</p></div>`;
  }
  stage.classList.toggle('is-lobby', S.phase === 'lobby');
  if (html !== lastStageKey) {
    stage.innerHTML = html; lastStageKey = html;
    fitStage();
    stage.querySelectorAll('img.qimg, .brand-logo img').forEach(i => { if (!i.complete) i.addEventListener('load', fitStage, { once: true }); });
  }
  S.participants.forEach(p => seenChips.add(p.id));

  clearInterval(tick);
  if (S.phase === 'question') { updateTimer(); if (!S.paused) tick = setInterval(updateTimer, 200); }
}

// Sala de espera sem rolagem: chips que não cabem na área (os mais antigos, que ficam no fim) são ocultados
// e somados ao "+N participantes", para o número bater com o que aparece na tela.
function fitChips() {
  const names = stage.querySelector('.names'), more = stage.querySelector('.more');
  if (!names || !more) return;
  let hidden = Number(more.dataset.extra) || 0, cut = false;
  const chips = [...names.querySelectorAll('.chip')];
  chips.forEach(c => { c.style.display = ''; });
  chips.forEach(c => {
    cut = cut || c.offsetTop - names.offsetTop + c.offsetHeight > names.clientHeight;
    if (cut) { c.style.display = 'none'; hidden++; }
  });
  more.textContent = hidden > 0 ? `+${hidden} participante${hidden === 1 ? '' : 's'}` : '';
}

// Tamanho do texto da capa (H07): se, na escala escolhida (até 200%), título, mensagem ou faixa de entrada não couberem
// na altura (projetor 4:3, título longo), reduz a escala aos poucos até caber. O piso --tv-caption continua no CSS.
function fitLobby() {
  const lobby = stage.querySelector('.lobby');
  if (!lobby) return;
  lobby.style.removeProperty('--fit-s');
  const info = lobby.querySelector('.lobby-info');
  const over = () => lobby.scrollHeight > lobby.clientHeight + 1 || (info && info.scrollHeight > info.clientHeight + 1);
  let s = parseFloat(getComputedStyle(lobby).getPropertyValue('--s')) || 1;
  while (s > 0.5 && over()) { s -= 0.1; lobby.style.setProperty('--fit-s', s.toFixed(2)); }
}

// Pergunta, imagem e alternativas cabem na altura da tela (projetor 4:3/16:10): reduz --fit até caber,
// sem descer abaixo de --tv-caption (piso garantido no CSS com max()). Se nem assim couber (caso extremo, V5 do PM),
// liga .scrolling: só pergunta + imagem + alternativas rolam; timer, contador e faixa de entrada ficam visíveis.
function fitStage() {
  fitLobby();
  fitChips();
  stage.classList.remove('scrolling');
  stage.style.setProperty('--fit', '1');
  if (!S || (S.phase !== 'question' && S.phase !== 'reveal')) return;
  for (let f = 0.95; f >= 0.4 && stage.offsetHeight > innerHeight + 1; f -= 0.05) stage.style.setProperty('--fit', f.toFixed(2));
  if (stage.offsetHeight > innerHeight + 1) stage.classList.add('scrolling');
}
let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (SIMPLE) syncBarHeight(); fitStage(); }, 150); });
if (document.fonts) document.fonts.addEventListener('loadingdone', () => fitStage()); // fonte da capa chegou: medidas mudam

function updateTimer() {
  const t = $('#tt');
  if (!t || !S.question) return;
  const total = S.question.timeLimit * 1000;
  const left = S.paused ? S.question.remainingMs : Math.max(0, endsAt - performance.now());
  t.textContent = Math.ceil(left / 1000);
  $('#arc').setAttribute('stroke-dashoffset', String(276.46 * (1 - left / total)));
  $('#htimer').classList.toggle('low', left < 5000);
}

// ---------- controles
// "Iniciar quiz" na sala de espera: o que ainda impede (null = pode iniciar)
const startBlocker = () => (!S.quiz.total ? 'Importe as perguntas para iniciar' : !S.total ? 'Aguardando participantes' : null);

// Barra: na sala de espera mostra também o total de perguntas (3.3), que pisca uma vez quando muda (importação)
let lastQTotal = null;
function renderStat() {
  const st = $('#stat');
  if (S.phase !== 'lobby') {
    lastQTotal = null;
    st.textContent = S.phase === 'question' ? `${S.answered}/${S.connected} responderam` : `${S.connected} conectados · ${S.total} inscritos`;
    return;
  }
  const n = S.quiz.total, changed = lastQTotal !== null && lastQTotal !== n;
  const prev = st.querySelector('.qn');
  if (!prev || changed || prev.textContent !== String(n)) {
    st.innerHTML = `Perguntas: <span class="qn${n ? '' : ' zero'}${changed ? ' blink' : ''}">${n}</span> · <span class="cc"></span>`;
  }
  st.querySelector('.cc').textContent = `${S.connected} conectados · ${S.total} inscritos`;
  lastQTotal = n;
}

// espaço reservado no fim do palco = altura real da barra (que pode quebrar em duas linhas)
const syncBarHeight = () => document.body.style.setProperty('--bar-h', $('#controls').offsetHeight + 'px');
function renderControls() {
  const last = S.question && S.question.index >= S.question.total - 1;
  const during = !!(S.question && S.question.rankingNext);
  const b = [];
  renderStat();
  if (S.phase === 'lobby') {
    b.push(`<button class="small" data-a="lock">${S.locked ? '🔓 Liberar entradas' : '🔒 Bloquear entradas'}</button>`);
    // motivo em texto visível ao lado do botão (não só no title), na ordem de prioridade da CX §2.2
    const why = startBlocker();
    b.push(why
      ? `<span id="startWhy" class="why">${esc(why)}</span><button class="primary" data-a="next" disabled aria-describedby="startWhy">▶ Iniciar quiz</button>`
      : '<button class="primary" data-a="next">▶ Iniciar quiz</button>');
  } else if (S.phase === 'question') {
    b.push(`<button class="small" data-a="lock">${S.locked ? '🔓 Liberar entradas' : '🔒 Bloquear entradas'}</button>`);
    b.push(S.paused ? '<button class="warnb" data-a="resume">▶ Retomar</button>' : '<button data-a="pause">⏸ Pausar</button>');
    b.push('<button class="primary" data-a="closeQuestion">Encerrar pergunta</button>');
  } else if (S.phase === 'reveal') {
    b.push(`<button class="primary" data-a="next">${during ? 'Classificação →' : last ? 'Resultado final →' : 'Próxima pergunta →'}</button>`);
  } else if (S.phase === 'leaderboard') {
    b.push(`<button class="primary" data-a="next">${last ? 'Resultado final →' : 'Próxima pergunta →'}</button>`);
  } else if (S.phase === 'ended') {
    // download via fetch com o token no cabeçalho (nunca na URL)
    b.push('<button class="small" data-exp="xlsx">⬇ Excel</button>', '<button class="small" data-exp="csv">⬇ CSV</button>');
    b.push('<button class="small" data-a="restart">↻ Reiniciar sessão</button>');
  }
  if (S.phase !== 'ended' && S.phase !== 'lobby') b.unshift('<button class="small" data-a="end">■ Encerrar quiz</button>');
  if (S.phase === 'lobby' && S.total) b.unshift('<button class="small" data-a="restart" title="Remove as pontuações; mantém os inscritos">↻ Reiniciar</button>');
  $('#ctlButtons').innerHTML = b.join('');

  const q = S.question;
  $('#gab').innerHTML = q && q.correctIds && S.phase === 'question'
    ? `<button class="small ghost" data-gab aria-pressed="${showGab}">${showGab ? '🙈 Ocultar gabarito' : '👁 Mostrar gabarito (aparece no telão)'}</button>${showGab ? ` <span class="gab">${q.options.map((o, j) => q.correctIds.includes(o.id) ? LETTERS[j] : null).filter(Boolean).join(', ')}</span>` : ''}`
    : '';
  syncBarHeight();
}

document.addEventListener('click', async e => {
  // clique com o mouse não deixa o foco preso no botão (Espaço/Enter seguem avançando); teclado mantém o foco
  const ctl = e.target.closest('#controls button');
  if (ctl && e.detail > 0) ctl.blur();
  const a = e.target.closest('[data-a]');
  if (a) {
    const action = a.dataset.a;
    if (action === 'next') { a.disabled = true; await advance(); a.disabled = false; return; }
    if (action === 'end' && !await confirmDialog('Encerrar o quiz agora? Os participantes verão o resultado final.', 'Encerrar quiz', true, { icon: '■' })) return;
    if (action === 'restart' && !await room.confirmRestart()) return;
    a.disabled = true;
    await act(action, action === 'lock' ? { locked: !S.locked } : undefined);
    a.disabled = false;
  }
  const ex = e.target.closest('[data-exp]');
  if (ex) { ex.disabled = true; await downloadSessionExport(code, ex.dataset.exp); ex.disabled = false; }
  if (e.target.closest('[data-notice-close]')) hideNotice();
  if (e.target.closest('[data-notice-retry]')) { const fn = $('#notice')._retry; hideNotice(); if (fn) fn(); }
  if (e.target.closest('[data-gab]')) { showGab = !showGab; renderControls(); }
  const k = e.target.closest('[data-kick]');
  if (k) {
    const p = S.participants.find(x => x.id === k.dataset.kick);
    if (p && await confirmDialog(`Remover "${p.name}" da sessão?`, 'Remover participante', true, { icon: '✕' })) act('kick', { pid: p.id });
  }
});

// ---------- gaveta de participantes
function renderDrawer() {
  if (!$('#drawer').classList.contains('open')) return;
  const term = $('#dSearch').value.trim().toLowerCase();
  const list = S.participants.filter(p => !term || p.name.toLowerCase().includes(term));
  const ranks = new Map((S.fullRanking || []).map(r => [r.name, r.rank]));
  $('#dCount').textContent = `(${S.connected} conectados / ${S.total})`;
  $('#dList').innerHTML = list.map(p => `<div class="prow"><span class="dotc ${p.connected ? '' : 'off'}" title="${p.connected ? 'Conectado' : 'Desconectado'}"></span>
    <span class="grow" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name)}</span>
    ${S.phase === 'question' ? (p.answered ? '<span class="badge ok">respondeu</span>' : '<span class="badge">aguardando</span>') : ''}
    ${S.phase !== 'lobby' ? `<span class="small muted tnum" title="Posição · pontos">${ranks.get(p.name) || '–'}º · ${p.score}</span>` : ''}
    <button class="small ghost danger" data-kick="${p.id}">Remover</button></div>`).join('') || '<div class="empty">Ninguém por aqui ainda.</div>';
}
if (SIMPLE) {
  $('#peopleBtn').onclick = () => { $('#drawer').classList.toggle('open'); renderDrawer(); };
  $('#dClose').onclick = () => $('#drawer').classList.remove('open');
  $('#dSearch').oninput = renderDrawer;
}

// ---------- tela cheia, atalhos e barra que some sozinha
const toggleFs = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
// Avançar: Espaço, →, PageDown e Enter (passadores de slides enviam PageDown). PageUp não faz nada (não há voltar).
// Telão (T03, DT-02): só as reservas invisíveis Espaço, → e PageDown (passador), P e F; Enter e H não fazem nada.
const ADVANCE_KEYS = DISPLAY ? [' ', 'ArrowRight', 'PageDown'] : [' ', 'ArrowRight', 'PageDown', 'Enter'];
document.addEventListener('keydown', e => {
  if (e.target.matches('input, textarea, select, [contenteditable]') || document.querySelector('.modal-bg')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'f' || e.key === 'F') { hideFsHint(); toggleFs(); }
  if (SIMPLE && (e.key === 'h' || e.key === 'H')) toggleCtl();
  if (!S) return;
  if (ADVANCE_KEYS.includes(e.key)) {
    // Enter/Espaço sobre um botão ou link focado acionam o próprio botão e não avançam
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('button, a, [role="button"]')) return;
    e.preventDefault();
    if (e.repeat) return; // tecla mantida pressionada (repetição automática): um avanço só
    // durante a pergunta nada avança pelo teclado (encerrar continua só pelo botão)
    if (['lobby', 'reveal', 'leaderboard'].includes(S.phase) && (S.phase !== 'lobby' || !startBlocker())) advance();
  }
  if ((e.key === 'p' || e.key === 'P') && S.phase === 'question' && !e.repeat) act(S.paused ? 'resume' : 'pause');
});

// Telão: aviso "Clique em qualquer lugar para tela cheia" (o navegador exige um clique). Some no primeiro clique ou F
// e nunca mais aparece nesta janela. DT-01: traz também "Abrir o controle nesta janela" (quem abriu só o telão).
const FS_KEY = 'quizhiro_fs_hint_' + code;
function hideFsHint() {
  const h = $('#fsHint');
  if (!h) return;
  h.remove();
  try { sessionStorage.setItem(FS_KEY, '1'); } catch {}
}
if (DISPLAY) {
  let seen = false;
  try { seen = sessionStorage.getItem(FS_KEY) === '1'; } catch {}
  const h = $('#fsHint');
  if (seen) h.remove();
  else {
    $('#openCtlHere').href = '/controle/' + code;
    h.classList.remove('hidden');
    h.addEventListener('click', e => {
      if (e.target.closest('#openCtlHere')) { hideFsHint(); return; } // segue o link: esta janela vira o controle
      hideFsHint();
      document.documentElement.requestFullscreen().catch(() => {});
    });
  }
} else {
  const h = $('#fsHint'); if (h) h.remove();
}

// Modo simples (T08): a barra some sozinha depois de 3 s sem mexer o mouse/teclado e volta ao mexer, tocar ou apertar
// Tab. Não some com o ponteiro ou o foco nela, com um diálogo ou a gaveta abertos. H fixa a barra escondida.
let pinnedHidden = false, idleTimer = null;
function setBarHidden(hide) {
  const c = $('#controls');
  if (!c || c.classList.contains('hide') === hide) return;
  c.classList.toggle('hide', hide);
  document.body.classList.toggle('ctl-hidden', hide);
  fitStage();
}
const barBusy = () => { const c = $('#controls'); return c.matches(':hover') || c.contains(document.activeElement) || !!document.querySelector('.modal-bg') || $('#drawer').classList.contains('open'); };
function autoHide() {
  if (pinnedHidden) return;
  if (barBusy()) { idleTimer = setTimeout(autoHide, 1000); return; }
  setBarHidden(true);
}
function wakeBar() {
  if (!SIMPLE || pinnedHidden) return;
  setBarHidden(false);
  clearTimeout(idleTimer);
  idleTimer = setTimeout(autoHide, 3000);
}
function toggleCtl() {
  pinnedHidden = !pinnedHidden;
  $('#showCtl').classList.toggle('hidden', !pinnedHidden);
  if (pinnedHidden) { clearTimeout(idleTimer); setBarHidden(true); } else wakeBar();
}
if (SIMPLE) {
  $('#fsBtn').onclick = toggleFs;
  $('#hideBtn').onclick = toggleCtl;
  $('#showCtl').onclick = toggleCtl;
  $('#qrBtn').onclick = () => showControlQr(code);
  ['mousemove', 'pointerdown', 'touchstart'].forEach(ev => document.addEventListener(ev, wakeBar, { passive: true }));
  document.addEventListener('keydown', e => { if (e.key === 'Tab') wakeBar(); });
  wakeBar();
}
