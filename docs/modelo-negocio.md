# Modelo de negocio — MéritoDocente

**Fecha:** 2026-12-03  
**Estado:** hipótesis a validar (no hay ventas ni validación externa acreditada)  
**Fuente:** feedback de jurados Areandina Impulsa 2026 + estado real del producto

## 1. Problema

Los docentes aspirantes al concurso de méritos en Colombia enfrentan preparación dispersa: normativa extensa, poca retroalimentación personalizada, dificultad para saber qué reforzar y oferta formativa costosa o genérica. El dolor no es solo "estudiar", sino **saber qué estudiar, practicar con retroalimentación y medir avance**.

## 2. Propuesta de valor

**MéritoDocente** acompaña la preparación con un ciclo: **Diagnosticar → Aprender → Practicar → Mejorar**.

- **Diagnóstico piloto**: identifica áreas fuertes y débiles por categoría.
- **Cursos por módulos/lecciones**: contenido organizado por temas relevantes.
- **Quizzes con retroalimentación**: calificación en backend, explicación por respuesta.
- **Seguimiento de progreso**: el usuario retoma donde quedó y ve su avance.
- **Evaluación final por curso**: verificación de dominio con umbral configurable.

> Promesa responsable: herramienta de acompañamiento; **no** reemplaza información oficial ni garantiza resultado en concurso.

## 3. Segmentos de clientes (hipótesis)

| Segmento | Quién | Dolor | Disposición a pagar (hipótesis a validar) | Canal |
|---|---|---|---|---|
| **B2C - Aspirantes concurso** | Docentes que se presentarán al concurso de méritos | Necesitan prepararse con tiempo limitado y foco | Media: ya pagan cursos/preuniversitarios | Redes, WhatsApp, referidos, comunidades docentes |
| **B2C - Docentes en formación** | Estudiantes de licenciatura / recién egresados | Quieren anticipar preparación | Baja-media | Universidades, facultades de educación |
| **B2B - Instituciones** | Facultades de educación, normales superiores | Quieren mejorar tasa de éxito de egresados | Alta por cohorte/licencia | Convenios, ventas directas |
| **B2B - Secretarías/entes** | Secretarías de educación, programas de formación | Formación masiva de docentes | Alta pero ciclo largo | Licitación/convenio |

**Segmento inicial recomendado:** B2C aspirantes al concurso + piloto con facultad/normal aliada (para credibilidad y casos).

## 4. Modelo de monetización (hipótesis)

| Modelo | Qué incluye | Precio hipotético (validar) | Objetivo |
|---|---|---|---|
| **Gratis (adquisición)** | Registro, diagnóstico piloto, 1 curso/módulo de muestra, progreso básico | $0 | Captura de leads, validación, viralidad |
| **Premium individual** | Acceso completo a cursos, simulacros ilimitados, analítica por categoría, plan de estudio, insignias | $39.000–$79.000 COP/mes o $149.000–$249.000 COP por convocatoria | Ingreso recurrente/por campaña |
| **Pack convocatoria** | Acceso por 3-6 meses hasta la fecha del concurso + simulacros + actualizaciones | $199.000–$349.000 COP | Ticket único, alineado al evento |
| **Institucional (B2B)** | Licencias por cohorte, panel de seguimiento, reporte agregado, contenido adaptado | $15.000–$40.000 COP/usuario/mes (volumen) | Escalabilidad y contratos |

> **Importante:** precios son hipótesis. Validar con entrevistas y encuesta de disposición a pagar antes de publicar.

## 5. Canales

- **Adquisición**: contenido orgánico (TikTok/Reels/YouTube Shorts con tips de concurso), WhatsApp, grupos de docentes, referidos, alianzas con facultades.
- **Activación**: diagnóstico piloto gratuito como gancho (ya existe).
- **Retención**: progreso, recordatorios, plan de estudio, nuevos simulacros.
- **Ingreso**: checkout simple (Wompi/MercadoPago/Stripe) cuando se valide precio; mientras tanto, lista de espera + piloto pagado manual.

## 6. Relación con clientes

- Autoservicio (B2C) + soporte WhatsApp/comunidad.
- Acompañamiento para pilotos institucionales (B2B).
- Ciclo de feedback: encuesta post-diagnóstico, NPS, entrevistas.

## 7. Fuentes de ingreso

1. Suscripción/pago por convocatoria (B2C).
2. Licencias institucionales por cohorte (B2B).
3. Futuro: talleres en vivo, simulacros premium, certificación de finalización (no oficial).

## 8. Recursos clave

- **Producto**: plataforma web (SPA + Express + PostgreSQL/Supabase), ya desplegada en Vercel.
- **Contenido**: banco de preguntas validadas, cursos por área, retroalimentaciones pedagógicas.
- **Equipo**: desarrollo, pedagogía/diseño instruccional, comercial/alianzas.
- **Datos**: resultados agregados de diagnóstico para mejorar contenido (con consentimiento).

## 9. Actividades clave

- Crear/validar contenido académico (banco de preguntas, explicaciones).
- Operar piloto con docentes y recoger métricas.
- Validar monetización (entrevistas + experimento de precio).
- Mejorar UX y retención (onboarding, progreso, recordatorios).

## 10. Socios clave

- Facultades de educación / normales superiores (canal B2B y credibilidad).
- Docentes expertos (validación de contenido).
- Comunidades de aspirantes (distribución).
- Proveedores: Vercel, Supabase, pasarela de pagos.

## 11. Estructura de costos

| Costo | Tipo | Nota |
|---|---|---|
| Infraestructura (Vercel/Supabase) | Variable bajo | Escala con uso; free/low tier al inicio |
| Creación/validación de contenido | Fijo/variable | Mayor costo; puede escalar con expertos + revisión |
| Marketing/adquisición | Variable | Orgánico al inicio; pago si CAC < LTV |
| Desarrollo/mantenimiento | Fijo | Equipo fundador al inicio |
| Legal/contable | Fijo bajo | Al formalizar ventas |

## 12. Escalabilidad

- **Técnica**: serverless (Vercel) + Postgres gestionado (Supabase); calificación en backend; contenido en BD. Costo marginal por usuario bajo.
- **Operativa**: editor/importador de preguntas (roadmap) para escalar banco; plantillas de curso.
- **Mercado**: mismo modelo replicable a otros concursos/certificaciones docentes en LATAM.

## 13. Métricas a validar (piloto)

- Activación: % registros que inician diagnóstico.
- Finalización: % que completan diagnóstico/curso.
- Retención: % que vuelven en 7 días.
- Intención de pago: % que dice "sí pagaría" y rango.
- CAC estimado por canal.
- NPS / utilidad percibida (encuesta).

## 14. Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Nadie paga | Validar willingness-to-pay antes de construir paywall; empezar con piloto pagado manual |
| Contenido desactualizado/oficialidad | Disclaimer claro; fuentes citadas; proceso de revisión editorial |
| Baja retención | Onboarding, plan de estudio, recordatorios, feedback útil |
| Competencia de cursos genéricos | Diferenciación: diagnóstico por categoría + retroalimentación + foco concurso Colombia |
| Dependencia de calendario de concurso | Packs por convocatoria; ampliar a formación continua docente |

## 15. Próximos experimentos (2 semanas)

1. **Entrevistas**: 10 docentes aspirantes, guion de 15 min.
2. **Encuesta**: enviar a registrados; preguntar rango de precio y características que pagarían.
3. **Landing con CTA "piloto"**: medir clicks/registros interesados en versión premium.
4. **Piloto con 10 docentes**: métricas descriptivas, sin prometer eficacia.
