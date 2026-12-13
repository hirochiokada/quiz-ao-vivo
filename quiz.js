'use strict';
// Normalização e validação dos quizzes vindos do editor.
const { nanoid } = require('nanoid');
const { normalize: normalizeBranding, contrastError } = require('./branding');

const RANKING_MODES = ['during', 'end', 'never'];
const RANKING_SIZES = [3, 5, 10, 20, 0]; // 0 = todos

const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const clampInt = (v, min, max, def) => {
  const n = parseInt(v, 10);
  if (Number.isNaN(n)) return def;
  return Math.min(max, Math.max(min, n));
};
const MAX_IMG = 3 * 1024 * 1024; // ~3 MB por imagem embutida
const imgUrl = v => {
  if (typeof v !== 'string') return null;
  if (/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= MAX_IMG) return v;
  if (/^\/img\/[A-Z0-9]+\/[\w-]+$/.test(v)) return v;
  return null;
};

function normalizeQuiz(input, existing) {
  const now = new Date().toISOString();
  const s = input.settings || {};
  const quiz = {
    id: existing ? existing.id : nanoid(10),
    title: str(input.title, 120),
    description: str(input.description, 1000),
    coverImage: imgUrl(input.coverImage),
    openingMessage: str(input.openingMessage, 500),
    closingMessage: str(input.closingMessage, 500),
    settings: {
      speedScoring: !!s.speedScoring,
      showCorrectAnswer: s.showCorrectAnswer !== false,
      rankingMode: RANKING_MODES.includes(s.rankingMode) ? s.rankingMode : 'during',
      rankingSize: RANKING_SIZES.includes(Number(s.rankingSize)) ? Number(s.rankingSize) : 5,
      showPersonalScore: s.showPersonalScore !== false,
      // 4.2 (C03): ligada por padrão em todos os caminhos (quiz antigo sem o campo, planilha, backup, duplicado)
      showQuestionOnPhone: s.showQuestionOnPhone !== false,
      shuffleQuestions: !!s.shuffleQuestions,
      shuffleOptions: !!s.shuffleOptions,
    },
    // tema (4.2; capa personalizada da 3.1.0): lista fechada em branding.js (tema, cor, cor do texto, fonte, tamanho, logo,
    // imagem de fundo e escurecer/clarear). Quizzes sem o campo ficam no tema Claro; os da 3.x são migrados lá.
    branding: normalizeBranding(input.branding),
    questions: (Array.isArray(input.questions) ? input.questions : []).slice(0, 200).map(q => ({
      id: typeof q.id === 'string' && q.id ? q.id.slice(0, 20) : nanoid(8),
      text: str(q.text, 500),
      image: imgUrl(q.image),
      timeLimit: clampInt(q.timeLimit, 5, 120, 20),
      points: clampInt(q.points, 0, 100000, 1000),
      multiple: !!q.multiple,
      showRanking: q.showRanking !== false,
      options: (Array.isArray(q.options) ? q.options : []).slice(0, 6).map(o => ({
        id: typeof o.id === 'string' && o.id ? o.id.slice(0, 20) : nanoid(6),
        text: str(o.text, 200),
        correct: !!o.correct,
      })),
    })),
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
  };
  return quiz;
}

// Erros que impedem iniciar uma sessão (o rascunho pode ser salvo incompleto).
// allowNoQuestions (3.3.0, D4): a sala pode ser aberta sem perguntas; elas são importadas pela planilha depois.
const NO_QUESTIONS = 'Cadastre pelo menos uma pergunta.';
function validateForLive(quiz, { allowNoQuestions = false } = {}) {
  const errors = [];
  if (!quiz.title) errors.push('O quiz precisa de um título.');
  if (!quiz.questions.length && !allowNoQuestions) errors.push(NO_QUESTIONS);
  quiz.questions.forEach((q, i) => {
    const n = `Pergunta ${i + 1}`;
    if (!q.text && !q.image) errors.push(`${n}: informe o texto ou uma imagem.`);
    if (q.options.length < 2) errors.push(`${n}: são necessárias pelo menos 2 alternativas.`);
    if (q.options.some(o => !o.text)) errors.push(`${n}: há alternativas sem texto.`);
    const c = q.options.filter(o => o.correct).length;
    if (c === 0) errors.push(`${n}: marque a alternativa correta.`);
    if (!q.multiple && c > 1) errors.push(`${n}: marcada como resposta única, mas tem ${c} corretas.`);
  });
  // 4.2 (C01, DC-01): texto do tema com menos de 4,5:1 bloqueia abrir a sala (a restauração não passa por aqui, PC-10)
  const ce = contrastError(normalizeBranding(quiz.branding));
  if (ce) errors.push(ce);
  return errors;
}

// 3.3.1: pergunta TOTALMENTE em branco (sem texto, sem imagem, alternativas sem texto e nenhuma correta) não conta
// como pergunta. É a que o editor cria sozinho ao abrir um quiz só com título; ela é descartada ao abrir a sala.
const isBlankQuestion = q => !q.text && !q.image && (q.options || []).every(o => !o.text && !o.correct);
const dropBlankQuestions = quiz => ({ ...quiz, questions: quiz.questions.filter(q => !isBlankQuestion(q)) });

function duplicateQuiz(quiz) {
  const copy = JSON.parse(JSON.stringify(quiz));
  copy.title = (quiz.title + ' (cópia)').slice(0, 120);
  return normalizeQuiz(copy, null);
}

module.exports = { normalizeQuiz, validateForLive, duplicateQuiz, isBlankQuestion, dropBlankQuestions, RANKING_SIZES, NO_QUESTIONS };
