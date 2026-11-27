# Propuesta provisional de admisibilidad — segmento inicial

**Estado:** borrador de producto para validar; no constituye una determinación jurídica. Se implementó una salvaguarda técnica de respuestas explícitas en `SME_SCOPE_V3`, pero aún no se implementó la clasificación completa del segmento inicial.
**Segmento confirmado por el usuario:** pymes chilenas de servicios profesionales o digitales, con sitio web y tratamientos de complejidad baja/media.
**Versión de esta propuesta:** 0.1 — 27-11-2026.

## 1. Propósito y principio de decisión

La admisibilidad debe decidir si una organización encaja en el recorrido autoguiado y en el alcance comercial del paquete, no declarar por sí sola que cumple o incumple la normativa. Un resultado de “estándar” solo puede emitirse con respuestas suficientes; los casos inciertos deben quedar pendientes o pasar a revisión humana. La revisión profesional ya es un paso separado en el workspace y debe seguir siendo obligatoria antes de activar el servicio.

El escáner web puede sugerir preguntas, pero no basta por sí solo para aceptar, excluir o derivar una organización. Deben combinarse la actividad declarada, las respuestas sobre tratamientos, el alcance operativo y la revisión profesional.

## 2. Propuesta de clasificación

| Ruta propuesta | Criterios de entrada | Acción y lenguaje al cliente |
| --- | --- | --- |
| **Paquete estándar** (`STANDARD`) | Actividad principal de servicios profesionales o digitales; operación principalmente en Chile; sitio web activo; hasta 100 trabajadores; tratamientos preliminarmente de complejidad baja/media; responsable interno designado; cuestionario completo y sin activadores de revisión especializada. | Continuar onboarding autoguiado. Presentar el resultado como “encaje preliminar con el paquete estándar, sujeto a revisión profesional”, no como certificación de cumplimiento. |
| **Estándar con complemento** (`STANDARD_WITH_ADDON`) | Mismo perfil de segmento y complejidad, con 101–250 trabajadores, siempre que las actividades adicionales sean acotables y no aparezcan activadores de revisión especializada. | Mantener el onboarding y solicitar cotización/confirmación del alcance adicional. El umbral es comercial provisional; no representa por sí mismo una categoría legal de pyme. |
| **Evaluación especializada** (`SPECIAL_ASSESSMENT`) | Más de 250 trabajadores; operación principal fuera de Chile; uno o más activadores de la sección 3; varias sociedades/países o responsabilidades complejas; o imposibilidad de construir un inventario fiable con el proceso estándar. | Detener la asignación automática del paquete y abrir revisión humana/cotización separada. No describirlo como rechazo legal ni como prueba de incumplimiento. |
| **Actividad fuera del segmento inicial** (resolución provisional) | Actividad principal distinta de servicios profesionales o digitales, o código de industria no reconocido. | El motor usa `SPECIAL_ASSESSMENT` como derivación temporal a revisión humana de encaje; no es rechazo ni cotización automática. Falta validar si se ofrecerá una ruta distinta. La ausencia de sitio web aún no se captura. |
| **Información incompleta** (estado de onboarding por definir) | Falta una respuesta necesaria, hay respuestas “No sé” sobre un activador, o no se puede distinguir entre “No” y “sin responder”. | No emitir `STANDARD` ni asumir que un campo omitido equivale a “No”. Pedir la respuesta faltante o dejar el expediente pendiente para revisión. El esquema actual no tiene un estado específico de información pendiente. |

`NOT_ELIGIBLE` debe reservarse para una decisión comercial explícita de que Scanner DPO no presta el servicio solicitado; no debe utilizarse automáticamente porque una empresa no tenga sitio web o pertenezca a una industria fuera del piloto. La alternativa de atención para esos casos queda pendiente de definición.

## 3. Activadores provisionales de revisión especializada

Solicitar revisión profesional cuando se declare o no pueda descartarse razonablemente alguno de estos casos:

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

## 4. Respuestas y explicabilidad requeridas

Antes de emitir una ruta automática, el cuestionario de admisibilidad debería capturar, como mínimo:

1. actividad principal: servicios profesionales, servicios digitales u otra (con ejemplos y opción “No sé”);
2. existencia de sitio web activo y URL, si corresponde;
3. operación principal en Chile y presencia de otras jurisdicciones;
4. número de trabajadores y base de conteo que se aplicará (por validar);
5. industrias/actividades efectivamente prestadas, no solo una etiqueta general;
6. respuesta explícita Sí/No/No sé para cada activador de riesgo;
7. responsable interno y capacidad de entregar/validar antecedentes;
8. declaración de que el escaneo web es preliminar y no confirma por sí solo el tratamiento o el cumplimiento.

Cada evaluación debe persistir respuestas, razones comprensibles, fecha, evaluador y versión de reglas. Los valores desconocidos se deben distinguir de los negativos. Si una respuesta es “No sé” respecto de un activador importante, el resultado no debe degradarse a `false`; debe generar una pregunta/tarea o una revisión.

## 5. Estado del motor y salvaguardas implementadas

La versión anterior, `SME_SCOPE_V2`, se reemplazó por `SME_SCOPE_V3` en `backend/src/services/eligibilityService.ts`; el motor se invoca desde `POST /api/service/eligibility` en `backend/src/routes/serviceWorkspace.ts`.

- El endpoint ya no completa operación en Chile, actividad ni factores de riesgo si faltan: responde `400` ante respuestas obligatorias omitidas o mal formadas.
- El formulario dejó de iniciar con 20 trabajadores, Comercio o “opera en Chile”. Exige selección explícita del número de trabajadores, actividad principal y jurisdicción.
- La lista de factores exige respuestas booleanas explícitas para todos los factores soportados y una declaración adicional: revisión completa (`CONFIRMED`) o incertidumbre (`UNKNOWN`). `UNKNOWN` se conserva en las respuestas y deriva a `SPECIAL_ASSESSMENT` con una razón legible; no se interpreta como ausencia de riesgo.
- El servidor valida los códigos de industria conocidos. Solo `PROFESSIONAL_SERVICES` y `DIGITAL_SERVICES` se consideran parte del segmento inicial; actividades fuera de esas categorías —incluido `OTHER`— pasan provisionalmente a `SPECIAL_ASSESSMENT` para revisión manual de encaje. No es rechazo jurídico ni cotización automática.
- Se mantuvieron los umbrales existentes (>100 complemento; >250 evaluación especializada) y los activadores existentes. Las evaluaciones históricas conservan su `rules_version`; una evaluación anterior a V3 no puede aprobarse ni activar el servicio hasta que se vuelva a evaluar con la versión vigente. El backend exige que la última evaluación vigente y aprobada sea la que habilite la activación.
- El resultado de pantalla aclara que es un triage de alcance, no una determinación de cumplimiento ni confirmación completa de pertenencia al segmento inicial. La revisión profesional aprobada sigue siendo requisito de activación.
- Aún no se pregunta ni se valida si la empresa tiene un sitio web activo. Por tanto, aunque el motor ya revisa la categoría de actividad, todavía no puede confirmar el segmento completo indicado por el usuario.
- La especificación incluye varias sociedades/países, integraciones que impiden el inventario fiable, probable evaluación de impacto, incidentes activos y litigios; no todos estos elementos aparecen como campos explícitos en la lógica actual.
- La base permite `NOT_ELIGIBLE`, pero el motor no lo retorna. Tampoco hay un estado específico para “fuera del segmento inicial” o “información pendiente”; hasta resolverlo, los casos fuera de categoría usan la revisión manual existente.

## 6. Próximos pasos (pendientes de validar)

1. Validar con el responsable del producto los límites comerciales, las actividades que entran en “servicios profesionales/digitales”, el requisito de sitio web y el destino final fuera del segmento.
2. Revisar profesionalmente los activadores y definir cómo se pregunta por cada uno, sin convertir una categoría de industria en diagnóstico jurídico.
3. Diseñar el estado de información incompleta y la disposición “fuera del segmento” antes de expandir el enum de base de datos o la interfaz.
4. Solo tras esas validaciones, añadir la captura/evaluación de sitio web y, si corresponde, una salida distinta de la revisión manual provisional; conservar las versiones históricas y no reescribir evaluaciones anteriores.
5. Probar que ningún dato omitido puede generar un resultado estándar; que los activadores producen razones legibles; y que la revisión profesional sigue siendo necesaria para activar el servicio.

**Decisiones abiertas:** qué define exactamente “pyme” para la oferta; si el umbral se cuenta por entidad o grupo y cómo se cuentan contratistas; ejemplos concretos de actividad digital/profesional; requisito de sitio propio vs. presencia web; si 101–250 trabajadores siguen dentro del autoguiado con complemento; y qué oferta alternativa existe para casos fuera del segmento inicial.
