'use strict';
// Leitura e validação das variáveis de ambiente do servidor.
// Função pura (recebe o "env"), para poder ser testada sem subir o servidor.

const MIN_PASSWORD_LENGTH = 12;

// Número inteiro positivo; vazio = padrão; inválido = erro (melhor não subir do que subir mal configurado)
function positiveInt(env, name, def, errors) {
  const raw = env[name];
  if (raw == null || String(raw).trim() === '') return def;
  const s = String(raw).trim();
  const n = Number(s);
  if (!/^\d+$/.test(s) || !Number.isSafeInteger(n) || n < 1) {
    errors.push(`${name}="${s}" é inválido: use um número inteiro maior que zero (padrão: ${def}).`);
    return def;
  }
  return n;
}

// Valor do "trust proxy" do Express. Padrão 1 = um proxy na frente (caso do Render).
// Aceita: número de saltos ("0", "1", "2"…), "true"/"false" ou lista de IPs/sub-redes ("loopback, 10.0.0.0/8").
function parseTrustProxy(raw, warnings) {
  if (raw == null || String(raw).trim() === '') return 1;
  const s = String(raw).trim();
  if (/^\d+$/.test(s)) return Number(s);
  if (s.toLowerCase() === 'false') return false;
  if (s.toLowerCase() === 'true') {
    warnings.push('TRUST_PROXY=true confia em qualquer cabeçalho X-Forwarded-For, que o cliente pode forjar (o limite de login por IP fica burlável). Prefira o número de proxies na frente do servidor, ex.: TRUST_PROXY=1.');
    return true;
  }
  return s;
}

const flag = v => /^(1|true|sim|yes|on)$/i.test(String(v == null ? '' : v).trim());

function loadConfig(env = process.env) {
  const errors = [];
  const warnings = [];

  const adminPassword = env.ADMIN_PASSWORD || '';
  if (!adminPassword) {
    errors.push(`A variável ADMIN_PASSWORD é obrigatória e não foi definida. Defina uma senha com pelo menos ${MIN_PASSWORD_LENGTH} caracteres ` +
      '(local: ADMIN_PASSWORD=suasenha npm start; no Render: Environment › Add Environment Variable).');
  } else if (adminPassword.length < MIN_PASSWORD_LENGTH) {
    // nunca mostrar a senha no log; só o tamanho
    errors.push(`ADMIN_PASSWORD é curta demais (${adminPassword.length} caracteres). Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }

  const config = {
    adminPassword,
    trustProxy: parseTrustProxy(env.TRUST_PROXY, warnings),
    enableLoadTest: flag(env.ENABLE_LOAD_TEST),
    loginMaxAttempts: positiveInt(env, 'LOGIN_MAX_ATTEMPTS', 5, errors),
    loginWindowMs: positiveInt(env, 'LOGIN_WINDOW_MINUTES', 15, errors) * 60e3,
    loginBlockMs: positiveInt(env, 'LOGIN_BLOCK_MINUTES', 15, errors) * 60e3,
  };
  return { config, errors, warnings };
}

module.exports = { loadConfig, parseTrustProxy, MIN_PASSWORD_LENGTH };
