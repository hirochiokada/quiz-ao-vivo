// Ligação de uma tela do apresentador com a sala ao vivo (4.1): telão (display), controle (control) e modo simples
// (simple). Aqui fica o que as três telas compartilham:
// - conexão com o papel (o servidor manda a cada papel só o que ele pode mostrar, T02);
// - comandos com a etapa atual ("from"), para dois controles juntos valerem uma vez só (T05);
// - cópia de segurança, ping de 5 min, salvamento do resultado e restauração com UM dono por navegador (T09):
//   eleito pela Web Locks API; o controle no celular (remote) nunca guarda cópia, nunca faz ping e nunca restaura.
// Quem usa decide o que mostrar pelos callbacks (o telão não mostra nenhum aviso de operação, T03).

// etapa atual: o servidor ignora um comando pedido para uma etapa que já passou (inclui o sessionId: "Reiniciar")
// 5.0: no evento, a etapa do roteiro também entra (Avançar repetido não pula uma etapa)
const stepOf = st => ({ phase: st.phase, index: st.question ? st.question.index : -1, sessionId: st.sessionId, ...(st.ev ? { step: st.ev.cur, sub: st.ev.sub || '' } : {}) });
const PHASED_ACTIONS = ['next', 'closeQuestion', 'pause', 'resume', 'end', 'restart', 'prev', 'goto', 'opinionShow'];
// M1 (aceito pelo PM): os logins ficam só na memória do servidor. Depois de um reinício, quem restaura é o notebook,
// e só depois que o apresentador entrar de novo lá com a senha.
const RESTART_WAIT_MSG = 'O servidor reiniciou. A sala volta assim que o apresentador entrar de novo no notebook (controle ou telão), com a senha.';
const SNAP_FAIL_MSG = 'Não foi possível guardar neste navegador a cópia de segurança da sessão (espaço cheio). Se o servidor reiniciar, a sessão pode não ser restaurada ou voltar desatualizada.';
const RESTORED_PAUSED_MSG = 'Sessão restaurada. A pergunta foi pausada: clique em Retomar quando os participantes voltarem.';
const RESTORED_MSG = 'Sessão restaurada após reinício do servidor. Os participantes estão voltando.';

// requisição autenticada SEM redirecionar para o login (o telão projetado nunca mostra a tela de login)
async function quietApi(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + Auth.token, ...(opts.headers || {}) } });
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) throw Object.assign(new Error((data && data.error) || 'Erro ' + res.status), { status: res.status });
  return data;
}

function openLiveRoom(o) {
  const { code, role } = o;
  const remote = !!o.remote;            // controle no celular
  const interactive = o.interactive !== false; // o telão salva o resultado sem diálogos
  const call = name => (...a) => (typeof o[name] === 'function' ? o[name](...a) : undefined);
  const on = {
    state: call('onState'), waiting: call('onWaiting'), restoring: call('onRestoring'), restored: call('onRestored'),
    fatal: call('onFatal'), login: call('onLoginError'), revoked: call('onRevoked'), disconnect: call('onDisconnect'),
    notice: call('onNotice'), noticeClear: call('onNoticeClear'), toast: call('onToast'), owner: call('onOwner'),
  };
  if (!remote) LiveStore.prune();
  const socket = io({ transports: ['websocket', 'polling'] });
  let S = null, watching = false;

  // ---------- dono da cópia neste navegador (Web Locks). Sem a API, toda aba do notebook guarda ("só se mais nova").
  const hasLocks = !remote && typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function';
  let owner = !remote && !hasLocks;
  let lockFails = 0, queued = null, stealing = false;
  function claim(steal) {
    // controle e modo simples pedem com "steal": a guarda passa para eles e o telão fica de reserva (o telão só guarda a
    // cópia quando não há outra tela do apresentador aberta neste navegador; reduz o R-02)
    // Pedido na fila (reserva) é cancelável: um "steal" posterior desta aba (N1) tira o pedido antigo da fila.
    const ac = steal ? null : new AbortController();
    if (steal) { stealing = true; if (queued) queued.abort(); }
    queued = ac;
    navigator.locks.request(`quizhiro-sala-${code}`, steal ? { steal: true } : { signal: ac.signal }, () => {
      if (steal) stealing = false; else if (queued === ac) queued = null;
      owner = true;
      becameOwner();
      return new Promise(() => {}); // segura a guarda até a aba fechar; o navegador passa para a reserva na hora
    }).catch(e => {
      if (ac && ac.signal.aborted) return; // pedido da fila cancelado por um "steal" desta mesma aba (trava roubada também dá AbortError)
      if (steal) stealing = false;
      const was = owner;
      owner = false;
      if (was) { if (watching) socket.emit('host:backup', { on: false }); keepAwake(false); on.owner(false); }
      if (!was && ++lockFails > 3) { owner = true; becameOwner(); return; } // API falhando: guarda como sem Web Locks
      claim(false); // volta para a fila (reserva)
    });
  }
  function becameOwner() {
    on.owner(true);
    if (watching) socket.emit('host:backup', { on: true });
    if (S) { keepAwake(S.phase !== 'ended'); if (S.phase === 'ended') saveResult(); }
    if (lostSince) { clearTimeout(retryTimer); watch(); } // estava esperando a restauração: agora quem restaura é esta aba
  }
  if (hasLocks) claim(role !== 'display');
  // N1: o servidor está sem guardião da cópia (ex.: a trava foi para o telão, que ele recusa com controle aberto).
  // O controle (ou o modo simples) do notebook assume: toma a trava deste navegador e volta a pedir a cópia.
  function takeBackup() {
    if (remote || role === 'display') return;
    if (owner) { if (watching) socket.emit('host:backup', { on: true }); return; }
    if (hasLocks) { if (!stealing) claim(true); } else { owner = true; becameOwner(); }
  }
  socket.on('host:backup-needed', takeBackup);

  // ---------- conexão
  let lostSince = 0, restoreAttempts = 0, retryTimer = null, recovered = false, snapFailed = false;
  function watch() {
    clearTimeout(retryTimer);
    if (!Auth.token) { watching = false; on.login('Faça login novamente.'); return; }
    socket.emit('host:watch', { code, token: Auth.token, role, snapshot: owner, remote }, r => {
      if (!r || !r.error) {
        watching = true; snapFailed = false; restoreAttempts = 0;
        if (lostSince) { lostSince = 0; recovered = true; }
        return;
      }
      watching = false;
      if (/login/i.test(r.error)) return on.login(r.error);
      if (r.notFound) return notFound(r.error);
      on.fatal(r.error);
    });
  }
  // sala não encontrada: o servidor reiniciou ("dormiu" ou novo deploy)
  async function notFound(msg) {
    if (!lostSince) lostSince = Date.now();
    if (remote) { // o celular não tem a cópia: espera o notebook restaurar
      on.waiting(RESTART_WAIT_MSG);
      retryTimer = setTimeout(watch, 5000);
      return;
    }
    const rec = LiveStore.get(code);
    if (owner && rec && rec.snap && restoreAttempts < 2) {
      restoreAttempts++;
      on.restoring();
      const out = await restoreSession();
      if (out === true) return watch();
      lostSince = 0;
      return on.fatal(`${msg} Não foi possível restaurar a cópia deste navegador: ${out}`);
    }
    // reserva (outra aba deste navegador restaura) ou sem cópia aqui (outro navegador pode restaurar): espera até 60 s
    if (Date.now() - lostSince < 60e3) {
      on.waiting(RESTART_WAIT_MSG);
      retryTimer = setTimeout(watch, 2000);
      return;
    }
    lostSince = 0;
    on.fatal(msg);
  }
  socket.on('connect', watch);
  socket.on('disconnect', () => { watching = false; on.disconnect(); });
  // 5.4: sala excluída no painel: apaga a cópia deste navegador para ninguém restaurá-la por engano
  socket.on('session:closed', () => { watching = false; S = null; clearTimeout(retryTimer); LiveStore.remove(code); on.fatal('Esta sala foi excluída no painel.'); });
  socket.on('host:revoked', () => { watching = false; S = null; on.revoked(); });
  socket.on('host:state', s => {
    S = s;
    if (recovered) { recovered = false; on.restored(s.phase === 'question' && s.paused ? RESTORED_PAUSED_MSG : RESTORED_MSG); }
    if (owner) {
      keepAwake(s.phase !== 'ended');
      if (s.phase === 'ended') saveResult(); // também ao abrir ou recarregar depois do fim
    }
    on.state(s);
  });
  // login feito em outra aba deste navegador (ex.: no controle, depois de um reinício): o telão volta sozinho
  window.addEventListener('storage', e => { if (e.key === 'quiz_admin_token' && e.newValue && !watching && socket.connected) watch(); });

  // ---------- cópia de segurança (só a aba dona recebe e grava)
  socket.on('host:snapshot', snap => {
    if (!owner || !snap || snap.code !== code) return;
    if (snap.phase === 'ended' && ResultStore.has(snap.sessionId)) return LiveStore.dropSnap(code); // resultado já guardado
    const ok = LiveStore.saveSnap(code, snap);
    if (ok === snapFailed) { // a situação mudou: avisa o controle (o telão nunca mostra)
      snapFailed = !ok;
      socket.emit('host:report', { sessionId: snap.sessionId, snapFailed });
      if (snapFailed) on.notice(SNAP_FAIL_MSG);
    }
  });

  // X06 (3.3): enquanto a sessão não termina, uma requisição HTTP leve a cada 5 min para o Render Free não "dormir".
  // Só a aba dona faz (um ping por navegador). Silenciosa: falha não mostra nada.
  let pingTimer = null;
  function keepAwake(onOff) {
    if (onOff && owner && !remote && !pingTimer) pingTimer = setInterval(() => { fetch('/healthz', { cache: 'no-store' }).catch(() => {}); }, 5 * 60e3);
    if ((!onOff || !owner) && pingTimer) { clearInterval(pingTimer); pingTimer = null; }
  }

  // As imagens não vão na cópia (ocupariam muito espaço): vêm do quiz salvo neste navegador, pelo id da pergunta.
  // 5.0: evento. As imagens dos quizzes vêm dos quizzes salvos neste navegador (pelo quizRef de cada etapa).
  function eventWithLocalImages(snap) {
    const s = JSON.parse(JSON.stringify(snap));
    const imgs = ref => { const q = ref && QuizStore.get(ref); return new Map((q && q.questions || []).map(x => [x.id, x.image])); };
    const fix = (quiz, ref) => { if (!quiz) return; const m = imgs(ref); quiz.coverImage = null; (quiz.questions || []).forEach(q => { q.image = q.image ? m.get(q.id) || null : null; }); };
    const steps = s.ev && Array.isArray(s.ev.steps) ? s.ev.steps : [];
    steps.forEach(st => { if (st.type === 'quiz') fix(st.quiz, st.quizRef); });
    const cur = steps[s.cur];
    fix(s.quiz, cur && cur.type === 'quiz' ? cur.quizRef : null);
    return s;
  }
  function withLocalImages(snap) {
    if (snap && snap.kind === 'event') return eventWithLocalImages(snap);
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
  // true = restaurou (ou outra aba/navegador já tinha restaurado: restored = false); texto = motivo da falha
  async function restoreSession() {
    const rec = LiveStore.get(code);
    try {
      await quietApi('/api/sessions/restore', { method: 'POST', body: JSON.stringify({ snapshot: withLocalImages(rec.snap) }) });
      return true;
    } catch (e) {
      if (e.status === 401) { on.login('Faça login novamente.'); return 'faça login novamente.'; }
      return e.message;
    }
  }

  // ---------- resultado: guardado neste navegador (o servidor gratuito pode apagar tudo ao "dormir").
  // Automático só na aba dona; "Tentar de novo" (force) pode ser pedido por qualquer tela do notebook.
  let savedFor = null;
  async function saveResult(force) {
    if (!S || S.phase !== 'ended' || !S.startedAt) return null; // encerrada sem ter começado: nada a salvar
    if (!force && !owner) return null;
    const sid = S.sessionId;
    if (savedFor === sid && !force) return null;
    savedFor = sid;
    const report = result => socket.emit('host:report', { sessionId: sid, result });
    if (ResultStore.has(sid)) { LiveStore.dropSnap(code); report('saved'); return true; } // já salvo (ex.: pelo /admin)
    const retry = () => saveResult(true);
    let r;
    try {
      r = await quietApi(`/api/sessions/${code}/result`);
    } catch (e) {
      report('failed');
      on.notice(`Não foi possível buscar o resultado para salvar (${e.message}). Os botões Excel e CSV continuam disponíveis.`, retry);
      return false;
    }
    const out = await persistResult(r, { interactive: force ? true : interactive });
    if (out.ok) {
      on.noticeClear();
      LiveStore.dropSnap(code);
      report('saved');
      if (!out.already) on.toast('Resultado salvo em Administração › Resultados.');
      return true;
    }
    report('failed');
    on.notice('O resultado NÃO foi salvo neste navegador. Exporte agora em Excel ou CSV enquanto a sessão está no servidor.', retry);
    return false;
  }

  // ---------- ações; sem resposta do servidor em 10 s conta como erro (libera a trava de avanço)
  // Ignorado pelo servidor (outro controle já fez) não é erro: nada de toast.
  const act = (action, payload) => new Promise(res => {
    if (S && PHASED_ACTIONS.includes(action)) payload = { ...(payload || {}), from: stepOf(S) };
    socket.timeout(10000).emit('host:action', { action, payload }, (err, r) => {
      if (err) r = { error: 'Sem resposta do servidor. Tente de novo.' };
      if (r && r.error) { on.toast(r.error, true); if (/login/i.test(r.error)) on.login(r.error); }
      res(r);
    });
  });
  // Avançar (teclado, passador de slides e botão): uma trava só, liberada 800 ms depois da confirmação do servidor.
  // O servidor também confere a etapa ("from"): um pedido repetido para a mesma etapa é ignorado.
  let advancing = false;
  async function advance() {
    if (advancing || !S) return null;
    advancing = true;
    const r = await act('next');
    if (!r || r.error) { advancing = false; return r; } // erro: libera para nova tentativa
    setTimeout(() => { advancing = false; }, 800);
    return r;
  }

  // Reiniciar uma sessão encerrada apaga o resultado atual do servidor: protege o que não foi salvo
  async function confirmRestart() {
    if (S.phase === 'ended' && S.startedAt && !ResultStore.has(S.sessionId)) {
      const c = await choiceDialog(`<p style="margin-top:0"><b>O resultado desta sessão ainda não foi salvo neste navegador.</b></p>
        <p>Ao reiniciar, pontuações e respostas são zeradas e o resultado atual será perdido.</p>`, [
        { value: 'cancel', label: 'Cancelar' },
        { value: 'nosave', label: 'Reiniciar sem salvar', danger: true, icon: '↻' },
        ...(remote ? [] : [{ value: 'save', label: 'Salvar e reiniciar', primary: true }]), // o celular não salva (T07)
      ]);
      if (c === 'nosave') return true;
      if (c !== 'save') return false;
      await saveResult(true);
      return ResultStore.has(S.sessionId); // só reinicia se o resultado ficou salvo
    }
    return confirmDialog('Reiniciar a sessão? Pontuações e respostas serão zeradas; os participantes conectados voltam para a sala de espera. As perguntas são mantidas.', 'Reiniciar sessão', true, { icon: '↻' });
  }

  return {
    socket, code, role, remote, act, advance, saveResult, confirmRestart,
    // N1: "Tentar de novo" do aviso "Cópia de segurança parada": esta aba assume (se puder) e o servidor pede a todos
    retryBackup: () => { takeBackup(); socket.emit('host:backup-retry'); },
    retry: watch,
    get state() { return S; },
    get connected() { return watching; },
    isOwner: () => owner,
  };
}
