'use strict';
// Normalização e validação do quiz (H06: nenhuma correta pré-marcada).
const test = require('node:test');
const assert = require('node:assert');
const { normalizeQuiz, validateForLive, duplicateQuiz } = require('./quiz');

const blank = () => ({ title: 'Q', questions: [{ text: 'P', options: [{ text: 'A' }, { text: 'B' }, { text: 'C' }, { text: 'D' }] }] });

test('H06: a normalização não marca nenhuma alternativa como correta sozinha', () => {
  const q = normalizeQuiz(blank(), null);
  assert.deepStrictEqual(q.questions[0].options.map(o => o.correct), [false, false, false, false]);
  assert.deepStrictEqual(validateForLive(q), ['Pergunta 1: marque a alternativa correta.']);
});

test('H06: corretas já marcadas (quizzes existentes e duplicados) continuam como estavam', () => {
  const input = blank();
  input.questions[0].options[2].correct = true;
  const q = normalizeQuiz(input, null);
  assert.deepStrictEqual(q.questions[0].options.map(o => o.correct), [false, false, true, false]);
  assert.deepStrictEqual(validateForLive(q), []);
  assert.deepStrictEqual(duplicateQuiz(q).questions[0].options.map(o => o.correct), [false, false, true, false]);
});

// ---------- capa personalizada (3.1.0): campo branding na lista fechada do servidor
const { testLogo, noisyLogo, dataUrl } = require('./tools/png');
const logo = dataUrl(testLogo());

// 4.2 (revisão): "branco e preto" passa a ser "tema Claro, igual à 4.1"; o campo theme é novo (C02)
test('H01/C02 (crit. 11): quiz da 1.0.0 sem branding abre no tema Claro (igual à 4.1), com o tema desligado', () => {
  const q = normalizeQuiz(blank(), null);
  assert.deepStrictEqual(q.branding, {
    enabled: false, theme: 'claro', bg: '#ffffff', logo: null, logoPlate: 'auto', logoLum: null, logoOpaque: false,
    textColor: '#14142b', font: 'atkinson', scale: 100, bgImage: null, bgImageLum: null, overlay: 0,
  });
});

test('H01/H08: capa completa não é descartada, campos extras somem; duplicar e reimportar levam tudo (inclusive a imagem)', () => {
  const bgImage = dataUrl(noisyLogo(200));
  const input = { ...blank(), branding: { enabled: true, bg: '#0B4FA8', logo, logoPlate: 'white', scope: 'entry', logoLum: 0.03, logoOpaque: false, script: 'x',
    textColor: '#FFD84D', font: 'oswald', scale: 150, bgImage, bgImageLum: 0.4, overlay: 40 } };
  const q = normalizeQuiz(input, null);
  assert.deepStrictEqual(q.branding, { enabled: true, theme: 'custom', bg: '#0b4fa8', logo, logoPlate: 'white', logoLum: 0.03, logoOpaque: false,
    textColor: '#ffd84d', font: 'oswald', scale: 150, bgImage, bgImageLum: 0.4, overlay: 40 });
  assert.deepStrictEqual(duplicateQuiz(q).branding, q.branding);
  // normalizar de novo (ex.: backup reimportado) não muda nada
  assert.deepStrictEqual(normalizeQuiz(JSON.parse(JSON.stringify(q)), q).branding, q.branding);
  // URL externa como imagem de fundo é descartada sem recusar o quiz
  assert.strictEqual(normalizeQuiz({ ...blank(), branding: { enabled: true, bgImage: 'https://externo/x.jpg' } }, null).branding.bgImage, null);
});
// ---------- 3.3.1: pergunta totalmente em branco
const { isBlankQuestion, dropBlankQuestions } = require('./quiz');
const fs = require('fs');
const vm = require('vm');
const blankQ = () => ({ text: '', image: null, options: [{ text: '', correct: false }, { text: '', correct: false }, { text: '', correct: false }, { text: '', correct: false }] });

test('3.3.1: isBlankQuestion só aceita pergunta TOTALMENTE em branco (servidor)', () => {
  assert.strictEqual(isBlankQuestion(blankQ()), true);
  assert.strictEqual(isBlankQuestion({ text: '', image: null, options: [] }), true);
  assert.strictEqual(isBlankQuestion({ ...blankQ(), text: 'P' }), false);
  assert.strictEqual(isBlankQuestion({ ...blankQ(), image: '/img/ABCDEF/x' }), false);
  const c = blankQ(); c.options[2].correct = true; assert.strictEqual(isBlankQuestion(c), false);
  const t = blankQ(); t.options[0].text = 'A'; assert.strictEqual(isBlankQuestion(t), false);
});

test('3.3.1: dropBlankQuestions + validateForLive: só título e 1 pergunta em branco abre a sala sem pendências', () => {
  const q = dropBlankQuestions(normalizeQuiz({ title: 'Só título', questions: [blankQ()] }));
  assert.strictEqual(q.questions.length, 0);
  assert.deepStrictEqual(validateForLive(q, { allowNoQuestions: true }), []);
  // texto só com espaços também é branco (normalizeQuiz apara)
  assert.strictEqual(dropBlankQuestions(normalizeQuiz({ title: 'x', questions: [{ ...blankQ(), text: '   ' }] })).questions.length, 0);
});

test('3.3.1: cliente (common.js) usa a mesma regra; o cartão do /admin não mostra pendência e o editor continua mostrando', () => {
  const ctx = { window: {}, localStorage: { getItem: () => null }, document: {}, location: {}, console };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(require('path').join(__dirname, 'common.js'), 'utf8') + '\n;this.__t = { isBlankQuestion, withoutBlankQuestions, validateQuiz, NO_QUESTIONS_MSG };', ctx);
  const { isBlankQuestion: cb, withoutBlankQuestions, validateQuiz, NO_QUESTIONS_MSG } = ctx.__t;
  const quiz = { title: 'Só título', questions: [blankQ()] };
  assert.strictEqual(cb(blankQ()), true);
  assert.strictEqual(cb({ ...blankQ(), text: '  ' }), true);
  const t = blankQ(); t.options[0].correct = true; assert.strictEqual(cb(t), false);
  // cartão do /admin: sem pendência (0 perguntas não bloqueia)
  assert.strictEqual(validateQuiz(withoutBlankQuestions(quiz)).filter(e => e !== NO_QUESTIONS_MSG).length, 0); // arrays de outro contexto (vm)
  // editor: continua com as pendências da pergunta em branco
  assert.ok(validateQuiz(quiz).length >= 3);
  // parcialmente preenchida continua sendo pendência no cartão
  assert.ok(validateQuiz(withoutBlankQuestions({ title: 'x', questions: [{ ...blankQ(), text: 'P' }] })).length > 0);
  // o quiz original não é alterado
  assert.strictEqual(quiz.questions.length, 1);
  // admin.html e startSession usam o filtro
  const admin = fs.readFileSync(require('path').join(__dirname, 'admin.html'), 'utf8');
  assert.match(admin, /validateQuiz\(withoutBlankQuestions\(q\)\)/);
  assert.match(fs.readFileSync(require('path').join(__dirname, 'common.js'), 'utf8'), /async function startSession\(quiz\) \{\s*quiz = withoutBlankQuestions\(quiz\)/);
});
