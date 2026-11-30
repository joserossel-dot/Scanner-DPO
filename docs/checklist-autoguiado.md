# Checklist — Plataforma autoguiada Scanner DPO

**Inicio del seguimiento:** 26-11-2026
**Alcance:** convertir Scanner DPO en una plataforma autoguiada y competitiva en Chile.
**Base de planificación:** revisión estática del commit `42e016542e9aa0de0eafa6790cd222b141140681` y roadmap de trabajo de 14–18 semanas.

## Estado actual

- [x] Revisión estática del repositorio y comparación funcional/comercial con Signo completadas. **Esto es análisis, no corrección de código.**
- [x] Roadmap inicial y criterios de salida del MVP definidos.
- [x] Riesgos principales identificados: configuración pública/API key, integridad de eventos públicos, aislamiento entre organizaciones, SSRF, artefactos versionados y fecha normativa chilena.
- [x] Segmento inicial confirmado por el usuario: pymes chilenas de servicios profesionales o digitales, con sitio web y tratamientos de complejidad baja/media.
- [x] Implementación del plan iniciada en código: la configuración CMP pública excluye `api_key`; capacitación, consentimiento CMP y consentimientos de formulario validan datos y vinculan registros al tenant desde configuración del servidor. Cambios probados localmente y mantenidos en una rama de trabajo; no implica merge ni despliegue.

## Fase 0 — Seguridad antes de datos reales

### Credenciales y endpoints públicos
- [x] Cambiar `GET /api/config/:domain` para devolver únicamente configuración pública del widget; nunca secretos ni claves con permisos de lectura. Se usa SELECT de columnas explícitas, serializador de allowlist y `Cache-Control: no-store`.
- [x] Separar la identificación pública del dominio de la clave administrativa: la respuesta del widget no contiene la clave; las rutas autenticadas de administración no se cambiaron.
- [ ] Rotar credenciales si se confirma que una clave sensible fue expuesta.
- [x] Revisar consentimiento y formularios: endpoints validan esquema, dominio y versión configurada; límites de frecuencia usan Redis compartido en producción; las respuestas no devuelven la fila con PII y el registro distingue versión de servidor de versión declarada.
- [ ] Definir y validar idempotencia/antirrepetición sin bloquear cambios legítimos posteriores de preferencias; validar la migración `021` en entorno controlado.
- [x] Capacitación pública: validar entrada, asociar `organization_id` desde configuración del servidor y no devolver PII; materiales públicos responden solo campos necesarios.
- [x] Capacitación pública: rate limiting de 100 solicitudes por IP cada 15 minutos mediante Redis compartido en producción; el endpoint deriva la IP de `req.ip`, sin confiar en `X-Forwarded-For` arbitrario.
- [ ] Confirmar topología del proxy y configurar saltos confiables antes de producción; probar límites con IP cliente real y múltiples instancias.
- [ ] Confirmar la necesidad, finalidad y retención de nombre/correo de empleados en capacitación.
- [x] Los nuevos registros de capacitación quedan asociados al `organization_id` resuelto por el servidor; no se emiten certificados automáticamente desde este endpoint.

### Aislamiento multiempresa
- [ ] Definir una estrategia única de tenancy para cada conexión/ruta: rol de DB, políticas RLS, contexto transaccional y filtros de aplicación.
- [ ] Resolver la discrepancia entre runbook, migraciones y acceso real del runtime.
- [ ] Añadir pruebas negativas de tenant A intentando leer, modificar y exportar datos de tenant B.
- [ ] Ejecutar las pruebas con el mismo rol y configuración que se usarán en producción.

### Escáner y abuso de recursos
- [ ] Completar mitigación SSRF para IPv4, IPv6, direcciones mapeadas, DNS rebinding y cada redirección.
- [ ] Asegurar que la IP validada sea la conexión utilizada, no solo una resolución previa por hostname.
- [ ] Añadir límites de páginas, tamaño, tiempo, concurrencia y frecuencia a todos los endpoints de escaneo.
- [ ] Diferenciar “sitio bloqueado/inaccesible” de “vulnerabilidad confirmada”; no elevar WAF/timeouts a críticos automáticamente.
- [ ] Añadir límites de tamaño y tipos permitidos a las cargas de evidencia.

### Higiene y CI
- [ ] Inspeccionar `backend/database.sqlite` sin divulgar registros; confirmar si los datos son sintéticos.
- [ ] Retirar `node_modules/`, `dist/` y SQLite del índice Git, manteniendo exclusiones en `.gitignore`.
- [ ] Si se encuentran datos personales o secretos, definir saneamiento del historial y acciones de respuesta antes de limpiar.
- [ ] Añadir CI: instalación limpia, lint/build, pruebas de rutas críticas, pruebas de aislamiento y detección de secretos.

**Criterio de salida Fase 0:** ningún secreto en respuestas públicas; cero cruces de tenant en pruebas; escáner incapaz de acceder a redes privadas; artefactos de riesgo revisados; validación y límites en endpoints públicos.

## Fase 1 — Recorrido autoguiado único

- [x] Segmento inicial: pymes chilenas de servicios profesionales o digitales, con sitio web y tratamientos de complejidad baja/media.
- [x] Documentar la propuesta provisional de admisibilidad, derivación, información incompleta y brechas del motor en `docs/admisibilidad-mvp-segmento-inicial.md`, distinguiendo filtros provisionales de alcance de cualquier diagnóstico jurídico.
- [x] `SME_SCOPE_V4` exige respuestas explícitas y agrega señales declaradas de volumen elevado de datos y datos sensibles; “Sí” o incertidumbre puede derivar a revisión de alcance/asesoría adicional. Los registros anteriores conservan su versión de reglas y deben reevaluarse bajo V4 para aprobar/activar.
- [x] Actividades distintas de servicios profesionales/digitales, códigos desconocidos y evaluaciones históricas no pueden aprobarse/activarse sin nueva evaluación vigente; los casos fuera del segmento se enrutan provisionalmente a revisión humana, no a rechazo.
- [x] Decisión del usuario: no excluir automáticamente empresas por tamaño, volumen de datos o tratamiento sensible; señalar que pueden requerir asesoría adicional y revisión de alcance.
- [x] Para `SPECIAL_ASSESSMENT`, implementar botón de asesoría personalizada, solicitud tenant-scoped e idempotente registrada como `ESCALATED`, y expediente `ONBOARDING`/`SPECIAL` sin activar tareas, calendario, preparación ni documentos del paquete estándar.
- [ ] Definir precio/cotización, asignación de asesor, contacto, notificaciones, agenda y SLA antes de prometer atención; hoy estos pasos son manuales.
- [ ] Validar definición de pyme, conteo de trabajadores, umbrales actuales (>100/>250, aún provisionales), actividades incluidas, requisito de sitio web y oferta/formato para asesoría adicional.
- [ ] Incorporar y validar la captura del sitio web, su relación con el segmento inicial y una salida de onboarding diferenciada; el sitio web aún no se captura ni evalúa.
- [ ] Versionar los criterios comerciales y los activadores que se validen; no permitir que datos incompletos sobre sitio, segmento o factores de riesgo produzcan una admisibilidad estándar.
- [x] Mapear el recorrido actualmente implementado, sus persistencias y quiebres de continuidad desde registro hasta documentos en `docs/recorrido-autoguiado-actual.md`; el mapa no implica que ya exista una ruta única.
- [x] La pestaña del dashboard se conserva en la URL y el cuestionario adaptativo recupera la sesión actual y sus actividades guardadas; los procesos no mapeados se pueden retomar/editar y los ya mapeados quedan en lectura.
- [ ] Diseñar e implementar la ruta única: registro → admisibilidad → perfil → actividades → hallazgos → plan/tareas → documentos, con estado persistente y opción de retomar.
- [ ] Unificar el cuestionario adaptativo como experiencia principal y retirar gradualmente el cuestionario legado.
- [ ] Implementar una pregunta principal por paso, respuestas Sí/No/No sé/No aplica y explicación contextual.
- [ ] Habilitar pausa/reapertura de sesiones, retomar etapas distintas de la pestaña/sesión actual y delegar secciones por área/responsable.
- [ ] Convertir cada “No sé” en una tarea concreta con responsable sugerido, no en “no existe”.
- [ ] Marcar cada hecho como declarado, detectado, inferido, confirmado o respaldado por evidencia.
- [ ] Probar un prototipo con cinco personas del segmento objetivo antes de ampliar el desarrollo.

**Criterio de salida Fase 1:** al menos cuatro de cinco personas completan el primer diagnóstico sin asistencia y explican su resultado y siguiente acción.

## Fase 2 — Núcleo de datos y normativa de Chile

- [ ] Consolidar el modelo para que organización, procesos, tratamientos, datos, sistemas, proveedores, flujos, retención, riesgos y evidencias alimenten los mismos documentos.
- [ ] Migrar el inventario/RoPA existente gradualmente al modelo común.
- [ ] Crear catálogo normativo versionado por jurisdicción, fuente, fecha de inicio/fin, versión, responsable revisor y estado.
- [ ] Corregir la documentación que mantiene la fecha anterior de vigencia de la Ley 21.719; reflejar 15-10-2027 conforme al aplazamiento de la Ley 21.855.
- [ ] Distinguir claramente reglas aplicables durante la transición y las que comienzan a regir en octubre de 2027.
- [ ] Mantener el historial de qué regla y fuente sustentaron cada documento o decisión.

**Criterio de salida Fase 2:** cada dato que alimenta un documento es trazable; se pueden actualizar reglas por fecha sin borrar versiones anteriores.

## Fase 3 — Primer resultado y paquete documental

- [ ] Generar diagnóstico con brechas, alcance, cobertura y limitaciones.
- [ ] Generar plan de acciones con responsable, prioridad, fecha objetivo y evidencia requerida.
- [ ] Completar inventario/RoPA y mapa simplificado de sistemas, destinatarios y transferencias.
- [ ] Completar borradores de política/aviso de privacidad y procedimiento para solicitudes de titulares.
- [ ] Completar borrador de procedimiento de incidentes y matriz inicial de riesgos/controles.
- [ ] Generar aviso de cookies solo si las respuestas y el sitio lo hacen aplicable.
- [ ] Generar DPA/contrato de proveedor solo con información suficiente.
- [ ] Eliminar afirmaciones predeterminadas sobre cifrado, DPO, transferencias o plazos que no hayan sido confirmadas.
- [ ] Mostrar preguntas pendientes en lugar de inferir hechos empresariales.
- [ ] Implementar descarga PDF real para el dossier anunciado como PDF; evaluar DOCX editable.
- [ ] Versionar plantilla, normativa, origen de datos, autor, revisor, aprobador y estado.
- [ ] Implementar estados distintos: borrador, revisión, cambios solicitados, aprobado por revisor, aprobado por cliente y entregado.

**Criterio de salida Fase 3:** una empresa puede descargar un diagnóstico, plan y tres documentos coherentes; cada salida refleja pendientes y versión legal.

## Fase 4 — CMP y escáner

- [ ] Mantener el escáner actual rotulado como revisión preliminar estática; mostrar páginas, fecha, cobertura y limitaciones.
- [ ] Crear pruebas automatizadas para primera visita, rechazo, aceptación por categoría, cambio, revocación y visita posterior.
- [ ] Verificar que scripts no esenciales no se ejecuten antes de la elección según la configuración definida.
- [ ] Probar scripts del HTML, gestores de etiquetas y JavaScript; no limitarse a interceptar `document.createElement`.
- [ ] Validar que la revocación detenga cargas futuras y actualice el registro, sin afirmar que revierte transmisiones anteriores.
- [ ] Diseñar el navegador dinámico con perfiles aislados, límites de recursos y captura reproducible de red/cookies.
- [ ] Comparar los escenarios antes/después de aceptar, rechazar y revocar.
- [ ] Guardar evidencia suficiente con minimización de datos.

**Criterio de salida Fase 4:** matriz automatizada pasa aceptar/rechazar/revocar y los hallazgos distinguen observación, inferencia y limitación.

## Fase 5 — Soporte, oferta y beta

- [ ] Completar canal de soporte con ticket, estado, responsable, comunicaciones y SLA que el equipo pueda cumplir.
- [ ] Completar expediente ARCO+ con recepción, hitos, verificación, responsables, respuesta y cierre.
- [ ] Definir la oferta en tres niveles: diagnóstico gratuito, autoguiado y revisión/servicio asistido; definir precios después de entrevistas y piloto.
- [ ] Decidir si la firma será externa/integrada; no construir criptografía de firma propia para el MVP.
- [ ] Mantener el portal de partners fuera del alcance inicial; reconsiderarlo tras validar onboarding y operación multiempresa.
- [ ] Reclutar entre cinco y diez empresas piloto del segmento objetivo.
- [ ] Medir abandono, tiempo al primer resultado, consultas de soporte, cambios solicitados en documentos y falsos positivos.
- [ ] Revisar alcance y prioridades tras el piloto antes de ampliar industrias o integraciones.

**Criterio de salida Fase 5:** piloto completa el recorrido con datos mínimos, genera resultados comprensibles y deja evidencia de uso, soporte y brechas restantes.

## Definición de MVP competitivo

- [ ] Una pyme objetivo completa diagnóstico y obtiene un plan sin asistencia técnica.
- [ ] Puede guardar, pausar, delegar y retomar; los “No sé” producen tareas.
- [ ] Toda conclusión es trazable a respuesta confirmada, evidencia o regla versionada.
- [ ] Los documentos no afirman controles o hechos no confirmados.
- [ ] No hay secretos en respuestas públicas ni accesos cruzados entre tenants.
- [ ] CMP probado para aceptar, rechazar y revocar con límites visibles.
- [ ] El usuario puede descargar expediente, distinguir aprobado/pendiente y pedir apoyo.
- [ ] Objetivos de beta propuestos: 70% llega al primer diagnóstico en menos de 30 minutos; 80% identifica sus siguientes tres tareas sin ayuda; 100% de documentos muestra versión, estado y pendientes; cero fallos críticos de aislamiento.

## Siguiente decisión requerida

- [x] Confirmar el segmento inicial: pymes chilenas de servicios profesionales o digitales, con sitio web y tratamientos de complejidad baja/media.
- [ ] Validar los criterios comerciales y de revisión profesional de `docs/admisibilidad-mvp-segmento-inicial.md` antes de implementar filtros automáticos.

**Nota histórica (26-11-2026):** el primer corte del checklist se creó antes de completar la suite. Los avances posteriores y el estado vigente se registran en la actualización del 27-11; la migración `021` sigue sin ejecutarse y no se ha hecho merge ni despliegue.


**Actualización 26-11-2026:** la revisión independiente detectó que el cuestionario permite tres alternativas; el backend ahora acepta índices 0–2 y prueba la opción 2. Se agregó la migración `020` para asignar filas históricas de capacitación solo si el dominio corresponde a una organización única; no se ejecutó contra ninguna base de datos y aún se debe cuantificar/reconciliar cualquier fila huérfana. Resultado actualizado: 11 pruebas focalizadas aprobadas. Siguen pendientes la validación bajo el rol/RLS real y los controles de frecuencia/abuso.


**Actualización 27-11-2026:** consentimiento CMP y formularios ya validan dominio, acción, versión configurada y límites de campos; la versión informada por el navegador se almacena aparte, junto al resultado de comparación con configuración del servidor y procedencia de evidencia. El panel distingue esos valores. Los límites son 300 CMP, 60 formularios y 100 envíos de capacitación por IP cada 15 minutos, con Redis compartido en producción y `req.ip` (sin confianza implícita en `X-Forwarded-For`). `npm run build` y `npm test` completos pasaron (80 pruebas backend); el build frontend presenta solo la advertencia existente de bundle >500 kB. La migración `021` no se ejecutó contra ninguna base; continúan pendientes la validación con RLS/rol reales, la topología del proxy, idempotencia, revisión/retención de PII y rotación de claves antiguas.


**Actualización 27-11-2026 (iteración de admisibilidad):** `SME_SCOPE_V3` elimina defaults de trabajadores/industria/Chile, exige respuesta explícita de revisión de factores y deriva “No sé” a revisión profesional; el checklist señala que la clasificación de sitio web y segmento sigue pendiente. `npm run build` y `npm test` completos pasaron (82 pruebas backend). Sigue la advertencia existente de bundle frontend >500 kB. No se ejecutaron migraciones ni se desplegó.


**Actualización 27-11-2026 (control de legado y segmento):** el servidor rechaza códigos de industria desconocidos; categorías fuera de servicios profesionales/digitales pasan provisionalmente a revisión manual. Revisiones de V2 y activaciones no basadas en la última evaluación vigente quedan bloqueadas; la pantalla advierte y exige re-evaluación actual. `npm run build` y `npm test` pasaron (84 pruebas backend). Sigue la advertencia existente de bundle frontend >500 kB. No se ejecutaron migraciones ni se desplegó.


**Actualización 27-11-2026 (mapa del recorrido):** se documentaron las pantallas, endpoints, persistencias y cortes entre admisibilidad, descubrimiento, escáner, tareas y documentos en `docs/recorrido-autoguiado-actual.md`. Esto completa el mapeo del recorrido existente, no el diseño/implementación de la ruta unificada. El desempate de evaluación visible coincide con activación; build y 84 pruebas pasan. No hubo migraciones ni despliegue.


**Actualización 27-11-2026 (reanudación técnica):** las pestañas del dashboard se guardan en `?tab=...`; el descubrimiento rehidrata la sesión vigente y recupera actividades guardadas, permite editar procesos no mapeados y no afirma que los “No sé” ya sean tareas. La ruta unificada, pausa/delegación y la conexión de hallazgos con tareas siguen pendientes.


**Validación 27-11-2026:** `npm run build` y `npm test` pasaron tras estos cambios (85 pruebas backend). Sigue la advertencia de bundle frontend >500 kB; no hubo migraciones ni despliegue.


**Actualización 30-11-2026 (continuidad, concurrencia y tenancy):** al dashboard ya conserva la pestaña por `?tab=...`; la UI espera a rehidratar la sesión y procesos antes de habilitar actividades, y muestra el error si falla la recuperación. El inicio se difiere hasta que la persona elige una actividad; el backend serializa la creación/reutilización de sesiones en curso por organización con advisory lock. Las seis lecturas/escrituras tenant-owned de sesiones y procesos usan transacciones que fijan `app.organization_id`; `map-draft` fija el mismo contexto en su transacción manual. Build y suite completa pasan (85 pruebas backend). Esto cubre el descubrimiento, no la estrategia RLS de toda la aplicación ni pruebas negativas con el rol de producción; la verificación multi-tenant integral sigue abierta. No se ejecutaron migraciones ni despliegues; continúa la advertencia de bundle >500 kB.


**Cierre de revisión 30-11-2026:** una revisión independiente detectó que repetir Guardar en un proceso nuevo podía crear registros/borradores duplicados. Tras corregirlo, la primera respuesta exitosa promueve la selección a edición usando el ID persistido, se bloquea el cambio de actividad durante el guardado y se rehidratan procesos incluso al reutilizar una sesión existente. Se añadió una regresión de contrato; `npm run build` y `npm test` pasan (86 pruebas backend). La advertencia del bundle >500 kB permanece; no se ejecutaron migraciones ni despliegues.


**Validación acotada de RLS — 30-11-2026:** se amplió `scripts/test-tenant-migration.sh` para cubrir `discovery_sessions` y `discovered_processes` con dos organizaciones y el rol no propietario `scanner_app`: solo ve su tenant, no puede actualizar filas ajenas ni insertar con el contexto de otro tenant, y el contexto local no se filtra a la siguiente transacción. `bash -n` y el script completo pasaron en un clúster temporal desechable; no se usó `DATABASE_URL` ni se modificó ninguna base existente. Esto no valida que producción se conecte con un rol no propietario: la revisión de migración aún señala esa puerta como abierta.
