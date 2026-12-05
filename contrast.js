// Contraste de cores pela fórmula da WCAG 2.1. Implementação ÚNICA, usada no navegador (servida em /js/contrast.js,
// expõe window.Contrast) e nos testes node:test (require('./contrast')). Não copie a fórmula para outro arquivo.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Contrast = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // "#rgb", "#rrggbb" (com ou sem "#") -> [r, g, b] de 0 a 255; null se não for hexadecimal válido
  function parseHex(v) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(v == null ? '' : v).trim());
    if (!m) return null;
    const h = m[1].length === 3 ? m[1].replace(/./g, c => c + c) : m[1];
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  }

  // luminância relativa (0 = preto, 1 = branco)
  function luminance(color) {
    const rgb = Array.isArray(color) ? color : parseHex(color);
    if (!rgb) throw new Error(`Cor inválida: ${color}`);
    const [r, g, b] = rgb.map(c => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  // razão de contraste a partir de duas luminâncias relativas (ex.: luminância média de um logo)
  function contrastFromLuminance(la, lb) {
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  // razão de contraste entre duas cores (1 a 21)
  function contrastRatio(a, b) {
    return contrastFromLuminance(luminance(a), luminance(b));
  }

  // cor translúcida (rgba) aplicada sobre um fundo opaco -> [r, g, b]
  function blend(top, alpha, bottom) {
    const t = Array.isArray(top) ? top : parseHex(top);
    const u = Array.isArray(bottom) ? bottom : parseHex(bottom);
    return t.map((c, i) => Math.round(c * alpha + u[i] * (1 - alpha)));
  }

  return { parseHex, luminance, contrastRatio, contrastFromLuminance, blend };
}));
