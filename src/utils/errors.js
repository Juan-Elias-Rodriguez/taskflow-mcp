// Errores personalizados del dominio.

/** Se lanza cuando se pide completar una tarea que no existe en el almacenamiento. */
export class TaskNotFoundError extends Error {
  constructor(id) {
    super(`No existe una tarea con el ID ${id}.`);
    this.name = "TaskNotFoundError";
    this.taskId = id;
  }
}
