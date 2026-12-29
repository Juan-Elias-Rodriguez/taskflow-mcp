# Notas del workshop: Creá tu primer servidor MCP (TaskFlow MCP)

Workshop de Coderhouse, completado el 29 de diciembre de 2026. El certificado está en [`certificado/`](certificado/Certificado_Crea_tu_primer_servidor_MCP_TaskFlow_MCP_2026.pdf).

## Qué se construyó

Un servidor MCP local, llamado `taskflow-mcp`, que expone cuatro herramientas (`list_tasks`, `create_task`, `filter_tasks`, `complete_task`) sobre un almacenamiento de tareas en memoria. Se construyó en cuatro etapas, cada una con su entrega:

| Etapa | Qué se agregó | Nota de Ticher |
|---|---|---|
| Preentrega 1 | Proyecto Node.js con ESM, SDK oficial v2, `McpServer`, `serveStdio()` y conexión verificada con MCP Inspector | 95% |
| Preentrega 2 | Las cuatro herramientas con `registerTool()`, almacenamiento compartido y las seis pruebas funcionales | |
| Preentrega 3 | Esquemas Zod estrictos, `TaskNotFoundError`, respuestas centralizadas y matriz de 17 casos de prueba | 94% |
| Proyecto final | Correcciones de las devoluciones, verificación con Node 24 LTS y README definitivo | 91% |

## Qué se aprendió

- **Cómo funciona MCP:** cliente y servidor se comunican con mensajes JSON-RPC; con el transporte stdio, `stdout` es exclusivamente del protocolo y los diagnósticos van por `stderr`.
- **El ciclo de una conexión:** `initialize` (con nombre, versión y capacidades del servidor), `tools/list` para descubrir herramientas y `tools/call` para ejecutarlas.
- **Registrar herramientas con el SDK v2:** `registerTool()` recibe el nombre, la descripción y un esquema de Zod; el SDK valida los argumentos antes de llamar al handler.
- **Separar responsabilidades:** datos (`tasks.js`), esquemas (`taskSchemas.js`), herramientas (`taskTools.js`) y utilidades de errores y respuestas.
- **Validar y manejar errores:** `z.strictObject()` para rechazar propiedades de más, `trim()` antes de medir la longitud, diferenciar formato válido de existencia, y no mostrar detalles internos en errores inesperados.
- **Probar con evidencia:** una matriz de casos positivos, negativos y límite, anotando el resultado real y distinguiendo una prueba de integración de la validación directa de un esquema.

## Problemas encontrados y cómo se resolvieron

| Problema | Causa | Solución |
|---|---|---|
| No existía en la PC el proyecto de la Unidad 3 | El proyecto no se había guardado de antes | Se armó desde cero siguiendo lo que pedía cada consigna |
| El SDK v2 tiene una API distinta a la de versiones anteriores | Hay dos rutas de importación y `serveStdio()` recibe una función que crea el servidor, no la instancia | Se leyeron los tipos del paquete instalado antes de escribir el código |
| Las pruebas que dependen de tareas previas no se podían hacer con comandos sueltos | El Inspector en modo CLI inicia un servidor nuevo por comando y las tareas viven en memoria | Se usó un cliente MCP mínimo que mantiene una única sesión; el Inspector CLI se usó para los casos independientes |
| Los errores de validación no tenían el formato esperado | El SDK los devuelve como respuesta con `isError: true` y antepone un texto en inglés | Se documentó como observación y como limitación conocida |
| Duda: ¿una solicitud rechazada consume un id? | El contador está fuera de `createTask()` | Se comprobó: los rechazos no consumen ids (las tareas siguientes recibieron 4, 5 y 6) |
| La consigna final pedía Node 24 LTS | Las pruebas anteriores se hicieron con Node 22 | Se repitió la sesión completa con Node 24.24.0 en una instalación limpia: mismos resultados |

## Qué quedó pendiente (sugerencias de Ticher)

- Agregar un test automático mínimo por stdio, para que la verificación no dependa solo de la documentación manual.
- Pensar cómo manejar clientes que esperen respuestas 100% en español, porque el SDK antepone en inglés `Input validation error: ...` a los mensajes de los esquemas.
- Reutilizar el patrón de respuestas centralizadas (`successResponse`, `errorResponse`, `handleToolError`) en futuros servidores MCP.
- Probar la interfaz web del Inspector, que no se usó en la verificación.

## Uso de IA

El proyecto se desarrolló con ayuda de Claude (asistente de IA de Anthropic): escribió el código, ejecutó las pruebas con el servidor real y redactó el README a partir de las respuestas obtenidas. El repositorio fue publicado desde la cuenta de Juan, y los commits los hizo él.
