// Capa personalizada (versão 3.1): normalização e migração do campo "branding" do quiz, sugestão branco/preto do texto,
// aviso de contraste, placa branca do logo e aplicação na capa. A marca vale SÓ na capa: sala de espera do telão e,
// no celular, telas de nome e de aguardo. Implementação ÚNICA, usada pelo servidor (require('./branding')),
// pelo navegador (servida em /js/branding.js, expõe window.Branding; carregar /js/contrast.js antes) e pelos testes.
// O contraste vem de contrast.js: nenhuma fórmula é copiada aqui.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./contrast'));
  else root.Branding = factory(root.Contrast);
}(typeof self !== 'undefined' ? self : this, function (Contrast) {
  'use strict';

  // Valores de DADOS (padrão da capa e sugestões que o apresentador pode escolher), não cores do tema:
  // o tema do palco continua só em tokens (app.css :root). DEFAULT_INK = --stage-ink do palco padrão.
  const DEFAULT_BG = '#ffffff', DEFAULT_INK = '#14142b';
  const LEGACY_BG = '#1d2a6b'; // cor que a 3.0.0 gravava em todo quiz, mesmo com a marca desligada (DP-02)
  const FONTS = Object.freeze({
    atkinson: { name: 'Atkinson Hyperlegible Next', css: '"Atkinson Hyperlegible Next"' },
    montserrat: { name: 'Montserrat', css: '"Montserrat"' },
    domine: { name: 'Domine', css: '"Domine"' },     // serifada (no lugar da Merriweather: ver docs)
    oswald: { name: 'Oswald', css: '"Oswald"' },
  });
  const SCALE_MIN = 80, SCALE_MAX = 200, OVERLAY_MAX = 60;
  const DEFAULTS = Object.freeze({
    enabled: false, bg: DEFAULT_BG, logo: null, logoPlate: 'auto', logoLum: null, logoOpaque: false,
    textColor: DEFAULT_INK, font: 'atkinson', scale: 100, bgImage: null, bgImageLum: null, overlay: 0,
  });
  const PLATES = ['auto', 'none', 'white'];
  const SUGGESTIONS = Object.freeze([
    { name: 'azul-marinho', bg: '#1d2a6b' }, { name: 'azul', bg: '#0b4fa8' }, { name: 'petróleo', bg: '#0d5c63' }, { name: 'verde', bg: '#14532d' },
    { name: 'vinho', bg: '#7a1f3d' }, { name: 'grafite', bg: '#2b2f36' }, { name: 'laranja-escuro', bg: '#9a3412' }, { name: 'roxo', bg: '#4c1d95' },
  ]);
  const MAX_LOGO_BYTES = 150 * 1024;   // logo guardado: meta ≤ 80 KB, teto 150 KB (CX 5.4)
  const MAX_BG_BYTES = 300 * 1024;     // imagem de fundo: lado maior 1920 px e ≤ 300 KB (escopo 3.1 §2.4)
  const WHITE = '#ffffff', BLACK = '#000000';
  // Opacidade das pílulas e chips da capa personalizada: a cor do texto translúcida sobre o fundo (DP-05, como na 3.0.0)
  const SURFACE_ALPHA = { light: 0.12, dark: 0.10 };
  const PLATE_MIN_CONTRAST = 3; // logo com contraste menor que 3:1 com o fundo → placa branca em "Automático"
  const CONTRAST_OK = 4.5, CONTRAST_LOW = 3;

  // "#rgb", "#rrggbb", "rgb" ou "rrggbb" → "#rrggbb" em minúsculas; null se inválido (PD-25)
  function normalizeColor(v) {
    if (typeof v !== 'string') return null;
    const rgb = Contrast.parseHex(v);
    return rgb ? '#' + rgb.map(c => c.toString(16).padStart(2, '0')).join('') : null;
  }

  // ---------- imagens (logo e fundo): data URL PNG/WebP/JPEG, conferindo a assinatura do arquivo (sem decodificar)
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
  // URL já separada pelo servidor (cópia de segurança) ou data URL válida de até maxBytes; null para o resto
  // (SVG, GIF, MIME trocado, URL externa, texto qualquer).
  function validImage(v, maxBytes) {
    if (typeof v !== 'string') return null;
    if (/^\/img\/[A-Z0-9]+\/[\w-]+$/.test(v)) return v;
    const m = /^data:image\/(png|webp|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(v);
    if (!m || logoBytes(v) > maxBytes) return null;
    return SIGNATURES[m[1]](b64head(m[2], 12)) ? v : null;
  }
  const validLogo = v => validImage(v, MAX_LOGO_BYTES);
  const validBgImage = v => validImage(v, MAX_BG_BYTES);
  const lum01 = v => (typeof v === 'number' && v >= 0 && v <= 1 ? v : null);
  const intIn = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? Math.round(v) : null);

  // ---------- legibilidade
  // branco ou preto, o que der maior contraste (CX 5.3). Pior caso matemático: ~4,58:1.
  function textOnLum(l) {
    return Contrast.contrastFromLuminance(1, l) >= Contrast.contrastFromLuminance(0, l) ? WHITE : BLACK;
  }
  function textOn(bg) { return textOnLum(Contrast.luminance(bg)); }

  // Luminância média do fundo da capa no TELÃO: a da imagem já escurecida/clareada (DP-10/DP-11) ou a da cor.
  // A camada é preta (overlay > 0) ou branca (< 0) com opacidade |overlay|%, misturada em sRGB como no navegador.
  function srgbOfLum(l) { // cinza sRGB (0–255) com a luminância dada
    const s = l <= 0.03928 / 12.92 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, s)) * 255);
  }
  function overlayLum(l, overlay) {
    const a = Math.min(OVERLAY_MAX, Math.abs(overlay || 0)) / 100;
    if (!a) return l;
    const g = srgbOfLum(l), top = overlay > 0 ? 0 : 255;
    const v = Math.round(top * a + g * (1 - a));
    return Contrast.luminance([v, v, v]);
  }
  function tvLum(b) {
    if (b && b.bgImage && typeof b.bgImageLum === 'number') return overlayLum(b.bgImageLum, b.overlay);
    return Contrast.luminance(normalizeColor(b && b.bg) || DEFAULT_BG);
  }
  const phoneLum = b => Contrast.luminance(normalizeColor(b && b.bg) || DEFAULT_BG);

  // Sugestão automática da cor do texto (decisão 5): branco ou preto sobre o fundo do telão. No fundo padrão
  // (branco, sem imagem) a sugestão é o texto do palco padrão, para a capa padrão ficar igual ao resto.
  function suggestText(b) {
    if (!(b && b.bgImage) && (normalizeColor(b && b.bg) || DEFAULT_BG) === DEFAULT_BG) return DEFAULT_INK;
    return textOnLum(tvLum(b));
  }

  // Aviso de contraste (decisão 6, nunca bloqueia): 'ok' ≥ 4,5:1, 'low' de 3 a 4,5:1, 'verylow' < 3:1.
  function contrastLevel(ratio) { return ratio >= CONTRAST_OK ? 'ok' : ratio >= CONTRAST_LOW ? 'low' : 'verylow'; }
  // Pior caso entre o telão (imagem já escurecida/clareada, ou a cor) e o celular (sempre a cor de fundo) (DP-11)
  function contrastInfo(b) {
    const ink = Contrast.luminance(normalizeColor(b && b.textColor) || DEFAULT_INK);
    const tv = Contrast.contrastFromLuminance(ink, tvLum(b)), phone = Contrast.contrastFromLuminance(ink, phoneLum(b));
    const ratio = Math.min(tv, phone);
    return { ratio, tv, phone, level: contrastLevel(ratio) };
  }

  // ---------- normalização e migração (escopo 3.1 §1.2)
  // Lista fechada: valores inválidos voltam ao padrão sem erro; campos desconhecidos (inclusive "scope") são descartados.
  function normalize(input) {
    const b = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const enabled = b.enabled === true;
    let bg = normalizeColor(b.bg) || DEFAULT_BG;
    let textColor = normalizeColor(b.textColor);
    // DP-02 (refinada pelo PM): quiz da 3.0.0 com a marca DESLIGADA, fundo azul-noite padrão e sem cor de texto
    // migra como "sem marca" (capa branca e preta), mantendo o logo. Com a marca LIGADA a cor é do cliente e fica.
    if (!enabled && bg === LEGACY_BG && b.textColor == null) bg = DEFAULT_BG;
    const logo = validLogo(b.logo);
    const bgImage = validBgImage(b.bgImage);
    const n = {
      enabled,
      bg,
      logo,
      logoPlate: PLATES.includes(b.logoPlate) ? b.logoPlate : 'auto',
      logoLum: logo ? lum01(b.logoLum) : null,           // luminância média dos pixels visíveis do logo (calculada no editor)
      logoOpaque: !!logo && b.logoOpaque === true,        // logo sem transparência ("fundo próprio")
      textColor: null,
      font: Object.prototype.hasOwnProperty.call(FONTS, b.font) ? b.font : 'atkinson',
      scale: intIn(b.scale, SCALE_MIN, SCALE_MAX) || 100,
      bgImage,
      bgImageLum: bgImage ? lum01(b.bgImageLum) : null,  // luminância média da imagem (calculada no editor, DP-09/DP-11)
      overlay: intIn(b.overlay, -OVERLAY_MAX, OVERLAY_MAX) || 0,
    };
    // sem cor de texto válida (quiz da 3.0.0 ou valor inválido): a mesma regra automática que a 3.0.0 aplicava
    n.textColor = textColor || suggestText(n);
    return n;
  }

  // ---------- onde a marca aparece (decisão 1): só na capa
  // 'lobby' = sala de espera (telão e tela de aguardo do celular); 'entry' = tela de nome do celular.
  // Tela de código, perguntas, revelação, classificação, pódio e encerramento usam sempre o palco padrão.
  const CAPA = ['lobby', 'entry'];
  function activeFor(b, phase) { return !!b && b.enabled === true && CAPA.includes(phase); }

  // O que vai para o telão ('host') e para os celulares ('player'): nada (null) com a marca desligada, para não
  // expor nem baixar o logo. O celular nunca recebe a imagem de fundo nem a escala (decisões 9 e 11).
  // A placa do logo em "Automático" usa o fundo de cada tela: imagem escurecida/clareada no telão, cor no celular.
  function publicView(b, target) {
    if (!b || b.enabled !== true) return null;
    const n = normalize(b);
    const base = { enabled: true, bg: n.bg, textColor: n.textColor, font: n.font, logo: n.logo, logoPlate: n.logoPlate };
    if (target === 'host') return { ...base, scale: n.scale, bgImage: n.bgImage, overlay: n.bgImage ? n.overlay : 0, plate: needsPlate(n, tvLum(n)) };
    return { ...base, plate: needsPlate(n, phoneLum(n)) };
  }

  // logo com transparência que ficaria pouco visível sobre o fundo (contraste < 3:1), independentemente da escolha do fundo
  function lowVisibility(b, bgLum) {
    if (!b || !b.logo || b.logoOpaque || typeof b.logoLum !== 'number') return false;
    const l = typeof bgLum === 'number' ? bgLum : tvLum(b);
    return Contrast.contrastFromLuminance(b.logoLum, l) < PLATE_MIN_CONTRAST;
  }
  // a placa branca só resolve se o logo tiver contraste ≥ 3:1 com o branco (logo claro sobre a placa continua invisível)
  function plateHelps(b) {
    return !!b && typeof b.logoLum === 'number' && Contrast.contrastFromLuminance(b.logoLum, 1) >= PLATE_MIN_CONTRAST;
  }
  // Placa branca: "Placa branca" sempre; "Sem fundo" nunca; "Automático" só quando o logo (transparente) tem
  // contraste < 3:1 com o fundo E a placa resolve. bgLum: luminância do fundo daquela tela (padrão: telão).
  function needsPlate(b, bgLum) {
    if (!b || !b.logo) return false;
    if (b.logoPlate === 'white') return true;
    if (b.logoPlate === 'none') return false;
    return lowVisibility(b, bgLum) && plateHelps(b);
  }
  // logo claro sobre fundo claro: o "Automático" não tem placa que resolva (aviso próprio no editor)
  function lightLogoLowVisibility(b, bgLum) { return lowVisibility(b, bgLum) && !plateHelps(b); }

  // Pixels RGBA (ImageData.data ou array) → luminância média dos pixels não transparentes e se a imagem é toda opaca.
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

  // ---------- aplicação na capa: só tokens --stage-* mudam (app.css), via atributos e variáveis no elemento.
  const rgbaOf = (hex, a) => `rgba(${Contrast.parseHex(hex).join(',')},${a})`;
  const cssUrl = u => `url("${String(u).replace(/["\\\n\r]/g, '')}")`;
  // b = visão pública (ou o branding do editor); null remove. opts.image = false ignora a imagem (celular).
  function apply(el, b, opts) {
    if (!el) return;
    const props = ['--client-bg', '--client-ink', '--client-surface', '--client-font', '--brand-scale', '--client-bg-image', '--client-overlay'];
    if (!b) {
      props.forEach(p => el.style.removeProperty(p));
      ['brandInk', 'brandFont', 'brandImage'].forEach(k => { delete el.dataset[k]; });
    } else {
      const bg = normalizeColor(b.bg) || DEFAULT_BG, ink = normalizeColor(b.textColor) || DEFAULT_INK;
      const tone = Contrast.luminance(ink) > 0.4 ? 'light' : 'dark'; // texto claro ou escuro: trilho e pausa
      el.style.setProperty('--client-bg', bg);
      el.style.setProperty('--client-ink', ink);
      el.style.setProperty('--client-surface', rgbaOf(ink, SURFACE_ALPHA[tone]));
      el.dataset.brandInk = tone;
      const font = FONTS[b.font] && b.font !== 'atkinson' ? b.font : null;
      if (font) { el.style.setProperty('--client-font', FONTS[font].css); el.dataset.brandFont = font; }
      else { el.style.removeProperty('--client-font'); delete el.dataset.brandFont; }
      el.style.setProperty('--brand-scale', String((intIn(b.scale, SCALE_MIN, SCALE_MAX) || 100) / 100));
      const img = !(opts && opts.image === false) && b.bgImage;
      if (img) {
        const o = intIn(b.overlay, -OVERLAY_MAX, OVERLAY_MAX) || 0;
        el.style.setProperty('--client-bg-image', cssUrl(img));
        el.style.setProperty('--client-overlay', rgbaOf(o > 0 ? BLACK : WHITE, Math.abs(o) / 100));
        el.dataset.brandImage = '';
      } else {
        el.style.removeProperty('--client-bg-image'); el.style.removeProperty('--client-overlay');
        delete el.dataset.brandImage;
      }
    }
    if (typeof document !== 'undefined' && el === document.body) {
      const m = document.querySelector('meta[name="theme-color"]');
      if (m) m.content = getComputedStyle(el).getPropertyValue('--stage-bg').trim();
    }
  }
  // chave do que muda na aparência (evita reaplicar a cada estado recebido)
  const key = b => (b ? [b.bg, b.textColor, b.font, b.scale, b.bgImage, b.overlay].join('|') : '');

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
    DEFAULTS, DEFAULT_BG, DEFAULT_INK, LEGACY_BG, FONTS, SUGGESTIONS, MAX_LOGO_BYTES, MAX_BG_BYTES, SURFACE_ALPHA, PLATE_MIN_CONTRAST,
    SCALE_MIN, SCALE_MAX, OVERLAY_MAX, CONTRAST_OK, CONTRAST_LOW,
    normalizeColor, normalize, validLogo, validBgImage, logoBytes, publicView, textOn, textOnLum, suggestText,
    tvLum, phoneLum, overlayLum, contrastLevel, contrastInfo,
    needsPlate, lowVisibility, lightLogoLowVisibility, logoStats, activeFor, apply, key, logoHtml,
  };
}));
