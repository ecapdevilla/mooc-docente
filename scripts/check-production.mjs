#!/usr/bin/env node
// Verificación de disponibilidad, API, CSP y cabeceras de producción para MéritoDocente.
// Uso: node scripts/check-production.mjs (o PROD_URL=https://... node scripts/check-production.mjs)
import path from "node:path";
import { pathToFileURL } from "node:url";

export const DEFAULT_BASE_URL = "https://mooc-docente.vercel.app";
const timeoutMs = Number(process.env.CHECK_TIMEOUT_MS || 15000);
const attempts = Math.max(1, Number(process.env.CHECK_ATTEMPTS || 3));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithRetry(url) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        redirect: "follow",
        headers: { "Cache-Control": "no-cache", "User-Agent": "meritodocente-monitor/1.0" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if ((res.status === 429 || res.status >= 500) && i < attempts - 1) {
        await sleep(800 * (i + 1));
        continue;
      }
      return res;
    } catch (error) {
      lastError = error;
      if (i < attempts - 1) await sleep(800 * (i + 1));
    }
  }
  throw lastError;
}

export function validateCsp(csp) {
  const value = csp || "";
  if (!value) return ["CSP ausente"];
  const problems = [];
  if (!value.includes("default-src 'self'")) problems.push("CSP sin default-src 'self'");
  if (!value.includes("script-src 'self'")) problems.push("CSP script-src no es 'self'");
  if (/script-src[^;]*'unsafe-inline'/.test(value)) problems.push("CSP script-src con unsafe-inline");
  if (!value.includes("script-src-attr 'none'")) problems.push("CSP sin script-src-attr 'none'");
  if (!value.includes("style-src 'self'")) problems.push("CSP sin style-src 'self'");
  if (!value.includes("frame-ancestors 'self'")) problems.push("CSP sin frame-ancestors 'self'");
  if (!value.includes("object-src 'none'")) problems.push("CSP sin object-src 'none'");
  if (!value.includes("base-uri 'self'")) problems.push("CSP sin base-uri 'self'");
  if (!value.includes("form-action 'self'")) problems.push("CSP sin form-action 'self'");
  if (!value.includes("upgrade-insecure-requests")) problems.push("CSP sin upgrade-insecure-requests");
  return problems;
}

export function validateHeaders(headers) {
  const get = (name) => headers.get(name) || "";
  const problems = [];
  if (get("x-content-type-options").toLowerCase() !== "nosniff") problems.push("X-Content-Type-Options ausente");
  if (get("referrer-policy") !== "no-referrer") problems.push("Referrer-Policy no-referrer ausente");
  if (get("x-frame-options").toUpperCase() !== "SAMEORIGIN") problems.push("X-Frame-Options ausente");
  const permissions = get("permissions-policy").toLowerCase();
  if (!permissions.includes("camera=()") || !permissions.includes("microphone=()") || !permissions.includes("geolocation=()")) {
    problems.push("Permissions-Policy incompleta");
  }
  if (get("cross-origin-opener-policy") !== "same-origin") problems.push("Cross-Origin-Opener-Policy ausente");
  if (get("cross-origin-resource-policy") !== "same-origin") problems.push("Cross-Origin-Resource-Policy ausente");
  if (get("x-permitted-cross-domain-policies").toLowerCase() !== "none") problems.push("X-Permitted-Cross-Domain-Policies ausente");
  if (get("x-powered-by")) problems.push("X-Powered-By expuesto");
  return problems;
}

export function validateHtml(html) {
  const problems = [];
  if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) problems.push("HTML con <script> inline");
  if (/\son[a-z]+\s*=/i.test(html)) problems.push("HTML con manejadores on* inline");
  if (/<style[\s>]/i.test(html)) problems.push("HTML con etiquetas <style> inline");
  const scripts = (html.match(/<script[^>]+src=/gi) || []).length;
  if (scripts < 15) problems.push(`HTML con menos scripts externos de los esperados (${scripts})`);
  return problems;
}

const checks = [
  { name: "health", path: "/health", kind: "health" },
  { name: "courses", path: "/api/v1/courses", kind: "courses" },
  { name: "home", path: "/", kind: "html" },
];

export async function runChecks({ base = DEFAULT_BASE_URL, fetchImpl, log = console.log, errorLog = console.error } = {}) {
  const normalizedBase = base.replace(/\/$/, "");
  log(`Verificando producción: ${normalizedBase}`);
  let failures = 0;
  for (const check of checks) {
    try {
      const res = fetchImpl ? await fetchImpl(normalizedBase + check.path) : await fetchWithRetry(normalizedBase + check.path);
      const problems = [];
      if (res.status !== 200) problems.push(`HTTP ${res.status}`);
      problems.push(...validateCsp(res.headers.get("content-security-policy") || ""));
      problems.push(...validateHeaders(res.headers));
      if (check.kind === "health") {
        let data = null;
        try { data = await res.json(); } catch { problems.push("health no devuelve JSON válido"); }
        if (!data || data.status !== "ok") problems.push("health.status inválido");
        if (data && data.commit !== undefined && data.commit !== null && !/^[0-9a-f]{7,40}$/i.test(String(data.commit))) {
          problems.push("health.commit inválido");
        }
      } else if (check.kind === "courses") {
        let data = null;
        try { data = await res.json(); } catch { problems.push("courses no devuelve JSON válido"); }
        if (!data || !Array.isArray(data.courses) || data.courses.length === 0) problems.push("courses vacío o inválido");
      } else {
        const html = await res.text();
        problems.push(...validateHtml(html));
      }
      if (problems.length) {
        failures++;
        errorLog(`FALLO ${check.name} (${check.path}): ${problems.join("; ")}`);
      } else {
        log(`OK    ${check.name} (${check.path})`);
      }
    } catch (error) {
      failures++;
      errorLog(`FALLO ${check.name} (${check.path}): ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (failures > 0) {
    errorLog(`\n${failures} verificación(es) fallaron.`);
    return failures;
  }
  log("\nProducción OK: disponibilidad, API de cursos, CSP estricta en scripts y cabeceras verificadas.");
  return 0;
}

const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const failures = await runChecks({ base: process.env.PROD_URL || DEFAULT_BASE_URL });
  if (failures > 0) process.exit(1);
}
