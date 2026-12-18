# MéritoDocente - MOOC Platform

Plataforma MOOC para preparación de concursos de méritos docentes con cursos, evaluaciones tipo prueba y seguimiento de progreso.

## Estado y pendientes

El estado vigente, lo que falta por prioridad y lo que requiere decisión humana
están en `docs/handoff.md`; el contexto operativo para agentes, en `AGENTS.md`;
el modelo de ramas y de publicación, en `docs/estrategia-ramas.md`.

- Rama de producción: `main` (histórico de la reconstrucción:
  `recovery/integracion-20261031`).
- Producción: <https://mooc-docente.vercel.app> — despliegue verificado el
  2026-11-02 (ver `docs/deploy-vercel.md`).

## Requisitos previos

- Node.js >= 18.x
- PostgreSQL >= 14
- npm (incluido con Node.js)

## Instalación

```bash
# 1. Clonar repositorio
git clone <repo-url>

# 2. Instalar dependencias
npm install

# 3. Configurar variables de entorno
cp .env.example .env
# Editar .env con tus credenciales de la base de datos

# 4. Crear base de datos y aplicarle esquema + migraciones
createdb meritodocente
npm run db:preparar

# 5. Poblar datos iniciales
npm run seed

# 6. Iniciar servidor
npm run dev

# 7. (Opcional) Iniciar servidor de pruebas
npm run seed && npm run dev
```

## Configuración (.env)

| Variable | Por defecto | Descripción |
|----------|-------------|-------------|
| `PORT` | `3000` | Puerto del servidor |
| `NODE_ENV` | `development` | Entorno de ejecución |
| `DATABASE_URL` | - | URL de conexión PostgreSQL |
| `JWT_SECRET` | - | Secret para firmar tokens JWT |
| `JWT_EXPIRES_IN` | `7d` | Expiración del token |

## API Endpoints

### Autenticación
- `POST /api/v1/auth/register` - Registro
- `POST /api/v1/auth/login` - Login
- `GET /api/v1/auth/me` - Usuario actual

### Cursos
- `GET /api/v1/courses` - Lista de cursos
- `GET /api/v1/courses/:id` - Detalle de curso con módulos y lecciones

### Progreso
- `GET /api/v1/progress` - Progreso del usuario
- `POST /api/v1/progress/lesson/:lessonId` - Completar lección

### Usuario
- `GET /api/v1/users/profile` - Perfil
- `PUT /api/v1/users/profile` - Actualizar perfil
- `GET /api/v1/users/enrollments` - Inscripciones

## Modelos de datos

Ver `database/schema.sql` para la definición completa.

## Frontend

El frontend SPA está en `indexInicial.html` y consume la API en `http://localhost:3000/api/v1`.

## Testing y verificación

```bash
npm test             # Jest (requiere DATABASE_URL y JWT_SECRET; ver base local en docs/arquitectura-frontend.md §8)
npm run verify       # sintaxis + secretos + audit prod + Jest
npm run test:e2e     # Playwright + axe (portada, diagnóstico y modal de login; CI usa Chromium)
npm run check:syntax
npm run check:secrets
npm run audit:prod
npm run check:prod   # verificación de producción (health, cursos, CSP y cabeceras)
```

CI en GitHub Actions (`.github/workflows/ci.yml`) ejecuta `npm ci`, `check:syntax`, `check:secrets`, `audit:prod`, SBOM, `db:preparar`, `seed` y Jest sobre PostgreSQL 17. También hay CodeQL, Dependabot y monitor de producción cada 30 min.
Revisión Playbook v2 y brechas: `docs/AUDITORIA_PLAYBOOK.md`. Política de seguridad: `SECURITY.md`. Revisión 2026-12-18: CI/CodeQL/monitor activos, cabeceras ampliadas, fix de sintaxis en `admin-control.js`, 31 suites / 215 pruebas en verde y producción verificada con `check:prod`.

## Estructura del proyecto

```
src/
├── config/          # Configuración de base de datos
├── controllers/     # Controladores
├── middleware/       # Middleware (auth)
├── models/          # Modelos de datos
├── routes/          # Rutas API
├── seed/            # Seed de datos
├── services/        # Lógica de negocio
├── utils/           # Utilidades (validadores)
└── server.js        # Punto de entrada
```