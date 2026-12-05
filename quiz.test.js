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

// ---------- H14/H15: campo branding na lista fechada do servidor
const { testLogo, dataUrl } = require('./tools/png');
const logo = dataUrl(testLogo());

test('H14 (crit. 9): quiz antigo sem branding é normalizado com a marca desligada', () => {
  const q = normalizeQuiz(blank(), null);
  assert.deepStrictEqual(q.branding, { enabled: false, bg: '#1d2a6b', logo: null, logoPlate: 'auto', scope: 'all', logoLum: null, logoOpaque: false });
});

test('H15 (crit. 8): branding não é descartado e campos extras somem; duplicar leva a marca', () => {
  const input = { ...blank(), branding: { enabled: true, bg: '#0B4FA8', logo, logoPlate: 'white', scope: 'entry', logoLum: 0.03, logoOpaque: false, script: 'x' } };
  const q = normalizeQuiz(input, null);
  assert.deepStrictEqual(q.branding, { enabled: true, bg: '#0b4fa8', logo, logoPlate: 'white', scope: 'entry', logoLum: 0.03, logoOpaque: false });
  assert.deepStrictEqual(duplicateQuiz(q).branding, q.branding);
  // normalizar de novo (ex.: backup reimportado) não muda nada
  assert.deepStrictEqual(normalizeQuiz(JSON.parse(JSON.stringify(q)), q).branding, q.branding);
});
