'use strict';
// Conversão TTF -> WOFF2 sem dependências (só zlib/brotli do Node) e leitura de WOFF2 para os testes.
// Usa a "transformação nula" em todas as tabelas (permitida pela especificação WOFF2 1.0):
// o arquivo fica um pouco maior que o do conversor oficial, mas é válido e lido por todos os navegadores.
//
// Uso (gera a fonte servida pelo app a partir do arquivo oficial do repositório google/fonts):
//   node tools/woff2.js <entrada.ttf> fonts/atkinson-next-var.woff2
const fs = require('fs');
const zlib = require('zlib');

const KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT',
  'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT',
  'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty',
  'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];

// tabelas de um arquivo sfnt (TTF): [{ tag, data }]
function readSfnt(buf) {
  const n = buf.readUInt16BE(4);
  const tables = [];
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16;
    const tag = buf.toString('latin1', o, o + 4);
    const off = buf.readUInt32BE(o + 8), len = buf.readUInt32BE(o + 12);
    tables.push({ tag, data: buf.subarray(off, off + len) });
  }
  return { flavor: buf.readUInt32BE(0), tables };
}

const base128 = v => {
  const out = [];
  do { out.unshift(v & 0x7f); v = Math.floor(v / 128); } while (v > 0);
  return out.map((b, i) => (i < out.length - 1 ? b | 0x80 : b));
};

function encodeWoff2(ttf) {
  const { flavor, tables } = readSfnt(ttf);
  // ordem do diretório: a do sfnt (por tag), mas com loca logo depois de glyf, como no conversor oficial
  const ordered = tables.filter(t => t.tag !== 'loca');
  const loca = tables.find(t => t.tag === 'loca');
  if (loca) ordered.splice(ordered.findIndex(t => t.tag === 'glyf') + 1, 0, loca);

  const dir = [];
  for (const t of ordered) {
    const idx = KNOWN.indexOf(t.tag);
    const nullTransform = t.tag === 'glyf' || t.tag === 'loca' ? 3 : 0; // versão 3 = nula em glyf/loca; 0 = nula nas demais
    dir.push((nullTransform << 6) | (idx >= 0 ? idx : 63));
    if (idx < 0) dir.push(...Buffer.from(t.tag, 'latin1'));
    dir.push(...base128(t.data.length));
  }
  const stream = Buffer.concat(ordered.map(t => t.data));
  const compressed = zlib.brotliCompressSync(stream, {
    params: {
      [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_FONT,
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: stream.length,
    },
  });
  const sfntSize = 12 + 16 * tables.length + tables.reduce((s, t) => s + Math.ceil(t.data.length / 4) * 4, 0);
  const headerLen = 48;
  const unpadded = headerLen + dir.length + compressed.length;
  const total = Math.ceil(unpadded / 4) * 4;
  const out = Buffer.alloc(total);
  out.write('wOF2', 0, 'latin1');
  out.writeUInt32BE(flavor, 4);
  out.writeUInt32BE(total, 8);
  out.writeUInt16BE(tables.length, 12);
  out.writeUInt16BE(0, 14);
  out.writeUInt32BE(sfntSize, 16);
  out.writeUInt32BE(compressed.length, 20);
  out.writeUInt16BE(1, 24); // versão da fonte (informativa)
  out.writeUInt16BE(0, 26);
  // metadados e dados privados: nenhum (offsets/tamanhos = 0)
  Buffer.from(dir).copy(out, headerLen);
  compressed.copy(out, headerLen + dir.length);
  return out;
}

// leitura de WOFF2 com transformação nula (a que encodeWoff2 gera): { tag -> Buffer }
function decodeWoff2(buf) {
  if (buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error('não é WOFF2');
  if (buf.readUInt32BE(8) !== buf.length) throw new Error('tamanho no cabeçalho diferente do arquivo');
  const n = buf.readUInt16BE(12), compLen = buf.readUInt32BE(20);
  let p = 48;
  const readB128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const b = buf[p++]; v = v * 128 + (b & 0x7f); if (!(b & 0x80)) return v; } throw new Error('UIntBase128 inválido'); };
  const dir = [];
  for (let i = 0; i < n; i++) {
    const flags = buf[p++];
    const tag = (flags & 63) === 63 ? buf.toString('latin1', p, (p += 4)) : KNOWN[flags & 63];
    const version = flags >> 6;
    const len = readB128();
    const transformed = (tag === 'glyf' || tag === 'loca') ? version !== 3 : version !== 0;
    if (transformed) throw new Error(`tabela ${tag} com transformação (não suportada aqui)`);
    dir.push({ tag, len });
  }
  const stream = zlib.brotliDecompressSync(buf.subarray(p, p + compLen));
  const tables = {};
  let o = 0;
  for (const t of dir) { tables[t.tag] = stream.subarray(o, o + t.len); o += t.len; }
  if (o !== stream.length) throw new Error('dados descomprimidos não batem com o diretório');
  return tables;
}

// caracteres cobertos pela cmap (formatos 4 e 12)
function cmapCodepoints(cmap) {
  const n = cmap.readUInt16BE(2);
  const set = new Set();
  for (let i = 0; i < n; i++) {
    const off = cmap.readUInt32BE(4 + i * 8 + 4);
    const fmt = cmap.readUInt16BE(off);
    if (fmt === 4) {
      const segX2 = cmap.readUInt16BE(off + 6);
      const ends = off + 14, starts = ends + segX2 + 2;
      for (let s = 0; s < segX2; s += 2) {
        const end = cmap.readUInt16BE(ends + s), start = cmap.readUInt16BE(starts + s);
        for (let c = start; c <= end && c !== 0xffff; c++) set.add(c);
      }
    } else if (fmt === 12) {
      const groups = cmap.readUInt32BE(off + 12);
      for (let g = 0; g < groups; g++) {
        const go = off + 16 + g * 12;
        for (let c = cmap.readUInt32BE(go); c <= cmap.readUInt32BE(go + 4); c++) set.add(c);
      }
    }
  }
  return set;
}

// tags das features OpenType de GSUB/GPOS (ex.: 'tnum' = algarismos tabulares)
function featureTags(table) {
  const list = table.readUInt16BE(6);
  const n = table.readUInt16BE(list);
  const tags = new Set();
  for (let i = 0; i < n; i++) tags.add(table.toString('latin1', list + 2 + i * 6, list + 6 + i * 6));
  return tags;
}

// eixos de variação (fvar): [{ tag, min, def, max }]
function fvarAxes(fvar) {
  const off = fvar.readUInt16BE(4), n = fvar.readUInt16BE(8), size = fvar.readUInt16BE(10);
  const fx = o => fvar.readInt32BE(o) / 65536;
  return Array.from({ length: n }, (_, i) => {
    const o = off + i * size;
    return { tag: fvar.toString('latin1', o, o + 4), min: fx(o + 4), def: fx(o + 8), max: fx(o + 12) };
  });
}

if (require.main === module) {
  const [, , input, output] = process.argv;
  if (!input || !output) { console.error('Uso: node tools/woff2.js <entrada.ttf> <saida.woff2>'); process.exit(1); }
  const ttf = fs.readFileSync(input);
  const woff2 = encodeWoff2(ttf);
  const t = decodeWoff2(woff2);
  for (const { tag, data } of readSfnt(ttf).tables) if (!data.equals(t[tag])) throw new Error(`tabela ${tag} diferente após a conversão`);
  fs.writeFileSync(output, woff2);
  console.log(`${input}: ${ttf.length} bytes -> ${output}: ${woff2.length} bytes`);
  console.log('tabelas:', Object.keys(t).join(' '));
  if (t.fvar) console.log('eixos:', JSON.stringify(fvarAxes(t.fvar)));
  if (t.GSUB) console.log('GSUB:', [...featureTags(t.GSUB)].join(' '));
}

module.exports = { encodeWoff2, decodeWoff2, readSfnt, cmapCodepoints, featureTags, fvarAxes };
