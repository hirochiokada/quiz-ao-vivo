'use strict';
// Limite de tentativas de login por IP, em memória (o servidor roda em uma instância só).
// Regra: maxAttempts senhas erradas dentro de windowMs → IP bloqueado por blockMs.
// Tudo é síncrono: requisições em paralelo são contadas uma a uma, sem brecha.

function createLoginLimiter({ maxAttempts = 5, windowMs = 15 * 60e3, blockMs = 15 * 60e3, now = Date.now } = {}) {
  const byIp = new Map(); // ip -> { fails: [instantes], blockedUntil }

  const retryAfter = until => Math.max(1, Math.ceil((until - now()) / 1000));

  // Já está bloqueado? Retorna { retryAfterSec } ou null.
  function check(ip) {
    const e = byIp.get(ip);
    if (!e || !e.blockedUntil) return null;
    if (e.blockedUntil > now()) return { retryAfterSec: retryAfter(e.blockedUntil) };
    byIp.delete(ip); // bloqueio vencido: começa do zero
    return null;
  }

  // Registra uma senha errada. Retorna { attempts, blocked, retryAfterSec }.
  function fail(ip) {
    const t = now();
    let e = byIp.get(ip);
    if (!e || (e.blockedUntil && e.blockedUntil <= t)) { e = { fails: [], blockedUntil: 0 }; byIp.set(ip, e); }
    e.fails = e.fails.filter(x => t - x < windowMs);
    e.fails.push(t);
    const attempts = e.fails.length;
    if (attempts >= maxAttempts) {
      e.blockedUntil = t + blockMs;
      e.fails = [];
      return { attempts, blocked: true, retryAfterSec: retryAfter(e.blockedUntil) };
    }
    return { attempts, blocked: false, retryAfterSec: 0 };
  }

  // Login certo zera o contador do IP.
  function success(ip) { byIp.delete(ip); }

  // Remove registros vencidos (para a memória não crescer sem limite).
  function sweep() {
    const t = now();
    for (const [ip, e] of byIp) {
      if (e.blockedUntil ? e.blockedUntil <= t : !e.fails.some(x => t - x < windowMs)) byIp.delete(ip);
    }
  }

  return { check, fail, success, sweep, get size() { return byIp.size; } };
}

module.exports = { createLoginLimiter };
