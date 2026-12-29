// Registro de las herramientas MCP y conexion con la logica de datos.
import { z } from "zod";
import { PRIORITIES, STATUSES, listTasks, createTask, filterTasks, completeTask } from "../data/tasks.js";

// Respuesta compatible con MCP: contenido de tipo texto con el JSON de la tarea/lista.
function asContent(data) {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

export function registerTaskTools(server) {
  server.registerTool(
    "list_tasks",
    {
      description: "Devuelve todas las tareas registradas. Devuelve un array vacio si no hay tareas.",
      inputSchema: z.object({}),
    },
    async () => asContent(listTasks())
  );

  server.registerTool(
    "create_task",
    {
      description: "Crea una tarea nueva con estado inicial pending. El id se genera automaticamente.",
      inputSchema: z.object({
        title: z.string().describe("Titulo de la tarea"),
        description: z.string().describe("Descripcion de la tarea"),
        priority: z.enum(PRIORITIES).describe("Prioridad: low, medium o high"),
      }),
    },
    async ({ title, description, priority }) => asContent(createTask({ title, description, priority }))
  );

  server.registerTool(
    "filter_tasks",
    {
      description: "Devuelve las tareas que tienen el estado indicado (pending o completed).",
      inputSchema: z.object({
        status: z.enum(STATUSES).describe("Estado a consultar: pending o completed"),
      }),
    },
    async ({ status }) => asContent(filterTasks(status))
  );

  server.registerTool(
    "complete_task",
    {
      description: "Marca como completada la tarea con el id indicado. Solo cambia su estado.",
      inputSchema: z.object({
        id: z.string().describe("Identificador de la tarea"),
      }),
    },
    async ({ id }) => asContent(completeTask(id))
  );
}
