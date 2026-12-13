// Renderização da tela do participante a partir do "view" enviado pelo servidor.
// Compartilhado entre a página real (/j/CODIGO) e a pré-visualização do administrador.
// brandTarget: elemento que recebe o tema do quiz (o body na página real; o celular simulado na prévia).
// announcer: região aria-live FORA do #root (não é recriada a cada desenho): pergunta, timer, pausa e resultado (C04).
// onBrand(b): avisa o tema atual (a página guarda junto do token para a tela "Reconectando…", C06).
function createPlayUI(root, { onAnswer, brandTarget = document.body, announcer = document.getElementById('pvAnnounce'), onBrand } = {}) {
  let view = null;
  let selected = [];
  let selQ = -1;
  let changes = 0; // trocas de seleção antes de confirmar (métrica H26)
  let brandKey = null;
  let sending = false;
  let endsAt = 0;
  let tick = null;
  let lastKey = '';
  // anúncios do leitor de tela (C04): uma vez por pergunta, aos 10 s e 5 s, pausa/retomada e resultado
  let saidQ = '', saidTimer = '', saidResult = '', wasPaused = false;

  const fmt = n => Number(n || 0).toLocaleString('pt-BR');
  function say(text) {
    if (!announcer || !text) return;
    // troca o texto (mesmo se repetido) para o leitor ler de novo; polite: não interrompe nem move o foco
    announcer.textContent = '';
    setTimeout(() => { announcer.textContent = text; }, 30);
  }

  // topo: logo pequeno do cliente no lugar do título durante o jogo (DC-10: 28 px, não aumenta a barra de 34 px)
  const top = (v, logoSm) => `<div class="pv-top">
      ${logoSm || `<span class="pv-pill">${esc(v.quiz.title)}</span>`}
      <span class="pv-pill">${esc(v.me.name)}${v.me.score != null ? ` · ${fmt(v.me.score)} pts` : ''}</span>
    </div>`;

  // o número do timer fica fora da árvore de acessibilidade: o leitor ouve só "10 segundos" e "5 segundos" (C04)
  function timerSvg() {
    return `<div class="timer" id="pvTimer" aria-hidden="true"><svg width="48" height="48" viewBox="0 0 46 46" aria-hidden="true"><circle class="track" cx="23" cy="23" r="20" stroke-width="5" fill="none"/>
      <circle class="arc" id="pvArc" cx="23" cy="23" r="20" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="125.66" stroke-dashoffset="0"/></svg><span class="t" id="pvT"></span></div>`;
  }

  function updateTimer() {
    const el = document.getElementById('pvT');
    if (!el || !view || !view.question) return;
    const total = view.question.timeLimit * 1000;
    const left = view.paused ? view.question.remainingMs : Math.max(0, endsAt - performance.now());
    const secs = Math.ceil(left / 1000);
    el.textContent = secs;
    document.getElementById('pvArc').setAttribute('stroke-dashoffset', String(125.66 * (1 - left / total)));
    document.getElementById('pvTimer').classList.toggle('low', left < 5000);
    if (!view.paused && view.phase === 'question' && !(view.myAnswer && view.myAnswer.length)) {
      const mark = secs === 10 && total > 10000 ? 10 : secs === 5 && total > 5000 ? 5 : 0;
      const k = `${view.question.index}|${mark}`;
      if (mark && saidTimer !== k) { saidTimer = k; say(`${mark} segundos`); }
    }
  }

  // Alternativas. Interativas: <button> com nome "Alternativa C, 8" (C03 desligada: "Alternativa C") e aria-pressed;
  // a letra visível fica aria-hidden para não ser lida duas vezes. list: só estas alternativas (resultado, C06).
  // B1 (QA 4.2): a letra da alternativa marcada fica SEMPRE visível; a marcação é o contorno + "Sua escolha" (texto),
  // nunca um ✓ (✓ só na correta revelada). B2: "Sua resposta" só ao lado de uma escolha minha quando errei (CX §F).
  function optionButtons(q, { interactive, correctIds, mine, list, wrong }) {
    const letters = !!q.lettersOnly;
    const opts = q.options.map((o, j) => ({ o, j })).filter(x => !list || list.includes(x.o.id));
    const label = interactive ? (q.multiple ? 'Selecione todas as corretas' : 'Alternativas') : 'Alternativas';
    return `<div class="pv-opts${letters ? ' letters' : ''}" role="${interactive ? 'group' : 'list'}" aria-label="${label}">${opts.map(({ o, j }) => {
      const isSel = (interactive ? selected : mine || []).includes(o.id);
      const right = correctIds && correctIds.includes(o.id);
      let cls = `pv-opt o${j + 1}`;
      if (isSel && (interactive || !correctIds)) cls += ' sel';
      if (!interactive && right) cls += ' right';
      const name = `Alternativa ${LETTERS[j]}${letters ? '' : `, ${o.text}`}`;
      const isMine = !interactive && mine && mine.includes(o.id);
      const tagText = correctIds ? (isMine && wrong ? 'Sua resposta' : '') : (isSel ? 'Sua escolha' : '');
      const tags = (right ? '<span class="mark">✓ Correta</span>' : '') + (tagText ? `<span class="tag">${tagText}</span>` : '');
      const inner = `<span class="l" aria-hidden="true">${LETTERS[j]}</span>${letters ? '' : `<span class="t" aria-hidden="true">${esc(o.text)}</span>`}
        ${tags ? `<span class="tags" aria-hidden="true">${tags}</span>` : ''}`;
      if (interactive) return `<button class="${cls}" data-opt="${esc(o.id)}" aria-pressed="${isSel}" aria-label="${esc(name)}">${inner}</button>`;
      const sr = `${name}${right ? ', correta' : ''}${tagText ? `, ${tagText.toLowerCase()}` : ''}`;
      return `<div class="${cls}" role="listitem" aria-label="${esc(sr)}">${inner}</div>`;
    }).join('')}</div>`;
  }

  // C05: posição pessoal, sem lista. Variação sempre com texto (não só seta ou cor).
  function moveText(me) {
    if (me.prevRank == null || me.rank == null) return '';
    const d = me.prevRank - me.rank;
    if (d > 0) return `▲ subiu ${d} ${d === 1 ? 'posição' : 'posições'}`;
    if (d < 0) return `▼ caiu ${-d} ${d === -1 ? 'posição' : 'posições'}`;
    return '= manteve a posição';
  }
  function gapText(me) {
    if (me.rank === 1) return me.tied ? 'Você divide a liderança.' : 'Você está na liderança!';
    const faltam = me.next ? `Faltam ${fmt(me.next.gap)} pts para o ${me.next.rank}º lugar.` : '';
    if (me.tied) return `${me.rank}º (empatado)${faltam ? ` · ${faltam}` : ''}`;
    return faltam;
  }

  // chamado quando chega um novo estado do servidor
  function render(v) {
    view = v;
    const q = v.question;
    if (q && v.phase === 'question') {
      if (selQ !== q.index) { selQ = q.index; selected = []; sending = false; changes = 0; }
      endsAt = performance.now() + q.remainingMs;
    }
    draw();
    announce(v);
  }

  // anúncios: a mesma pergunta não é anunciada de novo em estados repetidos (reconexão, contagem de respostas)
  function announce(v) {
    const q = v.question;
    if (v.phase === 'lobby') { saidQ = ''; saidResult = ''; saidTimer = ''; wasPaused = false; return; }
    if (v.phase === 'question' && q) {
      const k = `${q.index}|${q.total}`;
      if (saidQ !== k) {
        saidQ = k; wasPaused = !!v.paused;
        say(`Pergunta ${q.index + 1} de ${q.total}. ${q.lettersOnly ? 'Leia a pergunta no telão.' : (q.text || '')}${v.paused ? ' Quiz pausado. Aguarde o apresentador.' : ''}`);
        return;
      }
      if (v.paused && !wasPaused) say('Quiz pausado. Aguarde o apresentador.');
      else if (!v.paused && wasPaused) say('Quiz retomado');
      wasPaused = !!v.paused;
      return;
    }
    wasPaused = false;
    if (v.phase === 'reveal' && q) {
      const k = String(q.index);
      if (saidResult !== k) { saidResult = k; say(resultOf(v).spoken); }
    }
  }

  function resultOf(v) {
    const r = v.result || {};
    let cls = 'neutral', emoji = '⏱', title = 'Tempo esgotado', sub = 'Você não respondeu a tempo.';
    if (r.answered) {
      if (r.correct === true) { cls = 'ok'; emoji = '🎉'; title = 'Resposta correta!'; sub = ''; }
      else if (r.correct === false) { cls = 'bad'; emoji = '😕'; title = 'Resposta incorreta'; sub = ''; }
      else { emoji = '✅'; title = 'Resposta registrada'; sub = 'Aguarde a próxima pergunta.'; }
    }
    const pts = r.points != null && r.answered && r.correct !== false ? `+${fmt(r.points)} pontos` : '';
    return { cls, emoji, title, sub, pts, spoken: `${title}${pts ? ` ${pts}` : ''}` };
  }

  function draw() {
    const v = view;
    const q = v.question;
    clearInterval(tick);
    // tema do quiz em todas as fases (4.2, C01): cor, cor do texto e fonte; nunca a imagem de fundo (PC-03)
    const b = v.quiz.branding, on = Branding.activeFor(b, v.phase);
    const key = on ? Branding.key(b) : '';
    if (key !== brandKey) { Branding.apply(brandTarget, on ? b : null, { image: false }); brandKey = key; if (onBrand) onBrand(on ? b : null); }
    // logo do cliente (PC-06/DC-10): grande na sala de espera e no encerramento; pequeno no topo durante o jogo
    const logo = on ? Branding.logoHtml(b, 'pv-logo') : '';
    const logoSm = on ? Branding.logoHtml(b, 'pv-logo-sm') : '';
    const me = v.me;
    let html = '';
    switch (v.phase) {
      case 'lobby':
        html = `${top(v)}<div class="pv-main pv-center">
          ${logo}
          ${v.quiz.coverImage ? `<img class="pv-cover" src="${esc(v.quiz.coverImage)}" alt="">` : ''}
          <div class="spinner" aria-hidden="true"></div>
          <h1 class="pv-big">Você está dentro, ${esc(me.name)}!</h1>
          <div class="pv-sub">Procure seu nome no telão</div>
          <div class="pv-sub pulse">Aguarde o apresentador iniciar o quiz…</div>
          ${v.quiz.openingMessage ? `<div class="pv-msg">${esc(v.quiz.openingMessage)}</div>` : ''}
          ${v.quiz.description && !v.quiz.openingMessage ? `<div class="pv-msg">${esc(v.quiz.description)}</div>` : ''}
        </div>`;
        break;

      case 'question': {
        const done = v.myAnswer && v.myAnswer.length;
        const stem = q.lettersOnly
          ? '<div class="pv-q">Leia a pergunta no telão <span aria-hidden="true">👀</span></div>'
          : `${q.image ? `<img class="pv-qimg" src="${esc(q.image)}" alt="">` : ''}<div class="pv-q">${esc(q.text)}</div>`;
        html = `${top(v, logoSm)}
          <div class="row between" style="margin-top:.8rem"><b>Pergunta ${q.index + 1} de ${q.total}</b>${timerSvg()}</div>
          ${stem}
          ${done ? `<div class="pv-main pv-center"><div class="pv-result neutral"><div class="emoji" aria-hidden="true">✅</div>
                <div class="pv-big">Resposta registrada!</div><div class="pv-sub pulse">Aguarde o fim do tempo…</div></div>
                <div style="margin-top:1rem">${optionButtons(q, { interactive: false, list: v.myAnswer, mine: v.myAnswer })}</div></div>`
            : `<div class="pv-hint">${q.multiple ? 'Selecione <b>todas</b> as corretas e confirme' : 'Toque em uma alternativa e confirme'}</div>
               ${optionButtons(q, { interactive: true })}
               <div class="pv-confirm"><button class="primary" id="pvConfirm" ${selected.length && !sending ? '' : 'disabled'}>${sending ? 'Enviando…' : 'Confirmar resposta'}</button>
               <p class="pv-err" id="pvErr"></p></div>`}
          ${v.paused ? '<div class="overlay"><div class="overlay-box"><div class="overlay-icon" aria-hidden="true">⏸</div><div>Quiz pausado</div><div class="sub">Aguarde o apresentador</div></div></div>' : ''}`;
        break;
      }

      case 'reveal': {
        // C06: só a correta com ✓ e, se errei, também a minha ("Sua resposta"). Com "Mostrar a resposta correta"
        // desligada: só a minha, sem ✓ e sem dizer se está certa (o servidor nem manda).
        const res = resultOf(v);
        const correctIds = v.reveal && v.reveal.correctIds;
        const mine = v.myAnswer || [];
        const list = correctIds ? [...new Set([...correctIds, ...mine])] : mine;
        html = `${top(v, logoSm)}<div class="pv-main">
          <div class="pv-result ${res.cls}"><div class="emoji" aria-hidden="true">${res.emoji}</div><div class="pv-big">${res.title}</div>
            ${res.sub ? `<div class="pv-sub">${res.sub}</div>` : ''}
            ${res.pts ? `<div class="pv-points">${res.pts}</div>` : ''}
          </div>
          ${q && list.length ? `<div style="margin-top:1rem">${optionButtons(q, { interactive: false, correctIds, mine, list, wrong: !!(v.result && v.result.correct === false) })}</div>` : ''}
          <p class="pv-sub pulse pv-center" style="margin-top:1rem">Olhe para o telão…</p>
        </div>`;
        break;
      }

      case 'leaderboard': {
        const move = moveText(me), gap = gapText(me);
        html = `${top(v, logoSm)}<div class="pv-main pv-center">
          ${me.rank ? `<div class="pv-sub">Sua posição</div>
            <div class="pv-rank">${me.rank}º</div>
            <div class="pv-sub">de ${fmt(me.of)} ${me.of === 1 ? 'participante' : 'participantes'}</div>
            ${move ? `<div><span class="pv-move">${move}</span></div>` : ''}
            ${me.score != null ? `<div class="pv-big">${fmt(me.score)} pontos</div>` : ''}
            ${gap ? `<p class="pv-gap">${gap}</p>` : ''}`
          : `<div class="pv-sub">Classificação parcial</div>${me.score != null ? `<div class="pv-big">${fmt(me.score)} pontos</div>` : ''}`}
          <p class="pv-sub pulse" style="margin-top:1rem">Próxima pergunta em instantes…</p>
        </div>`;
        break;
      }

      case 'ended':
        // DC-07: tela única: "Olhe para o telão! 👀" e o resumo pessoal (sem lista nem pódio no celular)
        html = `${top(v)}<div class="pv-main pv-center">
          <div class="pv-look">Olhe para o telão! <span aria-hidden="true">👀</span></div>
          ${logo}
          ${me.rank ? `<div class="pv-big">Você ficou em ${me.rank}º!</div><div class="pv-sub">de ${fmt(me.of)}</div>` : '<div class="pv-big">Fim do quiz!</div>'}
          ${me.score != null ? `<div class="pv-big">${fmt(me.score)} pontos</div>` : ''}
          ${me.played ? `<div class="pv-sub"><span aria-hidden="true">✓</span> ${me.correct} de ${me.played} acertos</div>` : ''}
          ${v.quiz.closingMessage ? `<div class="pv-msg">${esc(v.quiz.closingMessage)}</div>` : ''}
        </div>`;
        break;
    }
    // evita "piscar" a tela com estados idênticos (ex.: reconexão)
    if (html !== lastKey) { root.innerHTML = html; lastKey = html; }
    if (v.phase === 'question' && !(v.myAnswer && v.myAnswer.length)) bindQuestion(q);
    if (v.phase === 'question') { updateTimer(); if (!v.paused) tick = setInterval(updateTimer, 200); }
  }

  function bindQuestion(q) {
    root.querySelectorAll('[data-opt]').forEach(b => {
      b.onclick = () => {
        if (sending || view.paused) return;
        const id = b.dataset.opt;
        // troca (PD-27): na escolha única, tocar numa alternativa diferente da já selecionada; em várias corretas, desmarcar uma marcada
        if (q.multiple) { if (selected.includes(id)) { selected = selected.filter(x => x !== id); changes++; } else selected = [...selected, id]; }
        else { if (selected.length && selected[0] !== id) changes++; selected = [id]; }
        if (navigator.vibrate) try { navigator.vibrate(15); } catch {}
        lastKey = '';
        draw();
        // o foco continua na alternativa tocada (o desenho recria os botões)
        const again = root.querySelector(`[data-opt="${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id}"]`);
        if (again) again.focus({ preventScroll: true });
      };
    });
    const c = document.getElementById('pvConfirm');
    if (c) c.onclick = async () => {
      if (!selected.length || sending) return;
      sending = true; lastKey = ''; draw();
      const res = await onAnswer(selected.slice(), changes);
      sending = false;
      if (res && res.ok) { view = { ...view, myAnswer: selected.slice() }; lastKey = ''; draw(); say('Resposta registrada'); }
      else { lastKey = ''; draw(); const e = document.getElementById('pvErr'); if (e) e.textContent = (res && res.error) || 'Não foi possível enviar. Tente de novo.'; }
    };
  }

  return { render, get view() { return view; }, destroy() { clearInterval(tick); } };
}
