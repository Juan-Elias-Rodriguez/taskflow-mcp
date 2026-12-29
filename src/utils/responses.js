// Construccion centralizada de respuestas MCP y gestion de excepciones.
import { TaskNotFoundError } from "./errors.js";

/** Respuesta exitosa: el resultado se serializa como JSON dentro de un contenido de texto. */
export function successResponse(data) {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    isError: false,
  };
}

/** Respuesta de error generada explicitamente por una herramienta. */
export function errorResponse(message) {
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}

/**
 * Identifica la excepcion y devuelve un mensaje adecuado.
 * - Errores esperados (TaskNotFoundError): mensaje descriptivo para el cliente.
 * - Errores inesperados: mensaje generico; el detalle solo va a stderr.
 */
export function handleToolError(error) {
  if (error instanceof TaskNotFoundError) {
    return errorResponse(error.message);
  }
  console.error("[taskflow-mcp] error inesperado:", error);
  return errorResponse("Ocurrió un error interno al procesar la solicitud.");
}
