// Registro y ejecucion de las herramientas MCP.
// Los esquemas (inputSchema) los valida el SDK antes de llamar al handler,
// por eso aqui no se repiten las validaciones de Zod.
import { listTasks, createTask, filterTasks, completeTask } from "../data/tasks.js";
import { listTasksSchema, createTaskSchema, filterTasksSchema, completeTaskSchema } from "../schemas/taskSchemas.js";
import { successResponse, handleToolError } from "../utils/responses.js";

export function registerTaskTools(server) {
  server.registerTool(
    "list_tasks",
    {
      description: "Devuelve todas las tareas registradas. Devuelve un array vacio si no hay tareas.",
      inputSchema: listTasksSchema,
    },
    async () => {
      try {
        return successResponse(listTasks());
      } catch (error) {
        return handleToolError(error);
      }
    }
  );

  server.registerTool(
    "create_task",
    {
      description: "Crea una tarea nueva con estado inicial pending. El id se genera automaticamente.",
      inputSchema: createTaskSchema,
    },
    async ({ title, description, priority }) => {
      try {
        return successResponse(createTask({ title, description, priority }));
      } catch (error) {
        return handleToolError(error);
      }
    }
  );

  server.registerTool(
    "filter_tasks",
    {
      description: "Devuelve las tareas que tienen el estado indicado (pending o completed).",
      inputSchema: filterTasksSchema,
    },
    async ({ status }) => {
      try {
        return successResponse(filterTasks(status));
      } catch (error) {
        return handleToolError(error);
      }
    }
  );

  server.registerTool(
    "complete_task",
    {
      description: "Marca como completada la tarea con el id indicado. Solo cambia su estado.",
      inputSchema: completeTaskSchema,
    },
    async ({ id }) => {
      try {
        return successResponse(completeTask(id));
      } catch (error) {
        return handleToolError(error);
      }
    }
  );
}
