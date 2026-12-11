// Tela do apresentador: projeção + controles.
const code = location.pathname.split('/').pop().toUpperCase();
const stage = $('#stage');
let S = null;              // último estado recebido
let endsAt = 0, tick = null, lastStageKey = '', lastBrandKey = '';
let showGab = false;       // gabarito: desliga a cada pergunta nova, ao recarregar e ao restaurar a sessão
const seenChips = new Set();
const MAX_CHIPS = 60;      // sala de espera: só os 60 mais recentes (o resto vira "+N participantes")
let joinHost = null, joinHostPending = false; // endereço público (PUBLIC_URL), o mesmo do QR Code

// fmtCode (código agrupado 3+3 só na exibição) fica em common.js desde a 3.3 (usado também no Painel)
const stepOf = st => ({ phase: st.phase, index: st.question ? st.question.index : -1 });

const goLogin = () => { Auth.token = null; setTimeout(() => location.href = '/admin?next=' + encodeURIComponent(location.pathname), 1200); };
if (!Auth.token) location.href = '/admin?next=' + encodeURIComponent(location.pathname);
LiveStore.prune();

const socket = io({ transports: ['websocket', 'polling'] });
let restoreAttempts = 0;
function watch() {
  socket.emit('host:watch', { code, token: Auth.token }, async r => {
    if (!r || !r.error) { restoreAttempts = 0; return; }
    let msg = r.error;
    // o servidor reiniciou ("dormiu" ou novo deploy): tenta restaurar com a cópia guardada neste navegador
    if (r.notFound && restoreAttempts++ < 2) {
      const out = await restoreSession();
      if (out === true) return watch();
      if (out) msg = `${r.error} ${out}`;
    }
    stage.classList.remove('is-lobby');
    stage.innerHTML = `<div class="empty" style="margin:auto"><h2>${esc(msg)}</h2><a class="btn" href="/admin">Voltar ao painel</a></div>`;
    if (/login/i.test(r.error)) goLogin();
  });
}
socket.on('connect', watch);
socket.on('disconnect', () => { $('#stat').textContent = 'Reconectando…'; });
socket.on('host:state', s => {
  const prevPhase = S && S.phase, prevIdx = S && S.question && S.question.index, prevPaused = S && S.paused;
  if (stepOf(s).index !== (S ? stepOf(S).index : -1)) showGab = false; // pergunta mudou (pausar/retomar não desliga)
  S = s;
  // salva sempre que o telão vê uma sessão encerrada ainda não salva (inclusive ao abrir/recarregar depois do fim)
  if (s.phase === 'ended') saveResult();
  if (s.question && s.phase === 'question' && (prevPhase !== 'question' || prevIdx !== s.question.index || prevPaused !== s.paused || !endsAt)) {
    endsAt = performance.now() + s.question.remainingMs;
  }
  if (s.phase !== 'question') endsAt = 0;
  keepAwake(s.phase !== 'ended');
  draw();
});

// X06 (3.3): enquanto a sessão não termina, uma requisição HTTP leve a cada 5 min para o Render Free não "dormir"
// durante uma sala de espera longa. Silenciosa: falha não mostra nada (a restauração continua sendo a rede de segurança).
// Usa /healthz (a rota da versão é só do /admin, regra do H10). Continua com a aba em segundo plano.
let pingTimer = null;
function keepAwake(on) {
  if (on && !pingTimer) pingTimer = setInterval(() => { fetch('/healthz', { cache: 'no-store' }).catch(() => {}); }, 5 * 60e3);
  if (!on && pingTimer) { clearInterval(pingTimer); pingTimer = null; }
}

// ações do apresentador; sem resposta do servidor em 10 s conta como erro (libera a trava de avanço)
const act = (action, payload) => new Promise(res => socket.timeout(10000).emit('host:action', { action, payload }, (err, r) => {
  if (err) r = { error: 'Sem resposta do servidor. Tente de novo.' };
  if (r && r.error) { toast(r.error, true); if (/login/i.test(r.error)) goLogin(); }
  res(r);
}));

// Avançar (teclado, passador de slides e botão): uma trava só, liberada 800 ms depois da confirmação do servidor.
// O servidor também confere a etapa ("from"): um pedido repetido para a mesma etapa é ignorado.
let advancing = false;
async function advance() {
  if (advancing || !S) return;
  advancing = true;
  const r = await act('next', { from: stepOf(S) });
  if (!r || r.error) { advancing = false; return; } // erro: libera para nova tentativa
  setTimeout(() => { advancing = false; }, 800);
}

// ---------- cópia de segurança da sessão (snapshot) e restauração após reinício do servidor
let snapWarned = false;
socket.on('host:snapshot', snap => {
  if (!snap || snap.code !== code) return;
  if (snap.phase === 'ended' && ResultStore.has(snap.sessionId)) return LiveStore.dropSnap(code); // resultado já guardado
  if (!LiveStore.saveSnap(code, snap) && !snapWarned) {
    snapWarned = true;
    showNotice('Não foi possível guardar neste navegador a cópia de segurança da sessão (espaço cheio). Se o servidor reiniciar, a sessão pode não ser restaurada ou voltar desatualizada.');
  }
});

// As imagens não vão na cópia (ocupariam muito espaço): vêm do quiz salvo neste navegador, pelo id da pergunta.
function withLocalImages(snap) {
  const rec = LiveStore.get(code);
  const local = rec && rec.quizId ? QuizStore.get(rec.quizId) : null;
  const byId = new Map((local && local.questions || []).map(q => [q.id, q.image]));
  const s = JSON.parse(JSON.stringify(snap));
  s.quiz.coverImage = s.quiz.coverImage && local ? local.coverImage || null : null;
  s.quiz.questions.forEach(q => { q.image = q.image ? byId.get(q.id) || null : null; });
  // logo e imagem de fundo da capa: também vêm do quiz local (os atuais; se foram removidos ou o quiz excluído,
  // a capa volta só com a cor). Quiz local da 3.0.0 é normalizado (Branding.normalize) antes de ser usado.
  const b = s.quiz.branding;
  if (b && typeof b === 'object') {
    const loc = local ? Branding.normalize(local.branding) : null;
    const lb = b.logo && loc && loc.logo ? loc : null;
    b.logo = lb ? lb.logo : null;
    b.logoLum = lb ? lb.logoLum : null;
    b.logoOpaque = lb ? lb.logoOpaque === true : false;
    const ib = b.bgImage && loc && loc.bgImage ? loc : null;
    b.bgImage = ib ? ib.bgImage : null;
    b.bgImageLum = ib ? ib.bgImageLum : null;
  }
  return s;
}

// true = restaurou; texto = motivo da falha; null = não há cópia neste navegador
async function restoreSession() {
  const rec = LiveStore.get(code);
  if (!rec || !rec.snap) return null;
  showGab = false;
  stage.classList.remove('is-lobby');
  stage.innerHTML = '<div class="empty" style="margin:auto"><h2>Restaurando a sessão…</h2><p>O servidor foi reiniciado. Usando a cópia guardada neste navegador.</p></div>';
  lastStageKey = '';
  try {
    await api('/api/sessions/restore', { method: 'POST', body: JSON.stringify({ snapshot: withLocalImages(rec.snap) }) });
    toast(rec.snap.phase === 'question'
      ? 'Sessão restaurada. A pergunta foi pausada: clique em Retomar quando os participantes voltarem.'
      : 'Sessão restaurada após reinício do servidor. Os participantes estão voltando.');
    return true;
  } catch (e) {
    return `Não foi possível restaurar a cópia deste navegador: ${e.message}`;
  }
}

// ---------- aviso fixo (falhas que o apresentador não pode deixar passar)
function showNotice(msg, retry) {
  const n = $('#notice');
  n.innerHTML = `<span class="grow">${esc(msg)}</span>${retry ? '<button class="small" data-notice-retry>Tentar de novo</button>' : ''}<button class="small ghost" data-notice-close title="Fechar" aria-label="Fechar">✕</button>`;
  n.classList.remove('hidden');
  n._retry = retry || null;
}
const hideNotice = () => $('#notice').classList.add('hidden');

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
  renderControls();
  renderDrawer();
  loadJoinHost();
  // capa personalizada: só na sala de espera (versão 3.1). Da primeira pergunta em diante, palco padrão branco e preto, sem logo.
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
          <div class="names">${shown.map(p => `<span class="chip ${p.connected ? '' : 'off'} ${seenChips.has(p.id) ? '' : 'new'}">${esc(p.name)}<button data-kick="${p.id}" title="Remover ${esc(p.name)}" aria-label="Remover ${esc(p.name)}">✕</button></span>`).join('')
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
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { syncBarHeight(); fitStage(); }, 150); });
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
    if (action === 'restart' && !await confirmRestart()) return;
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
$('#peopleBtn').onclick = () => { $('#drawer').classList.toggle('open'); renderDrawer(); };
$('#dClose').onclick = () => $('#drawer').classList.remove('open');
$('#dSearch').oninput = renderDrawer;

// ---------- tela cheia / ocultar controles / atalhos
const toggleFs = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
const toggleCtl = () => {
  const hide = $('#controls').classList.toggle('hide');
  $('#showCtl').classList.toggle('hidden', !hide);
  document.body.classList.toggle('ctl-hidden', hide);
  fitStage();
};
$('#fsBtn').onclick = toggleFs;
$('#hideBtn').onclick = toggleCtl;
$('#showCtl').onclick = toggleCtl;
// Avançar: Espaço, →, PageDown e Enter (passadores de slides enviam PageDown). PageUp não faz nada (não há voltar).
const ADVANCE_KEYS = [' ', 'ArrowRight', 'PageDown', 'Enter'];
document.addEventListener('keydown', e => {
  if (e.target.matches('input, textarea, select, [contenteditable]') || document.querySelector('.modal-bg')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'f' || e.key === 'F') toggleFs();
  if (e.key === 'h' || e.key === 'H') toggleCtl();
  if (!S) return;
  if (ADVANCE_KEYS.includes(e.key)) {
    // Enter/Espaço sobre um botão ou link focado acionam o próprio botão e não avançam
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('button, a, [role="button"]')) return;
    e.preventDefault();
    if (e.repeat) return; // tecla mantida pressionada (repetição automática): um avanço só
    // durante a pergunta nada avança pelo teclado (encerrar continua só pelo botão)
    if (['lobby', 'reveal', 'leaderboard'].includes(S.phase) && (S.phase !== 'lobby' || !startBlocker())) advance();
  }
  if ((e.key === 'p' || e.key === 'P') && S.phase === 'question') act(S.paused ? 'resume' : 'pause');
});

// guarda o resultado final neste navegador (o servidor gratuito pode apagar tudo ao "dormir").
// Uma tentativa por sessão; falhas ficam num aviso fixo com "Tentar de novo" (nunca em silêncio).
let savedFor = null;
async function saveResult() {
  if (!S || S.phase !== 'ended' || !S.startedAt) return; // encerrada sem ter começado: nada a salvar
  const sid = S.sessionId;
  if (savedFor === sid) return;
  savedFor = sid;
  if (ResultStore.has(sid)) { LiveStore.dropSnap(code); return; } // já salvo (ex.: pelo /admin ou antes de recarregar)
  const retry = () => { savedFor = null; saveResult(); };
  let r;
  try {
    r = await api(`/api/sessions/${code}/result`);
  } catch (e) {
    return showNotice(`Não foi possível buscar o resultado para salvar (${e.message}). Os botões Excel e CSV continuam disponíveis.`, retry);
  }
  const out = await persistResult(r);
  if (out.ok) {
    hideNotice();
    LiveStore.dropSnap(code);
    if (!out.already) toast('Resultado salvo em Administração › Resultados.');
  } else {
    showNotice('O resultado NÃO foi salvo neste navegador. Exporte agora em Excel ou CSV enquanto a sessão está no servidor.', retry);
  }
}

// Reiniciar uma sessão encerrada apaga o resultado atual do servidor: protege o que não foi salvo
async function confirmRestart() {
  if (S.phase === 'ended' && S.startedAt && !ResultStore.has(S.sessionId)) {
    const c = await choiceDialog(`<p style="margin-top:0"><b>O resultado desta sessão ainda não foi salvo neste navegador.</b></p>
      <p>Ao reiniciar, pontuações e respostas são zeradas e o resultado atual será perdido.</p>`, [
      { value: 'cancel', label: 'Cancelar' },
      { value: 'nosave', label: 'Reiniciar sem salvar', danger: true, icon: '↻' },
      { value: 'save', label: 'Salvar e reiniciar', primary: true },
    ]);
    if (c === 'nosave') return true;
    if (c !== 'save') return false;
    savedFor = null;
    await saveResult();
    return ResultStore.has(S.sessionId); // só reinicia se o resultado ficou salvo
  }
  return confirmDialog('Reiniciar a sessão? Pontuações e respostas serão zeradas; os participantes conectados voltam para a sala de espera. As perguntas são mantidas.', 'Reiniciar sessão', true, { icon: '↻' });
}
