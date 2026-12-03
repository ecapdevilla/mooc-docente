# Plantilla para módulos futuros (Mooc-Docente)

Guía corta para agregar un módulo nuevo sin romper la arquitectura actual (SPA clásica sin bundler + Express + PostgreSQL).

## Checklist

1. **Definir alcance**
   - Nombre, ruta hash, roles, datos, API, migración, pruebas.
   - Decidir si es público, autenticado o admin.
2. **Base de datos (si aplica)**
   - Crear `database/migrations/YYYYMMDD_nombre.sql` (aditiva, idempotente, `BEGIN/COMMIT`).
   - Reflejar en `database/schema.sql`.
   - Registrar en `scripts/preparar-base-local.js`.
   - Aplicar en local y en Supabase producción antes de desplegar código que dependa de la tabla.
3. **API (si aplica)**
   - Ruta en `src/routes/<modulo>.js`.
   - Validación en `src/utils/validators.js`.
   - Registrar en `src/server.js` bajo `/api/v1/<modulo>`.
   - No exponer secretos; usar SQL parametrizado.
4. **SPA**
   - Marcar vista en `indexInicial.html` (solo marcado, sin `<style>` ni `<script>` inline).
   - JS de vista en `public/js/vistas/<modulo>.js`.
   - Registrar script en `indexInicial.html` **antes** de `public/js/principal.js`, en el orden correcto.
   - Usar `data-action` + `public/js/nucleo/acciones.js` (no atributos `on*`).
   - Registrar ruta hash en `public/js/nucleo/ruta.js`.
5. **Pruebas**
   - API: `tests/<modulo>.test.js` con `tests/helpers.js`.
   - UI/jsdom: agregar caso en suite existente o nueva suite con `tests/spa-dom.js`.
   - Ejecutar `node --check` en JS tocados y `npx jest <suites> --maxWorkers=2`.
6. **Docs**
   - Actualizar `docs/handoff.md` (estado/pendientes) y, si cambia contrato, el doc específico.

## Molde de vista SPA

```html
<!-- indexInicial.html -->
<section id="view-mi-modulo" class="view hidden" aria-labelledby="miModuloTitle">
  <div class="container">
    <h1 id="miModuloTitle">Mi módulo</h1>
    <div id="miModuloContent"></div>
  </div>
</section>
```

```js
// public/js/vistas/mi-modulo.js
function renderMiModulo() {
  const el = document.getElementById('miModuloContent');
  if (!el) return;
  el.innerHTML = `<p>Contenido</p>`;
}
window.renderMiModulo = renderMiModulo;
```

```js
// public/js/nucleo/acciones.js
'open-mi-modulo': () => showView('mi-modulo'),
```

```js
// public/js/nucleo/ruta.js
// agregar case/ruta '#/mi-modulo' -> showView('mi-modulo') con replaceState/pushState según corresponda.
```

## Molde de ruta API

```js
const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');

router.get('/', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT 1 AS ok');
    res.json({ ok: true, rows });
  } catch (err) {
    console.error('❌ Mi modulo error:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
```

## Módulos candidatos (backlog)

| Módulo | Objetivo | Dependencias | Prioridad |
|---|---|---|---|
| Planes/Pagos | Cobro premium (Wompi/MercadoPago), suscripción por convocatoria | Validación WTP, legal/tributario | Alta después de validar |
| Certificados | Certificado de finalización (no oficial) con verificación | Reglas de completitud | Media |
| Admin contenido | Editor/importador de preguntas y cursos | Banco editorial, roles | Alta |
| Notificaciones | Recordatorios de estudio, email/WhatsApp | Consentimiento, proveedor | Media |
| Analítica cohortes B2B | Panel institucional por cohorte | Modelo institucional, roles | Media |
| Simulacro gratuito | Prueba sin registro con conversión a registro | Banco de preguntas, límites | Alta |

> Antes de construir pago real: validar disposición a pagar con `docs/piloto-evidencia/` y leads en `pilot_leads`.
