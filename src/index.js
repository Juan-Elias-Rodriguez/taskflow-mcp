// TaskFlow MCP - Preentrega 1: inicializacion y conexion del servidor (SDK oficial v2).
// stdout queda reservado para los mensajes del protocolo MCP (JSON-RPC sobre stdio):
// todo mensaje de diagnostico va por console.error().
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";

const SERVER_NAME = "taskflow-mcp";
const SERVER_VERSION = "1.0.0";

// Fabrica del servidor: serveStdio() la invoca para crear la instancia de la conexion.
function createServer() {
  return new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { capabilities: { tools: {} } }
  );
}

try {
  serveStdio(createServer, {
    // Errores fuera de banda del transporte: solo se reportan, nunca van por stdout.
    onerror: (error) => console.error(`[${SERVER_NAME}] error de transporte:`, error.message),
  });
  console.error(`[${SERVER_NAME}] v${SERVER_VERSION} iniciado, escuchando por stdio`);
} catch (error) {
  console.error(`[${SERVER_NAME}] error de inicializacion:`, error.message);
  process.exit(1);
}
