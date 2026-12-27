'use strict';
// Planilha de perguntas (3.3.0): leitor da aba Perguntas (X01) e modelo para baixar (X09).
// A leitura é feita só em memória (nada é gravado em disco) e é limitada: 201 linhas e 20 colunas.
// Antes de entregar o arquivo ao exceljs, o próprio .zip é aberto aqui (zlib do Node) e cada aba é cortada
// depois da linha 201 e da coluna 20; o resto do arquivo (imagens, comentários, desenhos) nem é descompactado.
// Assim um arquivo forjado (100 000 linhas × 500 colunas em menos de 1 MB) não consome a instância.
const zlib = require('zlib');
const { StringDecoder } = require('string_decoder');
const ExcelJS = require('exceljs');
const { normalizeQuiz, validateForLive } = require('./quiz');

const MAX_BYTES = 1024 * 1024;     // 1 MB (limite do arquivo enviado)
const MAX_ROW = 201;               // cabeçalho + 200 perguntas
const MAX_COL = 20;                // decisão D-03 do PM
const MAX_QUESTIONS = 200;
const PART_CAP = 8 * 1024 * 1024;  // teto descompactado por parte do .xlsx
const TOTAL_CAP = 40 * 1024 * 1024; // teto descompactado somado

const MSG = {
  format: 'Salve como Excel (.xlsx) e envie de novo. No Google Planilhas: Arquivo › Fazer download › Microsoft Excel (.xlsx).',
  big: 'A planilha passa de 1 MB. Apague abas, imagens ou linhas que não são usadas e envie de novo.',
  tooLarge: 'A planilha é grande demais para ser lida. Apague abas ou linhas que não são usadas e envie de novo.',
  unreadable: 'Não foi possível ler esta planilha. Salve no Excel (Ctrl+S), feche o arquivo e envie de novo.',
  header: 'A linha 1 da aba Perguntas precisa do cabeçalho do modelo: Pergunta, A, B, C, D, E, F, Correta, Tempo, Pontos. Baixe o Modelo de planilha para conferir.',
  missing: name => `Falta a coluna "${name}" na linha 1 da aba Perguntas. Baixe o Modelo de planilha para conferir.`,
  duplicate: name => `A coluna "${name}" aparece duas vezes na linha 1.`,
  empty: 'A planilha não tem perguntas. Escreva a partir da linha 2 da aba Perguntas e salve antes de enviar.',
  limit: row => `Linha ${row}: o limite é de 200 perguntas por quiz. Apague as linhas a mais.`,
  noSheet: name => `Não há aba chamada Perguntas; usamos a aba "${name}".`,
  ignoredCol: (col, text) => `Coluna ${col} ("${text}") ignorada.`,
  settingsIgnored: 'Configurações da planilha ignoradas: a sessão já está aberta.',
  shuffle: 'As perguntas serão embaralhadas ao iniciar (configuração do quiz).',
};

// erro de arquivo (formato, tamanho, ilegível): status HTTP sugerido + mensagem final da CX
class SheetFileError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// ---------------------------------------------------------------- .zip em memória
const u16 = (b, o) => b.readUInt16LE(o);
const u32 = (b, o) => b.readUInt32LE(o);

function listZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (u32(buf, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new SheetFileError(400, MSG.unreadable);
  const count = u16(buf, eocd + 10);
  let p = u32(buf, eocd + 16);
  if (count > 5000 || p >= buf.length) throw new SheetFileError(400, MSG.unreadable);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || u32(buf, p) !== 0x02014b50) throw new SheetFileError(400, MSG.unreadable);
    const flags = u16(buf, p + 8), method = u16(buf, p + 10);
    const csize = u32(buf, p + 20), nameLen = u16(buf, p + 28), extraLen = u16(buf, p + 30), commentLen = u16(buf, p + 32);
    const local = u32(buf, p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen).replace(/^\//, '');
    p += 46 + nameLen + extraLen + commentLen;
    if (local + 30 > buf.length || u32(buf, local) !== 0x04034b50) throw new SheetFileError(400, MSG.unreadable);
    const start = local + 30 + u16(buf, local + 26) + u16(buf, local + 28);
    if ((flags & 1) || (method !== 0 && method !== 8) || start + csize > buf.length) throw new SheetFileError(400, MSG.unreadable);
    entries.push({ name, method, data: buf.subarray(start, start + csize) });
  }
  return entries;
}

// Descompacta uma parte em pedaços, entregando texto a onChunk; para quando onChunk devolve true
// ou quando passa do teto (aí `capped` = true). Nada vai para o disco.
function inflateText(entry, budget, onChunk) {
  return new Promise((resolve, reject) => {
    const dec = new StringDecoder('utf8');
    let total = 0, finished = false;
    const finish = capped => { if (!finished) { finished = true; budget.used += total; resolve({ capped }); } };
    if (entry.method === 0) {
      total = entry.data.length;
      if (total > PART_CAP || budget.used + total > TOTAL_CAP) return finish(true);
      onChunk(dec.write(entry.data) + dec.end());
      return finish(false);
    }
    const inf = zlib.createInflateRaw();
    inf.on('data', chunk => {
      if (finished) return;
      total += chunk.length;
      if (total > PART_CAP || budget.used + total > TOTAL_CAP) { inf.destroy(); return finish(true); }
      if (onChunk(dec.write(chunk)) === true) { inf.destroy(); finish(false); }
    });
    inf.on('end', () => { if (!finished) { onChunk(dec.end()); finish(false); } });
    inf.on('error', e => (finished ? null : (finished = true, reject(new SheetFileError(400, MSG.unreadable)))));
    inf.end(entry.data);
  });
}

const colNumber = letters => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
const colLetters = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

// Mantém só as células das 20 primeiras colunas de uma linha <row>…</row>. Linhas e células sem o atributo r
// (posição implícita, permitida no formato) ganham o r explícito, para o exceljs ler na posição certa.
const withR = (tag, name, r) => (/\br="/.test(tag) ? tag : tag.replace(new RegExp(`^<${name}\\b`), `<${name} r="${r}"`));
// células das 20 primeiras colunas de uma linha: [{ col, xml }], com o r explícito
function rowCells(rowXml, rowNo) {
  const open = rowXml.indexOf('>') + 1;
  if (rowXml[open - 2] === '/') return [];
  const out = [];
  let pos = 0;
  for (const [cell] of rowXml.slice(open, rowXml.lastIndexOf('</row>')).matchAll(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g)) {
    const gt = cell.indexOf('>') + 1;
    const m = /\br="([A-Z]+)\d+"/.exec(cell.slice(0, gt));
    pos = m ? colNumber(m[1]) : pos + 1;
    if (pos > MAX_COL) continue;
    out.push({ col: pos, xml: m ? cell : withR(cell.slice(0, gt), 'c', colLetters(pos) + rowNo) + cell.slice(gt) });
  }
  return out;
}
function trimRowCells(rowXml, rowNo) {
  const openTag = withR(rowXml.slice(0, rowXml.indexOf('>') + 1), 'row', rowNo);
  if (openTag.endsWith('/>')) return openTag;
  return openTag + rowCells(rowXml, rowNo).map(c => c.xml).join('') + '</row>';
}
const cellHasValue = cellXml => /<v>[^<]+<\/v>|<t[^>]*>[^<]*\S[^<]*<\/t>/.test(cellXml);

// Corta a aba: linhas 1 a 201 (só 20 colunas). Depois da 201, guarda para CADA uma das 20 colunas a 1ª célula
// com valor (no máximo 20 células), porque aqui ainda não se sabe quais colunas são conhecidas: o leitor decide
// depois se há pergunta além do limite (erro "Linha N: o limite é de 200 perguntas"), sem perder nada em silêncio.
// Para quando as 20 colunas já têm valor depois da 201, no fim da aba ou no teto (aí `budget.incomplete`).
async function trimSheet(entry, budget, maxRow = MAX_ROW) {
  let xml = '', head = null, pos = 0, rowNo = 0, done = false;
  const rows = [];
  const beyond = new Map(); // coluna -> { row, xml }
  const scan = () => {
    if (head === null) {
      const m = /<(\w+:)?sheetData\b/.exec(xml);
      if (!m) return false;
      const j = xml.indexOf('>', m.index);
      if (j < 0) return false;
      head = xml.slice(0, m.index);
      if (xml[j - 1] === '/') return true; // aba vazia
      pos = j + 1;
    }
    for (;;) {
      const r = xml.indexOf('<row', pos), end = xml.indexOf('</sheetData>', pos);
      if (end >= 0 && (r < 0 || end < r)) return true;
      if (r < 0) return false;
      const gt = xml.indexOf('>', r);
      if (gt < 0) return false;
      let stop = gt + 1;
      if (xml[gt - 1] !== '/') {
        const close = xml.indexOf('</row>', gt);
        if (close < 0) return false;
        stop = close + 6;
      }
      const row = xml.slice(r, stop);
      const m = /\br="(\d+)"/.exec(xml.slice(r, gt + 1));
      rowNo = m ? Number(m[1]) : rowNo + 1;
      pos = stop;
      if (rowNo <= maxRow) rows.push(trimRowCells(row, rowNo));
      else {
        for (const c of rowCells(row, rowNo)) if (!beyond.has(c.col) && cellHasValue(c.xml)) beyond.set(c.col, { row: rowNo, xml: c.xml });
        if (beyond.size >= MAX_COL) return true;
      }
      // descarta o texto já analisado (a memória não cresce com linhas vazias)
      if (pos > 65536) { xml = xml.slice(pos); pos = 0; }
    }
  };
  const { capped } = await inflateText(entry, budget, text => { if (done) return true; xml += text; done = scan(); return done; });
  if (head === null) {
    if (capped) throw new SheetFileError(413, MSG.tooLarge);
    throw new SheetFileError(400, MSG.unreadable);
  }
  if (capped && !done) budget.incomplete = true; // aba maior que o teto: o resto não foi lido
  // células guardadas depois da 201, agrupadas por linha (em ordem)
  const extra = new Map();
  for (const { row, xml: c } of [...beyond.values()].sort((a, b) => a.row - b.row)) extra.set(row, (extra.get(row) || '') + c);
  for (const [row, cells] of extra) rows.push(`<row r="${row}">${cells}</row>`);
  const ns = (/<(\w+:)?worksheet\b/.exec(head) || [])[1] || '';
  // cabeçalho da aba (sem <dimension>, que pode declarar 100 000 linhas) + linhas mantidas; o que vinha depois
  // de </sheetData> (mesclagens, validações, formatação condicional) não interessa ao leitor
  return `${head.replace(/<(\w+:)?dimension\b[^>]*\/>/, '')}<${ns}sheetData>${rows.join('')}</${ns}sheetData></${ns}worksheet>`;
}

// CRC32 (para remontar o .zip enxuto que vai para o exceljs)
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function buildZip(files) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, text] of files) {
    const nameBuf = Buffer.from(name, 'utf8'), data = Buffer.from(text, 'utf8'), crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(0, 8);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nameBuf.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt32LE(offset, 42);
    locals.push(lh, nameBuf, data); centrals.push(ch, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// Partes do .xlsx que interessam ao leitor; o resto (imagens, comentários, temas, desenhos) é descartado sem descompactar.
const KEEP = /^(\[Content_Types\]\.xml|_rels\/\.rels|xl\/workbook\.xml|xl\/_rels\/workbook\.xml\.rels|xl\/sharedStrings\.xml|xl\/styles\.xml)$/;
const SHEET = /^xl\/worksheets\/sheet\d+\.xml$/;

async function loadLimitedWorkbook(buf, maxRow = MAX_ROW) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) throw new SheetFileError(400, MSG.unreadable);
  if (buf.length > MAX_BYTES) throw new SheetFileError(413, MSG.big);
  // .xls (OLE), .csv e outros formatos: reconhecidos pelo conteúdo, não pela extensão
  if (buf.length < 4 || u32(buf, 0) !== 0x04034b50) {
    if (buf.length >= 8 && buf.readUInt32BE(0) === 0xd0cf11e0) throw new SheetFileError(415, MSG.format);
    throw new SheetFileError(415, MSG.format);
  }
  // .ods também é .zip: a 1ª parte "mimetype" diz o tipo
  if (buf.subarray(0, 120).toString('latin1').includes('application/vnd.oasis.opendocument')) throw new SheetFileError(415, MSG.format);
  const entries = listZip(buf);
  if (!entries.some(e => e.name === 'xl/workbook.xml')) {
    if (entries.some(e => e.name === 'mimetype' || e.name === 'content.xml')) throw new SheetFileError(415, MSG.format);
    throw new SheetFileError(400, MSG.unreadable);
  }
  const budget = { used: 0 };
  const files = [];
  for (const e of entries) {
    if (SHEET.test(e.name)) {
      files.push([e.name, await trimSheet(e, budget, maxRow)]);
    } else if (KEEP.test(e.name)) {
      let text = '';
      const { capped } = await inflateText(e, budget, t => { text += t; });
      if (capped) throw new SheetFileError(413, MSG.tooLarge);
      files.push([e.name, text]);
    }
  }
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buildZip(files)); } catch { throw new SheetFileError(400, MSG.unreadable); }
  return { wb, incomplete: !!budget.incomplete };
}

// ---------------------------------------------------------------- aba Perguntas
const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const COLUMNS = { pergunta: 'Pergunta', a: 'A', b: 'B', c: 'C', d: 'D', e: 'E', f: 'F', correta: 'Correta', tempo: 'Tempo', pontos: 'Pontos' };
const REQUIRED = ['Pergunta', 'A', 'B', 'Correta'];

const pad2 = n => String(n).padStart(2, '0');
// texto como aparece na célula (números e datas convertidos pelo Excel)
function cellText(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 15 });
  if (typeof v === 'boolean') return v ? 'VERDADEIRO' : 'FALSO';
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return '';
    const d = `${pad2(v.getUTCDate())}/${pad2(v.getUTCMonth() + 1)}/${v.getUTCFullYear()}`;
    const t = v.getUTCHours() || v.getUTCMinutes() ? ` ${pad2(v.getUTCHours())}:${pad2(v.getUTCMinutes())}` : '';
    return d + t;
  }
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return v.richText.map(r => r.text || '').join('');
    if ('result' in v) return cellText(v.result);
    if ('text' in v) return cellText(v.text);
    if ('error' in v) return String(v.error);
  }
  return String(v);
}

// número inteiro escrito na célula (aceita "30" e "1,5"); null = não é número
function toNumber(v, text) {
  if (typeof v === 'number') return v;
  if (v && typeof v === 'object' && typeof v.result === 'number') return v.result;
  if (/^-?\d+([.,]\d+)?$/.test(text)) return Number(text.replace(',', '.'));
  return null;
}

/**
 * Lê a aba Perguntas de um .xlsx (Buffer). Função pura: sem sessão e sem disco.
 * Retorna { questions, rows, warnings, hasSettingsSheet } ou { errors } (tudo ou nada).
 * Lança SheetFileError (status 400/413/415) para formato, tamanho ou arquivo ilegível.
 * Os limites (500/200 caracteres, 200 perguntas, tempo, pontos) são conferidos ANTES do normalizeQuiz (PR-01).
 */
async function readQuestionsSheet(buf) {
  const { wb, incomplete } = await loadLimitedWorkbook(buf);
  const sheets = wb.worksheets.slice().sort((a, b) => (a.orderNo || 0) - (b.orderNo || 0));
  if (!sheets.length) throw new SheetFileError(400, MSG.unreadable);
  const warnings = [];
  let ws = sheets.find(s => fold(s.name) === 'perguntas');
  if (!ws) { ws = sheets[0]; warnings.push(MSG.noSheet(ws.name)); }
  const hasSettingsSheet = sheets.some(s => fold(s.name) === 'configuracoes');

  // cabeçalho: colunas achadas pelo nome (sem diferenciar maiúsculas e acentos), nas 20 primeiras
  const col = {};
  const errors = [];
  const header = ws.getRow(1);
  for (let c = 1; c <= MAX_COL; c++) {
    const raw = cellText(header.getCell(c).value).trim();
    if (!raw) continue;
    const name = COLUMNS[fold(raw)];
    if (!name) { warnings.push(MSG.ignoredCol(colLetters(c), raw)); continue; }
    if (col[name]) { if (!errors.includes(MSG.duplicate(name))) errors.push(MSG.duplicate(name)); continue; }
    col[name] = c;
  }
  if (!Object.keys(col).length) return { errors: [MSG.header] };
  REQUIRED.forEach(n => { if (!col[n]) errors.push(MSG.missing(n)); });
  if (errors.length) return { errors };

  // linha depois da 201 com conteúdo (o corte do .zip deixa só a primeira)
  let extra = 0;
  ws.eachRow({ includeEmpty: false }, (row, n) => {
    if (n > MAX_ROW && !extra && [...Object.values(col)].some(c => cellText(row.getCell(c).value).trim())) extra = n;
  });
  if (extra) return { errors: [MSG.limit(extra)] };
  if (incomplete) return { errors: [MSG.tooLarge] }; // não deu para ler até o fim: nada é perdido em silêncio

  const at = (name, row, msg) => `Linha ${row}, coluna ${colLetters(col[name])} (${name}): ${msg}.`;
  const input = [], rows = [];
  for (let r = 2; r <= MAX_ROW; r++) {
    const row = ws.getRow(r);
    const val = {}, txt = {};
    for (const name of Object.values(COLUMNS)) {
      const v = col[name] ? row.getCell(col[name]).value : null;
      val[name] = v;
      txt[name] = cellText(v).trim();
    }
    if (Object.values(txt).every(t => !t)) continue; // linha inteiramente vazia
    const rowErrors = [];
    if (!txt.Pergunta) rowErrors.push(at('Pergunta', r, 'escreva a pergunta'));
    else if (txt.Pergunta.length > 500) rowErrors.push(at('Pergunta', r, `o texto tem ${txt.Pergunta.length} caracteres; o máximo é 500`));
    ['A', 'B'].forEach(L => { if (!txt[L]) rowErrors.push(at(L, r, `a alternativa ${L} é obrigatória`)); });
    // alternativas contíguas: a primeira vazia seguida de uma preenchida
    const last = LETTERS.reduce((m, L, i) => (txt[L] ? i : m), -1);
    const gap = LETTERS.findIndex((L, i) => i > 1 && i < last && !txt[L]);
    if (gap > 0) {
      const next = LETTERS.find((L, i) => i > gap && txt[L]);
      rowErrors.push(`Linha ${r}, coluna ${col[LETTERS[gap]] ? colLetters(col[LETTERS[gap]]) : '?'} (${LETTERS[gap]}): a alternativa ${LETTERS[gap]} está vazia, mas a ${next} está preenchida. Preencha sem pular colunas.`);
    }
    LETTERS.forEach(L => { if (txt[L].length > 200) rowErrors.push(at(L, r, `a alternativa tem ${txt[L].length} caracteres; o máximo é 200`)); });
    let correct = [];
    if (!txt.Correta) rowErrors.push(at('Correta', r, 'informe a letra da resposta certa (ex.: B, ou A,C para várias)'));
    else {
      // separadores: vírgula, ponto e vírgula, espaço e a palavra " e " minúscula ("A e C"); "A E C" maiúsculo = A, E e C.
      // Cada pedaço só pode ter letras de A a F: palavras ("letra B") e outras letras são recusadas.
      const parts = txt.Correta.replace(/\s+e\s+/g, ',').toUpperCase().split(/[\s,;]+/).filter(Boolean);
      const chars = parts.join('');
      if (!parts.length || parts.some(p => !/^[A-F]+$/.test(p))) rowErrors.push(at('Correta', r, `"${txt.Correta}" não é válido. Use letras de A a F (ex.: B, ou A,C)`));
      else {
        correct = [...new Set(chars)].sort();
        const missing = correct.find(L => !txt[L] && L !== 'A' && L !== 'B'); // A e B vazias já têm o próprio erro
        if (missing) rowErrors.push(at('Correta', r, `a correta é ${missing}, mas a alternativa ${missing} está vazia`));
      }
    }
    if (rowErrors.length) { errors.push(...rowErrors); continue; }

    let timeLimit = 20, points = 1000;
    if (txt.Tempo) {
      const n = toNumber(val.Tempo, txt.Tempo);
      if (n === null) warnings.push(at('Tempo', r, `"${txt.Tempo}" não é um número; usamos 20 s`));
      else {
        timeLimit = Math.round(n);
        if (timeLimit < 5) { warnings.push(at('Tempo', r, `${txt.Tempo} s ajustado para 5 s, o mínimo`)); timeLimit = 5; }
        if (timeLimit > 120) { warnings.push(at('Tempo', r, `${txt.Tempo} s ajustado para 120 s, o máximo`)); timeLimit = 120; }
      }
    }
    if (txt.Pontos) {
      const n = toNumber(val.Pontos, txt.Pontos);
      if (n === null) warnings.push(at('Pontos', r, `"${txt.Pontos}" não é um número; usamos 1000`));
      else {
        points = Math.round(n);
        if (points < 0) { warnings.push(at('Pontos', r, `${txt.Pontos} ajustado para 0, o mínimo`)); points = 0; }
        if (points > 100000) { warnings.push(at('Pontos', r, `${txt.Pontos} ajustado para 100000, o máximo`)); points = 100000; }
      }
    }
    const options = LETTERS.filter(L => txt[L]).map(L => ({ text: txt[L], correct: correct.includes(L) }));
    input.push({ text: txt.Pergunta, timeLimit, points, multiple: correct.length > 1, options });
    rows.push(r);
  }
  if (errors.length) return { errors };
  if (!input.length) return { errors: [MSG.empty] };
  if (input.length > MAX_QUESTIONS) return { errors: [MSG.limit(rows[MAX_QUESTIONS])] };

  // mesmo preparo da criação (D5): normalizeQuiz e validateForLive
  const quiz = normalizeQuiz({ title: 'planilha', questions: input }, null);
  const live = validateForLive(quiz);
  if (live.length) {
    return { errors: live.map(e => { const m = /^Pergunta (\d+): (.*)$/.exec(e); return m ? `Linha ${rows[m[1] - 1]}: ${m[2]}` : e; }) };
  }
  return { questions: quiz.questions, rows, warnings, hasSettingsSheet };
}

// ---------------------------------------------------------------- modelo para baixar (CX §4)
async function buildTemplate() {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Hiroka Eventos';
  wb.views = [{ activeTab: 0, firstSheet: 0 }];
  const bold = { bold: true };

  const q = wb.addWorksheet('Perguntas', { views: [{ state: 'frozen', ySplit: 1 }] });
  q.columns = [60, 24, 24, 24, 24, 24, 24, 11, 11, 11].map(width => ({ width }));
  for (let c = 1; c <= 7; c++) q.getColumn(c).alignment = { wrapText: true, vertical: 'top' };
  q.addRow(['Pergunta', 'A', 'B', 'C', 'D', 'E', 'F', 'Correta', 'Tempo', 'Pontos']);
  q.addRow(['Qual é a capital do Brasil?', 'Rio de Janeiro', 'Brasília', 'São Paulo', 'Salvador', null, null, 'B', null, null]);
  q.addRow(['Quais destes são estados da região Sul?', 'Paraná', 'Bahia', 'Santa Catarina', 'Goiás', null, null, 'A,C', null, null]);
  const h = q.getRow(1);
  h.height = 24;
  h.eachCell((cell, c) => {
    cell.font = bold;
    cell.alignment = { vertical: 'middle', wrapText: c <= 7 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: [1, 2, 3, 8].includes(c) ? 'FFE8EAF6' : 'FFF3F4F6' } };
  });
  q.getCell('A1').note = 'Obrigatória. Uma pergunta por linha, até 500 caracteres.';
  q.getCell('B1').note = 'Obrigatórias: A e B. C a F são opcionais; preencha sem pular colunas. Até 200 caracteres.';
  q.getCell('H1').note = 'Obrigatória. Letra da resposta certa (B). Para mais de uma certa, use várias letras: A,C.';
  q.getCell('I1').note = 'Opcional. Segundos de 5 a 120. Vazio = 20.';
  q.getCell('J1').note = 'Opcional. Pontos de 0 a 100000. Vazio = 1000.';

  const u = wb.addWorksheet('Como usar');
  u.getColumn(1).width = 110;
  u.getColumn(1).alignment = { wrapText: true, vertical: 'top' };
  [
    'Como montar o quiz durante a reunião',
    '1. No dia da reunião, crie o quiz no Hiroka Eventos (só o título basta) e clique em Abrir sala. Coloque o QR Code e o código no seu slide. A sala vale por 24 h.',
    '2. Deixe o telão aberto até o fim da reunião. As pessoas podem entrar na sala quando quiserem.',
    '3. Escreva uma pergunta por linha na aba Perguntas, a partir da linha 2. Não mude a linha 1. Apague as 2 linhas de exemplo.',
    '4. Obrigatórios: Pergunta, A, B e Correta. Em Correta, use a letra certa (B) ou várias letras se houver mais de uma certa (A,C). Tempo e Pontos podem ficar vazios (20 s e 1000 pontos).',
    '5. Salve (Ctrl+S). No painel, em Sessões ao vivo, clique em Importar perguntas (planilha). Pode importar de novo quantas vezes quiser: vale a última, e ninguém sai da sala.',
    '6. Confira o total de perguntas no telão e clique em Iniciar quiz. Depois disso, as perguntas não podem mais ser trocadas.',
  ].forEach((t, i) => { u.getCell(i + 1, 1).value = t; });
  u.getCell('A1').font = bold;
  u.getCell('A9').value = { richText: [
    { font: bold, text: 'Limites:' },
    { text: ' até 200 perguntas, até 6 alternativas (A a F), sem imagens. Só arquivos .xlsx de até 1 MB. No Google Planilhas: Arquivo › Fazer download › Microsoft Excel (.xlsx).' },
  ] };

  const s = wb.addWorksheet('Configurações', { views: [{ state: 'frozen', ySplit: 1 }] });
  s.columns = [{ width: 32 }, { width: 16 }, { width: 40 }];
  [
    ['Campo', 'Valor', 'Opções'],
    ['Título', null, 'Até 120 caracteres. Vazio = nome do arquivo'],
    ['Descrição', null, 'Até 1000 caracteres'],
    ['Mensagem de abertura', null, 'Até 500 caracteres'],
    ['Mensagem de encerramento', null, 'Até 500 caracteres'],
    ['Pontuação por tempo', 'Não', 'Sim ou Não'],
    ['Mostrar resposta correta', 'Sim', 'Sim ou Não'],
    ['Mostrar pontuação no celular', 'Sim', 'Sim ou Não'],
    ['Mostrar pergunta no celular', 'Sim', 'Sim ou Não'], // 4.2 (C03, DC-09): vazio ou ausente = Sim
    ['Classificação', 'Durante', 'Durante, No final ou Nunca'],
    ['Tamanho do ranking', '5', '3, 5, 10, 20 ou Todos'],
    ['Embaralhar perguntas', 'Não', 'Sim ou Não'],
    ['Embaralhar alternativas', 'Não', 'Sim ou Não'],
  ].forEach(r => s.addRow(r));
  s.getRow(1).font = bold;
  s.getCell('A1').note = 'Esta aba só vale ao criar um quiz pela planilha. Ao importar numa sala já aberta, ela é ignorada.';

  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ---------------------------------------------------------------- lista de nomes ou brindes da roleta (5.0)
// .xlsx (1ª aba) ou .csv. Coluna "Nome" (ou Participante, Brinde, Prêmio) se existir na linha 1; senão a primeira coluna.
// Só a lista volta para o navegador; nada é guardado aqui.
const LIST_MAX = 1000;
const LIST_HEAD = /^(nomes?|participantes?|brindes?|premios?|pessoas?)$/;
function csvRows(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : first.includes('\t') && !first.includes(',') ? '\t' : ',';
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length && rows.length <= LIST_MAX + 1; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"' && !cell) q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
function pickColumn(rows) {
  const head = (rows[0] || []).map(fold);
  const c = head.findIndex(h => LIST_HEAD.test(h));
  const col = c >= 0 ? c : 0;
  const out = [];
  rows.forEach((r, i) => {
    if (i === 0 && c >= 0) return; // cabeçalho
    const v = String(r[col] == null ? '' : r[col]).replace(/\s+/g, ' ').trim().slice(0, 80);
    if (v && !(i === 0 && LIST_HEAD.test(fold(v)))) out.push(v);
  });
  return { items: out.slice(0, LIST_MAX), more: out.length > LIST_MAX, column: c >= 0 ? (rows[0][c] || '').trim() : null };
}
async function readNameList(buf) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) throw new SheetFileError(400, 'O arquivo está vazio.');
  if (buf.length > MAX_BYTES) throw new SheetFileError(413, 'O arquivo passa de 1 MB. Deixe só a coluna dos nomes e envie de novo.');
  const zip = buf.length >= 4 && u32(buf, 0) === 0x04034b50;
  if (!zip) {
    if (buf.length >= 8 && buf.readUInt32BE(0) === 0xd0cf11e0) throw new SheetFileError(415, 'Este é um Excel antigo (.xls). Salve como .xlsx ou .csv e envie de novo.');
    const text = buf.toString('utf8');
    if (/[\u0000-\u0008]/.test(text.slice(0, 2000))) throw new SheetFileError(415, 'Use uma planilha do Excel (.xlsx) ou um arquivo .csv.');
    return pickColumn(csvRows(text));
  }
  const { wb } = await loadLimitedWorkbook(buf, LIST_MAX + 1);
  const ws = wb.worksheets[0];
  if (!ws) throw new SheetFileError(400, MSG.unreadable);
  const rows = [];
  for (let r = 1; r <= Math.min(ws.rowCount, LIST_MAX + 1); r++) {
    const row = ws.getRow(r), cells = [];
    for (let c = 1; c <= MAX_COL; c++) cells.push(cellText(row.getCell(c).value));
    rows.push(cells);
  }
  return pickColumn(rows);
}

module.exports = { readNameList, readQuestionsSheet, buildTemplate, SheetFileError, MSG, MAX_BYTES, colLetters };
