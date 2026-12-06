'use strict';
// Subconjunto latino de uma fonte TrueType (inclusive variável), sem dependências, para caber no teto de peso da 3.1.0.
// Estratégia simples e segura: os glifos fora do subconjunto ficam VAZIOS, mas a numeração dos glifos não muda.
// Assim GSUB, GPOS (kerning), GDEF, HVAR e os demais dados que citam glifos por número continuam válidos sem reescrita.
//  - mantém: os caracteres de CHARS + componentes de glifos compostos + saídas das substituições ativas por padrão
//    (ccmp, locl, liga, calt, rvrn…) e números (tnum, lnum, pnum);
//  - refaz: cmap (formato 4, só o subconjunto), glyf/loca, gvar (variações só dos glifos mantidos), post (formato 3);
//  - --sem-hinting: remove instruções TrueType (fpgm, prep, cvt, cvar e as instruções de cada glifo).
// Atenção à licença: só use em fontes SEM "Reserved Font Name" no OFL.txt (subconjunto é uma versão modificada).
//
// Uso: node tools/subset.js <entrada.ttf> <saida.ttf> [--sem-hinting]
//      node tools/woff2.js <saida.ttf> fonts/<nome>.woff2
const fs = require('fs');
const { readSfnt } = require('./woff2');

// Latim básico, Latim-1 e a pontuação tipográfica comum em português
const CHARS = [];
for (let c = 0x20; c <= 0x7e; c++) CHARS.push(c);
for (let c = 0xa0; c <= 0xff; c++) CHARS.push(c);
CHARS.push(0x152, 0x153, 0x2013, 0x2014, 0x2018, 0x2019, 0x201a, 0x201c, 0x201d, 0x201e, 0x2022, 0x2026, 0x2039, 0x203a, 0x20ac, 0x2122);

const FEATURES = new Set(['ccmp', 'locl', 'rlig', 'liga', 'clig', 'calt', 'rvrn', 'tnum', 'lnum', 'pnum']);

// ---------- cmap: código -> glifo (formatos 4 e 12)
function cmapMap(cmap) {
  const map = new Map();
  const n = cmap.readUInt16BE(2);
  for (let i = 0; i < n; i++) {
    const off = cmap.readUInt32BE(4 + i * 8 + 4);
    const fmt = cmap.readUInt16BE(off);
    if (fmt === 4) {
      const segX2 = cmap.readUInt16BE(off + 6);
      const ends = off + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
      for (let s = 0; s < segX2; s += 2) {
        const end = cmap.readUInt16BE(ends + s), start = cmap.readUInt16BE(starts + s);
        const delta = cmap.readInt16BE(deltas + s), ro = cmap.readUInt16BE(ranges + s);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let g;
          if (!ro) g = (c + delta) & 0xffff;
          else {
            const at = ranges + s + ro + (c - start) * 2;
            g = cmap.readUInt16BE(at);
            if (g) g = (g + delta) & 0xffff;
          }
          if (g && !map.has(c)) map.set(c, g);
        }
      }
    } else if (fmt === 12) {
      const groups = cmap.readUInt32BE(off + 12);
      for (let k = 0; k < groups; k++) {
        const go = off + 16 + k * 12;
        const a = cmap.readUInt32BE(go), b = cmap.readUInt32BE(go + 4), g0 = cmap.readUInt32BE(go + 8);
        for (let c = a; c <= b; c++) if (!map.has(c)) map.set(c, g0 + c - a);
      }
    }
  }
  return map;
}

// cmap nova, formato 4 (um segmento por caractere com delta), para Unicode BMP (0/3) e Windows (3/1)
function buildCmap(pairs) {
  pairs = pairs.filter(([c]) => c <= 0xfffe).sort((a, b) => a[0] - b[0]);
  const segs = pairs.map(([c, g]) => ({ start: c, end: c, delta: (g - c) & 0xffff }));
  // junta caracteres consecutivos com o mesmo delta
  const merged = [];
  for (const s of segs) {
    const last = merged[merged.length - 1];
    if (last && last.end + 1 === s.start && last.delta === s.delta) last.end = s.end; else merged.push({ ...s });
  }
  merged.push({ start: 0xffff, end: 0xffff, delta: 1 });
  const segCount = merged.length;
  const len = 16 + segCount * 8;
  const t = Buffer.alloc(len);
  let entrySel = Math.floor(Math.log2(segCount)), searchRange = 2 * Math.pow(2, entrySel);
  t.writeUInt16BE(4, 0); t.writeUInt16BE(len, 2); t.writeUInt16BE(0, 4);
  t.writeUInt16BE(segCount * 2, 6); t.writeUInt16BE(searchRange, 8); t.writeUInt16BE(entrySel, 10); t.writeUInt16BE(segCount * 2 - searchRange, 12);
  merged.forEach((s, i) => {
    t.writeUInt16BE(s.end, 14 + i * 2);
    t.writeUInt16BE(s.start, 16 + segCount * 2 + i * 2);
    t.writeUInt16BE(s.delta, 16 + segCount * 4 + i * 2);
    t.writeUInt16BE(0, 16 + segCount * 6 + i * 2);
  });
  const head = Buffer.alloc(4 + 2 * 8);
  head.writeUInt16BE(0, 0); head.writeUInt16BE(2, 2);
  head.writeUInt16BE(0, 4); head.writeUInt16BE(3, 6); head.writeUInt32BE(20, 8);
  head.writeUInt16BE(3, 12); head.writeUInt16BE(1, 14); head.writeUInt32BE(20, 16);
  return Buffer.concat([head, t]);
}

// ---------- GSUB: fecho das substituições ativas por padrão
function coverage(t, off) {
  const fmt = t.readUInt16BE(off), out = [];
  if (fmt === 1) { const n = t.readUInt16BE(off + 2); for (let i = 0; i < n; i++) out.push(t.readUInt16BE(off + 4 + i * 2)); }
  else if (fmt === 2) {
    const n = t.readUInt16BE(off + 2);
    for (let i = 0; i < n; i++) { const r = off + 4 + i * 6; for (let g = t.readUInt16BE(r); g <= t.readUInt16BE(r + 2); g++) out.push(g); }
  }
  return out; // índice na lista = índice de cobertura
}
function gsubLookups(t) {
  const featureList = t.readUInt16BE(6), lookupList = t.readUInt16BE(8);
  const used = new Set(), any = new Set();
  const nf = t.readUInt16BE(featureList);
  for (let i = 0; i < nf; i++) {
    const r = featureList + 2 + i * 6, tag = t.toString('latin1', r, r + 4), fo = featureList + t.readUInt16BE(r + 4);
    const n = t.readUInt16BE(fo + 2);
    for (let k = 0; k < n; k++) { const li = t.readUInt16BE(fo + 4 + k * 2); any.add(li); if (FEATURES.has(tag)) used.add(li); }
  }
  const nl = t.readUInt16BE(lookupList), lookups = [];
  for (let i = 0; i < nl; i++) {
    // lookups citados só por outros lookups (contextuais) ou por variações de feature entram por segurança
    if (!used.has(i) && any.has(i)) continue;
    const lo = lookupList + t.readUInt16BE(lookupList + 2 + i * 2);
    let type = t.readUInt16BE(lo);
    const n = t.readUInt16BE(lo + 4);
    for (let k = 0; k < n; k++) {
      let so = lo + t.readUInt16BE(lo + 6 + k * 2), st = type;
      if (type === 7) { st = t.readUInt16BE(so + 2); so += t.readUInt32BE(so + 4); }
      lookups.push({ type: st, off: so });
    }
  }
  return lookups;
}
function gsubStep(t, lookups, keep) {
  let added = false;
  const add = g => { if (!keep.has(g)) { keep.add(g); added = true; } };
  for (const { type, off } of lookups) {
    const fmt = t.readUInt16BE(off);
    if (type < 1 || type > 4) continue;
    const cov = coverage(t, off + t.readUInt16BE(off + 2));
    cov.forEach((g, ci) => {
      if (!keep.has(g)) return;
      if (type === 1) add(fmt === 1 ? (g + t.readInt16BE(off + 4)) & 0xffff : t.readUInt16BE(off + 6 + ci * 2));
      else if (type === 2 || type === 3) {
        const so = off + t.readUInt16BE(off + 6 + ci * 2), n = t.readUInt16BE(so);
        for (let k = 0; k < n; k++) add(t.readUInt16BE(so + 2 + k * 2));
      } else if (type === 4) {
        const so = off + t.readUInt16BE(off + 6 + ci * 2), n = t.readUInt16BE(so);
        for (let k = 0; k < n; k++) {
          const lo = so + t.readUInt16BE(so + 2 + k * 2), lig = t.readUInt16BE(lo), comps = t.readUInt16BE(lo + 2);
          let all = true;
          for (let c = 1; c < comps; c++) if (!keep.has(t.readUInt16BE(lo + 4 + (c - 1) * 2))) all = false;
          if (all) add(lig);
        }
      }
    });
  }
  return added;
}

// ---------- GPOS: refeito só com o kerning (PairPos) dos glifos mantidos
// Os acentos do subconjunto são glifos prontos (á, ç…): posicionamento de marcas (mark/mkmk) não é usado e sai.
// As variações do kerning (tabelas Device de índice de variação, em GDEF) são copiadas como estão.
const u16 = v => { const b = Buffer.alloc(2); b.writeUInt16BE(v & 0xffff); return b; };
const u32 = v => { const b = Buffer.alloc(4); b.writeUInt32BE(v >>> 0); return b; };
function deviceBytes(t, off) {
  const start = t.readUInt16BE(off), end = t.readUInt16BE(off + 2), fmt = t.readUInt16BE(off + 4);
  if (fmt === 0x8000) return t.subarray(off, off + 6);
  const bits = { 1: 2, 2: 4, 3: 8 }[fmt] || 0;
  return t.subarray(off, off + 6 + Math.ceil(((end - start + 1) * bits) / 16) * 2);
}
const vrSize = fmt => { let n = 0; for (let b = fmt; b; b >>= 1) n += b & 1; return n * 2; };
// lê um ValueRecord e devolve uma função que o escreve com as tabelas Device reposicionadas
function valueRecord(t, p, fmt, sub, devs) {
  const fields = [];
  for (let bit = 1; bit <= 0x80; bit <<= 1) {
    if (!(fmt & bit)) continue;
    const v = t.readUInt16BE(p); p += 2;
    fields.push(bit >= 0x10 && v ? { dev: devs.add(deviceBytes(t, sub + v), sub + v) } : { v: bit >= 0x10 ? 0 : v });
  }
  return () => Buffer.concat(fields.map(f => u16(f.dev ? devs.offset(f.dev) : f.v)));
}
function deviceStore() {
  const list = [], byOld = new Map();
  let base = 0;
  return {
    add(bytes, old) { if (!byOld.has(old)) { byOld.set(old, list.length); list.push(bytes); } return byOld.get(old) + 1; },
    setBase(b) { base = b; },
    offset(id) { let o = base; for (let i = 0; i < id - 1; i++) o += list[i].length; if (o > 0xffff) throw new Error('GPOS: deslocamento de Device grande demais'); return o; },
    bytes() { return Buffer.concat(list); },
  };
}
const coverageTable = glyphs => Buffer.concat([u16(1), u16(glyphs.length), ...glyphs.map(u16)]);
function classDefTable(map) { // Map glifo -> classe (> 0)
  const gs = [...map.keys()].sort((a, b) => a - b), ranges = [];
  for (const g of gs) {
    const last = ranges[ranges.length - 1];
    if (last && last.end + 1 === g && last.cls === map.get(g)) last.end = g; else ranges.push({ start: g, end: g, cls: map.get(g) });
  }
  return Buffer.concat([u16(2), u16(ranges.length), ...ranges.map(r => Buffer.concat([u16(r.start), u16(r.end), u16(r.cls)]))]);
}
function classDefRead(t, off) {
  const map = new Map(), fmt = t.readUInt16BE(off);
  if (fmt === 1) { const s = t.readUInt16BE(off + 2), n = t.readUInt16BE(off + 4); for (let i = 0; i < n; i++) { const c = t.readUInt16BE(off + 6 + i * 2); if (c) map.set(s + i, c); } }
  else if (fmt === 2) { const n = t.readUInt16BE(off + 2); for (let i = 0; i < n; i++) { const r = off + 4 + i * 6; for (let g = t.readUInt16BE(r); g <= t.readUInt16BE(r + 2); g++) if (t.readUInt16BE(r + 4)) map.set(g, t.readUInt16BE(r + 4)); } }
  return map;
}
// monta tabela = cabeçalho (com offsets calculados) + partes, offsets relativos ao início da tabela
function layout(headerFn, parts) {
  let size = headerFn(parts.map(() => 0)).length;
  const offs = parts.map(p => { const o = size; size += p.length; return o; });
  return Buffer.concat([headerFn(offs), ...parts]);
}
function pairPos(t, sub, keep) {
  const fmt = t.readUInt16BE(sub), vf1 = t.readUInt16BE(sub + 4), vf2 = t.readUInt16BE(sub + 6);
  const cov = coverage(t, sub + t.readUInt16BE(sub + 2));
  const devs = deviceStore();
  if (fmt === 1) {
    const sets = [];
    cov.forEach((g, ci) => {
      if (!keep.has(g)) return;
      const ps = sub + t.readUInt16BE(sub + 10 + ci * 2), n = t.readUInt16BE(ps), rs = 2 + vrSize(vf1) + vrSize(vf2), recs = [];
      for (let k = 0; k < n; k++) {
        const r = ps + 2 + k * rs, second = t.readUInt16BE(r);
        if (!keep.has(second)) continue;
        const a = valueRecord(t, r + 2, vf1, sub, devs), b = valueRecord(t, r + 2 + vrSize(vf1), vf2, sub, devs);
        recs.push({ second, a, b });
      }
      if (recs.length) sets.push({ g, recs });
    });
    if (!sets.length) return null;
    const build = () => {
      const head = offs => Buffer.concat([u16(1), u16(offs[0]), u16(vf1), u16(vf2), u16(sets.length), ...offs.slice(1).map(u16)]);
      const parts = [coverageTable(sets.map(s => s.g)), ...sets.map(s => Buffer.concat([u16(s.recs.length), ...s.recs.map(r => Buffer.concat([u16(r.second), r.a(), r.b()]))]))];
      return layout(head, parts);
    };
    devs.setBase(build().length);
    return Buffer.concat([build(), devs.bytes()]);
  }
  if (fmt === 2) {
    const cd1 = classDefRead(t, sub + t.readUInt16BE(sub + 8)), cd2 = classDefRead(t, sub + t.readUInt16BE(sub + 10));
    const c1Count = t.readUInt16BE(sub + 12), c2Count = t.readUInt16BE(sub + 14);
    const first = cov.filter(g => keep.has(g));
    if (!first.length) return null;
    const used1 = [0, ...[...new Set(first.map(g => cd1.get(g) || 0))].filter(c => c).sort((a, b) => a - b)];
    const used2 = [0, ...[...new Set([...cd2].filter(([g]) => keep.has(g)).map(([, c]) => c))].sort((a, b) => a - b)];
    const map1 = new Map(), map2 = new Map();
    for (const g of first) if (cd1.get(g)) map1.set(g, used1.indexOf(cd1.get(g)));
    for (const [g, c] of cd2) if (keep.has(g)) map2.set(g, used2.indexOf(c));
    const rs = vrSize(vf1) + vrSize(vf2), rows = [];
    for (const c1 of used1) for (const c2 of used2) {
      if (c1 >= c1Count || c2 >= c2Count) throw new Error('GPOS: classe fora do intervalo');
      const r = sub + 16 + (c1 * c2Count + c2) * rs;
      rows.push({ a: valueRecord(t, r, vf1, sub, devs), b: valueRecord(t, r + vrSize(vf1), vf2, sub, devs) });
    }
    const build = () => {
      const head = offs => Buffer.concat([u16(2), u16(offs[0]), u16(vf1), u16(vf2), u16(offs[1]), u16(offs[2]), u16(used1.length), u16(used2.length), ...rows.map(r => Buffer.concat([r.a(), r.b()]))]);
      return layout(head, [coverageTable(first), classDefTable(map1), classDefTable(map2)]);
    };
    devs.setBase(build().length);
    return Buffer.concat([build(), devs.bytes()]);
  }
  return null;
}
function rebuildGpos(t, keep) {
  const scriptList = t.readUInt16BE(4), featureList = t.readUInt16BE(6), lookupList = t.readUInt16BE(8);
  // lookups novos: só PairPos (tipo 2, direto ou por extensão), mesma flag e mesmo conjunto de filtragem de marcas
  const nl = t.readUInt16BE(lookupList), newIndex = new Map(), lookups = [];
  for (let i = 0; i < nl; i++) {
    const lo = lookupList + t.readUInt16BE(lookupList + 2 + i * 2), type = t.readUInt16BE(lo), flag = t.readUInt16BE(lo + 2), n = t.readUInt16BE(lo + 4);
    const subs = [];
    for (let k = 0; k < n; k++) {
      let so = lo + t.readUInt16BE(lo + 6 + k * 2), st = type;
      if (type === 9) { st = t.readUInt16BE(so + 2); so += t.readUInt32BE(so + 4); }
      if (st !== 2) continue;
      const b = pairPos(t, so, keep);
      if (b) subs.push(b);
    }
    if (!subs.length) continue;
    newIndex.set(i, lookups.length);
    lookups.push({ flag, subs, mfs: flag & 0x10 ? t.readUInt16BE(lo + 6 + n * 2) : null });
  }
  // FeatureList: mesmas features (o ScriptList continua apontando para os mesmos índices), lookups remapeados
  const nf = t.readUInt16BE(featureList), feats = [];
  for (let i = 0; i < nf; i++) {
    const r = featureList + 2 + i * 6, fo = featureList + t.readUInt16BE(r + 4), n = t.readUInt16BE(fo + 2), idx = [];
    for (let k = 0; k < n; k++) { const li = t.readUInt16BE(fo + 4 + k * 2); if (newIndex.has(li)) idx.push(newIndex.get(li)); }
    feats.push({ tag: t.subarray(r, r + 4), data: Buffer.concat([u16(0), u16(idx.length), ...idx.map(u16)]) });
  }
  const featBuf = layout(offs => Buffer.concat([u16(nf), ...feats.map((f, i) => Buffer.concat([f.tag, u16(offs[i])]))]), feats.map(f => f.data));
  // ScriptList: refeito (mesmo conteúdo, sem depender do tamanho da tabela original)
  const langSys = o => { const n = t.readUInt16BE(o + 4); return Buffer.from(t.subarray(o, o + 6 + n * 2)); };
  const ns = t.readUInt16BE(scriptList), scripts = [];
  for (let i = 0; i < ns; i++) {
    const r = scriptList + 2 + i * 6, so = scriptList + t.readUInt16BE(r + 4);
    const def = t.readUInt16BE(so), nls = t.readUInt16BE(so + 2), langs = [];
    for (let k = 0; k < nls; k++) { const lr = so + 4 + k * 6; langs.push({ tag: t.subarray(lr, lr + 4), data: langSys(so + t.readUInt16BE(lr + 4)) }); }
    const parts = [...(def ? [langSys(so + def)] : []), ...langs.map(l => l.data)];
    const data = layout(offs => Buffer.concat([u16(def ? offs[0] : 0), u16(langs.length), ...langs.map((l, k) => Buffer.concat([l.tag, u16(offs[k + (def ? 1 : 0)])]))]), parts);
    scripts.push({ tag: t.subarray(r, r + 4), data });
  }
  const scriptBuf = layout(offs => Buffer.concat([u16(ns), ...scripts.map((s, i) => Buffer.concat([s.tag, u16(offs[i])]))]), scripts.map(s => s.data));
  // LookupList com subtabelas por extensão (tipo 9, deslocamento de 32 bits): sem limite de 64 KB
  const extHeaders = [], payload = [];
  const lookupTables = lookups.map(l => {
    const head = Buffer.concat([u16(9), u16(l.flag), u16(l.subs.length), ...l.subs.map(() => u16(0)), ...(l.mfs != null ? [u16(l.mfs)] : [])]);
    return { l, size: head.length };
  });
  const listHead = 2 + lookups.length * 2;
  let pos = listHead;
  const lookupOffs = lookupTables.map(x => { const o = pos; pos += x.size; return o; });
  const extStart = pos;
  let extCount = 0; lookups.forEach(l => { extCount += l.subs.length; });
  let dataPos = extStart + extCount * 8, e = 0;
  const lookupBufs = lookupTables.map(({ l }, li) => {
    const subOffs = l.subs.map(s => {
      const extAt = extStart + e * 8;
      extHeaders.push(Buffer.concat([u16(1), u16(2), u32(dataPos - extAt)]));
      payload.push(s); dataPos += s.length; e++;
      return extAt - lookupOffs[li];
    });
    return Buffer.concat([u16(9), u16(l.flag), u16(l.subs.length), ...subOffs.map(u16), ...(l.mfs != null ? [u16(l.mfs)] : [])]);
  });
  const lookupBuf = Buffer.concat([u16(lookups.length), ...lookupOffs.map(u16), ...lookupBufs, ...extHeaders, ...payload]);
  return layout(offs => Buffer.concat([u16(1), u16(0), u16(offs[0]), u16(offs[1]), u16(offs[2])]), [scriptBuf, featBuf, lookupBuf]);
}

// ---------- glyf: componentes dos glifos compostos e remoção de instruções
function glyphSlices(glyf, loca, longLoca, numGlyphs) {
  const at = i => (longLoca ? loca.readUInt32BE(i * 4) : loca.readUInt16BE(i * 2) * 2);
  return Array.from({ length: numGlyphs }, (_, i) => glyf.subarray(at(i), at(i + 1)));
}
function components(g) {
  const out = [];
  if (g.length < 10 || g.readInt16BE(0) >= 0) return out;
  let p = 10, flags;
  do {
    flags = g.readUInt16BE(p); out.push({ glyph: g.readUInt16BE(p + 2), at: p });
    p += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
  } while (flags & 0x20);
  return { list: out, end: p, lastFlagsAt: out.length ? out[out.length - 1].at : 0 };
}
function stripInstructions(g) {
  if (g.length < 10) return g;
  const nc = g.readInt16BE(0);
  if (nc >= 0) {
    const il = 10 + nc * 2, n = g.readUInt16BE(il);
    const out = Buffer.concat([g.subarray(0, il), Buffer.from([0, 0]), g.subarray(il + 2 + n)]);
    return out;
  }
  const c = components(g);
  const last = c.lastFlagsAt, flags = g.readUInt16BE(last);
  if (!(flags & 0x100)) return g;
  const out = Buffer.from(g.subarray(0, c.end));
  out.writeUInt16BE(flags & ~0x100, last);
  return out;
}

// ---------- gvar: mantém só as variações dos glifos do subconjunto
function rebuildGvar(gvar, keep, numGlyphs) {
  const axisCount = gvar.readUInt16BE(4), sharedCount = gvar.readUInt16BE(6), sharedOff = gvar.readUInt32BE(8);
  const glyphCount = gvar.readUInt16BE(12), flags = gvar.readUInt16BE(14), dataOff = gvar.readUInt32BE(16);
  const long = flags & 1;
  const at = i => dataOff + (long ? gvar.readUInt32BE(20 + i * 4) : gvar.readUInt16BE(20 + i * 2) * 2);
  const shared = gvar.subarray(sharedOff, sharedOff + sharedCount * axisCount * 2);
  const chunks = [];
  for (let i = 0; i < glyphCount; i++) chunks.push(keep.has(i) ? gvar.subarray(at(i), at(i + 1)) : Buffer.alloc(0));
  const headLen = 20 + (glyphCount + 1) * 4;
  const newShared = headLen;
  const newData = newShared + shared.length;
  const head = Buffer.alloc(headLen);
  gvar.copy(head, 0, 0, 8);
  head.writeUInt32BE(newShared, 8);
  head.writeUInt16BE(glyphCount, 12);
  head.writeUInt16BE(flags | 1, 14);
  head.writeUInt32BE(newData, 16);
  let o = 0;
  const padded = chunks.map(c => (c.length % 2 ? Buffer.concat([c, Buffer.alloc(1)]) : c));
  padded.forEach((c, i) => { head.writeUInt32BE(o, 20 + i * 4); o += c.length; });
  head.writeUInt32BE(o, 20 + glyphCount * 4);
  if (glyphCount !== numGlyphs) throw new Error('gvar com número de glifos diferente de maxp');
  return Buffer.concat([head, shared, ...padded]);
}

// ---------- montagem do arquivo sfnt
const checksum = b => { let s = 0; const p = Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]); for (let i = 0; i < p.length; i += 4) s = (s + p.readUInt32BE(i)) >>> 0; return s; };
function writeSfnt(flavor, tables) {
  tables = tables.slice().sort((a, b) => (a.tag < b.tag ? -1 : 1));
  const n = tables.length, entrySel = Math.floor(Math.log2(n)), searchRange = Math.pow(2, entrySel) * 16;
  const header = Buffer.alloc(12 + n * 16);
  header.writeUInt32BE(flavor, 0); header.writeUInt16BE(n, 4); header.writeUInt16BE(searchRange, 6);
  header.writeUInt16BE(entrySel, 8); header.writeUInt16BE(n * 16 - searchRange, 10);
  let off = header.length;
  const body = [];
  tables.forEach((t, i) => {
    if (t.tag === 'head') t.data.writeUInt32BE(0, 8);
    const r = 12 + i * 16;
    header.write(t.tag, r, 'latin1'); header.writeUInt32BE(checksum(t.data), r + 4);
    header.writeUInt32BE(off, r + 8); header.writeUInt32BE(t.data.length, r + 12);
    const pad = Buffer.alloc((4 - (t.data.length % 4)) % 4);
    body.push(t.data, pad); off += t.data.length + pad.length;
  });
  const out = Buffer.concat([header, ...body]);
  const head = tables.findIndex(t => t.tag === 'head');
  out.writeUInt32BE((0xb1b0afba - checksum(out)) >>> 0, out.readUInt32BE(12 + head * 16 + 8) + 8);
  return out;
}

function subset(ttf, { hinting = true } = {}) {
  const { flavor, tables } = readSfnt(ttf);
  const T = Object.fromEntries(tables.map(t => [t.tag, Buffer.from(t.data)]));
  const numGlyphs = T.maxp.readUInt16BE(4);
  const longLoca = T.head.readInt16BE(50) === 1;
  const glyphs = glyphSlices(T.glyf, T.loca, longLoca, numGlyphs);
  const cmap = cmapMap(T.cmap);
  const pairs = CHARS.filter(c => cmap.has(c)).map(c => [c, cmap.get(c)]);
  const keep = new Set([0, ...pairs.map(p => p[1])]);
  const lookups = T.GSUB ? gsubLookups(T.GSUB) : [];
  for (let changed = true; changed;) {
    changed = T.GSUB ? gsubStep(T.GSUB, lookups, keep) : false;
    for (const g of [...keep]) for (const c of (components(glyphs[g]).list || [])) if (!keep.has(c.glyph)) { keep.add(c.glyph); changed = true; }
  }
  // glyf/loca (loca longa)
  const parts = [], loca = Buffer.alloc((numGlyphs + 1) * 4);
  let o = 0;
  glyphs.forEach((g, i) => {
    let d = keep.has(i) ? g : Buffer.alloc(0);
    if (!hinting && d.length) d = stripInstructions(d);
    if (d.length % 4) d = Buffer.concat([d, Buffer.alloc(4 - (d.length % 4))]);
    loca.writeUInt32BE(o, i * 4); parts.push(d); o += d.length;
  });
  loca.writeUInt32BE(o, numGlyphs * 4);
  T.glyf = Buffer.concat(parts); T.loca = loca;
  T.head.writeInt16BE(1, 50);
  if (T.gvar) T.gvar = rebuildGvar(T.gvar, keep, numGlyphs);
  T.cmap = buildCmap(pairs);
  if (T.GPOS) T.GPOS = rebuildGpos(T.GPOS, keep);
  const post = Buffer.alloc(32); T.post.copy(post, 0, 0, 32); post.writeUInt32BE(0x00030000, 0); T.post = post;
  const drop = new Set(['DSIG', 'hdmx', 'LTSH', 'VDMX', 'kern']);
  if (!hinting) ['fpgm', 'prep', 'cvt ', 'cvar'].forEach(t => drop.add(t));
  const out = tables.filter(t => !drop.has(t.tag)).map(t => ({ tag: t.tag, data: T[t.tag] }));
  return { ttf: writeSfnt(flavor, out), kept: keep.size, numGlyphs, chars: pairs.length };
}

if (require.main === module) {
  const [, , input, output, ...flags] = process.argv;
  if (!input || !output) { console.error('Uso: node tools/subset.js <entrada.ttf> <saida.ttf> [--sem-hinting]'); process.exit(1); }
  const r = subset(fs.readFileSync(input), { hinting: !flags.includes('--sem-hinting') });
  fs.writeFileSync(output, r.ttf);
  console.log(`${input}: ${r.chars} caracteres, ${r.kept} de ${r.numGlyphs} glifos mantidos -> ${output}: ${r.ttf.length} bytes`);
}

module.exports = { subset, cmapMap, CHARS };
