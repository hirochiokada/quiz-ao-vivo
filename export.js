'use strict';
// Exportação de resultados em CSV (padrão Excel pt-BR: ";" e BOM UTF-8) e XLSX.
const ExcelJS = require('exceljs');

function rows(result) {
  const header = ['Posição', 'Nome', 'Pontuação', 'Acertos', 'Total de perguntas'];
  result.questions.forEach((q, i) => {
    header.push(`P${i + 1} - Resposta`, `P${i + 1} - Correta?`, `P${i + 1} - Pontos`, `P${i + 1} - Tempo (s)`);
  });
  const body = result.participants.map(p => {
    const r = [p.rank, p.name, p.score, p.correctCount, result.questions.length];
    for (const q of result.questions) {
      const a = p.answers[q.id];
      if (!a) { r.push('(sem resposta)', 'Não', 0, ''); continue; }
      const txt = a.ids.map(id => (q.options.find(o => o.id === id) || {}).text || '?').join(' | ');
      r.push(txt, a.correct ? 'Sim' : 'Não', a.points, Math.round(a.elapsedMs / 100) / 10);
    }
    return r;
  });
  return { header, body };
}

// 5.0: resultado de um evento do Hirozilla (resumo por dinâmica, quizzes e ganhadores)
const STEP_NAMES = { slide: 'Slide', opinion: 'Opinião', cloud: 'Nuvem de palavras', quiz: 'Quiz', wheel: 'Roleta', break: 'Intervalo' };
const isEvent = r => r && r.kind === 'event';
function eventSummaryRows(result) {
  const out = [];
  (result.steps || []).forEach((s, i) => {
    const kind = STEP_NAMES[s.type] || s.type;
    if (s.type === 'opinion' && s.opinion) {
      const total = s.opinion.counts.reduce((a, b) => a + b, 0);
      s.opinion.options.forEach((o, j) => out.push([i + 1, kind, s.title, o, s.opinion.counts[j], total ? Math.round(s.opinion.counts[j] * 1000 / total) / 10 : 0]));
      if (!s.opinion.options.length) out.push([i + 1, kind, s.title, '', '', '']);
    } else if (s.type === 'break') {
      out.push([i + 1, kind, s.title, s.ran ? `${s.breakMin} min${s.races ? `, ${s.races} corrida${s.races === 1 ? '' : 's'} das boias` : ''}` : '(não foi ao ar)', '', '']);
    } else if (s.type === 'cloud') {
      const c = s.cloud;
      const total = c ? c.words.reduce((a, w) => a + w[1], 0) : 0;
      if (!c || !c.words.length) out.push([i + 1, kind, s.title, c ? '(nenhuma palavra no telão)' : '(não foi ao ar)', '', '']);
      else c.words.forEach(([w, n]) => out.push([i + 1, kind, s.title, w, n, total ? Math.round(n * 1000 / total) / 10 : 0]));
    } else if (s.type === 'quiz') {
      const q = s.quiz;
      if (!q || !q.participants.length) out.push([i + 1, kind, s.title, '(não foi ao ar)', '', '']);
      else q.participants.slice(0, 3).forEach(p => out.push([i + 1, kind, s.title, `${p.rank}º ${p.name}`, p.score, '']));
    } else if (s.type === 'wheel') {
      out.push([i + 1, kind, s.title, s.draws ? `${s.draws} sorteio${s.draws === 1 ? '' : 's'}` : '(sem sorteio)', '', '']);
    } else out.push([i + 1, kind, s.title, '', '', '']);
  });
  return out;
}
const WINNER_HEADER = ['Nome', 'Brinde', 'Origem', 'Código'];
const winnerRows = r => (r.winners || []).map(w => [w.name, w.prize || '(a definir)', w.origin, w.code]);

function toCsv(result) {
  if (isEvent(result)) {
    const header = ['Etapa', 'Tipo', 'Título', 'Item', 'Valor', '%'];
    const lines = [header, ...eventSummaryRows(result), [], ['Ganhadores'], WINNER_HEADER, ...winnerRows(result)];
    const e = v => { const x = v == null ? '' : String(v); return /[;"\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    return '\ufeff' + lines.map(r => r.map(v => e(typeof v === 'number' && !Number.isInteger(v) ? String(v).replace('.', ',') : v)).join(';')).join('\r\n') + '\r\n';
  }
  const { header, body } = rows(result);
  const esc = v => {
    const s = v == null ? '' : String(v);
    return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const fmt = v => (typeof v === 'number' && !Number.isInteger(v) ? String(v).replace('.', ',') : v);
  return '﻿' + [header, ...body].map(r => r.map(v => esc(fmt(v))).join(';')).join('\r\n') + '\r\n';
}

async function toXlsxEvent(result) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Hirozilla';
  const bold = { bold: true, color: { argb: 'FFFFFFFF' } };
  const fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC8102E' } };
  const head = ws => ws.getRow(1).eachCell(c => { c.font = bold; c.fill = fill; });
  const info = wb.addWorksheet('Resumo');
  info.columns = [{ width: 28 }, { width: 50 }];
  [
    ['Evento', result.eventTitle || result.quizTitle],
    ['Código da sala', result.code],
    ['Início', result.startedAt ? new Date(result.startedAt).toLocaleString('pt-BR') : ''],
    ['Fim', result.endedAt ? new Date(result.endedAt).toLocaleString('pt-BR') : '(em andamento)'],
    ['Participantes', result.participants.length],
    ['Etapas', (result.steps || []).length],
    ['Ganhadores', (result.winners || []).length],
  ].forEach(r => { const row = info.addRow(r); row.getCell(1).font = { bold: true }; });

  const dyn = wb.addWorksheet('Dinâmicas');
  dyn.addRow(['Etapa', 'Tipo', 'Título', 'Item', 'Valor', '%']);
  eventSummaryRows(result).forEach(r => dyn.addRow(r));
  head(dyn);
  dyn.columns = [{ width: 7 }, { width: 10 }, { width: 44 }, { width: 34 }, { width: 10 }, { width: 8 }];

  const win = wb.addWorksheet('Ganhadores');
  win.addRow(WINNER_HEADER);
  winnerRows(result).forEach(r => win.addRow(r));
  head(win);
  win.columns = [{ width: 28 }, { width: 28 }, { width: 28 }, { width: 12 }];

  // uma aba por quiz do roteiro, com a mesma classificação do quiz avulso
  const used = new Set(['Resumo', 'Dinâmicas', 'Ganhadores']);
  (result.steps || []).forEach((s, i) => {
    if (s.type !== 'quiz' || !s.quiz || !s.quiz.participants.length) return;
    let name = `Quiz ${i + 1}`;
    while (used.has(name)) name += '+';
    used.add(name);
    const { header, body } = rows(s.quiz);
    const ws = wb.addWorksheet(name);
    ws.addRow(header);
    body.forEach(r => ws.addRow(r));
    head(ws);
    ws.columns.forEach((c, k) => { c.width = k === 1 ? 26 : k < 5 ? 12 : 18; });
  });
  return wb.xlsx.writeBuffer();
}

async function toXlsx(result) {
  if (isEvent(result)) return toXlsxEvent(result);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Hirozilla';
  const bold = { bold: true, color: { argb: 'FFFFFFFF' } };
  const fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };

  const info = wb.addWorksheet('Resumo');
  info.columns = [{ width: 28 }, { width: 50 }];
  [
    ['Quiz', result.quizTitle],
    ['Código da sessão', result.code],
    ['Início', result.startedAt ? new Date(result.startedAt).toLocaleString('pt-BR') : ''],
    ['Fim', result.endedAt ? new Date(result.endedAt).toLocaleString('pt-BR') : '(em andamento)'],
    ['Participantes', result.participants.length],
    ['Perguntas', result.questions.length],
    ['Pontuação por tempo', result.speedScoring ? 'Sim' : 'Não'],
  ].forEach(r => { const row = info.addRow(r); row.getCell(1).font = { bold: true }; });

  const { header, body } = rows(result);
  const ws = wb.addWorksheet('Classificação');
  ws.addRow(header);
  body.forEach(r => ws.addRow(r));
  ws.getRow(1).eachCell(c => { c.font = bold; c.fill = fill; });
  ws.views = [{ state: 'frozen', xSplit: 2, ySplit: 1 }];
  ws.columns.forEach((c, i) => { c.width = i === 1 ? 26 : i < 5 ? 12 : 18; });

  const qs = wb.addWorksheet('Perguntas');
  qs.addRow(['#', 'Pergunta', 'Alternativas', 'Corretas', 'Pontos máx.', 'Tempo (s)', 'Respostas', 'Acertos', '% acerto']);
  qs.getRow(1).eachCell(c => { c.font = bold; c.fill = fill; });
  result.questions.forEach((q, i) => {
    const answered = result.participants.filter(p => p.answers[q.id]).length;
    const right = result.participants.filter(p => p.answers[q.id] && p.answers[q.id].correct).length;
    qs.addRow([
      i + 1, q.text, q.options.map(o => o.text).join(' | '),
      q.options.filter(o => o.correct).map(o => o.text).join(' | '),
      q.points, q.timeLimit, answered, right,
      result.participants.length ? Math.round((right / result.participants.length) * 1000) / 10 : 0,
    ]);
  });
  qs.columns = [{ width: 5 }, { width: 50 }, { width: 50 }, { width: 30 }, { width: 12 }, { width: 10 }, { width: 11 }, { width: 10 }, { width: 10 }];

  return wb.xlsx.writeBuffer();
}

const fileName = (result, ext) =>
  `resultado-${(result.quizTitle || (isEvent(result) ? 'evento' : 'quiz')).normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40)}-${result.code}.${ext}`;

module.exports = { toCsv, toXlsx, fileName };
