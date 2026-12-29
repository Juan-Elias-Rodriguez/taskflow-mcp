# TaskFlow MCP

Servidor MCP (Model Context Protocol) local para gestionar tareas de proyectos de software. Expone cuatro herramientas que trabajan sobre un mismo almacenamiento en memoria, con validación estricta de entradas y manejo centralizado de errores.

**Estado actual: Preentrega 3 (validación y pruebas).** Las cuatro herramientas (`list_tasks`, `create_task`, `filter_tasks`, `complete_task`) validan sus parámetros con Zod, informan los errores de forma consistente y se probaron con una matriz de 17 casos (todos aprobados). No se agregaron funcionalidades nuevas.

## Tecnologías utilizadas

- Node.js con ECMAScript Modules (`"type": "module"`)
- SDK oficial de MCP v2: `@modelcontextprotocol/server` 2.6.0 (`McpServer`, `registerTool()` y `serveStdio()`)
- Zod v4: `zod` 4.6.7, para los esquemas de entrada
- MCP Inspector (`@modelcontextprotocol/inspector`) para verificar el servidor

## Requisitos del entorno

- Node.js 20 o superior (el SDK declara `node >= 20`; se probó con Node 22) y npm.
- No se necesitan claves, cuentas ni servicios pagos: todo funciona en local.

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

## Conexión con MCP Inspector

```bash
npx @modelcontextprotocol/inspector node src/index.js
```

Abre la interfaz web del Inspector. Hay que elegir el transporte **STDIO**, presionar *Connect* e ingresar a la sección **Tools**. Para una comprobación sin interfaz, el Inspector también tiene modo CLI:

```bash
npx @modelcontextprotocol/inspector --cli node src/index.js --method tools/list
npx @modelcontextprotocol/inspector --cli node src/index.js --method tools/call --tool-name complete_task --tool-arg id=999
```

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

## Herramientas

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

## Reglas de validación

Definidas en `src/schemas/taskSchemas.js` con Zod. Los cuatro esquemas usan `z.strictObject()`, que **rechaza cualquier propiedad no declarada** (por ejemplo `id` o `status` en `create_task`).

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

## Limitaciones conocidas

- Las tareas no persisten: al reiniciar el servidor se pierden y los ids vuelven a empezar en `1`.
- Los mensajes de validación personalizados están en español, pero el SDK antepone en inglés `Input validation error: Invalid arguments for tool ...`.
- El Inspector en modo CLI inicia un servidor nuevo por comando, por lo que no sirve para probar secuencias que dependen de datos previos; para eso se usó un cliente MCP mínimo (ver "Pruebas realizadas").
- No probé la interfaz web del Inspector, por lo que no sé si su formulario permite enviar valores inválidos; los valores inválidos se enviaron directamente al servidor.
- No hay autenticación, autorización ni auditoría (fuera del alcance del proyecto).
- Los errores inesperados no se pueden provocar desde el cliente con las entradas actuales; su manejo se comprobó llamando directamente a `handleToolError()`.

## Verificación con MCP Inspector

### Conexión inicial (Preentrega 1)

Comprobación realizada con **MCP Inspector 2.21.0**, transporte **STDIO**, sobre la instalación limpia del repositorio (`npm ci`, Node v22.24.0, npm 10.9.9). Verifiqué la conexión con el Inspector en modo CLI y, además, mandé a mano el mensaje de inicialización del protocolo para ver la respuesta completa del servidor.

| Comprobación | Resultado obtenido |
|---|---|
| Nombre del servidor | `taskflow-mcp` |
| Versión del servidor | `1.0.0` |
| Transporte utilizado | STDIO (proceso hijo lanzado con `node src/index.js`) |
| Estado de la conexión | Establecida: el Inspector se conectó y recibió respuesta a `tools/list` (código de salida 0) |
| Resultado de inicialización | Correcto: el servidor respondió `initialize` con protocolo `2025-06-18` y capacidad `tools` |
| Errores observados | Ninguno |

### Respuesta de inicialización (mensaje `initialize` enviado por stdin)

Solicitud enviada:

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"prueba-manual","version":"0.0.1"}}}
```

Respuesta del servidor (stdout):

```json
{"result":{"protocolVersion":"2025-06-18","capabilities":{"tools":{"listChanged":true}},"serverInfo":{"name":"taskflow-mcp","version":"1.0.0"}},"jsonrpc":"2.0","id":1}
```

### Listado de herramientas en la versión inicial (`tools/list`)

Con el Inspector:

```
$ npx @modelcontextprotocol/inspector --cli node src/index.js --method tools/list
[taskflow-mcp] v1.0.0 iniciado, escuchando por stdio
{
  "tools": []
}
```

Con el mensaje manual:

```json
{"result":{"tools":[]},"jsonrpc":"2.0","id":2}
```

En aquella primera versión la lista estaba vacía: todavía no había herramientas.

### Separación de canales

El mensaje `[taskflow-mcp] v1.0.0 iniciado...` aparece por `stderr` y las respuestas JSON-RPC por `stdout`. Se comprobó que ambos canales no se mezclan, ya que el Inspector pudo interpretar todas las respuestas sin errores de formato.

### Problemas encontrados

Ninguno durante la comprobación. Lo que tuve en cuenta al armar el proyecto:

- El SDK v2 se importa desde dos rutas: `McpServer` desde `@modelcontextprotocol/server` y `serveStdio` desde `@modelcontextprotocol/server/stdio`.
- `serveStdio()` espera una función que cree el servidor, no la instancia ya creada.

### Estado actual: herramientas descubiertas

Con el mismo comando del Inspector, ahora `tools/list` devuelve las cuatro herramientas:

```
$ npx @modelcontextprotocol/inspector --cli node src/index.js --method tools/list
[taskflow-mcp] v1.0.0 iniciado, escuchando por stdio
      "name": "list_tasks",
      "name": "create_task",
      "name": "filter_tasks",
      "name": "complete_task",
```

(Se muestran solo los nombres; el Inspector devuelve además la descripción y el esquema de entrada de cada una.)

Las ejecuciones de herramientas con el Inspector (incluidos casos con error) están documentadas en "Pruebas realizadas". Cada comando del modo CLI inicia un servidor nuevo, así que no conserva las tareas entre comandos.

## Pruebas realizadas

### Cómo se ejecutaron

- **Pruebas de integración (CP01 a CP17):** se ejecutaron contra el servidor real, por stdio, con un cliente MCP mínimo de Node.js que envía mensajes JSON-RPC (`tools/call`) a un único proceso del servidor. Se eligió ese método porque el Inspector en modo CLI inicia un proceso nuevo en cada comando, y como las tareas viven en memoria las pruebas que dependen de tareas previas no se pueden hacer con comandos sueltos. Todos los casos de CP01 a CP16 se corrieron **dentro de una misma sesión**, empezando con el almacenamiento vacío; CP17 se corrió en un segundo proceso, iniciado después de cerrar el primero.
- **Pruebas de esquema (CP15):** los límites exactos de longitud también se comprobaron de forma aislada con `safeParse()` sobre los esquemas de `taskSchemas.js`. Esto valida únicamente el esquema; la prueba de integración es la que pasa por el servidor.
- **MCP Inspector en modo CLI:** se usó para comprobar que las herramientas se descubren y se ejecutan, y para dos casos negativos sueltos (ver más abajo). No probé la interfaz web del Inspector, así que no puedo afirmar si su formulario deja enviar valores inválidos. Por eso los valores inválidos se enviaron directamente al servidor.
- Todas las respuestas que siguen son las reales, tal como las devolvió el servidor (los textos de 100 o 500 caracteres repetidos se abrevian con `…(xN)` solo para que se pueda leer).

### Matriz de pruebas funcionales

| ID | Caso de prueba | Resultado esperado | Resultado obtenido | Estado |
|---|---|---|---|---|
| CP01 | Listado inicial | Array vacío sin error. | `list_tasks` devolvió `[]` con `isError: false`. | Aprobado |
| CP02 | Creación de tres tareas | Tres tareas válidas con IDs diferentes. | Tres tareas con ids `"1"`, `"2"` y `"3"`, prioridades `high`, `medium` y `low`, las tres con `status: "pending"`. | Aprobado |
| CP03 | Listado con datos | Devuelve las tres tareas. | `list_tasks` devolvió las tres tareas (ids 1, 2 y 3). | Aprobado |
| CP04 | Filtrado de pendientes | Devuelve las tareas pendientes. | `filter_tasks` con `pending` devolvió las tres tareas. | Aprobado |
| CP05 | Filtrado sin coincidencias | Array vacío sin error. | `filter_tasks` con `completed` (todavía no había ninguna) devolvió `[]` con `isError: false`. | Aprobado |
| CP06 | Completar tarea existente | Estado actualizado a completed. | `complete_task` con id `"2"` devolvió la tarea 2 con `status: "completed"`; título, descripción y prioridad sin cambios. | Aprobado |
| CP07 | Interacción entre herramientas | Listado y filtros reflejan los cambios. | `list_tasks` mostró la tarea 2 como `completed`. `pending` devolvió las tareas 1 y 3. `completed` devolvió la tarea 2. | Aprobado |
| CP08 | ID inexistente | Error descriptivo con isError true. | `complete_task` con id `"999"` devolvió `isError: true` y el mensaje `No existe una tarea con el ID 999.` (error `TaskNotFoundError`). | Aprobado |
| CP09 | Título vacío o con espacios | Solicitud rechazada. | Título `""` y título `"   "` rechazados con `isError: true`: `title: El título es obligatorio y no puede estar vacío.` | Aprobado |
| CP10 | Descripción vacía | Solicitud rechazada. | Descripción `""` y `"   "` rechazadas con `isError: true`: `description: La descripción es obligatoria y no puede estar vacía.` | Aprobado |
| CP11 | Prioridad inválida | Solicitud rechazada. | Prioridad `"urgent"` rechazada con `isError: true`: `priority: La prioridad debe ser low, medium o high.` | Aprobado |
| CP12 | Estado inválido | Solicitud rechazada. | Estado `"done"` rechazado con `isError: true`: `status: El estado debe ser pending o completed.` | Aprobado |
| CP13 | Formato de ID inválido | Solicitud rechazada. | Rechazados con `isError: true`: `"abc"`, `"0"`, `"01"`, `"-1"`, `"1.5"`, `" 1"` (mensaje: `El ID debe ser un entero positivo sin ceros iniciales`) y el número `1` (mensaje: `El ID debe ser un texto.`). | Aprobado |
| CP14 | Propiedades adicionales | Solicitud rechazada. | Rechazadas con `isError: true` en las cuatro herramientas: `create_task` con `id` y `status` (`Unrecognized keys: "id", "status"`), `list_tasks` con `foo`, `filter_tasks` con `extra` y `complete_task` con `status`. | Aprobado |
| CP15 | Longitud y normalización | Límites correctos y textos normalizados. | Título de 100 caracteres aceptado; de 101 rechazado. Descripción de 500 aceptada; de 501 rechazada. `"   Con espacios   "` se guardó como `"Con espacios"` y la descripción `"  desc con espacios  "` como `"desc con espacios"`. Confirmado también con `safeParse()`. | Aprobado |
| CP16 | Continuidad e integridad | El servidor continúa funcionando sin modificar datos incorrectamente. | Después de las 18 solicitudes rechazadas o con error (CP08 a CP14) el listado era idéntico al de antes (3 tareas, sin cambios). Luego se pudieron crear tareas y completar la tarea 1 sin problemas. El servidor no se cayó. | Aprobado |
| CP17 | Reinicio del servidor | Almacenamiento nuevamente vacío. | Se cerró el proceso y se inició otro: `list_tasks` devolvió `[]`. | Aprobado |

Observaciones importantes sobre los resultados:

- **Los rechazos de validación llegan como respuesta de herramienta con `isError: true`**, no como error de protocolo JSON-RPC. El SDK los genera antes de ejecutar el handler y antepone el texto `Input validation error: Invalid arguments for tool <nombre>:` (en inglés) al mensaje personalizado en español del esquema.
- **Las solicitudes rechazadas no consumen identificadores.** Después de los rechazos de CP09 a CP15, las tareas válidas siguientes recibieron los ids `4`, `5` y `6`, sin saltos.
- **El contador de ids no se reinicia al completar tareas** y solo se reinicia cuando se reinicia el servidor.
- No hubo pruebas fallidas ni bloqueadas.

### Prueba del error inesperado

Los errores que no son de negocio no se pueden provocar desde el cliente con las entradas actuales, así que se comprobó `handleToolError()` directamente con una excepción inventada:

```
handleToolError(new Error("detalle interno SECRETO: ruta /etc/x"))
→ cliente:  {"content":[{"type":"text","text":"Ocurrió un error interno al procesar la solicitud."}],"isError":true}
→ stderr:   [taskflow-mcp] error inesperado: Error: detalle interno SECRETO: ruta /etc/x
```

El cliente recibe un mensaje genérico y el detalle queda solo en `stderr`. (Esta comprobación es de la función, no una prueba de integración.)

### Comprobaciones con `safeParse()` (solo esquema)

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

### Casos negativos con MCP Inspector (modo CLI)

```
$ npx @modelcontextprotocol/inspector --cli node src/index.js --method tools/call --tool-name complete_task --tool-arg id=abc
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

```
$ npx @modelcontextprotocol/inspector --cli node src/index.js --method tools/call --tool-name complete_task --tool-arg id=999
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

El Inspector en modo CLI termina con código de salida 5 cuando la herramienta devuelve `isError: true` (`tool_is_error`); es el comportamiento esperado de la herramienta, no una falla del servidor.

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

Herramienta: `create_task` · Parámetros: `{"title": "Escribir tests de login", "description": "Cubrir el flujo de inicio de sesión", "priority": "medium"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"2\",\n  \"title\": \"Escribir tests de login\",\n  \"description\": \"Cubrir el flujo de inicio de sesión\",\n  \"priority\": \"medium\",\n  \"status\": \"pending\"\n}"
    }
  ],
  "isError": false
}
```

**CP02 · crear tarea 3 (low)**

Herramienta: `create_task` · Parámetros: `{"title": "Actualizar README", "description": "Documentar la instalación", "priority": "low"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"3\",\n  \"title\": \"Actualizar README\",\n  \"description\": \"Documentar la instalación\",\n  \"priority\": \"low\",\n  \"status\": \"pending\"\n}"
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
      "text": "[\n  {\n    \"id\": \"1\",\n    \"title\": \"Crear componente Navbar\",\n    \"description\": \"Implementar la navegación principal\",\n    \"priority\": \"high\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"2\",\n    \"title\": \"Escribir tests de login\",\n    \"description\": \"Cubrir el flujo de inicio de sesión\",\n    \"priority\": \"medium\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"3\",\n    \"title\": \"Actualizar README\",\n    \"description\": \"Documentar la instalación\",\n    \"priority\": \"low\",\n    \"status\": \"pending\"\n  }\n]"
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
      "text": "[\n  {\n    \"id\": \"1\",\n    \"title\": \"Crear componente Navbar\",\n    \"description\": \"Implementar la navegación principal\",\n    \"priority\": \"high\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"2\",\n    \"title\": \"Escribir tests de login\",\n    \"description\": \"Cubrir el flujo de inicio de sesión\",\n    \"priority\": \"medium\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"3\",\n    \"title\": \"Actualizar README\",\n    \"description\": \"Documentar la instalación\",\n    \"priority\": \"low\",\n    \"status\": \"pending\"\n  }\n]"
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

**CP06 · completar la tarea 2**

Herramienta: `complete_task` · Parámetros: `{"id": "2"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"2\",\n  \"title\": \"Escribir tests de login\",\n  \"description\": \"Cubrir el flujo de inicio de sesión\",\n  \"priority\": \"medium\",\n  \"status\": \"completed\"\n}"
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
      "text": "[\n  {\n    \"id\": \"1\",\n    \"title\": \"Crear componente Navbar\",\n    \"description\": \"Implementar la navegación principal\",\n    \"priority\": \"high\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"2\",\n    \"title\": \"Escribir tests de login\",\n    \"description\": \"Cubrir el flujo de inicio de sesión\",\n    \"priority\": \"medium\",\n    \"status\": \"completed\"\n  },\n  {\n    \"id\": \"3\",\n    \"title\": \"Actualizar README\",\n    \"description\": \"Documentar la instalación\",\n    \"priority\": \"low\",\n    \"status\": \"pending\"\n  }\n]"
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
      "text": "[\n  {\n    \"id\": \"1\",\n    \"title\": \"Crear componente Navbar\",\n    \"description\": \"Implementar la navegación principal\",\n    \"priority\": \"high\",\n    \"status\": \"pending\"\n  },\n  {\n    \"id\": \"3\",\n    \"title\": \"Actualizar README\",\n    \"description\": \"Documentar la instalación\",\n    \"priority\": \"low\",\n    \"status\": \"pending\"\n  }\n]"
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
      "text": "[\n  {\n    \"id\": \"2\",\n    \"title\": \"Escribir tests de login\",\n    \"description\": \"Cubrir el flujo de inicio de sesión\",\n    \"priority\": \"medium\",\n    \"status\": \"completed\"\n  }\n]"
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

**CP09 · título solo espacios**

Herramienta: `create_task` · Parámetros: `{"title": "   ", "description": "d", "priority": "low"}`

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

Antes de CP08 a CP14 había 3 tareas; después, 3. Contenido idéntico: `true`. Estado final de la sesión: ids `["1", "2", "3", "4", "5", "6"]`, estados `["pending", "completed", "pending", "pending", "pending", "pending"]`.


**CP16 · operación válida después de los errores (completar la tarea 1)**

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

### Canales de comunicación

Durante toda la sesión `stdout` solo transportó mensajes JSON-RPC (0 líneas que no fueran JSON) y `stderr` solo recibió el mensaje de diagnóstico de inicio: `[taskflow-mcp] v1.0.0 iniciado, escuchando por stdio`.

## Próximas etapas

- **Módulo 4:** versión final del proyecto, correcciones pendientes y documentación definitiva.
