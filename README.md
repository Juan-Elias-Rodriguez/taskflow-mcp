# TaskFlow MCP

Servidor MCP (Model Context Protocol) local, pensado para gestionar tareas de proyectos de software mediante herramientas compatibles con MCP.

**Estado actual: Preentrega 1 (inicialización y conexión).** El servidor se inicializa, se conecta por stdio y responde correctamente a un cliente MCP. Todavía **no** tiene herramientas de gestión de tareas: eso se implementa en el Módulo 2.

## Tecnologías utilizadas

- Node.js (probado con v22) con ECMAScript Modules (`"type": "module"`)
- SDK oficial de MCP v2: `@modelcontextprotocol/server` 2.6.0 (`McpServer` + `serveStdio()`)
- Zod v4: `zod` 4.6.7 (instalado para las próximas etapas, todavía no se usa para validar)
- MCP Inspector (`@modelcontextprotocol/inspector`) para verificar la conexión

## Instalación

```bash
git clone https://github.com/Juan-Elias-Rodriguez/taskflow-mcp.git
cd taskflow-mcp
npm install
```

Las dependencias se instalan de forma reproducible con `package.json` y `package-lock.json`. La carpeta `node_modules` no se sube al repositorio.

## Ejecución

```bash
npm start
```

El servidor queda esperando mensajes MCP por stdio. Por eso, en una terminal sola solo se ve el mensaje de diagnóstico:

```
[taskflow-mcp] v1.0.0 iniciado, escuchando por stdio
```

Ese mensaje sale por `stderr` (`console.error()`). `stdout` queda reservado para los mensajes JSON-RPC del protocolo, por eso el código nunca usa `console.log()`.

## Conexión con MCP Inspector

```bash
npx @modelcontextprotocol/inspector node src/index.js
```

Abre la interfaz web del Inspector. Ahí hay que elegir el transporte **STDIO** y presionar *Connect*. Para una comprobación sin interfaz, el mismo Inspector tiene modo CLI:

```bash
npx @modelcontextprotocol/inspector --cli node src/index.js --method tools/list
```

## Estructura

```
src/index.js        servidor MCP (McpServer + serveStdio)
package.json        ESM, dependencias y script start
package-lock.json   versiones exactas de las dependencias
.gitignore          excluye node_modules y archivos con datos privados
README.md           esta documentación
```

## Decisiones de diseño

- **Identificación:** nombre `taskflow-mcp`, versión `1.0.0`, definidos en una sola constante.
- **Transporte:** `serveStdio()` del SDK v2 recibe una función que crea el `McpServer`, tal como indica la documentación del SDK.
- **Capacidad `tools`:** se declara desde ahora para que, al agregar las herramientas en el Módulo 2, no cambie la configuración inicial.
- **Errores:** si la inicialización falla se escribe el motivo por `stderr` y el proceso termina con código 1. Los errores de transporte se reportan con `onerror`, también por `stderr`.
- **Alcance:** sin base de datos, sin HTTP, sin autenticación ni claves. Todo funciona en local.

## Verificación con MCP Inspector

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

### Listado de herramientas (`tools/list`)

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

La lista vacía es lo esperado en esta etapa: las herramientas `list_tasks`, `create_task`, `filter_tasks` y `complete_task` se agregan en el Módulo 2.

### Separación de canales

El mensaje `[taskflow-mcp] v1.0.0 iniciado...` aparece por `stderr` y las respuestas JSON-RPC por `stdout`. Se comprobó que ambos canales no se mezclan, ya que el Inspector pudo interpretar todas las respuestas sin errores de formato.

### Problemas encontrados

Ninguno durante la comprobación. Lo que tuve en cuenta al armar el proyecto:

- El SDK v2 se importa desde dos rutas: `McpServer` desde `@modelcontextprotocol/server` y `serveStdio` desde `@modelcontextprotocol/server/stdio`.
- `serveStdio()` espera una función que cree el servidor, no la instancia ya creada.

## Próximas etapas

- **Módulo 2:** herramientas `list_tasks`, `create_task`, `filter_tasks` y `complete_task`, con las tareas guardadas en memoria.
- **Módulo 3:** validación con Zod, errores descriptivos y matriz de casos de prueba con el Inspector.
- **Módulo 4:** versión final y documentación completa.
