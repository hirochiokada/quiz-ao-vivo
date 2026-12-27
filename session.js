'use strict';
// Motor da sessão ao vivo. Todo o estado fica em memória (rápido para 250+ participantes);
// Os quizzes ficam salvos no navegador do apresentador; o servidor guarda apenas as sessões ativas.
const crypto = require('crypto');
const { nanoid } = require('nanoid');
const { scoreAnswer, rank } = require('./scoring');
const { normalizeQuiz } = require('./quiz');
const { publicView: publicBranding } = require('./branding');

const MAX_PARTICIPANTS = Number(process.env.MAX_PARTICIPANTS || 250);
const ANSWER_GRACE_MS = 600;      // tolerância de rede após o fim do tempo
const HOST_THROTTLE_MS = 150;     // agrega atualizações para o telão
const NAME_MAX = 24;
const ENDED_TTL_MS = 6 * 3600e3;  // sessão encerrada fica no servidor por 6 h
const MAX_AGE_MS = 24 * 3600e3;   // qualquer sessão sai do servidor 24 h após criada
// Cópia de segurança (snapshot) enviada ao telão, que a guarda no navegador para restaurar
// a sessão se o servidor reiniciar. Durante a pergunta, com respostas chegando, o intervalo é maior.
const SNAPSHOT_DELAY_MS = 1000;
const SNAPSHOT_DELAY_QUESTION_MS = 5000;
const PHASES = ['lobby', 'question', 'reveal', 'leaderboard', 'ended'];
// 4.1 (T02): papéis das telas do apresentador. Sem papel (ou desconhecido) = modo simples, como na 4.0.
const ROLES = ['display', 'control', 'simple'];
const roleOf = r => (ROLES.includes(r) ? r : 'simple');
// o telão (só exibição) aceita apenas os atalhos de reserva; controle e modo simples, todas as ações
const DISPLAY_ACTIONS = new Set(['next', 'pause', 'resume']);
// N1: tempo sem guardião da cópia (com controle do notebook conectado) até o controle mostrar o aviso
const BACKUP_STALL_MS = 3000;
const BACKUP_ASK_DELAY_MS = 1000;

const shuffle = arr => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function makeCode(existing) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem O/0/I/1
  for (;;) {
    let c = '';
    for (let i = 0; i < 6; i++) c += alphabet[crypto.randomInt(alphabet.length)];
    if (!existing.has(c)) return c;
  }
}

const cleanName = n => String(n || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

class LiveSession {
  constructor(io, quiz, code, images) {
    this.io = io;
    this.images = images || new Map(); // id -> { type, buf }
    this.code = code;
    this.quizId = quiz.id;
    this.quiz = JSON.parse(JSON.stringify(quiz)); // retrato do quiz no momento do início
    // tema do quiz (4.2: todas as fases): null com o tema desligado (não expõe o logo). O telão recebe a imagem de fundo
    // e a escala; o celular, só tema, cor, cor do texto, fonte e logo (a imagem nunca vai para os 250 celulares, PC-03)
    this.brandHost = publicBranding(this.quiz.branding, 'host');
    this.brandPlayer = publicBranding(this.quiz.branding, 'player');
    this.createdAt = Date.now();
    this.participants = new Map(); // pid -> participante
    this.tokens = new Map();       // token -> pid
    this.banned = new Set();       // tokens removidos
    this._hostTimer = null;
    this.screens = new Map();      // socket.id -> { role, remote, wants, socket } das telas do apresentador
    this._seq = 0;                 // número de sequência da cópia de segurança (T09: o navegador só grava a mais nova)
    this.reset();
  }

  // h: visão completa (controle e modo simples) · d: visão do telão (sem gabarito e sem votos parciais)
  // k: quem guarda a cópia de segurança (aba dona no notebook; o controle no celular nunca entra)
  get hostRoom() { return `h:${this.code}`; }
  get displayRoom() { return `d:${this.code}`; }
  get backupRoom() { return `k:${this.code}`; }
  get playRoom() { return `p:${this.code}`; }
  get settings() { return this.quiz.settings; }
  get question() { return this.questions[this.index] || null; }

  reset() {
    this.sessionId = nanoid(12);
    this.phase = 'lobby'; // lobby | question | reveal | leaderboard | ended
    this.index = -1;
    this.locked = false;
    this.paused = false;
    this.deadline = 0;
    this.remainingMs = 0;
    this.startedAt = null;
    this.endedAt = null;
    this.report = { snapFailed: false, result: null }; // situação informada pela aba dona (T09), vale por sessionId
    clearTimeout(this._qTimer);
    this.questions = this._prepareQuestions();
    for (const p of this.participants.values()) {
      p.score = 0; p.correctCount = 0; p.correctTimeMs = 0; p.answers = {}; p.lastResult = null; p.shownRank = null; p.prevRank = null; p.shownScore = 0;
    }
  }

  // perguntas desta rodada a partir de quiz.questions, com o embaralhamento configurado no quiz
  _prepareQuestions() {
    let qs = this.quiz.questions.map(q => ({ ...q, options: q.options.map(o => ({ ...o })) }));
    if (this.settings.shuffleQuestions) qs = shuffle(qs);
    if (this.settings.shuffleOptions) qs = qs.map(q => ({ ...q, options: shuffle(q.options) }));
    return qs;
  }

  // Importação pela planilha (3.3.0, X04): só na sala de espera. Troca TODAS as perguntas (vale a última),
  // pelo mesmo preparo de reset() (PR-08). Participantes, código, sessionId, bloqueio, título, marca e configurações
  // não mudam. O público não recebe nada; o telão recebe o novo total e uma cópia de segurança imediata (X05).
  // Retorna o número de perguntas anteriores, ou null se o quiz já começou.
  importQuestions(questions) {
    if (this.phase !== 'lobby') return null;
    const previous = this.quiz.questions.length;
    this.quiz.questions = JSON.parse(JSON.stringify(questions)); // ordem da planilha (Reiniciar)
    this.questions = this._prepareQuestions();
    this.pushHost();
    this.snapshotNow();
    return previous;
  }

  // ---------------- participantes
  connectedCount() {
    let n = 0;
    for (const p of this.participants.values()) if (p.sockets.size) n++;
    return n;
  }

  join(socket, { name, token }) {
    if (token && this.banned.has(token)) return { error: 'Você foi removido desta sessão.' };
    if (token && this.tokens.has(token)) {
      const p = this.participants.get(this.tokens.get(token));
      this._attach(p, socket);
      return { ok: true, token, name: p.name };
    }
    if (this.phase === 'ended') return { error: 'Este quiz já foi encerrado.' };
    if (this.locked) return { error: 'A entrada de novos participantes foi bloqueada.' };
    if (this.participants.size >= MAX_PARTICIPANTS) return { error: 'A sala está cheia.' };
    const n = cleanName(name);
    if (n.length < 2) return { error: 'Informe um nome com pelo menos 2 caracteres.' };
    const lower = n.toLocaleLowerCase('pt-BR');
    for (const p of this.participants.values()) {
      if (p.name.toLocaleLowerCase('pt-BR') === lower) return { error: 'Esse nome já está em uso. Escolha outro.' };
    }
    const p = {
      id: nanoid(10), token: nanoid(24), name: n, joinedAt: Date.now(),
      score: 0, correctCount: 0, correctTimeMs: 0, answers: {}, lastResult: null, shownRank: null, prevRank: null, shownScore: 0, sockets: new Set(),
    };
    this.participants.set(p.id, p);
    this.tokens.set(p.token, p.id);
    this._attach(p, socket);
    this.pushHost();
    return { ok: true, token: p.token, name: p.name };
  }

  _attach(p, socket) {
    socket.data.pid = p.id;
    socket.data.code = this.code;
    socket.join(this.playRoom);
    p.sockets.add(socket.id);
    socket.emit('state', this.viewFor(p));
    this.pushHost();
  }

  detach(socket) {
    const p = this.participants.get(socket.data.pid);
    if (p) { p.sockets.delete(socket.id); this.pushHost(); }
  }

  kick(pid) {
    const p = this.participants.get(pid);
    if (!p) return;
    this.banned.add(p.token);
    this.tokens.delete(p.token);
    this.participants.delete(pid);
    for (const sid of p.sockets) {
      const s = this.io.sockets.sockets.get(sid);
      if (s) { s.emit('kicked'); s.leave(this.playRoom); s.data.pid = null; }
    }
    this.pushHost();
  }

  // ---------------- fluxo
  // Executa uma ação do apresentador. Retorna false quando o pedido foi ignorado (etapa já mudou, ação repetida
  // por outro controle) e true quando mudou algo. Ignorado não é erro (T05: "vale o primeiro comando").
  action(action, payload = {}) {
    payload = payload && typeof payload === 'object' ? payload : {};
    const from = payload.from;
    // T05: toda ação que muda a fase confere a etapa de quem pediu
    if (['next', 'closeQuestion', 'pause', 'resume', 'end', 'restart'].includes(action) && !this.isAt(from)) return false;
    switch (action) {
      case 'next': { const k = this._stepKey(); this.next(); return k !== this._stepKey(); }
      case 'closeQuestion': if (this.phase !== 'question') return false; this.closeQuestion(); return true;
      case 'pause': if (this.phase !== 'question' || this.paused) return false; this.pause(); return true;
      case 'resume': if (this.phase !== 'question' || !this.paused) return false; this.resume(); return true;
      case 'end': if (this.phase === 'ended') return false; this.end(); return true;
      case 'lock': { // valor desejado (não "inverter"): dois controles bloqueando juntos bloqueiam uma vez
        const v = !!payload.locked;
        if (this.locked === v) return false;
        this.locked = v; this.pushHost(); this.pushAll(); return true;
      }
      case 'kick': { const had = this.participants.has(String(payload.pid)); this.kick(String(payload.pid)); return had; }
      case 'restart': this.reset(); this.pushAll(); this.pushHost(); return true;
      default: return false;
    }
  }
  _stepKey() { return `${this.sessionId}|${this.phase}|${this.index}`; }

  // Trava contra comando repetido: a tela informa em que etapa estava ({ phase, index, sessionId }).
  // Se a sessão já saiu dessa etapa (dois toques rápidos, passador repetindo a tecla, dois controles abertos),
  // o pedido repetido é ignorado em vez de pular a revelação ou a classificação. O sessionId muda ao reiniciar
  // (dois "Reiniciar" juntos reiniciam uma vez). Sem "from", executa como antes (compatível com a 4.0).
  isAt(from) {
    if (!from || typeof from !== 'object') return true;
    if (from.sessionId != null && String(from.sessionId) !== this.sessionId) return false;
    if (from.phase !== this.phase) return false;
    // sala de espera e encerramento não têm pergunta na visão (índice -1 na tela): vale a fase (e o sessionId)
    return this.phase === 'lobby' || this.phase === 'ended' || Number(from.index) === this.index;
  }

  // ---------------- telas do apresentador (4.1, T02)
  // role: display | control | simple · backup: pede a cópia de segurança (aba dona do notebook)
  // remote: controle no celular (QR, T06/T07): nunca recebe a cópia, mesmo pedindo
  addScreen(socket, role, backup, remote) {
    this.removeScreen(socket, true);
    role = roleOf(role);
    remote = role === 'control' && !!remote;
    socket.join(role === 'display' ? this.displayRoom : this.hostRoom);
    this.screens.set(socket.id, { role, remote, wants: !!backup && !remote, socket });
    this.syncBackup();
    this.pushHost(); // a situação do telão (displays) mudou para os controles
    return role;
  }
  removeScreen(socket, quiet) {
    if (!this.screens.delete(socket.id)) return;
    socket.leave(this.hostRoom); socket.leave(this.displayRoom); socket.leave(this.backupRoom);
    this.syncBackup(); // o controle do notebook saiu: o telão que pediu a cópia volta a recebê-la
    if (!quiet) this.pushHost();
  }
  setBackup(socket, on) {
    const x = this.screens.get(socket.id);
    if (!x || x.remote) return;
    x.wants = !!on;
    this.syncBackup();
  }
  // Quem recebe a cópia (B3 do QA 4.1): quem pediu, menos o telão quando há um controle do notebook ou um modo
  // simples conectado (o telão só é dono da cópia quando é a única tela do apresentador no notebook; o controle no
  // celular não conta). Recalculado a cada tela que entra, sai ou muda de dono; quem passa a receber ganha a cópia já.
  syncBackup() {
    let notebookPresenter = false, holders = 0;
    for (const x of this.screens.values()) if (x.role !== 'display' && !x.remote) notebookPresenter = true;
    for (const x of this.screens.values()) {
      const should = x.wants && (x.role !== 'display' || !notebookPresenter);
      const has = x.socket.rooms.has(this.backupRoom);
      if (should && !has) { x.socket.join(this.backupRoom); x.socket.emit('host:snapshot', this.snapshot()); }
      else if (!should && has) x.socket.leave(this.backupRoom);
      if (should) holders++;
    }
    this.checkGuardian(notebookPresenter, holders);
  }
  // N1 (reconferência do QA 4.1): com um controle do notebook (ou modo simples) conectado, sempre tem de haver um
  // guardião da cópia. Ex.: no mesmo navegador, telão + controles A e B; B (dono) fecha e a trava vai para o telão,
  // que o servidor recusa. Sem guardião, o servidor pede a guarda a um controle do notebook (host:backup-needed:
  // ele toma a trava do navegador e passa a guardar). Se continuar sem guardião por BACKUP_STALL_MS, o controle mostra
  // "Cópia de segurança parada" com "Tentar de novo" (host:backup-retry pede de novo a todos).
  checkGuardian(notebookPresenter, holders, all) {
    if (!notebookPresenter || holders > 0) {
      if (this._stallSince) { this._stallSince = 0; clearTimeout(this._stallTimer); clearTimeout(this._askTimer); this.pushHost(); }
      return;
    }
    if (this._stallSince && !all) return; // já pedido; espera a resposta ou o "Tentar de novo"
    if (!this._stallSince) this._stallSince = Date.now();
    const ask = () => {
      if (!this._stallSince) return; // um guardião apareceu nesse meio-tempo
      for (const x of this.screens.values()) {
        if (x.role === 'display' || x.remote) continue;
        x.socket.emit('host:backup-needed');
        if (!all) break; // um só (o mais antigo) evita troca de trava entre várias abas
      }
    };
    // "Tentar de novo" pede já; a detecção automática espera 1 s (um controle que acabou de abrir ainda está pegando a
    // trava e pedindo a cópia: pedir antes faria a trava trocar de aba à toa)
    clearTimeout(this._askTimer);
    if (all) ask(); else { this._askTimer = setTimeout(ask, BACKUP_ASK_DELAY_MS); if (this._askTimer.unref) this._askTimer.unref(); }
    clearTimeout(this._stallTimer);
    this._stallTimer = setTimeout(() => this.pushHost(), BACKUP_STALL_MS + 50);
    if (this._stallTimer.unref) this._stallTimer.unref();
  }
  retryBackup() {
    let notebookPresenter = false, holders = 0;
    for (const x of this.screens.values()) {
      if (x.role !== 'display' && !x.remote) notebookPresenter = true;
      if (x.socket.rooms.has(this.backupRoom)) holders++;
    }
    this._stallSince = 0;
    this.checkGuardian(notebookPresenter, holders, true);
  }
  backupStalled() { return !!this._stallSince && this.phase !== 'ended' && Date.now() - this._stallSince >= BACKUP_STALL_MS; }
  holdsBackup(socket) { return !!socket.rooms && socket.rooms.has(this.backupRoom); }
  roleFor(socket) { const x = this.screens.get(socket.id); return x ? x.role : null; }
  // situação "cópia/resultado" (T09): controle e modo simples informam; o telão só quando é o dono da cópia (B3)
  canReport(socket) {
    const role = this.roleFor(socket);
    return !!role && (role !== 'display' || this.holdsBackup(socket));
  }
  canDo(role, action, payload) {
    if (role !== 'display') return true;
    if (!DISPLAY_ACTIONS.has(action)) return false;
    // reserva do telão: avançar só com a etapa informada e nunca encerra a pergunta (o teclado não encerra, PT-06).
    // Pedido para uma etapa que já passou (o controle avançou primeiro) não é recusado: segue e volta "ignorado" (B1).
    if (action === 'next') {
      const from = payload && payload.from;
      if (!from || typeof from !== 'object') return false;
      return !(this.phase === 'question' && this.isAt(from));
    }
    return true;
  }
  // telões conectados (o modo simples também é palco)
  displaysCount() { let n = 0; for (const x of this.screens.values()) if (x.role !== 'control') n++; return n; }
  // situação informada pela aba dona (cópia gravada? resultado salvo?), para o controle mostrar (T09)
  setReport(r) {
    if (!r || typeof r !== 'object') return;
    if (r.sessionId != null && String(r.sessionId) !== this.sessionId) return;
    if (typeof r.snapFailed === 'boolean') this.report.snapFailed = r.snapFailed;
    if (['saved', 'failed'].includes(r.result)) this.report.result = r.result;
    this.pushHost();
  }

  next() {
    if (this.phase === 'lobby') {
      if (!this.questions.length) return; // sala aberta sem perguntas (D4): "Iniciar" é ignorado, sem erro
      this.startedAt = Date.now();
      return this.openQuestion(0);
    }
    if (this.phase === 'question') return this.closeQuestion();
    const last = this.index >= this.questions.length - 1;
    if (this.phase === 'reveal') {
      if (this.showsRankingAfter(this.index)) {
        this.phase = 'leaderboard';
        this.markShownRanks();
        this.pushAll(); this.pushHost();
        return;
      }
      return last ? this.end() : this.openQuestion(this.index + 1);
    }
    if (this.phase === 'leaderboard') return last ? this.end() : this.openQuestion(this.index + 1);
  }

  // classificação parcial: modo "durante", pergunta marcada e nunca depois da última (vai direto ao pódio)
  showsRankingAfter(i) {
    const q = this.questions[i];
    return this.settings.rankingMode === 'during' && !!q && q.showRanking !== false && i < this.questions.length - 1;
  }

  openQuestion(i) {
    this.index = i;
    this.phase = 'question';
    this.paused = false;
    const ms = this.question.timeLimit * 1000;
    this.deadline = Date.now() + ms;
    clearTimeout(this._qTimer);
    this._qTimer = setTimeout(() => this.closeQuestion(), ms + ANSWER_GRACE_MS);
    this.pushAll(); this.pushHost();
  }

  pause() {
    if (this.phase !== 'question' || this.paused) return;
    this.paused = true;
    this.remainingMs = Math.max(0, this.deadline - Date.now());
    clearTimeout(this._qTimer);
    this.pushAll(); this.pushHost();
  }

  resume() {
    if (this.phase !== 'question' || !this.paused) return;
    this.paused = false;
    this.deadline = Date.now() + this.remainingMs;
    this._qTimer = setTimeout(() => this.closeQuestion(), this.remainingMs + ANSWER_GRACE_MS);
    this.pushAll(); this.pushHost();
  }

  // trocas = quantas vezes o participante trocou a seleção antes de confirmar (métrica da 3.0.0, H26).
  // Valor vindo do celular: só inteiro de 0 a 100 conta; qualquer outro vale como "sem troca" e a resposta segue aceita.
  answer(socket, optionIds, trocas) {
    const p = this.participants.get(socket.data.pid);
    if (!p) return { error: 'Participante não encontrado.' };
    if (this.phase !== 'question') return { error: 'O tempo desta pergunta acabou.' };
    if (this.paused) return { error: 'O quiz está pausado.' };
    const q = this.question;
    if (p.answers[q.id]) return { error: 'Você já respondeu esta pergunta.' };
    const now = Date.now();
    if (now > this.deadline + ANSWER_GRACE_MS) return { error: 'O tempo desta pergunta acabou.' };
    const valid = new Set(q.options.map(o => o.id));
    const ids = [...new Set((Array.isArray(optionIds) ? optionIds : []).map(String))].filter(id => valid.has(id));
    if (!ids.length) return { error: 'Selecione uma alternativa.' };
    if (!q.multiple && ids.length > 1) return { error: 'Selecione apenas uma alternativa.' };
    const elapsed = Math.min(q.timeLimit * 1000, Math.max(0, q.timeLimit * 1000 - (this.deadline - now)));
    const r = scoreAnswer(q, ids, elapsed, this.settings.speedScoring);
    p.answers[q.id] = { ids, elapsedMs: elapsed, correct: r.correct, points: r.points };
    if (Number.isInteger(trocas) && trocas > 0 && trocas <= 100) p.answers[q.id].changed = true;
    // outras abas do mesmo participante também ficam sabendo
    for (const sid of p.sockets) if (sid !== socket.id) this.io.to(sid).emit('state', this.viewFor(p));
    this.pushHost();
    // todos os conectados responderam → encerra a pergunta automaticamente
    if (this.answeredCount() >= this.connectedCount()) setTimeout(() => {
      if (this.phase === 'question' && this.question === q && this.answeredCount() >= this.connectedCount()) this.closeQuestion();
    }, 800);
    return { ok: true };
  }

  answeredCount() {
    const q = this.question;
    if (!q) return 0;
    let n = 0;
    for (const p of this.participants.values()) if (p.answers[q.id]) n++;
    return n;
  }

  closeQuestion() {
    if (this.phase !== 'question') return;
    clearTimeout(this._qTimer);
    this.paused = false;
    const q = this.question;
    for (const p of this.participants.values()) {
      const a = p.answers[q.id];
      if (a) {
        p.score += a.points;
        if (a.correct) { p.correctCount++; p.correctTimeMs += a.elapsedMs; }
      }
      p.lastResult = a ? { answered: true, correct: a.correct, points: a.points } : { answered: false, correct: false, points: 0 };
    }
    this.phase = 'reveal';
    this.pushAll(); this.pushHost();
  }

  end() {
    if (this.phase === 'ended') return;
    if (this.phase === 'question') this.closeQuestion();
    clearTimeout(this._qTimer);
    this.phase = 'ended';
    this.endedAt = Date.now();
    this.pushAll(); this.pushHost();
    // métrica mínima de uso (sem nomes, textos, tokens nem IPs), para o log da hospedagem
    console.log(JSON.stringify(this.metrics()));
  }

  metrics() {
    let respostas = 0, respostasComTroca = 0;
    for (const p of this.participants.values()) {
      for (const a of Object.values(p.answers)) { respostas++; if (a.changed) respostasComTroca++; }
    }
    const b = this.brandHost;
    return {
      metrica: 'sessao_encerrada', data: new Date(this.endedAt || Date.now()).toISOString(),
      perguntas: this.questions.length, perguntasRealizadas: this.index + 1, participantes: this.participants.size,
      marca: !!b, marcaImagem: !!(b && b.bgImage), marcaFonte: b ? b.font : null, respostas, respostasComTroca,
    };
  }

  // até quando a sessão fica no servidor (se ele não reiniciar antes)
  expiresAt() {
    return Math.min(this.endedAt ? this.endedAt + ENDED_TTL_MS : Infinity, this.createdAt + MAX_AGE_MS);
  }

  // ---------------- visões
  ranking() { return rank([...this.participants.values()]); }

  // C05 (DC-05): a classificação parcial vai ser mostrada agora. A posição anterior de cada participante passa a ser a
  // da última classificação mostrada a ele; quem entrou depois dela (ou na primeira) fica sem variação.
  markShownRanks() {
    for (const { p, rank: r } of this.ranking()) { p.prevRank = p.shownRank == null ? null : p.shownRank; p.shownRank = r; p.shownScore = p.score; }
  }

  // C05: posição de cada um e "próximo lugar" (pontuação estritamente maior), calculados UMA vez por envio (pushAll),
  // não uma vez por participante. ranked = this.ranking() (ordem decrescente de pontos; empates com a mesma posição).
  rankInfo(ranked) {
    const byId = new Map(), next = new Map(), ties = new Map();
    let above = null; // grupo de pontuação imediatamente acima: { score, rank }
    for (let i = 0; i < ranked.length; i++) {
      const { p, rank: r } = ranked[i];
      if (i > 0 && ranked[i - 1].p.score !== p.score) above = { score: ranked[i - 1].p.score, rank: ranked[i - 1].rank };
      if (!next.has(p.score)) next.set(p.score, above);
      ties.set(r, (ties.get(r) || 0) + 1);
      byId.set(p.id, r);
    }
    return { byId, next, ties, of: ranked.length };
  }

  leaderboard(limitOverride) {
    const size = limitOverride ?? this.settings.rankingSize;
    const list = this.ranking();
    return (size ? list.slice(0, size) : list).map(({ p, rank }) => ({ rank, name: p.name, score: p.score }));
  }

  // Pergunta sem o gabarito. C03: com "Mostrar pergunta e alternativas no celular" desligada, o celular ('player') não
  // recebe o texto, a imagem nem o texto das alternativas (só id, ordem e tipo); telão e controle recebem tudo.
  publicQuestion(target = 'player') {
    const q = this.question;
    if (!q) return null;
    const remainingMs = this.paused ? this.remainingMs : Math.max(0, this.deadline - Date.now());
    if (target === 'player' && this.settings.showQuestionOnPhone === false) {
      return {
        index: this.index, total: this.questions.length, lettersOnly: true,
        multiple: q.multiple, timeLimit: q.timeLimit, points: q.points,
        options: q.options.map(o => ({ id: o.id })), remainingMs,
      };
    }
    return {
      index: this.index, total: this.questions.length, text: q.text, image: q.image,
      multiple: q.multiple, timeLimit: q.timeLimit, points: q.points,
      options: q.options.map(o => ({ id: o.id, text: o.text })), remainingMs,
    };
  }

  revealInfo() {
    const q = this.question;
    const counts = Object.fromEntries(q.options.map(o => [o.id, 0]));
    let answered = 0, correct = 0;
    for (const p of this.participants.values()) {
      const a = p.answers[q.id];
      if (!a) continue;
      answered++; if (a.correct) correct++;
      for (const id of a.ids) counts[id]++;
    }
    return {
      counts, answered, correct,
      correctIds: this.settings.showCorrectAnswer ? q.options.filter(o => o.correct).map(o => o.id) : null,
    };
  }

  canSeeRanking() {
    const m = this.settings.rankingMode;
    return (m === 'during' && (this.phase === 'leaderboard' || this.phase === 'ended')) || (m === 'end' && this.phase === 'ended');
  }

  // 4.2 (C01): o tema vai em todas as fases (a 3.1 mandava só na sala de espera). Nunca leva gabarito nem participantes.
  brandFor(target) {
    return target === 'host' ? this.brandHost : this.brandPlayer;
  }

  baseView(target = 'player') {
    return {
      code: this.code,
      phase: this.phase,
      paused: this.paused,
      locked: this.locked,
      serverNow: Date.now(),
      quiz: {
        title: this.quiz.title, description: this.quiz.description, coverImage: this.quiz.coverImage,
        openingMessage: this.quiz.openingMessage,
        closingMessage: this.phase === 'ended' ? this.quiz.closingMessage : '',
        total: this.questions.length,
        branding: this.brandFor(target),
      },
      question: this.phase === 'lobby' || this.phase === 'ended' ? null : this.publicQuestion(target),
      // o celular só precisa saber qual é a correta (e só com "Mostrar a resposta correta"): sem contagem de votos
      reveal: this.phase === 'reveal' || this.phase === 'leaderboard' ? (target === 'player' ? this.playerReveal() : this.revealInfo()) : null,
    };
  }

  playerReveal() {
    const q = this.question;
    return { correctIds: this.settings.showCorrectAnswer ? q.options.filter(o => o.correct).map(o => o.id) : null };
  }

  // Estado de UM participante: só dados dele (PC-09). Sem lista de classificação nem dados de outras pessoas (C05).
  viewFor(p, base = this.baseView(), info = null) {
    const q = this.question;
    const st = this.settings;
    const v = { ...base, me: { name: p.name } };
    if (q && p.answers[q.id] && this.phase === 'question') v.myAnswer = p.answers[q.id].ids;
    if (this.phase === 'reveal' || this.phase === 'leaderboard') {
      const a = q && p.answers[q.id];
      v.myAnswer = a ? a.ids : [];
      v.result = {
        answered: !!a,
        correct: st.showCorrectAnswer ? !!(a && a.correct) : null,
        // QA 4.2 M3 (decisão do PM): sem "Mostrar a resposta correta", os pontos da pergunta revelariam o acerto
        points: st.showPersonalScore && st.showCorrectAnswer ? (a ? a.points : 0) : null,
      };
    }
    // DC-06: com "Mostrar pontuação individual" desligada, os pontos nunca vão ao celular (nem com o ranking visível)
    const scores = st.showPersonalScore;
    // M3: sem "Mostrar a resposta correta", o total só muda no celular na classificação e no fim (aceito pelo PM); nas
    // outras fases vai o total da última classificação mostrada, que não diz nada sobre as respostas seguintes
    const hideTotal = !st.showCorrectAnswer && this.phase !== 'leaderboard' && this.phase !== 'ended';
    if (scores && this.phase !== 'lobby') v.me.score = hideTotal ? (p.shownScore || 0) : p.score;
    if (this.canSeeRanking()) {
      info = info || this.rankInfo(this.ranking());
      const r = info.byId.get(p.id);
      if (r != null) {
        v.me.rank = r;
        v.me.of = info.of;
        if (info.ties.get(r) > 1) v.me.tied = true;
        if (this.phase === 'leaderboard' && p.prevRank != null) v.me.prevRank = p.prevRank;
        const up = info.next.get(p.score);
        if (scores && up) v.me.next = { rank: up.rank, gap: up.score - p.score };
      }
    }
    // C06: resumo final. Acertos só com "Mostrar a resposta correta" ligada (DC-08): o número revelaria o gabarito
    if (this.phase === 'ended' && st.showCorrectAnswer) {
      const played = Math.min(this.questions.length, this.index + 1);
      if (played > 0) { v.me.correct = p.correctCount; v.me.played = played; }
    }
    return v;
  }

  pushAll() {
    const base = this.baseView();
    const info = this.canSeeRanking() ? this.rankInfo(this.ranking()) : null;
    for (const p of this.participants.values()) {
      if (!p.sockets.size) continue;
      const v = this.viewFor(p, base, info);
      for (const sid of p.sockets) this.io.to(sid).emit('state', v);
    }
  }

  // votos por alternativa até agora (só para o controle; o telão nunca recebe durante a pergunta)
  liveCounts() {
    const q = this.question;
    const counts = Object.fromEntries(q.options.map(o => [o.id, 0]));
    for (const p of this.participants.values()) {
      const a = p.answers[q.id];
      if (a) for (const id of a.ids) if (id in counts) counts[id]++;
    }
    return counts;
  }

  // Visão do controle e do modo simples (a mesma da 4.0, mais votos parciais, telões conectados e situação da cópia)
  hostView() {
    const base = this.baseView('host');
    const q = this.question;
    if (q && base.question && this.phase !== 'lobby' && this.phase !== 'ended') {
      // o apresentador sempre vê o gabarito no painel; o telão respeita a configuração
      base.question.correctIds = q.options.filter(o => o.correct).map(o => o.id);
      base.question.rankingNext = this.showsRankingAfter(this.index);
    }
    return {
      ...base,
      settings: this.settings,
      sessionId: this.sessionId,
      startedAt: this.startedAt,
      participants: [...this.participants.values()]
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .map(p => ({ id: p.id, name: p.name, connected: p.sockets.size > 0, score: p.score, answered: !!(q && p.answers[q.id]) })),
      connected: this.connectedCount(),
      total: this.participants.size,
      answered: this.answeredCount(),
      leaderboard: this.phase === 'leaderboard' || this.phase === 'ended' ? this.leaderboard() : null,
      fullRanking: this.leaderboard(0),
      maxParticipants: MAX_PARTICIPANTS,
      liveCounts: this.phase === 'question' && q ? this.liveCounts() : null,
      displays: this.displaysCount(),
      expiresAt: this.expiresAt(),
      backup: { holders: this.roomSize(this.backupRoom), snapFailed: this.report.snapFailed, result: this.report.result, stalled: this.backupStalled() },
    };
  }

  // Visão do telão (T02): só o que o palco desenha. Durante a pergunta, sem gabarito (correctIds) e sem votos
  // parciais; na revelação, as contagens finais e a correta seguem "Mostrar a resposta correta", como na 4.0.
  displayView() {
    const base = this.baseView('host');
    const lobby = this.phase === 'lobby';
    return {
      ...base,
      settings: { rankingMode: this.settings.rankingMode },
      sessionId: this.sessionId,
      startedAt: this.startedAt,
      // nomes só na sala de espera (o palco não lista participantes nas outras fases)
      participants: lobby ? [...this.participants.values()].sort((a, b) => a.joinedAt - b.joinedAt)
        .map(p => ({ id: p.id, name: p.name, connected: p.sockets.size > 0 })) : [],
      connected: this.connectedCount(),
      total: this.participants.size,
      answered: this.answeredCount(),
      leaderboard: this.phase === 'leaderboard' || this.phase === 'ended' ? this.leaderboard() : null,
    };
  }
  viewForRole(role) { return role === 'display' ? this.displayView() : this.hostView(); }

  roomSize(room) {
    const r = this.io.sockets && this.io.sockets.adapter && this.io.sockets.adapter.rooms.get(room);
    return r ? r.size : 0;
  }

  pushHost() {
    this.scheduleSnapshot();
    if (this._hostTimer) return;
    this._hostTimer = setTimeout(() => {
      this._hostTimer = null;
      this.io.to(this.hostRoom).emit('host:state', this.hostView());
      if (this.roomSize(this.displayRoom)) this.io.to(this.displayRoom).emit('host:state', this.displayView());
    }, HOST_THROTTLE_MS);
  }

  // ---------------- cópia de segurança para o telão (snapshot)
  scheduleSnapshot() {
    const delay = this.phase === 'question' ? SNAPSHOT_DELAY_QUESTION_MS : SNAPSHOT_DELAY_MS;
    const due = Date.now() + delay;
    if (this._snapTimer && this._snapDue <= due) return; // já há uma cópia agendada para antes
    clearTimeout(this._snapTimer);
    this._snapDue = due;
    this._snapTimer = setTimeout(() => {
      this._snapTimer = null;
      if (this.roomSize(this.backupRoom)) this.io.to(this.backupRoom).emit('host:snapshot', this.snapshot());
    }, delay);
    if (this._snapTimer.unref) this._snapTimer.unref();
  }

  // cópia enviada já (ex.: logo após importar perguntas), sem esperar o próximo agendamento
  snapshotNow() {
    clearTimeout(this._snapTimer);
    this._snapTimer = null;
    if (this.roomSize(this.backupRoom)) this.io.to(this.backupRoom).emit('host:snapshot', this.snapshot());
  }

  // Estado completo da sessão (inclui gabarito e tokens dos participantes: vai só para a aba dona autenticada).
  // As imagens não entram: a aba dona as recupera do quiz salvo no navegador ao restaurar.
  // seq (T09): cresce sempre, inclusive depois de uma restauração (continua da cópia e acompanha o relógio);
  // o navegador só grava uma cópia com seq maior que a guardada.
  snapshot() {
    this._seq = Math.max(this._seq + 1, Date.now());
    return {
      v: 1,
      seq: this._seq,
      code: this.code,
      sessionId: this.sessionId,
      quizId: this.quizId,
      createdAt: this.createdAt,
      quiz: { ...this.quiz, questions: this.questions }, // perguntas na ordem desta sessão
      phase: this.phase,
      index: this.index,
      locked: this.locked,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      banned: [...this.banned],
      participants: [...this.participants.values()].map(p => ({
        id: p.id, token: p.token, name: p.name, joinedAt: p.joinedAt,
        score: p.score, correctCount: p.correctCount, correctTimeMs: p.correctTimeMs,
        answers: p.answers, lastResult: p.lastResult,
        shownRank: p.shownRank, prevRank: p.prevRank, shownScore: p.shownScore || 0, // C05 e M3: sobrevivem ao reinício
      })),
    };
  }

  // Aplica uma cópia já validada por sanitizeSnapshot (usado só na restauração).
  applySnapshot(d) {
    clearTimeout(this._qTimer);
    this._seq = Math.max(this._seq, d.seq || 0);
    this.sessionId = d.sessionId;
    this.createdAt = d.createdAt;
    this.questions = this.quiz.questions.map(q => ({ ...q, options: q.options.map(o => ({ ...o })) }));
    this.phase = d.phase;
    this.index = d.index;
    this.locked = d.locked;
    this.startedAt = d.startedAt;
    this.endedAt = d.endedAt;
    this.paused = false;
    this.remainingMs = 0;
    this.deadline = 0;
    if (this.phase === 'question') {
      // pergunta em andamento: volta PAUSADA e com o tempo cheio; o apresentador retoma quando o público reconectar
      this.paused = true;
      this.remainingMs = this.question.timeLimit * 1000;
      this.deadline = Date.now() + this.remainingMs;
    }
    this.banned = new Set(d.banned);
    this.participants.clear();
    this.tokens.clear();
    for (const p of d.participants) {
      this.participants.set(p.id, { ...p, sockets: new Set() });
      this.tokens.set(p.token, p.id);
    }
  }

  // ---------------- resultado para exportação
  toResult() {
    const ranked = this.ranking();
    return {
      sessionId: this.sessionId,
      code: this.code,
      quizId: this.quizId,
      quizTitle: this.quiz.title,
      speedScoring: this.settings.speedScoring,
      startedAt: this.startedAt ? new Date(this.startedAt).toISOString() : null,
      endedAt: this.endedAt ? new Date(this.endedAt).toISOString() : null,
      questions: this.questions.map(q => ({
        id: q.id, text: q.text, points: q.points, timeLimit: q.timeLimit, multiple: q.multiple,
        options: q.options.map(o => ({ id: o.id, text: o.text, correct: o.correct })),
      })),
      participants: ranked.map(({ p, rank }) => ({
        rank, name: p.name, score: p.score, correctCount: p.correctCount,
        joinedAt: new Date(p.joinedAt).toISOString(),
        answers: Object.fromEntries(Object.entries(p.answers).map(([qid, a]) => [qid, { ...a }])),
      })),
    };
  }
}

// Separa as imagens embutidas (data URL) do quiz e as serve por URL curta,
// para não enviar a imagem inteira pelo WebSocket a cada participante.
function extractImages(quiz, code) {
  const images = new Map();
  const take = url => {
    const m = typeof url === 'string' && url.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (!m) return url && url.startsWith('/img/') ? null : url;
    const id = nanoid(10);
    images.set(id, { type: m[1], buf: Buffer.from(m[2], 'base64') });
    return `/img/${code}/${id}`;
  };
  const q = JSON.parse(JSON.stringify(quiz));
  q.coverImage = take(q.coverImage);
  q.questions.forEach(x => { x.image = take(x.image); });
  // logo e imagem de fundo do tema: com o tema desligado nem são separados nem servidos (PD-13); a imagem de fundo
  // só existe em "Minha cor" (os temas prontos são de cor sólida, C02)
  if (q.branding) {
    q.branding.logo = q.branding.enabled ? take(q.branding.logo) || null : null;
    if (!q.branding.logo) { q.branding.logoLum = null; q.branding.logoOpaque = false; }
    const custom = !q.branding.theme || q.branding.theme === 'custom';
    q.branding.bgImage = q.branding.enabled && custom ? take(q.branding.bgImage) || null : null;
    if (!q.branding.bgImage) { q.branding.bgImageLum = null; q.branding.overlay = 0; }
  }
  return { quiz: q, images };
}

// Valida e limpa uma cópia de segurança enviada pelo telão. Lança Error (com .status) se for inválida.
const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
function sanitizeSnapshot(snap) {
  const bad = msg => Object.assign(new Error(msg), { status: 400 });
  if (!snap || typeof snap !== 'object' || snap.v !== 1) throw bad('Cópia da sessão inválida ou de versão desconhecida.');
  const code = String(snap.code || '').toUpperCase();
  if (!CODE_RE.test(code)) throw bad('Cópia da sessão inválida (código da sala).');
  const shortStr = (v, max) => (typeof v === 'string' && v && v.length <= max ? v : null);
  const num = (v, max) => (Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0);
  const time = v => (Number.isFinite(v) && v > 0 ? v : null);
  const rankOrNull = v => (Number.isInteger(v) && v >= 1 && v <= MAX_PARTICIPANTS ? v : null);

  const quiz = normalizeQuiz(snap.quiz && typeof snap.quiz === 'object' ? snap.quiz : {}, {
    id: shortStr(snap.quizId, 40) || nanoid(10), createdAt: new Date().toISOString(),
  });
  let phase = PHASES.includes(snap.phase) ? snap.phase : 'lobby';
  // 0 perguntas só vale na sala de espera (sala aberta antes da importação, 3.3.0); a decisão usa a fase ORIGINAL da cópia
  if ((!quiz.questions.length && phase !== 'lobby') || quiz.questions.some(q => q.options.length < 2)) throw bad('Cópia da sessão inválida (perguntas).');
  const qById = new Map(quiz.questions.map(q => [q.id, q]));

  let index = Number.isInteger(snap.index) ? snap.index : -1;
  if ((phase === 'question' || phase === 'reveal' || phase === 'leaderboard') && (index < 0 || index >= quiz.questions.length)) phase = 'lobby';
  if (phase === 'lobby') index = -1;
  if (phase === 'ended') index = Math.min(Math.max(index, -1), quiz.questions.length - 1);

  const participants = [];
  const ids = new Set(), tokens = new Set(), names = new Set();
  for (const p of (Array.isArray(snap.participants) ? snap.participants : []).slice(0, MAX_PARTICIPANTS)) {
    if (!p || typeof p !== 'object') continue;
    const id = shortStr(p.id, 40), token = shortStr(p.token, 64), name = cleanName(p.name);
    const lower = name.toLocaleLowerCase('pt-BR');
    if (!id || !token || name.length < 2 || ids.has(id) || tokens.has(token) || names.has(lower)) continue;
    ids.add(id); tokens.add(token); names.add(lower);
    const answers = {};
    if (p.answers && typeof p.answers === 'object') {
      for (const [qid, a] of Object.entries(p.answers)) {
        const q = qById.get(qid);
        if (!q || !a || typeof a !== 'object') continue;
        const valid = new Set(q.options.map(o => o.id));
        const chosen = [...new Set((Array.isArray(a.ids) ? a.ids : []).map(String))].filter(x => valid.has(x));
        if (!chosen.length) continue;
        answers[qid] = { ids: chosen, elapsedMs: num(a.elapsedMs, q.timeLimit * 1000), correct: !!a.correct, points: Math.round(num(a.points, q.points)) };
        if (a.changed === true) answers[qid].changed = true; // métrica de troca de seleção (H26)
      }
    }
    const lr = p.lastResult && typeof p.lastResult === 'object' ? p.lastResult : null;
    participants.push({
      id, token, name, joinedAt: time(p.joinedAt) || Date.now(),
      score: Math.round(num(p.score, 1e9)), correctCount: Math.round(num(p.correctCount, 1e4)), correctTimeMs: num(p.correctTimeMs, 1e10),
      answers, lastResult: lr ? { answered: !!lr.answered, correct: !!lr.correct, points: Math.round(num(lr.points, 1e5)) } : null,
      // C05: posição anterior (cópia da 4.1 não tem: fica sem variação na próxima classificação, sem erro)
      shownRank: rankOrNull(p.shownRank), prevRank: rankOrNull(p.prevRank), // cópia sem shownScore (4.1): o total atual
      shownScore: Math.round(num(Number.isFinite(p.shownScore) ? p.shownScore : p.score, 1e9)),
    });
  }

  const startedAt = phase === 'lobby' ? time(snap.startedAt) : (time(snap.startedAt) || Date.now());
  return {
    code, quiz, phase, index, participants,
    seq: Number.isSafeInteger(snap.seq) && snap.seq > 0 ? snap.seq : 0,
    sessionId: shortStr(snap.sessionId, 40) || nanoid(12),
    createdAt: Math.min(time(snap.createdAt) || Date.now(), Date.now()),
    locked: !!snap.locked,
    startedAt,
    endedAt: phase === 'ended' ? (time(snap.endedAt) || Date.now()) : null,
    banned: (Array.isArray(snap.banned) ? snap.banned : []).filter(t => shortStr(t, 64)).slice(0, 1000),
  };
}

class SessionManager {
  constructor(io) {
    this.io = io;
    this.sessions = new Map();
    // remove sessões antigas (encerradas há 6h ou criadas há 24h)
    setInterval(() => {
      const now = Date.now();
      for (const [code, s] of this.sessions) {
        if (now > s.expiresAt()) this.sessions.delete(code);
      }
    }, 10 * 60e3).unref();
  }
  // Recria uma sessão a partir da cópia guardada pelo telão (após reinício do servidor).
  // Mantém código da sala, participantes (com seus tokens de reconexão), pontuações e pergunta atual.
  restore(snap) {
    // 5.0: cópia de um evento do Hirozilla (roteiro com slides e dinâmicas)
    if (snap && typeof snap === 'object' && snap.kind === 'event') return require('./event').restoreEvent(this, snap);
    const d = sanitizeSnapshot(snap);
    const cur = this.sessions.get(d.code);
    if (cur) {
      if (cur.sessionId === d.sessionId) return { session: cur, restored: false }; // já restaurada (ex.: outra aba)
      throw Object.assign(new Error('Já existe outra sessão ativa com esse código.'), { status: 409 });
    }
    if (Date.now() - d.createdAt > MAX_AGE_MS) throw Object.assign(new Error('Esta sessão tem mais de 24 horas e não pode ser restaurada.'), { status: 410 });
    const { quiz, images } = extractImages(d.quiz, d.code);
    const s = new LiveSession(this.io, quiz, d.code, images);
    s.applySnapshot(d);
    this.sessions.set(d.code, s);
    return { session: s, restored: true };
  }
  create(quiz) {
    const code = makeCode(this.sessions);
    const { quiz: q, images } = extractImages(quiz, code);
    const s = new LiveSession(this.io, q, code, images);
    this.sessions.set(code, s);
    return s;
  }
  // 5.0: sala de um evento do Hirozilla (roteiro já normalizado por event.js)
  createEvent(ev) {
    const code = makeCode(this.sessions);
    const s = require('./event').createEventSession(this.io, ev, code);
    this.sessions.set(code, s);
    return s;
  }
  get(code) { return this.sessions.get(String(code || '').toUpperCase()) || null; }
  // 5.4: excluir a sala pelo painel (ex.: sala de teste aberta por engano). Avisa todas as telas e tira todo mundo.
  remove(code) {
    const s = this.get(code);
    if (!s) return false;
    for (const t of ['_qTimer', '_askTimer', '_stallTimer', '_hostTimer', '_snapTimer', '_raceEnd', '_spinTimer']) clearTimeout(s[t]);
    clearInterval(s._raceTick);
    this.sessions.delete(s.code);
    for (const room of [s.playRoom, s.hostRoom, s.displayRoom, s.backupRoom]) {
      this.io.to(room).emit('session:closed');
      this.io.socketsLeave(room);
    }
    return true;
  }
  list() { return [...this.sessions.values()]; }
}

module.exports = { SessionManager, LiveSession, MAX_PARTICIPANTS, sanitizeSnapshot, ENDED_TTL_MS, MAX_AGE_MS, roleOf, extractImages, cleanName, PHASES };
