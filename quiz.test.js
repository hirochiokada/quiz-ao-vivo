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

test('H01 (crit. 11): quiz da 1.0.0 sem branding abre no branco e preto, com a marca desligada', () => {
  const q = normalizeQuiz(blank(), null);
  assert.deepStrictEqual(q.branding, {
    enabled: false, bg: '#ffffff', logo: null, logoPlate: 'auto', logoLum: null, logoOpaque: false,
    textColor: '#14142b', font: 'atkinson', scale: 100, bgImage: null, bgImageLum: null, overlay: 0,
  });
});

test('H01/H08: capa completa não é descartada, campos extras somem; duplicar e reimportar levam tudo (inclusive a imagem)', () => {
  const bgImage = dataUrl(noisyLogo(200));
  const input = { ...blank(), branding: { enabled: true, bg: '#0B4FA8', logo, logoPlate: 'white', scope: 'entry', logoLum: 0.03, logoOpaque: false, script: 'x',
    textColor: '#FFD84D', font: 'oswald', scale: 150, bgImage, bgImageLum: 0.4, overlay: 40 } };
  const q = normalizeQuiz(input, null);
  assert.deepStrictEqual(q.branding, { enabled: true, bg: '#0b4fa8', logo, logoPlate: 'white', logoLum: 0.03, logoOpaque: false,
    textColor: '#ffd84d', font: 'oswald', scale: 150, bgImage, bgImageLum: 0.4, overlay: 40 });
  assert.deepStrictEqual(duplicateQuiz(q).branding, q.branding);
  // normalizar de novo (ex.: backup reimportado) não muda nada
  assert.deepStrictEqual(normalizeQuiz(JSON.parse(JSON.stringify(q)), q).branding, q.branding);
  // URL externa como imagem de fundo é descartada sem recusar o quiz
  assert.strictEqual(normalizeQuiz({ ...blank(), branding: { enabled: true, bgImage: 'https://externo/x.jpg' } }, null).branding.bgImage, null);
});