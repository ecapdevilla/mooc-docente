# Política de seguridad — MéritoDocente

## Reporte de vulnerabilidades
Si encuentras una vulnerabilidad en https://mooc-docente.vercel.app o en el repositorio `ecapdevilla/mooc-docente`, escribe a **estiben.capdevilla@gmail.com** con:
- descripción del problema y posible impacto,
- pasos de reproducción (sin incluir datos personales de terceros ni secretos),
- alcance afectado (URL, endpoint, commit si lo conoces).

No publiques detalles explotables ni accedas a datos de otras personas antes de la corrección. Confirmaré recepción en un máximo de 72 h y coordinaré la corrección y divulgación responsable.

## Alcance
- Aplicación Express serverless (`api/index.js` → `src/server.js`) desplegada en Vercel y el SPA estático (`indexInicial.html` + `public/**`).
- Base de datos PostgreSQL/Supabase de producción y migraciones en `database/migrations/`.
- Quedan fuera de alcance: ingeniería social, denegación de servicio volumétrica, cuentas de terceros y ataques físicos.

## Prácticas vigentes
- **Secretos:** `.env*` ignorado por Git; `DATABASE_URL`, `JWT_SECRET` y credenciales de Supabase viven solo en Vercel/entorno local; escaneo automático con `npm run check:secrets` en CI y `verify`.
- **Autenticación/autorización:** contraseñas con bcrypt, JWT firmado, rutas admin protegidas por rol y pruebas de seguridad (401/403); rate limiting global en `/api/` y específico en endpoints sensibles.
- **Cabeceras y CSP:** `script-src 'self'` y `script-src-attr 'none'` (sin scripts inline), `frame-ancestors 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `upgrade-insecure-requests`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`/`Cross-Origin-Resource-Policy: same-origin`, `X-Permitted-Cross-Domain-Policies: none`. `style-src` conserva `'unsafe-inline'` por atributos `style` del marcado (deuda documentada; sin `<style>` inline).
- **Datos:** consultas parametrizadas con `pg`, validación Joi, límite de cuerpo JSON de 10 KB y errores genéricos en producción.
- **Cadena de suministro:** CI con `npm ci`, `npm audit --omit=dev --audit-level=high`, SBOM CycloneDX, CodeQL (`security-extended`) y Dependabot semanal.
- **Continuidad:** migraciones idempotentes en `database/migrations/`, seed reproducible, respaldos gestionados de Supabase; runbook en `docs/deploy-vercel.md` y estado en `docs/handoff.md`.

## Recursos
- Handoff y pendientes: `docs/handoff.md`.
- Auditoría Playbook v2: `docs/AUDITORIA_PLAYBOOK.md`.
- Despliegue y operación: `docs/deploy-vercel.md`.
- Privacidad: el sitio no usa cookies de terceros ni analítica; datos de cuenta y progreso en Supabase.

## Divulgación
Se solicita divulgación coordinada hasta que exista una corrección disponible. No se ofrece recompensa económica.
