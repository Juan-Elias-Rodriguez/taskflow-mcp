// Almacenamiento en memoria y logica de gestion de tareas.
// Un unico array compartido por todas las herramientas: las tareas se pierden
// cuando el proceso del servidor finaliza (comportamiento esperado en este proyecto).

import { TaskNotFoundError } from "../utils/errors.js";

export const PRIORITIES = ["low", "medium", "high"];
export const STATUSES = ["pending", "completed"];

const tasks = [];

// El contador vive fuera de createTask() para que cada identificador sea unico.
let nextId = 1;

/** Devuelve todas las tareas almacenadas (copia, para no exponer el array interno). */
export function listTasks() {
  return [...tasks];
}

/** Crea una tarea con id automatico y estado inicial "pending". */
export function createTask({ title, description, priority }) {
  const task = {
    id: String(nextId++),
    title,
    description,
    priority,
    status: "pending",
  };
  tasks.push(task);
  return task;
}

/** Devuelve las tareas cuyo estado coincide con el solicitado. */
export function filterTasks(status) {
  return tasks.filter((task) => task.status === status);
}

/** Marca una tarea como completada. Solo modifica "status". */
export function completeTask(id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) {
    throw new TaskNotFoundError(id);
  }
  task.status = "completed";
  return task;
}
