// Hirozilla 5.0: Montar o evento (roteiro de slides e dinâmicas). Salva sozinho neste navegador.
const evId = location.pathname.split('/').pop();
let ev = HZ.Events.get(evId);
let sel = 0;
const stepTypes = ['slide', 'opinion', 'cloud', 'quiz', 'wheel', 'break'];

if (!Auth.token) location.href = '/admin?next=' + encodeURIComponent(location.pathname);
$('#home').innerHTML = HZ.wordmark();
fetch('/api/version').then(r => r.json()).then(v => { $('#appVersion').textContent = `Hiroka Eventos ${v.version}`; }).catch(() => {});

if (!ev) {
  $('main').innerHTML = '<div class="card empty">Evento não encontrado neste navegador. <a href="/admin">Voltar aos eventos</a></div>';
  $('#runBtn').disabled = true;
  throw new Error('evento não encontrado');
}

// ---------- salvar (automático)
let saveTimer = null;
function save(now) {
  clearTimeout(saveTimer);
  const go = () => {
    if (HZ.Events.save(ev)) $('#saved').textContent = 'Salvo automaticamente às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    else $('#saved').textContent = '⚠ Não foi possível salvar (espaço cheio)';
    renderProblems();
  };
  if (now) go(); else saveTimer = setTimeout(go, 350);
}
addEventListener('beforeunload', () => { if (saveTimer) { clearTimeout(saveTimer); HZ.Events.save(ev); } });

// ---------- roteiro
const cur = () => ev.steps[sel];
function subtitle(s) {
  if (s.type === 'slide') return s.page && s.kind === 'imagem' ? `Slide · página ${s.page} do PDF` : `Slide · ${HZ.SLIDE_KINDS[s.kind]}`;
  if (s.type === 'quiz') { const q = s.quizRef && QuizStore.get(s.quizRef); return q ? `Quiz · ${withoutBlankQuestions(q).questions.length} perguntas` : 'Quiz · escolha o quiz'; }
  if (s.type === 'opinion') return `Opinião · ${HZ.opinionOptions(s).join(' / ')}`;
  if (s.type === 'break') return `Intervalo · ${s.min} min${s.race !== false ? ' · corrida' : ''}`;
  if (s.type === 'cloud') return `Nuvem · ${Number(s.max) === 1 ? '1 palavra' : `${s.max} palavras`} por pessoa${s.mod !== false ? ' · com aprovação' : ''}`;
  if (s.type === 'wheel') { const n = HZ.lines(s.source === 'brindes' ? s.prizes : s.names).length; return `Roleta · ${s.source === 'sala' ? 'pessoas da sala' : s.source === 'lista' ? `lista (${n})` : `brindes (${n})`}`; }
  return HZ.TYPES[s.type].name;
}
function renderList() {
  const n = ev.steps.length;
  $('#updBtn').classList.toggle('hidden', !ev.steps.some(s => s.type === 'slide' && s.page));
  const bad = new Set(HZ.problems(ev).map(p => p.step).filter(x => x != null));
  $('#blks').innerHTML = n ? ev.steps.map((s, i) => `<div class="hz-blk ${i === sel ? 'on' : ''}" draggable="true" data-i="${i}" title="Arraste para mudar a ordem">${HZ.ic(s.type)}
    <button class="nm" data-a="sel" data-v="${i}" ${i === sel ? 'aria-current="true"' : ''}>${esc(HZ.stepLabel(s))}<small>${i + 1}. ${esc(subtitle(s))}</small></button>
    ${bad.has(i) ? '<span class="warn-dot" title="Pendência"></span>' : ''}
    <button class="mv" data-a="up" data-v="${i}" aria-label="Subir a etapa ${i + 1}" ${i ? '' : 'disabled'}>↑</button>
    <button class="mv" data-a="dn" data-v="${i}" aria-label="Descer a etapa ${i + 1}" ${i < n - 1 ? '' : 'disabled'}>↓</button></div>`).join('')
    : '<p class="muted">Comece com um slide ou uma dinâmica abaixo.</p>';
}
function renderAdd() {
  $('#add').innerHTML = stepTypes.map(t => `<button data-a="add" data-v="${t}">${HZ.ic(t)}${HZ.TYPES[t].name}</button>`).join('');
}
function renderProblems() {
  const p = HZ.problems(ev);
  $('#problems').innerHTML = p.length ? `<div class="hz-problems" role="status"><b>⚠ Antes de apresentar</b><ul>${p.map(x => `<li>${esc(x.msg)}</li>`).join('')}</ul></div>` : '';
  $('#runBtn').disabled = !!p.length;
  $('#runBtn').title = p.length ? 'Resolva as pendências acima' : 'Abre a sala e o modo Ao vivo';
}

// ---------- formulário da etapa selecionada
const F = (p, l, v, extra = '') => `<div><label for="f-${p}">${l}</label><input type="text" id="f-${p}" data-p="${p}" value="${esc(v)}" ${extra}></div>`;
const T = (p, l, v, rows = 4, extra = '') => `<div><label for="f-${p}">${l}</label><textarea id="f-${p}" data-p="${p}" rows="${rows}" ${extra}>${esc(v)}</textarea></div>`;
const C = (p, l, v) => `<label class="check"><input type="checkbox" id="f-${p}" data-p="${p}" ${v ? 'checked' : ''}>${l}</label>`;
const Seg = (p, v, opts, label) => `<div><span class="small" style="font-weight:600;display:block;margin-bottom:.3rem" id="lbl-${p}">${label}</span><div class="hz-seg" role="group" aria-labelledby="lbl-${p}">${opts.map(([k, l]) => `<button type="button" data-a="setp" data-p="${p}" data-v="${k}" aria-pressed="${v === k}">${l}</button>`).join('')}</div></div>`;

// visual do período: cores do lago da corrida e acessório da época nas boias e na foca do logo
function renderSeason() {
  HZ.setSeason(ev.season);
  $('#seasons').innerHTML = Object.entries(HZ.SEASONS).map(([k, s]) => `<button type="button" data-a="season" data-v="${k}" aria-pressed="${(ev.season || 'padrao') === k}">${s.label}</button>`).join('');
  const S = HZ.getSeason();
  $('#seasonPv').innerHTML = `<span class="pv-pond" style="background:linear-gradient(${(S || HZ.SEASONS.padrao).sky} 0 30%,${(S || HZ.SEASONS.padrao).water[0]} 30%,${(S || HZ.SEASONS.padrao).water[1]})">${HZ.avatar({ p: 'foca', c: '#7f93ad', b: '#c8102e', e: 'feliz', a: S ? 'epoca' : 'nada' })}</span><span class="small muted">${S ? `Lago com as cores de ${S.label} e o acessório “${S.name}” para as boias.` : 'Sem tema de época.'}</span>`;
}

function renderForm() {
  const s = cur();
  if (!s) { $('#form').innerHTML = '<p class="muted" style="margin:0">As opções da etapa aparecem aqui.</p>'; return; }
  let h = `<div class="row">${HZ.ic(s.type)}<h2 style="margin:0" class="grow">${HZ.TYPES[s.type].name}</h2>
    <button class="small" data-a="dupstep">Duplicar</button><button class="small danger-outline" data-a="del"><span aria-hidden="true">🗑</span> Excluir</button></div>`;
  if (s.type === 'slide') h += slideForm(s);
  if (s.type === 'quiz') h += quizForm(s);
  if (s.type === 'opinion') h += opinionForm(s);
  if (s.type === 'cloud') h += cloudForm(s);
  if (s.type === 'break') h += breakForm(s);
  if (s.type === 'wheel') h += wheelForm(s);
  $('#form').innerHTML = h;
  if (['slide', 'opinion', 'cloud', 'break'].includes(s.type)) renderPreview();
}

function slideForm(s) {
  let h = Seg('kind', s.kind, Object.entries(HZ.SLIDE_KINDS), 'Formato') + F('title', 'Título', s.title, 'maxlength="120"');
  if (s.kind === 'capa' || s.kind === 'texto') {
    h += T('text', s.kind === 'capa' ? 'Subtítulo' : 'Tópicos, um por linha', s.text, s.kind === 'capa' ? 2 : 5);
    h += `<div><span class="small" style="font-weight:600;display:block;margin-bottom:.3rem">Cor</span><div class="hz-colors">${HZ.SLIDE_COLORS.map((c, i) => `<button type="button" data-a="setp" data-p="color" data-v="${c}" aria-pressed="${s.color === c}" aria-label="Cor ${i + 1}" style="background:${c}"></button>`).join('')}</div></div>`;
  } else {
    const img = s.kind === 'imagem';
    h += `<div class="row"><label class="btn hz-file" style="margin:0">${s.media ? 'Trocar' : 'Escolher'} ${img ? 'imagem' : 'vídeo'}<input type="file" data-f="media" accept="${img ? 'image/*' : 'video/*'}"></label>
      ${s.media ? `<button class="small" data-a="rmmedia">Remover ${img ? 'imagem' : 'vídeo'}</button>` : ''}</div>
      <p class="muted small" style="margin:0">${img ? 'A imagem fica guardada neste navegador e vai junto no backup do evento.' : 'O vídeo fica guardado neste navegador (prefira MP4) e toca no telão. Ele vai junto no backup do evento, que fica maior.'}</p>`;
  }
  return h + '<div><span class="small" style="font-weight:600;display:block;margin-bottom:.3rem">Como fica no telão</span><div class="hz-prev stage" id="prev"></div></div>';
}
let prevSeq = 0;
async function renderPreview() {
  const s = cur(), box = $('#prev');
  if (!s || !box) return;
  if (s.type === 'opinion') {
    const options = HZ.opinionOptions(s);
    box.innerHTML = HZ.opinionStage({ title: s.title, options }, { counts: [14, 9, 6, 4, 3, 2, 1].slice(0, options.length), show: s.live !== false });
    return;
  }
  if (s.type === 'break') { box.innerHTML = s.race !== false ? HZ.raceBuildStage({ ready: 3, fleet: [{ name: 'Ana', av: HZ.randomAvatar() }, { name: 'Bruno', av: HZ.randomAvatar() }, { name: 'Carla', av: HZ.randomAvatar() }] }, { end: Date.now() + (Number(s.build) || 90) * 1000 }) : HZ.breakStage(s); return; }
  if (s.type === 'cloud') {
    const sample = [['ansioso', 9], ['curioso', 7], ['animado', 6], ['cansado', 3], ['feliz', 3], ['nervoso', 2], ['tranquilo', 2], ['com sono', 1], ['motivado', 1], ['focado', 1]];
    box.innerHTML = HZ.cloudStage({ title: s.title }, { words: sample });
    HZ.fitCloud(box);
    return;
  }
  if (s.type !== 'slide') return;
  const my = ++prevSeq;
  const url = s.media ? await HZ.Media.url(s.media) : null;
  if (my !== prevSeq || !$('#prev')) return;
  $('#prev').innerHTML = HZ.slideHtml(s, url, { muted: true });
}

function opinionForm(s) {
  return F('title', 'Pergunta ou frase', s.title, 'maxlength="200"')
    + Seg('mode', s.mode, [['cd', 'Concordo / Discordo'], ['sn', 'Sim / Não'], ['custom', 'Escrever as opções']], 'Respostas')
    + (s.mode === 'custom' ? T('opts', 'Opções de resposta <span class="muted small">(uma por linha, de 2 a 6)</span>', s.opts, 4, 'maxlength="1000"') : '')
    + C('doubt', 'Incluir a opção "Em dúvida"', s.doubt)
    + C('live', 'Mostrar o resultado enquanto votam', s.live !== false)
    + `<p class="small muted" style="margin:0">${s.live !== false ? 'O telão mostra as porcentagens enquanto as pessoas votam.' : 'O telão mostra "Vote agora". O primeiro Avançar mostra o resultado e encerra a votação.'} Sem pontos; o voto é anônimo.</p>`
    + '<div><span class="small" style="font-weight:600;display:block;margin-bottom:.3rem">Como fica no telão <span class="muted">(votos de exemplo)</span></span><div class="hz-prev stage" id="prev"></div></div>';
}

function breakForm(s) {
  return F('title', 'Título no telão', s.title, 'maxlength="120"')
    + Seg('min', String(s.min || 15), [['5', '5 min'], ['10', '10 min'], ['15', '15 min'], ['20', '20 min'], ['30', '30 min']], 'Duração')
    + C('race', 'Corrida das boias no intervalo', s.race !== false)
    + (s.race !== false ? Seg('build', String(s.build || 90), [['60', '1 min'], ['90', '1min30'], ['120', '2 min'], ['180', '3 min']], 'Tempo para montar a boia') : '')
    + (s.race !== false ? F('cheer', 'Frase do pódio <span class="muted">(opcional)</span>', s.cheer, `maxlength="80" placeholder="${[s.rp1, s.rp2, s.rp3].some(Boolean) ? 'Ganharam um brinde!' : 'Chegaram na frente!'}"`)
      + `<div class="hz-rp">${[1, 2, 3].map(k => F('rp' + k, `Brinde do ${k}º <span class="muted">(opcional)</span>`, s['rp' + k], 'maxlength="80" placeholder="Sem brinde"')).join('')}</div>` : '')
    + `<p class="small muted" style="margin:0">${s.race !== false
      ? 'Primeiro cada um monta a boia no celular. Quando você der a largada, o relógio do intervalo começa e a corrida dura até ele acabar; quem não montou fica para a próxima. No fim, o pódio mostra os 3 primeiros. Sem brinde, é só para animar a volta; com brinde, o telão mostra o que cada lugar ganhou e quem ganhou vê o código no celular. Dá para mudar tudo na hora.'
      : 'O relógio começa quando o intervalo vai ao ar e aparece no telão e no celular, com a hora da volta.'} Na hora dá para pôr ou tirar minutos.</p>`
    + '<div><span class="small" style="font-weight:600;display:block;margin-bottom:.3rem">Como fica no telão</span><div class="hz-prev stage" id="prev"></div></div>';
}

function cloudForm(s) {
  const mod = s.mod !== false;
  return F('title', 'Pergunta', s.title, 'maxlength="200"')
    + Seg('max', String(s.max || 3), [['1', '1'], ['2', '2'], ['3', '3']], 'Palavras por pessoa')
    + C('mod', 'Aprovar as palavras antes de aparecerem', mod)
    + `<p class="small muted" style="margin:0">${mod ? 'As palavras chegam ao seu controle e só vão para o telão quando você aprovar (uma a uma ou todas).' : 'Sem aprovação, o filtro ainda segura palavrões, mas pode deixar passar algum.'} Anônima: o telão não mostra quem escreveu. Palavras iguais ficam maiores.</p>`
    + '<div><span class="small" style="font-weight:600;display:block;margin-bottom:.3rem">Como fica no telão <span class="muted">(palavras de exemplo)</span></span><div class="hz-prev stage" id="prev"></div></div>';
}

function wheelForm(s) {
  const P = s.source === 'brindes', L = s.source === 'lista';
  const imp = k => `<label class="btn small" style="justify-self:start">Importar do Excel ou CSV<input type="file" class="sr-only" data-f="list" data-k="${k}" accept=".xlsx,.csv,.txt"></label>`;
  let h = F('title', 'Título', s.title, 'maxlength="120"')
    + Seg('source', s.source, [['sala', 'Pessoas da sala'], ['lista', 'Minha lista'], ['brindes', 'Brindes']], 'O que sortear');
  if (s.source === 'sala') h += '<p class="small muted" style="margin:0">Sorteia entre os apelidos de quem está na sala na hora. Quem ganha vê o código no celular.</p>';
  if (L) h += T('names', `Nomes, um por linha <span class="muted">(${HZ.lines(s.names).length})</span>`, s.names, 6, 'placeholder="Cole aqui a lista inteira"') + imp('names')
    + '<p class="small muted" style="margin:0">Do Excel vale a coluna "Nome" (se houver); senão, a primeira coluna. O código aparece no celular de quem estiver na sala com o mesmo apelido.</p>';
  if (P) h += T('prizes', `Brindes, um por linha <span class="muted">(${HZ.lines(s.prizes).length})</span>`, s.prizes, 6, 'placeholder="Camiseta"') + imp('prizes')
    + '<p class="small muted" style="margin:0">Cada linha é um brinde: o que já saiu não volta para a roleta. Na hora, escolha quem ganha (por exemplo, os três do pódio) ou digite o nome.</p>';
  if (!P) h += T('queue', `Brindes em ordem <span class="muted">(opcional, um por linha: ${HZ.lines(s.queue || '').length})</span>`, s.queue || '', 4, 'placeholder="Mochila\nBoné\nCaneca"')
    + '<p class="small muted" style="margin:0">Cada giro vale o próximo brinde da lista, e o telão mostra "Valendo: Mochila" e depois quem ganhou o quê. Na hora dá para pular, digitar outro brinde ou girar sem brinde. Deixe em branco para sortear só nomes.</p>';
  h += '<p class="small muted" style="margin:0">Na hora dá para trocar o que sortear e editar a lista. "Quem já ganhou fica fora do próximo" vem ligado.</p>';
  return h;
}

function quizForm(s) {
  const all = QuizStore.list();
  const q = s.quizRef && QuizStore.get(s.quizRef);
  let h = F('title', 'Título no roteiro', s.title, 'maxlength="120"');
  h += `<div><label for="f-quizRef">Quiz</label><select id="f-quizRef" data-p="quizRef"><option value="">Escolha um quiz salvo…</option>${all.map(x => `<option value="${esc(x.id)}" ${x.id === s.quizRef ? 'selected' : ''}>${esc(x.title || 'Sem título')} (${withoutBlankQuestions(x).questions.length} perg.)</option>`).join('')}</select></div>`;
  h += `<div class="row"><button data-a="newquiz">+ Criar quiz novo</button>${q ? `<a class="btn" href="/admin/quiz/${esc(q.id)}" target="_blank">Editar perguntas ↗</a>` : ''}</div>`;
  if (q) {
    const errs = validateQuiz(withoutBlankQuestions(q)).filter(e => !/contraste/i.test(e));
    h += errs.length ? `<p class="hz-problems" style="margin:0">⚠ ${esc(errs[0])}${errs.length > 1 ? ` (e mais ${errs.length - 1})` : ''}</p>` : `<p class="badge ok" style="justify-self:start">Pronto: ${withoutBlankQuestions(q).questions.length} perguntas</p>`;
  }
  h += '<p class="muted small" style="margin:0">É o quiz de sempre: as perguntas são editadas no editor de quiz, com tempo, pontos e planilha. No evento ele abre sozinho quando chega a vez dele e termina com o pódio. As cores são as do Hiroka Eventos.</p>';
  return h;
}

// ---------- ações
const A = {
  sel(v) { sel = +v; renderList(); renderForm(); if (innerWidth < 761) $('#form').scrollIntoView({ behavior: 'smooth' }); },
  up(v) { move(+v, -1); },
  dn(v) { move(+v, 1); },
  add(t) {
    const s = HZ.newStep(t);
    const at = ev.steps.length ? sel + 1 : 0;
    ev.steps.splice(at, 0, s);
    sel = at;
    save(true); renderList(); renderForm();
    if (innerWidth < 761) $('#form').scrollIntoView({ behavior: 'smooth' });
  },
  async dupstep() {
    const s = cur();
    const c = JSON.parse(JSON.stringify(s));
    c.id = uid();
    if (c.media) { const b = await HZ.Media.get(c.media).catch(() => null); c.media = b ? await HZ.Media.put(b) : null; }
    ev.steps.splice(sel + 1, 0, c);
    sel++;
    save(true); renderList(); renderForm(); toast('Etapa duplicada.');
  },
  async del() {
    const s = cur();
    if (!await confirmDialog(`A etapa "${HZ.stepLabel(s)}" sai do roteiro.${s.type === 'quiz' ? ' O quiz continua salvo em Quizzes.' : ''}`, 'Excluir etapa', true, { title: 'Excluir esta etapa?' })) return;
    ev.steps.splice(sel, 1);
    await dropMedia(s.media);
    sel = Math.max(0, Math.min(sel, ev.steps.length - 1));
    save(true); renderList(); renderForm(); toast('Etapa excluída.');
  },
  season(v) { ev.season = v; save(); renderSeason(); },
  setp(v, el) {
    const p = el.dataset.p, s = cur();
    // ao escolher "Escrever as opções", começa com as opções que já estavam (dá para apagar e escrever outras)
    if (p === 'mode' && v === 'custom' && !HZ.customOptions(s.opts).length) s.opts = HZ.opinionOptions({ ...s, doubt: false }).join('\n');
    s[p] = v;
    save(); renderList(); renderForm();
  },
  async rmmedia() { const s = cur(); const m = s.media; s.media = null; save(true); await dropMedia(m); renderForm(); },
  newquiz() {
    const q = QuizStore.create({ title: cur().title && cur().title !== 'Quiz' ? cur().title : `Quiz: ${ev.title}`.slice(0, 120) });
    if (!QuizStore.save(q)) return;
    cur().quizRef = q.id;
    save(true); renderList(); renderForm();
    window.open('/admin/quiz/' + q.id, '_blank');
  },
};
// 5.4: arrastar uma etapa para outra posição (as setas continuam, para teclado e celular)
function moveTo(from, to) {
  const b = ev.steps, selId = b[sel] && b[sel].id;
  b.splice(to, 0, b.splice(from, 1)[0]);
  sel = Math.max(0, b.findIndex(x => x.id === selId));
  save(true); renderList(); renderForm();
}
HZ.sortable($('#blks'), '.hz-blk', moveTo);
function move(i, k) {
  const b = ev.steps;
  if (i + k < 0 || i + k >= b.length) return;
  [b[i], b[i + k]] = [b[i + k], b[i]];
  if (sel === i) sel = i + k; else if (sel === i + k) sel = i;
  save(true); renderList(); renderForm();
  const btn = document.querySelector(`[data-a="${k < 0 ? 'up' : 'dn'}"][data-v="${i + k}"]`);
  if (btn && !btn.disabled) btn.focus();
}
// a mídia só sai do navegador se nenhum evento usa
async function dropMedia(id) {
  if (!id) return;
  const used = HZ.Events.list().some(e => e.steps.some(s => s.media === id)) || ev.steps.some(s => s.media === id);
  if (!used) await HZ.Media.del(id).catch(() => {});
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled && A[b.dataset.a]) A[b.dataset.a](b.dataset.v, b);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'evT') { ev.title = t.value; save(); return; }
  if (!t.dataset.p || t.type === 'file') return;
  const s = cur();
  if (!s) return;
  s[t.dataset.p] = t.type === 'checkbox' ? t.checked : t.value;
  save();
  if (['title', 'names', 'prizes', 'opts'].includes(t.dataset.p) || t.tagName === 'SELECT' || t.type === 'checkbox') renderList();
  if (t.tagName === 'SELECT' || t.type === 'checkbox') renderForm();
  else renderPreview();
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.f === 'pdf' && t.files[0]) { const f = t.files[0]; t.value = ''; return importPdf(f); }
  if (t.dataset.f === 'pdfupd' && t.files[0]) { const f = t.files[0]; t.value = ''; return importPdf(f, true); }
  if (t.dataset.f === 'list' && t.files[0]) {
    const f = t.files[0], k = t.dataset.k, s = cur(); t.value = '';
    try {
      const r = await HZ.readList(f);
      s[k] = [...HZ.lines(s[k]), ...r.items].join('\n');
      save(true); renderForm(); renderList();
      toast(`${r.items.length} ${r.items.length === 1 ? 'linha importada' : 'linhas importadas'}${r.column ? ` da coluna "${r.column}"` : ''}.`);
    } catch (err) { toast(err.message, true); }
    return;
  }
  if (t.dataset.f !== 'media' || !t.files[0]) return;
  const f = t.files[0], s = cur();
  t.value = '';
  try {
    const blob = s.kind === 'imagem' ? await shrinkImage(f) : f;
    if (s.kind === 'video' && !/^video\//.test(f.type)) return toast('Escolha um arquivo de vídeo (MP4, de preferência).', true);
    const old = s.media;
    s.media = await HZ.Media.put(blob);
    save(true);
    await dropMedia(old);
    renderForm(); renderList();
    toast(s.kind === 'imagem' ? 'Imagem adicionada.' : 'Vídeo adicionado.');
  } catch (err) {
    toast(/quota|espaço/i.test(String(err && err.message)) ? 'Espaço do navegador cheio. Use um arquivo menor ou exclua eventos antigos (faça backup antes).' : (err && err.message) || 'Não foi possível guardar o arquivo.', true);
  }
});
// imagem grande demais é reduzida (lado maior 1920 px) para caber no navegador; GIF e SVG ficam como estão
async function shrinkImage(f) {
  if (!/^image\//.test(f.type)) throw new Error('Escolha um arquivo de imagem.');
  if (/gif|svg/.test(f.type)) return f;
  const img = await readImage(f);
  const side = Math.max(img.naturalWidth, img.naturalHeight);
  if (side <= 1920 && f.size < 1.5e6) return f;
  const k = Math.min(1, 1920 / side), c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(b => ok(b || f), 'image/jpeg', 0.88));
}

// ---------- importar PowerPoint salvo em PDF (bloco 2)
// pdf.js roda aqui no navegador; cada página vira um slide de imagem (JPEG) guardado no IndexedDB.
const MAX_STEPS = 200; // o servidor aceita até 200 etapas (event.js)
const PAGE_W = 1600, PAGE_H = 1200;
let importing = null;
function impStatus(html, kind) {
  $('#impStatus').innerHTML = html ? `<div class="hz-impst ${kind || ''}">${html}</div>` : '';
}
let pdfjs = null;
async function loadPdfJs() {
  if (pdfjs) return pdfjs;
  const m = await import('/js/pdf.min.mjs');
  m.GlobalWorkerOptions.workerSrc = '/js/pdf.worker.min.mjs';
  return (pdfjs = m);
}
// título da página no roteiro: o maior texto do alto da página (o título do slide), senão "Página N"
async function pageTitle(page, n) {
  try {
    const tc = await page.getTextContent();
    let best = null, bestH = 0;
    for (const it of tc.items) {
      const str = (it.str || '').trim();
      if (str.length < 2) continue;
      const h = Math.hypot(it.transform[2], it.transform[3]);
      if (h > bestH + 0.5) { best = str; bestH = h; }
    }
    if (best) return best.replace(/\s+/g, ' ').slice(0, 80);
  } catch { /* sem texto (página só com imagem) */ }
  return `Página ${n}`;
}
async function importPdf(f, update = false) {
  if (importing) return;
  if (/\.(pptx?|ppsx?|key|odp)$/i.test(f.name) || /presentation|powerpoint/i.test(f.type)) {
    impStatus(`<b>Este arquivo é do PowerPoint.</b> Abra no PowerPoint e use <b>Arquivo › Salvar como › PDF</b> (ou Exportar › PDF). Depois importe o PDF aqui.`, 'warn');
    return;
  }
  if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { impStatus('Escolha um arquivo PDF.', 'warn'); return; }
  const room = update ? MAX_STEPS : MAX_STEPS - ev.steps.length;
  if (room <= 0) { impStatus(`O roteiro já tem ${MAX_STEPS} etapas, o máximo. Exclua algumas para importar.`, 'warn'); return; }
  importing = { cancel: false };
  $('#imp').disabled = $('#upd').disabled = true;
  const at = ev.steps.length ? sel + 1 : 0, made = [];
  let doc = null, total = 0, pages = 0;
  const color = (cur() && cur().type === 'slide' && cur().color) || HZ.SLIDE_COLORS[0];
  try {
    impStatus('Abrindo a apresentação…');
    const lib = await loadPdfJs();
    doc = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise;
    pages = doc.numPages;
    total = Math.min(pages, room);
    for (let i = 1; i <= total; i++) {
      if (importing.cancel) break;
      impStatus(`Lendo página ${i} de ${total}… <progress max="${total}" value="${i - 1}"></progress> <button type="button" class="small" data-a="impCancel">Parar</button>`);
      const page = await doc.getPage(i);
      const v1 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: Math.min(PAGE_W / v1.width, PAGE_H / v1.height) });
      const c = document.createElement('canvas');
      c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Não foi possível desenhar a página ' + i)), 'image/jpeg', 0.88));
      const title = await pageTitle(page, i);
      page.cleanup();
      c.width = c.height = 0;
      const media = await HZ.Media.put(blob);
      made.push(HZ.normalizeStep({ type: 'slide', kind: 'imagem', title, media, page: i, color }));
    }
  } catch (err) {
    const msg = String(err && (err.name || '') + ' ' + (err.message || ''));
    impStatus(/Password/i.test(msg) ? 'Este PDF tem senha. Salve uma cópia sem senha e importe de novo.'
      : /quota|espaço/i.test(msg) ? 'Espaço do navegador cheio. Exclua eventos antigos (faça backup antes) ou importe menos páginas.'
      : /Invalid|Missing PDF|corrupt/i.test(msg) ? 'Não foi possível ler este PDF. Salve de novo pelo PowerPoint (Arquivo › Salvar como › PDF).'
      : 'Não foi possível importar: ' + esc((err && err.message) || 'erro desconhecido'), 'warn');
  } finally {
    if (doc) doc.destroy().catch(() => {});
    $('#imp').disabled = $('#upd').disabled = false;
  }
  const stopped = importing.cancel;
  importing = null;
  if (!made.length) return;
  if (update) return updateDeck(made, pages, stopped);
  ev.steps.splice(at, 0, ...made);
  sel = at;
  save(true); renderList(); renderForm();
  const cut = pages > total && !stopped ? ` O PDF tem ${pages} páginas; o roteiro aceita até ${MAX_STEPS} etapas.` : '';
  const err = $('#impStatus .warn') ? $('#impStatus').innerHTML : '';
  impStatus(`<b>${made.length} ${made.length === 1 ? 'slide importado' : 'slides importados'}</b>${stopped ? ' (importação interrompida)' : ''}.${cut}` + (err ? ' ' + $('#impStatus .warn').textContent : ''), err ? 'warn' : 'ok');
  toast(`${made.length} ${made.length === 1 ? 'slide importado' : 'slides importados'}.`);
}
// 5.4: "Atualizar apresentação": cada página do PDF novo troca a imagem do slide com o mesmo número de página,
// no lugar em que ele está no roteiro; páginas novas entram depois do último slide do PDF; as que sumiram saem.
// Quizzes, opiniões, roletas, intervalos e slides feitos à mão não mudam.
async function updateDeck(made, pages, stopped) {
  const old = [];
  let swapped = 0, added = 0, removed = 0;
  for (const m of made) {
    const s = ev.steps.find(x => x.type === 'slide' && x.page === m.page);
    if (s) { if (s.media && s.media !== m.media) old.push(s.media); Object.assign(s, { kind: 'imagem', media: m.media, title: m.title }); swapped++; continue; }
    let last = -1; ev.steps.forEach((x, i) => { if (x.type === 'slide' && x.page && x.page < m.page) last = i; });
    if (ev.steps.length >= MAX_STEPS) { await HZ.Media.del(m.media).catch(() => {}); continue; }
    ev.steps.splice(last + 1, 0, m); added++;
  }
  if (!stopped) {
    const gone = ev.steps.filter(x => x.type === 'slide' && x.page > pages);
    for (const g of gone) { ev.steps.splice(ev.steps.indexOf(g), 1); if (g.media) old.push(g.media); removed++; }
  }
  sel = Math.min(sel, Math.max(0, ev.steps.length - 1));
  save(true); renderList(); renderForm();
  for (const id of old) await dropMedia(id);
  const parts = [`${swapped} ${swapped === 1 ? 'página trocada' : 'páginas trocadas'}`];
  if (added) parts.push(`${added} ${added === 1 ? 'nova' : 'novas'}`);
  if (removed) parts.push(`${removed} ${removed === 1 ? 'removida' : 'removidas'}`);
  impStatus(`<b>Apresentação atualizada:</b> ${parts.join(', ')}${stopped ? ' (interrompida)' : ''}. As dinâmicas continuam no lugar.${added || removed ? ' Se a sala já estiver aberta, páginas novas ou removidas valem na próxima vez que apresentar; as trocadas já aparecem.' : ''}`, 'ok');
  toast('Apresentação atualizada.');
}
A.impCancel = () => { if (importing) importing.cancel = true; };

$('#runBtn').onclick = async () => {
  clearTimeout(saveTimer); HZ.Events.save(ev);
  $('#runBtn').disabled = true;
  if (!await HZ.start(ev)) $('#runBtn').disabled = false;
};
// voltou do editor de quiz (outra aba): atualiza o resumo do quiz e as pendências
addEventListener('focus', () => { const s = cur(); if (s && s.type === 'quiz' && !document.activeElement.matches('input,textarea,select')) renderForm(); renderList(); renderProblems(); });
addEventListener('storage', e => { if (e.key && e.key.startsWith('quiz_q_')) { renderList(); renderProblems(); } });

$('#evT').value = ev.title;
renderSeason();
renderAdd(); renderList(); renderForm(); renderProblems();
