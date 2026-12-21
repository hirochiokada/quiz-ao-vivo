'use strict';
// 4.3.0 "Editor em 4 abas": abas com status (E01), barra fixa e salvamento automático (E02), Regras (E05), Perguntas em
// duas colunas (E03), Aparência em abas internas com prévia fixa (E04), responsivo (E06) e regressão/versão (E08).
// Só interface: nenhum formato de dados nem rota mudou.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { contrastRatio } = require('./contrast');
const { normalizeQuiz, validateForLive } = require('./quiz');

const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const html = read('editor.html'), ed = read('editor.js'), appCss = read('app.css');
const token = name => { const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(appCss); assert.ok(m, name); return m[1]; };
const roundTrip = v => JSON.parse(JSON.stringify(v));

// common.js no navegador "de mentira" (mesmo padrão do v42.test.js)
const browser = () => {
  const ctx = { window: {}, localStorage: { getItem: () => null }, document: { addEventListener() {} }, location: {}, console };
  vm.createContext(ctx);
  for (const f of ['contrast.js', 'branding.js']) vm.runInContext(read(f), ctx);
  vm.runInContext(read('common.js') + '\n;this.__t = { validateQuiz, errorsByTab };', ctx);
  return ctx.__t;
};
const Q = (id, text, extra = {}) => ({ id, text, points: 1000, timeLimit: 20, image: null,
  options: [{ id: id + 'a', text: `${text} certa`, correct: true }, { id: id + 'b', text: `${text} errada` }], ...extra });

// ---------- E01
test('E01: 4 abas no padrão ARIA (tablist, tab com aria-controls, tabpanel com aria-labelledby), numeradas e com status', () => {
  assert.match(html, /<div id="edTabs" class="ed-tabs"><div class="inner" role="tablist" aria-label="Partes do quiz">/);
  const tabs = [...html.matchAll(/<button type="button" role="tab" id="tab-(\w+)" aria-controls="panel-(\w+)" aria-selected="false" tabindex="-1"><span class="tab-n" aria-hidden="true">(\d)<\/span> <span class="tab-name">([^<]+)<\/span> <span class="tab-st" id="st-(\w+)"><\/span><\/button>/g)];
  assert.deepStrictEqual(tabs.map(m => [m[1], m[3], m[4]]), [['info', '1', 'Informações'], ['questions', '2', 'Perguntas'], ['look', '3', 'Aparência'], ['rules', '4', 'Regras']]);
  for (const m of tabs) {
    assert.strictEqual(m[1], m[2]); assert.strictEqual(m[1], m[5]);
    assert.match(html, new RegExp(`<section id="panel-${m[1]}" role="tabpanel" aria-labelledby="tab-${m[1]}" tabindex="0" hidden>`));
  }
});

test('E01: setas, Home e End movem foco e seleção; o painel só fica oculto (nada se perde ao trocar de aba)', () => {
  assert.match(ed, /const n = \{ ArrowRight: i \+ 1, ArrowLeft: i - 1, Home: 0, End: tabs\.length - 1 \}\[e\.key\];/);
  assert.match(ed, /select\(tabs\[\(n \+ tabs\.length\) % tabs\.length\], true\);/);
  assert.match(ed, /t\.setAttribute\('aria-selected', String\(on\)\);\s*t\.tabIndex = on \? 0 : -1;\s*document\.getElementById\(t\.getAttribute\('aria-controls'\)\)\.hidden = !on;/);
  // nenhum painel é recriado ao trocar de aba (os campos continuam no DOM)
  assert.doesNotMatch(ed, /panel-\w+'\)\.innerHTML/);
  // foco visível nas abas, com o anel do apresentador
  assert.match(appCss, /body\.presenter-area \.ed-tabs \[role="tab"\]:focus-visible, body\.presenter-area \.subtabs \[role="tab"\]:focus-visible \{ outline: 3px solid var\(--focus-ring\);/);
});

test('E01: quiz novo abre em Informações e quiz existente em Perguntas (ou na aba do endereço)', () => {
  assert.match(ed, /const isNew = !quiz\.questions\.some\(q => \(q\.text \|\| ''\)\.trim\(\) \|\| q\.image \|\| q\.options\.some\(o => \(o\.text \|\| ''\)\.trim\(\)\)\);/);
  assert.match(ed, /select\(\$\(`#tab-\$\{fromHash \|\| \(isNew \? 'info' : 'questions'\)\}`\)\);/);
  assert.match(ed, /const TAB_HASH = \{ info: 'informacoes', questions: 'perguntas', look: 'aparencia', rules: 'regras' \};/);
});

test('E01: cada pendência vai para a sua aba (título, perguntas, contraste); Regras nunca tem pendência', () => {
  const t = browser();
  const low = { enabled: true, theme: 'custom', bg: '#ffffff', textColor: '#777777' }; // 4,48:1
  const quiz = roundTrip(normalizeQuiz({ title: '', branding: low, questions: [Q('q1', 'Ok'), Q('q2', 'Sem certa', { options: [{ id: 'x', text: 'a' }, { id: 'y', text: '' }] }), Q('q3', 'Ok 3')] }));
  quiz.title = '';
  const errs = t.validateQuiz(quiz);
  assert.deepStrictEqual([...errs], validateForLive(quiz), 'mesmas pendências do servidor');
  const by = t.errorsByTab(errs);
  assert.deepStrictEqual({ info: by.info, questions: by.questions, look: by.look, rules: by.rules }, { info: 1, questions: 2, look: 1, rules: 0 });
  assert.deepStrictEqual([...by.incomplete], [1], 'só a pergunta 2 fica com o ponto âmbar');
  const none = t.errorsByTab(t.validateQuiz({ ...quiz, title: 'T', branding: { ...low, textColor: '#000000' }, questions: [Q('q1', 'Ok')] }));
  assert.deepStrictEqual({ info: none.info, questions: none.questions, look: none.look, rules: none.rules, n: none.incomplete.size }, { info: 0, questions: 0, look: 0, rules: 0, n: 0 });
  const empty = t.errorsByTab(t.validateQuiz({ ...quiz, title: 'T', branding: null, questions: [] }));
  assert.strictEqual(empty.questions, 1, '"Cadastre pelo menos uma pergunta" conta em Perguntas');
});

test('E01: status ✓ sem pendências e ⚠ âmbar com o número, com texto para leitor de tela; contraste AA', () => {
  assert.match(ed, /el\.className = 'tab-st ' \+ \(n \? 'warn' : 'ok'\);/);
  assert.match(ed, /`<span aria-hidden="true">⚠ \$\{n\}<\/span><span class="sr-only">, \$\{n\} pendência\$\{n > 1 \? 's' : ''\}<\/span>`/);
  assert.match(ed, /'<span aria-hidden="true">✓<\/span><span class="sr-only">, sem pendências<\/span>'/);
  assert.match(appCss, /\.tab-st\.warn \{ background: var\(--warning-soft\); color: var\(--warning-soft-ink\);/);
  assert.match(appCss, /\.tab-st\.ok \{ background: var\(--success-soft\); color: var\(--success-ink\); \}/);
  assert.ok(contrastRatio(token('--warning-soft-ink'), token('--warning-soft')) >= 4.5, 'âmbar');
  assert.ok(contrastRatio(token('--success-ink'), token('--success-soft')) >= 4.5, 'verde');
  // aba ativa na identidade vermelha da 4.0 (--color-primary = --qh-red na área do apresentador), ≥ 4,5:1 no branco
  assert.match(appCss, /\.ed-tabs \[role="tab"\]\[aria-selected="true"\], \.subtabs \[role="tab"\]\[aria-selected="true"\] \{ color: var\(--color-primary\); border-bottom-color: var\(--color-primary\); \}/);
  assert.ok(contrastRatio(token('--qh-red'), token('--surface')) >= 4.5);
  // o status é atualizado a cada alteração e a cada salvamento
  assert.match(ed, /updateTabStatus\(validateQuiz\(quiz\)\); \/\/ status das abas na hora/);
  assert.match(ed, /\$\('#startBtn'\)\.disabled = !!errors\.length;\s*updateTabStatus\(errors\);/);
});

// ---------- E02
test('E02: cabeçalho, abas e barra fixos; Salvar continua como reserva; Ctrl+S; "Salvo automaticamente às hh:mm"', () => {
  assert.match(appCss, /\.ed-tabs \{ position: sticky; top: var\(--ed-top, 0px\);/);
  assert.match(appCss, /\.savebar \{ position: sticky; bottom: 0;/);
  assert.match(appCss, /html:has\(#edTabs\) \{ scroll-padding-top: [^;]+; scroll-padding-bottom: 8rem; \}/, 'o foco não fica atrás das barras');
  assert.match(html, /<a id="previewBtn" class="btn" target="_blank">Pré-visualizar<\/a>\s*<button id="saveBtn">Salvar<\/button>\s*<button id="startBtn" class="primary">▶ Iniciar sessão<\/button>/);
  assert.match(ed, /if \(\(e\.ctrlKey \|\| e\.metaKey\) && e\.key === 's'\) \{ e\.preventDefault\(\); save\(\)\.catch/);
  assert.match(ed, /saveTimer = setTimeout\(\(\) => save\(\{ auto: true \}\)\.catch\(\(\) => \{\}\), 1200\);/);
  assert.match(ed, /setStatus\(auto \? `✓ Salvo automaticamente às \$\{hhmm\}` : `✓ Salvo às \$\{hhmm\}`\);/);
  // falha: a faixa de erro da 4.0 continua na barra, com "Tentar de novo"
  assert.match(ed, /if \(!ok\) \{ setStatus\('Não salvo: veja o aviso'\); showSaveError\(true\);/);
});

// ---------- E05
test('E05: aba Regras com todas as configurações do quiz (mesmos campos data-s, uma vez cada), agrupadas', () => {
  const rules = html.slice(html.indexOf('<section id="panel-rules"'), html.indexOf('</main>'));
  const keys = [...html.matchAll(/data-s="(\w+)"/g)].map(m => m[1]);
  assert.deepStrictEqual(keys.slice().sort(), ['rankingMode', 'rankingSize', 'showCorrectAnswer', 'showPersonalScore', 'showQuestionOnPhone', 'shuffleOptions', 'shuffleQuestions', 'speedScoring']);
  for (const k of keys) assert.ok(rules.includes(`data-s="${k}"`), `${k} na aba Regras`);
  const settings = normalizeQuiz({ title: 'x', questions: [] }).settings;
  for (const k of keys) assert.ok(k in settings, `${k} existe no formato atual`);
  assert.deepStrictEqual([...rules.matchAll(/<legend><span aria-hidden="true">[^<]+<\/span> ([^<]+)<\/legend>/g)].map(m => m[1]), ['Celular dos participantes', 'Classificação', 'Pontuação', 'Ordem']);
});

// ---------- E03
test('E03: lista de perguntas à esquerda, pergunta selecionada à direita; ponto âmbar e "incompleta" acessível', () => {
  assert.match(html, /<ol id="qList" class="q-list" aria-label="Lista de perguntas"><\/ol>/);
  assert.match(html, /<div id="questions" class="q-main"><\/div>/);
  assert.match(ed, /<span class="q-dot" aria-hidden="true"><\/span><span class="sr-only q-inc"><\/span>/);
  assert.match(ed, /\$\('\.q-inc', li\)\.textContent = bad \? ' \(incompleta\)' : '';/);
  assert.match(ed, /aria-current="true"/);
  assert.match(appCss, /\.q-item\.incomplete \.q-dot \{ display: inline-block; \}/);
  assert.match(appCss, /\.q-layout \{ display: grid; grid-template-columns: minmax\(220px, 300px\) minmax\(0, 1fr\);/);
});

test('E03: reordenar por arrasto, Alt+↑/↓ na lista ou ↑/↓ da pergunta; adicionar, duplicar e excluir mantêm uma seleção válida', () => {
  assert.match(ed, /if \(!b \|\| !e\.altKey \|\| \(e\.key !== 'ArrowUp' && e\.key !== 'ArrowDown'\)\) return;/);
  assert.match(ed, /\$\$\('#qList \.q-item'\)\.forEach\(li => enableDrag\(li, \$\('\.handle', li\)\)\);/);
  assert.match(ed, /case 'up': case 'down': \{\s*move\(idx, idx \+ \(b\.dataset\.a === 'up' \? -1 : 1\)\);/);
  assert.match(ed, /selectedId = \(quiz\.questions\[idx\] \|\| quiz\.questions\[idx - 1\] \|\| \{\}\)\.id \|\| null;/);
  assert.match(ed, /if \(!quiz\.questions\.some\(q => q\.id === selectedId\)\) selectedId = quiz\.questions\.length \? quiz\.questions\[0\]\.id : null;/);
  assert.match(ed, /Nenhuma pergunta ainda\.<br><button type="button" class="primary" data-a="addEmpty"[^>]*>\+ Adicionar pergunta<\/button>/);
  // excluir com confirmação e duplicar continuam
  assert.ok(ed.includes("'Excluir pergunta', true"));
  assert.match(ed, /data-a="dup" title="Duplicar pergunta"/);
});

// ---------- E04
test('E04: Aparência com temas no topo, abas internas Fundo · Logo · Texto e "Mais opções" recolhido', () => {
  const look = html.slice(html.indexOf('<section id="panel-look"'), html.indexOf('<section id="panel-rules"'));
  assert.ok(look.indexOf('id="bThemes"') < look.indexOf('id="bSubtabs"'), 'temas antes das abas internas');
  assert.match(look, /<div id="bSubtabs" class="subtabs" role="tablist" aria-label="Opções do tema">/);
  const sub = [...look.matchAll(/role="tab" id="stab-(\w+)" aria-controls="spanel-(\w+)"/g)].map(m => m[1]);
  assert.deepStrictEqual(sub, ['bg', 'logo', 'text']);
  const panel = id => look.slice(look.indexOf(`id="spanel-${id}"`), look.indexOf('</div>\n          <div role="tabpanel"', look.indexOf(`id="spanel-${id}"`) + 1));
  for (const f of ['bColor', 'bHex', 'bSwatches', 'bImg', 'bOverlay']) assert.ok(panel('bg').includes(`id="${f}"`), `Fundo: ${f}`);
  for (const f of ['bLogo', 'name="bPlate"']) assert.ok(panel('logo').includes(f.startsWith('name') ? f : `id="${f}"`), `Logo: ${f}`);
  const text = look.slice(look.indexOf('id="spanel-text"'), look.indexOf('id="bReset"'));
  for (const f of ['bInk', 'bInkHex', 'bFonts', 'bScale']) assert.ok(text.includes(`id="${f}"`), `Texto: ${f}`);
  assert.match(look, /id="stab-text"[^>]*>Texto <span class="tab-st" id="st-text"><\/span>/, 'Texto mostra ⚠ com contraste bloqueado');
  assert.match(ed, /tabStatus\(\$\('#st-text'\), by\.look\);/);
  assert.strictEqual((look.match(/<details class="brand-more"><summary>Mais opções<\/summary>/g) || []).length, 2, 'recolhido (sem open)');
  // "Usar cor sugerida" leva à aba Texto antes de pôr o foco no código da cor
  assert.match(ed, /if \(fix\) \{ setInk\(fix\); selectSub\(\$\('#stab-text'\)\); \$\('#bInkHex'\)\.focus\(\); \}/);
});

test('E04: prévia fixa à direita (telão + celular) com Sala de espera, Pergunta e Resultado, reaproveitando as miniaturas', () => {
  assert.match(html, /<aside class="look-preview" aria-label="Prévia ao vivo">/);
  assert.deepStrictEqual([...html.matchAll(/name="pvState" value="(\w+)"/g)].map(m => m[1]), ['lobby', 'question', 'result']);
  for (const id of ['miniTv', 'miniPhone', 'miniPhoneQ']) assert.match(html, new RegExp(`id="${id}" class="mini-`));
  assert.match(ed, /\$\('#pvPhone'\)\.hidden = state === 'question';\s*\$\('#pvPhoneQ'\)\.hidden = state !== 'question';/);
  assert.match(ed, /Branding\.apply\(tv, tvB\); Branding\.apply\(ph, phB, \{ image: false \}\); Branding\.apply\(pq, phB, \{ image: false \}\);/);
  assert.match(ed, /\$\$\('input\[name="pvState"\]'\)\.forEach\(r => r\.addEventListener\('change', drawPreviews\)\);/);
  assert.match(appCss, /\.look-preview \{ position: sticky;/);
  // o texto do quiz entra escapado na prévia
  assert.match(ed, /const qText = esc\(q1\.text \|\| 'Sua pergunta aparece aqui'\);/);
});

// ---------- E06
test('E06: em tela estreita tudo empilha sem rolagem horizontal; em 360 px a prévia fica em "Ver prévia" e as abas em 2 × 2', () => {
  assert.match(appCss, /@media \(max-width: 760px\) \{\s*\.q-layout, \.look-layout \{ grid-template-columns: minmax\(0, 1fr\); \}\s*\.q-side, \.look-preview \{ position: static; \}/);
  assert.match(html, /<details id="bPreview" class="card preview-box" open>\s*<summary>Ver prévia<\/summary>/);
  assert.match(appCss, /\.preview-box > summary \{ display: none; \}/, 'na tela larga a prévia fica sempre aberta');
  assert.match(ed, /const wide = matchMedia\('\(min-width: 761px\)'\);\s*const pv = \(\) => \{ \$\('#bPreview'\)\.open = wide\.matches; \};/);
  assert.match(appCss, /\.ed-tabs \.inner \{ display: grid; grid-template-columns: 1fr 1fr;/);
  assert.match(appCss, /html:has\(#edTabs\) \.topbar \{ position: static; \}/);
});

// ---------- E08
test('E08: nenhuma função do editor da 4.2 sumiu (todos os campos e botões continuam no HTML)', () => {
  const ids = ['saveStatus', 'title', 'description', 'cover', 'openingMessage', 'closingMessage', 'rankingMode', 'rankingSize', 'bThemes', 'bContrast',
    'bFields', 'bColor', 'bHex', 'bHexErr', 'bSwatches', 'bImg', 'bImgErr', 'bOverlay', 'bOverlayOut', 'bLogo', 'bLogoErr', 'bLogoMsg', 'bInk', 'bInkHex',
    'bInkErr', 'bInkHint', 'bFonts', 'bScale', 'bScaleOut', 'miniTv', 'miniPhone', 'miniPhoneQ', 'bReset', 'qCount', 'questions', 'addQ', 'saveError',
    'errorsBox', 'previewBtn', 'saveBtn', 'startBtn'];
  for (const id of ids) assert.strictEqual((html.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1, id);
  for (const k of ['title', 'description', 'openingMessage', 'closingMessage']) assert.match(html, new RegExp(`data-k="${k}"`));
  for (const v of ['auto', 'none', 'white']) assert.match(html, new RegExp(`name="bPlate" value="${v}"`));
});

test('E08: quizzes e backups da 3.x e 4.x continuam idênticos (sem mudança de formato) e versão 5.1.0', () => {
  const v31 = { id: 'a', title: 'Antigo 3.1', settings: { speedScoring: true }, branding: { enabled: true, bg: '#0b4fa8', logo: null },
    questions: [Q('q1', 'Um'), Q('q2', 'Dois')] };
  const v42 = normalizeQuiz({ title: 'Da 4.2', branding: { enabled: true, theme: 'night' }, settings: { showQuestionOnPhone: false }, questions: [Q('q1', 'Um')] });
  // updatedAt é sempre a hora da normalização: fica fora da comparação (antes falhava quando virava o milissegundo)
  const noTime = x => ({ ...x, updatedAt: null });
  for (const q of [normalizeQuiz(v31), v42]) assert.deepStrictEqual(noTime(normalizeQuiz(roundTrip(q), q)), noTime(q), q.title);
  // backup: o mesmo envelope do /admin (nada novo no editor)
  assert.match(read('admin.html'), /const data = \{ app: 'quiz-ao-vivo', version: 1, exportedAt: new Date\(\)\.toISOString\(\), quizzes: QuizStore\.list\(\) \};/);
  assert.match(ed, /const data = quizToStore\(\);\s*const ok = QuizStore\.save\(data, true\);/);
  assert.strictEqual(require('./package.json').version, '5.1.0');
  assert.match(read('README.md'), /## Editor de quiz \(4\.3\.0\)/);
});
