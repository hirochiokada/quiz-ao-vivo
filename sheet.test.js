'use strict';
// Leitor da planilha de perguntas (3.3.0, X01) e modelo para baixar (X09). Os .xlsx são gerados no próprio teste.
const { test } = require('node:test');
const assert = require('node:assert');
const zlib = require('zlib');
const ExcelJS = require('exceljs');
const { readQuestionsSheet, buildTemplate, SheetFileError } = require('./sheet');

const HEADER = ['Pergunta', 'A', 'B', 'C', 'D', 'E', 'F', 'Correta', 'Tempo', 'Pontos'];
// rows: lista de linhas a partir da 1 (cabeçalho incluído); sheets extras: { nome: linhas }
async function xlsx(rows, { name = 'Perguntas', extra = {} } = {}) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(name);
  rows.forEach((r, i) => { if (r) ws.getRow(i + 1).values = r; });
  for (const [n, rs] of Object.entries(extra)) { const s = wb.addWorksheet(n); rs.forEach(r => s.addRow(r)); }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const q = (text, a, b, c, correct, more = {}) => {
  const r = [text, a, b, c, more.D ?? null, more.E ?? null, more.F ?? null, correct, more.tempo ?? null, more.pontos ?? null];
  return r;
};
const read = async (rows, opts) => readQuestionsSheet(await xlsx(rows, opts));
const correctLetters = qq => qq.options.map((o, i) => (o.correct ? 'ABCDEF'[i] : null)).filter(Boolean).join('');

test('X01: planilha válida com resposta única e várias corretas, na ordem da planilha, 20 s e 1000 pontos', async () => {
  const r = await read([HEADER, q('Capital?', 'Rio', 'Brasília', 'SP', 'B'), q('Sul?', 'PR', 'BA', 'SC', 'A,C')]);
  assert.ok(!r.errors, JSON.stringify(r.errors));
  assert.strictEqual(r.questions.length, 2);
  const [a, b] = r.questions;
  assert.strictEqual(a.text, 'Capital?');
  assert.strictEqual(a.options.length, 3);
  assert.strictEqual(correctLetters(a), 'B');
  assert.strictEqual(a.multiple, false);
  assert.strictEqual(correctLetters(b), 'AC');
  assert.strictEqual(b.multiple, true);
  for (const x of r.questions) { assert.strictEqual(x.timeLimit, 20); assert.strictEqual(x.points, 1000); assert.strictEqual(x.image, null); assert.ok(x.id); }
  assert.deepStrictEqual(r.warnings, []);
  assert.deepStrictEqual(r.rows, [2, 3]);
});

test('X01: formatos aceitos em Correta (B, c, A,C, A;C, A C, AC)', async () => {
  const cases = { B: ['B', false], c: ['C', false], 'A,C': ['AC', true], 'A;C': ['AC', true], 'A C': ['AC', true], AC: ['AC', true] };
  const rows = [HEADER, ...Object.keys(cases).map(v => q('P', 'x', 'y', 'z', v))];
  const r = await read(rows);
  assert.ok(!r.errors, JSON.stringify(r.errors));
  Object.values(cases).forEach(([letters, multiple], i) => {
    assert.strictEqual(correctLetters(r.questions[i]), letters);
    assert.strictEqual(r.questions[i].multiple, multiple);
  });
});

test('X01: colunas achadas pelo cabeçalho (fora de ordem, maiúsculas e acentos); erro cita a letra real', async () => {
  const r = await read([['CORRETA', 'Pérgunta', 'b', 'a', 'Tempo'], ['A', 'P1', 'Beta', 'Alfa', 30]]);
  assert.ok(!r.errors, JSON.stringify(r.errors));
  assert.deepStrictEqual(r.questions[0].options.map(o => o.text), ['Alfa', 'Beta']);
  assert.strictEqual(correctLetters(r.questions[0]), 'A');
  assert.strictEqual(r.questions[0].timeLimit, 30);
  const e = await read([['CORRETA', 'Pérgunta', 'b', 'a'], ['A', null, 'Beta', 'Alfa']]);
  assert.deepStrictEqual(e.errors, ['Linha 2, coluna B (Pergunta): escreva a pergunta.']);
});

test('X01: linha inteiramente vazia é ignorada; espaços nas pontas, números e datas viram o texto exibido', async () => {
  const r = await read([HEADER, q('Um', 'a', 'b', null, 'A'), null, q('  Ano? ', 1990, 2.5, new Date(Date.UTC(2024, 2, 5)), 'A')]);
  assert.ok(!r.errors, JSON.stringify(r.errors));
  assert.strictEqual(r.questions.length, 2);
  assert.deepStrictEqual(r.warnings, []);
  assert.strictEqual(r.questions[1].text, 'Ano?');
  assert.deepStrictEqual(r.questions[1].options.map(o => o.text), ['1990', '2,5', '05/03/2024']);
  const s = await read([HEADER, q('P', ' 1990 ', 'b', null, ' b ')]);
  assert.strictEqual(s.questions[0].options[0].text, '1990');
  assert.strictEqual(correctLetters(s.questions[0]), 'B');
});

test('X01: erros por linha com linha, coluna e cabeçalho (nada é devolvido)', async () => {
  const long = n => 'x'.repeat(n);
  const cases = [
    [q(null, 'a', 'b', null, 'A'), 'Linha 5, coluna A (Pergunta): escreva a pergunta.'],
    [q(long(612), 'a', 'b', null, 'A'), 'Linha 5, coluna A (Pergunta): o texto tem 612 caracteres; o máximo é 500.'],
    [q('P', null, 'b', null, 'B'), 'Linha 5, coluna B (A): a alternativa A é obrigatória.'],
    [q('P', 'a', null, null, 'A'), 'Linha 5, coluna C (B): a alternativa B é obrigatória.'],
    [q('P', 'a', 'b', long(230), 'A'), 'Linha 5, coluna D (C): a alternativa tem 230 caracteres; o máximo é 200.'],
    [q('P', 'a', 'b', null, 'A', { D: 'd' }), 'Linha 5, coluna D (C): a alternativa C está vazia, mas a D está preenchida. Preencha sem pular colunas.'],
    [q('P', 'a', 'b', 'c', null), 'Linha 5, coluna H (Correta): informe a letra da resposta certa (ex.: B, ou A,C para várias).'],
    [q('P', 'a', 'b', 'c', 'G'), 'Linha 5, coluna H (Correta): "G" não é válido. Use letras de A a F (ex.: B, ou A,C).'],
    [q('P', 'a', 'b', 'c', 'D'), 'Linha 5, coluna H (Correta): a correta é D, mas a alternativa D está vazia.'],
  ];
  for (const [row, msg] of cases) {
    const r = await read([HEADER, q('ok', 'a', 'b', null, 'A'), q('ok', 'a', 'b', null, 'A'), q('ok', 'a', 'b', null, 'A'), row]);
    assert.deepStrictEqual(r.errors, [msg]);
    assert.strictEqual(r.questions, undefined);
  }
});

test('X01: vários erros saem todos, ordenados por linha (tudo ou nada)', async () => {
  const rows = [HEADER];
  for (let i = 2; i <= 12; i++) rows.push(q(`P${i}`, 'a', 'b', null, 'A'));
  rows[11] = q('P12', 'a', 'b', null, null);  // linha 12
  rows[4] = q(null, 'a', 'b', null, 'A');     // linha 5
  rows[7] = q('P8', null, 'b', null, 'A');    // linha 8
  const r = await read(rows);
  assert.deepStrictEqual(r.errors.map(e => e.split(',')[0]), ['Linha 5', 'Linha 8', 'Linha 12']);
  assert.strictEqual(r.questions, undefined);
});

test('X01: avisos de Tempo e Pontos ajustados ou não numéricos (não bloqueiam)', async () => {
  const cases = [
    [{ tempo: 3 }, 'timeLimit', 5, 'Linha 4, coluna I (Tempo): 3 s ajustado para 5 s, o mínimo.'],
    [{ tempo: 300 }, 'timeLimit', 120, 'Linha 4, coluna I (Tempo): 300 s ajustado para 120 s, o máximo.'],
    [{ tempo: 'rápido' }, 'timeLimit', 20, 'Linha 4, coluna I (Tempo): "rápido" não é um número; usamos 20 s.'],
    [{ pontos: 150000 }, 'points', 100000, 'Linha 4, coluna J (Pontos): 150000 ajustado para 100000, o máximo.'],
    [{ pontos: -5 }, 'points', 0, 'Linha 4, coluna J (Pontos): -5 ajustado para 0, o mínimo.'],
    [{ pontos: 'mil' }, 'points', 1000, 'Linha 4, coluna J (Pontos): "mil" não é um número; usamos 1000.'],
  ];
  for (const [more, field, value, msg] of cases) {
    const r = await read([HEADER, q('a', 'a', 'b', null, 'A'), q('b', 'a', 'b', null, 'A'), q('c', 'a', 'b', null, 'A', more)]);
    assert.ok(!r.errors, JSON.stringify(r.errors));
    assert.strictEqual(r.questions[2][field], value);
    assert.deepStrictEqual(r.warnings, [msg]);
  }
});

test('X01: sem aba Perguntas usa a primeira; cabeçalho desconhecido nas 20 colunas avisa uma vez; depois da 20ª, sem aviso', async () => {
  const head = [...HEADER, 'Observação'];
  head[24] = 'Depois da 20ª';
  const r = await read([head, [...q('P', 'a', 'b', null, 'A'), 'nota']], { name: 'Planilha1' });
  assert.ok(!r.errors, JSON.stringify(r.errors));
  assert.deepStrictEqual(r.warnings, ['Não há aba chamada Perguntas; usamos a aba "Planilha1".', 'Coluna K ("Observação") ignorada.']);
  // coluna extra ANTES das obrigatórias não empurra Pontos para fora (D-03)
  const s = await read([['Obs', ...HEADER], ['x', ...q('P', 'a', 'b', null, 'A', { pontos: 500 })]]);
  assert.strictEqual(s.questions[0].points, 500);
  assert.deepStrictEqual(s.warnings, ['Coluna A ("Obs") ignorada.']);
});

test('X01: erros do arquivo inteiro', async () => {
  assert.deepStrictEqual((await read([['x', 'y'], ['1', '2']])).errors,
    ['A linha 1 da aba Perguntas precisa do cabeçalho do modelo: Pergunta, A, B, C, D, E, F, Correta, Tempo, Pontos. Baixe o Modelo de planilha para conferir.']);
  assert.deepStrictEqual((await read([['Pergunta', 'A', 'B'], ['P', 'a', 'b']])).errors,
    ['Falta a coluna "Correta" na linha 1 da aba Perguntas. Baixe o Modelo de planilha para conferir.']);
  assert.deepStrictEqual((await read([HEADER])).errors,
    ['A planilha não tem perguntas. Escreva a partir da linha 2 da aba Perguntas e salve antes de enviar.']);
  assert.deepStrictEqual((await read([[...HEADER, 'correta'], q('P', 'a', 'b', null, 'A')])).errors,
    ['A coluna "Correta" aparece duas vezes na linha 1.']);
  const rows = [HEADER];
  for (let i = 0; i < 201; i++) rows.push(q(`P${i}`, 'a', 'b', null, 'A'));
  assert.deepStrictEqual((await read(rows)).errors, ['Linha 202: o limite é de 200 perguntas por quiz. Apague as linhas a mais.']);
  rows.pop();
  const ok = await read(rows);
  assert.ok(!ok.errors);
  assert.strictEqual(ok.questions.length, 200);
});

test('X01/X04: arquivo que não é .xlsx: .xls, .csv e .ods recusados (415); corrompido ou vazio (400)', async () => {
  const fail = async buf => { try { await readQuestionsSheet(buf); } catch (e) { assert.ok(e instanceof SheetFileError); return [e.status, e.message]; } assert.fail('deveria recusar'); };
  const FORMAT = 'Salve como Excel (.xlsx) e envie de novo. No Google Planilhas: Arquivo › Fazer download › Microsoft Excel (.xlsx).';
  const UNREADABLE = 'Não foi possível ler esta planilha. Salve no Excel (Ctrl+S), feche o arquivo e envie de novo.';
  assert.deepStrictEqual(await fail(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0])), [415, FORMAT]);
  assert.deepStrictEqual(await fail(Buffer.from('Pergunta;A;B;Correta\nP;a;b;A\n')), [415, FORMAT]);
  assert.deepStrictEqual(await fail(zip([['mimetype', 'application/vnd.oasis.opendocument.spreadsheet'], ['content.xml', '<x/>']])), [415, FORMAT]);
  assert.deepStrictEqual(await fail(Buffer.alloc(0)), [400, UNREADABLE]);
  const good = await xlsx([HEADER, q('P', 'a', 'b', null, 'A')]);
  assert.deepStrictEqual(await fail(good.subarray(0, good.length - 200)), [400, UNREADABLE]);
});

// .zip com deflate, para montar arquivos forjados
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {
  const parts = [], cds = [];
  let off = 0;
  for (const [name, content] of files) {
    const raw = Buffer.isBuffer(content) ? content : Buffer.from(content), data = zlib.deflateRawSync(raw), nb = Buffer.from(name);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc32(raw), 14);
    lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nb.length, 26);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(crc32(raw), 16);
    cd.writeUInt32LE(data.length, 20); cd.writeUInt32LE(raw.length, 24); cd.writeUInt16LE(nb.length, 28); cd.writeUInt32LE(off, 42);
    parts.push(lh, nb, data); cds.push(cd, nb); off += 30 + nb.length + data.length;
  }
  const cd = Buffer.concat(cds), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}

test('X01: arquivo forjado com 100 000 linhas e 500 colunas (< 1 MB) responde o erro de limite em menos de 2 s', async () => {
  const col = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
  const is = t => `t="inlineStr"><is><t>${t}</t></is></c>`;
  const header = HEADER.map((h, i) => `<c r="${col(i + 1)}1" ${is(h)}`).join('');
  const wide = '<c/>'.repeat(4) + '<c><v>1</v></c>'.repeat(490); // células sem r (posição implícita), da coluna I em diante
  // linhas sem r (numeração implícita), para o arquivo forjado caber em menos de 1 MB
  const rowXml = n => `<row><c ${is('P')}<c ${is('a')}<c ${is('b')}<c/><c/><c/><c/><c ${is('A')}${n < 400 ? wide : ''}</row>`;
  const chunks = ['<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:SF100000"/><sheetData>', `<row r="1">${header}</row>`];
  for (let n = 2; n <= 100000; n++) chunks.push(rowXml(n));
  chunks.push('</sheetData></worksheet>');
  const buf = zip([
    ['[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Perguntas" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml', Buffer.from(chunks.join(''))],
  ]);
  assert.ok(buf.length < 1024 * 1024, `arquivo com ${buf.length} bytes`);
  const t0 = Date.now();
  const r = await readQuestionsSheet(buf);
  const ms = Date.now() - t0;
  assert.deepStrictEqual(r.errors, ['Linha 202: o limite é de 200 perguntas por quiz. Apague as linhas a mais.']);
  assert.ok(ms < 2000, `levou ${ms} ms`);
});

test('X09: modelo com abas Perguntas, Como usar e Configurações; reimportado sem mudança dá 2 perguntas corretas', async () => {
  const buf = await buildTemplate();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  assert.deepStrictEqual(wb.worksheets.map(w => w.name), ['Perguntas', 'Como usar', 'Configurações']);
  const p = wb.getWorksheet('Perguntas');
  assert.deepStrictEqual(p.getRow(1).values.slice(1), HEADER);
  assert.strictEqual(p.getRow(1).height, 24);
  assert.strictEqual(p.getColumn(1).width, 60);
  assert.strictEqual(p.getColumn(8).width, 11);
  assert.strictEqual(p.getCell('A1').fill.fgColor.argb, 'FFE8EAF6');
  assert.strictEqual(p.getCell('C1').fill.fgColor.argb, 'FFE8EAF6');
  assert.strictEqual(p.getCell('D1').fill.fgColor.argb, 'FFF3F4F6');
  assert.strictEqual(p.getCell('H3').value, 'A,C');
  assert.strictEqual(wb.getWorksheet('Como usar').getCell('A1').value, 'Como montar o quiz durante a reunião');
  const cfg = wb.getWorksheet('Configurações');
  assert.strictEqual(cfg.rowCount, 13); // 4.2 (C03, DC-09): + "Mostrar pergunta no celular"
  assert.deepStrictEqual(cfg.getRow(6).values.slice(1), ['Pontuação por tempo', 'Não', 'Sim ou Não']);

  const r = await readQuestionsSheet(buf);
  assert.ok(!r.errors, JSON.stringify(r.errors));
  assert.strictEqual(r.questions.length, 2);
  assert.strictEqual(correctLetters(r.questions[0]), 'B');
  assert.strictEqual(r.questions[0].multiple, false);
  assert.strictEqual(correctLetters(r.questions[1]), 'AC');
  assert.strictEqual(r.questions[1].multiple, true);
  r.questions.forEach(x => { assert.strictEqual(x.timeLimit, 20); assert.strictEqual(x.points, 1000); });
  assert.deepStrictEqual(r.warnings, []);
  assert.strictEqual(r.hasSettingsSheet, true);
});

// ---------- achados do QA (3.3.0)
test('X01 (QA 1): Correta aceita " e " como separador; palavras e letras fora de A–F são recusadas; "AC" continua valendo', async () => {
  const ok = { 'A e C': 'AC', 'a e c': 'AC', 'B e D': 'BD', AC: 'AC', 'A, C e D': 'ACD' };
  // "E" maiúsculo é sempre a letra E: "A E C" = A, E e C (nunca some uma letra em silêncio)
  const upper = await read([HEADER, q('P', 'a', 'b', 'c', 'A E C', { D: 'd', E: 'e' })]);
  assert.ok(!upper.errors, JSON.stringify(upper.errors));
  assert.strictEqual(correctLetters(upper.questions[0]), 'ACE');
  const r = await read([HEADER, ...Object.keys(ok).map(v => q('P', 'a', 'b', 'c', v, { D: 'd' }))]);
  assert.ok(!r.errors, JSON.stringify(r.errors));
  Object.values(ok).forEach((letters, i) => { assert.strictEqual(correctLetters(r.questions[i]), letters); assert.strictEqual(r.questions[i].multiple, true); });
  for (const v of ['letra B', 'A,X', 'A ou C', 'B.']) {
    const e = await read([HEADER, q('P', 'a', 'b', 'c', v)]);
    assert.deepStrictEqual(e.errors, [`Linha 2, coluna H (Correta): "${v}" não é válido. Use letras de A a F (ex.: B, ou A,C).`], v);
  }
});

test('X01 (QA 2): nota numa coluna desconhecida depois do limite não esconde a pergunta da linha seguinte', async () => {
  const rows = [[...HEADER, 'Obs']];
  for (let i = 0; i < 200; i++) rows.push(q(`P${i}`, 'a', 'b', null, 'A'));
  rows.push([null, null, null, null, null, null, null, null, null, null, 'só uma nota']); // linha 202, coluna K
  const onlyNote = await read(rows);
  assert.ok(!onlyNote.errors, JSON.stringify(onlyNote.errors));
  assert.strictEqual(onlyNote.questions.length, 200);
  rows.push(q('Pergunta 201', 'a', 'b', null, 'A')); // linha 203
  assert.deepStrictEqual((await read(rows)).errors, ['Linha 203: o limite é de 200 perguntas por quiz. Apague as linhas a mais.']);
});

test('X01 (QA 4): textos compartilhados acima de 8 MB descompactados: mensagem neutra, sem citar 1 MB', async () => {
  const ct = '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/></Types>';
  const buf = zip([
    ['[Content_Types].xml', ct],
    ['_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Perguntas" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/sharedStrings.xml', Buffer.from('<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + '<si><t>texto repetido</t></si>'.repeat(400000) + '</sst>')],
  ]);
  assert.ok(buf.length < 1024 * 1024);
  await assert.rejects(readQuestionsSheet(buf), e => e instanceof SheetFileError && e.status === 413
    && e.message === 'A planilha é grande demais para ser lida. Apague abas ou linhas que não são usadas e envie de novo.' && !/1 MB/.test(e.message));
});
