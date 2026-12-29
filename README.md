# TaskFlow MCP

Servidor MCP (Model Context Protocol) local para gestionar tareas de proyectos de software. Expone cuatro herramientas que trabajan sobre un mismo almacenamiento en memoria.

**Estado actual: Preentrega 2.** El servidor ya implementa las cuatro herramientas de gestión de tareas (`list_tasks`, `create_task`, `filter_tasks`, `complete_task`), con esquemas básicos de Zod, y fue probado con MCP Inspector. Las validaciones avanzadas y el manejo explícito de errores se incorporan en el Módulo 3.

## Tecnologías utilizadas

- Node.js (probado con v22) con ECMAScript Modules (`"type": "module"`)
- SDK oficial de MCP v2: `@modelcontextprotocol/server` 2.6.0 (`McpServer`, `registerTool()` y `serveStdio()`)
- Zod v4: `zod` 4.6.7, para los esquemas de entrada de las herramientas
- MCP Inspector (`@modelcontextprotocol/inspector`) para verificar el servidor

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
```

## Estructura

```
src/
├── data/tasks.js         almacenamiento en memoria y funciones de gestión (listTasks, createTask, filterTasks, completeTask)
├── tools/taskTools.js    registro de las herramientas MCP con registerTool() (registerTaskTools)
└── index.js              configuración e inicialización del servidor MCP (McpServer + serveStdio)
package.json              ESM, dependencias y script start
package-lock.json         versiones exactas de las dependencias
.gitignore                excluye node_modules y archivos con datos privados
README.md                 esta documentación
```

## Herramientas

| Herramienta | Parámetros | Descripción |
|---|---|---|
| `list_tasks` | ninguno | Devuelve todas las tareas. Devuelve `[]` si no hay ninguna. No modifica nada. |
| `create_task` | `title` (string), `description` (string), `priority` (`low`, `medium` o `high`) | Crea una tarea con id automático y estado `pending`, y devuelve la tarea creada. |
| `filter_tasks` | `status` (`pending` o `completed`) | Devuelve las tareas con ese estado, o `[]` si no hay coincidencias. No modifica nada. |
| `complete_task` | `id` (string) | Marca la tarea como `completed` y la devuelve. Solo cambia `status`. Si el id no existe, informa un error descriptivo. |

Las respuestas son contenido de tipo texto con el JSON de la tarea o de la lista, compatible con MCP.

## Modelo de datos

Cada tarea tiene esta estructura:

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
| `priority` | string | Prioridades permitidas: `low`, `medium`, `high` |
| `status` | string | Estados permitidos: `pending`, `completed`. Toda tarea nueva comienza en `pending` |

El cliente no envía ni el `id` ni el estado inicial.

## Almacenamiento temporal

Las tareas se guardan en un array de JavaScript dentro del proceso del servidor, compartido por las cuatro herramientas. **Se pierden cuando el servidor se detiene**: es el comportamiento esperado, el proyecto no usa archivos ni bases de datos.

## Decisiones de diseño

- **Separación de responsabilidades:** `index.js` solo configura el servidor, `taskTools.js` registra las herramientas y `tasks.js` contiene los datos y la lógica.
- **Un único almacenamiento:** las herramientas no tienen arrays propios; todas llaman a las funciones de `tasks.js`.
- **Contador fuera de `createTask()`** para que cada id sea único.
- **`filter()` y `find()`:** `filterTasks()` usa `filter()` para traer todas las coincidencias y `completeTask()` usa `find()` para localizar una tarea por id.
- **Errores:** `completeTask()` lanza un `Error` descriptivo si el id no existe y el SDK lo informa como respuesta con `isError: true`. Los errores de inicialización se escriben por `stderr` y el proceso termina con código 1.
- **Alcance:** sin eliminación de tareas, base de datos, HTTP ni autenticación.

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

### Estado actual (Preentrega 2): herramientas descubiertas y ejecutadas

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

Ejecución de una herramienta con el Inspector en modo CLI:

```
$ npx @modelcontextprotocol/inspector --cli node src/index.js --method tools/call --tool-name create_task --tool-arg title=Prueba --tool-arg description=Desde-Inspector --tool-arg priority=low
[taskflow-mcp] v1.0.0 iniciado, escuchando por stdio
{
  "content": [
    {
      "type": "text",
      "text": "{\n  \"id\": \"1\",\n  \"title\": \"Prueba\",\n  \"description\": \"Desde-Inspector\",\n  \"priority\": \"low\",\n  \"status\": \"pending\"\n}"
    }
  ]
}
```

Cada comando del modo CLI inicia un servidor nuevo, por eso el `id` vuelve a ser `"1"`. Las pruebas que dependen de compartir datos entre herramientas se hicieron en una única sesión (ver "Pruebas realizadas").

## Pruebas realizadas

Las seis pruebas se ejecutaron **dentro de una misma sesión**, con un único proceso del servidor y comenzando con el almacenamiento vacío (la primera consulta, antes de crear nada, devolvió `[]`). No se reinició el servidor entre pruebas.

**Cómo se capturó la evidencia:** el Inspector en modo CLI (`--cli`) inicia un proceso nuevo del servidor en cada comando, y como las tareas viven en memoria se perderían entre una prueba y otra. Por eso la sesión completa se ejecutó con un cliente MCP mínimo de Node.js que habla JSON-RPC por stdio con un único proceso del servidor (mismo protocolo y mismo transporte que usa el Inspector). Las respuestas de abajo son las reales, copiadas tal como las devolvió el servidor. Aparte, verifiqué con el Inspector en modo CLI que las herramientas se descubren y se ejecutan (ver "Verificación con MCP Inspector").

| Prueba | Herramienta | Parámetros utilizados | Respuesta obtenida | Estado |
|---|---|---|---|---|
| 1. Creación de tres tareas | `create_task` | 3 ejecuciones: prioridad `high`, `medium` y `low` | Tareas con id `1`, `2` y `3`, las tres con `status: "pending"` | Exitosa |
| 2. Listado general | `list_tasks` | Sin parámetros | Array con las 3 tareas creadas | Exitosa |
| 3. Filtrado de pendientes | `filter_tasks` | `status: pending` | Array con las 3 tareas pendientes | Exitosa |
| 4. Completar una tarea | `complete_task` | `id: "2"` | Tarea `2` con `status: "completed"`; título, descripción y prioridad sin cambios | Exitosa |
| 5. Comprobación de la actualización | `filter_tasks` | `status: pending` y `status: completed` | `pending`: tareas `1` y `3`. `completed`: tarea `2` | Exitosa |
| 6. Consulta de tarea inexistente | `complete_task` | `id: "999"` | `isError: true` con el mensaje `No existe una tarea con id "999"`; los datos no cambiaron | Exitosa (el error esperado se informó y se conservó la integridad de los datos) |

Las respuestas completas, tal como las devolvió el servidor:

### Prueba 1: crear tareas

**1.1 `create_task` (prioridad high)**

Parámetros: `{"title":"Crear componente Navbar","description":"Implementar la navegación principal","priority":"high"}`

```json
{
  "id": "1",
  "title": "Crear componente Navbar",
  "description": "Implementar la navegación principal",
  "priority": "high",
  "status": "pending"
}
```

**1.2 `create_task` (prioridad medium)**

Parámetros: `{"title":"Escribir tests de login","description":"Cubrir el flujo de inicio de sesión","priority":"medium"}`

```json
{
  "id": "2",
  "title": "Escribir tests de login",
  "description": "Cubrir el flujo de inicio de sesión",
  "priority": "medium",
  "status": "pending"
}
```

**1.3 `create_task` (prioridad low)**

Parámetros: `{"title":"Actualizar README","description":"Documentar la instalación","priority":"low"}`

```json
{
  "id": "3",
  "title": "Actualizar README",
  "description": "Documentar la instalación",
  "priority": "low",
  "status": "pending"
}
```

### Prueba 2: listar tareas

**`list_tasks`**

Parámetros: `{}`

```json
[
  {
    "id": "1",
    "title": "Crear componente Navbar",
    "description": "Implementar la navegación principal",
    "priority": "high",
    "status": "pending"
  },
  {
    "id": "2",
    "title": "Escribir tests de login",
    "description": "Cubrir el flujo de inicio de sesión",
    "priority": "medium",
    "status": "pending"
  },
  {
    "id": "3",
    "title": "Actualizar README",
    "description": "Documentar la instalación",
    "priority": "low",
    "status": "pending"
  }
]
```

### Prueba 3: filtrar pendientes

**`filter_tasks`**

Parámetros: `{"status":"pending"}`

```json
[
  {
    "id": "1",
    "title": "Crear componente Navbar",
    "description": "Implementar la navegación principal",
    "priority": "high",
    "status": "pending"
  },
  {
    "id": "2",
    "title": "Escribir tests de login",
    "description": "Cubrir el flujo de inicio de sesión",
    "priority": "medium",
    "status": "pending"
  },
  {
    "id": "3",
    "title": "Actualizar README",
    "description": "Documentar la instalación",
    "priority": "low",
    "status": "pending"
  }
]
```

### Prueba 4: completar una tarea

**`complete_task`**

Parámetros: `{"id":"2"}`

```json
{
  "id": "2",
  "title": "Escribir tests de login",
  "description": "Cubrir el flujo de inicio de sesión",
  "priority": "medium",
  "status": "completed"
}
```

### Prueba 5: comprobar la actualización

**5a. `filter_tasks` pending**

Parámetros: `{"status":"pending"}`

```json
[
  {
    "id": "1",
    "title": "Crear componente Navbar",
    "description": "Implementar la navegación principal",
    "priority": "high",
    "status": "pending"
  },
  {
    "id": "3",
    "title": "Actualizar README",
    "description": "Documentar la instalación",
    "priority": "low",
    "status": "pending"
  }
]
```

**5b. `filter_tasks` completed**

Parámetros: `{"status":"completed"}`

```json
[
  {
    "id": "2",
    "title": "Escribir tests de login",
    "description": "Cubrir el flujo de inicio de sesión",
    "priority": "medium",
    "status": "completed"
  }
]
```

### Prueba 6: tarea inexistente

**6a. `complete_task` con id inexistente**

Parámetros: `{"id":"999"}`

```json
{
  "content": [
    {
      "type": "text",
      "text": "No existe una tarea con id \"999\""
    }
  ],
  "isError": true
}
```

**6b. `list_tasks` después del error (los datos permanecen sin modificar)**

Parámetros: `{}`

```json
[
  {
    "id": "1",
    "title": "Crear componente Navbar",
    "description": "Implementar la navegación principal",
    "priority": "high",
    "status": "pending"
  },
  {
    "id": "2",
    "title": "Escribir tests de login",
    "description": "Cubrir el flujo de inicio de sesión",
    "priority": "medium",
    "status": "completed"
  },
  {
    "id": "3",
    "title": "Actualizar README",
    "description": "Documentar la instalación",
    "priority": "low",
    "status": "pending"
  }
]
```

### Observaciones

- En la prueba 6, la función `completeTask()` lanza un `Error` descriptivo. El SDK lo convierte automáticamente en una respuesta con `isError: true`, así que no hizo falta escribir un manejador de errores propio (eso se trabaja en el Módulo 3).
- Los identificadores no se repiten porque el contador está fuera de `createTask()`.
- En la prueba 6b la tarea `2` sigue en `completed` y las otras dos en `pending`: el error no alteró nada.
- No se observaron fallas ni comportamientos distintos a los esperados.

## Próximas etapas

- **Módulo 3:** validaciones adicionales con Zod, respuestas de error explícitas y matriz de casos de prueba con entradas válidas e inválidas.
- **Módulo 4:** versión final y documentación completa.
