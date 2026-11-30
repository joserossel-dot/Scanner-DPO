# TODO — Scanner DPO autoguiado

## Fase 0: Seguridad y confianza antes de pilotos con datos reales

### API pública de configuración del widget no expone credenciales privadas
- [x] `GET /api/config/:domain` selecciona solo los campos públicos necesarios para inicializar el widget y los serializa por allowlist; no incluye la clave privada almacenada ni metadatos internos.
- [x] El payload conserva los seis campos usados por la interfaz CMP; el serializador tiene prueba unitaria con datos de entrada que incluyen claves internas.
- [x] Las rutas administrativas de lectura no se modificaron; la clave deja de estar expuesta por el config público y sigue bajo las rutas administrativas existentes.
- [x] Prueba automatizada de contrato verifica que la ruta permanece pública, no selecciona `*`, no contiene `api_key`/metadatos ni middleware de autenticación, usa el serializador seguro y marca la respuesta `no-store`.
- [ ] Antes de desplegar el cambio, coordinar la rotación/invalidez de claves que pudieron quedar expuestas por versiones anteriores y comprobar si hay integraciones B2B que las usan.

### Registros de consentimiento y formularios mantienen integridad razonable
- [x] Los endpoints públicos de consentimiento CMP y formularios validan dominio configurado, versión de política guardada en servidor, acción permitida, tipos y longitudes; no aceptan valores improvisados ni versiones inválidas del navegador.
- [x] Los endpoints aplican límites por IP con `express-rate-limit` y almacén Redis compartido en producción (CMP: 300; formularios: 60; capacitación: 100 por 15 minutos); usan `req.ip`, no un `X-Forwarded-For` arbitrario. CORS/`Origin` no se usan como autenticación.
- [x] Las pruebas cubren preferencias guardadas/aceptadas y rechazadas, revocación, ambas opciones de consentimiento de formulario y payloads inválidos.
- [x] Los registros nuevos conservan por separado la versión declarada por el navegador y la versión configurada por servidor, el resultado de comparar ambas y las fuentes de evidencia; las preferencias y respuestas quedan identificadas como declaraciones del cliente, no como verificación de identidad.
- [ ] Validar la migración `021` en un entorno controlado y revisar cómo queda la evidencia histórica; confirmar topología de proxy y decidir almacenamiento compartido/umbrales de rate limiting para despliegue multi-instancia.
- [ ] Definir y validar idempotencia/antirrepetición del registro sin bloquear cambios legítimos posteriores de preferencias; los límites de frecuencia actuales no reemplazan esta protección.

### Envío público de capacitación no acepta registros arbitrarios ni expone PII
- [x] El envío valida límites de nombre/correo/cliente, normaliza el email, exige declaración booleana `true` y exactamente cinco índices enteros entre 0 y 2, de acuerdo con las tres opciones visibles del formulario.
- [x] El backend resuelve `organization_id` desde la configuración del dominio, rechaza dominios inexistentes o ambiguos y no devuelve la fila con PII.
- [x] Los materiales públicos seleccionan solo `client_id`, `presentation_url` y `policy_text`, no columnas internas.
- [x] Migración `020` asigna `organization_id` a filas históricas solo cuando el dominio corresponde a una única organización; deja los casos ambiguos/sin correspondencia sin modificar y emite advertencia.
- [ ] Ejecutar/verificar el backfill en un entorno controlado, cuantificar filas históricas sin correspondencia y confirmar acceso con el rol/RLS efectivo.
- [x] El envío público de capacitación usa límites de frecuencia con `express-rate-limit` y almacén Redis compartido en producción (100 por IP cada 15 minutos); `req.ip` no confía en `X-Forwarded-For` si la topología no se ha declarado.
- [ ] Confirmar la topología de proxy y configurar los saltos de proxy de confianza antes de producción; validar límites con IP cliente real y carga de varias instancias.

### Aislamiento entre organizaciones es efectivo en runtime
- [ ] Rol de base de datos, RLS, contexto transaccional y filtros de organización funcionan como una sola estrategia en las rutas privadas.
- [ ] La documentación de operaciones coincide con las migraciones y el rol utilizado por el runtime.
- [ ] Pruebas negativas verifican que una organización no pueda leer, modificar ni exportar recursos de otra con la configuración de producción.

### Escáneres y cargas de evidencia limitan acceso y consumo
- [ ] Los escáneres bloquean IPv4/IPv6 privadas o reservadas, DNS rebinding y redirecciones a destinos no permitidos.
- [ ] Límites de tamaño, tiempo, concurrencia y frecuencia se aplican a los endpoints de escaneo autenticados.
- [ ] El código no clasifica un WAF, timeout o sitio inaccesible como vulnerabilidad crítica confirmada.
- [ ] La carga de evidencia valida tamaño y tipos aceptados antes de almacenar o enviar contenido a servicios externos.

### Repositorio y CI no exponen datos ni secretos
- [ ] Se inspecciona la base SQLite versionada y se confirma si sus filas son sintéticas.
- [ ] Se dejan de rastrear `node_modules/`, `dist/` y SQLite, y se determina si es necesario sanear el historial por datos personales o secretos.
- [ ] La CI ejecuta instalación limpia, lint/build, pruebas de rutas críticas, aislamiento y detección de secretos.

## Trabajo de producto posterior

### Recorrido autoguiado único
- [x] Segmento inicial confirmado por el usuario: pymes chilenas de servicios profesionales o digitales, con sitio web y tratamientos de complejidad baja/media.
- [x] Documentar las rutas de admisibilidad, derivación especializada, información incompleta y brechas previas en `docs/admisibilidad-mvp-segmento-inicial.md`; la matriz comercial no se presenta como determinación jurídica.
- [x] Capturar como `SME_SCOPE_V4` respuestas explícitas de riesgo, volumen elevado de datos y datos sensibles; las señales afirmativas o inciertas pueden requerir revisión profesional y asesoría adicional, y las evaluaciones históricas deben reevaluarse bajo reglas vigentes.
- [x] Decisión del usuario: no excluir automáticamente empresas por volumen de datos, sensibilidad o cantidad de trabajadores; conservarlas en el proceso de evaluación y señalar que podrían necesitar asesoría complementaria.
- [x] Implementar continuidad para `SPECIAL_ASSESSMENT`: botón de asesoría personalizada, API tenant-scoped/idempotente, revisión `ESCALATED` y engagement `ONBOARDING`/`SPECIAL`; la ruta no activa el paquete estándar ni sus tareas, calendario, indicador de preparación o documentos.
- [ ] Definir y automatizar cuando exista capacidad: cotización/precio, asignación de asesor, contacto, notificaciones, agenda y SLA. Por ahora son gestiones manuales y no se promete plazo.
- [ ] Validar la definición de pyme, conteo de trabajadores, umbrales actuales (>100/>250, provisionales), actividades admitidas, requisito de sitio web y formato/precio de asesoría adicional.
- [ ] Incorporar y validar el requisito de sitio web; por ahora no se captura ni evalúa. Actividades fuera del perfil reciben revisión humana y no rechazo automático.
- [x] Mapear el recorrido existente, sus pantallas, persistencias y quiebres entre módulos en `docs/recorrido-autoguiado-actual.md`; esto no representa una ruta única implementada.
- [x] Conservar la pestaña del dashboard en la URL y recuperar la sesión vigente de descubrimiento con procesos guardados; los procesos aún no mapeados se pueden retomar/editar.
- [ ] El producto conduce desde registro y admisibilidad hasta perfil, actividades, hallazgos, tareas y borradores en una ruta principal que permite guardar, pausar, retomar y delegar.
- [ ] Las respuestas “No sé” se convierten en tareas; los hallazgos del escáner no se tratan como hechos confirmados.

### Datos y normativa chilena versionados
- [ ] Los hechos que alimentan documentos tienen estado, origen y evidencia trazables.
- [ ] Las reglas incluyen fuente, versión y fechas de vigencia, y cubren la transición chilena a la entrada en vigor de la Ley 21.719 el 15-10-2027.

### Documentos, CMP y servicio
- [ ] Los documentos se generan solo desde datos confirmados, muestran pendientes, versión normativa y estados de revisión/aprobación/entrega.
- [ ] El widget y los escaneos pasan escenarios reproducibles de aceptación, rechazo y revocación, con limitaciones visibles.
- [ ] El soporte y ARCO+ permiten seguir cada caso, con responsable, hitos y cierre; los plazos comerciales se ajustan a la capacidad real.
- [ ] Una beta con empresas del segmento elegido valida tiempo al primer resultado, comprensión del plan y calidad de los documentos.


**Actualización técnica 30-11-2026:** el descubrimiento no crea sesiones vacías al montar la pantalla; inicia o reutiliza una sesión activa solo cuando se elige una actividad. La creación se serializa por organización; el panel restaura el avance/procesos, permite retomar procesos no mapeados y deja los borradores mapeados en lectura. Las rutas tenant-owned del router de descubrimiento establecen el contexto organizacional dentro de la transacción. `npm run build` y `npm test` pasaron (85 pruebas backend). La validación integral de RLS con rol de producción, la ruta única, pausa/delegación y tareas derivadas de “No sé” siguen pendientes; no hubo migraciones ni despliegues.


**Cierre de revisión 30-11-2026:** tras el primer guardado correcto, el cuestionario conserva el ID de la actividad y la siguiente acción guarda cambios en vez de insertar otra actividad; el botón de cambiar actividad se deshabilita durante el guardado. La sesión reutilizada también vuelve a cargar los procesos persistidos. Una revisión independiente señaló el caso de duplicados; se añadió una prueba de contrato y la validación final pasó con 86 pruebas backend. No cambia el alcance pendiente de RLS integral, onboarding único, pausa/delegación o tareas para respuestas desconocidas.


**Validación RLS acotada 30-11-2026:** el script temporal ahora comprueba aislamiento de lectura/escritura en tablas de discovery con dos tenants y rol no propietario, además de que `app.organization_id` no sobreviva al commit/rollback de una transacción; pasó en PostgreSQL local desechable. La identidad/rol de base de datos del runtime desplegado y las pruebas de aislamiento de todas las rutas siguen pendientes; un test temporal no prueba la configuración de producción.
