'use strict';
// Hirozilla 5.0: sala de um EVENTO. O evento é uma lista ordenada de etapas (slide, opinião, quiz, roleta) conduzida por
// um botão "Avançar". O participante entra uma vez e a tela dele muda a cada etapa.
// O motor do quiz é o do KaHiro (session.js): EventSession herda LiveSession e roda cada etapa de quiz com ele.
// Slides nunca passam pelo servidor: daqui só sai o tipo e o título da etapa (o telão roda no navegador do apresentador).
const crypto = require('crypto');
const { nanoid } = require('nanoid');
const { LiveSession, sanitizeSnapshot, extractImages, MAX_PARTICIPANTS, MAX_AGE_MS, cleanName } = require('./session');
const { normalizeQuiz, dropBlankQuestions, validateForLive } = require('./quiz');
const { rank } = require('./scoring');

const STEP_TYPES = ['slide', 'opinion', 'cloud', 'quiz', 'wheel', 'break'];
const SLIDE_KINDS = ['capa', 'texto', 'imagem', 'video'];
const MAX_STEPS = 200;
const WHEEL_SOURCES = ['sala', 'lista', 'brindes'];
const MAX_LIST = 1000;      // nomes ou brindes por roleta
const SPIN_MS = 5000;       // duração da animação da roleta (o resultado já está sorteado antes)
const MAX_WINNERS = 1000;
const WHEEL_LABELS = 60;    // até quantos nomes o telão recebe (acima disso a roleta mostra só as cores)
const QUIZ_PHASES = new Set(['question', 'reveal', 'leaderboard', 'podium']);
const EVENT_PHASES = ['lobby', 'slide', 'opinion', 'cloud', 'wheel', 'break', 'question', 'reveal', 'leaderboard', 'podium', 'ended'];

// 5.4: brinde de cada lugar da corrida (1º, 2º, 3º); vazio = sem brinde naquele lugar
const racePrizes = a => [0, 1, 2].map(k => str(Array.isArray(a) ? a[k] : '', 80));
const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
const id = v => (typeof v === 'string' && /^[\w-]{1,24}$/.test(v) ? v : nanoid(10));

// Etapa vinda do navegador do apresentador. Slide: só tipo, formato e título (o conteúdo fica no navegador).
function normalizeStep(s) {
  s = s && typeof s === 'object' ? s : {};
  const type = STEP_TYPES.includes(s.type) ? s.type : null;
  if (!type) return null;
  const base = { id: id(s.id), type, title: str(s.title, 200) };
  if (type === 'slide') return { ...base, title: str(s.title, 120), kind: SLIDE_KINDS.includes(s.kind) ? s.kind : 'texto' };
  if (type === 'quiz') {
    const q = dropBlankQuestions(normalizeQuiz(s.quiz && typeof s.quiz === 'object' ? s.quiz : {}, null));
    q.branding = null; // no evento o quiz usa as cores do Hirozilla (o tema do KaHiro vale só no quiz avulso)
    if (!q.title) q.title = base.title || 'Quiz';
    return { ...base, title: base.title || q.title, quizRef: str(s.quizRef, 40), quiz: q };
  }
  if (type === 'opinion') {
    const mode = ['sn', 'custom'].includes(s.mode) ? s.mode : 'cd';
    return { ...base, mode, ...(mode === 'custom' ? { opts: customOptions(s.opts) } : {}), doubt: !!s.doubt, live: s.live !== false };
  }
  if (type === 'break') { const m = Math.round(Number(s.min)); return { ...base, title: base.title || 'Intervalo', min: m >= 1 && m <= 120 ? m : 15, race: s.race !== false, build: BUILD_SECS.includes(Number(s.build)) ? Number(s.build) : 90, cheer: str(s.cheer, 80), prizes: racePrizes(s.prizes) }; }
  if (type === 'cloud') return { ...base, max: [1, 2, 3].includes(Number(s.max)) ? Number(s.max) : 3, mod: s.mod !== false };
  if (type === 'wheel') return { ...base, source: WHEEL_SOURCES.includes(s.source) ? s.source : 'sala', names: listOf(s.names), prizes: listOf(s.prizes), queue: listOf(s.queue) };
  return base;
}

// Lista da roleta: um item por linha (texto) ou array; sem vazios; até MAX_LIST itens de até 80 caracteres
function listOf(v) {
  const arr = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/\r?\n/) : [];
  return arr.slice(0, MAX_LIST * 2).map(x => str(x, 80)).filter(Boolean).slice(0, MAX_LIST);
}
const norm = n => str(n, 80).toLocaleLowerCase('pt-BR');

// Opções da opinião (as mesmas do navegador: hz.js opinionOptions). "custom": 2 a 6 opções escritas pelo apresentador
const DOUBT = 'Em dúvida';
function customOptions(v) {
  const seen = new Set();
  return (Array.isArray(v) ? v : String(v == null ? '' : v).split('\n')).map(x => String(x).replace(/\s+/g, ' ').trim().slice(0, 60))
    .filter(x => x && !seen.has(x.toLocaleLowerCase('pt-BR')) && seen.add(x.toLocaleLowerCase('pt-BR'))).slice(0, 6);
}
const opinionOptions = s => {
  const base = s.mode === 'custom' ? customOptions(s.opts) : s.mode === 'sn' ? ['Sim', 'Não'] : ['Concordo', 'Discordo'];
  return [...base, ...(s.doubt && !base.includes(DOUBT) ? [DOUBT] : [])];
};

// visual do período (5.1): muda as cores do lago e libera o acessório da época
const SEASONS = ['padrao', 'natal', 'carnaval', 'junina', 'hallo'];

function normalizeEvent(input) {
  input = input && typeof input === 'object' ? input : {};
  const steps = (Array.isArray(input.steps) ? input.steps : []).slice(0, MAX_STEPS).map(normalizeStep).filter(Boolean);
  const seen = new Set();
  for (const s of steps) { while (seen.has(s.id)) s.id = nanoid(10); seen.add(s.id); }
  return { id: str(input.id, 40) || nanoid(10), title: str(input.title, 120), season: SEASONS.includes(input.season) ? input.season : 'padrao', steps };
}

// ---------- corrida das boias (5.1): avatar escolhido no celular; o servidor define a chegada antes da largada
const AVATAR = {
  p: ['foca', 'pato', 'cavalo', 'duende', 'robo'],
  c: ['#7f93ad', '#ffd23f', '#ff8fa3', '#7fd069', '#ffa75e', '#b79bff', '#5cc8c0', '#ee82d8'],
  b: ['#c8102e', '#2f6fec', '#e9a100', '#0b7f3e', '#8e4ec6'],
  e: ['feliz', 'bravo', 'sono', 'amor'],
  a: ['nada', 'oculos', 'bone', 'coroa', 'fone', 'cachecol', 'epoca'],
};
// 5.2: a corrida dura o intervalo inteiro. Todos que montaram a boia na montagem correm; a ordem de chegada
// é decidida na largada e o meio da prova sai de uma fórmula (a mesma do telão: hz.js raceX).
const RACE_WINNERS = 3;
const RACE_UPD = 15e3;      // o celular recebe a posição a cada 15 s
const RACE_FINAL = 120e3;   // reta final: últimos 2 minutos
const RACE_CAMS = ['auto', 'lead', 'mid', 'back', 'last'];
const BUILD_SECS = [60, 90, 120, 180];
// posição na prova (0 = largada, 1 = chegada) no instante t (0..1). r = lugar de chegada (0 = primeiro)
function raceX(o, t, n) {
  const f = n > 1 ? 1 - 0.45 * o.r / (n - 1) : 1;
  if (t <= 0) return 0;
  if (t >= 1) return f;
  return Math.max(0, f * t + Math.sin(Math.PI * t) * (0.03 * Math.sin(o.a + t * o.s * 1.6) + 0.012 * Math.sin(o.b + t * o.s * 4)));
}
// posições (1 = na frente) de cada boia no instante t
function racePositions(runners, t) {
  const n = runners.length;
  const idx = runners.map((o, i) => [i, t >= 1 ? -o.r : raceX(o, t, n)]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const pos = new Array(n);
  idx.forEach(([i], k) => { pos[i] = k + 1; });
  return pos;
}
function cleanAvatar(v) {
  v = v && typeof v === 'object' ? v : {};
  const o = {};
  for (const k of Object.keys(AVATAR)) { if (!AVATAR[k].includes(v[k])) return null; o[k] = v[k]; }
  return o;
}

// ---------- nuvem de palavras (5.1)
const CLOUD_WORD = 20;      // caracteres por palavra (como no protótipo)
const CLOUD_MAX = 1000;     // palavras diferentes por nuvem (aprovadas + esperando)
const CLOUD_STAGE = 60;     // quantas o telão recebe (as mais repetidas)
const cloudWord = v => str(v, 60).replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLocaleLowerCase('pt-BR').slice(0, CLOUD_WORD).trim();
// Filtro de palavrões: segura a palavra para o apresentador decidir, mesmo sem aprovação ligada.
// Compara sem acento, com números trocados por letras (p0rr4) e letras repetidas juntadas (porraaa).
const BAD_EXACT = new Set(['cu', 'cus', 'pau', 'rola', 'vsf', 'vtnc', 'tnc', 'fdp', 'pqp', 'krl', 'crl', 'prr', 'puta', 'puto', 'bicha', 'corno', 'corna', 'cuzao', 'foda', 'bosta', 'viado']);
const BAD_ROOTS = ['porr', 'caralh', 'cacet', 'bucet', 'xoxot', 'xerec', 'merd', 'fode', 'foder', 'fodi', 'fodas', 'fuder', 'fudid', 'putari', 'putinh', 'arrombad', 'vagabund', 'desgrac', 'piroc', 'boquet', 'punhet', 'siriric', 'escrot', 'babac', 'otari', 'imbecil', 'idiot', 'retardad', 'viadinh', 'filhodaput', 'filhadaput', 'bost', 'cuza', 'chup'];
function isBadWord(w) {
  const base = String(w).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[0@4]/g, m => ({ 0: 'o', '@': 'a', 4: 'a' }[m])).replace(/1/g, 'i').replace(/3/g, 'e').replace(/5/g, 's').replace(/7/g, 't');
  // com as letras repetidas como vieram (porra) e juntadas (porraaa -> pora; caralhooo -> caralho)
  return [base, base.replace(/(.)\1+/g, '$1$1'), base.replace(/(.)\1+/g, '$1')].some(t => {
    const tokens = t.split(/[^a-z]+/).filter(Boolean);
    const joined = tokens.join('');
    return tokens.some(x => BAD_EXACT.has(x) || BAD_ROOTS.some(r => x.startsWith(r))) || BAD_ROOTS.some(r => r.length >= 6 && joined.includes(r));
  });
}

// Erros que impedem abrir a sala do evento
function validateEvent(ev) {
  const errors = [];
  if (!ev.title) errors.push('O evento precisa de um nome.');
  if (!ev.steps.length) errors.push('Adicione pelo menos uma etapa ao roteiro.');
  ev.steps.forEach((s, i) => {
    const n = `Etapa ${i + 1} (${s.title || s.type})`;
    if (s.type === 'opinion' && !s.title) errors.push(`${n}: escreva a pergunta ou frase da opinião.`);
    if (s.type === 'opinion' && s.mode === 'custom' && s.opts.length < 2) errors.push(`${n}: escreva pelo menos 2 opções de resposta.`);
    if (s.type === 'cloud' && !s.title) errors.push(`${n}: escreva a pergunta da nuvem de palavras.`);
    if (s.type === 'quiz') {
      if (!s.quiz.questions.length) errors.push(`${n}: o quiz não tem perguntas.`);
      else validateForLive(s.quiz).filter(e => !/contraste/i.test(e)).forEach(e => errors.push(`${n}: ${e}`));
    }
  });
  return errors;
}

// Separa as imagens embutidas dos quizzes do evento (o mesmo das salas de quiz: servidas por URL curta)
function extractEventImages(ev, code) {
  const images = new Map();
  const out = JSON.parse(JSON.stringify(ev));
  for (const s of out.steps) {
    if (s.type !== 'quiz') continue;
    const r = extractImages(s.quiz, code);
    s.quiz = r.quiz;
    for (const [k, v] of r.images) images.set(k, v);
  }
  return { ev: out, images };
}

const blankQuiz = title => normalizeQuiz({ title: title || 'Evento', questions: [] }, null);
const STAT_KEYS = ['score', 'correctCount', 'correctTimeMs', 'answers', 'lastResult', 'shownRank', 'prevRank', 'shownScore'];
const zeroStats = () => ({ score: 0, correctCount: 0, correctTimeMs: 0, answers: {}, lastResult: null, shownRank: null, prevRank: null, shownScore: 0 });

class EventSession extends LiveSession {
  constructor(io, ev, code, images) {
    super(io, blankQuiz(ev.title), code, images);
    this.kind = 'event';
    this.ev = ev;
    this.quizId = null;
  }

  get step() { return (this.ev && this.ev.steps[this.cur]) || null; }

  reset() {
    super.reset();
    this.cur = -1;
    this.quizRuns = {};     // id da etapa de quiz -> { questions, index, done, stats: { pid: {...} } }
    this.stepState = {};    // id da etapa -> estado da dinâmica (opinião, roleta)
    this.winners = [];
    this.excludeWinners = true;
    this.showJoin = false;  // 5.1: QR da sala por cima de qualquer etapa, quando o apresentador quiser
    this.avatars = {};      // 5.1: pid -> { av, name } (corrida das boias)
  }

  _stepKey() { return `${this.sessionId}|${this.cur}|${this.phase}|${this.index}|${this._sub()}`; }

  // situação dentro da etapa (opinião: votando ou mostrando o resultado), para a trava contra comando repetido
  _sub() {
    const s = this.step;
    if (s && s.type === 'opinion' && this.phase === 'opinion') return this._op(s).show ? 'result' : 'vote';
    if (s && s.type === 'wheel' && this.phase === 'wheel') return 'spin' + this._wh(s).draws;
    if (s && s.type === 'quiz' && this.phase === 'podium') return this.stepState[s.id] && this.stepState[s.id].gave ? 'gave' : 'podium';
    return '';
  }

  // Trava contra comando repetido (T05 do KaHiro), agora com a etapa do roteiro
  isAt(from) {
    if (!from || typeof from !== 'object') return true;
    if (from.sessionId != null && String(from.sessionId) !== this.sessionId) return false;
    if (from.step != null && Number(from.step) !== this.cur) return false;
    if (from.phase !== this.phase) return false;
    if (from.sub != null && String(from.sub) !== this._sub()) return false;
    if (['question', 'reveal', 'leaderboard'].includes(this.phase)) return Number(from.index) === this.index;
    return true;
  }

  // 5.4: mudar a ordem do roteiro com a sala aberta. A etapa no ar continua no ar (tudo é guardado pelo id da etapa).
  moveStep(from, to) {
    const st = this.ev.steps, n = st.length;
    if (![from, to].every(x => Number.isInteger(x) && x >= 0 && x < n) || from === to) return false;
    const onAir = this.step && this.step.id;
    st.splice(to, 0, st.splice(from, 1)[0]);
    if (onAir) this.cur = st.findIndex(x => x.id === onAir);
    this.pushAll(); this.pushHost();
    return true;
  }

  action(action, payload = {}) {
    payload = payload && typeof payload === 'object' ? payload : {};
    const from = payload.from;
    if (['next', 'prev', 'goto', 'closeQuestion', 'pause', 'resume', 'end', 'restart', 'opinionShow', 'wheelSpin', 'podiumPrize'].includes(action) && !this.isAt(from)) return false;
    switch (action) {
      case 'opinionShow': return this.opinionShow(!!payload.show);
      case 'wheelSpin': return this.wheelSpin(payload);
      case 'wheelSource': return this.wheelSet({ source: payload.source });
      case 'wheelList': return this.wheelSet({ names: payload.names, prizes: payload.prizes, queue: payload.queue });
      case 'wheelPrize': return this.wheelPrize(payload);
      case 'wheelExclude': { const on = !!payload.on; if (on === this.excludeWinners) return false; this.excludeWinners = on; this.pushHost(); return true; }
      case 'podiumPrize': return this.podiumPrize();
      case 'cloudOk': return this.cloudModerate('ok', payload.w);
      case 'cloudNo': return this.cloudModerate('no', payload.w);
      case 'cloudAll': return this.cloudModerate('all');
      case 'breakAdd': return this.breakAdd(Number(payload.min));
      case 'buildAdd': return this.buildAdd(Number(payload.sec));
      case 'breakStart': return this.breakStart();
      case 'raceStart': return this.raceStart();
      case 'racePrize': return this.racePrize(payload);
      case 'raceCam': return this.raceCam(payload.cam);
      case 'raceZoom': return this.raceZoom(Number(payload.i));
      case 'showJoin': { const on = !!payload.on; if (on === this.showJoin) return false; this.showJoin = on; this.pushHost(); return true; }
      case 'next': { const k = this._stepKey(); this.next(); return k !== this._stepKey(); }
      case 'prev': {
        if (this.phase === 'lobby') return false;
        this.goto(this.phase === 'ended' ? this.ev.steps.length - 1 : this.cur - 1);
        return true;
      }
      case 'goto': {
        const to = Number(payload.to);
        if (!Number.isInteger(to) || to < -1 || to >= this.ev.steps.length || (to === this.cur && this.phase !== 'ended')) return false;
        this.goto(to);
        return true;
      }
      case 'moveStep': return this.moveStep(Number(payload.from), Number(payload.to));
      case 'restart': this.reset(); this.pushAll(); this.pushHost(); return true;
      default: return super.action(action, payload);
    }
  }

  join(socket, data) {
    const r = super.join(socket, data);
    if (r && r.error === 'Este quiz já foi encerrado.') return { error: 'Este evento já foi encerrado.' };
    return r;
  }

  // ---------------- roteiro
  next() {
    if (this.phase === 'ended') return;
    if (this.phase === 'lobby') return this.goto(0);
    if (QUIZ_PHASES.has(this.phase)) {
      if (this.phase === 'question') return this.closeQuestion();
      if (this.phase !== 'podium') {
        const last = this.index >= this.questions.length - 1;
        if (this.phase === 'reveal' && this.showsRankingAfter(this.index)) {
          this.phase = 'leaderboard';
          this.markShownRanks();
          this.pushAll(); this.pushHost();
          return;
        }
        if (!last) return this.openQuestion(this.index + 1);
        this.phase = 'podium';
        this.pushAll(); this.pushHost();
        return;
      }
    }
    if (this._stepNext && this._stepNext()) return; // a dinâmica consome o Avançar (ex.: mostrar o resultado)
    this.goto(this.cur + 1);
  }

  // Vai para a etapa i (-1 = sala de espera; depois da última = encerramento). A dinâmica abre sozinha.
  goto(i) {
    this._leaveStep();
    if (i >= this.ev.steps.length) return this.end();
    if (!this.startedAt && i >= 0) this.startedAt = Date.now();
    this.endedAt = null;
    this.cur = Math.max(-1, i);
    const s = this.step;
    if (!s) this.phase = 'lobby';
    else if (s.type === 'quiz') return this._enterQuiz(s);
    else this._enterStep(s);
    this.pushAll(); this.pushHost();
  }

  _enterStep(s) {
    this.phase = s.type;
    if (s.type === 'opinion') this._op(s);
    if (s.type === 'cloud') this._cl(s);
    if (s.type === 'break') this._br(s);
    if (s.type === 'wheel') this._wh(s);
  }

  _leaveStep() {
    const s = this.step;
    if (s && s.type === 'quiz' && QUIZ_PHASES.has(this.phase)) this._saveQuizRun(s);
    if (s && s.type === 'opinion' && this.phase === 'opinion') this._op(s).closed = true; // sair da etapa encerra a votação
  }

  // A dinâmica consome o Avançar antes de ir para a próxima etapa
  _stepNext() {
    const s = this.step;
    if (s && s.type === 'opinion' && this.phase === 'opinion' && !this._op(s).show) return this.opinionShow(true);
    return false;
  }

  // ---------------- opinião (sem pontos; anônima no telão; muda o voto até encerrar)
  // Estado por etapa: votes = { pid: índice da opção }. "Mostrar resultado ao vivo" desligado: o primeiro Avançar
  // mostra o resultado e encerra a votação. Ligado: a votação fica aberta até sair da etapa.
  _op(s) {
    if (!this.stepState[s.id]) this.stepState[s.id] = { votes: {}, show: s.live !== false, closed: false };
    return this.stepState[s.id];
  }

  opinionShow(show) {
    const s = this.step;
    if (!s || s.type !== 'opinion' || this.phase !== 'opinion') return false;
    const st = this._op(s);
    if (st.show === show) return false;
    st.show = show;
    if (show && !s.live) st.closed = true;
    this.pushAll(); this.pushHost();
    return true;
  }

  opinionCounts(s) {
    const st = this.stepState[s.id];
    const counts = opinionOptions(s).map(() => 0);
    if (st) for (const [pid, i] of Object.entries(st.votes)) if (this.participants.has(pid) && counts[i] != null) counts[i]++;
    return counts;
  }

  // voto do celular: { step: id da etapa, option: índice }
  vote(socket, data) {
    const p = this.participants.get(socket.data.pid);
    if (!p) return { error: 'Participante não encontrado.' };
    data = data && typeof data === 'object' ? data : {};
    const s = this.step;
    if (!s || s.type !== 'opinion' || this.phase !== 'opinion' || String(data.step) !== s.id) return { error: 'Esta votação já terminou.' };
    const st = this._op(s);
    if (st.closed) return { error: 'A votação foi encerrada.' };
    const i = Number(data.option);
    if (!Number.isInteger(i) || i < 0 || i >= opinionOptions(s).length) return { error: 'Escolha uma opção.' };
    st.votes[p.id] = i;
    // as outras abas do mesmo participante também ficam sabendo; o telão e o controle recebem a contagem (com intervalo)
    for (const sid of p.sockets) if (sid !== socket.id) this.io.to(sid).emit('state', this.viewFor(p));
    this.pushHost();
    return { ok: true, vote: i };
  }

  // ---------------- nuvem de palavras (5.1): anônima no telão; cada pessoa manda até "max" palavras.
  // Estado por etapa: words = aprovadas { palavra: vezes }, pending = esperando o apresentador { palavra: { n, bad } },
  // hidden = escondidas (se alguém mandar de novo, não volta), mine = { pid: [palavras] } só para o limite por pessoa.
  _cl(s) {
    if (!this.stepState[s.id]) this.stepState[s.id] = { words: {}, pending: {}, hidden: [], mine: {}, n: 0 };
    return this.stepState[s.id];
  }

  sendWord(socket, data) {
    const p = this.participants.get(socket.data.pid);
    if (!p) return { error: 'Participante não encontrado.' };
    data = data && typeof data === 'object' ? data : {};
    const s = this.step;
    if (!s || s.type !== 'cloud' || this.phase !== 'cloud' || String(data.step) !== s.id) return { error: 'Esta etapa já terminou.' };
    const st = this._cl(s);
    const mine = st.mine[p.id] || [];
    if (mine.length >= s.max) return { error: s.max === 1 ? 'Você já mandou sua palavra.' : `Você já mandou as ${s.max} palavras.` };
    const w = cloudWord(data.text);
    if (w.length < 2) return { error: 'Escreva uma palavra.' };
    if (mine.includes(w)) return { error: 'Você já mandou essa palavra.' };
    const known = st.words[w] != null || st.pending[w] != null || st.hidden.includes(w);
    if (!known && Object.keys(st.words).length + Object.keys(st.pending).length >= CLOUD_MAX) return { error: 'A nuvem já está cheia. Obrigado!' };
    st.mine[p.id] = [...mine, w];
    st.n++;
    if (st.hidden.includes(w)) { /* escondida pelo apresentador: conta para a pessoa, não aparece */ }
    else if (st.words[w] != null) st.words[w]++;
    else if (st.pending[w]) st.pending[w].n++;
    else {
      const bad = isBadWord(w);
      if (s.mod || bad) st.pending[w] = { n: 1, bad };
      else st.words[w] = 1;
    }
    for (const sid of p.sockets) if (sid !== socket.id) this.io.to(sid).emit('state', this.viewFor(p));
    this.pushHost();
    return { ok: true, words: st.mine[p.id] };
  }

  // aprovar (ok), esconder (no: tira da fila ou da nuvem) ou aprovar todas da fila, menos as seguras pelo filtro
  cloudModerate(op, w) {
    const s = this.step;
    if (!s || s.type !== 'cloud' || this.phase !== 'cloud') return false;
    const st = this._cl(s);
    if (op === 'all') {
      const ok = Object.entries(st.pending).filter(([, x]) => !x.bad);
      if (!ok.length) return false;
      for (const [k, x] of ok) { st.words[k] = (st.words[k] || 0) + x.n; delete st.pending[k]; }
    } else {
      w = cloudWord(w);
      if (op === 'ok') {
        if (!st.pending[w]) return false;
        st.words[w] = (st.words[w] || 0) + st.pending[w].n;
        delete st.pending[w];
      } else {
        if (!st.pending[w] && st.words[w] == null) return false;
        delete st.pending[w]; delete st.words[w];
        if (!st.hidden.includes(w)) st.hidden.push(w);
      }
    }
    this.pushHost();
    return true;
  }

  cloudTop(s, max = CLOUD_STAGE) {
    const st = this.stepState[s.id];
    return st ? Object.entries(st.words).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).slice(0, max) : [];
  }

  // ---------------- intervalo: relógio regressivo. Com corrida (5.2), a etapa começa pela montagem das boias
  // (stage 'build', com contagem só de referência) e o relógio do intervalo começa na largada. Sem corrida,
  // o relógio começa na primeira vez que a etapa vai ao ar. Cada tela conta sozinha a partir de "endsIn".
  _br(s) {
    if (!this.stepState[s.id]) {
      const now = Date.now();
      this.stepState[s.id] = s.race
        ? { stage: 'build', buildEndsAt: now + s.build * 1000, endsAt: 0, startedAt: 0 }
        : { stage: 'clock', endsAt: now + s.min * 60e3, startedAt: now };
    }
    return this.stepState[s.id];
  }

  _atBreak(stage) {
    const s = this.step;
    if (!s || s.type !== 'break' || this.phase !== 'break') return null;
    const st = this._br(s);
    return !stage || st.stage === stage ? st : null;
  }

  breakAdd(min) {
    const st = this._atBreak('clock');
    if (!st || ![1, -1, 5, -5].includes(min)) return false;
    const now = Date.now();
    // depois de acabar, +1 min conta a partir de agora; o relógio nunca passa de 2 horas
    st.endsAt = Math.min(now + 120 * 60e3, Math.max(now, st.endsAt) + min * 60e3);
    if (st.endsAt < now) st.endsAt = now;
    // a corrida termina junto com o relógio (enquanto ainda não chegou)
    const r = st.race;
    if (r && now < r.endsAt) {
      r.endsAt = Math.max(now, st.endsAt);
      for (const z of r.prizes) { const w = this.winners.find(x => x.code === z.code); if (w) w.revealAt = r.endsAt; }
      this._raceTimers();
    }
    this.pushAll(); this.pushHost();
    return true;
  }

  // mais (ou menos) tempo para montar a boia; a contagem é só uma referência: quem larga é o apresentador
  buildAdd(sec) {
    const st = this._atBreak('build');
    if (!st || ![30, -30].includes(sec)) return false;
    const now = Date.now();
    st.buildEndsAt = Math.min(now + 30 * 60e3, Math.max(now, st.buildEndsAt + sec * 1000));
    this.pushAll(); this.pushHost();
    return true;
  }

  // começa o relógio sem corrida
  breakStart() {
    const s = this.step, st = this._atBreak('build');
    if (!st) return false;
    const now = Date.now();
    Object.assign(st, { stage: 'clock', startedAt: now, endsAt: now + s.min * 60e3 });
    this.pushAll(); this.pushHost();
    return true;
  }

  // ---------------- corrida das boias (5.1), dentro do intervalo
  // O participante monta o avatar e confirma o nome que aparece na boia (é o nome da lista de ganhadores).
  setAvatar(socket, data) {
    const p = this.participants.get(socket.data.pid);
    if (!p) return { error: 'Participante não encontrado.' };
    data = data && typeof data === 'object' ? data : {};
    const av = cleanAvatar(data.av);
    if (!av) return { error: 'Escolha o personagem.' };
    if (av.a === 'epoca' && this.ev.season === 'padrao') av.a = 'nada';
    const name = cleanName(data.name || p.name).slice(0, 24);
    if (name.length < 2) return { error: 'Escreva seu nome com pelo menos 2 letras.' };
    const low = name.toLocaleLowerCase('pt-BR');
    for (const q of this.participants.values()) {
      if (q.id === p.id) continue;
      const other = (this.avatars[q.id] && this.avatars[q.id].name) || q.name;
      if (other.toLocaleLowerCase('pt-BR') === low) return { error: 'Já tem alguém com esse nome na sala. Escreva de outro jeito (por exemplo, com o sobrenome).' };
    }
    this.avatars[p.id] = { av, name };
    for (const sid of p.sockets) if (sid !== socket.id) this.io.to(sid).emit('state', this.viewFor(p));
    this.pushHost();
    return { ok: true, av, name };
  }

  raceName(p) { return (this.avatars[p.id] && this.avatars[p.id].name) || p.name; }

  // quem está pronto para correr agora: conectado, com avatar e (se ligado) sem brinde ainda
  raceReady() {
    return [...this.participants.values()].filter(p => p.sockets.size && this.avatars[p.id] && !(this.excludeWinners && (this.won(p.name, p.id) || this.won(this.raceName(p)))));
  }

  // largada: todas as boias prontas correm; o relógio do intervalo começa agora e a corrida acaba com ele
  raceStart() {
    const s = this.step, st = this._atBreak('build');
    if (!st) return false;
    const ready = this.raceReady();
    if (ready.length < 2) throw Object.assign(new Error(ready.length ? 'Só uma boia está pronta. Peça para mais gente montar a boia no celular.' : 'Ninguém montou a boia ainda. No celular, cada um escolhe o bicho e confirma o nome.'), { userMessage: true });
    const now = Date.now(), endsAt = now + s.min * 60e3;
    // ordem de chegada sorteada aqui; o celular nunca recebe essa ordem, só a própria posição de tempos em tempos
    const order = ready.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const w = () => Math.round(Math.random() * 628) / 100;
    const runners = ready.map((p, i) => ({ pid: p.id, name: this.raceName(p), av: this.avatars[p.id].av, r: order[i], a: w(), b: w(), s: Math.round((2.5 + Math.random() * 3.5) * 100) / 100 }));
    Object.assign(st, { stage: 'clock', startedAt: now, endsAt, races: 1, race: { id: 1, startedAt: now, endsAt, runners, prizes: [] }, cam: 'auto', zoom: null });
    this._raceAward(s, st.race);
    this._rankCache = null;
    this._raceTimers();
    this.pushAll(); this.pushHost();
    return true;
  }

  // 5.4: só os lugares com brinde entram na lista de ganhadores (com código). Chamado na largada e quando
  // o apresentador muda os brindes durante o intervalo (até com o pódio no telão).
  _raceAward(s, r) {
    const prizes = racePrizes(s.prizes);
    for (let k = 0; k < Math.min(RACE_WINNERS, r.runners.length); k++) {
      const x = r.runners.find(y => y.r === k), text = prizes[k];
      const zi = r.prizes.findIndex(z => z.place === k + 1), z = r.prizes[zi], w = z && this.winners.find(y => y.code === z.code);
      if (text && w) w.prize = text;
      else if (text) {
        const p = this.participants.get(x.pid);
        const label = p && p.name.toLocaleLowerCase('pt-BR') !== x.name.toLocaleLowerCase('pt-BR') ? `${x.name} (${p.name})` : x.name;
        const win = this.addWinner({ name: label, prize: text, origin: `Corrida: ${s.title || 'Intervalo'}, ${k + 1}º lugar`, pid: x.pid, revealAt: r.endsAt });
        if (win) r.prizes.push({ place: k + 1, pid: x.pid, code: win.code });
      } else if (z) {
        r.prizes.splice(zi, 1);
        if (w) this.winners.splice(this.winners.indexOf(w), 1);
      }
    }
  }
  racePrize({ cheer, prizes } = {}) {
    const s = this.step;
    if (!s || s.type !== 'break' || this.phase !== 'break') return false;
    if (cheer !== undefined) s.cheer = str(cheer, 80);
    if (prizes !== undefined) s.prizes = racePrizes(prizes);
    const r = this._br(s).race;
    if (r) this._raceAward(s, r);
    this.pushAll(); this.pushHost();
    return true;
  }

  // câmera do telão escolhida pelo apresentador ('auto' = troca sozinha) e zoom numa boia (dura ~10 s no telão)
  raceCam(cam) {
    const st = this._atBreak('clock');
    if (!st || !st.race || Date.now() >= st.race.endsAt || !RACE_CAMS.includes(cam)) return false;
    st.cam = cam; st.zoom = null;
    this.pushHost();
    return true;
  }
  raceZoom(i) {
    const st = this._atBreak('clock');
    if (!st || !st.race || Date.now() >= st.race.endsAt || !Number.isInteger(i) || !st.race.runners[i]) return false;
    st.zoom = { i, at: Date.now() };
    this.pushHost();
    return true;
  }

  // a cada 15 s os celulares recebem a posição; na chegada, todo mundo recebe o resultado
  _raceTimers() {
    clearTimeout(this._raceEnd); clearInterval(this._raceTick);
    const s = this.step, st = s && s.type === 'break' && this.stepState[s.id], r = st && st.race;
    if (!r || Date.now() >= r.endsAt) return;
    this._raceEnd = setTimeout(() => { clearInterval(this._raceTick); this.pushAll(); this.pushHost(); }, r.endsAt - Date.now() + 50);
    this._raceTick = setInterval(() => {
      if (this.step !== s || this.phase !== 'break' || Date.now() >= r.endsAt) { clearInterval(this._raceTick); return; }
      this.pushAll();
    }, RACE_UPD);
    for (const t of [this._raceEnd, this._raceTick]) if (t.unref) t.unref();
  }

  // posições num instante (guardadas por um momento: o envio para 250 celulares calcula uma vez só)
  _racePos(r, at) {
    const key = r.id + ':' + r.startedAt + ':' + r.endsAt + ':' + r.runners.length + ':' + Math.round(at / 250);
    if (!this._rankCache || this._rankCache.size > 6) this._rankCache = new Map();
    let pos = this._rankCache.get(key);
    if (!pos) {
      const t = Math.min(1, Math.max(0, (at - r.startedAt) / Math.max(1, r.endsAt - r.startedAt)));
      this._rankCache.set(key, pos = racePositions(r.runners, t));
    }
    return pos;
  }

  // ---------------- roleta (o servidor sorteia antes da animação; o telão só revela)
  // Estado por etapa: source (pode trocar ao vivo), draws, current = giro em andamento ou o último.
  _wh(s) {
    if (!this.stepState[s.id]) this.stepState[s.id] = { source: s.source, draws: 0, current: null, given: [], qi: 0, now: null };
    return this.stepState[s.id];
  }

  // 5.4: fila de brindes ao sortear pessoas (sala ou lista): o próximo da lista "vale" no giro, a não ser que o
  // apresentador tenha digitado outro (now = texto; '' = sem brinde). Pular passa para o seguinte da lista.
  valendo(s) {
    const st = this._wh(s);
    if (st.source === 'brindes') return '';
    return st.now != null ? st.now : ((s.queue || [])[st.qi] || '');
  }
  wheelPrize({ text, skip, auto } = {}) {
    const s = this.step;
    if (!s || s.type !== 'wheel' || this.phase !== 'wheel') return false;
    const st = this._wh(s);
    if (st.current && Date.now() < st.current.revealAt) return false; // girando
    if (skip) { st.qi = Math.min(st.qi + 1, (s.queue || []).length); st.now = null; }
    else if (auto) st.now = null;
    else if (text !== undefined) st.now = str(text, 80);
    else return false;
    this.pushHost();
    return true;
  }

  won(name, pid) {
    const n = norm(name);
    return this.winners.some(w => (pid && w.pid === pid) || norm(w.name) === n);
  }

  // o que está na roleta agora: nomes (pessoas da sala ou lista) ou brindes que ainda não saíram
  wheelItems(s) {
    const st = this._wh(s);
    if (st.source === 'brindes') {
      const left = [...s.prizes], given = [...st.given];
      // cada linha é um brinde: o que já saiu nesta roleta não volta
      for (const g of given) { const i = left.findIndex(x => norm(x) === norm(g)); if (i >= 0) left.splice(i, 1); }
      return left.map(name => ({ name }));
    }
    if (st.source === 'lista') return s.names.filter(n => !(this.excludeWinners && this.won(n))).map(name => ({ name }));
    // pessoas da sala: quem está conectado agora
    return [...this.participants.values()].filter(p => p.sockets.size && !(this.excludeWinners && this.won(p.name, p.id))).map(p => ({ name: p.name, pid: p.id }));
  }

  newCode() {
    const used = new Set(this.winners.map(w => w.code));
    for (let digits = 4; digits <= 6; digits++) {
      for (let k = 0; k < 50; k++) {
        const c = 'HZ-' + (10 ** (digits - 1) + crypto.randomInt(9 * 10 ** (digits - 1)));
        if (!used.has(c)) return c;
      }
    }
    return 'HZ-' + crypto.randomInt(100000, 999999);
  }

  // participante da sala com esse apelido (só quando há exatamente um)
  pidByName(name) {
    const n = norm(name), found = [...this.participants.values()].filter(p => norm(p.name) === n);
    return found.length === 1 ? found[0].id : null;
  }

  addWinner({ name, prize = '', origin, pid = null, revealAt = 0 }) {
    if (this.winners.length >= MAX_WINNERS) return null;
    const w = { name: str(name, 80), prize: str(prize, 80), origin: str(origin, 80), code: this.newCode(), pid: pid || null, at: Date.now(), revealAt };
    this.winners.push(w);
    return w;
  }

  wheelSet({ source, names, prizes, queue }) {
    const s = this.step;
    if (!s || s.type !== 'wheel' || this.phase !== 'wheel') return false;
    const st = this._wh(s);
    if (st.current && Date.now() < st.current.revealAt) return false; // girando
    if (source !== undefined) {
      if (!WHEEL_SOURCES.includes(source) || source === st.source) return false;
      st.source = source;
    }
    if (names !== undefined) s.names = listOf(names);
    if (prizes !== undefined) s.prizes = listOf(prizes);
    if (queue !== undefined) s.queue = listOf(queue);
    st.current = null;
    this.pushAll(); this.pushHost();
    return true;
  }

  // Gira a roleta. Brindes: payload.to = código de um ganhador sem brinde, ou um nome digitado.
  wheelSpin(payload = {}) {
    const s = this.step;
    if (!s || s.type !== 'wheel' || this.phase !== 'wheel') return false;
    const st = this._wh(s), now = Date.now();
    if (st.current && now < st.current.revealAt) return false;
    const items = this.wheelItems(s);
    if (!items.length) {
      throw Object.assign(new Error(st.source === 'brindes' ? 'Não há brindes na roleta. Escreva a lista de brindes.' : st.source === 'lista' ? 'Não há nomes na roleta. Cole ou importe a lista.' : 'Não há ninguém da sala para sortear.'), { userMessage: true });
    }
    let target = null;
    if (st.source === 'brindes') {
      const to = str(payload.to, 80);
      target = to && this.winners.find(w => w.code === to && !w.prize);
      if (!target && to && !/^HZ-\d+$/.test(to)) target = { name: to, pid: this.pidByName(to), typed: true };
      if (!target) throw Object.assign(new Error('Escolha quem vai ganhar o brinde ou digite o nome.'), { userMessage: true });
    }
    const index = crypto.randomInt(items.length);
    const hit = items[index], revealAt = now + SPIN_MS;
    let w, prize = '';
    if (st.source === 'brindes') {
      st.given.push(hit.name);
      if (target.typed) w = this.addWinner({ name: target.name, prize: hit.name, origin: `Roleta: ${s.title || 'brindes'}`, pid: target.pid, revealAt });
      else { w = target; w.prize = hit.name; w.revealAt = revealAt; }
    } else {
      prize = this.valendo(s);
      if (st.now == null && (s.queue || [])[st.qi]) st.qi++;
      st.now = null;
      w = this.addWinner({ name: hit.name, prize, origin: `Roleta: ${s.title || 'sorteio'}`, pid: hit.pid || this.pidByName(hit.name), revealAt });
    }
    st.draws++;
    st.current = {
      id: st.draws, source: st.source, count: items.length, index, startedAt: now, revealAt,
      labels: items.length <= WHEEL_LABELS ? items.map(x => x.name) : null,
      result: hit.name, to: st.source === 'brindes' ? w && w.name : null, code: w ? w.code : null, pid: w ? w.pid : null, prize,
    };
    clearTimeout(this._spinTimer);
    this._spinTimer = setTimeout(() => { this.pushAll(); this.pushHost(); }, SPIN_MS + 30);
    if (this._spinTimer.unref) this._spinTimer.unref();
    this.pushAll(); this.pushHost();
    return true;
  }

  // "Dar brinde aos três" no pódio de um quiz: entram na lista de ganhadores (brinde a definir)
  podiumPrize() {
    const s = this.step;
    if (!s || s.type !== 'quiz' || this.phase !== 'podium') return false;
    const st = this.stepState[s.id] || (this.stepState[s.id] = {});
    if (st.gave) return false;
    const top = this.podium().filter(x => x.score > 0);
    if (!top.length) throw Object.assign(new Error('Ninguém pontuou neste quiz.'), { userMessage: true });
    for (const x of top) this.addWinner({ name: x.name, origin: `Pódio: ${s.title} (${x.rank}º)`, pid: x.pid });
    st.gave = true;
    this.pushAll(); this.pushHost();
    return true;
  }

  // ganhos já revelados de um participante (o código aparece no celular dele)
  prizesOf(pid) {
    const now = Date.now();
    return this.winners.filter(w => w.pid === pid && (!w.revealAt || w.revealAt <= now)).map(w => ({ prize: w.prize, code: w.code, origin: w.origin }));
  }

  winnersView() {
    const now = Date.now();
    // a corrida dura o intervalo inteiro: até a chegada, nem o apresentador vê quem ganhou
    return this.winners.map(w => {
      const pending = !!(w.revealAt && w.revealAt > now), hide = pending && w.origin.startsWith('Corrida:');
      return { name: hide ? '' : w.name, prize: w.prize, origin: w.origin, code: hide ? '' : w.code, here: !!w.pid, pending };
    });
  }

  // o celular envia ações das dinâmicas do evento por um só canal ('hz')
  playerAction(socket, type, data) {
    if (type === 'vote') return this.vote(socket, data);
    if (type === 'word') return this.sendWord(socket, data);
    if (type === 'avatar') return this.setAvatar(socket, data);
    return { error: 'Ação desconhecida.' };
  }

  // ---------------- quiz como etapa (o KaHiro de sempre, com pódio no fim)
  _enterQuiz(s) {
    clearTimeout(this._qTimer);
    this.paused = false;
    this.quiz = JSON.parse(JSON.stringify(s.quiz));
    const run = this.quizRuns[s.id];
    for (const p of this.participants.values()) Object.assign(p, zeroStats(), run && run.stats[p.id] ? JSON.parse(JSON.stringify(run.stats[p.id])) : {});
    if (run) {
      // volta a um quiz já aberto: continua de onde parou (resultado da última pergunta mostrada, ou o pódio)
      this.questions = run.questions;
      this.index = run.index;
      this.phase = run.done ? 'podium' : 'reveal';
      this.pushAll(); this.pushHost();
      return;
    }
    this.questions = this._prepareQuestions();
    this.index = -1;
    this.openQuestion(0);
  }

  _saveQuizRun(s) {
    if (this.phase === 'question') this.closeQuestion();
    clearTimeout(this._qTimer);
    const stats = {};
    for (const p of this.participants.values()) {
      const x = {};
      for (const k of STAT_KEYS) x[k] = JSON.parse(JSON.stringify(p[k] == null ? null : p[k]));
      stats[p.id] = x;
    }
    this.quizRuns[s.id] = { questions: this.questions, index: this.index, done: this.phase === 'podium', stats };
  }

  canSeeRanking() {
    const m = this.settings.rankingMode;
    return (m === 'during' && this.phase === 'leaderboard') || (m !== 'never' && this.phase === 'podium');
  }

  end() {
    if (this.phase === 'ended') return;
    this._leaveStep();
    clearTimeout(this._qTimer);
    this.paused = false;
    this.phase = 'ended';
    this.cur = this.ev.steps.length;
    this.endedAt = Date.now();
    this.pushAll(); this.pushHost();
    console.log(JSON.stringify(this.metrics()));
  }

  metrics() {
    const by = t => this.ev.steps.filter(s => s.type === t).length;
    return {
      metrica: 'evento_encerrado', data: new Date(this.endedAt || Date.now()).toISOString(), participantes: this.participants.size,
      etapas: this.ev.steps.length, slides: by('slide'), opinioes: by('opinion'), nuvens: by('cloud'), intervalos: by('break'), quizzes: by('quiz'), roletas: by('wheel'), ganhadores: this.winners.length,
    };
  }

  // ---------------- visões
  inQuiz() { return QUIZ_PHASES.has(this.phase); }

  baseView(target = 'player') {
    const asking = ['question', 'reveal', 'leaderboard'].includes(this.phase);
    return {
      code: this.code,
      phase: this.phase,
      paused: this.paused,
      locked: this.locked,
      serverNow: Date.now(),
      quiz: {
        title: this.inQuiz() ? this.quiz.title : this.ev.title,
        description: '', coverImage: null, openingMessage: '', closingMessage: '',
        total: this.inQuiz() ? this.questions.length : 0,
        branding: null,
      },
      question: asking ? this.publicQuestion(target) : null,
      reveal: this.phase === 'reveal' || this.phase === 'leaderboard' ? (target === 'player' ? this.playerReveal() : this.revealInfo()) : null,
      ev: this.eventView(target),
    };
  }

  // O que o participante e o telão sabem do roteiro. O celular nunca recebe a lista de etapas.
  eventView(target) {
    const s = this.step;
    const v = { title: this.ev.title, season: this.ev.season || 'padrao', cur: this.cur, total: this.ev.steps.length };
    if (target !== 'player') { v.id = this.ev.id; v.sub = this._sub(); v.showJoin = this.showJoin; }
    if (s) {
      v.step = { id: s.id, type: s.type, title: s.type === 'slide' && target === 'player' ? '' : s.title };
      if (s.type === 'slide') v.step.kind = s.kind;
      if (s.type === 'break') {
        const st = this._br(s);
        const now = Date.now(), r = st.race;
        Object.assign(v.step, { min: s.min, raceOn: s.race, stage: st.stage });
        if (target !== 'player') Object.assign(v.step, { cheer: s.cheer || '', prizes: racePrizes(s.prizes) });
        if (st.stage === 'build') v.step.buildIn = Math.max(0, st.buildEndsAt - now);
        else v.step.endsIn = Math.max(0, st.endsAt - now);
        if (r) {
          const done = now >= r.endsAt;
          v.step.race = { id: r.id, done, n: r.runners.length, elapsed: Math.min(now, r.endsAt) - r.startedAt, total: r.endsAt - r.startedAt, endsIn: Math.max(0, r.endsAt - now) };
          if (target !== 'player') {
            // o telão desenha a prova inteira (sem o pid de ninguém)
            Object.assign(v.step.race, { cheer: s.cheer || '', prizes: racePrizes(s.prizes), runners: r.runners.map(({ pid, ...x }) => x), cam: st.cam || 'auto', zoom: st.zoom && now - st.zoom.at < 12e3 ? { i: st.zoom.i, ago: now - st.zoom.at } : null });
          } else if (done) {
            v.step.race.top = r.runners.filter(x => x.r < RACE_WINNERS).sort((a, b) => a.r - b.r).map(x => ({ name: x.name, av: x.av, r: x.r }));
          }
        }
        if (target !== 'player') {
          v.step.ready = this.raceReady().length;
          v.step.exclude = this.excludeWinners;
          // boias chegando durante a montagem (as últimas 30), para o telão
          if (st.stage === 'build') v.step.fleet = Object.entries(this.avatars).filter(([pid]) => { const p = this.participants.get(pid); return p && p.sockets.size; }).slice(-30).map(([, a]) => ({ name: a.name, av: a.av }));
        }
      }
      if (s.type === 'cloud') {
        const st = this._cl(s);
        Object.assign(v.step, { max: s.max, mod: s.mod });
        if (target !== 'player') {
          Object.assign(v.step, { words: this.cloudTop(s), received: st.n, people: Object.keys(st.mine).length });
          if (target === 'host') {
            const pend = Object.entries(st.pending);
            v.step.pending = pend.slice(0, 80).map(([w, x]) => [w, x.n, x.bad]);
            v.step.pendingCount = pend.length;
            v.step.okCount = pend.filter(([, x]) => !x.bad).length;
          }
        }
      }
      if (s.type === 'opinion') {
        const st = this._op(s);
        Object.assign(v.step, { options: opinionOptions(s), show: st.show, closed: st.closed, live: s.live });
        if (target !== 'player') { v.step.counts = this.opinionCounts(s); v.step.votes = v.step.counts.reduce((a, b) => a + b, 0); }
      }
      if (s.type === 'wheel') {
        const st = this._wh(s), c = st.current, now = Date.now();
        v.step.source = st.source;
        v.step.spinning = !!(c && now < c.revealAt);
        if (target === 'player') {
          // o celular só fica sabendo do resultado quando a roleta para
          if (c && !v.step.spinning) v.step.last = { id: c.id, result: c.result, to: c.to, prize: c.prize || '' };
        } else {
          const items = this.wheelItems(s);
          Object.assign(v.step, {
            count: items.length, labels: items.length <= WHEEL_LABELS ? items.map(x => x.name) : null,
            valendo: this.valendo(s), queue: target === 'host' && st.source !== 'brindes' ? (s.queue || []).slice(st.qi, st.qi + 20) : undefined, typed: st.now != null,
            current: c ? { id: c.id, source: c.source, count: c.count, index: c.index, labels: c.labels, result: c.result, to: c.to, prize: c.prize || '', code: c.code, here: !!c.pid, msLeft: Math.max(0, c.revealAt - now) } : null,
            draws: st.draws, exclude: this.excludeWinners,
            names: target === 'host' ? s.names.length : undefined, prizes: target === 'host' ? s.prizes.length : undefined,
            open: this.winners.filter(w => !w.prize).map(w => ({ code: w.code, name: w.name })),
          });
        }
      }
    }
    return v;
  }

  viewFor(p, base = this.baseView(), info = null) {
    const v = this.inQuiz() ? super.viewFor(p, base, info) : { ...base, me: { name: p.name } };
    const s = this.step;
    if (s && s.type === 'break' && this.phase === 'break') {
      const a = this.avatars[p.id];
      v.me.av = a ? a.av : null;
      v.me.raceName = a ? a.name : p.name;
      const r = this._br(s).race;
      if (r) {
        const k = r.runners.findIndex(x => x.pid === p.id), now = Date.now();
        v.me.inRace = k >= 0;
        if (k >= 0 && now >= r.endsAt) { v.me.place = r.runners[k].r + 1; const z = r.prizes.find(x => x.pid === p.id); v.me.raceCode = z ? z.code : null; v.me.racePrize = z ? racePrizes(s.prizes)[z.place - 1] : ''; v.me.cheer = s.cheer || ''; }
        else if (k >= 0) {
          // posição agora e 15 s atrás (para "subiu 3"); nunca a ordem de chegada
          v.me.pos = this._racePos(r, now)[k];
          v.me.posPrev = now - r.startedAt >= RACE_UPD ? this._racePos(r, now - RACE_UPD)[k] : v.me.pos;
        }
      }
    }
    if (s && s.type === 'cloud' && this.phase === 'cloud') v.me.words = (this._cl(s).mine[p.id] || []).slice();
    if (s && s.type === 'opinion' && this.phase === 'opinion') { const mine = this._op(s).votes[p.id]; v.me.vote = mine == null ? null : mine; }
    v.me.prizes = this.prizesOf(p.id);
    if (s && s.type === 'wheel' && this.phase === 'wheel') {
      const c = this._wh(s).current;
      v.me.won = !!(c && c.pid === p.id && Date.now() >= c.revealAt);
      if (v.me.won) v.me.code = c.code;
    }
    if (s && this.phase === 'podium' && this.stepState[s.id] && this.stepState[s.id].gave) v.me.podiumPrize = this.prizesOf(p.id).some(w => w.origin.startsWith('Pódio: ' + s.title));
    if (this.phase === 'podium') {
      v.me.podium = true;
      if (this.settings.showPersonalScore) v.me.score = p.score;
    }
    return v;
  }

  podium() {
    return this.ranking().slice(0, 3).map(({ p, rank: r }) => ({ rank: r, name: p.name, score: p.score, pid: p.id }));
  }

  hostView() {
    const v = super.hostView();
    if (!this.inQuiz()) {
      v.participants = v.participants.map(p => ({ ...p, answered: false, score: 0 }));
      v.answered = 0;
    }
    v.leaderboard = this.phase === 'leaderboard' ? this.leaderboard() : this.phase === 'podium' ? this.leaderboard(0) : null;
    if (this.phase === 'podium') v.podium = this.podium().map(({ pid, ...x }) => x);
    v.kind = 'event';
    v.winners = this.winnersView();
    v.excludeWinners = this.excludeWinners;
    if (this.phase === 'podium' && this.step) v.podiumGave = !!(this.stepState[this.step.id] && this.stepState[this.step.id].gave);
    v.ev = {
      ...this.eventView('host'),
      steps: this.ev.steps.map(s => ({ id: s.id, type: s.type, title: s.title, kind: s.kind, done: s.type === 'quiz' ? !!(this.quizRuns[s.id] && this.quizRuns[s.id].done) : undefined })),
    };
    return v;
  }

  displayView() {
    const v = super.displayView();
    if (this.phase === 'podium') { v.leaderboard = this.leaderboard(0); v.podium = this.podium().map(({ pid, ...x }) => x); }
    v.kind = 'event';
    v.ev = this.eventView('host');
    // o telão (outra janela, compartilhada no Teams) não recebe a fila de aprovação da nuvem
    if (v.ev.step && v.ev.step.pending) { delete v.ev.step.pending; delete v.ev.step.pendingCount; delete v.ev.step.okCount; }
    return v;
  }

  // ---------------- cópia de segurança e resultado
  snapshot() {
    const snap = super.snapshot();
    snap.kind = 'event';
    snap.ev = this.ev;
    snap.cur = this.cur;
    snap.phase = this.phase;
    snap.quizRuns = this.quizRuns;
    snap.stepState = this._stateForSnapshot ? this._stateForSnapshot() : {};
    snap.winners = this.winners;
    snap.excludeWinners = this.excludeWinners;
    snap.showJoin = this.showJoin;
    snap.avatars = this.avatars;
    return snap;
  }

  _stateForSnapshot() { return this.stepState; }

  _restoreState(state, participants) {
    const pids = new Set(participants.map(p => p.id));
    this.stepState = {};
    if (!state || typeof state !== 'object') return;
    for (const s of this.ev.steps) {
      const x = state[s.id];
      if (!x || typeof x !== 'object') continue;
      if (s.type === 'opinion') {
        const n = opinionOptions(s).length, votes = {};
        for (const [pid, i] of Object.entries(x.votes && typeof x.votes === 'object' ? x.votes : {})) if (pids.has(pid) && Number.isInteger(i) && i >= 0 && i < n) votes[pid] = i;
        this.stepState[s.id] = { votes, show: !!x.show, closed: !!x.closed };
      }
      if (s.type === 'break') {
        const now = Date.now(), num = v => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0);
        const cap = v => Math.min(v, now + 120 * 60e3);
        if (x.stage === 'build' && s.race) {
          this.stepState[s.id] = { stage: 'build', buildEndsAt: cap(num(x.buildEndsAt) || now), endsAt: 0, startedAt: 0 };
        } else if (num(x.endsAt)) {
          const st = this.stepState[s.id] = { stage: 'clock', endsAt: cap(num(x.endsAt)), startedAt: num(x.startedAt), races: x.race ? 1 : 0, cam: RACE_CAMS.includes(x.cam) ? x.cam : 'auto', zoom: null };
          const r = x.race;
          if (r && typeof r === 'object' && Array.isArray(r.runners) && num(r.startedAt) && num(r.endsAt) > num(r.startedAt)) {
            const runners = r.runners.slice(0, MAX_PARTICIPANTS).map(y => ({ pid: y && pids.has(y.pid) ? y.pid : null, name: cleanName(y && y.name).slice(0, 24), av: cleanAvatar(y && y.av), r: Number(y && y.r), a: Number(y && y.a) || 0, b: Number(y && y.b) || 0, s: Number(y && y.s) || 4 }))
              .filter(y => y.name && y.av && Number.isInteger(y.r) && y.r >= 0);
            const rs = new Set(runners.map(y => y.r));
            if (runners.length >= 2 && rs.size === runners.length && Math.max(...rs) === runners.length - 1) {
              st.race = { id: 1, startedAt: num(r.startedAt), endsAt: cap(num(r.endsAt)), runners, prizes: (Array.isArray(r.prizes) ? r.prizes : []).filter(z => z && pids.has(z.pid) && WIN_CODE_RE.test(z.code)).map(z => ({ place: Number(z.place) || 0, pid: z.pid, code: z.code })) };
            }
          }
        }
      }
      if (s.type === 'cloud') {
        const num = v => (Number.isInteger(v) && v > 0 ? Math.min(v, 1e6) : 0);
        const words = {}, pending = {}, mine = {};
        for (const [w, n] of Object.entries(x.words && typeof x.words === 'object' ? x.words : {}).slice(0, CLOUD_MAX)) { const k = cloudWord(w); if (k && num(n)) words[k] = num(n); }
        for (const [w, y] of Object.entries(x.pending && typeof x.pending === 'object' ? x.pending : {}).slice(0, CLOUD_MAX)) { const k = cloudWord(w); if (k && y && num(y.n) && words[k] == null) pending[k] = { n: num(y.n), bad: isBadWord(k) }; }
        for (const [pid, l] of Object.entries(x.mine && typeof x.mine === 'object' ? x.mine : {})) if (pids.has(pid) && Array.isArray(l)) mine[pid] = l.slice(0, s.max).map(cloudWord).filter(Boolean);
        const hidden = (Array.isArray(x.hidden) ? x.hidden : []).slice(0, CLOUD_MAX).map(cloudWord).filter(Boolean);
        this.stepState[s.id] = { words, pending, hidden, mine, n: num(x.n) };
      }
      if (s.type === 'wheel') {
        const c = x.current && typeof x.current === 'object' ? x.current : null;
        this.stepState[s.id] = {
          source: WHEEL_SOURCES.includes(x.source) ? x.source : s.source,
          draws: Number.isInteger(x.draws) && x.draws >= 0 ? Math.min(x.draws, 1e6) : 0,
          given: listOf(x.given),
          qi: Number.isInteger(x.qi) && x.qi >= 0 ? Math.min(x.qi, 1000) : 0, now: typeof x.now === 'string' ? str(x.now, 80) : null,
          // o giro que estava na tela volta já parado
          current: c && Number.isInteger(c.index) && Number.isInteger(c.count) && c.index >= 0 && c.index < c.count ? {
            id: Number(c.id) || 0, source: WHEEL_SOURCES.includes(c.source) ? c.source : 'sala', count: c.count, index: c.index, startedAt: 0, revealAt: 0,
            labels: Array.isArray(c.labels) && c.labels.length === c.count ? listOf(c.labels) : null,
            result: str(c.result, 80), to: c.to ? str(c.to, 80) : null, prize: str(c.prize, 80), code: WIN_CODE_RE.test(c.code) ? c.code : null, pid: pids.has(c.pid) ? c.pid : null,
          } : null,
        };
      }
      if (s.type === 'quiz' && x.gave) this.stepState[s.id] = { gave: true };
    }
  }

  _stepResult(s) {
    if (s.type === 'opinion') {
      const st = this.stepState[s.id];
      return { opinion: st ? { options: opinionOptions(s), counts: this.opinionCounts(s) } : null };
    }
    if (s.type === 'wheel') return { draws: this.stepState[s.id] ? this.stepState[s.id].draws : 0 };
    if (s.type === 'break') {
      const st = this.stepState[s.id];
      return { breakMin: s.min, ran: !!(st && st.stage === 'clock'), races: st && st.race ? 1 : 0, runners: st && st.race ? st.race.runners.length : 0 };
    }
    if (s.type === 'cloud') {
      const st = this.stepState[s.id];
      return { cloud: st ? { words: this.cloudTop(s, 200), received: st.n, people: Object.keys(st.mine).length } : null };
    }
    return {};
  }

  // Resultado de um quiz do roteiro (mesmo formato do KaHiro: vai para a aba do quiz no Excel)
  quizResult(s) {
    const run = this.step === s && this.inQuiz()
      ? { questions: this.questions, stats: Object.fromEntries([...this.participants.values()].map(p => [p.id, p])) }
      : this.quizRuns[s.id];
    if (!run) return null;
    const people = [...this.participants.values()].map(p => ({ ...zeroStats(), ...(run.stats[p.id] || {}), id: p.id, name: p.name, joinedAt: p.joinedAt }));
    const qs = run.questions;
    return {
      title: s.title,
      speedScoring: s.quiz.settings.speedScoring,
      questions: qs.map(q => ({ id: q.id, text: q.text, points: q.points, timeLimit: q.timeLimit, multiple: q.multiple, options: q.options.map(o => ({ id: o.id, text: o.text, correct: o.correct })) })),
      participants: rank(people).filter(({ p }) => Object.keys(p.answers || {}).length).map(({ p, rank: r }) => ({
        rank: r, name: p.name, score: p.score, correctCount: p.correctCount, joinedAt: new Date(p.joinedAt).toISOString(),
        answers: JSON.parse(JSON.stringify(p.answers || {})),
      })),
    };
  }

  toResult() {
    const iso = t => (t ? new Date(t).toISOString() : null);
    return {
      kind: 'event',
      sessionId: this.sessionId,
      code: this.code,
      eventId: this.ev.id,
      quizTitle: this.ev.title, // nome usado nas listas de resultados do /admin
      eventTitle: this.ev.title,
      startedAt: iso(this.startedAt),
      endedAt: iso(this.endedAt),
      questions: [],
      participants: [...this.participants.values()].sort((a, b) => a.joinedAt - b.joinedAt).map(p => ({ name: p.name, joinedAt: iso(p.joinedAt), answers: {} })),
      steps: this.ev.steps.map(s => {
        const r = { id: s.id, type: s.type, title: s.title };
        if (s.type === 'quiz') r.quiz = this.quizResult(s);
        if (this._stepResult) Object.assign(r, this._stepResult(s));
        return r;
      }),
      winners: this.winners.map(w => ({ name: w.name, prize: w.prize || '', origin: w.origin, code: w.code, at: iso(w.at) })),
    };
  }
}

function createEventSession(io, ev, code) {
  const { ev: e, images } = extractEventImages(ev, code);
  return new EventSession(io, e, code, images);
}

// Restaura um evento a partir da cópia guardada no navegador do apresentador (servidor reiniciou ou "dormiu")
function restoreEvent(manager, snap) {
  const bad = msg => Object.assign(new Error(msg), { status: 400 });
  const ev = normalizeEvent(snap.ev);
  if (!ev.steps.length) throw bad('Cópia do evento inválida (roteiro vazio).');
  let phase = EVENT_PHASES.includes(snap.phase) ? snap.phase : 'lobby';
  let cur = Number.isInteger(snap.cur) ? snap.cur : -1;
  if (phase === 'ended') cur = ev.steps.length;
  else if (phase === 'lobby') cur = -1;
  else if (cur < 0 || cur >= ev.steps.length) { phase = 'lobby'; cur = -1; }
  const step = ev.steps[cur];
  if (step && (QUIZ_PHASES.has(phase) !== (step.type === 'quiz') || (!QUIZ_PHASES.has(phase) && phase !== step.type))) { phase = 'lobby'; cur = -1; }
  // a parte do quiz em andamento passa pela mesma validação das salas de quiz
  const quizPhase = QUIZ_PHASES.has(phase);
  const d = sanitizeSnapshot({ ...snap, phase: quizPhase ? (phase === 'podium' ? 'reveal' : phase) : 'lobby', quiz: quizPhase ? snap.quiz : { title: ev.title, questions: [] } });
  const code = d.code;
  const cur0 = manager.sessions.get(code);
  if (cur0) {
    if (cur0.sessionId === d.sessionId) return { session: cur0, restored: false };
    throw Object.assign(new Error('Já existe outra sessão ativa com esse código.'), { status: 409 });
  }
  if (Date.now() - d.createdAt > MAX_AGE_MS) throw Object.assign(new Error('Esta sessão tem mais de 24 horas e não pode ser restaurada.'), { status: 410 });
  const s = createEventSession(manager.io, ev, code);
  if (quizPhase) {
    const { quiz, images } = extractImages(d.quiz, code);
    quiz.branding = null;
    for (const [k, v] of images) s.images.set(k, v);
    s.quiz = quiz;
  }
  s.applySnapshot(d);
  if (quizPhase) s.phase = phase;
  else { s.phase = phase; s.index = -1; }
  s.cur = cur;
  if (phase === 'ended') s.endedAt = d.endedAt || Date.now();
  s.excludeWinners = snap.excludeWinners !== false;
  s.showJoin = !!snap.showJoin;
  s.avatars = {};
  const pidSet = new Set(d.participants.map(p => p.id));
  for (const [pid, a] of Object.entries(snap.avatars && typeof snap.avatars === 'object' ? snap.avatars : {})) {
    const av = a && cleanAvatar(a.av), name = a && cleanName(a.name).slice(0, 24);
    if (pidSet.has(pid) && av && name.length >= 2) s.avatars[pid] = { av, name };
  }
  s.quizRuns = sanitizeRuns(snap.quizRuns, ev, d.participants);
  if (s._restoreState) s._restoreState(snap.stepState, d.participants);
  s.winners = sanitizeWinners(snap.winners, d.participants);
  // corrida em andamento: os ganhadores continuam escondidos até a chegada
  for (const st of Object.values(s.stepState)) {
    if (!st || !st.race || Date.now() >= st.race.endsAt) continue;
    for (const z of st.race.prizes) { const w = s.winners.find(x => x.code === z.code); if (w) w.revealAt = st.race.endsAt; }
  }
  s._raceTimers();
  manager.sessions.set(code, s);
  return { session: s, restored: true };
}

function sanitizeRuns(runs, ev, participants) {
  const out = {};
  if (!runs || typeof runs !== 'object') return out;
  const pids = new Set(participants.map(p => p.id));
  for (const s of ev.steps) {
    const r = runs[s.id];
    if (s.type !== 'quiz' || !r || typeof r !== 'object' || !Array.isArray(r.questions)) continue;
    // as perguntas da rodada (na ordem sorteada) precisam ser as do quiz da etapa
    const byId = new Map(s.quiz.questions.map(q => [q.id, q]));
    const qs = r.questions.map(q => q && byId.get(q.id)).filter(Boolean);
    if (!qs.length) continue;
    const stats = {};
    if (r.stats && typeof r.stats === 'object') {
      for (const [pid, x] of Object.entries(r.stats)) {
        if (!pids.has(pid) || !x || typeof x !== 'object') continue;
        const num = v => (Number.isFinite(v) && v >= 0 ? Math.min(v, 1e10) : 0);
        const answers = {};
        for (const [qid, a] of Object.entries(x.answers && typeof x.answers === 'object' ? x.answers : {})) {
          const q = byId.get(qid);
          if (!q || !a || !Array.isArray(a.ids)) continue;
          const valid = new Set(q.options.map(o => o.id));
          const ids = a.ids.map(String).filter(i => valid.has(i));
          if (ids.length) answers[qid] = { ids, elapsedMs: num(a.elapsedMs), correct: !!a.correct, points: Math.round(num(a.points)) };
        }
        stats[pid] = { ...zeroStats(), score: Math.round(num(x.score)), correctCount: Math.round(num(x.correctCount)), correctTimeMs: num(x.correctTimeMs), answers, shownScore: Math.round(num(x.shownScore)) };
      }
    }
    out[s.id] = { questions: qs, index: Math.min(Math.max(Number.isInteger(r.index) ? r.index : 0, 0), qs.length - 1), done: !!r.done, stats };
  }
  return out;
}

const WIN_CODE_RE = /^HZ-\d{4,6}$/;
function sanitizeWinners(list, participants) {
  const pids = new Set(participants.map(p => p.id));
  return (Array.isArray(list) ? list : []).slice(0, 1000).filter(w => w && typeof w === 'object' && WIN_CODE_RE.test(w.code) && str(w.name, 80)).map(w => ({
    name: str(w.name, 80), prize: str(w.prize, 80), origin: str(w.origin, 80), code: w.code,
    pid: pids.has(w.pid) ? w.pid : null, at: Number.isFinite(w.at) ? w.at : Date.now(), revealAt: 0, // giro interrompido: já revelado
  }));
}

module.exports = { raceX, racePositions, AVATAR, cleanAvatar, isBadWord, cloudWord, opinionOptions, normalizeEvent, validateEvent, EventSession, createEventSession, restoreEvent, STEP_TYPES, EVENT_PHASES, SLIDE_KINDS, QUIZ_PHASES, str, MAX_PARTICIPANTS };
