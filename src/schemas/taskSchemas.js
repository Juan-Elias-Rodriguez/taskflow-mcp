// Esquemas de entrada (Zod v4) de las cuatro herramientas.
// z.strictObject() rechaza propiedades que no forman parte del contrato.
import { z } from "zod";
import { PRIORITIES, STATUSES } from "../data/tasks.js";

// Entero positivo representado como string, sin ceros iniciales (por ejemplo "1", "42").
export const ID_PATTERN = /^[1-9]\d*$/;

export const listTasksSchema = z.strictObject({});

export const createTaskSchema = z.strictObject({
  title: z
    .string({ error: "El título debe ser un texto." })
    .trim()
    .min(1, "El título es obligatorio y no puede estar vacío.")
    .max(100, "El título no puede superar los 100 caracteres."),
  description: z
    .string({ error: "La descripción debe ser un texto." })
    .trim()
    .min(1, "La descripción es obligatoria y no puede estar vacía.")
    .max(500, "La descripción no puede superar los 500 caracteres."),
  priority: z.enum(PRIORITIES, {
    error: "La prioridad debe ser low, medium o high.",
  }),
});

export const filterTasksSchema = z.strictObject({
  status: z.enum(STATUSES, {
    error: "El estado debe ser pending o completed.",
  }),
});

export const completeTaskSchema = z.strictObject({
  id: z
    .string({ error: "El ID debe ser un texto." })
    .regex(ID_PATTERN, "El ID debe ser un entero positivo sin ceros iniciales (por ejemplo \"1\")."),
});
