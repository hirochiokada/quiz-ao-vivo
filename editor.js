// Editor de quiz: 4 abas com status (4.3), autosave, imagens, alternativas 2–6, arrastar e soltar.
const quizId = location.pathname.split('/').pop();
let quiz = null;
let saveTimer = null, saving = false, dirty = false;
let selectedId = null; // 4.3 (E03): pergunta aberta à direita da lista
// QA 4.2 M1 (PD-13): marca guardada de um quiz com a capa desligada. O editor mostra o tema Claro, mas salva o que estava
// guardado (logo, cores, fonte, escala, imagem) até o apresentador escolher algo na Aparência ou "Voltar ao padrão".
let keptBranding = null;
// o que vai para o navegador: com a marca guardada intocada, o quiz é salvo com ela (a tela continua mostrando o Claro)
const quizToStore = () => (keptBranding && quiz.branding && quiz.branding.enabled !== true ? { ...quiz, branding: keptBranding } : quiz);

function setStatus(t) { $('#saveStatus').textContent = t; }

function markDirty() {
  dirty = true;
  setStatus('Alterações não salvas…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => save({ auto: true }).catch(() => {}), 1200); // sem espaço: a faixa de erro já avisa (QA 4.0, D5)
  updateTabStatus(validateQuiz(quiz)); // status das abas na hora, sem esperar o salvamento
}

// ---------- 4.3 (E01): abas no padrão ARIA (setas, Home e End; ativação automática). Os painéis só ficam ocultos:
// nada do que foi digitado se perde ao trocar de aba.
function setupTabs(list, onChange) {
  const tabs = $$('[role="tab"]', list);
  const select = (tab, focus) => {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
    if (onChange) onChange(tab);
  };
  list.addEventListener('click', e => { const t = e.target.closest('[role="tab"]'); if (t) select(t); });
  list.addEventListener('keydown', e => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (n == null) return;
    e.preventDefault();
    select(tabs[(n + tabs.length) % tabs.length], true);
  });
  return select;
}

// status de cada aba: ✓ sem pendências; ⚠ em âmbar com o número de pendências daquela aba (padrão K07)
function tabStatus(el, n) {
  if (!el) return;
  el.className = 'tab-st ' + (n ? 'warn' : 'ok');
  el.innerHTML = n ? `<span aria-hidden="true">⚠ ${n}</span><span class="sr-only">, ${n} pendência${n > 1 ? 's' : ''}</span>`
    : '<span aria-hidden="true">✓</span><span class="sr-only">, sem pendências</span>';
}
function updateTabStatus(errors) {
  const by = errorsByTab(errors);
  for (const k of ['info', 'questions', 'look', 'rules']) tabStatus($(`#st-${k}`), by[k]);
  tabStatus($('#st-text'), by.look); // a pendência da Aparência é o contraste do texto (4.2): aparece em "Texto"
  // lista de perguntas: ponto âmbar e texto acessível "incompleta"
  $$('#qList .q-item').forEach((li, i) => {
    const bad = by.incomplete.has(i);
    li.classList.toggle('incomplete', bad);
    $('.q-inc', li).textContent = bad ? ' (incompleta)' : '';
  });
}

// 4.0 (K08): erro ao salvar aparece numa faixa com ícone, título, o que fazer e "Tentar de novo"
let focusBeforeError = null; // para onde o foco volta depois de "Tentar de novo" com sucesso (QA 4.0, D4)
function showSaveError(on) {
  const box = $('#saveError');
  if (on && !box.innerHTML) {
    const a = document.activeElement;
    focusBeforeError = a && a !== document.body && !box.contains(a) ? a : null;
  }
  box.classList.toggle('sys-error', on);
  box.innerHTML = on ? `<p class="sys-error-title"><span aria-hidden="true">⛔</span> Não foi possível salvar</p>
    <p>${esc(SPACE_FULL_MSG)}</p><button type="button" class="small" data-retry-save>Tentar de novo</button>` : '';
}
document.addEventListener('click', e => {
  if (!e.target.closest('[data-retry-save]')) return;
  save().then(() => {
    toast('Quiz salvo.');
    const back = focusBeforeError && focusBeforeError.isConnected ? focusBeforeError : $('#saveStatus');
    focusBeforeError = null;
    back.focus();
  }).catch(() => {});
});

async function save({ auto = false } = {}) {
  clearTimeout(saveTimer);
  const data = quizToStore();
  const ok = QuizStore.save(data, true);
  quiz.updatedAt = data.updatedAt;
  if (!ok) { setStatus('Não salvo: veja o aviso'); showSaveError(true); throw new Error('Sem espaço no navegador'); }
  if ($('#saveError').innerHTML) showSaveError(false);
  dirty = false;
  const hhmm = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  setStatus(auto ? `✓ Salvo automaticamente às ${hhmm}` : `✓ Salvo às ${hhmm}`); // 4.3 (E02)
  showErrors(validateQuiz(quiz));
  return quiz;
}

function showErrors(errors) {
  const box = $('#errorsBox');
  $('#startBtn').disabled = !!errors.length;
  updateTabStatus(errors);
  if (!errors.length) { box.innerHTML = '<span class="badge ok">✓ Pronto para iniciar</span>'; return; }
  box.innerHTML = `<details><summary class="badge warn" style="cursor:pointer">⚠ ${errors.length} pendência${errors.length > 1 ? 's' : ''} antes de iniciar</summary>
    <div class="errors" style="margin-top:.5rem;position:absolute;bottom:4.2rem;max-width:520px"><ul>${errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div></details>`;
}

window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save().catch(() => {}); } });

// ---------- imagem (capa e perguntas)
function imageField(url, onChange, label = 'Adicionar imagem') {
  const wrap = document.createElement('div');
  wrap.className = 'img-drop';
  const draw = () => {
    wrap.innerHTML = url
      ? `<img src="${esc(url)}" alt=""><div class="row" style="justify-content:center"><label class="btn small" style="margin:0">Trocar<input type="file" accept="image/*" hidden></label><button type="button" class="small" data-rm>Remover</button></div>`
      : `<label class="btn small" style="margin:0">🖼 ${label}<input type="file" accept="image/*" hidden></label>
         <div class="small" style="margin-top:.3rem">JPG, PNG, WebP ou GIF. Imagens grandes são reduzidas automaticamente. Você também pode arrastar o arquivo até aqui.</div>
         <p class="small muted help-2">GIFs animados ficam sem animação e fundos transparentes ficam brancos.</p>`;
  };
  const set = async file => {
    wrap.style.opacity = .5;
    const u = await uploadImage(file);
    wrap.style.opacity = 1;
    if (u) { url = u; onChange(u); draw(); }
  };
  wrap.addEventListener('change', e => { if (e.target.files && e.target.files[0]) set(e.target.files[0]); });
  wrap.addEventListener('click', e => { if (e.target.closest('[data-rm]')) { url = null; onChange(null); draw(); } });
  wrap.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); wrap.style.borderColor = 'var(--brand)'; } });
  wrap.addEventListener('dragleave', () => { wrap.style.borderColor = ''; });
  wrap.addEventListener('drop', e => { e.preventDefault(); wrap.style.borderColor = ''; if (e.dataTransfer.files[0]) set(e.dataTransfer.files[0]); });
  draw();
  return wrap;
}

// ---------- perguntas
function newQuestion() {
  const prev = quiz.questions[quiz.questions.length - 1];
  return {
    id: uid(), text: '', image: null, multiple: false,
    timeLimit: prev ? prev.timeLimit : 20, points: prev ? prev.points : 1000,
    // nenhuma correta pré-marcada: a pendência "marque a alternativa correta" aparece até o apresentador escolher
    options: [{ id: uid(), text: '', correct: false }, { id: uid(), text: '', correct: false }, { id: uid(), text: '', correct: false }, { id: uid(), text: '', correct: false }],
  };
}

// 4.3 (E03): lista à esquerda (ponto âmbar quando incompleta) e a pergunta selecionada aberta à direita
function renderQList() {
  $('#qList').innerHTML = quiz.questions.map((q, i) => `<li class="q-item${q.id === selectedId ? ' active' : ''}" data-id="${q.id}">
    <span class="handle" title="Arraste para reordenar" aria-hidden="true">⠿</span>
    <button type="button" class="q-pick" data-pick="${q.id}"${q.id === selectedId ? ' aria-current="true"' : ''} aria-describedby="qListHelp">
      <span class="q-num">${i + 1}</span><span class="q-ptext">${esc(q.text) || 'Nova pergunta'}</span><span class="q-dot" aria-hidden="true"></span><span class="sr-only q-inc"></span></button></li>`).join('');
  $$('#qList .q-item').forEach(li => enableDrag(li, $('.handle', li)));
}

function renderQuestions() {
  if (!quiz.questions.some(q => q.id === selectedId)) selectedId = quiz.questions.length ? quiz.questions[0].id : null;
  $('#qCount').textContent = `(${quiz.questions.length})`;
  renderQList();
  const box = $('#questions');
  box.innerHTML = '';
  const i = quiz.questions.findIndex(q => q.id === selectedId);
  if (i >= 0) box.appendChild(questionCard(quiz.questions[i], i));
  else box.innerHTML = `<div class="card empty">Nenhuma pergunta ainda.<br><button type="button" class="primary" data-a="addEmpty" style="margin-top:1rem">+ Adicionar pergunta</button></div>`;
  updateTabStatus(validateQuiz(quiz));
}

function selectQuestion(id, focus) {
  selectedId = id;
  renderQuestions();
  if (focus === 'list') $(`#qList [data-pick="${id}"]`).focus();
  if (focus === 'text') $('#questions textarea').focus();
}

function addQuestion() {
  const q = newQuestion();
  quiz.questions.push(q);
  markDirty();
  selectQuestion(q.id, 'text');
}

function questionCard(q, i) {
  const el = document.createElement('div');
  el.className = 'card q-card';
  el.dataset.id = q.id;
  el.innerHTML = `
    <div class="q-head">
      <span class="q-num">${i + 1}</span>
      <span class="grow muted small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(q.text) || 'Nova pergunta'}</span>
      <button class="icon ghost small" data-a="up" title="Mover para cima" ${i === 0 ? 'disabled' : ''}>↑</button>
      <button class="icon ghost small" data-a="down" title="Mover para baixo" ${i === quiz.questions.length - 1 ? 'disabled' : ''}>↓</button>
      <button class="icon ghost small" data-a="dup" title="Duplicar pergunta">⧉</button>
      <button class="small danger-outline" data-a="del" aria-label="Excluir pergunta ${i + 1}"><span aria-hidden="true">🗑</span> Excluir</button>
    </div>
    <div class="q-body">
      <div class="grid2" style="grid-template-columns:2fr 1fr">
        <div><label>Pergunta</label><textarea data-f="text" maxlength="500" placeholder="Digite a pergunta">${esc(q.text)}</textarea></div>
        <div class="img-slot"><label>Imagem (opcional)</label></div>
      </div>
      <div class="row" style="margin:1rem 0;gap:1.25rem">
        <div><label>Tempo (segundos)</label>
          <div class="row" style="gap:.4rem"><input type="range" min="5" max="120" step="5" data-f="timeLimit" value="${q.timeLimit}" style="width:140px">
          <input type="number" min="5" max="120" data-f="timeLimit" value="${q.timeLimit}" style="width:80px"></div></div>
        <div><label>Pontuação máxima</label><input type="number" min="0" max="100000" step="100" data-f="points" value="${q.points}" style="width:120px"></div>
        <label class="check" style="margin-top:1.4rem"><input type="checkbox" data-f="multiple" ${q.multiple ? 'checked' : ''}><span>Várias respostas corretas</span></label>
        ${quiz.settings.rankingMode !== 'during' ? '' : i === quiz.questions.length - 1
          ? '<span class="badge" style="margin-top:1.4rem">🏆 Última pergunta: vai direto para o pódio</span>'
          : `<label class="check" style="margin-top:1.4rem"><input type="checkbox" data-f="showRanking" ${q.showRanking !== false ? 'checked' : ''}><span>📊 Mostrar classificação depois desta pergunta</span></label>`}
      </div>
      <label>Alternativas <span class="muted small" style="font-weight:400">(${q.multiple ? 'marque todas as corretas' : 'marque a correta'})</span></label>
      <div class="opts"></div>
      <button class="small" data-a="addOpt" ${q.options.length >= 6 ? 'disabled' : ''}>+ Alternativa</button>
      <span class="muted small">${q.options.length}/6</span>
    </div>`;
  $('.img-slot', el).appendChild(imageField(q.image, u => { q.image = u; markDirty(); }));
  const opts = $('.opts', el);
  q.options.forEach((o, j) => {
    const row = document.createElement('div');
    row.className = 'opt-row';
    row.innerHTML = `<span class="opt-chip o${j + 1}">${LETTERS[j]}</span>
      <input type="text" maxlength="200" value="${esc(o.text)}" placeholder="Alternativa ${LETTERS[j]}" data-o="${j}">
      <label class="opt-correct"><input type="${q.multiple ? 'checkbox' : 'radio'}" name="c-${q.id}" data-c="${j}" ${o.correct ? 'checked' : ''}>Correta</label>
      <button class="icon ghost small opt-rm" data-rmopt="${j}" title="Remover alternativa ${LETTERS[j]}" aria-label="Remover alternativa ${LETTERS[j]}" ${q.options.length <= 2 ? 'disabled' : ''}>✕</button>`;
    opts.appendChild(row);
  });

  el.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.f === 'text') {
      q.text = t.value;
      $('.q-head .grow', el).textContent = t.value || 'Nova pergunta';
      const item = $(`#qList [data-pick="${q.id}"] .q-ptext`);
      if (item) item.textContent = t.value || 'Nova pergunta';
    }
    if (t.dataset.f === 'timeLimit') {
      const v = Math.max(5, Math.min(120, parseInt(t.value, 10) || 5));
      q.timeLimit = v;
      $$('[data-f="timeLimit"]', el).forEach(x => { if (x !== t) x.value = v; });
    }
    if (t.dataset.f === 'points') q.points = Math.max(0, parseInt(t.value, 10) || 0);
    if (t.dataset.o != null) q.options[+t.dataset.o].text = t.value;
    markDirty();
  });
  el.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.f === 'timeLimit') t.value = q.timeLimit;
    if (t.dataset.f === 'showRanking') { q.showRanking = t.checked; markDirty(); }
    if (t.dataset.f === 'multiple') {
      q.multiple = t.checked;
      if (!q.multiple) { let seen = false; q.options.forEach(o => { if (o.correct && seen) o.correct = false; if (o.correct) seen = true; }); }
      rerender(q);
      markDirty();
    }
    if (t.dataset.c != null) {
      const j = +t.dataset.c;
      if (q.multiple) q.options[j].correct = t.checked;
      else q.options.forEach((o, k) => { o.correct = k === j; });
      markDirty();
    }
  });
  el.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    const idx = quiz.questions.indexOf(q);
    if (b.dataset.rmopt != null) { q.options.splice(+b.dataset.rmopt, 1); rerender(q); markDirty(); return; }
    switch (b.dataset.a) {
      case 'addOpt': if (q.options.length < 6) { q.options.push({ id: uid(), text: '', correct: false }); rerender(q); markDirty(); setTimeout(() => { const ins = $$(`[data-id="${q.id}"] [data-o]`); ins[ins.length - 1].focus(); }); } break;
      case 'up': case 'down': {
        move(idx, idx + (b.dataset.a === 'up' ? -1 : 1));
        // o foco fica no mesmo botão (ou no outro, se este ficou desabilitado no topo/fim)
        const same = $(`#questions [data-a="${b.dataset.a}"]`), other = $(`#questions [data-a="${b.dataset.a === 'up' ? 'down' : 'up'}"]`);
        (same && !same.disabled ? same : other).focus();
        break;
      }
      case 'dup': {
        const c = JSON.parse(JSON.stringify(q));
        c.id = uid(); c.options.forEach(o => { o.id = uid(); });
        quiz.questions.splice(idx + 1, 0, c); markDirty(); selectQuestion(c.id, 'text'); break;
      }
      case 'del':
        if (q.text || q.options.some(o => o.text)) {
          if (!await confirmDialog('O texto, a imagem e as alternativas desta pergunta serão apagados. Isso não pode ser desfeito.', 'Excluir pergunta', true,
            { title: `Excluir a pergunta ${idx + 1}?` })) return;
        }
        quiz.questions.splice(idx, 1);
        // a seleção vai para a pergunta que ficou no lugar (ou a anterior); com zero perguntas, estado vazio
        selectedId = (quiz.questions[idx] || quiz.questions[idx - 1] || {}).id || null;
        markDirty(); renderQuestions();
        (selectedId ? $(`#qList [data-pick="${selectedId}"]`) : $('#questions [data-a="addEmpty"]')).focus();
        break;
    }
  });
  return el;
}

function rerender(q) {
  const old = $(`.q-card[data-id="${q.id}"]`);
  old.replaceWith(questionCard(q, quiz.questions.indexOf(q)));
}

function move(from, to) {
  if (to < 0 || to >= quiz.questions.length || from === to) return;
  const [q] = quiz.questions.splice(from, 1);
  quiz.questions.splice(to, 0, q);
  renderQuestions();
  markDirty();
}

// arrastar e soltar na lista com Pointer Events (funciona com mouse e toque); pelo teclado: Alt+↑/↓ ou ↑ e ↓ da pergunta
function enableDrag(item, handle) {
  handle.addEventListener('pointerdown', e => {
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    item.classList.add('dragging');
    let target = null, after = false;
    const clear = () => $$('#qList .q-item').forEach(c => c.classList.remove('drop-before', 'drop-after'));
    const onMove = ev => {
      clear();
      const under = document.elementFromPoint(ev.clientX, ev.clientY);
      const c = under && under.closest('.q-item');
      target = null;
      if (c && c !== item) {
        const r = c.getBoundingClientRect();
        after = ev.clientY > r.top + r.height / 2;
        c.classList.add(after ? 'drop-after' : 'drop-before');
        target = c;
      }
      if (ev.clientY < 140) window.scrollBy(0, -12);
      if (ev.clientY > innerHeight - 110) window.scrollBy(0, 12);
    };
    const onUp = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      item.classList.remove('dragging');
      clear();
      if (!target) return;
      const from = quiz.questions.findIndex(q => q.id === item.dataset.id);
      let to = quiz.questions.findIndex(q => q.id === target.dataset.id) + (after ? 1 : 0);
      if (from < to) to--;
      move(from, to);
    };
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  });
}

// ---------- cartão "Aparência": tema do quiz (4.2: C01/C02; campos de "Minha cor" da 3.1: H05 a H09)
const HEX_ERROR = 'Use o formato #RRGGBB, por exemplo #0B4FA8.';
const fmtRatio = Branding.fmtRatio;

function brandingCard() {
  const b = quiz.branding = Branding.normalize(quiz.branding);
  // PC-04: quiz sem tema (ou com a capa desligada até a 4.1) abre no Claro, sem logo exibido. A marca guardada NÃO é
  // apagada (QA 4.2 M1): fica em keptBranding e é a que se salva enquanto ninguém mexer na Aparência.
  keptBranding = null;
  let lastCustom = null;
  if (!b.enabled) {
    keptBranding = Branding.keptWhenOff(b);
    // as cores guardadas viram a "Minha cor" oferecida, se forem cores próprias
    if (keptBranding && keptBranding.bg !== Branding.DEFAULTS.bg) lastCustom = { bg: keptBranding.bg, textColor: keptBranding.textColor };
    Object.assign(b, Branding.DEFAULTS);
  }
  // cores da última "Minha cor" desta edição (voltar a ela depois de um tema pronto devolve as cores e a imagem)
  if (b.theme === Branding.CUSTOM) lastCustom = { bg: b.bg, textColor: b.textColor };
  const themeIds = Branding.THEME_IDS;
  const themeName = t => (t === Branding.CUSTOM ? Branding.CUSTOM_NAME : Branding.THEMES[t].name);
  // qualquer escolha na Aparência liga o tema do quiz (sem interruptor desde a 4.2, DC-04)
  const touch = () => { b.enabled = true; keptBranding = null; };
  // mudar fundo, texto, imagem ou escurecer/clarear com um tema pronto passa para "Minha cor" com as cores escolhidas
  const toCustom = () => { touch(); if (b.theme !== Branding.CUSTOM) b.theme = Branding.CUSTOM; };
  const hex = $('#bHex'), color = $('#bColor'), hexErr = $('#bHexErr'), logoErr = $('#bLogoErr'), imgErr = $('#bImgErr');
  const ink = $('#bInk'), inkHex = $('#bInkHex'), inkErr = $('#bInkErr');
  $('#bSwatches').innerHTML = Branding.SUGGESTIONS.map(s =>
    `<button type="button" class="swatch" data-bg="${s.bg}" title="${esc(s.name)}" aria-label="${esc(s.name)} (${s.bg.toUpperCase()})"></button>`).join('');
  $$('#bSwatches .swatch').forEach(el => { el.style.background = el.dataset.bg; }); // cor da sugestão (dado, não tema)
  // fontes (lista fechada): cada nome escrito na própria fonte (DP-06: no editor as 4 podem ser baixadas)
  $('#bFonts').innerHTML = Object.entries(Branding.FONTS).map(([k, f]) =>
    `<label class="check font-${k}"><input type="radio" name="bFont" value="${k}"><span>${esc(f.name)}${k === 'atkinson' ? ' <span class="small muted">(padrão)</span>' : ''}</span></label>`).join('');

  const fieldError = (el, errEl, on) => { errEl.textContent = on ? HEX_ERROR : ''; el.setAttribute('aria-invalid', on ? 'true' : 'false'); };
  // Sugestão automática do texto (decisão 5, DP-01): ao mudar o fundo (cor, imagem ou escurecer/clarear), a cor do texto
  // acompanha só se ainda for a sugestão para o fundo anterior; se o apresentador escolheu outra, a dele prevalece.
  const changeBackground = (fn, { keepTheme = false } = {}) => {
    if (keepTheme) touch(); else toCustom();
    const prev = Branding.suggestText(b);
    fn();
    if (b.textColor === prev) b.textColor = Branding.suggestText(b);
    if (b.theme === Branding.CUSTOM) lastCustom = { bg: b.bg, textColor: b.textColor };
    syncInputs(); refresh(); markDirty();
  };
  const setColor = (c, { rewrite = true } = {}) => changeBackground(() => { b.bg = c; if (!rewrite) hex.dataset.keep = '1'; });
  const setInk = (c, { rewrite = true } = {}) => {
    toCustom(); b.textColor = c; lastCustom = { bg: b.bg, textColor: b.textColor };
    if (!rewrite) inkHex.dataset.keep = '1'; syncInputs(); refresh(); markDirty();
  };
  // C02: escolha do tema (radiogroup com setas). Logo, fundo do logo e fonte não mudam com o tema.
  function setTheme(t) {
    if (!themeIds.includes(t)) return;
    touch();
    if (t === Branding.CUSTOM) {
      b.theme = t;
      if (lastCustom) Object.assign(b, lastCustom);
    } else {
      if (b.theme === Branding.CUSTOM) lastCustom = { bg: b.bg, textColor: b.textColor };
      b.theme = t;
      b.bg = Branding.THEMES[t].bg; b.textColor = Branding.THEMES[t].textColor; // a imagem fica guardada para "Minha cor"
    }
    syncInputs(); refresh(); markDirty();
  }
  function drawThemes() {
    const box = $('#bThemes');
    box.innerHTML = themeIds.map(t => {
      const on = b.theme === t;
      return `<button type="button" class="theme-card" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-theme="${t}">
        <span class="theme-sw" data-sw="${t}"><span class="theme-opt o1">A</span><span class="theme-opt o2">B</span></span>
        <span class="theme-name">${esc(themeName(t))}</span><span class="theme-ck" aria-hidden="true">${on ? '✓' : ''}</span></button>`;
    }).join('');
    // amostra de cada tema: cores são DADOS (Branding.THEMES); "Minha cor" mostra a última cor escolhida
    $$('#bThemes [data-sw]').forEach(el => {
      const t = el.dataset.sw;
      const c = t === Branding.CUSTOM ? (b.theme === t ? b : lastCustom || { bg: Branding.SUGGESTIONS[0].bg, textColor: '#ffffff' }) : Branding.THEMES[t];
      el.style.background = c.bg; el.style.color = c.textColor;
    });
  }
  $('#bThemes').addEventListener('click', e => { const c = e.target.closest('[data-theme]'); if (c) { setTheme(c.dataset.theme); $(`#bThemes [data-theme="${c.dataset.theme}"]`).focus(); } });
  $('#bThemes').addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const t = themeIds[(themeIds.indexOf(b.theme) + d + themeIds.length) % themeIds.length];
    setTheme(t);
    $(`#bThemes [data-theme="${t}"]`).focus();
  });

  function syncInputs() {
    color.value = b.bg; ink.value = b.textColor;
    if (!hex.dataset.keep) hex.value = b.bg.toUpperCase();
    if (!inkHex.dataset.keep) inkHex.value = b.textColor.toUpperCase();
    delete hex.dataset.keep; delete inkHex.dataset.keep;
    fieldError(hex, hexErr, false); fieldError(inkHex, inkErr, false);
    $('#bOverlay').value = String(b.overlay);
    $('#bOverlay').disabled = !b.bgImage; // sem imagem o controle fica desabilitado (H09)
    $('#bOverlayOut').textContent = !b.bgImage ? '–' : b.overlay > 0 ? `${b.overlay}% mais escuro` : b.overlay < 0 ? `${-b.overlay}% mais claro` : 'sem ajuste';
    $('#bScale').value = String(b.scale);
    $('#bScaleOut').textContent = `${b.scale}%`;
    $$('input[name="bFont"]').forEach(r => { r.checked = r.value === b.font; });
    $$('input[name="bPlate"]').forEach(r => { r.checked = r.value === b.logoPlate; });
  }

  // C01 (DC-01): contraste < 4,5:1 é PENDÊNCIA (âmbar, padrão K07) e bloqueia iniciar; "Usar cor sugerida" resolve com
  // um clique quando branco ou preto serve no telão e no celular ao mesmo tempo
  function contrastNote() {
    const c = Branding.contrastInfo(b);
    const err = Branding.contrastError(b);
    if (!err) return `<span class="badge ok brand-note">Bom contraste${Branding.imageOn(b) ? ' no telão e no celular' : ''} · ${fmtRatio(c.ratio)}:1</span>`;
    const fix = Branding.fixText(b);
    return `<div class="badge warn brand-note"><span aria-hidden="true">⚠</span> ${esc(err)}
      ${fix && fix !== b.textColor ? `<button type="button" class="small" id="bFixInk" style="margin-top:.4rem">Usar cor sugerida</button>` : ''}</div>`;
  }

  function drawImage() {
    const box = $('#bImg');
    box.innerHTML = b.bgImage
      ? `${b.theme !== Branding.CUSTOM ? `<p class="small muted" style="margin:0 0 .4rem">Não usada no tema ${esc(themeName(b.theme))} (cor sólida). Volta ao escolher Minha cor.</p>` : ''}<img src="${esc(b.bgImage)}" alt="Imagem de fundo do tema"><div class="row" style="justify-content:center"><label class="btn small" style="margin:0">Trocar<input type="file" accept="image/png,image/jpeg,image/webp" hidden></label><button type="button" class="small" data-rmimg>Remover</button></div>`
      : `<label class="btn small" style="margin:0">🖼 Adicionar imagem de fundo<input type="file" accept="image/png,image/jpeg,image/webp" hidden></label>
         <div class="small" style="margin-top:.3rem">JPG, PNG ou WebP, de preferência na horizontal (16:9). A imagem é reduzida automaticamente (até 1920 px e 300 KB).</div>`;
  }

  function drawLogo() {
    const box = $('#bLogo');
    box.innerHTML = b.logo
      ? `<div class="brand-logo-box stage">${Branding.logoHtml(b)}</div>
         <div class="row" style="justify-content:center"><label class="btn small" style="margin:0">Trocar<input type="file" accept="image/*" hidden></label><button type="button" class="small" data-rmlogo>Remover</button></div>`
      : `<label class="btn small" style="margin:0">🖼 Adicionar logo<input type="file" accept="image/*" hidden></label>
         <div class="small" style="margin-top:.3rem">PNG com fundo transparente, na horizontal, com pelo menos 400 px de largura. Também aceita WebP e JPG. O logo é reduzido automaticamente.</div>`;
    const lb = $('.brand-logo-box', box);
    if (lb) Branding.apply(lb, b); // o logo aparece sobre o fundo escolhido (com a imagem, se houver), com a placa quando ela se aplica
    // avisos do logo, recalculados a cada troca de fundo, de logo ou de fundo do logo (no telão: imagem escurecida/clareada)
    let msg = '';
    if (b.logo && b.logoOpaque) msg = 'Este logo tem fundo próprio. Para ficar integrado ao fundo escolhido, use um PNG com fundo transparente.';
    else if (b.logo && b.logoPlate === 'auto' && Branding.needsPlate(b)) msg = 'Seu logo ficaria pouco visível sobre este fundo, então ele aparece sobre uma placa branca. Para mudar, escolha Sem fundo.';
    else if (b.logo && b.logoPlate === 'auto' && Branding.lightLogoLowVisibility(b)) msg = 'Seu logo é claro e ficaria pouco visível sobre este fundo. Escolha um fundo mais escuro ou envie a versão colorida do logo.';
    $('#bLogoMsg').textContent = msg;
  }

  // 4.3 (E04): prévia fixa com três estados. Reaproveita as miniaturas da 4.2 (miniTv, miniPhone e miniPhoneQ), com as
  // mesmas visões que o servidor manda ao telão e ao celular; Pergunta e Resultado usam a pergunta 1 do quiz.
  function drawPreviews() {
    const tvB = Branding.publicView(b, 'host'), phB = Branding.publicView(b, 'player');
    const title = esc(quiz.title || 'Seu quiz');
    const state = ($('input[name="pvState"]:checked') || {}).value || 'lobby';
    const q1 = quiz.questions[0] || { text: '', options: [] };
    const qText = esc(q1.text || 'Sua pergunta aparece aqui');
    const n = Math.max(1, quiz.questions.length);
    const opts = (q1.options.length ? q1.options : [{}, {}, {}, {}]).slice(0, 4);
    const right = Math.max(0, opts.findIndex(o => o.correct));
    const tv = $('#miniTv'), ph = $('#miniPhone'), pq = $('#miniPhoneQ');
    if (state === 'lobby') {
      tv.innerHTML = `<div class="mini-join">Entre em ${esc(location.host)}/join · <b class="nowrap">código ABC 123</b></div>
        <div class="mini-body"><div class="mini-qr"></div><div class="mini-info">${Branding.logoHtml(tvB)}<div class="mini-title">${title}</div>
        <div class="mini-chips"><span>Ana</span><span>Bruno</span><span>Carla</span><span>Davi</span></div></div></div>`;
    } else {
      const res = state === 'result';
      tv.innerHTML = `<div class="mini-qtop"><span>Pergunta 1 de ${n}</span>${res ? '<span>8 de 12 acertaram</span>' : '<span class="mini-timer">12</span>'}</div>
        <div class="mini-title mini-tvq">${qText}</div>
        <div class="mini-tvopts">${opts.map((o, k) => `<div class="mini-opt o${k + 1}${res && k === right ? ' mini-right' : ''}">${LETTERS[k]}${o.text ? ` · ${esc(o.text)}` : ''}${res && k === right ? ' ✓' : ''}</div>`).join('')}</div>`;
    }
    ph.innerHTML = state === 'result'
      ? `${Branding.logoHtml(phB)}<div class="mini-card"><div class="mini-ptitle">✓ Você acertou!</div><div>+850 pontos</div><div>2º lugar</div></div><div class="mini-ptext">Aguarde a próxima</div>`
      : `${Branding.logoHtml(phB)}<div class="mini-card"><div>Sala ABC123</div><div class="mini-ptitle">${title}</div><div class="mini-input">Seu nome</div><div class="mini-btn">Entrar</div></div><div class="mini-ptext">Você está dentro!</div>`;
    // [Should] pergunta no celular, no tema: timer e duas alternativas (com o contorno quando falta contraste, DC-03)
    pq.innerHTML = `<div class="mini-qtop"><span>Pergunta 1 de ${n}</span><span class="mini-timer">12</span></div><div class="mini-q">${qText}</div>
      <div class="mini-opt o1">A</div><div class="mini-opt o2">B</div><div class="mini-btn mini-confirm">Confirmar</div>`;
    $('#pvPhone').hidden = state === 'question';
    $('#pvPhoneQ').hidden = state !== 'question';
    Branding.apply(tv, tvB); Branding.apply(ph, phB, { image: false }); Branding.apply(pq, phB, { image: false });
  }
  brandingCard.preview = drawPreviews;
  $$('input[name="pvState"]').forEach(r => r.addEventListener('change', drawPreviews));
  // abas internas Fundo · Logo · Texto (mesmo padrão das abas do editor); "Texto" mostra ⚠ com o contraste bloqueado
  const selectSub = setupTabs($('#bSubtabs'));

  function refresh() {
    drawThemes();
    $$('#bSwatches .swatch').forEach(s => s.setAttribute('aria-pressed', String(b.theme === Branding.CUSTOM && s.dataset.bg === b.bg)));
    $('#bContrast').innerHTML = contrastNote();
    showErrors(validateQuiz(quiz)); // a pendência de contraste some (ou aparece) na hora, sem esperar o salvamento
    drawImage();
    drawLogo();
    drawPreviews();
  }
  brandingCard.refresh = refresh;

  async function setLogo(file) {
    logoErr.textContent = '';
    const r = await uploadLogo(file);
    if (r.error) { logoErr.textContent = r.error; return; } // o logo anterior continua
    touch();
    Object.assign(b, { logo: r.logo, logoLum: r.logoLum, logoOpaque: r.logoOpaque });
    refresh(); markDirty();
  }
  async function setImage(file) {
    imgErr.textContent = '';
    $('#bImg').style.opacity = .5;
    const r = await uploadBgImage(file);
    $('#bImg').style.opacity = 1;
    if (r.error) { imgErr.textContent = r.error; return; } // a imagem anterior continua
    changeBackground(() => Object.assign(b, { bgImage: r.bgImage, bgImageLum: r.bgImageLum }));
  }

  $('#bContrast').addEventListener('click', e => {
    if (!e.target.closest('#bFixInk')) return;
    const fix = Branding.fixText(b);
    if (fix) { setInk(fix); selectSub($('#stab-text')); $('#bInkHex').focus(); }
  });
  $$('input[name="bPlate"]').forEach(r => r.addEventListener('change', () => { if (r.checked) { touch(); b.logoPlate = r.value; refresh(); markDirty(); } }));
  $('#bFonts').addEventListener('change', e => { if (e.target.name === 'bFont' && e.target.checked) { touch(); b.font = e.target.value; refresh(); markDirty(); } });
  $('#bScale').addEventListener('input', e => { touch(); b.scale = Number(e.target.value); $('#bScaleOut').textContent = `${b.scale}%`; refresh(); markDirty(); });
  $('#bOverlay').addEventListener('input', e => changeBackground(() => { b.overlay = Number(e.target.value); }));
  color.addEventListener('input', () => setColor(Branding.normalizeColor(color.value) || b.bg));
  ink.addEventListener('input', () => setInk(Branding.normalizeColor(ink.value) || b.textColor));
  // código digitado: aplica na hora quando já tem 6 dígitos; no fim (Enter/sair do campo) aceita #RGB, #RRGGBB, com ou sem "#"
  hex.addEventListener('input', () => { const v = hex.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) setColor(Branding.normalizeColor(v), { rewrite: false }); });
  hex.addEventListener('change', () => { const c = Branding.normalizeColor(hex.value.trim()); if (c) setColor(c); else fieldError(hex, hexErr, true); });
  inkHex.addEventListener('input', () => { const v = inkHex.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) setInk(Branding.normalizeColor(v), { rewrite: false }); });
  inkHex.addEventListener('change', () => { const c = Branding.normalizeColor(inkHex.value.trim()); if (c) setInk(c); else fieldError(inkHex, inkErr, true); });
  $('#bSwatches').addEventListener('click', e => { const s = e.target.closest('[data-bg]'); if (s) setColor(s.dataset.bg); });

  const fileDrop = (el, onFile) => {
    el.addEventListener('change', e => { if (e.target.files && e.target.files[0]) onFile(e.target.files[0]); e.target.value = ''; });
    el.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
    el.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]); });
  };
  fileDrop($('#bLogo'), setLogo);
  fileDrop($('#bImg'), setImage);
  $('#bLogo').addEventListener('click', e => {
    if (!e.target.closest('[data-rmlogo]')) return;
    Object.assign(b, { logo: null, logoLum: null, logoOpaque: false }); // só o logo sai
    logoErr.textContent = '';
    refresh(); markDirty();
  });
  $('#bImg').addEventListener('click', e => {
    if (!e.target.closest('[data-rmimg]')) return;
    imgErr.textContent = '';
    // removida: o fundo volta a ser a cor (tirar a imagem guardada não muda o tema escolhido)
    changeBackground(() => Object.assign(b, { bgImage: null, bgImageLum: null, overlay: 0 }), { keepTheme: b.theme !== Branding.CUSTOM });
  });
  $('#bReset').addEventListener('click', async () => {
    if (!await confirmDialog('Remover a imagem, o logo, a cor e a fonte deste quiz e voltar ao tema Claro (padrão)?', 'Voltar ao padrão')) return;
    Object.assign(b, Branding.DEFAULTS); // tema Claro, sem logo, sem imagem e com a fonte padrão
    lastCustom = null; keptBranding = null;
    logoErr.textContent = ''; imgErr.textContent = '';
    syncInputs(); refresh(); markDirty();
  });

  syncInputs();
  refresh();
}

// ---------- início
async function init() {
  if (!Auth.token) { location.href = '/admin?next=' + encodeURIComponent(location.pathname); return; }
  quiz = QuizStore.get(quizId);
  if (!quiz) { $('#edTabs').hidden = true; document.getElementById('app').innerHTML = '<div class="card empty">Quiz não encontrado neste navegador. <a href="/admin">Voltar</a></div>'; return; }
  quiz.errors = validateQuiz(quiz);
  document.title = `${quiz.title || 'Quiz'} · Editar quiz · Hiroka Eventos`;
  $$('[data-k]').forEach(inp => {
    inp.value = quiz[inp.dataset.k] || '';
    inp.addEventListener('input', () => {
      quiz[inp.dataset.k] = inp.value; markDirty();
      if (inp.dataset.k === 'title' && brandingCard.refresh) brandingCard.refresh(); // título nas miniaturas
    });
  });
  brandingCard();
  $$('[data-s]').forEach(inp => {
    const k = inp.dataset.s;
    if (inp.type === 'checkbox') inp.checked = !!quiz.settings[k]; else inp.value = String(quiz.settings[k]);
    inp.addEventListener('change', () => {
      quiz.settings[k] = inp.type === 'checkbox' ? inp.checked : (k === 'rankingSize' ? Number(inp.value) : inp.value);
      syncRankingSize();
      if (k === 'rankingMode') renderQuestions(); // mostra/esconde a opção em cada pergunta
      markDirty();
    });
  });
  const syncRankingSize = () => { $('#rankingSize').disabled = quiz.settings.rankingMode === 'never'; };
  syncRankingSize();
  $('#cover').appendChild(imageField(quiz.coverImage, u => { quiz.coverImage = u; markDirty(); }, 'Adicionar capa'));
  $('#previewBtn').href = '/admin/preview/' + quizId;
  $('#previewBtn').addEventListener('click', () => { if (dirty) save().catch(() => {}); });
  showErrors(quiz.errors || []);
  delete quiz.errors;
  if (!quiz.questions.length) quiz.questions.push(newQuestion());
  renderQuestions();
  setupEditorTabs();
}

$('#addQ').onclick = addQuestion;
$('#questions').addEventListener('click', e => { if (e.target.closest('[data-a="addEmpty"]')) addQuestion(); });
$('#qList').addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) selectQuestion(b.dataset.pick, 'list'); });
$('#qList').addEventListener('keydown', e => {
  const b = e.target.closest('[data-pick]');
  if (!b || !e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  e.preventDefault();
  const i = quiz.questions.findIndex(q => q.id === b.dataset.pick);
  move(i, i + (e.key === 'ArrowUp' ? -1 : 1));
  $(`#qList [data-pick="${b.dataset.pick}"]`).focus();
});

// 4.3 (E01/E02): abas do editor. Quiz novo abre em Informações; quiz existente, em Perguntas. O endereço guarda a aba
// (#informacoes, #perguntas, #aparencia, #regras) para voltar a ela ao recarregar.
const TAB_HASH = { info: 'informacoes', questions: 'perguntas', look: 'aparencia', rules: 'regras' };
function setupEditorTabs() {
  const select = setupTabs($('#edTabs [role="tablist"]'), tab => {
    const k = tab.id.slice(4);
    history.replaceState(null, '', '#' + TAB_HASH[k]);
    if (k === 'look' && brandingCard.preview) brandingCard.preview(); // pergunta 1 e título atualizados na prévia
  });
  const fromHash = Object.keys(TAB_HASH).find(k => '#' + TAB_HASH[k] === location.hash);
  const isNew = !quiz.questions.some(q => (q.text || '').trim() || q.image || q.options.some(o => (o.text || '').trim()));
  select($(`#tab-${fromHash || (isNew ? 'info' : 'questions')}`));
  window.addEventListener('hashchange', () => {
    const k = Object.keys(TAB_HASH).find(x => '#' + TAB_HASH[x] === location.hash);
    if (k) select($(`#tab-${k}`));
  });
  // cabeçalho e abas ficam fixos no alto: as abas ficam logo abaixo do cabeçalho, qualquer que seja a altura dele
  const top = () => document.documentElement.style.setProperty('--ed-top', $('.topbar').offsetHeight + 'px');
  top();
  new ResizeObserver(top).observe($('.topbar'));
  // prévia da Aparência: fixa à direita na tela larga; em tela estreita fica abaixo, no bloco recolhível "Ver prévia"
  const wide = matchMedia('(min-width: 761px)');
  const pv = () => { $('#bPreview').open = wide.matches; };
  pv();
  wide.addEventListener('change', pv);
}
$('#saveBtn').onclick = () => save().then(() => toast('Quiz salvo.')).catch(() => {});
$('#startBtn').onclick = async () => {
  try { await save(); } catch { return; }
  startSession(quiz);
};
init().catch(e => toast(e.message, true));
