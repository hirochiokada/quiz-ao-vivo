'use strict';
// Gera PNG RGBA (com transparência) sem dependências, para testes e para o teste de carga com marca.
// Não é servido ao navegador.
const zlib = require('zlib');

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

// pixel(x, y) -> [r, g, b, a]
function makePng(width, height, pixel) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filtro "nenhum"
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixel(x, y);
      raw.set([r, g, b, a], y * (width * 4 + 1) + 1 + x * 4);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0; // 8 bits, RGBA
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const dataUrl = (buf, type = 'image/png') => `data:${type};base64,${buf.toString('base64')}`;

// Logo de teste: retângulo arredondado colorido sobre fundo transparente.
function testLogo(width = 200, height = 80, rgb = [20, 30, 90]) {
  return makePng(width, height, (x, y) => {
    const inside = x > 10 && x < width - 10 && y > 10 && y < height - 10;
    return inside ? [...rgb, 255] : [0, 0, 0, 0];
  });
}
// Logo "pesado" (ruído: não comprime) com cerca de `kb` KB, ainda com transparência nas bordas.
function noisyLogo(kb) {
  const noise = require('crypto').randomBytes(kb * 1024 + 64);
  let i = 0;
  const rnd = () => noise[i++ % noise.length];
  const side = Math.ceil(Math.sqrt((kb * 1024) / 3.05));
  return makePng(side, side, (x, y) => (x < 4 || y < 4 ? [0, 0, 0, 0] : [rnd(), rnd(), rnd(), 255]));
}

module.exports = { makePng, dataUrl, testLogo, noisyLogo };
