'use strict';
// 4.2.0 "Celular com o tema do telão e com a pergunta": temas prontos (C02), bloqueio de contraste (C01), opção
// "Mostrar pergunta e alternativas no celular" (C03), posição pessoal sem lista (C05), resumo final (C06), logo do
// produto só na tela de código (C07) e segurança do payload do participante (C08). Itens (a) a (g) da DoD da 4.2.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const B = require('./branding');
const { contrastRatio } = require('./contrast');
const { SessionManager, sanitizeSnapshot } = require('./session');
const { normalizeQuiz, validateForLive, duplicateQuiz } = require('./quiz');

const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const appCss = read('app.css');
const token = name => { const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(appCss); assert.ok(m, name); return m[1]; };
const OPT = [1, 2, 3, 4, 5, 6].map(i => token(`--opt-${i}`));

const fakeIo = () => {
  const emitted = [];
  return { emitted, to: room => ({ emit: (ev, data) => emitted.push({ room, ev, data }) }), sockets: { sockets: new Map(), adapter: { rooms: new Map() } } };
};
let nextId = 0;
const fakeSocket = () => ({ id: 'v' + (++nextId), data: {}, join() {}, leave() {}, emit() {} });
const roundTrip = v => JSON.parse(JSON.stringify(v));
const Q = (id, text, extra = {}) => ({ id, text, points: 1000, timeLimit: 20, image: null,
  options: [{ id: id + 'a', text: `${text} certa`, correct: true }, { id: id + 'b', text: `${text} errada` }, { id: id + 'c', text: `${text} outra` }], ...extra });
const makeQuiz = (settings = {}, extra = {}) => normalizeQuiz({
  title: 'Quiz 4.2', settings: { speedScoring: false, ...settings },
  questions: [Q('q1', 'Pergunta um'), Q('q2', 'Pergunta dois'), Q('q3', 'Pergunta três')], ...extra,
});
const newSession = (settings, extra) => new SessionManager(fakeIo()).create(makeQuiz(settings, extra));
const join = (s, name) => { const sock = fakeSocket(); s.join(sock, { name }); return sock; };
const pOf = (s, name) => [...s.participants.values()].find(p => p.name === name);
const view = (s, name) => roundTrip(s.viewFor(pOf(s, name)));
const end = s => { if (s.phase !== 'ended') s.action('end'); };

// ---------- (a) C02: os 5 temas
test('C02 (a): temas prontos com os valores do PM (DC-02, cor sólida); Claro = palco padrão da 4.1', () => {
  assert.deepStrictEqual(B.THEME_IDS, ['claro', 'noite', 'oceano', 'quizhiro', 'custom']);
  assert.deepStrictEqual(Object.fromEntries(Object.entries(B.THEMES).map(([k, t]) => [k, [t.name, t.bg, t.textColor]])), {
    claro: ['Claro', '#ffffff', '#14142b'], noite: ['Noite', '#1a1240', '#ffffff'], oceano: ['Oceano', '#0e4d64', '#ffffff'], quizhiro: ['Vinho', '#7a0f24', '#ffffff'],
  });
  assert.strictEqual(B.THEMES.claro.bg, token('--stage-bg'));
  assert.strictEqual(B.THEMES.claro.textColor, token('--stage-ink'));
  assert.notStrictEqual(B.THEMES.quizhiro.bg, token('--qh-red'), 'KaHiro em vinho, não no vermelho da marca');
  assert.strictEqual(B.CUSTOM_NAME, 'Minha cor');
  // quiz novo começa no Claro
  assert.strictEqual(B.DEFAULTS.theme, 'claro');
  assert.strictEqual(normalizeQuiz({ title: 'x' }).branding.theme, 'claro');
});

test('C02 (a): em cada tema, texto ≥ 4,5:1; cada alternativa ≥ 3:1 contra o fundo OU com contorno ≥ 3:1 (DC-03)', () => {
  for (const id of Object.keys(B.THEMES)) {
    const t = B.normalize({ enabled: true, theme: id });
    assert.ok(contrastRatio(t.textColor, t.bg) >= 4.5, `${id}: texto`);
    // pílulas e caixas (--client-surface: texto translúcido sobre o fundo) continuam ≥ 4,5:1 nos temas prontos
    if (id !== 'claro') {
      const tone = contrastRatio(t.textColor, '#000000') > contrastRatio(t.textColor, '#ffffff') ? 'light' : 'dark';
      const surf = require('./contrast').blend(t.textColor, B.SURFACE_ALPHA[tone], t.bg);
      assert.ok(contrastRatio(t.textColor, '#' + surf.map(c => c.toString(16).padStart(2, '0')).join('')) >= 4.5, `${id}: texto sobre a pílula`);
    }
    const rings = B.optionRings(t.bg, OPT);
    OPT.forEach((c, i) => {
      const block = contrastRatio(c, t.bg);
      if (block >= 3) return;
      if (id === 'claro') {
        // Claro = 4.1: a borda de 2 px --opt-border já é o contorno
        assert.ok(contrastRatio(token('--opt-border'), t.bg) >= 3, `claro: contorno da ${i + 1}`);
      } else {
        assert.ok(rings.includes(i + 1), `${id}: alternativa ${i + 1} (${block.toFixed(2)}:1) precisa de contorno`);
        assert.ok(contrastRatio(t.textColor, t.bg) >= 3, `${id}: contorno na cor do texto`);
      }
    });
  }
  // os casos que o PO calculou: A no KaHiro (chave quizhiro); A e D no Oceano
  assert.ok(B.optionRings('#7a0f24', OPT).includes(1));
  assert.ok(B.optionRings('#0e4d64', OPT).includes(1) && B.optionRings('#0e4d64', OPT).includes(4));
  // o contorno existe no CSS para as 6 alternativas, na cor do texto do tema
  for (let i = 1; i <= 6; i++) assert.match(appCss, new RegExp(`\\[data-opt-ring~="o${i}"\\] \\.o${i}`));
  assert.match(appCss, /\[data-opt-ring~="o6"\] \.o6 \{ border-color: var\(--stage-ink\); \}/);
});

test('C02: tema pronto força as cores; "Minha cor" guarda as cores; imagem só em "Minha cor"; logo e fonte com qualquer tema', () => {
  const img = '/img/ABCDEF/x';
  const noite = B.normalize({ enabled: true, theme: 'noite', bg: '#ff0000', textColor: '#00ff00', bgImage: img, bgImageLum: 0.5, overlay: 20, font: 'montserrat', logo: img });
  assert.deepStrictEqual([noite.bg, noite.textColor, noite.font, noite.logo], ['#1a1240', '#ffffff', 'montserrat', img]);
  assert.strictEqual(noite.bgImage, img, 'a imagem continua guardada para voltar a "Minha cor"');
  assert.strictEqual(B.publicView(noite, 'host').bgImage, null, 'tema pronto é cor sólida: a imagem não vai ao telão');
  assert.strictEqual(B.tvLum(noite), B.phoneLum(noite));
  const mine = B.normalize({ ...noite, theme: 'custom', bg: '#0b4fa8', textColor: '#ffffff' });
  assert.strictEqual(B.publicView(mine, 'host').bgImage, img);
  assert.deepStrictEqual([mine.bg, mine.textColor], ['#0b4fa8', '#ffffff']);
  // Claro com logo e fonte: o tema é Claro (cores do palco padrão), com logo e fonte
  const claro = B.publicView({ enabled: true, theme: 'claro', logo: img, font: 'oswald' }, 'player');
  assert.deepStrictEqual([claro.theme, claro.bg, claro.font, claro.logo], ['claro', '#ffffff', 'oswald', img]);
  // KaHiro é só uma paleta (PC-07): nenhum campo de logo do produto
  assert.strictEqual(B.publicView({ enabled: true, theme: 'quizhiro' }, 'player').logo, null);
});

test('C02/PC-04: migração: sem tema ou capa desligada → Claro; capa ligada da 3.1 → "Minha cor"; backup e duplicado mantêm', () => {
  assert.strictEqual(B.normalize(undefined).theme, 'claro');
  assert.strictEqual(B.normalize({ enabled: false, bg: '#1d2a6b', logo: '/img/ABCDEF/x' }).theme, 'claro');
  assert.strictEqual(B.publicView(B.normalize({ enabled: false, logo: '/img/ABCDEF/x' }), 'player'), null, 'sem logo no palco');
  const old31 = { enabled: true, bg: '#1D2A6B', textColor: '#FFFFFF', font: 'montserrat' };
  const n = B.normalize(old31);
  assert.deepStrictEqual([n.theme, n.bg, n.textColor, n.font], ['custom', '#1d2a6b', '#ffffff', 'montserrat']);
  const q = normalizeQuiz({ title: 'x', branding: { enabled: true, theme: 'oceano' } });
  assert.deepStrictEqual(duplicateQuiz(q).branding, q.branding);
  assert.deepStrictEqual(normalizeQuiz(roundTrip(q), q).branding, q.branding);
  // editor: capa desligada abre no Claro, sem logo, e "Voltar ao padrão" volta ao Claro
  const ed = read('editor.js');
  assert.match(ed, /if \(!b\.enabled\) \{[\s\S]{0,400}?Object\.assign\(b, Branding\.DEFAULTS\);\s*\}/); // exibe o Claro (a marca guardada fica: M1)
  assert.match(ed, /Object\.assign\(b, Branding\.DEFAULTS\); \/\/ tema Claro/);
});

test('C02: editor com radiogroup de 5 temas (setas, aria-checked, ✓) e sem o texto "branco e preto" nem o interruptor', () => {
  const html = read('editor.html'), ed = read('editor.js');
  assert.match(html, /Tema <span[^>]*>· vale para o telão e o celular, do começo ao fim<\/span>/);
  assert.match(html, /id="bThemes" class="themes" role="radiogroup"/);
  assert.match(ed, /role="radio" aria-checked="\$\{on\}"/);
  assert.match(ed, /ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1/);
  assert.match(ed, /theme-ck" aria-hidden="true">\$\{on \? '✓' : ''\}/);
  assert.doesNotMatch(html, /branco e preto/);
  assert.doesNotMatch(html, /id="bEnabled"/);
  assert.doesNotMatch(ed, /#bEnabled/);
});

// ---------- (b) C01: bloqueio de contraste
const low = { enabled: true, theme: 'custom', bg: '#ffffff', textColor: '#777777' }; // 4,48:1

test('C01 (b): contraste < 4,5:1 é pendência no servidor (validateForLive) com a mensagem da história', () => {
  const q = makeQuiz({}, { branding: low });
  const errs = validateForLive(q);
  assert.deepStrictEqual(errs, ['Aparência: o texto tem contraste de 4,4:1 com o fundo. O mínimo é 4,5:1.']);
  assert.deepStrictEqual(validateForLive(makeQuiz({}, { branding: { ...low, textColor: '#000000' } })), []);
  // temas prontos e quiz sem tema nunca bloqueiam
  for (const theme of ['claro', 'noite', 'oceano', 'quizhiro']) assert.deepStrictEqual(validateForLive(makeQuiz({}, { branding: { enabled: true, theme } })), [], theme);
  assert.deepStrictEqual(validateForLive(makeQuiz({}, { branding: { ...low, enabled: false } })), []);
  // imagem escura no telão, fundo branco no celular, texto branco: diz onde está o problema; nenhuma cor única resolve
  const img = { enabled: true, theme: 'custom', bg: '#ffffff', textColor: '#ffffff', bgImage: '/img/ABCDEF/x', bgImageLum: 0.02 };
  assert.match(B.contrastError(B.normalize(img)), /^Aparência: no celular, que usa a cor de fundo, o texto tem 1,0:1\. Troque a cor de fundo ou a cor do texto\.$/);
  assert.strictEqual(B.fixText(B.normalize(img)), null, '"Usar cor sugerida" não aparece');
  // "Usar cor sugerida": branco ou preto, o que resolve telão e celular
  assert.strictEqual(B.fixText(B.normalize(low)), '#000000');
  assert.strictEqual(B.contrastError(B.normalize({ ...low, textColor: B.fixText(B.normalize(low)) })), null);
});

test('C01 (b): o navegador (common.js validateQuiz) usa a mesma pendência e bloqueia "Abrir sala" e "Iniciar sessão"', () => {
  const ctx = { window: {}, localStorage: { getItem: () => null }, document: { addEventListener() {} }, location: {}, console };
  vm.createContext(ctx);
  for (const f of ['contrast.js', 'branding.js']) vm.runInContext(read(f), ctx);
  vm.runInContext(read('common.js') + '\n;this.__t = { validateQuiz, withBranding };', ctx);
  const quiz = roundTrip(makeQuiz({}, { branding: low }));
  const errs = [...ctx.__t.validateQuiz(quiz)];
  assert.deepStrictEqual(errs, validateForLive(makeQuiz({}, { branding: low })));
  assert.deepStrictEqual([...ctx.__t.validateQuiz({ ...quiz, branding: { ...low, textColor: '#000000' } })], []);
  // editor: botão e pendência âmbar; cartão do /admin: "⚠ Incompleto" e "Abrir sala" desabilitado (já vêm de validateQuiz)
  assert.match(read('editor.js'), /id="bFixInk"[^>]*>Usar cor sugerida<\/button>/);
  assert.match(read('editor.js'), /\$\('#startBtn'\)\.disabled = !!errors\.length;/);
  assert.match(read('admin.html'), /data-act="start" \$\{errors\.length \? 'disabled/);
  // a regra antiga "orienta, nunca impede" saiu do código
  for (const f of ['branding.js', 'editor.js']) assert.doesNotMatch(read(f), /nunca impede/, f);
});

test('C01 (b)/PC-10: restauração de uma cópia com contraste < 4,5:1 não passa pelo bloqueio', () => {
  const s = new SessionManager(fakeIo()).create(makeQuiz({}, { branding: low })); // sala aberta antes (sem validar)
  join(s, 'Ana');
  const { session: r, restored } = new SessionManager(fakeIo()).restore(roundTrip(s.snapshot()));
  assert.strictEqual(restored, true);
  assert.strictEqual(r.brandHost.textColor, '#777777');
});

// ---------- (c) C03: padrão ligado em todos os caminhos
test('C03 (c): "Mostrar pergunta e alternativas no celular" ligada em quiz novo, antigo, planilha, backup e duplicado', () => {
  assert.strictEqual(normalizeQuiz({ title: 'antigo', settings: { speedScoring: true } }).settings.showQuestionOnPhone, true);
  assert.strictEqual(normalizeQuiz({ title: 'x' }).settings.showQuestionOnPhone, true);
  assert.strictEqual(normalizeQuiz({ title: 'x', settings: { showQuestionOnPhone: 'não' } }).settings.showQuestionOnPhone, true);
  const off = normalizeQuiz({ title: 'x', settings: { showQuestionOnPhone: false } });
  assert.strictEqual(off.settings.showQuestionOnPhone, false, 'só fica desligada se o apresentador desligar');
  assert.strictEqual(duplicateQuiz(off).settings.showQuestionOnPhone, false);
  // cópia de segurança da 4.1 (sem o campo) restaura ligada; a da 4.2 mantém a escolha
  const s = newSession();
  const snap = roundTrip(s.snapshot());
  delete snap.quiz.settings.showQuestionOnPhone;
  assert.strictEqual(sanitizeSnapshot(snap).quiz.settings.showQuestionOnPhone, true);
  const s2 = newSession({ showQuestionOnPhone: false });
  assert.strictEqual(sanitizeSnapshot(roundTrip(s2.snapshot())).quiz.settings.showQuestionOnPhone, false);
  // navegador: QuizStore.create, quiz antigo aberto (withBranding) e a linha da planilha
  const ctx = { window: {}, localStorage: { getItem: () => null }, document: { addEventListener() {} }, location: {}, console };
  vm.createContext(ctx);
  for (const f of ['contrast.js', 'branding.js']) vm.runInContext(read(f), ctx);
  vm.runInContext(read('common.js') + '\n;this.__t = { QuizStore, withBranding };', ctx);
  assert.strictEqual(ctx.__t.QuizStore.create({ title: 'planilha', questions: [] }).settings.showQuestionOnPhone, true);
  assert.strictEqual(ctx.__t.withBranding({ settings: { speedScoring: true } }).settings.showQuestionOnPhone, true);
  assert.strictEqual(ctx.__t.withBranding({ settings: { showQuestionOnPhone: false } }).settings.showQuestionOnPhone, false);
  const html = read('editor.html');
  assert.match(html, /data-s="showPersonalScore"[\s\S]*data-s="showQuestionOnPhone"[\s\S]*Recomendado\. Ajuda quem está longe do telão ou tem baixa visão\./);
  assert.match(read('sheet.js'), /\['Mostrar pergunta no celular', 'Sim', 'Sim ou Não'\]/);
});

// ---------- (d) C03 desligada: payload sem textos
test('C03 (d): desligada, o celular não recebe texto, imagem nem texto das alternativas em nenhuma fase; telão e controle sim', () => {
  const s = newSession({ showQuestionOnPhone: false }, { questions: [Q('q1', 'Pergunta secreta', { image: 'data:image/png;base64,iVBORw0KGgo=' }), Q('q2', 'Outra secreta')] });
  const ana = join(s, 'Ana');
  const check = label => {
    const v = view(s, 'Ana'), txt = JSON.stringify(v);
    assert.ok(!/secreta|certa|errada|outra/.test(txt), `${label}: ${txt.slice(0, 200)}`);
    assert.ok(!txt.includes('/img/'), `${label}: sem imagem da pergunta`);
    if (v.question) {
      assert.strictEqual(v.question.lettersOnly, true);
      assert.deepStrictEqual(v.question.options.map(o => Object.keys(o)), [['id'], ['id'], ['id']]);
      assert.ok(!('text' in v.question) && !('image' in v.question));
    }
  };
  check('sala');
  s.action('next'); check('pergunta');
  assert.match(JSON.stringify(s.hostView().question), /Pergunta secreta/);
  assert.match(JSON.stringify(s.displayView().question), /Pergunta secreta/);
  assert.match(s.displayView().question.image, /^\/img\//);
  s.answer(ana, ['q1a']); check('respondida');
  s.action('pause'); check('pausa'); s.action('resume');
  s.action('closeQuestion'); check('resultado');
  s.action('next'); check('classificação');
  s.action('next'); check('pergunta 2');
  s.action('end'); check('fim');
});

test('C03: ligada (padrão), o celular recebe pergunta, imagem e alternativas com texto, como na 4.1', () => {
  const s = newSession();
  join(s, 'Ana');
  s.action('next');
  const q = view(s, 'Ana').question;
  assert.strictEqual(q.text, 'Pergunta um');
  assert.deepStrictEqual(q.options.map(o => o.text), ['Pergunta um certa', 'Pergunta um errada', 'Pergunta um outra']);
  assert.ok(!('lettersOnly' in q));
  end(s);
});

// ---------- (e) C05: sem lista, só dados pessoais
function playRound(s, answers) { // answers: { nome: 'a'|'b'|null } para a pergunta atual
  for (const [name, letter] of Object.entries(answers)) {
    if (!letter) continue;
    const p = pOf(s, name), q = s.question;
    const sock = { id: [...p.sockets][0], data: { pid: p.id } };
    assert.deepStrictEqual(s.answer(sock, [q.id + letter]), { ok: true }, name);
  }
  s.action('closeQuestion');
}

test('C05 (e): nenhuma fase leva leaderboard nem nome/pontos de outra pessoa ao celular, com ranking "Todos"', () => {
  const s = newSession({ rankingSize: 0 });
  ['Ana', 'Bia', 'Caio'].forEach(n => join(s, n));
  const leaks = label => {
    const v = view(s, 'Ana'), txt = JSON.stringify(v);
    assert.ok(!('leaderboard' in v), `${label}: leaderboard`);
    assert.ok(!/Bia|Caio/.test(txt), `${label}: nome de outra pessoa`);
    assert.ok(!/"token"|liveCounts|participants|fullRanking|counts/.test(txt), `${label}: ${txt.slice(0, 160)}`);
  };
  leaks('sala');
  s.action('next'); leaks('pergunta');
  playRound(s, { Ana: 'a', Bia: 'b', Caio: 'a' }); leaks('resultado');
  s.action('next'); assert.strictEqual(s.phase, 'leaderboard'); leaks('classificação');
  s.action('end'); leaks('fim');
  // telão e controle continuam com o Top N e a lista completa (4.1)
  assert.strictEqual(s.displayView().leaderboard.length, 3);
  assert.strictEqual(s.hostView().fullRanking.length, 3);
});

test('C05 (e): posição, total, variação (DC-05) e distância para o próximo lugar, com empates', () => {
  const s = newSession({ rankingMode: 'during' });
  ['Ana', 'Bia', 'Caio', 'Davi'].forEach(n => join(s, n));
  s.action('next');
  playRound(s, { Ana: null, Bia: 'a', Caio: 'a', Davi: 'b' }); // Bia e Caio 1000; Ana e Davi 0
  s.action('next');
  let a = view(s, 'Ana').me, b = view(s, 'Bia').me;
  assert.deepStrictEqual(b, { name: 'Bia', score: 1000, rank: 1, of: 4, tied: true }, 'empatada na liderança, primeira classificação sem variação');
  assert.deepStrictEqual(a, { name: 'Ana', score: 0, rank: 3, of: 4, tied: true, next: { rank: 1, gap: 1000 } });
  s.action('next');
  playRound(s, { Ana: 'a', Bia: 'b', Caio: 'a', Davi: 'b' }); // Caio 2000; Ana 1000, Bia 1000; Davi 0
  assert.strictEqual(s.phase, 'reveal');
  assert.ok(!('prevRank' in view(s, 'Ana').me), 'variação só na classificação');
  s.action('next');
  assert.strictEqual(s.phase, 'leaderboard');
  const c = view(s, 'Caio').me; a = view(s, 'Ana').me; const d = view(s, 'Davi').me;
  assert.deepStrictEqual(c, { name: 'Caio', score: 2000, rank: 1, of: 4, prevRank: 1 });  // = manteve
  assert.deepStrictEqual(a, { name: 'Ana', score: 1000, rank: 2, of: 4, tied: true, prevRank: 3, next: { rank: 1, gap: 1000 } }); // ▲ 1
  assert.deepStrictEqual(d, { name: 'Davi', score: 0, rank: 4, of: 4, prevRank: 3, next: { rank: 2, gap: 1000 } }); // ▼ 1
  // estado repetido (reconexão) na mesma classificação não muda a base
  assert.deepStrictEqual(view(s, 'Ana').me, a);
  // quem entra depois da classificação não tem variação
  s.action('next');
  join(s, 'Eva');
  playRound(s, { Eva: 'a' });
  // última pergunta: vai direto ao fim (sem classificação) e o fim não mostra variação
  s.action('next');
  assert.strictEqual(s.phase, 'ended');
  const e = view(s, 'Eva').me;
  assert.ok(!('prevRank' in e));
  assert.strictEqual(e.rank, 2); // Caio 2000; Ana, Bia e Eva 1000 (empatados em 2º); Davi 0
  assert.strictEqual(e.tied, true);
});

test('C05: textos de variação e distância no celular (play-ui.js) seguem a tabela da história', () => {
  const ctx = { console, document: { getElementById: () => null }, esc: x => String(x), LETTERS: 'ABCDEF', Branding: B, performance: { now: () => 0 },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0 };
  vm.createContext(ctx);
  vm.runInContext(read('play-ui.js') + '\n;this.__ui = createPlayUI;', ctx);
  let root = { innerHTML: '', querySelectorAll: () => [] };
  const ui = ctx.__ui(root, { onAnswer: () => {}, brandTarget: null, announcer: null });
  const show = me => { ui.render({ phase: 'leaderboard', quiz: { title: 'Q', branding: null }, me: { name: 'Ana', ...me }, question: null }); return root.innerHTML.replace(/\s+/g, ' '); };
  assert.match(show({ rank: 4, of: 38, score: 2940, prevRank: 6, next: { rank: 3, gap: 110 } }), /Sua posição.*4º.*de 38 participantes.*▲ subiu 2 posições.*2\.940 pontos.*Faltam 110 pts para o 3º lugar\./);
  assert.match(show({ rank: 4, of: 38, prevRank: 3 }), /▼ caiu 1 posição</);
  assert.match(show({ rank: 4, of: 38, prevRank: 4 }), /= manteve a posição/);
  assert.doesNotMatch(show({ rank: 4, of: 38 }), /subiu|caiu|manteve/);
  assert.match(show({ rank: 1, of: 38, score: 10 }), /Você está na liderança!/);
  assert.match(show({ rank: 1, of: 38, tied: true }), /Você divide a liderança\./);
  assert.match(show({ rank: 4, of: 38, tied: true, score: 2940, next: { rank: 3, gap: 110 } }), /4º \(empatado\) · Faltam 110 pts para o 3º lugar\./);
  // DC-06: sem pontos, sem "Faltam"
  const noPts = show({ rank: 4, of: 38, prevRank: 6 });
  assert.doesNotMatch(noPts, /pontos|Faltam/);
  assert.doesNotMatch(read('play-ui.js'), /lbList|v\.leaderboard/);
});

test('C05/DC-06: com "Mostrar pontuação individual" desligada, o celular mostra posição sem pontos e o estado não leva pontos', () => {
  const s = newSession({ showPersonalScore: false });
  ['Ana', 'Bia'].forEach(n => join(s, n));
  s.action('next');
  playRound(s, { Ana: 'a', Bia: 'b' });
  const r = view(s, 'Ana');
  assert.strictEqual(r.result.points, null);
  s.action('next');
  const me = view(s, 'Bia').me;
  assert.deepStrictEqual(me, { name: 'Bia', rank: 2, of: 2 });
  s.action('end');
  assert.ok(!('score' in view(s, 'Ana').me) && !('next' in view(s, 'Bia').me));
});

test('C05: regra "Exibir classificação": "Somente no final" só no fim; "Nunca" nunca (só os pontos)', () => {
  const e = newSession({ rankingMode: 'end' });
  join(e, 'Ana'); e.action('next'); playRound(e, { Ana: 'a' });
  assert.ok(!('rank' in view(e, 'Ana').me));
  e.action('end');
  assert.strictEqual(view(e, 'Ana').me.rank, 1);
  const n = newSession({ rankingMode: 'never' });
  join(n, 'Ana'); n.action('next'); playRound(n, { Ana: 'a' }); n.action('end');
  const me = view(n, 'Ana').me;
  assert.ok(!('rank' in me));
  assert.strictEqual(me.score, 1000);
});

test('C05: a posição anterior vai na cópia de segurança; cópia da 4.1 (sem o campo) restaura sem erro e sem variação', () => {
  const s = newSession();
  ['Ana', 'Bia'].forEach(n => join(s, n));
  s.action('next'); playRound(s, { Ana: 'a', Bia: 'b' }); s.action('next'); // classificação 1: Ana 1º, Bia 2º
  s.action('next'); playRound(s, { Ana: 'b', Bia: 'a' });                  // empate: os dois em 1º
  const snap = roundTrip(s.snapshot());
  assert.deepStrictEqual(snap.participants.map(p => p.shownRank), [1, 2]);
  const { session: r } = new SessionManager(fakeIo()).restore(snap);
  r.action('next');
  assert.strictEqual(r.phase, 'leaderboard');
  assert.strictEqual(view(r, 'Bia').me.prevRank, 2, 'variação certa depois do reinício (▲ subiu 1)');
  const old = roundTrip(s.snapshot());
  old.participants.forEach(p => { delete p.shownRank; delete p.prevRank; });
  old.code = 'ZZZZZZ'; old.sessionId = 'outra41';
  const { session: r41 } = new SessionManager(fakeIo()).restore(old);
  r41.action('next');
  assert.strictEqual(r41.phase, 'leaderboard');
  assert.ok(!('prevRank' in view(r41, 'Bia').me));
  assert.strictEqual(view(r41, 'Bia').me.rank, 1);
  // valores inválidos na cópia são descartados
  const bad = roundTrip(s.snapshot()); bad.participants[0].shownRank = 'x'; bad.participants[1].prevRank = -3;
  assert.deepStrictEqual(sanitizeSnapshot(bad).participants.map(p => [p.shownRank, p.prevRank]), [[null, null], [2, null]]);
  end(s); end(r); end(r41);
});

test('C05: o ranking é calculado uma vez por envio (pushAll), não uma vez por participante', () => {
  const s = newSession();
  for (let i = 0; i < 30; i++) { const sock = fakeSocket(); s.join(sock, { name: 'P' + i }); }
  s.action('next'); s.action('closeQuestion'); s.action('next');
  assert.strictEqual(s.phase, 'leaderboard');
  let calls = 0; const orig = s.ranking.bind(s);
  s.ranking = () => { calls++; return orig(); };
  s.pushAll();
  assert.strictEqual(calls, 1);
  end(s);
});

// ---------- C06: resumo final
test('C06/DC-08: resumo final com acertos só com "Mostrar a resposta correta" ligada', () => {
  const s = newSession();
  ['Ana', 'Bia'].forEach(n => join(s, n));
  s.action('next'); playRound(s, { Ana: 'a', Bia: 'b' });
  s.action('end');
  assert.deepStrictEqual(view(s, 'Ana').me, { name: 'Ana', score: 1000, rank: 1, of: 2, correct: 1, played: 1 });
  const h = newSession({ showCorrectAnswer: false });
  join(h, 'Ana'); h.action('next'); playRound(h, { Ana: 'a' }); h.action('end');
  const me = view(h, 'Ana').me;
  assert.ok(!('correct' in me) && !('played' in me));
  const ui = read('play-ui.js');
  assert.match(ui, /Olhe para o telão! <span aria-hidden="true">👀<\/span>/);
  assert.match(ui, /Você ficou em \$\{me\.rank\}º!/);
  assert.match(ui, /\$\{me\.correct\} de \$\{me\.played\} acertos/);
});

// ---------- (f) segurança do payload
test('C08 (f): celular nunca recebe gabarito antes da revelação; com a regra desligada, nem na revelação', () => {
  for (const show of [true, false]) {
    const s = newSession({ showCorrectAnswer: show });
    const ana = join(s, 'Ana');
    const noAnswerKey = (v, label) => {
      const txt = JSON.stringify(v);
      assert.ok(!/"correct"\s*:\s*true|"correct":false/.test(txt.replace(/"result":\{[^}]*\}/, '')), `${label}: "correct" fora do resultado`);
      if (v.question) assert.ok(v.question.options.every(o => !('correct' in o)), label);
    };
    s.action('next');
    let v = view(s, 'Ana');
    noAnswerKey(v, 'pergunta');
    assert.ok(!v.reveal && !('correctIds' in (v.question || {})), 'sem correctIds na pergunta');
    s.answer(ana, ['q1b']);
    v = view(s, 'Ana'); noAnswerKey(v, 'respondida'); assert.ok(!v.reveal);
    s.action('pause'); noAnswerKey(view(s, 'Ana'), 'pausa'); s.action('resume');
    s.action('closeQuestion');
    v = view(s, 'Ana');
    assert.deepStrictEqual(Object.keys(v.reveal), ['correctIds'], 'o celular não recebe contagem de votos');
    if (show) { assert.deepStrictEqual(v.reveal.correctIds, ['q1a']); assert.strictEqual(v.result.correct, false); }
    else { assert.strictEqual(v.reveal.correctIds, null); assert.strictEqual(v.result.correct, null); }
    // telão continua sem gabarito e sem votos parciais durante a pergunta (T02 da 4.1)
    s.action('next'); if (s.phase === 'leaderboard') s.action('next');
    assert.strictEqual(s.phase, 'question');
    const d = s.displayView();
    assert.ok(!('correctIds' in d.question) && !('liveCounts' in d) && d.reveal === null);
    end(s);
  }
});

// ---------- (g) C07: logo do produto só na tela de código
test('C07 (g): o wordmark do produto só aparece em screenCode; nada da marca dentro do quiz no celular', () => {
  const play = read('play.html'), ui = read('play-ui.js');
  assert.strictEqual((play.match(/class="wm"/g) || []).length, 1);
  const codeFn = play.slice(play.indexOf('function screenCode'), play.indexOf('async function screenName'));
  assert.match(codeFn, /class="logo pv-brand"><span class="sr-only">Hiroka Eventos<\/span><span class="wm" aria-hidden="true">/);
  // fora da tela de código, a marca só aparece nas telas de evento (renderEvent, cabeçalho do Hirozilla), nunca dentro do quiz
  const outside = play.replace(codeFn, '').replace(/function renderEvent[\s\S]*?\n\}/, '');
  assert.doesNotMatch(outside, /logo-mark|KaHiro|class="wm/);
  assert.doesNotMatch(ui, /logo-mark|KaHiro|Hirozilla|Hiroka|class="wm/);
  assert.match(play, /<title>Participar do quiz<\/title>/);
  // o tema pronto "KaHiro" é só paleta: nenhum código especial no palco
  for (const f of ['play-ui.js', 'play.css']) assert.doesNotMatch(read(f), /quizhiro/i, f);
  assert.doesNotMatch(read('host.js'), /'quizhiro'|theme === /, 'nenhum caso especial de tema no telão');
});

// ---------- C04: acessibilidade no celular (marcação)
test('C04: região aria-live fora do #root, nomes "Alternativa C, 8", aria-pressed, timer fora da árvore, anúncios', () => {
  const play = read('play.html'), ui = read('play-ui.js'), css = read('play.css');
  assert.match(play, /<div class="pv" id="root"><\/div>[\s\S]*<div id="pvAnnounce" class="sr-only" role="status" aria-live="polite"/);
  assert.match(ui, /`Alternativa \$\{LETTERS\[j\]\}\$\{letters \? '' : `, \$\{o\.text\}`\}`/);
  assert.match(ui, /aria-pressed="\$\{isSel\}" aria-label="\$\{esc\(name\)\}"/);
  assert.match(ui, /'Selecione todas as corretas'/);
  assert.match(ui, /class="timer" id="pvTimer" aria-hidden="true"/);
  assert.match(ui, /say\(`\$\{mark\} segundos`\)/);
  assert.match(ui, /Quiz pausado\. Aguarde o apresentador\./);
  assert.match(ui, /say\('Quiz retomado'\)/);
  assert.match(ui, /Leia a pergunta no telão\./);
  // movimento reduzido também no aumento da selecionada; alternativas ≥ 64 px; letras-só ≥ 64 px
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[^\n]*\.pv-opt\.sel \{ transform: none; \}/);
  assert.match(css, /\.pv-opt \{[^}]*min-height: 64px;/);
  assert.match(css, /\.pv-opts\.letters \.pv-opt \{[^}]*min-height: 88px;/);
});

test('C04: o anúncio da pergunta sai uma vez (estados repetidos não repetem) e o timer só aos 10 s e 5 s', () => {
  const said = [];
  const announcer = { set textContent(v) { if (v) said.push(v); }, get textContent() { return ''; } };
  const ctx = { console, document: { getElementById: () => null }, esc: x => String(x), LETTERS: 'ABCDEF', Branding: B, performance: { now: () => 0 },
    setTimeout: fn => fn(), setInterval: () => 0, clearInterval: () => {}, navigator: {} };
  vm.createContext(ctx);
  vm.runInContext(read('play-ui.js') + '\n;this.__ui = createPlayUI;', ctx);
  const root = { innerHTML: '', querySelectorAll: () => [] };
  const ui = ctx.__ui(root, { onAnswer: () => {}, brandTarget: null, announcer });
  const st = (extra = {}) => ({ phase: 'question', paused: false, quiz: { title: 'Q', branding: null }, me: { name: 'Ana' },
    question: { index: 2, total: 10, text: 'Em quantos países a Atlas tem escritório?', multiple: false, timeLimit: 20, remainingMs: 15000, options: [{ id: 'a', text: '8' }] }, ...extra });
  ui.render(st()); ui.render(st()); ui.render(st());
  assert.deepStrictEqual(said, ['Pergunta 3 de 10. Em quantos países a Atlas tem escritório?']);
  ui.render(st({ paused: true })); ui.render(st({ paused: true })); ui.render(st());
  assert.deepStrictEqual(said.slice(1), ['Quiz pausado. Aguarde o apresentador.', 'Quiz retomado']);
  assert.match(root.innerHTML, /aria-label="Alternativa A, 8"/);
  const lq = st().question; delete lq.text; lq.lettersOnly = true; lq.index = 3; lq.options = [{ id: 'a' }];
  ui.render(st({ question: lq }));
  assert.strictEqual(said[3], 'Pergunta 4 de 10. Leia a pergunta no telão.');
  assert.match(root.innerHTML, /aria-label="Alternativa A"/);
  assert.match(root.innerHTML, /Leia a pergunta no telão/);
  ui.render({ phase: 'reveal', quiz: { title: 'Q', branding: null }, me: { name: 'Ana' }, question: lq, myAnswer: ['a'], reveal: { correctIds: ['a'] }, result: { answered: true, correct: true, points: 870 } });
  assert.strictEqual(said[4], 'Resposta correta! +870 pontos');
  assert.match(root.innerHTML, /Olhe para o telão…/);
});

// ---------- C01: tema no telão e no celular em todas as fases (marcação)
test('C01: telão e celular aplicam o tema em todas as fases; logo do cliente no telão só na sala de espera e no fim', () => {
  const host = read('host.js'), ui = read('play-ui.js'), play = read('play.html');
  assert.match(host, /branded = Branding\.activeFor\(brand, S\.phase\)/);
  assert.match(host, /\$\{branded \? Branding\.logoHtml\(brand, 'lobby-logo'\) : ''\}/);
  assert.match(host, /\$\{branded \? Branding\.logoHtml\(brand, 'end-logo'\) : ''\}/);
  assert.strictEqual((host.match(/Branding\.logoHtml/g) || []).length, 2, 'logo só na sala de espera e no encerramento do telão');
  assert.match(ui, /Branding\.apply\(brandTarget, on \? b : null, \{ image: false \}\)/);
  // mensagens (removido, encerrado, reconectando) no tema do quiz
  assert.match(play, /function message\(emoji, title, sub\) \{\s*Branding\.apply\(document\.body, brandNow, \{ image: false \}\);/);
  // escala do texto só na sala de espera do telão (PC-05)
  assert.match(read('host.html'), /\.lobby \{ --s: var\(--fit-s, var\(--brand-scale, 1\)\); \}/);
  assert.doesNotMatch(read('play.css'), /brand-scale/);
});

// ---------- correções do QA 4.2 (docs/qa-v4.2.md)
test('QA 4.2 M1: quiz com a capa desligada guarda logo, cores, fonte, escala e imagem ao salvar no editor (PD-13)', () => {
  const img = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==';
  const old = B.normalize({ enabled: false, bg: '#1d2a6b', textColor: '#ffffff', logo: img, font: 'montserrat', scale: 150, bgImage: img, bgImageLum: 0.3, overlay: 20 });
  const kept = B.keptWhenOff(old);
  assert.ok(kept && kept !== old);
  for (const k of ['logo', 'bg', 'textColor', 'font', 'scale', 'bgImage', 'overlay']) assert.strictEqual(kept[k], old[k], k);
  // o que se salva continua sendo a marca guardada (e volta igual ao abrir de novo)
  const again = B.normalize(roundTrip(kept));
  assert.deepStrictEqual([again.enabled, again.logo, again.bg, again.font, again.scale, again.bgImage], [false, img, '#1d2a6b', 'montserrat', 150, img]);
  assert.strictEqual(B.keptWhenOff(B.normalize({ title: 'x' }.branding)), null, 'quiz sem marca: nada a guardar');
  assert.strictEqual(B.keptWhenOff(B.normalize({ enabled: true, theme: 'noite' })), null, 'tema ligado: nada escondido');
  // editor: mostra o Claro, mas salva a marca guardada até alguém escolher algo na Aparência ou "Voltar ao padrão"
  const ed = read('editor.js');
  assert.match(ed, /keptBranding = Branding\.keptWhenOff\(b\);/);
  assert.match(ed, /const quizToStore = \(\) => \(keptBranding && quiz\.branding && quiz\.branding\.enabled !== true \? \{ \.\.\.quiz, branding: keptBranding \} : quiz\);/);
  assert.match(ed, /const data = quizToStore\(\);\s*const ok = QuizStore\.save\(data, true\);/);
  assert.match(ed, /const touch = \(\) => \{ b\.enabled = true; keptBranding = null; \};/);
  assert.match(ed, /lastCustom = null; keptBranding = null;/);
});

test('QA 4.2 M2: em "Minha cor" no limite, o texto sobre pílulas, mensagens, chips e caixas neutras fica ≥ 4,5:1', () => {
  const cases = [['#767676', '#ffffff'], ['#757575', '#000000'], ['#d14b00', '#000000'], ['#949494', '#000000'], ['#6f6f6f', '#ffffff'],
    ...Object.values(B.THEMES).map(t => [t.bg, t.textColor]), ...B.SUGGESTIONS.map(s => [s.bg, B.textOn(s.bg)])];
  for (const [bg, ink] of cases) {
    if (contrastRatio(ink, bg) < 4.5) continue; // esses a validação já bloqueia (C01)
    const surf = B.surfaceOf({ bg, textColor: ink });
    assert.match(surf, /^#[0-9a-f]{6}$/, 'superfície sólida');
    assert.ok(contrastRatio(ink, surf) >= 4.5, `${ink} sobre a superfície de ${bg}: ${contrastRatio(ink, surf).toFixed(2)}`);
  }
  // temas prontos mantêm o visual de antes (texto translúcido sobre o fundo)
  const n = B.THEMES.noite;
  assert.strictEqual(B.surfaceOf(n), '#' + require('./contrast').blend(n.textColor, B.SURFACE_ALPHA.light, n.bg).map(c => c.toString(16).padStart(2, '0')).join(''));
  assert.match(read('branding.js'), /setProperty\('--client-surface', surfaceOf\(\{ bg, textColor: ink \}\)\)/);
  assert.match(read('play.css'), /\.pv-result\.neutral \.pv-points \{ background: var\(--stage-bg\); \}/);
});

test('QA 4.2 M3: sem "Mostrar a resposta correta", a revelação não leva os pontos da pergunta nem o total atualizado', () => {
  const s = newSession({ showCorrectAnswer: false, showPersonalScore: true, rankingMode: 'during' });
  ['Ana', 'Bia'].forEach(n => join(s, n));
  s.action('next');
  playRound(s, { Ana: 'a', Bia: 'b' });
  for (const n of ['Ana', 'Bia']) {
    const v = view(s, n);
    assert.strictEqual(v.result.points, null, n);
    assert.strictEqual(v.result.correct, null, n);
    assert.strictEqual(v.me.score, 0, `${n}: total da última classificação mostrada`);
  }
  s.action('next'); // classificação: o total acumulado aparece (aceito pelo PM)
  assert.strictEqual(s.phase, 'leaderboard');
  assert.strictEqual(view(s, 'Ana').me.score, 1000);
  assert.strictEqual(view(s, 'Ana').result.points, null);
  s.action('next');
  playRound(s, { Ana: 'a', Bia: 'a' });
  assert.deepStrictEqual([view(s, 'Ana').me.score, view(s, 'Bia').me.score], [1000, 0], 'revelação: total congelado');
  // cópia de segurança leva o total mostrado; cópia da 4.1 (sem o campo) usa o total atual
  const snap = roundTrip(s.snapshot());
  assert.deepStrictEqual(sanitizeSnapshot(snap).participants.map(p => p.shownScore), [1000, 0]);
  snap.participants.forEach(p => { delete p.shownScore; });
  assert.deepStrictEqual(sanitizeSnapshot(snap).participants.map(p => p.shownScore), [2000, 1000]);
  end(s);
  assert.strictEqual(view(s, 'Ana').me.score, 2000, 'fim: total');
  // com a regra ligada, nada muda (4.1)
  const t = newSession({ showCorrectAnswer: true });
  join(t, 'Ana'); t.action('next'); playRound(t, { Ana: 'a' });
  assert.deepStrictEqual([view(t, 'Ana').result.points, view(t, 'Ana').me.score], [1000, 1000]);
});

function renderUi() {
  const ctx = { console, document: { getElementById: () => null }, esc: x => String(x), LETTERS: 'ABCDEF', Branding: B, performance: { now: () => 0 },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0, navigator: {} };
  vm.createContext(ctx);
  vm.runInContext(read('play-ui.js') + '\n;this.__ui = createPlayUI;', ctx);
  const root = { innerHTML: '', querySelectorAll: () => [] };
  const ui = ctx.__ui(root, { onAnswer: () => {}, brandTarget: null, announcer: null });
  return st => { ui.render({ quiz: { title: 'Q', branding: null }, me: { name: 'Ana' }, ...st }); return root.innerHTML.replace(/\s+/g, ' '); };
}

test('QA 4.2 B1/B2: letra sempre visível, "Sua escolha" sem ✓; "Sua resposta" só quando errei; texto em linha própria', () => {
  const show = renderUi();
  const lq = { index: 0, total: 3, lettersOnly: true, multiple: false, timeLimit: 20, remainingMs: 1000, options: [{ id: 'a' }, { id: 'b' }] };
  // C03 desligada + resposta correta desligada: a minha alternativa com a letra e "Sua escolha", sem ✓
  let h = show({ phase: 'reveal', question: lq, myAnswer: ['b'], reveal: { correctIds: null }, result: { answered: true, correct: null, points: null } });
  assert.match(h, /class="l" aria-hidden="true">B<\/span>/);
  assert.match(h, /Sua escolha/);
  assert.doesNotMatch(h, /✓|\+\d|pontos/);
  assert.match(h, /aria-label="Alternativa B, sua escolha"/);
  // "Resposta registrada!" durante a pergunta: igual
  h = show({ phase: 'question', question: lq, myAnswer: ['a'] });
  assert.match(h, /class="l" aria-hidden="true">A<\/span>.*Sua escolha/);
  // pergunta interativa: a escolhida mantém a letra (o CSS não troca mais por ✓)
  assert.doesNotMatch(read('play.css'), /\.l::after|\.sel \.l span/);
  const q = { index: 0, total: 3, multiple: false, timeLimit: 20, remainingMs: 1000, text: 'P', options: [{ id: 'a', text: 'Certa' }, { id: 'b', text: 'Errada' }] };
  h = show({ phase: 'reveal', question: q, myAnswer: ['a'], reveal: { correctIds: ['a'] }, result: { answered: true, correct: true, points: 900 } });
  assert.match(h, /✓ Correta/);
  assert.doesNotMatch(h, /Sua resposta/, 'acertei: sem "Sua resposta"');
  h = show({ phase: 'reveal', question: q, myAnswer: ['b'], reveal: { correctIds: ['a'] }, result: { answered: true, correct: false, points: 0 } });
  assert.match(h, /aria-label="Alternativa B, Errada, sua resposta"/);
  assert.match(h, /<span class="t" aria-hidden="true">Errada<\/span>/);
  const css = read('play.css');
  assert.match(css, /\.pv-opt \.t \{ flex: 1 1 10rem; min-width: 0; \}/);
  assert.doesNotMatch(css, /overflow-wrap: anywhere/);
});

test('QA 4.2 B3: sobreposição de pausa agrupada no centro', () => {
  const show = renderUi();
  const h = show({ phase: 'question', paused: true, question: { index: 0, total: 1, multiple: false, timeLimit: 20, remainingMs: 1000, text: 'P', options: [{ id: 'a', text: 'x' }] } });
  assert.match(h, /<div class="overlay"><div class="overlay-box"><div class="overlay-icon" aria-hidden="true">⏸<\/div><div>Quiz pausado<\/div><div class="sub">Aguarde o apresentador<\/div><\/div><\/div>/);
  assert.match(read('play.css'), /\.overlay-box \{ display: grid; gap: \.4rem; justify-items: center; \}/);
});
