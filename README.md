# TaskFlow MCP

## Nombre y descripción

**TaskFlow MCP** es un servidor MCP (Model Context Protocol) local, hecho con JavaScript y Node.js, para gestionar tareas de proyectos de software. Un cliente compatible con MCP (por ejemplo MCP Inspector) puede conectarse por stdio, descubrir cuatro herramientas y usarlas para crear, listar, filtrar y completar tareas. Los parámetros se validan con Zod, los errores se informan de forma consistente y las tareas se guardan temporalmente en memoria.

**Estado: versión final (1.0.0).** Integra las tres preentregas del workshop: infraestructura y conexión, las cuatro herramientas, y validación avanzada con manejo de errores. La matriz de 17 casos de prueba tiene los 17 casos en estado Aprobado, ejecutados sobre esta versión.

## Tecnologías utilizadas

- JavaScript con ECMAScript Modules (`"type": "module"`) sobre Node.js
- SDK oficial de MCP v2: `@modelcontextprotocol/server` 2.6.0 (`McpServer`, `registerTool()`, `serveStdio()`)
- Zod v4: `zod` 4.6.7, para los esquemas de entrada
- MCP Inspector 2.21.0 (`@modelcontextprotocol/inspector`) para verificar el servidor
- Git y GitHub

## Requisitos del entorno

- **Node.js 24 LTS** (versión con la que se hizo la comprobación final: v24.24.0). El SDK declara como mínimo Node 20, y las versiones anteriores del proyecto también se probaron con Node 22.
- npm (incluido con Node.js).
- No hace falta nada más: sin claves, sin cuentas y sin servicios externos.

## Instalación

```bash
git clone https://github.com/Juan-Elias-Rodriguez/taskflow-mcp.git
cd taskflow-mcp
npm ci
```

`npm ci` instala las versiones exactas de `package-lock.json`. La carpeta `node_modules` no se sube al repositorio.

## Ejecución

```bash
npm start
```

El servidor queda esperando mensajes MCP por stdio. En una terminal sola solo se ve el mensaje de diagnóstico, que sale por `stderr` (`console.error()`); `stdout` queda reservado para el protocolo, por eso el código nunca usa `console.log()`:

```
[taskflow-mcp] v1.0.0 iniciado, escuchando por stdio
```

## Conexión mediante MCP Inspector

```bash
npx @modelcontextprotocol/inspector node src/index.js
```

Esto abre la interfaz web del Inspector. Para conectarse y consultar las herramientas:

1. En el panel izquierdo, dejar el transporte en **STDIO** (el comando `node src/index.js` ya viene cargado) y presionar **Connect**.
2. Ir a la sección **Tools** y presionar **List Tools**: aparecen las cuatro herramientas.
3. Elegir una herramienta, completar sus parámetros y presionar **Run Tool**.

El Inspector también tiene modo CLI, sin interfaz. Los comandos que se usaron en las pruebas están en "Pruebas funcionales".

## Verificación con MCP Inspector

Comprobación realizada sobre la **versión definitiva** del servidor, con instalación limpia (`npm ci`), Node.js v24.24.0 y MCP Inspector 2.21.0, transporte **STDIO**. La conexión se verificó con el Inspector en modo CLI y, además, con un cliente MCP mínimo que envía los mensajes del protocolo (`initialize` y `tools/list`) y muestra la respuesta completa del servidor.

| Comprobación | Resultado obtenido |
|---|---|
| Nombre del servidor | `taskflow-mcp` |
| Versión del servidor | `1.0.0` |
| Transporte utilizado | STDIO (proceso hijo lanzado con `node src/index.js`) |
| Estado de la conexión | Establecida: el Inspector se conectó y respondió a `tools/list` (código de salida 0); el cliente mínimo completó el `initialize` |
| Resultado de la inicialización | Correcto: protocolo `2025-06-18`, capacidad `tools` (`listChanged: true`) |
| Herramientas descubiertas | `list_tasks`, `create_task`, `filter_tasks`, `complete_task` (4) |
| Errores observados | Ninguno durante la conexión, la inicialización y el descubrimiento |

### Respuesta de inicialización (`initialize`)

```json
{
  "protocolVersion": "2025-06-18",
  "capabilities": {
    "tools": {
      "listChanged": true
    }
  },
  "serverInfo": {
    "name": "taskflow-mcp",
    "version": "1.0.0"
  }
}
```

### Herramientas descubiertas con el Inspector

```
$ npx @modelcontextprotocol/inspector --cli node src/index.js --method tools/list
[taskflow-mcp] v1.0.0 iniciado, escuchando por stdio
      "name": "list_tasks",
      "name": "create_task",
      "name": "filter_tasks",
      "name": "complete_task",
```

(Se muestran solo los nombres; el Inspector devuelve además la descripción y el esquema de entrada de cada herramienta.) Datos devueltos por `tools/list` en la sesión de pruebas:

| Herramienta | Parámetros requeridos | Descripción informada |
|---|---|---|
| `list_tasks` | ninguno | Devuelve todas las tareas registradas. Devuelve un array vacio si no hay tareas. |
| `create_task` | `title`, `description`, `priority` | Crea una tarea nueva con estado inicial pending. El id se genera automaticamente. |
| `filter_tasks` | `status` | Devuelve las tareas que tienen el estado indicado (pending o completed). |
| `complete_task` | `id` | Marca como completada la tarea con el id indicado. Solo cambia su estado. |

### Canales de comunicación

El mensaje `[taskflow-mcp] v1.0.0 iniciado...` sale por `stderr` y las respuestas JSON-RPC por `stdout`. Durante toda la sesión de pruebas `stdout` solo transportó JSON-RPC (0 líneas que no fueran JSON) y `stderr` solo recibió ese mensaje de inicio.

### Historial de la verificación

En la primera preentrega el servidor se inicializaba sin herramientas (`tools/list` devolvía `[]`). Desde la segunda preentrega devuelve las cuatro herramientas.

### Problemas encontrados

Ninguno durante la verificación de la versión final. Lo que se tuvo en cuenta al armar el proyecto:

- El SDK v2 se importa desde dos rutas: `McpServer` desde `@modelcontextprotocol/server` y `serveStdio` desde `@modelcontextprotocol/server/stdio`.
- `serveStdio()` espera una función que cree el servidor, no la instancia ya creada.

## Estructura

```
src/
├── data/tasks.js          almacenamiento en memoria y lógica de gestión (listTasks, createTask, filterTasks, completeTask)
├── schemas/taskSchemas.js esquemas de entrada de Zod y sus mensajes de validación
├── tools/taskTools.js     registro y ejecución de las herramientas MCP (registerTool + try/catch)
├── utils/errors.js        errores personalizados (TaskNotFoundError)
├── utils/responses.js     successResponse(), errorResponse() y handleToolError()
└── index.js               configuración e inicialización del servidor (McpServer + serveStdio)
package.json               ESM, dependencias y script start
package-lock.json          versiones exactas de las dependencias
.gitignore                 excluye node_modules y archivos con datos privados
README.md                  esta documentación
```

## Herramientas disponibles

| Herramienta | Parámetros | Descripción |
|---|---|---|
| `list_tasks` | ninguno | Devuelve todas las tareas, o `[]` si no hay ninguna. No modifica nada. |
| `create_task` | `title`, `description`, `priority` | Crea una tarea con id automático y estado `pending`, y devuelve la tarea creada. |
| `filter_tasks` | `status` | Devuelve las tareas con ese estado, o `[]` si no hay coincidencias (no es un error). No modifica nada. |
| `complete_task` | `id` | Marca la tarea como `completed` y la devuelve. Solo cambia `status`. Si el id no existe, devuelve un error descriptivo. |

## Modelo de datos

```json
{
  "id": "1",
  "title": "Crear componente Navbar",
  "description": "Implementar la navegación principal",
  "priority": "high",
  "status": "pending"
}
```

| Propiedad | Tipo | Descripción |
|---|---|---|
| `id` | string | Identificador único durante la ejecución del servidor, generado con un contador incremental |
| `title` | string | Título de la tarea |
| `description` | string | Descripción de la tarea |
| `priority` | string | `low`, `medium` o `high` |
| `status` | string | `pending` o `completed`. Toda tarea nueva comienza en `pending` |

El cliente no envía ni el `id` ni el estado inicial: los administra el servidor.

## Validaciones

Definidas en `src/schemas/taskSchemas.js` con Zod, usando `trim()` para normalizar los textos y `z.strictObject()` para rechazar propiedades no declaradas. Los cuatro esquemas usan `z.strictObject()`, que **rechaza cualquier propiedad no declarada** (por ejemplo `id` o `status` en `create_task`).

| Parámetro | Regla | Mensaje |
|---|---|---|
| `title` | string; `trim()`; entre 1 y 100 caracteres | `El título es obligatorio y no puede estar vacío.` / `El título no puede superar los 100 caracteres.` |
| `description` | string; `trim()`; entre 1 y 500 caracteres | `La descripción es obligatoria y no puede estar vacía.` / `La descripción no puede superar los 500 caracteres.` |
| `priority` | solo `low`, `medium` o `high` | `La prioridad debe ser low, medium o high.` |
| `status` | solo `pending` o `completed` | `El estado debe ser pending o completed.` |
| `id` | string que cumple `/^[1-9]\d*$/` (entero positivo, sin ceros iniciales) | `El ID debe ser un entero positivo sin ceros iniciales (por ejemplo "1").` |

El formato válido del id no garantiza que la tarea exista: la existencia se comprueba en la lógica de negocio (`completeTask()`).

## Manejo de errores

- **Errores de validación:** los detecta el SDK a partir de `inputSchema`, antes de ejecutar el handler. Se devuelven como respuesta de herramienta con `isError: true` y el mensaje del esquema (el SDK antepone `Input validation error: Invalid arguments for tool <nombre>:`). Los handlers no repiten estas validaciones.
- **Errores de negocio:** `completeTask()` lanza `TaskNotFoundError` (`src/utils/errors.js`) cuando el id no existe. `handleToolError()` lo reconoce y devuelve `No existe una tarea con el ID <id>.` con `isError: true`.
- **Errores inesperados:** `handleToolError()` devuelve el mensaje genérico `Ocurrió un error interno al procesar la solicitud.` con `isError: true`. El detalle real se escribe solo en `stderr`, nunca se envía al cliente.
- **Respuestas:** las cuatro herramientas usan `successResponse()` (`isError: false`) y, ante una excepción dentro de `try/catch`, `handleToolError()`. Así todas devuelven la misma estructura.
- **Continuidad:** un error no detiene el servidor ni modifica las tareas guardadas (comprobado en CP16).

## Almacenamiento en memoria

Las tareas se guardan en un array de JavaScript dentro del proceso del servidor, compartido por las cuatro herramientas. **Se pierden cuando el servidor se detiene** (comprobado en CP17). El contador de ids está fuera de `createTask()` y tampoco se conserva entre reinicios.

## Seguridad

- Se validan todos los parámetros antes de ejecutar cualquier operación y se rechazan las propiedades no declaradas.
- Solo se exponen las cuatro herramientas; no hay eliminación ni edición completa de tareas.
- Los errores inesperados no revelan detalles internos al cliente.
- `console.error()` para diagnóstico y `stdout` reservado al protocolo.
- El servidor se ejecuta solo en local y el repositorio no contiene credenciales ni tokens.

## Pruebas funcionales

### Cómo se ejecutaron

- **Pruebas de integración (CP01 a CP17):** se ejecutaron contra el servidor real, por stdio. Los casos que dependen de datos previos (CP01 a CP16) se corrieron **dentro de una misma sesión**, con un único proceso del servidor y empezando con el almacenamiento vacío. CP17 se corrió en un segundo proceso, iniciado después de cerrar el primero. Para esa sesión se usó un cliente MCP mínimo en Node.js que envía mensajes JSON-RPC (`tools/call`); el código completo está al final de esta sección. Se eligió ese método porque el Inspector en modo CLI inicia un servidor nuevo en cada comando, y como las tareas viven en memoria se perderían entre un comando y otro.
- **Pruebas con MCP Inspector (modo CLI):** sirven para los casos que no dependen de datos previos (ver los comandos más abajo). La interfaz web del Inspector mantiene la conexión abierta, por lo que ahí se puede repetir la secuencia a mano; esa interfaz no la probé (ver "Limitaciones conocidas").
- **Comprobaciones directas de los esquemas:** los límites exactos se comprobaron además con `safeParse()` sobre `taskSchemas.js`. Eso valida solamente el esquema y se informa aparte; no reemplaza a las pruebas de integración.
- Todas las respuestas que siguen son las reales, tal como las devolvió el servidor (los textos repetidos de 100 o 500 caracteres se abrevian con `…(xN)` solo para que se pueda leer).

### Matriz de 17 casos de prueba

| ID | Caso de prueba | Resultado esperado | Resultado obtenido | Estado |
|---|---|---|---|---|
| CP01 | Listado inicial | Array vacío sin error. | `list_tasks` devolvió `[]` con `isError: false`. | Aprobado |
| CP02 | Creación de tres tareas | Tres tareas válidas con IDs diferentes. | Tres tareas con ids `"1"`, `"2"` y `"3"`, prioridades `high`, `medium` y `low`, las tres con `status: "pending"`. | Aprobado |
| CP03 | Listado con datos | Devuelve las tres tareas. | `list_tasks` devolvió las tres tareas (ids 1, 2 y 3). | Aprobado |
| CP04 | Filtrado de pendientes | Devuelve las tareas pendientes. | `filter_tasks` con `pending` devolvió las tres tareas. | Aprobado |
| CP05 | Filtrado sin coincidencias | Array vacío sin error. | `filter_tasks` con `completed` (todavía no había ninguna) devolvió `[]` con `isError: false`. | Aprobado |
| CP06 | Completar tarea existente | Estado actualizado a completed. | `complete_task` con id `"1"` devolvió la tarea 1 con `status: "completed"`; título, descripción y prioridad sin cambios. | Aprobado |
| CP07 | Interacción entre herramientas | Listado y filtros reflejan los cambios. | `list_tasks` mostró la tarea 1 como `completed` y las otras dos como `pending`. `pending` devolvió las tareas 2 y 3. `completed` devolvió la tarea 1. | Aprobado |
| CP08 | ID inexistente | Error descriptivo con isError true. | `complete_task` con id `"999"` devolvió `isError: true` y el mensaje `No existe una tarea con el ID 999.` (error `TaskNotFoundError`). | Aprobado |
| CP09 | Título vacío o con espacios | Solicitud rechazada. | Título `""` y título `"   "` rechazados con `isError: true`: `title: El título es obligatorio y no puede estar vacío.` | Aprobado |
| CP10 | Descripción vacía | Solicitud rechazada. | Descripción `""` y `"   "` rechazadas con `isError: true`: `description: La descripción es obligatoria y no puede estar vacía.` | Aprobado |
| CP11 | Prioridad inválida | Solicitud rechazada. | Prioridad `"urgent"` rechazada con `isError: true`: `priority: La prioridad debe ser low, medium o high.` | Aprobado |
| CP12 | Estado inválido | Solicitud rechazada. | Estado `"done"` rechazado con `isError: true`: `status: El estado debe ser pending o completed.` | Aprobado |
| CP13 | Formato de ID inválido | Solicitud rechazada. | Rechazados con `isError: true`: `"abc"`, `"0"`, `"01"`, `"-1"`, `"1.5"`, `" 1"` (mensaje: `El ID debe ser un entero positivo sin ceros iniciales`) y el número `1` (mensaje: `El ID debe ser un texto.`). | Aprobado |
| CP14 | Propiedades adicionales | Solicitud rechazada. | Rechazadas con `isError: true` en las cuatro herramientas: `create_task` con `id` y `status` (`Unrecognized keys: "id", "status"`), `list_tasks` con `foo`, `filter_tasks` con `extra` y `complete_task` con `status`. | Aprobado |
| CP15 | Longitud y normalización | Límites correctos y textos normalizados. | Título de 100 caracteres aceptado; de 101 rechazado. Descripción de 500 aceptada; de 501 rechazada. `"   Con espacios   "` se guardó como `"Con espacios"` y `"  desc con espacios  "` como `"desc con espacios"`. Confirmado también con `safeParse()`. | Aprobado |
| CP16 | Continuidad e integridad | El servidor continúa funcionando sin modificar datos incorrectamente. | Después de las 18 solicitudes rechazadas o con error (CP08 a CP14) el listado era idéntico al de antes (3 tareas, sin cambios). Luego se pudieron crear tareas y completar la tarea 2 sin problemas. El servidor no se cayó. | Aprobado |
| CP17 | Reinicio del servidor | Almacenamiento nuevamente vacío. | Se cerró el proceso y se inició otro: `list_tasks` devolvió `[]`. | Aprobado |

Las seis pruebas de la segunda preentrega (crear, listar, filtrar pendientes, completar, comprobar la actualización y tarea inexistente) están integradas en CP02 a CP08, sin duplicar resultados.

### Demostración integral (pasos 1 a 10)

La secuencia de la demostración se hizo en la misma sesión que la matriz, con los datos de la consigna. Cada paso corresponde a estos casos:

| Paso | Qué se hizo | Dónde está el resultado |
|---|---|---|
| 1 | Verificar la conexión y las cuatro herramientas | Sección "Verificación con MCP Inspector" |
| 2 | `list_tasks` con el almacenamiento vacío | CP01 |
| 3 | Crear las tres tareas | CP02 |
| 4 | Listar las tareas | CP03 |
| 5 | Filtrar las pendientes | CP04 |
| 6 | Completar la tarea con id `"1"` | CP06 |
| 7 | Filtrar `completed` y `pending`, y volver a listar | CP07 |
| 8 | Crear una tarea con título `"   "` | CP09 (prueba de integración; la comprobación directa del esquema está en la tabla de `safeParse()`) |
| 9 | Completar el id válido inexistente `"999"` | CP08 |
| 10 | Listar de nuevo después del error | CP16 |

### Observaciones sobre los resultados

- **Los rechazos de validación llegan como respuesta de herramienta con `isError: true`**, no como error de protocolo JSON-RPC. El SDK los genera antes de ejecutar el handler y antepone el texto `Input validation error: Invalid arguments for tool <nombre>:` (en inglés) al mensaje personalizado en español del esquema.
- **Las solicitudes rechazadas no consumen identificadores.** Después de los rechazos de CP09 a CP15, las tareas válidas siguientes recibieron los ids `4`, `5` y `6`, sin saltos.
- No hubo pruebas fallidas ni bloqueadas.

### Comprobaciones directas de los esquemas (`safeParse()`, solo esquema)

| Entrada | Resultado |
|---|---|
| título de 100 caracteres | aceptado |
| título de 101 caracteres | rechazado: El título no puede superar los 100 caracteres. |
| título de 100 caracteres con espacios alrededor | aceptado (el `trim()` se aplica antes de contar) |
| título solo con espacios | rechazado: El título es obligatorio y no puede estar vacío. |
| descripción de 500 caracteres | aceptada |
| descripción de 501 caracteres | rechazada: La descripción no puede superar los 500 caracteres. |
| `"  Hola  "` | `"Hola"` |
| id `"1"` y `"123"` | aceptados |
| id `"0"` y `"007"` | rechazados |
| status `"pending"` | aceptado |
| status `"PENDING"` | rechazado (distingue mayúsculas) |
| `list_tasks` con `{}` | aceptado |
| `list_tasks` con `{x: 1}` | rechazado: Unrecognized key: "x" |

### Prueba del error inesperado (función `handleToolError()`)

Los errores que no son de negocio no se pueden provocar desde el cliente con las entradas actuales, así que se comprobó `handleToolError()` directamente con una excepción inventada:

```
handleToolError(new Error("detalle interno SECRETO: ruta /etc/x"))
→ cliente:  {"content":[{"type":"text","text":"Ocurrió un error interno al procesar la solicitud."}],"isError":true}
→ stderr:   [taskflow-mcp] error inesperado: Error: detalle interno SECRETO: ruta /etc/x
```

El cliente recibe un mensaje genérico y el detalle queda solo en `stderr`. (Esta comprobación es de la función, no una prueba de integración.)

### Casos con MCP Inspector (modo CLI)

Cada comando inicia un servidor nuevo, por eso solo se usan casos que no dependen de datos previos. El Inspector termina con código de salida 5 (`tool_is_error`) cuando la herramienta devuelve `isError: true`; es el resultado esperado de los casos negativos, no una falla del servidor.

| Caso | Comando (después de `npx @modelcontextprotocol/inspector --cli node src/index.js --method tools/call`) | Resultado real |
|---|---|---|
| CP09 | `--tool-name create_task --tool-arg title="   " --tool-arg description="Implementar una funcionalidad" --tool-arg priority=high` | `isError: true` · `title: El título es obligatorio y no puede estar vacío.` |
| CP11 | `--tool-name create_task --tool-arg title=Prueba --tool-arg description=Desde-Inspector --tool-arg priority=urgent` | `isError: true` · `priority: La prioridad debe ser low, medium o high.` |
| CP12 | `--tool-name filter_tasks --tool-arg status=done` | `isError: true` · `status: El estado debe ser pending o completed.` |
| CP13 | `--tool-name complete_task --tool-arg id=01` y `--tool-arg id=abc` | `isError: true` · `id: El ID debe ser un entero positivo sin ceros iniciales (por ejemplo "1").` |
| CP08 | `--tool-name complete_task --tool-arg id=999` | `isError: true` · `No existe una tarea con el ID 999.` |
| CP14 | `--tool-name create_task --tool-arg title=Prueba --tool-arg description=Desde-Inspector --tool-arg priority=low --tool-arg id=50` | `isError: true` · `Unrecognized key: "id"` |
| CP05 | `--tool-name filter_tasks --tool-arg status=completed` (servidor recién iniciado) | `[]` con `isError: false` |
| CP02 | `--tool-name create_task --tool-arg title=Prueba --tool-arg description=Desde-Inspector --tool-arg priority=low` | tarea con `id: "1"`, `status: "pending"`, `isError: false` |

### Respuestas reales de la sesión

**CP01 · listado inicial**

Herramienta: `list_tasks` · Parámetros: `{}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "[]"
    }
  ],
  "isError": false
}
```
**CP02 · crear tarea 1 (high)**

Herramienta: `create_task` · Parámetros: `{"title": "Crear componente Navbar", "description": "Implementar la navegación principal", "priority": "high"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"1\",\n  \"title\": \"Crear componente Navbar\",\n  \"description\": \"Implementar la navegación principal\",\n  \"priority\": \"high\",\n  \"status\": \"pending\"\n}"
    }
  ],
  "isError": false
}
```
**CP02 · crear tarea 2 (medium)**

Herramienta: `create_task` · Parámetros: `{"title": "Implementar formulario de login", "description": "Crear los campos de acceso", "priority": "medium"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"2\",\n  \"title\": \"Implementar formulario de login\",\n  \"description\": \"Crear los campos de acceso\",\n  \"priority\": \"medium\",\n  \"status\": \"pending\"\n}"
    }
  ],
  "isError": false
}
```
**CP02 · crear tarea 3 (low)**

Herramienta: `create_task` · Parámetros: `{"title": "Actualizar documentación", "description": "Completar el archivo README", "priority": "low"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"3\",\n  \"title\": \"Actualizar documentación\",\n  \"description\": \"Completar el archivo README\",\n  \"priority\": \"low\",\n  \"status\": \"pending\"\n}"
    }
  ],
  "isError": false
}
```
**CP03 · listado con datos**

Herramienta: `list_tasks` · Parámetros: `{}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "[\n  {\n    \"id\": \"1\",\n    \"title\": \"Crear componente Navbar\",\n    \"description\": \"Implementar la navegación principal\",\n    \"priority\": \"high\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"2\",\n    \"title\": \"Implementar formulario de login\",\n    \"description\": \"Crear los campos de acceso\",\n    \"priority\": \"medium\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"3\",\n    \"title\": \"Actualizar documentación\",\n    \"description\": \"Completar el archivo README\",\n    \"priority\": \"low\",\n    \"status\": \"pending\"\n  }\n]"
    }
  ],
  "isError": false
}
```
**CP04 · filtrar pendientes**

Herramienta: `filter_tasks` · Parámetros: `{"status": "pending"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "[\n  {\n    \"id\": \"1\",\n    \"title\": \"Crear componente Navbar\",\n    \"description\": \"Implementar la navegación principal\",\n    \"priority\": \"high\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"2\",\n    \"title\": \"Implementar formulario de login\",\n    \"description\": \"Crear los campos de acceso\",\n    \"priority\": \"medium\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"3\",\n    \"title\": \"Actualizar documentación\",\n    \"description\": \"Completar el archivo README\",\n    \"priority\": \"low\",\n    \"status\": \"pending\"\n  }\n]"
    }
  ],
  "isError": false
}
```
**CP05 · filtrar completadas (sin coincidencias)**

Herramienta: `filter_tasks` · Parámetros: `{"status": "completed"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "[]"
    }
  ],
  "isError": false
}
```
**CP06 · completar la tarea 1**

Herramienta: `complete_task` · Parámetros: `{"id": "1"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"1\",\n  \"title\": \"Crear componente Navbar\",\n  \"description\": \"Implementar la navegación principal\",\n  \"priority\": \"high\",\n  \"status\": \"completed\"\n}"
    }
  ],
  "isError": false
}
```
**CP07 · listado después de completar**

Herramienta: `list_tasks` · Parámetros: `{}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "[\n  {\n    \"id\": \"1\",\n    \"title\": \"Crear componente Navbar\",\n    \"description\": \"Implementar la navegación principal\",\n    \"priority\": \"high\",\n    \"status\": \"completed\"\n  },\n  {\n    \"id\": \"2\",\n    \"title\": \"Implementar formulario de login\",\n    \"description\": \"Crear los campos de acceso\",\n    \"priority\": \"medium\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"3\",\n    \"title\": \"Actualizar documentación\",\n    \"description\": \"Completar el archivo README\",\n    \"priority\": \"low\",\n    \"status\": \"pending\"\n  }\n]"
    }
  ],
  "isError": false
}
```
**CP07 · pendientes después de completar**

Herramienta: `filter_tasks` · Parámetros: `{"status": "pending"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "[\n  {\n    \"id\": \"2\",\n    \"title\": \"Implementar formulario de login\",\n    \"description\": \"Crear los campos de acceso\",\n    \"priority\": \"medium\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"3\",\n    \"title\": \"Actualizar documentación\",\n    \"description\": \"Completar el archivo README\",\n    \"priority\": \"low\",\n    \"status\": \"pending\"\n  }\n]"
    }
  ],
  "isError": false
}
```
**CP07 · completadas después de completar**

Herramienta: `filter_tasks` · Parámetros: `{"status": "completed"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "[\n  {\n    \"id\": \"1\",\n    \"title\": \"Crear componente Navbar\",\n    \"description\": \"Implementar la navegación principal\",\n    \"priority\": \"high\",\n    \"status\": \"completed\"\n  }\n]"
    }
  ],
  "isError": false
}
```
**CP08 · id inexistente**

Herramienta: `complete_task` · Parámetros: `{"id": "999"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "No existe una tarea con el ID 999."
    }
  ],
  "isError": true
}
```
**CP09 · título vacío**

Herramienta: `create_task` · Parámetros: `{"title": "", "description": "d", "priority": "low"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool create_task: title: El título es obligatorio y no puede estar vacío."
    }
  ],
  "isError": true
}
```
**CP09 · título solo espacios (datos del paso 8)**

Herramienta: `create_task` · Parámetros: `{"title": "   ", "description": "Implementar una funcionalidad", "priority": "high"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool create_task: title: El título es obligatorio y no puede estar vacío."
    }
  ],
  "isError": true
}
```
**CP10 · descripción vacía**

Herramienta: `create_task` · Parámetros: `{"title": "t", "description": "", "priority": "low"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool create_task: description: La descripción es obligatoria y no puede estar vacía."
    }
  ],
  "isError": true
}
```
**CP10 · descripción solo espacios**

Herramienta: `create_task` · Parámetros: `{"title": "t", "description": "   ", "priority": "low"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool create_task: description: La descripción es obligatoria y no puede estar vacía."
    }
  ],
  "isError": true
}
```
**CP11 · prioridad inválida**

Herramienta: `create_task` · Parámetros: `{"title": "t", "description": "d", "priority": "urgent"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool create_task: priority: La prioridad debe ser low, medium o high."
    }
  ],
  "isError": true
}
```
**CP12 · estado inválido**

Herramienta: `filter_tasks` · Parámetros: `{"status": "done"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool filter_tasks: status: El estado debe ser pending o completed."
    }
  ],
  "isError": true
}
```
**CP13 · id "abc"**

Herramienta: `complete_task` · Parámetros: `{"id": "abc"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool complete_task: id: El ID debe ser un entero positivo sin ceros iniciales (por ejemplo \"1\")."
    }
  ],
  "isError": true
}
```
**CP13 · id "0"**

Herramienta: `complete_task` · Parámetros: `{"id": "0"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool complete_task: id: El ID debe ser un entero positivo sin ceros iniciales (por ejemplo \"1\")."
    }
  ],
  "isError": true
}
```
**CP13 · id "01"**

Herramienta: `complete_task` · Parámetros: `{"id": "01"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool complete_task: id: El ID debe ser un entero positivo sin ceros iniciales (por ejemplo \"1\")."
    }
  ],
  "isError": true
}
```
**CP13 · id "-1"**

Herramienta: `complete_task` · Parámetros: `{"id": "-1"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool complete_task: id: El ID debe ser un entero positivo sin ceros iniciales (por ejemplo \"1\")."
    }
  ],
  "isError": true
}
```
**CP13 · id "1.5"**

Herramienta: `complete_task` · Parámetros: `{"id": "1.5"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool complete_task: id: El ID debe ser un entero positivo sin ceros iniciales (por ejemplo \"1\")."
    }
  ],
  "isError": true
}
```
**CP13 · id " 1"**

Herramienta: `complete_task` · Parámetros: `{"id": " 1"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool complete_task: id: El ID debe ser un entero positivo sin ceros iniciales (por ejemplo \"1\")."
    }
  ],
  "isError": true
}
```
**CP13 · id numérico 1**

Herramienta: `complete_task` · Parámetros: `{"id": 1}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool complete_task: id: El ID debe ser un texto."
    }
  ],
  "isError": true
}
```
**CP14 · create_task con id y status**

Herramienta: `create_task` · Parámetros: `{"title": "t", "description": "d", "priority": "low", "id": "50", "status": "completed"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool create_task: Unrecognized keys: \"id\", \"status\""
    }
  ],
  "isError": true
}
```
**CP14 · list_tasks con propiedad extra**

Herramienta: `list_tasks` · Parámetros: `{"foo": "bar"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool list_tasks: Unrecognized key: \"foo\""
    }
  ],
  "isError": true
}
```
**CP14 · filter_tasks con propiedad extra**

Herramienta: `filter_tasks` · Parámetros: `{"status": "pending", "extra": true}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool filter_tasks: Unrecognized key: \"extra\""
    }
  ],
  "isError": true
}
```
**CP14 · complete_task con propiedad extra**

Herramienta: `complete_task` · Parámetros: `{"id": "1", "status": "pending"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool complete_task: Unrecognized key: \"status\""
    }
  ],
  "isError": true
}
```
**CP15 · título de 100 caracteres (aceptado)**

Herramienta: `create_task` · Parámetros: `{"title": "T x100", "description": "d", "priority": "low"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"4\",\n  \"title\": \"T…(x100)\",\n  \"description\": \"d\",\n  \"priority\": \"low\",\n  \"status\": \"pending\"\n}"
    }
  ],
  "isError": false
}
```
**CP15 · título de 101 caracteres (rechazado)**

Herramienta: `create_task` · Parámetros: `{"title": "T x101", "description": "d", "priority": "low"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool create_task: title: El título no puede superar los 100 caracteres."
    }
  ],
  "isError": true
}
```
**CP15 · descripción de 500 caracteres (aceptada)**

Herramienta: `create_task` · Parámetros: `{"title": "t", "description": "D x500", "priority": "low"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"5\",\n  \"title\": \"t\",\n  \"description\": \"D…(x500)\",\n  \"priority\": \"low\",\n  \"status\": \"pending\"\n}"
    }
  ],
  "isError": false
}
```
**CP15 · descripción de 501 caracteres (rechazada)**

Herramienta: `create_task` · Parámetros: `{"title": "t", "description": "D x501", "priority": "low"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "Input validation error: Invalid arguments for tool create_task: description: La descripción no puede superar los 500 caracteres."
    }
  ],
  "isError": true
}
```
**CP15 · textos con espacios (normalizados)**

Herramienta: `create_task` · Parámetros: `{"title": "   Con espacios   ", "description": "  desc con espacios  ", "priority": "medium"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"6\",\n  \"title\": \"Con espacios\",\n  \"description\": \"desc con espacios\",\n  \"priority\": \"medium\",\n  \"status\": \"pending\"\n}"
    }
  ],
  "isError": false
}
```
**CP16 · integridad después de las solicitudes inválidas**

Antes de CP08 a CP14 había 3 tareas; después, 3. Contenido idéntico: `true`. Estado de la sesión después de CP15: ids `["1", "2", "3", "4", "5", "6"]`, estados `["completed", "pending", "pending", "pending", "pending", "pending"]`.

**CP16 · operación válida después de los errores (completar la tarea 2)**

Herramienta: `complete_task` · Parámetros: `{"id": "2"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"2\",\n  \"title\": \"Implementar formulario de login\",\n  \"description\": \"Crear los campos de acceso\",\n  \"priority\": \"medium\",\n  \"status\": \"completed\"\n}"
    }
  ],
  "isError": false
}
```
**CP17 · listado después de reiniciar el servidor**

Herramienta: `list_tasks` · Parámetros: `{}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "[]"
    }
  ],
  "isError": false
}
```
### Cliente de la sesión de pruebas

Con este script se ejecutó la sesión completa (CP01 a CP17) y se obtuvieron las respuestas de arriba. Se guarda como `sesion.mjs` fuera del repositorio (por ejemplo en una carpeta temporal) y se ejecuta desde la raíz del proyecto con `node /ruta/a/sesion.mjs .`. Imprime un JSON con todas las respuestas.

<details>
<summary>Ver el código del cliente</summary>

```js
import { spawn } from "node:child_process";
import readline from "node:readline";
const cwd = process.argv[2];
let initRes = null;
function start() {
  const p = spawn("node", ["src/index.js"], { cwd, stdio: ["pipe", "pipe", "pipe"] });
  let err = ""; p.stderr.on("data", d => err += d);
  const rl = readline.createInterface({ input: p.stdout });
  const pending = new Map(); let id = 0; let stdoutNonJson = 0;
  rl.on("line", l => { let m; try { m = JSON.parse(l); } catch { stdoutNonJson++; return; } if (m.id != null && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const req = (method, params) => new Promise(res => { const i = ++id; pending.set(i, res); p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: i, method, params }) + "\n"); });
  const call = async (name, args) => { const m = await req("tools/call", { name, arguments: args }); return m.error ? { rpcError: m.error } : m.result; };
  return { p, req, call, getErr: () => err, nonJson: () => stdoutNonJson, init: async () => { const ini = await req("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "sesion-pruebas", version: "1.0.0" } }); initRes = ini.result; p.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n"); }, stop: () => { p.stdin.end(); } };
}
const out = [];
const rec = (caso, tool, args, r) => { out.push({ caso, tool, args, r }); };
const list = async s => JSON.parse((await s.call("list_tasks", {})).content[0].text);
const A = start(); await A.init();
const tl = await A.req("tools/list", {});
out.push({ caso: "INIT", r: initRes });
out.push({ caso: "TOOLS", r: tl.result.tools.map(t => ({ name: t.name, description: t.description, required: t.inputSchema.required || [], props: Object.keys(t.inputSchema.properties || {}) })) });
out.push({ caso: "NODE", r: process.version });
rec("CP01", "list_tasks", {}, await A.call("list_tasks", {}));
for (const a of [
  { title: "Crear componente Navbar", description: "Implementar la navegación principal", priority: "high" },
  { title: "Implementar formulario de login", description: "Crear los campos de acceso", priority: "medium" },
  { title: "Actualizar documentación", description: "Completar el archivo README", priority: "low" }]) rec("CP02", "create_task", a, await A.call("create_task", a));
rec("CP03", "list_tasks", {}, await A.call("list_tasks", {}));
rec("CP04", "filter_tasks", { status: "pending" }, await A.call("filter_tasks", { status: "pending" }));
rec("CP05", "filter_tasks", { status: "completed" }, await A.call("filter_tasks", { status: "completed" }));
rec("CP06", "complete_task", { id: "1" }, await A.call("complete_task", { id: "1" }));
rec("CP07", "list_tasks", {}, await A.call("list_tasks", {}));
rec("CP07", "filter_tasks", { status: "pending" }, await A.call("filter_tasks", { status: "pending" }));
rec("CP07", "filter_tasks", { status: "completed" }, await A.call("filter_tasks", { status: "completed" }));
const antes = await list(A);
rec("CP08", "complete_task", { id: "999" }, await A.call("complete_task", { id: "999" }));
const neg = [
  ["CP09", "create_task", { title: "", description: "d", priority: "low" }],
  ["CP09", "create_task", { title: "   ", description: "Implementar una funcionalidad", priority: "high" }],
  ["CP10", "create_task", { title: "t", description: "", priority: "low" }],
  ["CP10", "create_task", { title: "t", description: "   ", priority: "low" }],
  ["CP11", "create_task", { title: "t", description: "d", priority: "urgent" }],
  ["CP12", "filter_tasks", { status: "done" }],
  ["CP13", "complete_task", { id: "abc" }],
  ["CP13", "complete_task", { id: "0" }],
  ["CP13", "complete_task", { id: "01" }],
  ["CP13", "complete_task", { id: "-1" }],
  ["CP13", "complete_task", { id: "1.5" }],
  ["CP13", "complete_task", { id: " 1" }],
  ["CP13", "complete_task", { id: 1 }],
  ["CP14", "create_task", { title: "t", description: "d", priority: "low", id: "50", status: "completed" }],
  ["CP14", "list_tasks", { foo: "bar" }],
  ["CP14", "filter_tasks", { status: "pending", extra: true }],
  ["CP14", "complete_task", { id: "1", status: "pending" }],
];
for (const [c, t, a] of neg) rec(c, t, a, await A.call(t, a));
const trasNeg = await list(A);
out.push({ caso: "CP16-integridad", r: { antes: antes.length, despues: trasNeg.length, iguales: JSON.stringify(antes) === JSON.stringify(trasNeg) } });
// CP15 longitud y normalizacion (valores validos e invalidos)
const t100 = "T".repeat(100), t101 = "T".repeat(101), d500 = "D".repeat(500), d501 = "D".repeat(501);
const r100 = await A.call("create_task", { title: t100, description: "d", priority: "low" });
rec("CP15", "create_task", { title: "T x100", description: "d", priority: "low" }, r100);
rec("CP15", "create_task", { title: "T x101", description: "d", priority: "low" }, await A.call("create_task", { title: t101, description: "d", priority: "low" }));
rec("CP15", "create_task", { title: "t", description: "D x500", priority: "low" }, await A.call("create_task", { title: "t", description: d500, priority: "low" }));
rec("CP15", "create_task", { title: "t", description: "D x501", priority: "low" }, await A.call("create_task", { title: "t", description: d501, priority: "low" }));
rec("CP15", "create_task", { title: "   Con espacios   ", description: "  desc con espacios  ", priority: "medium" }, await A.call("create_task", { title: "   Con espacios   ", description: "  desc con espacios  ", priority: "medium" }));
// CP16 continuidad: operaciones validas despues de los errores
const fin = await list(A);
out.push({ caso: "CP16-final", r: { total: fin.length, ids: fin.map(t => t.id), estados: fin.map(t => t.status) } });
rec("CP16", "complete_task", { id: "2" }, await A.call("complete_task", { id: "2" }));
out.push({ caso: "stderr-A", r: A.getErr().split("\n").filter(Boolean) });
out.push({ caso: "stdout-no-json-A", r: A.nonJson() });
A.stop(); await new Promise(r => setTimeout(r, 500));
// CP17 reinicio
const B = start(); await B.init();
rec("CP17", "list_tasks", {}, await B.call("list_tasks", {}));
B.stop(); await new Promise(r => setTimeout(r, 300));
console.log(JSON.stringify(out));
process.exit(0);
```

</details>

## Limitaciones conocidas

- Las tareas no persisten: al reiniciar el servidor se pierden y los ids vuelven a empezar en `1`.
- Los mensajes de validación personalizados están en español, pero el SDK antepone en inglés `Input validation error: Invalid arguments for tool ...`.
- El Inspector en modo CLI inicia un servidor nuevo por comando, por lo que no sirve para probar secuencias que dependen de datos previos; para eso se usó un cliente MCP mínimo (ver "Pruebas funcionales").
- No probé la interfaz web del Inspector, por lo que no sé si su formulario permite enviar valores inválidos; los valores inválidos se enviaron directamente al servidor.
- No hay autenticación, autorización ni auditoría (fuera del alcance del proyecto).
- Los errores inesperados no se pueden provocar desde el cliente con las entradas actuales; su manejo se comprobó llamando directamente a `handleToolError()`.
- El script de la sesión de pruebas no es parte del proyecto ni de `npm test`: el workshop no pide frameworks de testing automatizado, por lo que `package.json` solo define el script `start`.

## Costos y requisitos externos

TaskFlow MCP se desarrolla y se ejecuta completamente en local con herramientas gratuitas (Node.js, npm, el SDK oficial de MCP, Zod y MCP Inspector). **No requiere** tarjetas de crédito, servicios de hosting, API keys ni suscripciones de inteligencia artificial.

## Certificado y notas

- [Certificado del workshop](certificado/Certificado_Crea_tu_primer_servidor_MCP_TaskFlow_MCP_2026.pdf) (Coderhouse, 2026)
- [Notas del workshop](NOTAS.md): qué se construyó, qué se aprendió, problemas encontrados y pendientes.
