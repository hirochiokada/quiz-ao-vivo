// Marca do cliente (UX-26): normalização do campo "branding" do quiz, texto automático branco/preto,
// placa branca do logo e aplicação no palco. Implementação ÚNICA, usada pelo servidor (require('./branding')),
// pelo navegador (servida em /js/branding.js, expõe window.Branding; carregar /js/contrast.js antes) e pelos testes.
// O contraste vem de contrast.js: nenhuma fórmula é copiada aqui.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./contrast'));
  else root.Branding = factory(root.Contrast);
}(typeof self !== 'undefined' ? self : this, function (Contrast) {
  'use strict';

  // Valores de DADOS (cor padrão e sugestões que o apresentador pode escolher), não cores do tema:
  // o tema do palco continua só em tokens (app.css :root).
  const DEFAULT_BG = '#1d2a6b';
  const DEFAULTS = Object.freeze({ enabled: false, bg: DEFAULT_BG, logo: null, logoPlate: 'auto', scope: 'all', logoLum: null, logoOpaque: false });
  const PLATES = ['auto', 'none', 'white'];
  const SCOPES = ['all', 'entry'];
  const SUGGESTIONS = Object.freeze([
    { name: 'azul-marinho', bg: '#1d2a6b' }, { name: 'azul', bg: '#0b4fa8' }, { name: 'petróleo', bg: '#0d5c63' }, { name: 'verde', bg: '#14532d' },
    { name: 'vinho', bg: '#7a1f3d' }, { name: 'grafite', bg: '#2b2f36' }, { name: 'laranja-escuro', bg: '#9a3412' }, { name: 'roxo', bg: '#4c1d95' },
  ]);
  const MAX_LOGO_BYTES = 150 * 1024; // logo guardado: meta ≤ 80 KB, teto 150 KB (CX 5.4)
  const WHITE = '#ffffff', BLACK = '#000000';
  // Opacidade das superfícies (pílulas, chips, caixas) sobre a cor do cliente; os mesmos valores dos tokens
  // --client-*-surface* de app.css (o teste design/branding confere que batem).
  const SURFACE_ALPHA = { light: 0.12, dark: 0.10, alt: 0.14 };
  const PLATE_MIN_CONTRAST = 3; // logo com contraste menor que 3:1 com o fundo → placa branca em "Automático"

  // "#rgb", "#rrggbb", "rgb" ou "rrggbb" → "#rrggbb" em minúsculas; null se inválido (PD-25 ajustada pelo PM)
  function normalizeColor(v) {
    if (typeof v !== 'string') return null;
    const rgb = Contrast.parseHex(v);
    return rgb ? '#' + rgb.map(c => c.toString(16).padStart(2, '0')).join('') : null;
  }

  // ---------- logo: data URL PNG/WebP/JPEG até 150 KB, conferindo a assinatura do arquivo (sem decodificar a imagem)
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64head(s, n) { // primeiros n bytes de um base64, sem depender de Buffer/atob
    const out = [];
    for (let i = 0; i + 3 < s.length && out.length < n; i += 4) {
      const v = [0, 1, 2, 3].map(k => B64.indexOf(s[i + k]));
      if (v.some(x => x < 0)) break;
      const w = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3];
      out.push((w >> 16) & 255, (w >> 8) & 255, w & 255);
    }
    return out.slice(0, n);
  }
  const SIGNATURES = {
    png: h => h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47,
    jpeg: h => h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff,
    webp: h => String.fromCharCode(...h.slice(0, 4)) === 'RIFF' && String.fromCharCode(...h.slice(8, 12)) === 'WEBP',
  };
  function logoBytes(dataUrl) {
    const i = dataUrl.indexOf(',');
    const b = dataUrl.slice(i + 1);
    return Math.floor(b.length * 3 / 4) - (b.endsWith('==') ? 2 : b.endsWith('=') ? 1 : 0);
  }
  function validLogo(v) {
    if (typeof v !== 'string') return null;
    if (/^\/img\/[A-Z0-9]+\/[\w-]+$/.test(v)) return v; // já separado pelo servidor (cópia de segurança)
    const m = /^data:image\/(png|webp|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(v);
    if (!m || logoBytes(v) > MAX_LOGO_BYTES) return null;
    return SIGNATURES[m[1]](b64head(m[2], 12)) ? v : null;
  }

  // Lista fechada do campo: valores inválidos voltam ao padrão, campos desconhecidos são descartados.
  function normalize(input) {
    const b = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const logo = validLogo(b.logo);
    const lum = typeof b.logoLum === 'number' && b.logoLum >= 0 && b.logoLum <= 1 ? b.logoLum : null;
    return {
      enabled: b.enabled === true,
      bg: normalizeColor(b.bg) || DEFAULT_BG,
      logo,
      logoPlate: PLATES.includes(b.logoPlate) ? b.logoPlate : 'auto',
      scope: SCOPES.includes(b.scope) ? b.scope : 'all',
      logoLum: logo ? lum : null,             // luminância média dos pixels visíveis do logo (calculada no navegador do apresentador)
      logoOpaque: !!logo && b.logoOpaque === true, // logo sem transparência ("fundo próprio")
    };
  }

  // O que vai para o telão e para os celulares: nada (null) com a marca desligada, para não expor nem baixar o logo.
  function publicView(b) {
    if (!b || b.enabled !== true) return null;
    const n = normalize(b);
    return { enabled: true, bg: n.bg, logo: n.logo, logoPlate: n.logoPlate, scope: n.scope, plate: needsPlate(n) };
  }

  // ---------- legibilidade
  // branco ou preto, o que der maior contraste (CX 5.3). Pior caso matemático: ~4,58:1.
  function textOn(bg) {
    return Contrast.contrastRatio(WHITE, bg) >= Contrast.contrastRatio(BLACK, bg) ? WHITE : BLACK;
  }

  // Tema do palco para a cor do cliente: tom do texto e qual superfície usar.
  // Superfície padrão = texto com 12% (branco) ou 10% (preto) sobre a cor (CX 5.3). Em cores médias isso derrubaria o
  // texto abaixo de 4,5:1; nesses casos a superfície vai para o lado oposto ("alt": escurece sob texto branco,
  // clareia sob texto preto), o que só aumenta o contraste.
  function theme(bg) {
    const color = normalizeColor(bg) || DEFAULT_BG;
    const ink = textOn(color);
    const tone = ink === WHITE ? 'light' : 'dark';
    const tint = Contrast.blend(ink, SURFACE_ALPHA[tone], color);
    const surface = Contrast.contrastRatio(ink, tint) >= 4.5 ? 'tint' : 'alt';
    return { bg: color, ink, tone, surface, contrast: Contrast.contrastRatio(ink, color), luminance: Contrast.luminance(color) };
  }
  // cor (rgb) da superfície escolhida por theme(), para conferir contraste nos testes e no editor
  function surfaceColor(t) {
    if (t.surface === 'tint') return Contrast.blend(t.ink, SURFACE_ALPHA[t.tone], t.bg);
    return Contrast.blend(t.tone === 'light' ? BLACK : WHITE, SURFACE_ALPHA.alt, t.bg);
  }

  // logo com transparência que ficaria pouco visível sobre a cor (contraste < 3:1), independentemente da escolha do fundo
  function lowVisibility(b) {
    if (!b || !b.logo || b.logoOpaque || typeof b.logoLum !== 'number') return false;
    return Contrast.contrastFromLuminance(b.logoLum, Contrast.luminance(normalizeColor(b.bg) || DEFAULT_BG)) < PLATE_MIN_CONTRAST;
  }
  // a placa branca só resolve se o logo tiver contraste ≥ 3:1 com o branco (logo claro sobre a placa continua invisível)
  function plateHelps(b) {
    return !!b && typeof b.logoLum === 'number' && Contrast.contrastFromLuminance(b.logoLum, 1) >= PLATE_MIN_CONTRAST;
  }
  // Placa branca: "Placa branca" sempre; "Sem fundo" nunca; "Automático" só quando o logo (transparente) tem
  // contraste < 3:1 com a cor de fundo E a placa resolve (contraste ≥ 3:1 com o branco). Logo com fundo próprio
  // ou sem pixels visíveis não ganha placa. Placa escura para logos claros fica para a 3.1 (parecer CX item 3).
  function needsPlate(b) {
    if (!b || !b.logo) return false;
    if (b.logoPlate === 'white') return true;
    if (b.logoPlate === 'none') return false;
    return lowVisibility(b) && plateHelps(b);
  }
  // logo claro sobre cor clara: o "Automático" não tem placa que resolva (aviso próprio no editor)
  function lightLogoLowVisibility(b) { return lowVisibility(b) && !plateHelps(b); }

  // Pixels RGBA (ImageData.data ou array) → luminância média dos pixels não transparentes e se o logo é todo opaco.
  function logoStats(data) {
    let sum = 0, weight = 0, opaque = true;
    for (let i = 0; i + 3 < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 255) opaque = false;
      if (!a) continue;
      const w = a / 255;
      sum += Contrast.luminance([data[i], data[i + 1], data[i + 2]]) * w;
      weight += w;
    }
    return { lum: weight ? sum / weight : null, opaque: opaque && data.length >= 4 };
  }

  // ---------- onde a marca aparece
  // "entry" = telas de entrada do celular (nome, "encerrado"); lobby e ended = entrada e encerramento (pódio final, PD-15).
  const ALWAYS = ['entry', 'lobby', 'ended'];
  function activeFor(b, phase) {
    if (!b || b.enabled !== true) return false;
    return ALWAYS.includes(phase) || b.scope === 'all';
  }

  // Aplica (ou remove, com b = null) a marca num elemento: só tokens --stage-* mudam, via atributos lidos por app.css.
  function apply(el, b) {
    if (!el) return;
    if (!b) {
      delete el.dataset.brandInk; delete el.dataset.brandSurface;
      el.style.removeProperty('--client-bg');
    } else {
      const t = theme(b.bg);
      el.style.setProperty('--client-bg', t.bg);
      el.dataset.brandInk = t.tone;
      el.dataset.brandSurface = t.surface;
    }
    if (typeof document !== 'undefined' && el === document.body) {
      const m = document.querySelector('meta[name="theme-color"]');
      if (m) m.content = getComputedStyle(el).getPropertyValue('--stage-bg').trim();
    }
  }

  // HTML do logo (vazio sem logo). A placa já vem resolvida em publicView (plate) ou é calculada aqui.
  function logoHtml(b, cls) {
    if (!b || !b.logo) return '';
    const plate = typeof b.plate === 'boolean' ? b.plate : needsPlate(b);
    const src = String(b.logo).replace(/"/g, '&quot;');
    return `<span class="brand-logo ${plate ? 'plate ' : ''}${cls || ''}"><img src="${src}" alt="Logo"></span>`;
  }
  // logo que não carrega (ex.: 404 logo depois de reinício): some sem deixar imagem quebrada
  if (typeof document !== 'undefined') {
    document.addEventListener('error', e => {
      const t = e.target;
      if (t && t.tagName === 'IMG' && t.parentNode && t.parentNode.classList && t.parentNode.classList.contains('brand-logo')) t.parentNode.remove();
    }, true);
  }

  return {
    DEFAULTS, DEFAULT_BG, SUGGESTIONS, MAX_LOGO_BYTES, SURFACE_ALPHA, PLATE_MIN_CONTRAST,
    normalizeColor, normalize, validLogo, logoBytes, publicView, textOn, theme, surfaceColor, needsPlate, lowVisibility, lightLogoLowVisibility, logoStats,
    activeFor, apply, logoHtml,
  };
}));
