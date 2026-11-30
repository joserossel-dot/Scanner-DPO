# Recorrido autoguiado actual de Scanner DPO

**Revisión estática:** 30-11-2026. Este mapa describe el comportamiento que se observa en el código; no sustituye pruebas de extremo a extremo, validación con clientes ni definición comercial. El segmento confirmado es pymes chilenas de servicios profesionales o digitales, con sitio web y tratamientos de complejidad baja/media. La presencia del sitio todavía no se captura ni se evalúa.

## Resumen ejecutivo

Scanner DPO ya cuenta con piezas útiles —registro, admisibilidad con revisión profesional, descubrimiento adaptativo, escáner estático, inventario RoPA, tareas, documentos revisables y gestión ARCO+— pero no las presenta como una ruta continua. La admisibilidad `SME_SCOPE_V4` pregunta por volumen elevado de datos y datos sensibles para orientar posible asesoría adicional, sin exclusión automática. El expediente ya permite solicitar esa continuidad: el caso pasa a `ONBOARDING`/`SPECIAL` y queda auditado como `ESCALATED`, sin activar tareas, calendario o documentos estándar. La asignación, cotización, notificaciones y agenda siguen siendo manuales. Hay dos carriles que se cruzan parcialmente: el workspace del servicio gestionado y el diagnóstico/escáner tradicional. Las respuestas, hallazgos, planes, tareas y documentos se guardan en modelos diferentes; por eso un hallazgo o una respuesta desconocida no pasa automáticamente al backlog operativo ni a los documentos.

## Mapa de pantallas y datos

```mermaid
flowchart TD
  A[Registro / login] --> B[Organización por defecto]
  B --> C[Dashboard: pestaña Servicio]
  C --> D[Admisibilidad SME_SCOPE_V4]
  D --> E[Revisión profesional]
  E --> F[Activar engagement]
  F --> G[Tareas y calendario del servicio]
  F --> H[Borradores documentales revisables]
  D --> S[Solicitar asesoría personalizada]
  S --> T[ONBOARDING / SPECIAL: alcance manual]

  B --> I[Dashboard: pestaña Diagnóstico]
  I --> J[Descubrimiento adaptativo]
  J --> K[Sesión y respuestas]
  K --> L[Borradores de procesos / RoPA]
  I --> M[Cuestionario especializado legado]
  I --> N[Escáner web estático]
  M --> O[Informe, hallazgos y action_plan]
  N --> O
  O --> P[Diagnóstico combinado]
  O -. no convierte automáticamente .-> G
  O -. no confirma hechos .-> H
  K -. unknown_fields no crea tareas .-> G
```

El diagrama muestra componentes y persistencias; no implica que todos los usuarios deban recorrer hoy una secuencia obligatoria de izquierda a derecha.

| Etapa actual | UI y API principales | Qué persiste y estado del flujo |
|---|---|---|
| Registro/login y organización | `/register`, `/login`; `POST /api/auth/register`, `POST /api/auth/login` | El registro crea usuario, organización, membresía owner y organización por defecto. El login requiere verificación. La UI protege `/dashboard`; la pestaña se conserva en `?tab=...` y admite recarga/enlace directo. El selector de organización sigue sin estar expuesto. |
| Workspace y admisibilidad | Pestaña Servicio; `GET /api/service/workspace`, `POST /api/service/eligibility` | La ficha admite identidad y contactos. La admisibilidad V4 pide trabajadores, actividad, operación en Chile y revisión explícita de riesgos, volumen alto y datos sensibles; guarda respuestas y versión. “No sé”, activadores y actividades fuera de las dos categorías iniciales pueden derivar a revisión humana. La evaluación no confirma cumplimiento ni completa el criterio de sitio web. |
| Continuidad personalizada | Expediente Servicio; `POST /api/service/engagement/personalized-consultation` | Para una evaluación vigente `SPECIAL_ASSESSMENT`, la persona autorizada puede registrar una solicitud tenant-scoped e idempotente. Se guarda como `ESCALATED` y el engagement cambia a `ONBOARDING`/`SPECIAL`; el workspace presenta una ruta personalizada y oculta tareas, calendario, indicador de preparación y documentos estándar. Cotización, asignación, contacto y agenda siguen manuales. |
| Activación del servicio | Revisión por rol `service.review`; endpoint de activación del workspace | Solo `STANDARD` y `STANDARD_WITH_ADDON` pueden activar el paquete estándar después de revisión profesional. Las evaluaciones heredadas no se pueden aprobar/activar y la activación usa la última evaluación vigente. Una vez activo el paquete estándar, el sistema crea sus tareas/calendario. |
| Descubrimiento adaptativo | Pestaña Diagnóstico; `GET /api/discovery/schema`, sesiones y procesos | Persiste sesión, respuestas, desconocidos y completitud; al volver, la UI recupera la sesión actual y sus procesos. Permite reabrir/editar procesos no mapeados y generar borradores RoPA. Procesos ya mapeados quedan en solo lectura; los desconocidos aún no crean tareas concretas. |
| Cuestionario legado | Panel “cuestionario especializado anterior”; `POST /api/reports/evaluate` | Guarda respuestas, hallazgos y `action_plan` en `audit_reports`; puede proponer borradores RoPA. Es un segundo carril y guarda al enviar, no cada cambio. El endpoint de diagnóstico combina cuestionario y último escaneo. |
| Escáner web | Pestaña Scanner; `POST /api/scan`, `/api/scan/latest`, `/api/scan/history` | Ejecuta auditoría estática y persiste URL, score, hallazgos, páginas y `action_plan` en `audit_reports`. El formulario es independiente del onboarding, no fija el sitio en la organización y parte con una URL local de demostración. No es un pentest ni una confirmación jurídica. |
| Tareas/seguimiento | Panel del workspace activo; tareas de `compliance_tasks` | El workspace consulta próximas tareas y permite actualizar estado. El plan del escáner/cuestionario permanece en `audit_reports.action_plan`; no se convierte automáticamente en esas tareas. Las solicitudes de ayuda se guardan como `implementation_requests`, no como tareas. |
| Documentos | Workspace activo; generación/revisión de documentos de servicio | El workspace produce borradores HTML versionados y revisables; usa información de organización y RoPA confirmado. No es una entrega automática: mantiene estado de revisión. En paralelo, el dossier legado ofrece una descarga `.txt` con etiqueta de PDF; el PDF real está pendiente. Otros generadores legacy tienen persistencias distintas. |

## Brechas que cortan la continuidad

1. **Inicio sin sitio asociado.** Registro, ficha y admisibilidad no capturan ni verifican la URL del sitio; el escáner vuelve a pedir una URL libre y su valor inicial es de demostración. No hay una única referencia al sitio vinculada a la organización.
2. **Dashboard con navegación reanudable, onboarding todavía no unificado.** La pestaña se preserva por query param y admite back/forward; no se guarda un paso único de onboarding ni un estado de progreso común entre módulos.
3. **Descubrimiento parcialmente reanudable.** La UI recupera procesos de la sesión actual y permite editar los no mapeados; faltan pausa/delegación y listado/selección de sesiones históricas. La encuesta legado conserva otro mecanismo, con guardado al envío.
4. **Hallazgos y desconocidos no alimentan el backlog único.** `action_plan`, `unknown_fields`, `implementation_requests` y `compliance_tasks` son registros separados. El cliente no recibe automáticamente tareas asignables a partir de hallazgos o preguntas sin resolver.
5. **Múltiples fuentes de verdad.** Descubrimiento, informes, RoPA, flujos y documentos tienen persistencias diferenciadas. Los borradores derivados deben seguir marcados como no confirmados; ciertos valores propuestos por el servicio legado no son hechos empresariales confirmados.
6. **Salidas documentales heterogéneas.** El workspace versiona borradores HTML y flujo de revisión; el dossier legado simula PDF con texto plano, y los generadores antiguos guardan de otra forma. No hay un paquete final único con estado/versión/pedientes consistentes.
7. **Admisibilidad solo cubre parte del perfil fijado.** V3 valida datos explícitos de trabajadores, actividad, Chile y riesgo, pero aún no captura sitio web ni define automáticamente la complejidad baja/media. La política de actividades externas al segmento es una derivación provisional a revisión humana.
8. **Organización implícita para el cliente.** El backend resuelve una organización activa y permite el header correspondiente, pero el frontend utiliza la predeterminada y no expone gestión/selección multi-organización.

## Orden de trabajo recomendado (sin cerrar decisiones comerciales)

1. **Conectar el acceso:** conservar la pestaña del dashboard y recuperar procesos de la sesión vigente ya está implementado; falta un estado de etapa de onboarding que enlace organización, admisibilidad, sesión y progreso común. No obliga a decidir todavía criterios comerciales.
2. **Diseñar el flujo de datos común:** usar hechos declarados, detectados, inferidos, confirmados y respaldados por evidencia; separar observaciones de escáner de respuestas confirmadas.
3. **Hacer reanudable el descubrimiento:** recuperar respuestas y procesos existentes, permitir continuar/editarlos y registrar de forma visible qué falta.
4. **Unificar acciones:** crear una transformación explícita y revisable desde brechas/desconocidos hacia tareas con origen, responsable sugerido y evidencia requerida, sin convertir hallazgos en hechos automáticamente.
5. **Conectar el paquete documental:** generar desde datos confirmados y versionados, mostrar pendientes y alinear revisión/entrega; implementar exportación PDF real antes de presentar esa salida como PDF.
6. **Captura de sitio y admisibilidad final:** incorporar cuando se validen requisito exacto de sitio, criterios de complejidad y rutas comerciales; hasta entonces mantener la revisión manual para casos fuera del alcance provisional.

## Decisiones comerciales todavía abiertas

Este mapa no decide qué cuenta como pyme, cómo se cuentan trabajadores/contratistas o grupos, qué ejemplos definen servicios digitales, si se exige sitio propio o cualquier presencia web, cómo se define la complejidad baja/media ni qué oferta corresponde a empresas fuera del segmento. Esas decisiones se mantienen en `docs/admisibilidad-mvp-segmento-inicial.md`.


## Actualización técnica — 30-11-2026

El dashboard espera la recuperación de la sesión vigente antes de habilitar el selector de actividades y conserva la pestaña en la URL. La primera selección inicia o reutiliza una sesión en curso; un advisory lock por organización serializa solicitudes concurrentes, y el backend aplica contexto transaccional de organización a las rutas tenant-owned de sesiones/procesos. El borrador RoPA usa su propia transacción con el mismo contexto. Esto evita declarar resueltos el onboarding común, la selección de sesiones históricas, las tareas para desconocidos o la validación integral de RLS en producción.


La revisión final también cerró una brecha de continuidad: tras crear una actividad, la UI conserva su identificador y pasa a actualizarla; durante el guardado no permite cambiar de actividad. Si el inicio reutiliza una sesión preexistente, vuelve a cargar su lista de procesos.
