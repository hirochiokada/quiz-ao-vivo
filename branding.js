// Tema do quiz (versão 4.2; capa personalizada da 3.1): normalização e migração do campo "branding" do quiz, temas
// prontos, sugestão branco/preto do texto, bloqueio de contraste, placa branca do logo e aplicação no palco. Desde a 4.2
// o tema vale no jogo inteiro (telão e celular, todas as fases); só a tela de código do celular fica no padrão.
// Implementação ÚNICA, usada pelo servidor (require('./branding')),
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
  // 4.2 (C02): temas prontos, como DADOS (do mesmo jeito que SUGGESTIONS). Cores sólidas (DC-02); "custom" = Minha cor.
  // Claro = o palco padrão da 4.1 (--stage-*). Vinho é só uma paleta: não põe o logo do produto no palco (PC-07).
  // Rebranding: o produto virou KaHiro (4.4) e Hirozilla (5.0), mas a CHAVE interna do tema segue `quizhiro` (quizzes já salvos guardam essa chave); só o nome exibido mudou.
  const THEMES = Object.freeze({
    claro: Object.freeze({ name: 'Claro', bg: DEFAULT_BG, textColor: DEFAULT_INK }),
    noite: Object.freeze({ name: 'Noite', bg: '#1a1240', textColor: '#ffffff' }),
    oceano: Object.freeze({ name: 'Oceano', bg: '#0e4d64', textColor: '#ffffff' }),
    quizhiro: Object.freeze({ name: 'Vinho', bg: '#7a0f24', textColor: '#ffffff' }),
  });
  const CUSTOM = 'custom', CUSTOM_NAME = 'Minha cor';
  const THEME_IDS = Object.freeze([...Object.keys(THEMES), CUSTOM]);
  const isPreset = t => Object.prototype.hasOwnProperty.call(THEMES, t);
  const DEFAULTS = Object.freeze({
    enabled: false, theme: 'claro', bg: DEFAULT_BG, logo: null, logoPlate: 'auto', logoLum: null, logoOpaque: false,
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
  // imagem de fundo só em "Minha cor" (os temas prontos são de cor sólida); objeto sem tema (3.1) = Minha cor
  const imageOn = b => !!(b && b.bgImage) && (!b.theme || b.theme === CUSTOM);
  function tvLum(b) {
    if (imageOn(b) && typeof b.bgImageLum === 'number') return overlayLum(b.bgImageLum, b.overlay);
    return Contrast.luminance(normalizeColor(b && b.bg) || DEFAULT_BG);
  }
  const phoneLum = b => Contrast.luminance(normalizeColor(b && b.bg) || DEFAULT_BG);

  // Sugestão automática da cor do texto (decisão 5): branco ou preto sobre o fundo do telão. No fundo padrão
  // (branco, sem imagem) a sugestão é o texto do palco padrão, para a capa padrão ficar igual ao resto.
  function suggestText(b) {
    if (!imageOn(b) && (normalizeColor(b && b.bg) || DEFAULT_BG) === DEFAULT_BG) return DEFAULT_INK;
    return textOnLum(tvLum(b));
  }

  // Nível de contraste: 'ok' ≥ 4,5:1, 'low' de 3 a 4,5:1, 'verylow' < 3:1. Desde a 4.2 (C01) 'low' e 'verylow'
  // BLOQUEIAM abrir a sala (editor, Meus quizzes e servidor); a regra da 3.1 de só avisar (decisão 6) saiu.
  function contrastLevel(ratio) { return ratio >= CONTRAST_OK ? 'ok' : ratio >= CONTRAST_LOW ? 'low' : 'verylow'; }
  // Pior caso entre o telão (imagem já escurecida/clareada, ou a cor) e o celular (sempre a cor de fundo) (DP-11)
  function contrastInfo(b) {
    const ink = Contrast.luminance(normalizeColor(b && b.textColor) || DEFAULT_INK);
    const tv = Contrast.contrastFromLuminance(ink, tvLum(b)), phone = Contrast.contrastFromLuminance(ink, phoneLum(b));
    const ratio = Math.min(tv, phone);
    return { ratio, tv, phone, level: contrastLevel(ratio) };
  }
  // razão com 1 casa decimal, arredondada para baixo (4,49 nunca vira "4,5"), no formato brasileiro
  const fmtRatio = r => (Math.floor(r * 10) / 10).toFixed(1).replace('.', ',');
  // Cor de texto (branco ou preto) que resolve telão E celular ao mesmo tempo; null se nenhuma resolve (C01)
  function fixText(b) {
    const tv = tvLum(b), phone = phoneLum(b);
    const best = [WHITE, BLACK].map(c => {
      const l = Contrast.luminance(c);
      return { c, r: Math.min(Contrast.contrastFromLuminance(l, tv), Contrast.contrastFromLuminance(l, phone)) };
    }).sort((x, y) => y.r - x.r)[0];
    return best.r >= CONTRAST_OK ? best.c : null;
  }
  // QA 4.2 M1 (PD-13): marca guardada de um quiz com a capa/tema desligado (logo, cores, fonte, escala, imagem).
  // Ela não é exibida, mas também não pode ser apagada só por abrir e salvar o quiz. null = nada a guardar.
  function keptWhenOff(b) {
    if (!b || b.enabled === true) return null;
    const kept = Object.assign({}, b);
    return Object.keys(DEFAULTS).some(k => k !== 'enabled' && k !== 'theme' && kept[k] !== DEFAULTS[k]) ? kept : null;
  }

  // Superfície das pílulas, mensagens, chips e caixas neutras (QA 4.2 M2): cor SÓLIDA derivada do fundo, sempre com o
  // texto ≥ 4,5:1. Primeiro tenta a cor do texto translúcida sobre o fundo (o visual da 3.0/3.1, mantido nos temas
  // prontos); se isso derrubar o texto abaixo de 4,5:1 ("Minha cor" no limite), mistura o fundo com o extremo oposto
  // ao texto (preto sob texto claro, branco sob texto escuro), o que só AUMENTA o contraste. Com o fundo aprovado
  // (≥ 4,5:1), a superfície também passa. Mesma conta no telão e no celular.
  const hexOf = rgb => '#' + rgb.map(c => c.toString(16).padStart(2, '0')).join('');
  function surfaceOf(b) {
    const bg = normalizeColor(b && b.bg) || DEFAULT_BG, ink = normalizeColor(b && b.textColor) || DEFAULT_INK;
    const light = Contrast.luminance(ink) > 0.4;
    const a = SURFACE_ALPHA[light ? 'light' : 'dark'];
    const toInk = hexOf(Contrast.blend(ink, a, bg));
    if (Contrast.contrastRatio(ink, toInk) >= CONTRAST_OK) return toInk;
    const away = hexOf(Contrast.blend(light ? BLACK : WHITE, a, bg));
    return Contrast.contrastRatio(ink, away) >= Contrast.contrastRatio(ink, bg) ? away : bg;
  }

  // Pendência de contraste (C01, DC-01): texto do tema < 4,5:1 no pior caso entre telão e celular. null = ok.
  // Só vale com o tema ligado (quiz sem tema usa o palco padrão, que passa). Mesma mensagem no navegador e no servidor.
  function contrastError(b) {
    if (!b || b.enabled !== true) return null;
    const c = contrastInfo(b);
    if (c.ratio >= CONTRAST_OK) return null;
    if (imageOn(b) && c.phone < CONTRAST_OK && c.phone <= c.tv) return `Aparência: no celular, que usa a cor de fundo, o texto tem ${fmtRatio(c.phone)}:1. Troque a cor de fundo ou a cor do texto.`;
    if (imageOn(b)) return `Aparência: no telão, sobre a imagem, o texto tem ${fmtRatio(c.tv)}:1. Troque a cor do texto ou use escurecer/clarear.`;
    return `Aparência: o texto tem contraste de ${fmtRatio(c.ratio)}:1 com o fundo. O mínimo é 4,5:1.`;
  }
  // Alternativas (cores fixas --opt-*) com menos de 3:1 contra o fundo: ganham contorno de 2 px na cor do texto (DC-03).
  // optColors = cores das alternativas A a F (lidas de app.css no navegador e nos testes). Retorna os números (1 a 6).
  function optionRings(bg, optColors) {
    const base = normalizeColor(bg) || DEFAULT_BG;
    return (optColors || []).map((c, i) => (normalizeColor(c) && Contrast.contrastRatio(c, base) < CONTRAST_LOW ? i + 1 : 0)).filter(Boolean);
  }

  // ---------- normalização e migração (escopo 3.1 §1.2)
  // Lista fechada: valores inválidos voltam ao padrão sem erro; campos desconhecidos (inclusive "scope") são descartados.
  function normalize(input) {
    const b = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const enabled = b.enabled === true;
    let bg = normalizeColor(b.bg) || DEFAULT_BG;
    let textColor = normalizeColor(b.textColor);
    // 4.2 (C02/PC-04): sem tema (quiz até a 4.1) → capa ligada vira "Minha cor" e desligada vira Claro.
    // Nome de tema desconhecido → "Minha cor" com as cores gravadas, ou Claro se não houver cor válida.
    let theme;
    if (THEME_IDS.includes(b.theme)) theme = b.theme;
    else if (b.theme != null) theme = normalizeColor(b.bg) ? CUSTOM : 'claro';
    else theme = enabled ? CUSTOM : 'claro';
    // tema pronto (ligado): as cores são as do tema, sempre (a imagem fica guardada para quem voltar a "Minha cor")
    if (enabled && isPreset(theme)) { bg = THEMES[theme].bg; textColor = THEMES[theme].textColor; }
    // DP-02 (refinada pelo PM): quiz da 3.0.0 com a marca DESLIGADA, fundo azul-noite padrão e sem cor de texto
    // migra como "sem marca" (capa branca e preta), mantendo o logo. Com a marca LIGADA a cor é do cliente e fica.
    if (!enabled && bg === LEGACY_BG && b.textColor == null) bg = DEFAULT_BG;
    const logo = validLogo(b.logo);
    const bgImage = validBgImage(b.bgImage);
    const n = {
      enabled,
      theme,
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

  // ---------- onde o tema aparece (4.2, C01): no jogo inteiro, em todas as fases do telão e do celular.
  // Só a tela de código do celular ('code') fica no padrão, porque o quiz ainda não é conhecido (C07).
  function activeFor(b, phase) { return !!b && b.enabled === true && phase !== 'code'; }

  // O que vai para o telão ('host') e para os celulares ('player'): nada (null) com o tema desligado, para não
  // expor nem baixar o logo. O celular nunca recebe a imagem de fundo nem a escala (PC-03 e PC-05).
  // A placa do logo em "Automático" usa o fundo de cada tela: imagem escurecida/clareada no telão, cor no celular.
  function publicView(b, target) {
    if (!b || b.enabled !== true) return null;
    const n = normalize(b);
    const img = imageOn(n) ? n.bgImage : null;
    const base = { enabled: true, theme: n.theme, bg: n.bg, textColor: n.textColor, font: n.font, logo: n.logo, logoPlate: n.logoPlate };
    if (target === 'host') return { ...base, scale: n.scale, bgImage: img, overlay: img ? n.overlay : 0, plate: needsPlate(n, tvLum(n)) };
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

  // ---------- aplicação no palco: só tokens --stage-* mudam (app.css), via atributos e variáveis no elemento.
  const rgbaOf = (hex, a) => `rgba(${Contrast.parseHex(hex).join(',')},${a})`;
  const cssUrl = u => `url("${String(u).replace(/["\\\n\r]/g, '')}")`;
  // Cores das alternativas A a F lidas dos tokens (app.css :root): o JS não repete as cores
  function optColorsFromCss() {
    if (typeof document === 'undefined' || typeof getComputedStyle === 'undefined') return [];
    const cs = getComputedStyle(document.documentElement);
    return [1, 2, 3, 4, 5, 6].map(i => cs.getPropertyValue(`--opt-${i}`).trim());
  }
  // b = visão pública (ou o branding do editor); null remove. opts.image = false ignora a imagem (celular).
  function apply(el, b, opts) {
    if (!el) return;
    const props = ['--client-bg', '--client-ink', '--client-surface', '--client-font', '--brand-scale', '--client-bg-image', '--client-overlay'];
    const clearColors = () => {
      ['--client-bg', '--client-ink', '--client-surface'].forEach(p => el.style.removeProperty(p));
      delete el.dataset.brandInk; delete el.dataset.optRing;
    };
    if (!b) {
      props.forEach(p => el.style.removeProperty(p));
      ['brandInk', 'brandFont', 'brandImage', 'optRing'].forEach(k => { delete el.dataset[k]; });
    } else if (b.theme === 'claro') {
      clearColors(); // Claro = o palco padrão da 4.1, sem tocar nas cores (só fonte, logo e escala da sala de espera)
    } else {
      const bg = normalizeColor(b.bg) || DEFAULT_BG, ink = normalizeColor(b.textColor) || DEFAULT_INK;
      const tone = Contrast.luminance(ink) > 0.4 ? 'light' : 'dark'; // texto claro ou escuro: trilho e pausa
      el.style.setProperty('--client-bg', bg);
      el.style.setProperty('--client-ink', ink);
      el.style.setProperty('--client-surface', surfaceOf({ bg, textColor: ink })); // sólida, texto ≥ 4,5:1 (QA 4.2 M2)
      el.dataset.brandInk = tone;
      // DC-03: contorno nas alternativas com menos de 3:1 contra o fundo do tema
      const rings = optionRings(bg, optColorsFromCss());
      if (rings.length) el.dataset.optRing = rings.map(i => `o${i}`).join(' '); else delete el.dataset.optRing;
    }
    if (b) {
      const font = FONTS[b.font] && b.font !== 'atkinson' ? b.font : null;
      if (font) { el.style.setProperty('--client-font', FONTS[font].css); el.dataset.brandFont = font; }
      else { el.style.removeProperty('--client-font'); delete el.dataset.brandFont; }
      el.style.setProperty('--brand-scale', String((intIn(b.scale, SCALE_MIN, SCALE_MAX) || 100) / 100));
      const img = !(opts && opts.image === false) && imageOn(b) && b.bgImage;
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
  const key = b => (b ? [b.theme, b.bg, b.textColor, b.font, b.scale, b.bgImage, b.overlay].join('|') : '');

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
    DEFAULTS, DEFAULT_BG, DEFAULT_INK, LEGACY_BG, FONTS, SUGGESTIONS, THEMES, THEME_IDS, CUSTOM, CUSTOM_NAME, MAX_LOGO_BYTES, MAX_BG_BYTES, SURFACE_ALPHA, PLATE_MIN_CONTRAST,
    SCALE_MIN, SCALE_MAX, OVERLAY_MAX, CONTRAST_OK, CONTRAST_LOW,
    normalizeColor, normalize, validLogo, validBgImage, logoBytes, publicView, textOn, textOnLum, suggestText,
    tvLum, phoneLum, overlayLum, contrastLevel, contrastInfo, contrastError, fixText, fmtRatio, surfaceOf, keptWhenOff, optionRings, imageOn, isPreset,
    needsPlate, lowVisibility, lightLogoLowVisibility, logoStats, activeFor, apply, key, logoHtml,
  };
}));
