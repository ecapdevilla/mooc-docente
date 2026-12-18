# Auditoría Playbook de Desarrollo v2 — MéritoDocente

Revisión realizada el 2026-12-18 sobre `main` (`be8aacf` + mejoras de esta iteración). Complementa `docs/handoff.md`, `AGENTS.md` y `docs/deploy-vercel.md`.

## 1. Estado encontrado
- **Fortalezas:** aplicación real en producción (https://mooc-docente.vercel.app), backend Express + PostgreSQL/Supabase con migraciones idempotentes, SPA modularizada sin scripts inline, autenticación JWT + bcrypt, rate limiting, pruebas Jest extensas, documentación operativa muy detallada y despliegue verificado (`/health` reporta `c39c8de`).
- **Verificación local:** con PostgreSQL 17 temporal (`db:preparar` + `seed`) se ejecutaron **31 suites / 215 pruebas Jest en verde**. El `.env` local apunta a una base `localhost:5432` cuya contraseña no autentica en esta máquina (problema conocido del handoff); no bloquea CI ni el entorno temporal.
- **Producción:** `/api/v1/courses` responde 200 con 3 cursos; el esquema de producción ya tiene `lesson_quiz_responses` (P0 del handoff resuelto), `quiz_attempts` ampliado, `product_events`, `orders`, `virtual_classes`, `admin_audit_log` y `pilot_leads` (`20261203/20261204` aplicadas).

## 2. Brechas Playbook detectadas
| Área | Hallazgo | Acción en esta iteración |
|---|---|---|
| CI/CD | No existían workflows de GitHub Actions ni verificación de sintaxis/secretos/auditoría | `ci.yml` con PostgreSQL 17, SBOM y Jest; `monitor.yml` cada 30 min; `codeql.yml`; `dependabot.yml` |
| Verificación de producción | Sin script reproducible de health/API/CSP/cabeceras | `scripts/check-production.mjs` + `npm run check:prod` |
| Cabeceras | Faltaban `Permissions-Policy`, `COOP`, `CORP`, `X-Permitted-Cross-Domain-Policies` y `X-Frame-Options` en rutas estáticas | Añadidas en `vercel.json` (por ruta) y middleware de `src/server.js` |
| Dependencias | `npm audit` reportaba `semver` moderado en dependencia de `jsonwebtoken` | `npm audit fix` aplicado; `audit:prod` queda en CI/verify |
| Estilos inline | 55 atributos `style=` y `style-src 'unsafe-inline'` | Deuda documentada (0 `<style>` inline); candidata a siguiente iteración con migración a clases CSS |
| Documentación de seguridad | Sin `SECURITY.md` ni auditoría Playbook | `SECURITY.md` + este documento |

## 3. Scorecard (2026-12-18)
| # | Dimensión | Puntaje | Evidencia / brecha |
|---|---|---:|---|
| D1 | Requisitos y trazabilidad | 3 | AGENTS, handoff, roadmap y documentación funcional extensa; sin matriz RF/RNF formal |
| D2 | Diseño y arquitectura | 4 | Express + PostgreSQL/Supabase, SPA modular, migraciones idempotentes, ADR/decisiones |
| D3 | Código y control de versiones | 3 | JS consistente, revisiones documentadas; sin lint formal |
| D4 | Pruebas y verificación | 4 | 31 suites / 215 pruebas; CI con PostgreSQL 17; brecha: sin E2E navegador/axe automatizado |
| D5 | CI/CD y releases | 4 | CI, CodeQL, monitor, Dependabot y SBOM añadidos; despliegue manual Vercel documentado |
| D6 | Errores y resiliencia | 4 | Rate limit, validación Joi, errores 400/401/403/409/503, migraciones idempotentes |
| D7 | Observabilidad | 3 | `/health` con commit, morgan, monitor 30 min; sin APM |
| D8 | Datos y migraciones | 4 | 11 migraciones idempotentes, seed, verificación de producción; brecha: sin backup/restore propio en repo |
| D9 | Integraciones y contratos | 3 | API REST documentada y probada; sin OpenAPI formal |
| D10 | Seguridad y privacidad | 4 | CSP con `script-src 'self'` y `script-src-attr 'none'`, JWT/bcrypt, rate limit, headers ampliados, secretos escaneados, CodeQL; `style-src` con inline y sin pentest |
| D11 | UX y accesibilidad | 4 | Diseño responsive y **E2E Playwright + axe 0 violaciones** en portada, modal de login y simulacro diagnóstico; contraste/jerarquía/nombres accesibles corregidos; brecha: vistas autenticadas sin axe E2E |
| D12 | Rendimiento | 3 | SPA estática pequeña, sin presupuesto de bundle ni medición de campo reciente |
| D13 | Backups y recuperación | 2 | Backups gestionados de Supabase documentados; sin script/drill propio |
| D14 | Documentación y agentes | 4 | README, AGENTS, handoff, arquitectura, deploy y evidencias |
| D15 | Mantenimiento | 3 | Dependabot añadido, contrato de ramas/despliegue; sin SLA formal |

**Total: 52 / 60 = 86,7 % — Avanzado.**

## 3.bis Evidencia de cierre de la revisión (2026-12-18)
- **Correcciones aplicadas tras CodeQL:** fix de sintaxis en `public/js/vistas/admin-control.js` (bloqueaba la carga del script), CORS sin wildcard por defecto, rate limit en rutas HTML, sanitización de logs de error, detección de host Supabase con `URL`, verificación JWT con `HS256` explícito y normalización de Buffer XLSX.
- **CI/CodeQL:** CI `50335418235` ✅ (sintaxis, secretos, audit, SBOM, PostgreSQL 17, migraciones, seed y Jest) y CodeQL `50335418146` ✅ sobre `72da826`; se cerraron 15 hallazgos (11 corregidos y 4 descartados con justificación: 3 regex solo de pruebas y 1 falso positivo de auth con JWT HS256 + usuario activo en BD). **0 alertas abiertas.**
- **Producción:** deploy `72da826` en https://mooc-docente.vercel.app; `npm run check:prod` ✅ (health, cursos, CSP, cabeceras ampliadas); monitor programado añadido.
- **Pruebas locales:** PostgreSQL 17 temporal + `db:preparar` + `seed`: **31 suites / 215 pruebas Jest en verde**.
- **Nota:** no se creó tag nuevo; el último tag existente del repositorio permanece intacto. Los archivos locales sin trackear `docs/formulacion-proyecto.md` y `tmp_check.js` no se tocaron ni se commitearon.
- **E2E Playwright + axe (2026-12-18):** nuevos `playwright.config.js` y `e2e/public.spec.js` (3 pruebas: portada, simulacro diagnóstico y modal de login) con `@axe-core/playwright`; corregidos contraste (`feature-card p`, `footer-bottom`), jerarquía de encabezados (h2/h3/h4) y nombres accesibles de logos. CI ejecuta `npm run test:e2e` con Chromium; local **3/3** y contra producción **3/3**; deploy `39980b6` verificado con `check:prod` OK; CI `50337931786` ✅ y CodeQL `50337931741` ✅ 0 alertas.

## 4. Próximos pasos recomendados (no bloqueantes)
1. Migrar los 55 atributos `style` a clases CSS y retirar `'unsafe-inline'` de `style-src`.
2. Añadir E2E Playwright + axe para login, curso, evaluación y diagnóstico.
3. Script de backup/restore lógico y drill (RPO/RTO) para el esquema de Supabase.
4. Contrato OpenAPI y presupuesto de rendimiento en CI.
5. Rotar credenciales que hayan circulado y confirmar MFA en Supabase/GitHub/Vercel.
