# Propuesta provisional de admisibilidad — segmento inicial

**Estado:** borrador de producto para validar; no constituye una determinación jurídica. `SME_SCOPE_V4` añade señales explícitas de volumen elevado y datos sensibles, pero aún no se implementó la clasificación completa del segmento inicial ni se capturan todos los criterios comerciales.
**Segmento confirmado por el usuario:** pymes chilenas de servicios profesionales o digitales, con sitio web y tratamientos de complejidad baja/media.
**Decisión confirmada (30-11-2026):** no excluir automáticamente a empresas por su tamaño, volumen de datos o tratamiento de datos sensibles. Los volúmenes elevados, los datos sensibles y un número alto de trabajadores pueden requerir asesoría adicional y revisión del alcance.
**Versión de esta propuesta:** 0.2 — 30-11-2026.

## 1. Propósito y principio de decisión

La admisibilidad debe decidir si una organización encaja en el recorrido autoguiado y en el alcance comercial del paquete, no declarar por sí sola que cumple o incumple la normativa. Un resultado de “estándar” solo puede emitirse con respuestas suficientes; los casos inciertos deben quedar pendientes o pasar a revisión humana. La revisión profesional ya es un paso separado en el workspace y debe seguir siendo obligatoria antes de activar el servicio.

El escáner web puede sugerir preguntas, pero no basta por sí solo para aceptar, excluir o derivar una organización. Deben combinarse la actividad declarada, las respuestas sobre tratamientos, el alcance operativo y la revisión profesional.

## 2. Propuesta de clasificación

| Ruta propuesta | Criterios de entrada | Acción y lenguaje al cliente |
| --- | --- | --- |
| **Paquete estándar** (`STANDARD`) | Actividad principal de servicios profesionales o digitales; operación principalmente en Chile; sitio web activo; hasta 100 trabajadores; tratamientos preliminarmente de complejidad baja/media; responsable interno designado; cuestionario completo y sin activadores de revisión especializada. | Continuar onboarding autoguiado. Presentar el resultado como “encaje preliminar con el paquete estándar, sujeto a revisión profesional”, no como certificación de cumplimiento. |
| **Estándar con complemento** (`STANDARD_WITH_ADDON`) | Mismo perfil de segmento y complejidad, con 101–250 trabajadores, siempre que las actividades adicionales sean acotables y no aparezcan activadores de revisión especializada. | Mantener el onboarding y solicitar cotización/confirmación del alcance adicional. El umbral es comercial provisional; no representa por sí mismo una categoría legal de pyme. |
| **Evaluación especializada** (`SPECIAL_ASSESSMENT`) | Más de 250 trabajadores (umbral comercial provisional); operación principal fuera de Chile; uno o más activadores de la sección 3; varias sociedades/países o responsabilidades complejas; o imposibilidad de construir un inventario fiable con el proceso estándar. | Mantener a la empresa dentro del recorrido, revisar el alcance y determinar si necesita asesoría adicional o una cotización separada. No es rechazo legal ni prueba de incumplimiento. |
| **Actividad fuera del segmento inicial** (resolución provisional) | Actividad principal distinta de servicios profesionales o digitales, o código de industria no reconocido. | El motor usa `SPECIAL_ASSESSMENT` como derivación temporal a revisión humana de encaje; no es rechazo ni cotización automática. La empresa no se excluye automáticamente. La ausencia de sitio web aún no se captura. |
| **Información incompleta** (estado de onboarding por definir) | Falta una respuesta necesaria, hay respuestas “No sé” sobre un activador, o no se puede distinguir entre “No” y “sin responder”. | No emitir `STANDARD` ni asumir que un campo omitido equivale a “No”. Pedir la respuesta faltante o dejar el expediente pendiente para revisión. El esquema actual no tiene un estado específico de información pendiente. |

`NOT_ELIGIBLE` no debe utilizarse automáticamente por volumen de datos, datos sensibles, cantidad de trabajadores, sitio web ausente o actividad fuera del piloto. La decisión del producto es mantener a todas las empresas dentro del proceso de evaluación y ofrecer revisión de alcance/asesoría adicional cuando corresponda; cualquier excepción comercial requeriría una decisión explícita revisada por una persona.

## 3. Activadores provisionales de revisión especializada

Solicitar revisión profesional cuando se declare o no pueda descartarse razonablemente alguno de estos casos:

- tratamiento de datos personales en volúmenes que la empresa considere elevados;
- tratamiento declarado de datos personales sensibles o de categorías especiales;
- prestación de servicios de salud;
- actividad bancaria, financiera, de seguros o equivalente;
- tratamiento relevante o sistemático de datos de niños, niñas o adolescentes;
- uso de biometría para identificación, control de acceso o vigilancia;
- tratamiento masivo o sistemático de categorías especiales de datos;
- perfilamiento intensivo o decisiones automatizadas con efectos relevantes;
- monitoreo sistemático de personas a gran escala;
- varias sociedades, países, roles complejos de corresponsabilidad o transferencias que excedan el flujo estándar;
- infraestructura o integraciones que impidan obtener un inventario confiable;
- necesidad probable de una evaluación de impacto completa;
- incidente activo, litigio o procedimiento ante una autoridad.

Estos son activadores conservadores de revisión de alcance, no conclusiones automáticas sobre ilegalidad. En especial, la industria por sí sola debe orientar preguntas: el profesional debe confirmar el tratamiento efectivo y el alcance. La lista coincide en lo principal con `docs/managed-service-spec.md`, pero requiere validar casos límite y campos que hoy no existen en el formulario.

### Continuidad cuando el resultado es `SPECIAL_ASSESSMENT`

La empresa puede solicitar una asesoría personalizada desde el expediente cuando la evaluación vigente identifica revisión especializada. El envío no la excluye ni equivale a aprobación jurídica: se registra como `ESCALATED` en el historial y el expediente pasa a `ONBOARDING` con `service_tier='SPECIAL'`. Esta ruta no habilita la activación estándar ni asigna por defecto tareas, calendario de 12 meses o documentos del paquete estándar.

El asesor debe acordar manualmente alcance, precio, responsable, contacto y agenda. La plataforma aún no automatiza asignación, notificaciones, cotización ni programación; no se debe prometer un plazo de atención hasta definir capacidad y SLA. Los umbrales comerciales y condiciones de esta oferta siguen sujetos a validación.

## 4. Respuestas y explicabilidad requeridas

Antes de emitir una ruta automática, el cuestionario de admisibilidad debería capturar, como mínimo:

1. actividad principal: servicios profesionales, servicios digitales u otra (con ejemplos y opción “No sé”);
2. existencia de sitio web activo y URL, si corresponde;
3. operación principal en Chile y presencia de otras jurisdicciones;
4. número de trabajadores y base de conteo que se aplicará (por validar); los umbrales actuales son provisionales;
5. industrias/actividades efectivamente prestadas, no solo una etiqueta general;
6. respuesta explícita Sí/No/No sé para volumen elevado, datos sensibles y cada activador de riesgo;
7. responsable interno y capacidad de entregar/validar antecedentes;
8. declaración de que el escaneo web es preliminar y no confirma por sí solo el tratamiento o el cumplimiento.

Cada evaluación debe persistir respuestas, razones comprensibles, fecha, evaluador y versión de reglas. Los valores desconocidos se deben distinguir de los negativos. Si una respuesta es “No sé” respecto de un activador importante, el resultado no debe degradarse a `false`; debe generar una pregunta/tarea o una revisión.

## 5. Estado del motor y salvaguardas implementadas

La versión anterior, `SME_SCOPE_V2`, se reemplazó por `SME_SCOPE_V3` y ahora por `SME_SCOPE_V4` en `backend/src/services/eligibilityService.ts`; el motor se invoca desde `POST /api/service/eligibility` en `backend/src/routes/serviceWorkspace.ts`.

- El endpoint ya no completa operación en Chile, actividad ni factores de riesgo si faltan: responde `400` ante respuestas obligatorias omitidas o mal formadas.
- El formulario dejó de iniciar con 20 trabajadores, Comercio o “opera en Chile”. Exige selección explícita del número de trabajadores, actividad principal y jurisdicción.
- La lista de factores exige respuestas booleanas explícitas para todos los factores soportados y una declaración adicional: revisión completa (`CONFIRMED`) o incertidumbre (`UNKNOWN`). `UNKNOWN` se conserva en las respuestas y deriva a `SPECIAL_ASSESSMENT` con una razón legible; no se interpreta como ausencia de riesgo.
- El servidor valida los códigos de industria conocidos. Solo `PROFESSIONAL_SERVICES` y `DIGITAL_SERVICES` se consideran parte del segmento inicial; actividades fuera de esas categorías —incluido `OTHER`— pasan provisionalmente a `SPECIAL_ASSESSMENT` para revisión manual de encaje. No es rechazo jurídico ni cotización automática.
- V4 captura declaraciones de volumen elevado de datos personales y tratamiento de datos sensibles; si se declara cualquiera, el resultado deriva a `SPECIAL_ASSESSMENT` para revisar alcance/asesoría, nunca a rechazo automático. Se mantienen provisionalmente los umbrales (>100 complemento; >250 revisión especializada) y los demás activadores. Las evaluaciones históricas conservan su `rules_version`; una evaluación anterior a V4 no puede aprobarse ni activar el servicio hasta que se vuelva a evaluar con la versión vigente.
- El resultado de pantalla aclara que es un triage de alcance, no una determinación de cumplimiento ni confirmación completa de pertenencia al segmento inicial. La revisión profesional aprobada sigue siendo requisito de activación.
- Aún no se pregunta ni se valida si la empresa tiene un sitio web activo. Por tanto, aunque el motor ya revisa la categoría de actividad, todavía no puede confirmar el segmento completo indicado por el usuario.
- La especificación incluye varias sociedades/países, integraciones que impiden el inventario fiable, probable evaluación de impacto, incidentes activos y litigios; no todos estos elementos aparecen como campos explícitos en la lógica actual.
- La base permite `NOT_ELIGIBLE`, pero el motor no lo retorna. Tampoco hay un estado específico para “fuera del segmento inicial” o “información pendiente”; hasta resolverlo, los casos fuera de categoría usan la revisión manual existente.

## 6. Próximos pasos (pendientes de validar)

1. Validar definición de pyme, conteo de trabajadores, umbrales, actividades incluidas y requisito de sitio web; todas las empresas pueden solicitar evaluación, pero falta definir la forma comercial de ofrecer asesoría adicional.
2. Revisar profesionalmente los activadores y definir cómo se pregunta por cada uno, sin convertir una categoría de industria en diagnóstico jurídico.
3. Diseñar el estado de información incompleta y la disposición “fuera del segmento” antes de expandir el enum de base de datos o la interfaz.
4. Solo tras esas validaciones, añadir la captura/evaluación de sitio web y, si corresponde, una salida distinta de la revisión manual provisional; conservar las versiones históricas y no reescribir evaluaciones anteriores.
5. Probar que ningún dato omitido puede generar un resultado estándar; que los activadores producen razones legibles; y que la revisión profesional sigue siendo necesaria para activar el servicio.

**Decisiones abiertas:** qué define exactamente “pyme” para la oferta; si el umbral se cuenta por entidad o grupo y cómo se cuentan contratistas; ejemplos concretos de actividad digital/profesional; requisito de sitio propio vs. presencia web; si 101–250 trabajadores siguen dentro del autoguiado con complemento; criterios/alcance y formato comercial de la asesoría adicional. La política de no exclusión automática por volumen, sensibilidad o cantidad de trabajadores ya está confirmada.
