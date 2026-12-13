// Utilitários compartilhados entre as páginas.
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
// código agrupado 3+3 só na exibição ("K7M 2QX"); QR e link continuam sem espaço
const fmtCode = c => (c && c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : c || '');

const Auth = {
  get token() { try { return localStorage.getItem('quiz_admin_token'); } catch { return null; } },
  set token(v) { try { v ? localStorage.setItem('quiz_admin_token', v) : localStorage.removeItem('quiz_admin_token'); } catch {} },
};

async function api(path, opts = {}) {
  const headers = { ...(opts.body && !(opts.body instanceof FormData) ? { 'content-type': 'application/json' } : {}) };
  if (Auth.token) headers.authorization = 'Bearer ' + Auth.token;
  const res = await fetch(path, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
  let data = null;
  try { data = await res.json(); } catch {}
  if (res.status === 401 && !path.endsWith('/login')) {
    Auth.token = null;
    location.href = '/admin?next=' + encodeURIComponent(location.pathname + location.search);
    throw new Error('Não autenticado');
  }
  if (!res.ok) {
    const err = new Error((data && data.error) || 'Erro ' + res.status);
    err.data = data;
    throw err;
  }
  return data;
}

let toastTimer;
function toast(msg, bad) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
  el.textContent = msg;
  el.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 2800);
}

// ---------- diálogos (4.0, K05): Esc e clique fora fecham sem efeito e o foco volta para quem abriu o diálogo.
// Diálogo de perigo: role="alertdialog", foco começa em "Cancelar" (Enter não apaga) e o botão de confirmar tem ícone + verbo.
let modalSeq = 0;
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
function openModal(html, { alert = false, labelledby, describedby, onDismiss }) {
  const opener = document.activeElement;
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal" role="${alert ? 'alertdialog' : 'dialog'}" aria-modal="true"${labelledby ? ` aria-labelledby="${labelledby}"` : ''}${describedby ? ` aria-describedby="${describedby}"` : ''}>${html}</div>`;
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onDismiss(); return; }
    if (e.key !== 'Tab') return;
    // aria-modal: o Tab e o Shift+Tab circulam só dentro do diálogo (QA 4.0, D2)
    const f = $$(FOCUSABLE, bg).filter(el => !el.disabled && el.offsetParent !== null);
    if (!f.length) { e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1], inside = bg.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
  };
  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    bg.remove();
    if (opener && opener !== document.body && typeof opener.focus === 'function' && opener.isConnected) opener.focus();
  };
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(bg);
  return { bg, close };
}

// confirmDialog(mensagem, verbo do botão, perigo?, { title, icon }). Com perigo, o verbo é "verbo + objeto"
// (ex.: "Excluir quiz"), nunca "OK" nem "Confirmar"; o ícone (padrão 🗑) vem antes do verbo, com aria-hidden.
function confirmDialog(message, okLabel = 'Confirmar', danger = false, opts = {}) {
  return new Promise(resolve => {
    const id = 'dlg' + (++modalSeq);
    const title = opts.title ? `<h2 id="${id}-t" style="margin-top:0">${esc(opts.title)}</h2>` : '';
    const ok = danger
      ? `<button data-r="1" class="danger-solid"><span aria-hidden="true">${esc(opts.icon || '🗑')}</span> ${esc(okLabel)}</button>`
      : `<button data-r="1" class="primary">${esc(okLabel)}</button>`;
    let m = null;
    const done = v => { if (!m) return; const x = m; m = null; x.close(); resolve(v); };
    m = openModal(`${title}<p id="${id}-d" style="margin-top:0">${esc(message)}</p>
      <div class="row end"><button data-r="0">Cancelar</button>${ok}</div>`,
      { alert: danger, labelledby: opts.title ? `${id}-t` : `${id}-d`, describedby: opts.title ? `${id}-d` : null, onDismiss: () => done(false) });
    m.bg.addEventListener('click', e => {
      const b = e.target.closest('[data-r]');
      if (e.target === m.bg || b) done(!!b && b.dataset.r === '1');
    });
    m.bg.querySelector(danger ? '[data-r="0"]' : '[data-r="1"]').focus();
  });
}

// ---------- imagens: reduzidas no navegador e guardadas dentro do quiz (data URL)
function readImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível ler a imagem.')); };
    img.src = url;
  });
}
async function uploadImage(file, maxSide = 1024) {
  if (!file) return null;
  if (!/^image\//.test(file.type)) { toast('Escolha um arquivo de imagem.', true); return null; }
  try {
    const img = await readImage(file);
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.78);
  } catch (e) { toast(e.message, true); return null; }
}

// ---------- logo do cliente (H19): caminho próprio, preserva a transparência (o uploadImage acima põe fundo branco)
const LOGO_MSG = {
  svg: 'Use PNG com fundo transparente. SVG ainda não é aceito.',
  format: 'Formato não aceito para o logo. Use PNG (de preferência com fundo transparente), WebP ou JPG.',
  read: 'Não foi possível ler a imagem.',
  heavy: 'Não conseguimos deixar o logo leve o suficiente. Use um arquivo mais simples (PNG com poucas cores) e tente de novo.',
};
// Resolve com { logo, logoLum, logoOpaque } ou com { error } (o logo anterior continua). Lado maior 512 px
// (384 px se passar de 150 KB), sem ampliar logos pequenos; WebP com transparência ou PNG quando o navegador não gera WebP.
async function uploadLogo(file) {
  if (!file) return { error: LOGO_MSG.format };
  const type = (file.type || '').toLowerCase(), name = (file.name || '').toLowerCase();
  if (type === 'image/svg+xml' || name.endsWith('.svg')) return { error: LOGO_MSG.svg };
  if (!['image/png', 'image/webp', 'image/jpeg'].includes(type)) return { error: LOGO_MSG.format };
  let img;
  try { img = await readImage(file); } catch { return { error: LOGO_MSG.read }; }
  if (!img.naturalWidth || !img.naturalHeight) return { error: LOGO_MSG.read };
  for (const side of [512, 384]) {
    const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, c.width, c.height); // sem preencher o fundo: a transparência continua
    let url = c.toDataURL('image/webp', 0.9);
    if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/png');
    if (Branding.logoBytes(url) > Branding.MAX_LOGO_BYTES) continue;
    // "Automático" do fundo do logo: calculado aqui, no navegador do apresentador (o servidor não lê pixels)
    let stats = { lum: null, opaque: false };
    try { stats = Branding.logoStats(ctx.getImageData(0, 0, c.width, c.height).data); } catch {}
    return { logo: url, logoLum: stats.lum, logoOpaque: stats.opaque };
  }
  return { error: LOGO_MSG.heavy };
}

// ---------- imagem de fundo da capa (H08): só no telão. JPEG (DP-08), lado maior 1920 px e ≤ 300 KB; se passar,
// refaz em 1280 px; se ainda passar, recusa (a imagem anterior continua). Recusa SVG, GIF e outros formatos.
const BG_MSG = {
  format: 'Formato não aceito para a imagem de fundo. Use JPG, PNG ou WebP (SVG e GIF não são aceitos).',
  read: 'Não foi possível ler a imagem.',
  heavy: 'Não conseguimos deixar a imagem leve o suficiente (até 300 KB). Use uma imagem mais simples ou menor e tente de novo.',
};
// Resolve com { bgImage, bgImageLum } ou { error }. A luminância média (aviso de contraste, sugestão do texto e placa
// do logo, DP-09/DP-11) é calculada aqui, no navegador do apresentador: o servidor não lê pixels.
async function uploadBgImage(file) {
  if (!file) return { error: BG_MSG.format };
  const type = (file.type || '').toLowerCase(), name = (file.name || '').toLowerCase();
  if (!['image/png', 'image/webp', 'image/jpeg'].includes(type) || name.endsWith('.svg') || name.endsWith('.gif')) return { error: BG_MSG.format };
  let img;
  try { img = await readImage(file); } catch { return { error: BG_MSG.read }; }
  if (!img.naturalWidth || !img.naturalHeight) return { error: BG_MSG.read };
  for (const side of [1920, 1280]) {
    const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); // JPEG sem transparência
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', 0.8);
    if (Branding.logoBytes(url) > Branding.MAX_BG_BYTES) continue;
    let lum = null;
    try { // média numa miniatura de 64 px (rápido e suficiente para a luminância média)
      const m = document.createElement('canvas');
      m.width = 64; m.height = Math.max(1, Math.round(64 * c.height / c.width));
      const mc = m.getContext('2d');
      mc.drawImage(c, 0, 0, m.width, m.height);
      lum = Branding.logoStats(mc.getImageData(0, 0, m.width, m.height).data).lum;
    } catch {}
    return { bgImage: url, bgImageLum: lum };
  }
  return { error: BG_MSG.heavy };
}

// ---------- quizzes e resultados ficam salvos NESTE navegador (localStorage)
const uid = () => Math.random().toString(36).slice(2, 12);
const SPACE_FULL_MSG = 'Espaço do navegador cheio. Use imagens menores ou exclua quizzes antigos (faça backup antes).';
// capa personalizada: o mesmo normalizador do servidor roda ao abrir, importar e duplicar (quizzes da 1.0.0 e da 3.0.0
// são migrados; valores inválidos voltam ao padrão)
const withBranding = q => {
  if (q && typeof q === 'object' && typeof Branding !== 'undefined') q.branding = Branding.normalize(q.branding);
  // 4.2 (C03): "Mostrar pergunta e alternativas no celular" vem ligada em quiz antigo, importado e duplicado
  if (q && typeof q === 'object' && q.settings && typeof q.settings === 'object') q.settings.showQuestionOnPhone = q.settings.showQuestionOnPhone !== false;
  return q;
};
const QuizStore = {
  list() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('quiz_q_')) { try { out.push(withBranding(JSON.parse(localStorage.getItem(k)))); } catch {} }
    }
    return out.filter(Boolean).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  },
  get(id) { try { return withBranding(JSON.parse(localStorage.getItem('quiz_q_' + id))); } catch { return null; } },
  // quiet: quem chamou mostra o erro do seu jeito (o editor usa a faixa de erro, K08)
  save(q, quiet = false) {
    q.updatedAt = new Date().toISOString();
    try { localStorage.setItem('quiz_q_' + q.id, JSON.stringify(q)); return true; }
    catch (e) { if (!quiet) toast(SPACE_FULL_MSG, true); return false; }
  },
  remove(id) { localStorage.removeItem('quiz_q_' + id); },
  create(data = {}) {
    const q = {
      id: uid(), title: 'Novo quiz', description: '', coverImage: null, openingMessage: '', closingMessage: '',
      settings: { speedScoring: true, showCorrectAnswer: true, rankingMode: 'during', rankingSize: 5, showPersonalScore: true, showQuestionOnPhone: true, shuffleQuestions: false, shuffleOptions: false },
      questions: [], createdAt: new Date().toISOString(), ...data,
    };
    if (data.settings) q.settings = { ...this.create.defaults, ...data.settings };
    return withBranding(q); // quiz novo: Branding.DEFAULTS (tema Claro, desligado)
  },
};
QuizStore.create.defaults = { speedScoring: true, showCorrectAnswer: true, rankingMode: 'during', rankingSize: 5, showPersonalScore: true, showQuestionOnPhone: true, shuffleQuestions: false, shuffleOptions: false };

const ResultStore = {
  KEY: 'quiz_results',
  list() { try { return JSON.parse(localStorage.getItem(this.KEY) || '[]'); } catch { return []; } },
  has(id) { return !!id && this.list().some(x => x.sessionId === id); },
  // Nunca apaga resultados antigos sozinho: se faltar espaço, retorna false e quem chamou decide (persistResult).
  add(r) {
    const all = this.list().filter(x => x.sessionId !== r.sessionId);
    all.unshift(r);
    try { localStorage.setItem(this.KEY, JSON.stringify(all)); return true; } catch { return false; }
  },
  remove(id) { this.removeMany([id]); },
  removeMany(ids) {
    const set = new Set(ids);
    try { localStorage.setItem(this.KEY, JSON.stringify(this.list().filter(x => !set.has(x.sessionId)))); } catch {}
  },
  // Quais resultados antigos (os mais antigos primeiro) precisariam sair para "r" caber, SEM apagar nada.
  // [] = já cabe · null = não cabe nem sozinho. Mede o espaço livre gravando um texto temporário em outra chave.
  spaceNeeded(r) {
    const prev = localStorage.getItem(this.KEY) || '';
    const old = this.list().filter(x => x.sessionId !== r.sessionId);
    const fits = extra => {
      if (extra <= 0) return true;
      try { localStorage.setItem('quiz_space_probe', 'x'.repeat(extra)); return true; } catch { return false; }
      finally { try { localStorage.removeItem('quiz_space_probe'); } catch {} }
    };
    for (let k = 0; k <= old.length; k++) {
      const keep = old.slice(0, old.length - k);
      if (fits(JSON.stringify([r, ...keep]).length - prev.length)) return old.slice(old.length - k).reverse();
    }
    return null;
  },
};

// Sessões ao vivo iniciadas ou conduzidas NESTE navegador, com a cópia de segurança (snapshot)
// enviada pelo servidor. Se o servidor reiniciar, o telão usa a cópia para restaurar a sessão.
const LiveStore = {
  PREFIX: 'quiz_live_',
  MAX_AGE: 24 * 3600e3, // o servidor nunca mantém uma sessão por mais de 24 h
  get(code) { try { return JSON.parse(localStorage.getItem(this.PREFIX + code)); } catch { return null; } },
  list() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(this.PREFIX)) { try { out.push(JSON.parse(localStorage.getItem(k))); } catch {} }
    }
    return out.filter(Boolean);
  },
  _put(rec) { try { localStorage.setItem(this.PREFIX + rec.code, JSON.stringify(rec)); return true; } catch { return false; } },
  claim(code, quizId) { return this._put({ ...(this.get(code) || {}), code, quizId, createdAt: Date.now(), updatedAt: Date.now() }); },
  // 4.1 (T09): grava só se a cópia for MAIS NOVA que a guardada (seq gerado pelo servidor). Duas abas gravando a
  // mesma cópia viram um no-op e uma cópia atrasada nunca sobrescreve uma mais nova. Retorna false só se faltar espaço.
  saveSnap(code, snap) {
    const rec = this.get(code) || { code, quizId: null, createdAt: Date.now() };
    const cur = rec.snap && Number(rec.snap.seq) || 0;
    if (cur && !(Number(snap && snap.seq) > cur)) return true;
    return this._put({ ...rec, snap, updatedAt: Date.now() });
  },
  dropSnap(code) { const rec = this.get(code); if (rec && rec.snap) { delete rec.snap; this._put(rec); } },
  remove(code) { try { localStorage.removeItem(this.PREFIX + code); } catch {} },
  prune() { const now = Date.now(); this.list().forEach(r => { if (!r.code || now - (r.createdAt || 0) > this.MAX_AGE) this.remove(r.code); }); },
};

// Pergunta em branco: mesma regra do servidor (quiz.js). Pergunta TOTALMENTE em branco (sem texto, sem imagem, alternativas sem
// texto e nenhuma correta) não conta: não gera pendência no cartão do /admin e é descartada ao abrir a sala.
// No editor ela continua aparecendo (e com pendência) para quem cadastra à mão.
const isBlankQuestion = q => !(q.text || '').trim() && !q.image && (q.options || []).every(o => !(o.text || '').trim() && !o.correct);
const withoutBlankQuestions = quiz => ({ ...quiz, questions: (quiz.questions || []).filter(q => !isBlankQuestion(q)) });

// mesma validação do servidor, para mostrar pendências no editor.
// No cartão do /admin, NO_QUESTIONS_MSG não bloqueia "Abrir sala" (3.3: perguntas podem vir da planilha).
const NO_QUESTIONS_MSG = 'Cadastre pelo menos uma pergunta.';
const NO_TITLE_MSG = 'O quiz precisa de um título.';
function validateQuiz(quiz) {
  const errors = [];
  if (!(quiz.title || '').trim()) errors.push(NO_TITLE_MSG);
  if (!quiz.questions.length) errors.push(NO_QUESTIONS_MSG);
  quiz.questions.forEach((q, i) => {
    const n = `Pergunta ${i + 1}`;
    if (!(q.text || '').trim() && !q.image) errors.push(`${n}: informe o texto ou uma imagem.`);
    if (q.options.length < 2) errors.push(`${n}: são necessárias pelo menos 2 alternativas.`);
    if (q.options.some(o => !(o.text || '').trim())) errors.push(`${n}: há alternativas sem texto.`);
    const c = q.options.filter(o => o.correct).length;
    if (c === 0) errors.push(`${n}: marque a alternativa correta.`);
    if (!q.multiple && c > 1) errors.push(`${n}: marcada como resposta única, mas tem ${c} corretas.`);
  });
  // 4.2 (C01): mesma pendência de contraste do servidor (bloqueia "Iniciar sessão" e "Abrir sala")
  const ce = typeof Branding !== 'undefined' ? Branding.contrastError(Branding.normalize(quiz.branding)) : null;
  if (ce) errors.push(ce);
  return errors;
}

// 4.3 (E01): cada pendência de validateQuiz pertence a uma aba do editor (o status ⚠ da aba mostra quantas são).
// Título → Informações; sem perguntas ou "Pergunta N: …" → Perguntas; contraste (4.2) → Aparência; Regras não tem pendência.
// questions: índices (a partir de 0) das perguntas incompletas, para o ponto âmbar da lista.
function errorsByTab(errors) {
  const out = { info: 0, questions: 0, look: 0, rules: 0, incomplete: new Set() };
  for (const e of errors) {
    const m = /^Pergunta (\d+):/.exec(e);
    if (e === NO_TITLE_MSG) out.info++;
    else if (m || e === NO_QUESTIONS_MSG) { out.questions++; if (m) out.incomplete.add(Number(m[1]) - 1); }
    else out.look++;
  }
  return out;
}

// Baixa um arquivo gerado pelo servidor, com o token no cabeçalho (nunca na URL). Retorna true se baixou.
// notFoundMsg: mensagem para 404 (ex.: a sessão saiu do servidor).
async function downloadFile(path, init, fallbackName, notFoundMsg) {
  let res;
  try {
    res = await fetch(path, { ...init, headers: { ...(init && init.headers), authorization: 'Bearer ' + Auth.token } });
  } catch { toast('Sem conexão com o servidor. Tente de novo.', true); return false; }
  if (!res.ok) {
    let msg = 'Não foi possível gerar o arquivo.';
    if (res.status === 404 && notFoundMsg) msg = notFoundMsg;
    else if (res.status === 401) msg = 'Sua sessão de administrador expirou. Faça login de novo em /admin.';
    toast(msg, true);
    return false;
  }
  const name = (/filename="?([^";]+)"?/.exec(res.headers.get('content-disposition') || '') || [])[1] || fallbackName;
  downloadBlob(await res.blob(), name);
  return true;
}
// a partir de um resultado guardado no navegador (POST)
const downloadPost = (path, body, fallbackName) =>
  downloadFile(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, fallbackName);
// de uma sessão que ainda está no servidor (GET)
const SESSION_GONE_MSG = 'A sessão não está mais no servidor (reinício ou limpeza automática). Exporte pelo resultado salvo em Administração › Resultados, se houver.';
const downloadSessionExport = (code, fmt) => downloadFile(`/api/export/${encodeURIComponent(code)}.${fmt}`, {}, `resultado-${code}.${fmt}`, SESSION_GONE_MSG);

// Diálogo com várias escolhas. "html" já deve vir escapado. Resolve com o "value" escolhido (ou null ao fechar).
// Se alguma escolha é de perigo (danger: true), o diálogo é de perigo e o foco começa em "Cancelar" (K05).
function choiceDialog(html, choices) {
  return new Promise(resolve => {
    const id = 'dlg' + (++modalSeq);
    const danger = choices.some(c => c.danger);
    let m = null;
    const done = v => { if (!m) return; const x = m; m = null; x.close(); resolve(v); };
    m = openModal(`<div id="${id}-d" style="margin-top:0">${html}</div>
      <div class="row end" style="flex-wrap:wrap">${choices.map((c, i) => `<button data-i="${i}" class="${c.primary ? 'primary' : ''}" ${c.danger ? 'style="color:var(--danger-ink)"' : ''}>${c.icon ? `<span aria-hidden="true">${esc(c.icon)}</span> ` : ''}${esc(c.label)}</button>`).join('')}</div>`,
      { alert: danger, labelledby: `${id}-d`, onDismiss: () => done(null) });
    m.bg.addEventListener('click', e => {
      const b = e.target.closest('[data-i]');
      if (e.target === m.bg || b) done(b ? choices[+b.dataset.i].value : null);
    });
    const ci = choices.findIndex(c => c.cancel || c.label === 'Cancelar');
    const p = (danger && ci >= 0 && m.bg.querySelector(`[data-i="${ci}"]`)) || m.bg.querySelector('.primary') || m.bg.querySelector('button');
    if (p) p.focus();
  });
}
const alertDialog = html => choiceDialog(html, [{ value: true, label: 'Entendi', primary: true }]);

const resultLabel = r => `${fmtDate(r.endedAt)} · ${esc(r.quizTitle || 'Quiz')} (${r.participants ? r.participants.length : 0} participantes)`;

// Escolher resultados para excluir. Resolve com a lista de sessionIds ou null (cancelou).
function pickResultsDialog(preselected) {
  const all = ResultStore.list();
  const pre = new Set(preselected);
  return new Promise(resolve => {
    const id = 'dlg' + (++modalSeq);
    let m = null;
    const done = v => { if (!m) return; const x = m; m = null; x.close(); resolve(v); };
    m = openModal(`<p style="margin-top:0"><b id="${id}-t">Escolha os resultados que serão excluídos deste navegador.</b><br>
      <span class="small muted" id="${id}-d">Isso não pode ser desfeito. Exporte antes o que quiser guardar.</span></p>
      <div style="max-height:45vh;overflow:auto">${all.map(r => `<label class="row" style="gap:.5rem;font-weight:400;margin:.3rem 0">
        <input type="checkbox" value="${esc(r.sessionId)}" ${pre.has(r.sessionId) ? 'checked' : ''} style="width:auto">${resultLabel(r)}</label>`).join('')}</div>
      <div class="row end"><button data-r="0">Cancelar</button><button data-r="1" class="danger-solid"><span aria-hidden="true">🗑</span> Excluir selecionados</button></div>`,
      { alert: true, labelledby: `${id}-t`, describedby: `${id}-d`, onDismiss: () => done(null) });
    m.bg.addEventListener('click', e => {
      const b = e.target.closest('[data-r]');
      if (e.target !== m.bg && !b) return;
      done(b && b.dataset.r === '1' ? $$('input[type=checkbox]:checked', m.bg).map(i => i.value) : null);
    });
    m.bg.querySelector('[data-r="0"]').focus();
  });
}

// Exporta resultados antigos (um Excel por resultado) e pergunta se os arquivos chegaram.
// true = o apresentador confirmou que pode apagar; false = nada deve ser apagado (cancelou, falhou ou fechou o diálogo).
async function exportOldResults(old) {
  const n = old.length, files = n === 1 ? '1 arquivo Excel' : `${n} arquivos Excel`;
  const go = await choiceDialog(`<p style="margin-top:0">Vamos baixar ${files}. Se o navegador pedir, clique em <b>Permitir downloads múltiplos</b>.</p>`, [
    { value: false, label: 'Cancelar' },
    { value: true, label: 'Baixar', primary: true },
  ]);
  if (!go) return false;
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = '<div class="modal"><p style="margin:0" role="status" aria-live="polite"></p></div>';
  document.body.appendChild(bg);
  const status = bg.querySelector('[role=status]');
  try {
    for (let i = 0; i < n; i++) {
      status.textContent = `Baixando ${i + 1} de ${n}…`;
      if (!await downloadPost('/api/export.xlsx', old[i], 'resultado.xlsx')) {
        bg.remove();
        await alertDialog(`<p style="margin-top:0"><b>O download ${n > 1 ? `${i + 1} de ${n} ` : ''}falhou.</b> Nada foi apagado.</p><p class="small muted">Tente de novo mais tarde ou exporte os resultados em Administração › Resultados.</p>`);
        return false;
      }
    }
  } finally { bg.remove(); }
  const ok = await choiceDialog(`<p style="margin-top:0"><b>${n === 1 ? 'O arquivo aparece' : `Os ${n} arquivos aparecem`} na sua pasta Downloads?</b></p>
    <p class="small muted">Nada foi apagado até aqui.</p>`, [
    { value: false, label: 'Não, manter os resultados' },
    { value: true, label: 'Sim, liberar espaço', primary: true },
  ]);
  return ok === true; // fechar o diálogo (clique fora) também não apaga nada
}

// Salva um resultado neste navegador SEM descartar resultados antigos em silêncio.
// Se faltar espaço e interactive=true, pergunta ao apresentador o que fazer.
// Retorna { ok: true, already?: true } ou { ok: false, reason: 'space' | 'nospace' | 'cancel' }.
async function persistResult(r, { interactive = true } = {}) {
  if (ResultStore.has(r.sessionId)) return { ok: true, already: true };
  for (let attempt = 0; attempt < 6; attempt++) {
    if (ResultStore.add(r)) return { ok: true };
    if (!interactive) return { ok: false, reason: 'space' };
    const old = ResultStore.spaceNeeded(r);
    if (old === null) {
      await alertDialog(`<p style="margin-top:0"><b>Não há espaço neste navegador nem para este resultado.</b></p>
        <p>Exporte agora em <b>Excel</b> ou <b>CSV</b> enquanto a sessão está no servidor.</p>
        <p class="small muted">Para liberar espaço: em Administração, faça um <b>Backup</b> e exclua quizzes com muitas imagens.</p>`);
      return { ok: false, reason: 'nospace' };
    }
    if (!old.length) continue; // o espaço apareceu nesse meio-tempo: tenta de novo
    const choice = await choiceDialog(`<p style="margin-top:0"><b>Falta espaço neste navegador para salvar o resultado.</b></p>
      <p>Para caber, ${old.length === 1 ? 'este resultado antigo precisaria ser removido' : `estes ${old.length} resultados antigos precisariam ser removidos`}:</p>
      <ul class="small">${old.map(o => `<li>${resultLabel(o)}</li>`).join('')}</ul>
      <p class="small muted">Nada foi apagado ainda.</p>
      <p class="small muted">Se cancelar, este resultado não é salvo, mas você pode exportá-lo em Excel ou CSV enquanto a sessão estiver no servidor.</p>`, [
      { value: 'cancel', label: 'Cancelar' },
      { value: 'pick', label: 'Escolher o que excluir' },
      { value: 'export', label: 'Exportar os antigos e liberar espaço', primary: true },
    ]);
    if (choice === 'export') {
      // H23: só apaga depois que o apresentador confirma que os arquivos chegaram (o navegador pode bloquear downloads múltiplos)
      if (!await exportOldResults(old)) return { ok: false, reason: 'cancel' };
      ResultStore.removeMany(old.map(o => o.sessionId));
    } else if (choice === 'pick') {
      const ids = await pickResultsDialog(old.map(o => o.sessionId));
      if (!ids) return { ok: false, reason: 'cancel' };
      ResultStore.removeMany(ids);
    } else {
      return { ok: false, reason: 'cancel' };
    }
  }
  return { ok: false, reason: 'space' };
}
function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// 4.1 (T01): a sala é criada como antes e, NA MESMA ABA, abre "Como você vai apresentar?" (/admin/sala/{código}).
// O telão é aberto depois, pelo clique do apresentador nessa tela (o clique evita o bloqueador de pop-up).
async function startSession(quiz) {
  quiz = withoutBlankQuestions(quiz); // o servidor também descarta, mas não enviamos pergunta em branco
  try {
    const r = await api('/api/sessions', { method: 'POST', body: JSON.stringify({ quiz }) });
    LiveStore.prune();
    LiveStore.claim(r.code, quiz.id); // a sessão foi iniciada neste navegador (cópia de segurança e salvamento automático)
    location.href = '/admin/sala/' + r.code;
  } catch (e) {
    toast(e.data && e.data.errors ? e.data.errors[0] : e.message, true);
  }
}

// ---------- QR do controle no celular (4.1, T06). Gerado no servidor (POST autenticado); vale 10 min e uma leitura.
// Gerar outro invalida o anterior. Usado na tela de lançamento, no controle do notebook e na barra do modo simples.
function showControlQr(code) {
  return new Promise(resolve => {
    const id = 'dlg' + (++modalSeq);
    let m = null, timer = null, exp = 0;
    const done = () => { if (!m) return; clearInterval(timer); const x = m; m = null; x.close(); resolve(); };
    m = openModal(`<h2 id="${id}-t" style="margin-top:0">Controle no celular</h2>
      <div class="qr-ctl" id="${id}-qr" aria-live="polite"><p class="muted">Gerando o QR…</p></div>
      <p id="${id}-d" class="small" style="margin:.6rem 0 .2rem"><b>QR exclusivo do apresentador · vale 10 min · pede sua senha</b></p>
      <p class="small muted" id="${id}-left" role="status" style="margin:0"></p>
      <p class="small muted" style="margin:.4rem 0 0">Aponte a câmera do seu celular. Depois de lido, o QR não vale mais; gerar outro invalida este.</p>
      <div class="row end" style="margin-top:.8rem"><button data-qr-new>Gerar outro</button><button class="primary" data-qr-close>Fechar</button></div>`,
      { labelledby: `${id}-t`, describedby: `${id}-d`, onDismiss: done });
    const box = m.bg.querySelector(`#${id}-qr`), left = m.bg.querySelector(`#${id}-left`);
    const tick = () => {
      const ms = exp - Date.now();
      if (ms <= 0) { clearInterval(timer); box.innerHTML = '<p class="badge warn">⚠ QR expirado</p>'; left.textContent = 'Este QR expirou. Clique em "Gerar outro".'; return; }
      const s = Math.ceil(ms / 1000);
      left.textContent = `vale por mais ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    };
    const gen = async () => {
      clearInterval(timer);
      box.innerHTML = '<p class="muted">Gerando o QR…</p>'; left.textContent = '';
      try {
        const r = await api(`/api/sessions/${encodeURIComponent(code)}/control-qr`, { method: 'POST' });
        if (!m) return;
        box.innerHTML = r.svg; // SVG gerado pelo próprio servidor (qrcode)
        const svg = box.querySelector('svg');
        if (svg) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR do controle no celular'); }
        exp = Date.now() + r.ttlMs;
        tick(); timer = setInterval(tick, 1000);
      } catch (e) {
        if (m) box.innerHTML = `<p class="sys-error-title"><span aria-hidden="true">⛔</span> Não foi possível gerar o QR</p><p class="small">${esc(e.message)}</p>`;
      }
    };
    m.bg.addEventListener('click', e => {
      if (e.target === m.bg || e.target.closest('[data-qr-close]')) done();
      else if (e.target.closest('[data-qr-new]')) gen();
    });
    m.bg.querySelector('[data-qr-close]').focus();
    gen();
  });
}

const fmtDate = iso => iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
