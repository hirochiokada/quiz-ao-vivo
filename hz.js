// Hirozilla 5.0: utilitários do navegador do apresentador (carregar depois de common.js).
// - Eventos ficam em localStorage ("hz_ev_{id}"); imagens, vídeos e páginas do PDF em IndexedDB (localStorage não comporta).
// - Slides nunca vão ao servidor: para abrir a sala vai só o tipo e o título de cada etapa (e o quiz completo).
const HZ = (() => {
  // ---------- tipos de etapa (cores e ícones do protótipo aprovado)
  const sv = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const TYPES = {
    slide: { name: 'Slide', color: '#14566b', icon: sv('<path d="M3 5h18v12H3zM9 21h6M12 17v4"/>') },
    opinion: { name: 'Opinião', color: '#2f6fec', icon: sv('<path d="M5 20V9M12 20V4M19 20v-7"/>') },
    cloud: { name: 'Nuvem de palavras', color: '#7a45b8', icon: sv('<path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.5 4.5 0 0 0 7 18z"/>') },
    break: { name: 'Intervalo', color: '#a85a00', icon: sv('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>') },
    quiz: { name: 'Quiz', color: '#c8303a', icon: sv('<path d="M8 8a4 4 0 1 1 5.5 3.7C12.4 12.3 12 13 12 15M12 20v.01"/>') },
    wheel: { name: 'Roleta de sorteio', color: '#b0388f', icon: sv('<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>') },
  };
  // 5.4: arrastar para reordenar (mouse/notebook). Cada item tem data-i com a posição; done(de, para).
  function sortable(box, sel, done) {
    let from = null;
    const clean = () => { from = null; box.querySelectorAll('.hz-drag,.hz-drop-a,.hz-drop-b').forEach(x => x.classList.remove('hz-drag', 'hz-drop-a', 'hz-drop-b')); };
    const spot = e => { const it = e.target.closest(sel); if (!it || !box.contains(it)) return null; const r = it.getBoundingClientRect(); return { it, before: e.clientY < r.top + r.height / 2 }; };
    box.addEventListener('dragstart', e => { const it = e.target.closest(sel); if (!it) return; from = +it.dataset.i; it.classList.add('hz-drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(from)); });
    box.addEventListener('dragover', e => {
      const p = from != null && spot(e); if (!p) return;
      e.preventDefault();
      box.querySelectorAll('.hz-drop-a,.hz-drop-b').forEach(x => x.classList.remove('hz-drop-a', 'hz-drop-b'));
      p.it.classList.add(p.before ? 'hz-drop-a' : 'hz-drop-b');
    });
    box.addEventListener('drop', e => {
      const p = from != null && spot(e), f = from;
      clean(); if (!p) return;
      e.preventDefault();
      let to = +p.it.dataset.i + (p.before ? 0 : 1);
      if (f < to) to--;
      if (to !== f) done(f, to);
    });
    box.addEventListener('dragend', clean);
  }
  const ic = t => `<span class="hz-ic" style="background:${TYPES[t].color}">${TYPES[t].icon}</span>`;
  const SLIDE_KINDS = { capa: 'Capa', texto: 'Texto', imagem: 'Imagem', video: 'Vídeo' };
  const SLIDE_COLORS = ['#174a5c', '#c8102e', '#4a2a7a', '#0b5f35', '#14142b'];
  // cores das opções da opinião (contraste AA com texto branco); "Em dúvida" é sempre cinza
  const OPINION_COLORS = ['#0b7f3e', '#c8303a', '#2f6fec', '#a85a00', '#8e4ec6', '#0e7480', '#b03a78'];
  const DOUBT = 'Em dúvida';
  const opinionColor = (opts, i) => (opts[i] === DOUBT ? '#6a6880' : OPINION_COLORS[i % OPINION_COLORS.length]);
  // opções escritas pelo apresentador (uma por linha): 2 a 6, sem repetir
  const customOptions = v => {
    const seen = new Set();
    return (Array.isArray(v) ? v : String(v == null ? '' : v).split('\n')).map(x => String(x).replace(/\s+/g, ' ').trim().slice(0, 60))
      .filter(x => x && !seen.has(x.toLocaleLowerCase('pt-BR')) && seen.add(x.toLocaleLowerCase('pt-BR'))).slice(0, 6);
  };
  const CLOUD_COLORS = ['#c8102e', '#2f6fec', '#7a45b8', '#0b7f3e', '#a85a00', '#14566b'];
  const opinionOptions = s => {
    const base = s.mode === 'custom' ? customOptions(s.opts) : s.mode === 'sn' ? ['Sim', 'Não'] : ['Concordo', 'Discordo'];
    return [...base, ...(s.doubt && !base.includes(DOUBT) ? [DOUBT] : [])];
  };

  // ---------- 5.3 (Hiroka Eventos): marca do Hiroka Design System (design-system/). A colina forma o h, com o sol no canto.
  const HK = { ceu: { hill: '#17324d', sun: '#ff6b3d', eyes: '#b9def5' }, noite: { hill: '#d8d2ff', sun: '#ffcf5c', eyes: '#1f1c4a' } };
  // símbolo (tema 'ceu' sobre claro, 'noite' sobre escuro)
  function logo(label = 'Hiroka Eventos', theme = 'ceu') {
    const c = HK[theme] || HK.ceu;
    return `<svg class="hz-logo-svg" viewBox="30 6 200 212" role="img" aria-label="${esc(label)}"><path fill="none" stroke="${c.hill}" stroke-width="44" d="M58 212 V30 M58 212 V150 A62 62 0 0 1 182 150 V212"/><circle cx="198" cy="38" r="26" fill="${c.sun}"/></svg>`;
  }
  // mascote: a colina que sonha (telas de espera e boas-vindas; não substitui o logo)
  const mascot = (theme = 'ceu') => { const c = HK[theme] || HK.ceu; return `<svg class="hz-logo-svg" viewBox="8 30 226 176" role="img" aria-label="Colina que sonha"><path fill="${c.hill}" d="M12 202 A94 94 0 0 1 200 202 Z"/><circle cx="194" cy="70" r="36" fill="${c.sun}"/><path fill="none" stroke="${c.eyes}" stroke-width="9" stroke-linecap="round" d="M62 158 q13 14 26 0 M124 158 q13 14 26 0"/></svg>`; };
  // logo escrito: hiroka (600) + eventos (300), em minúsculas
  const wordmark = (theme = 'ceu') => `<span class="hz-wm"><span class="hz-wm-logo" aria-hidden="true">${logo('', theme)}</span><span class="sr-only">Hiroka Eventos</span><span aria-hidden="true">hiroka <b>eventos</b></span></span>`;

  // ---------- mídia (imagens, vídeos, páginas do PDF): IndexedDB
  const DB = 'hirozilla', STORE = 'media';
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((ok, no) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => { dbp = null; no(r.error || new Error('IndexedDB indisponível')); };
    });
    return dbp;
  }
  const tx = (mode, fn) => db().then(d => new Promise((ok, no) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => ok(out && 'result' in out ? out.result : undefined);
    t.onerror = t.onabort = () => no(t.error || new Error('Falha ao gravar no navegador'));
  }));
  const urls = new Map();
  const Media = {
    async put(blob, id = 'm' + uid()) { await tx('readwrite', s => s.put(blob, id)); return id; },
    get: id => tx('readonly', s => s.get(id)),
    async del(id) { if (!id) return; if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } await tx('readwrite', s => s.delete(id)); },
    async url(id) {
      if (!id) return null;
      if (urls.has(id)) return urls.get(id);
      const b = await Media.get(id).catch(() => null);
      if (!b) return null;
      const u = URL.createObjectURL(b);
      urls.set(id, u);
      return u;
    },
    async keys() { return tx('readonly', s => s.getAllKeys()); },
  };
  // pede ao navegador para não apagar os dados do apresentador quando faltar espaço
  try { if (document.body.classList.contains('presenter-area') && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch {}

  // ---------- eventos: localStorage
  const PREFIX = 'hz_ev_';
  const mediaIds = ev => ev.steps.map(s => s.media).filter(Boolean);
  const Events = {
    list() {
      const out = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) { try { out.push(normalize(JSON.parse(localStorage.getItem(k)))); } catch {} }
      }
      return out.filter(Boolean).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    },
    get(id) { try { return normalize(JSON.parse(localStorage.getItem(PREFIX + id))); } catch { return null; } },
    save(ev, quiet) {
      ev.updatedAt = new Date().toISOString();
      try { localStorage.setItem(PREFIX + ev.id, JSON.stringify(ev)); return true; } catch { if (!quiet) toast(SPACE_FULL_MSG, true); return false; }
    },
    create(data = {}) {
      return normalize({ id: uid(), title: 'Novo evento', steps: [], createdAt: new Date().toISOString(), ...data });
    },
    async remove(id) {
      const ev = Events.get(id);
      localStorage.removeItem(PREFIX + id);
      if (!ev) return;
      // a mídia só sai se nenhum outro evento usa
      const used = new Set(Events.list().flatMap(mediaIds));
      for (const m of mediaIds(ev)) if (!used.has(m)) await Media.del(m).catch(() => {});
    },
    async duplicate(id) {
      const src = Events.get(id);
      if (!src) return null;
      const ev = JSON.parse(JSON.stringify(src));
      ev.id = uid(); ev.title = (src.title + ' (cópia)').slice(0, 120); ev.createdAt = new Date().toISOString();
      ev.steps.forEach(s => { s.id = uid(); });
      for (const s of ev.steps) if (s.media) { const b = await Media.get(s.media).catch(() => null); s.media = b ? await Media.put(b) : null; }
      Events.save(ev);
      return ev;
    },
  };
  const str = (v, max) => String(v == null ? '' : v).slice(0, max);
  function normalizeStep(s) {
    if (!s || !TYPES[s.type]) return null;
    const o = { id: typeof s.id === 'string' && s.id ? s.id : uid(), type: s.type, title: str(s.title, 200) };
    if (s.type === 'slide') {
      o.kind = SLIDE_KINDS[s.kind] ? s.kind : 'texto';
      o.text = str(s.text, 2000);
      o.color = /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : SLIDE_COLORS[0];
      o.media = typeof s.media === 'string' ? s.media : null;
      if (s.page) o.page = Number(s.page) || null;
    }
    if (s.type === 'opinion') { o.mode = ['sn', 'custom'].includes(s.mode) ? s.mode : 'cd'; o.opts = str(Array.isArray(s.opts) ? s.opts.join('\n') : s.opts, 1000); o.doubt = !!s.doubt; o.live = s.live !== false; }
    if (s.type === 'break') { const m = Math.round(Number(s.min)); o.min = m >= 1 && m <= 120 ? m : 15; o.race = s.race !== false; o.build = [60, 90, 120, 180].includes(Number(s.build)) ? Number(s.build) : 90; o.cheer = str(s.cheer, 80); for (const k of ['rp1', 'rp2', 'rp3']) o[k] = str(s[k], 80); }
    if (s.type === 'cloud') { o.max = [1, 2, 3].includes(Number(s.max)) ? Number(s.max) : 3; o.mod = s.mod !== false; }
    if (s.type === 'quiz') o.quizRef = typeof s.quizRef === 'string' ? s.quizRef : null;
    if (s.type === 'wheel') {
      o.source = ['sala', 'lista', 'brindes'].includes(s.source) ? s.source : 'sala';
      o.names = str(s.names, 50000); o.prizes = str(s.prizes, 20000); o.queue = str(s.queue, 20000);
    }
    return o;
  }
  function normalize(ev) {
    if (!ev || typeof ev !== 'object' || !ev.id) return null;
    return { ...ev, title: str(ev.title, 120), season: SEASONS[ev.season] ? ev.season : 'padrao', steps: (Array.isArray(ev.steps) ? ev.steps : []).map(normalizeStep).filter(Boolean) };
  }
  const newStep = type => normalizeStep({
    slide: { type: 'slide', kind: 'texto', title: 'Título do slide', text: 'Primeiro ponto\nSegundo ponto' },
    opinion: { type: 'opinion', title: 'Escreva aqui a frase ou pergunta', mode: 'cd', doubt: false, live: true },
    break: { type: 'break', title: 'Intervalo', min: 15, race: true, build: 90 },
    cloud: { type: 'cloud', title: 'Em uma palavra, como você está chegando?', max: 3, mod: true },
    quiz: { type: 'quiz', title: 'Quiz', quizRef: null },
    wheel: { type: 'wheel', title: 'Sorteio de brindes', source: 'sala' },
  }[type]);
  const stepLabel = s => s.title || (s.type === 'slide' ? `Slide (${SLIDE_KINDS[s.kind]})` : TYPES[s.type].name);

  // ---------- abrir a sala do evento
  // Para o servidor: etapas com tipo e título (slide: também o formato); quiz completo, do quiz salvo neste navegador.
  function livePayload(ev) {
    return {
      id: ev.id, title: ev.title, season: SEASONS[ev.season] ? ev.season : 'padrao',
      steps: ev.steps.map(s => {
        const o = { id: s.id, type: s.type, title: s.type === 'slide' ? str(s.title, 120) : s.title };
        if (s.type === 'slide') o.kind = s.kind;
        if (s.type === 'opinion') { o.mode = s.mode; o.doubt = !!s.doubt; o.live = s.live !== false; if (s.mode === 'custom') o.opts = customOptions(s.opts); }
        if (s.type === 'cloud') { o.max = s.max; o.mod = s.mod !== false; }
        if (s.type === 'break') { o.min = s.min; o.race = s.race !== false; o.build = s.build; o.cheer = s.cheer || ''; o.prizes = [s.rp1, s.rp2, s.rp3].map(x => x || ''); }
        if (s.type === 'wheel') { o.source = s.source; o.names = lines(s.names); o.prizes = lines(s.prizes); o.queue = lines(s.queue || ''); }
        if (s.type === 'quiz') { const q = s.quizRef && QuizStore.get(s.quizRef); o.quizRef = s.quizRef; o.quiz = q ? withoutBlankQuestions(q) : { title: s.title, questions: [] }; }
        return o;
      }),
    };
  }
  // pendências que impedem apresentar (as mesmas do servidor, para mostrar antes)
  function problems(ev) {
    const out = [];
    if (!(ev.title || '').trim()) out.push({ msg: 'Dê um nome ao evento.' });
    if (!ev.steps.length) out.push({ msg: 'Adicione pelo menos uma etapa ao roteiro.' });
    ev.steps.forEach((s, i) => {
      if (s.type === 'opinion' && !(s.title || '').trim()) return out.push({ step: i, msg: `Etapa ${i + 1}: escreva a pergunta ou frase da opinião.` });
      if (s.type === 'opinion' && s.mode === 'custom' && customOptions(s.opts).length < 2) return out.push({ step: i, msg: `Etapa ${i + 1}: escreva pelo menos 2 opções de resposta (uma por linha).` });
      if (s.type === 'cloud' && !(s.title || '').trim()) return out.push({ step: i, msg: `Etapa ${i + 1}: escreva a pergunta da nuvem de palavras.` });
      if (s.type !== 'quiz') return;
      const q = s.quizRef && QuizStore.get(s.quizRef);
      if (!q) return out.push({ step: i, msg: `Etapa ${i + 1}: escolha ou crie o quiz.` });
      const errs = validateQuiz(withoutBlankQuestions(q)).filter(e => !/contraste/i.test(e));
      if (errs.length) out.push({ step: i, msg: `Etapa ${i + 1} (${q.title || 'quiz'}): ${errs[0]}` });
    });
    return out;
  }
  async function start(ev) {
    const p = problems(ev);
    if (p.length) { toast(p[0].msg, true); return false; }
    try {
      const r = await api('/api/events', { method: 'POST', body: JSON.stringify({ event: livePayload(ev) }) });
      LiveStore.prune();
      LiveStore.claim(r.code, null);
      const rec = LiveStore.get(r.code);
      LiveStore._put({ ...rec, eventId: ev.id });
      location.href = '/admin/ao-vivo/' + r.code;
      return true;
    } catch (e) {
      toast(e.data && e.data.errors ? e.data.errors[0] : e.message, true);
      return false;
    }
  }

  // ---------- backup de um evento (com slides, imagens, vídeos e os quizzes usados)
  const blobToData = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  const dataToBlob = async d => (await fetch(d)).blob();
  async function backup(id) {
    const ev = Events.get(id);
    if (!ev) return;
    const media = {};
    for (const m of mediaIds(ev)) { const b = await Media.get(m).catch(() => null); if (b) media[m] = await blobToData(b); }
    const quizzes = ev.steps.filter(s => s.type === 'quiz' && s.quizRef).map(s => QuizStore.get(s.quizRef)).filter(Boolean);
    const out = { app: 'hirozilla', kind: 'event', version: 1, exportedAt: new Date().toISOString(), event: ev, media, quizzes };
    const name = `evento-${(ev.title || 'evento').normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40)}.json`;
    downloadBlob(new Blob([JSON.stringify(out)], { type: 'application/json' }), name);
  }
  // Importa um backup de evento. Ids novos para evento, etapas e mídia (nunca sobrescreve o que existe aqui).
  // Quiz com o mesmo id: se já existe e é igual, reaproveita; se é diferente, entra como cópia.
  async function importBackup(file) {
    let d;
    try { d = JSON.parse(await file.text()); } catch { throw new Error('Arquivo inválido. Escolha um backup de evento (.json).'); }
    if (!d || d.kind !== 'event' || !d.event || !Array.isArray(d.event.steps)) throw new Error('Este arquivo não é um backup de evento do Hiroka Eventos.');
    const quizMap = {};
    for (const q of Array.isArray(d.quizzes) ? d.quizzes : []) {
      if (!q || !q.id) continue;
      const here = QuizStore.get(q.id);
      if (here && JSON.stringify(here.questions) === JSON.stringify(q.questions)) { quizMap[q.id] = q.id; continue; }
      const copy = withBranding(JSON.parse(JSON.stringify(q)));
      if (here) copy.id = uid();
      if (!QuizStore.save(copy)) throw new Error(SPACE_FULL_MSG);
      quizMap[q.id] = copy.id;
    }
    const ev = normalize({ ...d.event, id: uid(), createdAt: new Date().toISOString() });
    if (!ev) throw new Error('Este arquivo não é um backup de evento do Hiroka Eventos.');
    for (const s of ev.steps) {
      s.id = uid();
      if (s.type === 'quiz') s.quizRef = quizMap[s.quizRef] || null;
      if (s.media) s.media = d.media && d.media[s.media] ? await Media.put(await dataToBlob(d.media[s.media])) : null;
    }
    if (Events.list().some(e => e.title === ev.title)) ev.title = (ev.title + ' (importado)').slice(0, 120);
    if (!Events.save(ev)) throw new Error(SPACE_FULL_MSG);
    return ev;
  }

  // ---------- desenho de um slide no palco (16:9). url = objeto da imagem ou do vídeo (IndexedDB), quando houver.
  function slideHtml(s, url, opts = {}) {
    const t = esc(s.title || '');
    if (s.kind === 'capa') return `<div class="sc capa" style="background:${s.color}"><p class="t1">${t}</p>${s.text ? `<p class="t2">${esc(s.text)}</p>` : ''}</div>`;
    if (s.kind === 'texto') {
      const items = (s.text || '').split('\n').map(x => x.trim()).filter(Boolean);
      return `<div class="sc txt" style="border-color:${s.color}"><p class="t1">${t}</p>${items.length ? `<ul>${items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`;
    }
    if (url && s.kind === 'imagem') return `<div class="sc"><img class="full" src="${esc(url)}" alt="${t}"></div>`;
    if (url && s.kind === 'video') return `<div class="sc"><video class="full" src="${esc(url)}" controls playsinline preload="auto"${opts.muted ? ' muted' : ''}></video></div>`;
    const what = s.kind === 'video' ? 'o vídeo' : 'a imagem';
    return `<div class="sc cen sMid"><p class="sT">${t || (s.kind === 'video' ? 'Vídeo' : 'Imagem')}</p><p class="note">${s.media ? `Não encontramos ${what} neste navegador. Abra o evento no computador em que ele foi montado ou importe o backup do evento.` : `Escolha ${what} em Montar.`}</p></div>`;
  }

  const lines = t => String(t || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);

  // ---------- roleta: o servidor já sorteou; aqui só se desenha e revela
  const WHEEL_COLORS = ['#c8303a', '#2f6fec', '#8e4ec6', '#0b7f3e', '#a86400'];
  // st = { source, count, labels }; spin = { index, count, labels, result, to, code } (ou nada); revealed: mostra o resultado
  function wheelStage(st, { spin = null, revealed = false, top = '' } = {}) {
    const src = spin ? spin.source || st.source : st.source;
    const n = Math.max(1, spin ? spin.count : st.count || 0), labels = spin ? spin.labels : st.labels;
    const seg = 360 / n;
    const color = i => (i === n - 1 && n > 1 && i % 5 === 0 ? WHEEL_COLORS[2] : WHEEL_COLORS[i % 5]);
    const grad = (spin ? spin.count : st.count) ? Array.from({ length: n }, (_, i) => `${color(i)} ${i * seg}deg ${(i + 1) * seg}deg`).join(',') : '#c9c7d1 0 360deg';
    const names = labels && n <= 26 ? labels.map((x, i) => `<span style="transform:rotate(${(i + 0.5) * seg - 90}deg)">${esc(x)}</span>`).join('') : '';
    const P = src === 'brindes';
    let big, small;
    if (spin && revealed) {
      big = `${esc(spin.result)}!`;
      small = P ? `é o brinde de <b>${esc(spin.to || '')}</b>` : spin.prize ? `ganhou <b>${esc(spin.prize)}</b>` : 'ganhou o sorteio';
      if (spin.code) small += `<br><span class="wcode">${esc(spin.code)}</span>`;
    } else if (spin) {
      big = P && spin.to ? `Para ${esc(spin.to)}…` : 'Sorteando…';
      small = !P && spin.prize ? `Valendo: <b>${esc(spin.prize)}</b>` : '';
    } else {
      big = P ? 'Qual brinde será?' : 'Quem será?';
      const c = st.count || 0;
      small = c ? `${c} ${P ? (c === 1 ? 'brinde' : 'brindes') : (c === 1 ? 'nome' : 'nomes')} na roleta` : (P ? 'Nenhum brinde na lista' : 'Ninguém para sortear ainda');
    }
    // 5.4: brinde que vale no próximo giro (fila de brindes ao sortear pessoas)
    if (!P && st.valendo && (!spin || revealed)) top += `<p class="wval">${spin ? 'Próximo brinde' : 'Valendo'}: <b>${esc(st.valendo)}</b></p>`;
    return `<div class="sc wh">${top}<div class="wheelw"><div style="position:relative"><i class="ptr"></i><div class="wheel" id="wheel" style="background:conic-gradient(${grad})">${names}</div></div>
      <div class="wtxt ${spin && revealed ? 'won' : ''}" role="status"><p class="sT">${big}</p><p>${small}</p></div></div></div>`;
  }
  // ângulo final para o ponteiro (no alto) cair no meio da fatia sorteada
  const wheelAngle = (index, count, turns = 6) => turns * 360 - (index + 0.5) * (360 / Math.max(1, count));

  // palco da opinião (telão e prévia do Montar). step = { title, options }; counts = votos por opção (anônimos)
  function opinionStage(step, { counts = null, show = true, top = '' } = {}) {
    const opts = step.options || [];
    const n = counts ? counts.reduce((a, b) => a + b, 0) : 0;
    const pct = i => (n && counts ? Math.round(counts[i] * 100 / n) : 0);
    const mid = show
      ? opts.map((o, i) => `<div class="bar"><span>${esc(o)}</span><div><i data-b="${i}" style="background:${opinionColor(opts, i)};width:${pct(i)}%"></i></div><b data-n="${i}">${pct(i)}%</b></div>`).join('')
      : '<p class="sT" style="text-align:center">Vote agora pelo celular</p><p style="text-align:center">O resultado aparece quando a votação encerrar</p>';
    return `<div class="sc op ${opts.length > 4 ? 'many' : ''}">${top}<p class="sT">${esc(step.title)}</p><div class="sMid">${mid}</div></div>`;
  }
  // palco da nuvem (telão e prévia do Montar). words = [[palavra, vezes]], as mais repetidas primeiro.
  // A posição de cada palavra vem do próprio texto (não pula de lugar quando chega outra); as maiores ficam no meio.
  function cloudStage(step, { words = [], top = '' } = {}) {
    const max = Math.max(1, ...words.map(w => w[1]));
    const h = w => { let x = 7; for (const c of w) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
    const big = words.slice(0, 12), rest = words.slice(12).sort((a, b) => h(a[0]) - h(b[0]));
    const mid = [];
    big.forEach((w, i) => (i % 2 ? mid.push(w) : mid.unshift(w)));
    const half = Math.ceil(rest.length / 2);
    const list = [...rest.slice(0, half), ...mid, ...rest.slice(half)];
    const fs = n => (words.length > 40 ? 2.6 + 4.4 * n / max : 3.4 + 6 * n / max).toFixed(1);
    const body = list.length
      ? list.map(([w, n]) => `<span style="font-size:${fs(n)}cqw;color:${CLOUD_COLORS[h(w) % CLOUD_COLORS.length]}" title="${n}">${esc(w)}</span>`).join('')
      : '<span class="empty">As palavras aprovadas aparecem aqui</span>';
    return `<div class="sc">${top}<p class="sT">${esc(step.title)}</p><div class="cloud">${body}</div></div>`;
  }
  // ---------- avatares da corrida das boias (desenho original do protótipo aprovado)
  const AV_CHARS = { foca: 'Foca', pato: 'Pato', cavalo: 'Cavalo-marinho', duende: 'Duende', robo: 'Robô' };
  const AV_COLORS = ['#7f93ad', '#ffd23f', '#ff8fa3', '#7fd069', '#ffa75e', '#b79bff', '#5cc8c0', '#ee82d8'];
  const AV_BOIAS = ['#c8102e', '#2f6fec', '#e9a100', '#0b7f3e', '#8e4ec6'];
  const AV_FACES = { feliz: 'Feliz', bravo: 'Bravo', sono: 'Com sono', amor: 'Apaixonado' };
  const AV_ACC = { nada: 'Nada', oculos: 'Óculos', bone: 'Boné', coroa: 'Coroa', fone: 'Fone', cachecol: 'Cachecol' };
  // visual do período (5.1): cores do lago e acessório da época (desenhos do protótipo aprovado)
  const SEASONS = {
    padrao: { label: 'Padrão', sky: '#bfe6f5', water: ['#4fb0d4', '#1f7fae'] },
    natal: { label: 'Natal', name: 'Gorro', hat: true, sky: '#dff1ea', water: ['#3f9c8a', '#14604f'], svg: '<path d="M28 22C32-2 62-8 78 14c-6-2-9 0-12 8z" fill="#c8102e"/><circle cx="79" cy="16" r="6" fill="#fff"/><rect x="25" y="17" width="50" height="9" rx="4.5" fill="#fff"/>' },
    carnaval: { label: 'Carnaval', name: 'Máscara', hat: false, sky: '#ffe08a', water: ['#8b6fd6', '#5a3aa8'], svg: '<path d="M72 30c10-6 12-20 8-30-10 6-14 18-12 28z" fill="#0fae8b"/><path d="M76 34c12-2 18-12 18-20-12 0-20 8-22 16z" fill="#ffd23f"/><path d="M26 32c8-6 18-4 24 0 6-4 16-6 24 0 1 14-16 17-24 8-8 9-25 6-24-8z" fill="#8e4ec6"/><ellipse cx="40" cy="38" rx="6" ry="5" fill="#fff"/><ellipse cx="60" cy="38" rx="6" ry="5" fill="#fff"/><circle cx="40" cy="38" r="3" fill="#14142b"/><circle cx="60" cy="38" r="3" fill="#14142b"/>' },
    junina: { label: 'São João', name: 'Chapéu de palha', hat: true, sky: '#ffcf9b', water: ['#3a6fb0', '#1d3f74'], svg: '<ellipse cx="50" cy="22" rx="36" ry="7" fill="#d79a2b"/><path d="M33 21c0-24 34-24 34 0z" fill="#efbf55"/><path d="M33 19c10 4 24 4 34 0v-5c-10 4-24 4-34 0z" fill="#c8102e"/>' },
    hallo: { label: 'Halloween', name: 'Chapéu de bruxa', hat: true, sky: '#e7c9f2', water: ['#6a4c93', '#352253'], svg: '<ellipse cx="50" cy="21" rx="33" ry="6" fill="#2b1d3a"/><path d="M34 20L58-11l9 31z" fill="#3d2a52"/><path d="M34 20c10 3 23 3 33 0l-1.5-6c-9 3-20 3-28 0z" fill="#f07a13"/>' },
  };
  // época em uso nesta página (null = padrão, sem acessório da época)
  let season = null;
  const setSeason = k => { season = k && k !== 'padrao' && SEASONS[k] ? { key: k, ...SEASONS[k] } : null; };
  const pondStyle = () => { const s = season || SEASONS.padrao; return `--sk:${s.sky};--wa1:${s.water[0]};--wa2:${s.water[1]}`; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  // com época, o acessório da época sai mais vezes no sorteio (como no protótipo)
  const randomAvatar = () => ({ p: pick(Object.keys(AV_CHARS)), c: pick(AV_COLORS), b: pick(AV_BOIAS), e: pick(Object.keys(AV_FACES)), a: pick([...Object.keys(AV_ACC), ...(season ? ['epoca', 'epoca'] : [])]) });
  function avatarInner(o, noBoia) {
    const { p, c, e, a } = o, K = '#14142b', ey = p === 'robo' ? '#9ff3ff' : K;
    const hat = a === 'bone' || a === 'coroa' || (a === 'epoca' && season && season.hat);
    const body = {
      foca: `<path d="M26 66C10 67 5 78 8 86c9 0 16-4 19-10zM74 66c16 1 21 12 18 20-9 0-16-4-19-10z" fill="${c}"/><path d="M22 90C19 58 26 15 50 15s31 43 28 75z" fill="${c}"/><path d="M35 90c-2-20 3-30 15-30s17 10 15 30z" fill="#fff7"/><path d="M36 49H19M36 52l-16 4M64 49h17M64 52l16 4" stroke="${K}" stroke-width="1.4"/><ellipse cx="43.5" cy="50" rx="9" ry="7" fill="#fffc"/><ellipse cx="56.5" cy="50" rx="9" ry="7" fill="#fffc"/><ellipse cx="50" cy="45" rx="5" ry="3.6" fill="${K}"/>`,
      pato: `<path d="M24 70c-11 1-16 8-16 14 8 2 15-1 19-6zM76 70c11 1 16 8 16 14-8 2-15-1-19-6z" fill="${c}"/><path d="M22 90c-6-20 8-32 28-32s34 12 28 32z" fill="${c}"/><path d="M45 18c-6-8 1-12 4-7 3-6 10-2 6 7z" fill="${c}"/><circle cx="50" cy="38" r="23" fill="${c}"/><path d="M36 90c0-14 5-20 14-20s14 6 14 20z" fill="#fff6"/><ellipse cx="50" cy="51" rx="14" ry="6.5" fill="#f07a13"/><path d="M37 51c8 3 18 3 26 0" stroke="#a84c00" stroke-width="1.6" fill="none"/>`,
      cavalo: `<path d="M28 30l-8-9 11-1-1-11 11 6 9-11 9 11 11-6-1 11 11 1-8 9z" fill="${c}"/><path d="M28 30l-8-9 11-1-1-11 11 6 9-11 9 11 11-6-1 11 11 1-8 9z" fill="#0002"/><path d="M32 62c-14-5-20 4-19 12 9 2 17-1 20-6zM68 62c14-5 20 4 19 12-9 2-17-1-20-6z" fill="#fff9"/><path d="M32 90c-5-14-3-28 4-36h28c7 8 9 22 4 36z" fill="${c}"/><path d="M38 66h24M36 74h28M36 82h28" stroke="#fff8" stroke-width="3.5" stroke-linecap="round"/><circle cx="50" cy="36" r="22" fill="${c}"/><rect x="41" y="43" width="18" height="17" rx="8" fill="${c}"/><rect x="41" y="43" width="18" height="17" rx="8" fill="#fff8"/><circle cx="46.5" cy="54" r="1.7"/><circle cx="53.5" cy="54" r="1.7"/>`,
      duende: `<path d="M32 34L7 24c2 14 12 22 25 22zM68 34l25-10c-2 14-12 22-25 22z" fill="#9ccc78"/><path d="M24 90c-3-20 9-32 26-32s29 12 26 32z" fill="${c}"/><circle cx="50" cy="40" r="22" fill="#b9e09a"/>${hat ? '' : `<path d="M26 33C30 16 44 8 60-7c1 14 12 26 14 40-15-7-33-7-48 0z" fill="${c}"/><circle cx="60" cy="-6" r="5" fill="#ffd23f"/>`}<circle cx="50" cy="45" r="3.8" fill="#84b862"/>`,
      robo: `${hat ? '' : '<path d="M50 18V3" stroke="#77748a" stroke-width="3"/><circle cx="50" cy="0" r="5.5" fill="#ffd23f"/>'}<path d="M27 68H14v16M73 68h13v16" stroke="#77748a" stroke-width="6" fill="none" stroke-linecap="round"/><rect x="27" y="58" width="46" height="34" rx="7" fill="${c}"/><circle cx="50" cy="72" r="6" fill="#fff9"/><rect x="23" y="15" width="54" height="44" rx="11" fill="${c}"/><rect x="29" y="23" width="42" height="30" rx="8" fill="${K}"/>`,
    }[p] || '';
    const heart = x => `<path d="M${x} 43c-9-6-6-12-2.5-11 1.5 0 2.5 2 2.5 2s1-2 2.5-2c3.5-1 6.5 5-2.5 11z" fill="#ff3b5c"/>`;
    const dot = `<circle cx="40" cy="37" r="3.8" fill="${ey}"/><circle cx="60" cy="37" r="3.8" fill="${ey}"/>` + (p === 'robo' ? '' : '<circle cx="41.3" cy="35.7" r="1.2" fill="#fff"/><circle cx="61.3" cy="35.7" r="1.2" fill="#fff"/>');
    const face = { feliz: dot, bravo: dot + `<path d="M33 29l11 4M67 29l-11 4" stroke="${ey}" stroke-width="3" stroke-linecap="round"/>`, sono: `<path d="M35 37q5 4 10 0M55 37q5 4 10 0" stroke="${ey}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M79 14h8l-8 9h8" stroke="#14142b" stroke-width="2.4" fill="none"/>`, amor: heart(40) + heart(60) }[e] || dot;
    const my = p === 'foca' ? 54 : p === 'duende' ? 52 : p === 'robo' ? 46 : 0;
    const mouth = my ? `<path d="M44 ${my}q6 ${e === 'bravo' ? -4 : e === 'sono' ? 0 : 5} 12 0" stroke="${ey}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` : '';
    const acc = { nada: '', oculos: '<path d="M28 32h44M30 32h17v6c0 8-17 8-17 0zM53 32h17v6c0 8-17 8-17 0z" fill="#14142b" stroke="#14142b" stroke-width="2"/><path d="M34 35l4 0M57 35l4 0" stroke="#fff" stroke-width="2"/>', bone: '<path d="M27 25C27 3 73 3 73 25z" fill="#2f6fec"/><path d="M50 20h34c5 0 5 7 0 7H50z" fill="#1c4fb5"/><circle cx="50" cy="9" r="2.5" fill="#fff"/>', coroa: '<path d="M30 22V2l10 9 10-13 10 13 10-9v20z" fill="#ffc928" stroke="#a86400" stroke-width="1.5"/><circle cx="50" cy="14" r="3" fill="#c8102e"/>', fone: '<path d="M25 38C22 2 78 2 75 38" fill="none" stroke="#14142b" stroke-width="5"/><rect x="18" y="31" width="11" height="18" rx="5" fill="#c8102e"/><rect x="71" y="31" width="11" height="18" rx="5" fill="#c8102e"/>', cachecol: '<path d="M27 58c14 8 32 8 46 0l3 9c-16 9-36 9-52 0z" fill="#c8102e"/><path d="M60 66l10-2 3 18-11 2z" fill="#a30d25"/>', epoca: season ? season.svg : '' }[a] || '';
    const boia = noBoia ? '' : `<g fill="none"><ellipse cx="50" cy="88" rx="38" ry="8" stroke="${o.b}" stroke-width="13"/><ellipse cx="50" cy="88" rx="38" ry="8" stroke="#fff" stroke-width="13" stroke-dasharray="13 24.5"/></g>`;
    return body + face + mouth + acc + boia;
  }
  const avatar = (o, noBoia) => (o ? `<svg viewBox="0 -14 100 118" aria-hidden="true">${avatarInner(o, noBoia)}</svg>` : '');

  // ---------- corrida das boias (5.2): a corrida dura o intervalo. r = lugar de chegada (0 = primeiro).
  // Mesma fórmula do servidor (event.js raceX): o telão desenha, o servidor calcula a posição do celular.
  function raceX(o, t, n) {
    const f = n > 1 ? 1 - 0.45 * o.r / (n - 1) : 1;
    if (t <= 0) return 0;
    if (t >= 1) return f;
    return Math.max(0, f * t + Math.sin(Math.PI * t) * (0.03 * Math.sin(o.a + t * o.s * 1.6) + 0.012 * Math.sin(o.b + t * o.s * 4)));
  }
  function racePositions(runners, t) {
    const n = runners.length;
    const idx = runners.map((o, i) => [i, t >= 1 ? -o.r : raceX(o, t, n)]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    const pos = new Array(n);
    idx.forEach(([i], k) => { pos[i] = k + 1; });
    return pos;
  }
  const RACE_SHOT = 20e3, RACE_ZOOM = 10e3, RACE_FINAL = 120e3, RACE_PAGE = 13;
  const RACE_SEQ = ['lead', 'mid', 'zoom', 'back', 'lead', 'last', 'zoom'];
  // câmeras: líderes (1–10), pelotão do meio (11–110), fundo, lanterninhas (últimos 40)
  function raceGroups(n) {
    const z = Math.max(10, n - 40);
    return [
      { k: 'lead', lab: 'Líderes', from: 1, to: Math.min(10, n) },
      { k: 'mid', lab: 'Pelotão do meio', from: 11, to: Math.min(110, z) },
      { k: 'back', lab: 'Fundo do pelotão', from: 111, to: z },
      { k: 'last', lab: 'Lanterninhas', from: z + 1, to: n },
    ].filter(g => g.from <= g.to);
  }
  // quem mais subiu no último minuto (para o zoom automático e para o painel)
  function raceClimbers(runners, ms, total, k = 3) {
    if (ms < 30e3) return [];
    const now = racePositions(runners, Math.min(1, ms / total)), before = racePositions(runners, Math.max(0, (ms - 60e3) / total));
    return runners.map((o, i) => ({ i, d: before[i] - now[i], pos: now[i] })).filter(x => x.d > 0).sort((a, b) => b.d - a.d || a.pos - b.pos).slice(0, k);
  }
  // telão durante a montagem: contagem e as boias que vão chegando
  function raceBuildStage(step, { end }) {
    const fleet = step.fleet || [];
    return `<div class="sc pond build" style="${pondStyle()}"><div class="hd"><span>Corrida das boias</span><span>Monte em <span class="bclock" data-end="${end}">${clockText(end - Date.now())}</span></span></div>
      <div class="bwrap"><p class="bt">Monte sua boia pelo celular!</p><p class="bs">Escolha o bicho, a cor e o seu nome. Quem montar corre durante o intervalo inteiro.</p>
      <p class="bn"><b>${step.ready || 0}</b> ${step.ready === 1 ? 'boia pronta' : 'boias prontas'}</p>
      <div class="fleet">${fleet.map(x => `<span title="${esc(x.name)}">${avatar(x.av)}<i>${esc(x.name.split(' ')[0])}</i></span>`).join('')}</div></div></div>`;
  }

  // Transmissão da corrida num canvas (o telão e a tela principal desenham a mesma coisa: a câmera automática
  // depende só do tempo de corrida). st = { race, receivedAt } com race = { runners, elapsed, total, cam, zoom }.
  function raceTV(canvas) {
    const g = canvas.getContext('2d'), W = 1600, H = 900;
    canvas.width = W; canvas.height = H;
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    const imgs = new Map();
    const img = av => { const k = JSON.stringify(av) + (season ? season.key : ''); let m = imgs.get(k); if (!m) { m = new Image(); m.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -14 100 118" width="128" height="151">${avatarInner(av)}</svg>`); imgs.set(k, m); } return m; };
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let st = null, raf = 0, cam = { a: 0, b: 0.3 }, prevTop = [], narr = { txt: '', at: 0 }, lastKind = '';
    const MX0 = 250, MX1 = W - 340, MY0 = 110, MY1 = H - 120;
    const txt = (s, x, y, { size = 26, w = 800, c = '#fff', al = 'left', stroke = true, max } = {}) => {
      g.font = `${w} ${size}px ${font}`; g.textAlign = al; g.textBaseline = 'middle';
      if (max && g.measureText(s).width > max) g.font = `${w} ${Math.max(12, Math.floor(size * max / g.measureText(s).width))}px ${font}`;
      if (stroke) { g.lineWidth = Math.max(3, size / 6); g.strokeStyle = '#06385099'; g.strokeText(s, x, y); }
      g.fillStyle = c; g.fillText(s, x, y);
    };
    const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
    const clock = ms => clockText(ms);
    const sea = () => season || SEASONS.padrao;
    function bg() {
      const s = sea();
      g.fillStyle = s.sky; g.fillRect(0, 0, W, 90);
      const gr = g.createLinearGradient(0, 90, 0, H); gr.addColorStop(0, s.water[0]); gr.addColorStop(1, s.water[1]);
      g.fillStyle = gr; g.fillRect(0, 90, W, H - 90);
      g.strokeStyle = '#ffffff22'; g.lineWidth = 3;
      for (let y = 150; y < H - 110; y += 70) { g.beginPath(); g.moveTo(0, y); g.lineTo(W - 300, y); g.stroke(); }
    }
    function finish(px) { const sq = 14; for (let y = MY0; y < MY1; y += sq) for (let k = 0; k < 2; k++) { g.fillStyle = ((y / sq | 0) + k) % 2 ? '#14142b' : '#fff'; g.fillRect(px + k * sq, y, sq, sq); } }
    function camTo(list, pad, lockFinish, minW = 0.12) {
      let a = Math.min(...list.map(o => o.x)) - pad, b = Math.max(...list.map(o => o.x)) + pad;
      if (b - a < minW) { const m = (a + b) / 2; a = m - minW / 2; b = m + minW / 2; }
      if (lockFinish && b > 0.8) b = Math.max(b, 1.03); // a chegada entra na imagem só quando está perto
      const k = reduce ? 1 : 0.08; cam.a += (a - cam.a) * k; cam.b += (b - cam.b) * k;
    }
    function field(list, { size = 60, lanes = 10, pos = true }) {
      const span = Math.max(0.001, cam.b - cam.a), px = x => MX0 + (x - cam.a) / span * (MX1 - MX0 - size);
      if (cam.b >= 1) finish(px(1) + size * 0.85);
      const sorted = [...list].sort((p, q) => p.i - q.i), L = Math.min(lanes, sorted.length), rowH = (MY1 - MY0 - size * 1.1) / Math.max(1, L - 1);
      const pts = sorted.map((o, j) => ({ o, x: px(o.x), y: MY0 + (j % L) * rowH + ((j / L | 0) % 2) * rowH * 0.45 })).sort((p, q) => p.y - q.y);
      const now = performance.now();
      for (const p of pts) {
        const bob = reduce ? 0 : Math.sin(now / 300 + p.o.i) * 3;
        g.drawImage(img(p.o.av), p.x, p.y + bob, size, size * 1.18);
        txt((pos ? p.o.pos + 'º ' : '') + (size < 50 ? p.o.name.split(' ')[0] : short(p.o.name, 22)), p.x - 8, p.y + size * 0.55 + bob, { size: size < 50 ? 18 : 24, al: 'right' });
      }
    }
    function zoomCard(o, d, n) {
      g.fillStyle = '#14142bdd'; g.beginPath(); g.roundRect(W - 760, 120, 420, 500, 24); g.fill();
      g.drawImage(img(o.av), W - 680, 140, 260, 307);
      txt(short(o.name, 24), W - 550, 480, { size: 34, al: 'center', max: 390 });
      txt(`${o.pos}º de ${n}`, W - 550, 530, { size: 44, al: 'center', c: '#ffd23f' });
      txt(d > 0 ? `▲ subiu ${d} ${d === 1 ? 'posição' : 'posições'} no último minuto` : 'mantendo o ritmo', W - 550, 580, { size: 22, al: 'center', c: d > 0 ? '#7fd069' : '#fff' });
    }
    function sidebar(sorted, done) {
      g.fillStyle = '#0c324799'; g.fillRect(W - 300, 90, 300, H - 190);
      txt(done ? 'Chegada' : 'Agora', W - 150, 125, { size: 24, al: 'center' });
      sorted.slice(0, 5).forEach((o, k) => { const y = 175 + k * 100; g.drawImage(img(o.av), W - 285, y - 38, 64, 75); txt(`${k + 1}º`, W - 205, y, { size: 28 }); txt(short(o.name, 18), W - 160, y, { size: 21, w: 700, max: 148 }); });
    }
    function minimap(sorted, grp) {
      const y0 = H - 100, x = v => 60 + v * (W - 140);
      g.fillStyle = '#0c3247cc'; g.fillRect(0, y0, W, 100);
      g.fillStyle = '#ffffff40'; g.fillRect(60, y0 + 50, W - 140, 3);
      for (let k = 0; k < 2; k++) for (let j = 0; j < 6; j++) { g.fillStyle = (j + k) % 2 ? '#14142b' : '#fff'; g.fillRect(x(1) + k * 7, y0 + 22 + j * 7, 7, 7); }
      if (grp) { const m = sorted.slice(grp.from - 1, grp.to); if (m.length) { const a = x(Math.min(...m.map(o => o.x))), b = x(Math.max(...m.map(o => o.x))); g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.strokeRect(a - 8, y0 + 14, b - a + 16, 72); } }
      for (const o of sorted) { g.beginPath(); g.arc(x(o.x), y0 + 30 + (o.i % 7) * 7, 4, 0, 7); g.fillStyle = o.av.b; g.fill(); }
      txt(`${sorted.length} boias na água`, 60, y0 + 14, { size: 16, w: 700 });
    }
    function header(label, left, final) {
      g.fillStyle = final ? '#a85a00' : sea().sky; g.fillRect(0, 0, W, 90);
      const c = final ? '#fff' : '#0c3247';
      txt('Corrida das boias', 36, 45, { size: 38, c, stroke: false });
      txt(label, W / 2 + 40, 45, { size: 26, w: 700, c, al: 'center', stroke: false });
      txt(clock(left), W - 36, 45, { size: 44, c, al: 'right', stroke: false });
    }
    function banner(s) {
      if (!s) return;
      g.font = `800 26px ${font}`; const w = g.measureText(s).width + 50;
      g.fillStyle = '#14142bcc'; g.beginPath(); g.roundRect(40, MY1 - 20, w, 50, 25); g.fill();
      txt(s, 65, MY1 + 5, { size: 26, stroke: false });
    }
    function podium(sorted, n) {
      bg(); header('Pódio', 0, false);
      // 5.4: frase escolhida pelo apresentador; sem frase, depende de haver brinde
      const pz = st.race.prizes || [], any = pz.some(Boolean);
      txt(short(st.race.cheer || (any ? 'Ganharam um brinde!' : 'Chegaram na frente!'), 48), W / 2, 150, { size: 44, al: 'center', max: W - 120 });
      [[1, '#c3ccd8', 260], [0, '#f5b301', 340], [2, '#dd9a61', 210]].forEach(([k, c, h], j) => {
        const o = sorted[k]; if (!o) return; const x = W / 2 - 450 + j * 300;
        g.fillStyle = c; g.fillRect(x, H - 110 - h, 260, h);
        g.drawImage(img(o.av), x + 50, H - 110 - h - 190, 160, 189);
        txt(`${k + 1}º`, x + 130, H - 110 - h + 50, { size: 48, c: '#14142b', al: 'center', stroke: false });
        txt(short(o.name, 24), x + 130, H - 110 - h + 105, { size: 26, c: '#14142b', al: 'center', stroke: false, max: 245 });
        if (pz[k]) txt('🎁 ' + short(pz[k], 26), x + 130, H - 110 - h + 150, { size: 22, w: 600, c: '#14142b', al: 'center', stroke: false, max: 245 });
      });
      if (n > 3) txt(`Os outros ${n - 3} veem a posição no celular`, W / 2, H - 55, { size: 24, al: 'center' });
    }
    function frame() {
      if (!canvas.isConnected) return; // o palco mudou: para de desenhar
      raf = requestAnimationFrame(frame);
      if (!st || !st.race) return;
      const r = st.race, n = r.runners.length, wall = Date.now();
      const ms = Math.min(r.total, r.elapsed + (wall - st.receivedAt)), t = ms / r.total, left = r.total - ms, done = t >= 1;
      const R = r.runners.map((o, i) => ({ ...o, i, x: raceX(o, t, n) }));
      const pos = racePositions(r.runners, t); R.forEach((o, i) => { o.pos = pos[i]; });
      const sorted = [...R].sort((a, b) => a.pos - b.pos);
      if (done && wall - (st.receivedAt + r.total - r.elapsed) > 4000) return podium(sorted, n);
      bg();
      // narrador: ultrapassagens entre os 4 primeiros
      const top = sorted.slice(0, 4).map(o => o.i);
      if (prevTop.length && !done && ms > 5000) for (let k = 0; k < top.length; k++) if (prevTop[k] !== top[k]) { const o = R[top[k]], p = R[prevTop[k]]; if (p && o.pos < p.pos && performance.now() - narr.at > 4000) narr = { txt: k === 0 ? `${o.name} assume a liderança!` : `${o.name} passa ${p.name.split(' ')[0]} e é ${k + 1}º!`, at: performance.now() }; break; }
      prevTop = top;
      const final = left <= RACE_FINAL && !done, G = raceGroups(n);
      // zoom: o do apresentador (dura 10 s) ou o automático
      const shotN = Math.floor(ms / RACE_SHOT), auto = (r.cam || 'auto') === 'auto';
      let kind = auto ? RACE_SEQ[shotN % RACE_SEQ.length] : r.cam, zoom = null, zd = 0;
      if (r.zoom && r.zoom.ago + (wall - st.receivedAt) < RACE_ZOOM && R[r.zoom.i]) { zoom = R[r.zoom.i]; zd = (raceClimbers(r.runners, ms, r.total, n).find(x => x.i === zoom.i) || {}).d || 0; }
      else if (kind === 'zoom' && !final) { const c = raceClimbers(r.runners, ms - (ms % RACE_SHOT), r.total, 1)[0]; if (c) { zoom = R[c.i]; zd = c.d; } else kind = 'lead'; }
      if (kind === 'zoom' && !zoom) kind = 'lead';
      if (!G.some(x => x.k === kind)) kind = 'lead';
      let label, grp = null;
      if (ms < 4000 && !done) {
        label = 'Câmera geral · Largada'; cam = { a: -0.015, b: 0.22 };
        field(R, { size: n > 120 ? 30 : 40, lanes: Math.min(n, 24), pos: false });
        txt(ms < 2500 ? 'Largou! 🏁' : '', (W - 300) / 2, H / 2 - 40, { size: 120, al: 'center' });
      } else if (done) {
        label = '📸 Foto da chegada'; const m = sorted.slice(0, 6).map(o => ({ ...o, x: 1 - (o.pos - 1) * 0.012 })); cam = { a: 0.9, b: 1.01 }; field(m, { size: 110, lanes: 6 });
      } else if (zoom) {
        label = (final ? '🏁 RETA FINAL · ' : '') + '🔍 Câmera na boia';
        const nb = sorted.slice(Math.max(0, zoom.pos - 4), zoom.pos + 3); camTo(nb, 0.02, false, 0.06); field(nb, { size: 46, lanes: 7 }); zoomCard(zoom, zd, n);
      } else if (final) {
        label = '🏁 RETA FINAL · Líderes'; grp = G[0]; const m = sorted.slice(0, 10); camTo(m, 0.03, true); field(m, { size: 66, lanes: 10 });
      } else {
        const g0 = G.find(x => x.k === kind), pages = Math.ceil((g0.to - g0.from + 1) / RACE_PAGE);
        // cada tela do pelotão mostra 13 boias (uma por raia) e vira a cada 10 s
        const half = Math.floor((ms % RACE_SHOT) / (RACE_SHOT / 2));
        const occ = auto ? Math.floor(shotN / RACE_SEQ.length) * RACE_SEQ.filter(x => x === kind).length + RACE_SEQ.slice(0, shotN % RACE_SEQ.length).filter(x => x === kind).length : shotN;
        const page = (occ * 2 + half) % pages, from = g0.from + page * RACE_PAGE;
        grp = { from, to: Math.min(g0.to, from + RACE_PAGE - 1) }; label = `${g0.lab} (${grp.from}º–${grp.to}º)`;
        const m = sorted.slice(grp.from - 1, grp.to);
        if (kind + from !== lastKind) cam = { a: Math.min(...m.map(o => o.x)) - 0.02, b: Math.max(...m.map(o => o.x)) + 0.02 };
        camTo(m, kind === 'lead' ? 0.03 : 0.003, false, kind === 'lead' ? 0.12 : 0.004);
        field(m, { size: m.length > 10 ? 54 : 66, lanes: Math.max(10, m.length) });
        if (kind === 'last') banner('Nadando sem pressa… 🐢');
      }
      lastKind = zoom ? 'zoom' : kind + (grp ? grp.from : '');
      if (final && !zoom) banner(`Faltam ${clock(left)}! Volte para a sala!`);
      else if (!zoom && !done && kind !== 'last' && performance.now() - narr.at < 6000) banner('🎙 ' + narr.txt);
      header(label, left, final); sidebar(sorted, done); minimap(sorted, grp);
    }
    raf = requestAnimationFrame(frame);
    return { set(s) { st = s; }, stop() { cancelAnimationFrame(raf); } };
  }


  // ---------- intervalo: relógio regressivo. Cada tela conta sozinha até data-end (hora deste aparelho).
  const clockText = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  const backAt = end => new Date(end).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  function breakStage(step, { end = Date.now() + (step.min || 15) * 60e3, top = '' } = {}) {
    const over = end <= Date.now();
    return `<div class="sc brk">${top}<div class="sMid cen"><p class="sT">${esc(step.title || 'Intervalo')}</p>
      <p class="bclock" data-end="${end}">${over ? '0:00' : clockText(end - Date.now())}</p>
      <p class="bmsg" data-end="${end}">${over ? 'Já vamos voltar' : `Voltamos às ${backAt(end)}`}</p></div></div>`;
  }
  // atualiza os relógios da página (chamar a cada ~500 ms)
  function tickClocks(root = document) {
    const now = Date.now();
    root.querySelectorAll('.bclock[data-end]').forEach(e => { const t = clockText(+e.dataset.end - now); if (e.textContent !== t) e.textContent = t; });
    root.querySelectorAll('.bmsg[data-end]').forEach(e => { const t = +e.dataset.end <= now ? 'Já vamos voltar' : `Voltamos às ${backAt(+e.dataset.end)}`; if (e.textContent !== t) e.textContent = t; });
  }
  // diminui a nuvem até caber (em cqw: continua cabendo ao ampliar o telão)
  function fitCloud(root) {
    const c = root && root.querySelector('.cloud');
    if (!c) return;
    const spans = [...c.querySelectorAll('span[style]')];
    for (let i = 0; i < 14 && c.scrollHeight > c.clientHeight + 1; i++) spans.forEach(s => { s.style.fontSize = (parseFloat(s.style.fontSize) * 0.9).toFixed(2) + 'cqw'; });
  }
  // atualiza as barras sem redesenhar (a largura anima)
  function patchOpinion(root, counts) {
    const n = counts.reduce((a, b) => a + b, 0);
    counts.forEach((v, i) => {
      const bar = root.querySelector(`[data-b="${i}"]`), num = root.querySelector(`[data-n="${i}"]`);
      const pc = n ? Math.round(v * 100 / n) : 0;
      if (bar) bar.style.width = pc + '%';
      if (num) num.textContent = pc + '%';
    });
  }

  // lista de nomes ou brindes de um .xlsx/.csv (lida no servidor, só em memória)
  async function readList(f) {
    if (/\.xls$/i.test(f.name)) throw new Error('Este é um Excel antigo (.xls). Salve como .xlsx ou .csv e tente de novo.');
    if (f.size > 1024 * 1024) throw new Error('O arquivo passa de 1 MB. Deixe só a coluna dos nomes.');
    if (/\.txt$/i.test(f.name)) return { items: lines(await f.text()).map(x => x.slice(0, 80)).slice(0, 1000), column: null };
    const r = await fetch('/api/names/parse', { method: 'POST', headers: { authorization: 'Bearer ' + Auth.token, 'content-type': 'application/octet-stream' }, body: f });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Não foi possível ler o arquivo.');
    return d;
  }

  // ---------- convite (WhatsApp, Teams, link, QR e código)
  async function copyText(text, html) {
    try {
      if (html && window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]);
      } else await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // navegador sem permissão para a área de transferência: cópia pela seleção
      const t = document.createElement('textarea');
      t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0';
      document.body.append(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch {}
      t.remove();
      return ok;
    }
  }
  const inviteText = (title, url, code) => `Oi! Nosso encontro "${title}" já tem sala.\nEntre por aqui, no celular ou no computador:\n${url}\nCódigo: ${fmtCode(code)}`;
  async function invite(code, title) {
    let info = null, qr = '';
    try { [info, qr] = await Promise.all([fetch(`/api/sessions/${code}/info`).then(r => r.json()), fetch(`/api/sessions/${code}/qr.svg`).then(r => r.text())]); } catch {}
    const url = (info && info.joinUrl) || `${location.origin}/j/${code}`;
    const m = openModal(`<h2 id="inv-t" style="margin-top:0">Convide o grupo</h2>
      <div class="hz-inv">
        <div style="display:grid;gap:.6rem">
          <label for="inv-msg">Mensagem do convite <span class="muted small">(pode editar)</span></label>
          <textarea id="inv-msg" rows="6">${esc(inviteText(title, url, code))}</textarea>
          <a class="btn primary hz-wa" id="inv-wa" target="_blank" rel="noopener">Compartilhar no WhatsApp</a>
          <button data-inv="teams">Copiar convite para o Teams</button>
          <button data-inv="link">Copiar só o link</button>
          <p class="small muted" style="margin:0" id="inv-d">O mesmo link serve para celular e computador. Ninguém precisa de conta: só um apelido.</p>
        </div>
        <div class="hz-inv-qr"><div class="qr" aria-hidden="true">${qr}</div><p class="muted small" style="margin:.4rem 0 0">Código da sala</p><p class="cd">${esc(fmtCode(code))}</p><p class="small" style="overflow-wrap:anywhere;margin:0">${esc(url)}</p></div>
      </div>
      <div class="row end" style="margin-top:.8rem"><button class="primary" data-inv="close">Fechar</button></div>`, { labelledby: 'inv-t', describedby: 'inv-d', onDismiss: () => m.close() });
    const msg = m.bg.querySelector('#inv-msg'), wa = m.bg.querySelector('#inv-wa');
    const sync = () => { wa.href = 'https://wa.me/?text=' + encodeURIComponent(msg.value); };
    sync(); msg.addEventListener('input', sync);
    m.bg.addEventListener('click', async e => {
      const b = e.target.closest('[data-inv]');
      if (!b) return;
      if (b.dataset.inv === 'close') return m.close();
      if (b.dataset.inv === 'link') return toast(await copyText(url) ? 'Link copiado.' : `Não foi possível copiar. O link é ${url}`, false);
      if (b.dataset.inv === 'teams') {
        // no Teams o link fica clicável (cópia com HTML); em outros lugares vale o texto
        const html = esc(msg.value).replace(/\n/g, '<br>').replace(esc(url), `<a href="${esc(url)}">${esc(url)}</a>`);
        toast(await copyText(msg.value, html) ? 'Convite copiado. Cole na conversa ou no convite da reunião do Teams.' : 'Não foi possível copiar. Selecione o texto e copie.', false);
      }
    });
    return m;
  }

  return { AV_CHARS, AV_COLORS, AV_BOIAS, AV_FACES, AV_ACC, randomAvatar, avatar, raceX, racePositions, raceGroups, raceClimbers, raceBuildStage, raceTV, RACE_FINAL, mascot, SEASONS, setSeason, getSeason: () => season, breakStage, tickClocks, clockText, backAt, cloudStage, fitCloud, CLOUD_COLORS, invite, copyText, readList, lines, wheelStage, wheelAngle, opinionStage, patchOpinion, slideHtml, TYPES, ic, SLIDE_KINDS, SLIDE_COLORS, OPINION_COLORS, opinionColor, customOptions, opinionOptions, logo, wordmark, sortable, Media, Events, newStep, stepLabel, livePayload, problems, start, backup, importBackup, normalizeStep };
})();
