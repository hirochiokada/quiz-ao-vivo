'use strict';
// Servidor do Hirozilla (até a 4.4: KaHiro).
// Não grava nada em disco: os quizzes ficam no navegador do apresentador e são enviados
// ao iniciar uma sessão. Assim funciona em hospedagens gratuitas (ex.: Render), cujo disco é apagado.
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const QRCode = require('qrcode');
const { Server } = require('socket.io');
const { nanoid } = require('nanoid');

const { normalizeQuiz, validateForLive, dropBlankQuestions } = require('./quiz');
const { SessionManager, MAX_PARTICIPANTS } = require('./session');
const { toCsv, toXlsx, fileName } = require('./export');
const { readNameList, readQuestionsSheet, buildTemplate, SheetFileError, MSG: SHEET_MSG, MAX_BYTES } = require('./sheet');
const { loadConfig } = require('./config');
const { normalizeEvent, validateEvent } = require('./event');
const { createLoginLimiter } = require('./loginlimit');

// configuração: o servidor NÃO sobe sem ADMIN_PASSWORD válida
const { config, errors: configErrors, warnings: configWarnings } = loadConfig(process.env);
configWarnings.forEach(w => console.warn('[aviso] ' + w));
if (configErrors.length) {
  configErrors.forEach(e => console.error('[erro de configuração] ' + e));
  console.error('O servidor não foi iniciado. Corrija as variáveis de ambiente acima e inicie de novo.');
  process.exit(1);
}

const PORT = Number(process.env.PORT || 3000);
const APP_VERSION = require('./package.json').version; // única fonte do número da versão
const ADMIN_PASSWORD = config.adminPassword;
const PUBLIC_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');

const app = express();
try {
  // quantos proxies há na frente (Render = 1). Define qual IP o Express considera o do cliente (req.ip).
  app.set('trust proxy', config.trustProxy);
} catch (e) {
  console.error(`[erro de configuração] TRUST_PROXY="${process.env.TRUST_PROXY}" é inválido: use um número (ex.: 1), true/false ou uma lista de IPs/sub-redes.`);
  process.exit(1);
}
app.disable('x-powered-by');
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 1e5,
  pingInterval: 20000,
  pingTimeout: 25000,
  cors: { origin: false },
});
const sessions = new SessionManager(io);

// ---------------- autenticação do apresentador
const adminTokens = new Map(); // token -> expira em
const TOKEN_TTL = 24 * 3600e3;
const checkToken = t => {
  const exp = t && adminTokens.get(t);
  if (!exp) return false;
  if (exp < Date.now()) { adminTokens.delete(t); revokeHostSockets(t); return false; }
  return true;
};
const safeEqual = (a, b) => {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
};
// o token só é aceito no cabeçalho Authorization (nunca na URL, para não vazar em histórico, logs ou Referer)
function requireAdmin(req, res, next) {
  const h = req.get('authorization') || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!checkToken(t)) return res.status(401).json({ error: 'Faça login novamente.' });
  req.adminToken = t;
  next();
}

const smallJson = express.json({ limit: '100kb' });
const bigJson = express.json({ limit: '25mb' }); // quizzes com imagens embutidas

// limite de tentativas de login por IP (padrão: 5 erradas em 15 min → bloqueio de 15 min)
const loginLimiter = createLoginLimiter({ maxAttempts: config.loginMaxAttempts, windowMs: config.loginWindowMs, blockMs: config.loginBlockMs });
setInterval(() => {
  loginLimiter.sweep();
  for (const [t, exp] of adminTokens) if (exp < Date.now()) { adminTokens.delete(t); revokeHostSockets(t); }
  for (const [code, q] of controlQrs) if (q.exp < Date.now()) controlQrs.delete(code);
}, 60e3).unref();
// Telas do apresentador (telão, controles, modo simples) autenticadas com um token que deixou de valer (logout ou
// expirado) saem da sala: host:state e host:snapshot (com tokens e respostas dos participantes) só vão a quem tem
// token válido. A tela recebe "host:revoked" (o telão mostra só a mensagem neutra; o controle pede login).
function revokeHostSockets(token) {
  for (const socket of io.sockets.sockets.values()) {
    if (!socket.data.host || socket.data.token !== token) continue;
    leaveHostRoom(socket);
    socket.emit('host:revoked');
  }
}
function leaveHostRoom(socket) {
  const s = sessions.get(socket.data.hostCode);
  if (s) s.removeScreen(socket);
  socket.data.host = false;
  socket.data.hostCode = null;
  socket.data.token = null;
}
const tooManyAttempts = (res, retryAfterSec) => {
  const min = Math.max(1, Math.ceil(retryAfterSec / 60));
  res.set('Retry-After', String(retryAfterSec)).status(429)
    .json({ error: `Muitas tentativas. Tente de novo em ${min} minuto${min === 1 ? '' : 's'}.`, retryAfter: retryAfterSec });
};

app.post('/api/login', smallJson, (req, res) => {
  const ip = req.ip || 'desconhecido';
  const blocked = loginLimiter.check(ip);
  if (blocked) return tooManyAttempts(res, blocked.retryAfterSec);
  if (!safeEqual(req.body && req.body.password || '', ADMIN_PASSWORD)) {
    // contado na hora (síncrono): tentativas em paralelo não escapam do limite
    const r = loginLimiter.fail(ip);
    if (r.blocked) console.warn(`[login] ${new Date().toISOString()} IP ${ip} bloqueado por ${Math.round(config.loginBlockMs / 60e3)} min após ${r.attempts} tentativas erradas.`);
    return setTimeout(() => res.status(401).json({ error: 'Senha incorreta.' }), 400);
  }
  loginLimiter.success(ip);
  const t = nanoid(32);
  adminTokens.set(t, Date.now() + TOKEN_TTL);
  res.json({ token: t });
});
app.get('/api/me', requireAdmin, (req, res) => res.json({ ok: true }));
// público: só o número da versão (package.json é a única fonte), para o rodapé do /admin e a tela de login
app.get('/api/version', (req, res) => res.set('Cache-Control', 'no-cache').json({ version: APP_VERSION }));
// "Sair" invalida o token também no servidor
app.post('/api/logout', requireAdmin, (req, res) => {
  adminTokens.delete(req.adminToken);
  revokeHostSockets(req.adminToken);
  res.json({ ok: true });
});

// ---------------- sessões
app.post('/api/sessions', requireAdmin, bigJson, (req, res) => {
  // 3.3.1: perguntas totalmente em branco (a que o editor cria sozinho) são descartadas antes de validar
  const quiz = dropBlankQuestions(normalizeQuiz((req.body && req.body.quiz) || {}, null));
  // 3.3.0 (D4): a sala pode ser aberta com 0 perguntas; os demais erros continuam valendo
  const errors = validateForLive(quiz, { allowNoQuestions: true });
  if (errors.length) return res.status(400).json({ error: 'Corrija o quiz antes de iniciar.', errors });
  const s = sessions.create(quiz);
  res.json({ code: s.code });
});
// 5.0: sala de um evento do Hirozilla (roteiro com slides e dinâmicas). Os slides não vêm: só o tipo e o título de cada etapa.
app.post('/api/events', requireAdmin, bigJson, (req, res) => {
  const ev = normalizeEvent((req.body && req.body.event) || {});
  const errors = validateEvent(ev);
  if (errors.length) return res.status(400).json({ error: 'Corrija o evento antes de apresentar.', errors });
  const s = sessions.createEvent(ev);
  console.log(`[evento] ${s.code} aberto: ${ev.steps.length} etapas.`);
  res.json({ code: s.code });
});
const iso = t => (t ? new Date(t).toISOString() : null);
app.get('/api/sessions', requireAdmin, (req, res) => res.json(sessions.list().map(s => ({
  code: s.code, title: s.kind === 'event' ? s.ev.title : s.quiz.title, phase: s.phase, participants: s.participants.size,
  kind: s.kind || 'quiz', eventId: s.kind === 'event' ? s.ev.id : undefined,
  displays: s.displaysCount(), // telões (ou modo simples) conectados: situação na tela de lançamento (T01)
  questions: s.questions.length, // total de perguntas da sessão (3.3.0, Painel: selo e importação)
  sessionId: s.sessionId,
  createdAt: iso(s.createdAt), startedAt: iso(s.startedAt), endedAt: iso(s.endedAt),
  expiresAt: iso(s.expiresAt()), // até quando fica no servidor (se ele não reiniciar antes)
}))));
// restaura uma sessão a partir da cópia guardada no navegador do telão (servidor reiniciou ou "dormiu")
app.delete('/api/sessions/:code', requireAdmin, (req, res) => {
  if (!sessions.remove(req.params.code)) return res.status(404).json({ error: 'Sala não encontrada.' });
  res.json({ ok: true });
});
app.post('/api/sessions/restore', requireAdmin, bigJson, (req, res) => {
  try {
    const { session: s, restored } = sessions.restore(req.body && req.body.snapshot);
    if (restored) console.log(`[sessão] ${s.code} restaurada pelo apresentador: ${s.participants.size} participantes, fase ${s.phase}.`);
    res.json({ code: s.code, restored });
  } catch (e) {
    if (!e.status) console.error(e);
    res.status(e.status || 400).json({ error: e.status ? e.message : 'Não foi possível restaurar a sessão.' });
  }
});
// ---------------- QR do controle no celular (4.1, T06)
// Token de uso único (192 bits), só na memória do servidor, válido por 10 min, um por sala (gerar outro invalida o
// anterior). Vai no FRAGMENTO do link do QR (#c=...), que o navegador não envia ao servidor nem põe no Referer;
// a página do controle lê, apaga da barra de endereço e envia no corpo de um POST autenticado (login do admin).
// Nunca há uma URL GET pública com o token, e ele nunca é escrito no log.
const CONTROL_QR_TTL = 10 * 60e3;
const QR_EXPIRED_MSG = 'Este QR do controle expirou. Gere outro no notebook, em Sala aberta.';
const controlQrs = new Map(); // código da sala -> { token, exp }
const publicBase = req => PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
app.post('/api/sessions/:code/control-qr', requireAdmin, async (req, res) => {
  const s = sessions.get(req.params.code);
  if (!s) return res.status(404).json({ error: 'Sala não encontrada.', notFound: true });
  const token = crypto.randomBytes(24).toString('base64url');
  const exp = Date.now() + CONTROL_QR_TTL;
  controlQrs.set(s.code, { token, exp });
  const svg = await QRCode.toString(`${publicBase(req)}/controle/${s.code}#c=${token}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  res.set('Cache-Control', 'no-store').json({ svg, expiresAt: new Date(exp).toISOString(), ttlMs: CONTROL_QR_TTL });
});
app.post('/api/control-qr/redeem', requireAdmin, smallJson, (req, res) => {
  const code = String((req.body && req.body.code) || '').toUpperCase();
  const token = String((req.body && req.body.token) || '');
  const q = controlQrs.get(code);
  // usado, substituído, expirado, de outra sala ou anterior a um reinício: a mesma mensagem, sem revelar nada da sala
  if (!q || !token || q.exp < Date.now() || !safeEqual(token, q.token) || !sessions.get(code)) {
    return res.set('Cache-Control', 'no-store').status(410).json({ error: QR_EXPIRED_MSG, expired: true });
  }
  controlQrs.delete(code); // uso único
  res.set('Cache-Control', 'no-store').json({ ok: true, code });
});

// ---------------- perguntas pela planilha (3.3.0)
// Importa a aba Perguntas de um .xlsx na sessão em sala de espera. O arquivo vem como corpo binário (até 1 MB),
// é lido só em memória e nunca gravado em disco. Tudo ou nada: com qualquer erro, a sessão não muda.
const STARTED_MSG = 'O quiz já começou. Não é possível trocar as perguntas.';
const sheetBody = express.raw({ type: () => true, limit: MAX_BYTES });
const findLobby = (req, res, next) => {
  const s = sessions.get(req.params.code);
  if (!s) return res.status(404).json({ error: 'Sala não encontrada.', notFound: true }); // nenhuma sessão nova é criada
  if (s.kind === 'event') return res.status(409).json({ error: 'Esta sala é de um evento. Edite o quiz em Montar.' });
  if (s.phase !== 'lobby') return res.status(409).json({ error: STARTED_MSG });
  req.liveSession = s;
  next();
};
const readSheetBody = (req, res, next) => sheetBody(req, res, err => {
  if (!err) return next();
  if (err.type === 'entity.too.large' || err.status === 413) return res.status(413).json({ error: SHEET_MSG.big, previous: req.liveSession.quiz.questions.length });
  next(err);
});
app.post('/api/sessions/:code/import', requireAdmin, findLobby, readSheetBody, async (req, res) => {
  const s = req.liveSession;
  const previous = s.quiz.questions.length;
  let out;
  try {
    out = await readQuestionsSheet(Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0));
  } catch (e) {
    if (e instanceof SheetFileError) return res.status(e.status).json({ error: e.message, previous });
    console.error(e);
    return res.status(400).json({ error: SHEET_MSG.unreadable, previous });
  }
  if (out.errors) return res.status(400).json({ error: 'A planilha tem erros. Nada foi trocado.', errors: out.errors, previous });
  // a leitura é assíncrona: confere de novo se a sala ainda existe e continua na sala de espera
  if (sessions.get(s.code) !== s) return res.status(404).json({ error: 'Sala não encontrada.', notFound: true });
  const prev = s.importQuestions(out.questions);
  if (prev === null) return res.status(409).json({ error: STARTED_MSG });
  const warnings = [...out.warnings];
  if (out.hasSettingsSheet) warnings.push(SHEET_MSG.settingsIgnored); // D6
  if (s.settings.shuffleQuestions) warnings.push(SHEET_MSG.shuffle);
  const letters = q => q.options.map((o, i) => (o.correct ? 'ABCDEF'[i] : null)).filter(Boolean);
  console.log(`[sessão] ${s.code}: ${out.questions.length} perguntas importadas pela planilha (antes ${prev}).`);
  res.json({
    imported: out.questions.length,
    previous: prev,
    participants: s.participants.size,
    preview: out.questions.slice(0, 3).map(q => ({ text: q.text, correct: letters(q), timeLimit: q.timeLimit, points: q.points })),
    warnings,
    shuffleQuestions: !!s.settings.shuffleQuestions,
    questions: out.questions, // na ordem da planilha, com os ids da sessão (para o quiz salvo no navegador, X12)
  });
});
// 5.0: lista de nomes ou brindes da roleta tirada de um .xlsx ou .csv (só lida em memória; nada fica no servidor)
app.post('/api/names/parse', requireAdmin, (req, res, next) => sheetBody(req, res, err => {
  if (!err) return next();
  if (err.type === 'entity.too.large' || err.status === 413) return res.status(413).json({ error: 'O arquivo passa de 1 MB. Deixe só a coluna dos nomes e envie de novo.' });
  next(err);
}), async (req, res) => {
  try {
    const r = await readNameList(Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0));
    if (!r.items.length) return res.status(400).json({ error: 'Não encontramos nomes. Deixe os nomes na primeira coluna (ou numa coluna chamada "Nome").' });
    res.json(r);
  } catch (e) {
    if (e instanceof SheetFileError) return res.status(e.status).json({ error: e.message });
    console.error(e);
    res.status(400).json({ error: SHEET_MSG.unreadable });
  }
});
// modelo de planilha para baixar (o token vai no cabeçalho, nunca na URL)
app.get('/api/sheet-template.xlsx', requireAdmin, async (req, res) => {
  const buf = await buildTemplate();
  res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').set('Cache-Control', 'no-store');
  res.attachment('modelo-quizhiro.xlsx');
  res.send(buf);
});

app.get('/api/sessions/:code/result', requireAdmin, (req, res) => {
  const s = sessions.get(req.params.code);
  if (!s) return res.status(404).json({ error: 'Sessão não encontrada.' });
  res.json(s.toResult());
});

// exportação: de uma sessão ativa (GET) ou de um resultado guardado no navegador (POST)
async function sendExport(res, result, fmt) {
  if (fmt === 'csv') {
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.attachment(fileName(result, 'csv'));
    return res.send(toCsv(result));
  }
  const buf = await toXlsx(result);
  res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.attachment(fileName(result, 'xlsx'));
  res.send(Buffer.from(buf));
}
const validResult = r => r && Array.isArray(r.questions) && Array.isArray(r.participants);
app.get('/api/export/:code.:fmt', requireAdmin, async (req, res) => {
  if (!['csv', 'xlsx'].includes(req.params.fmt)) return res.status(404).end();
  const s = sessions.get(req.params.code);
  if (!s) return res.status(404).json({ error: 'Sessão não encontrada.' });
  await sendExport(res, s.toResult(), req.params.fmt);
});
app.post('/api/export.:fmt', requireAdmin, bigJson, async (req, res) => {
  if (!['csv', 'xlsx'].includes(req.params.fmt)) return res.status(404).end();
  if (!validResult(req.body)) return res.status(400).json({ error: 'Resultado inválido.' });
  try { await sendExport(res, req.body, req.params.fmt); } catch (e) { res.status(400).json({ error: 'Resultado inválido.' }); }
});

// público: usado pela tela de entrada, pelo QR Code e pelas imagens
const joinUrl = (req, code) => `${PUBLIC_URL || `${req.protocol}://${req.get('host')}`}/j/${code}`;
app.get('/api/sessions/:code/info', (req, res) => {
  const s = sessions.get(req.params.code);
  if (!s) return res.status(404).json({ error: 'Sala não encontrada. Confira o código.' });
  // tema do celular (tela de nome e "Este quiz já foi encerrado"): visão sem imagem de fundo, em todas as fases (4.2, C01)
  if (s.kind === 'event') return res.json({ code: s.code, title: s.ev.title, coverImage: null, phase: s.phase, locked: s.locked, joinUrl: joinUrl(req, s.code), branding: null, event: true });
  res.json({ code: s.code, title: s.quiz.title, coverImage: s.quiz.coverImage, phase: s.phase, locked: s.locked, joinUrl: joinUrl(req, s.code), branding: s.brandPlayer });
});
app.get('/api/sessions/:code/qr.svg', async (req, res) => {
  const s = sessions.get(req.params.code);
  if (!s) return res.status(404).end();
  const svg = await QRCode.toString(joinUrl(req, s.code), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  res.set('Content-Type', 'image/svg+xml').set('Cache-Control', 'private, max-age=3600').send(svg);
});
app.get('/img/:code/:id', (req, res) => {
  const s = sessions.get(req.params.code);
  const img = s && s.images.get(req.params.id);
  if (!img) return res.status(404).end();
  res.set('Content-Type', img.type).set('X-Content-Type-Options', 'nosniff').set('Cache-Control', 'public, max-age=86400, immutable').send(img.buf);
});

// ---------------- páginas e arquivos estáticos
// todos os arquivos ficam na mesma pasta; só os listados aqui são públicos
const pub = __dirname;
const page = f => (req, res) => res.sendFile(path.join(pub, f));
const STATIC = {
  '/css/app.css': 'app.css', '/css/play.css': 'play.css',
  '/js/common.js': 'common.js', '/js/play-ui.js': 'play-ui.js', '/js/editor.js': 'editor.js', '/js/host.js': 'host.js',
  '/js/live.js': 'live.js', '/js/control.js': 'control.js',
  '/js/contrast.js': 'contrast.js', '/js/branding.js': 'branding.js',
  '/js/hz.js': 'hz.js', '/js/evento.js': 'evento.js', '/js/aovivo.js': 'aovivo.js', '/css/hz.css': 'hz.css',
  '/exemplo.json': 'exemplo.json', '/favicon.svg': 'favicon.svg', '/simbolo.svg': 'simbolo.svg',
  // licenças das fontes (SIL OFL 1.1), distribuídas junto
  '/fonts/OFL.txt': 'fonts/OFL.txt', '/fonts/OFL-montserrat.txt': 'fonts/OFL-montserrat.txt',
  '/fonts/OFL-domine.txt': 'fonts/OFL-domine.txt', '/fonts/OFL-oswald.txt': 'fonts/OFL-oswald.txt',
  '/fonts/OFL-outfit.txt': 'fonts/OFL-outfit.txt',
};
for (const [url, file] of Object.entries(STATIC)) {
  app.get(url, (req, res) => res.set('Cache-Control', 'public, max-age=600').sendFile(path.join(pub, file)));
}
// Fontes auto-hospedadas (nenhuma requisição a domínio externo): Atkinson (identidade 3.0) e as 3 da capa (3.1.0).
// O navegador só baixa a fonte que a capa usa. Cache longo: se o arquivo mudar, troque também o nome (e a URL em app.css).
const FONTS = {
  '/fonts/atkinson-next-var.woff2': 'fonts/atkinson-next-var.woff2', '/fonts/montserrat-latin-var.woff2': 'fonts/montserrat-latin-var.woff2',
  '/fonts/domine-var.woff2': 'fonts/domine-var.woff2', '/fonts/oswald-var.woff2': 'fonts/oswald-var.woff2',
  '/fonts/outfit-var.woff2': 'fonts/outfit-var.woff2',
};
for (const [url, file] of Object.entries(FONTS)) {
  app.get(url, (req, res) => res.set('Cache-Control', 'public, max-age=31536000, immutable').type('font/woff2').sendFile(path.join(pub, file)));
}
// 5.0: pdf.js (importar PowerPoint salvo em PDF) servido do pacote instalado; o PDF é lido só no navegador do apresentador.
// Versão fixa no package.json: se mudar, o nome não muda, então o cache é curto.
const PDFJS_DIR = path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'legacy', 'build');
for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
  app.get('/js/' + f, (req, res) => res.set('Cache-Control', 'public, max-age=86400').type('text/javascript').sendFile(path.join(PDFJS_DIR, f)));
}
app.get('/', (req, res) => res.redirect('/admin'));
app.get('/admin', page('admin.html'));
app.get('/admin/manual', page('manual.html')); // 5.4: manual de uso (só texto, sem dados)
app.get('/admin/quiz/:id', page('editor.html'));
app.get('/admin/preview/:id', page('preview.html'));
// 4.1: "Como você vai apresentar?" (T01), telão (T03; ?modo=simples = uma tela só, T08) e controle (T04/T07)
app.get('/admin/sala/:code', page('launch.html'));
// 5.0 (Hirozilla): montar o evento e apresentar (telão e controle na mesma janela; no celular, só o controle)
app.get('/admin/evento/:id', page('evento.html'));
app.get('/admin/ao-vivo/:code', page('aovivo.html'));
app.get('/admin/resultado/:sid', page('resultado.html')); // resultado de um evento (salvo no navegador)
app.get('/host/:code', page('host.html'));
app.get('/controle/:code', page('control.html'));
// teste de carga: desligado por padrão (ENABLE_LOAD_TEST). A página é só uma casca; o código dos robôs
// vem de uma rota que exige token de administrador válido, conferido no servidor.
if (config.enableLoadTest) {
  const stressJs = fs.readFileSync(path.join(pub, 'stress.js'), 'utf8');
  app.get('/teste-carga', page('stress.html'));
  app.get('/api/load-test/stress.js', requireAdmin, (req, res) => {
    res.set('Content-Type', 'application/javascript; charset=utf-8').set('Cache-Control', 'no-store')
      .send(`const MAX_BOTS = ${MAX_PARTICIPANTS};\n${stressJs}`);
  });
}
app.get('/join', page('play.html'));
app.get('/j/:code', page('play.html'));
app.get('/favicon.ico', (req, res) => res.status(204).end());
app.get('/healthz', (req, res) => res.json({ ok: true, sessions: sessions.list().length }));

// erros não tratados (ex.: JSON inválido, corpo grande demais): resposta JSON genérica, sem stack nem caminhos
// do servidor, qualquer que seja o NODE_ENV. O detalhe fica só no log.
// Erros do cliente (4xx, ex.: 400 JSON inválido, 413 corpo grande) mantêm o status; o resto vira 500.
app.use((err, req, res, next) => {
  const st = Number(err.status || err.statusCode);
  const status = st >= 400 && st < 500 ? st : 500;
  console.error(`[erro] ${new Date().toISOString()} ${req.method} ${req.path} → ${status}:`, status === 500 ? err : err.message);
  if (res.headersSent) return next(err);
  const msg = status === 500 ? 'Erro interno no servidor.' : status === 413 ? 'Conteúdo grande demais.' : 'Requisição inválida.';
  res.status(status).json({ error: msg });
});

// ---------------- tempo real
io.on('connection', socket => {
  // role (4.1, T02): "display" (telão, só exibição), "control" (controle) ou "simple" (modo simples, como a 4.0).
  // Sem role ou desconhecido = "simple". snapshot: false = não recebe a cópia de segurança (controle no celular e
  // abas de reserva do notebook, T09); sem o campo, recebe (compatível com a 4.0). remote: true = controle no celular
  // (nunca recebe a cópia). O telão só recebe a cópia quando não há controle do notebook nem modo simples (B3).
  socket.on('host:watch', ({ code, token, role, snapshot, remote } = {}, ack) => {
    if (!checkToken(token)) return ack && ack({ error: 'Faça login novamente.' });
    const s = sessions.get(code);
    if (!s) return ack && ack({ error: 'Sessão não encontrada (o servidor pode ter sido reiniciado).', notFound: true });
    if (socket.data.host && socket.data.hostCode !== s.code) leaveHostRoom(socket);
    socket.data.host = true;
    socket.data.hostCode = s.code;
    socket.data.token = token;
    // a cópia de segurança imediata para a aba dona sai de addScreen (syncBackup), só para quem pode recebê-la
    const r = s.addScreen(socket, role, snapshot !== false, remote === true);
    socket.emit('host:state', s.viewForRole(r));
    ack && ack({ ok: true });
  });

  // a aba dona da cópia mudou (Web Locks, T09): passa a receber (ou deixa de receber) a cópia de segurança
  socket.on('host:backup', ({ on } = {}) => {
    if (!socket.data.host || !checkToken(socket.data.token)) return;
    const s = sessions.get(socket.data.hostCode);
    if (s) s.setBackup(socket, !!on);
  });
  // N1: "Tentar de novo" do aviso "Cópia de segurança parada" (qualquer controle, inclusive o do celular)
  socket.on('host:backup-retry', () => {
    if (!socket.data.host || !checkToken(socket.data.token)) return;
    const s = sessions.get(socket.data.hostCode);
    if (s && s.roleFor(socket) && s.roleFor(socket) !== 'display') s.retryBackup();
  });
  // a aba dona informa se gravou a cópia e se salvou o resultado; o controle mostra (o telão nunca mostra).
  // O telão só informa quando é ele quem guarda a cópia (B3): não muda a situação mostrada por um controle do notebook.
  socket.on('host:report', (r = {}) => {
    if (!socket.data.host || !checkToken(socket.data.token)) return;
    const s = sessions.get(socket.data.hostCode);
    if (s && s.canReport(socket)) s.setReport(r);
  });

  socket.on('host:action', ({ action, payload } = {}, ack) => {
    if (!socket.data.host) return ack && ack({ error: 'Não autorizado.' });
    if (!checkToken(socket.data.token)) return ack && ack({ error: 'Faça login novamente.' }); // ex.: saiu no /admin
    const s = sessions.get(socket.data.hostCode);
    if (!s) return ack && ack({ error: 'Sessão não encontrada.' });
    // T02: o telão só executa os atalhos de reserva (avançar com a etapa, pausar e retomar)
    if (!s.canDo(s.roleFor(socket), action, payload)) return ack && ack({ error: 'Não autorizado.' });
    try {
      const done = s.action(action, payload);
      // T05: repetido por outro controle (etapa já mudou) = ignorado, sem erro
      ack && ack(done === false ? { ok: true, ignored: true } : { ok: true });
    } catch (e) {
      if (e && e.userMessage) return ack && ack({ error: e.message }); // ex.: roleta sem nomes
      console.error(e); ack && ack({ error: 'Falha ao executar a ação.' });
    }
  });


  socket.on('join', ({ code, name, token } = {}, ack) => {
    if (typeof ack !== 'function') return;
    const s = sessions.get(code);
    if (!s) return ack({ error: 'Sala não encontrada. Confira o código.', notFound: true });
    if (socket.data.pid && socket.data.code === s.code) return ack({ error: 'Já conectado.' });
    ack(s.join(socket, { name, token }));
  });

  socket.on('answer', ({ optionIds, trocas } = {}, ack) => {
    if (typeof ack !== 'function') return;
    const s = socket.data.code && sessions.get(socket.data.code);
    if (!s || !socket.data.pid) return ack({ error: 'Você não está em uma sala.' });
    ack(s.answer(socket, optionIds, trocas));
  });

  // 5.0: ações do celular nas dinâmicas do evento (votar na opinião, ...)
  socket.on('hz', ({ type, data } = {}, ack) => {
    if (typeof ack !== 'function') return;
    const s = socket.data.code && sessions.get(socket.data.code);
    if (!s || !socket.data.pid) return ack({ error: 'Você não está em uma sala.' });
    if (s.kind !== 'event') return ack({ error: 'Ação desconhecida.' });
    ack(s.playerAction(socket, String(type), data));
  });

  socket.on('disconnect', () => {
    const s = socket.data.code && sessions.get(socket.data.code);
    if (s) s.detach(socket);
    if (socket.data.host) leaveHostRoom(socket); // a situação do telão muda na hora para os controles
  });
});

// os testes importam o módulo e sobem o servidor numa porta livre
if (require.main === module) {
  server.listen(PORT, () => console.log(`Hiroka Eventos ${APP_VERSION} rodando em http://localhost:${PORT}  (apresentador: /admin)` +
    (config.enableLoadTest ? '  · teste de carga ATIVADO em /teste-carga' : '')));
}
// controlQrsForTest: o mapa dos QR do controle, só para os testes conferirem uso único e validade (roles.test.js)
module.exports = { app, server, io, controlQrsForTest: controlQrs };
