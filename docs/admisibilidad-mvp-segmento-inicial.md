# Propuesta provisional de admisibilidad — segmento inicial

**Estado:** borrador de producto para validar; no constituye una determinación jurídica ni cambia todavía las reglas ejecutadas por el sistema.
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
| **Fuera del segmento inicial** (disposición de onboarding por definir) | Actividad principal fuera de servicios profesionales/digitales o ausencia de sitio web. | No confundir falta de encaje comercial con complejidad o inelegibilidad jurídica. Mostrar una salida de revisión/derivación apropiada si se decide ofrecer otro servicio. El esquema actual no tiene un estado específico para esta disposición. |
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

## 5. Auditoría del comportamiento actual

El código actual corresponde a `SME_SCOPE_V2` en `backend/src/services/eligibilityService.ts` y se invoca desde `POST /api/service/eligibility` en `backend/src/routes/serviceWorkspace.ts`.

- El servicio enruta más de 250 trabajadores, operación no chilena, industria etiquetada como salud/educación con menores/banca/finanzas/seguros y varios factores de riesgo a `SPECIAL_ASSESSMENT`; sobre 100 trabajadores propone complemento.
- No pregunta ni evalúa si la empresa ofrece servicios profesionales/digitales o tiene sitio web. De hecho, la prueba vigente acepta `RETAIL` como perfil `STANDARD`, lo que no coincide con el segmento del piloto.
- La ruta aplica `operates_in_chile !== false`, por lo que omitir ese campo equivale a Chile. También convierte industrias omitidas en `[]` y factores de riesgo omitidos en `{}`; esos campos vacíos pueden hacer que una evaluación parezca estándar sin que se hayan contestado las preguntas.
- Los factores actuales no distinguen “No”, “No sé” y “sin respuesta”; la lógica solo activa una derivación cuando el valor es literalmente `true`.
- La especificación incluye varias sociedades/países, integraciones que impiden el inventario fiable, probable evaluación de impacto, incidentes activos y litigios; no todos estos elementos aparecen como campos explícitos en la lógica actual.
- La base permite `NOT_ELIGIBLE`, pero `evaluateEligibility` no lo retorna. Tampoco hay una salida de “fuera del segmento inicial” ni “información pendiente”.
- Como elemento positivo, el resultado se guarda con `answers`, `reasons` y `rules_version`, y la activación requiere revisión profesional aprobada.

## 6. Próximo paso de implementación (pendiente de validar)

1. Validar con el responsable del producto los límites comerciales, las actividades que entran en “servicios profesionales/digitales”, el tratamiento de empresas sin web y el destino fuera del segmento.
2. Revisar profesionalmente los activadores y definir cómo se pregunta por cada uno, sin convertir una categoría de industria en diagnóstico jurídico.
3. Diseñar el estado de información incompleta y la disposición “fuera del segmento” antes de expandir el enum de base de datos o la interfaz.
4. Solo tras esas validaciones, versionar las reglas nuevas (sin reescribir evaluaciones históricas), exigir respuestas explícitas y actualizar endpoint, UI y pruebas.
5. Probar que ningún dato omitido puede generar un resultado estándar; que los activadores producen razones legibles; y que la revisión profesional sigue siendo necesaria para activar el servicio.

**Decisiones abiertas:** qué define exactamente “pyme” para la oferta; si el umbral se cuenta por entidad o grupo y cómo se cuentan contratistas; ejemplos concretos de actividad digital/profesional; requisito de sitio propio vs. presencia web; si 101–250 trabajadores siguen dentro del autoguiado con complemento; y qué oferta alternativa existe para casos fuera del segmento inicial.
