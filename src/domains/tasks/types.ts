import { tasks } from "@/db/schema";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { clockTimeSchema, idSchema, optionalIdSchema } from "@/lib/validation";
import { berlinTimeFrom } from "@/lib/datetime";

export type Task = typeof tasks.$inferSelect;

export const taskNameSchema = z
  .string()
  .trim()
  .min(1, "Bitte gib der Aufgabe einen Namen.")
  .max(120, "Der Name ist zu lang (höchstens 120 Zeichen).");
export const requiredParticipantsSchema = z.coerce
  .number<number>()
  .int("Bitte gib eine ganze Zahl an.")
  .min(1, "Es muss mindestens eine Person gebraucht werden.")
  .max(999, "Höchstens 999 Personen.");

export const taskSchema = createInsertSchema(tasks).extend({
  name: taskNameSchema,
  description: z
    .string()
    .trim()
    .max(2000, "Die Beschreibung ist zu lang (höchstens 2000 Zeichen)."),
  requiredParticipants: requiredParticipantsSchema,
  // Typed input is Date (what the form holds); JSON strings from the API
  // are still converted at runtime.
  startTime: z.preprocess<Date, z.ZodDate, Date>(
    (arg) => (typeof arg === "string" ? new Date(arg) : arg),
    z.date(),
  ),
});

export type TaskInput = z.infer<typeof taskSchema>;

/**
 * What the task form posts: a clock time, placed on the shift's day (or the next, at night).
 * eventId only picks where to go after saving. Checked by taskSchema afterwards.
 */
export const taskFormSchema = z
  .object({
    id: optionalIdSchema,
    eventId: idSchema,
    shiftId: idSchema,
    shiftStart: z.coerce.date<Date>(),
    name: z.string(),
    // The quick-add row has no description field.
    description: z.string().default(""),
    start: clockTimeSchema,
    requiredParticipants: z.string(),
  })
  .transform(({ start, shiftStart, ...task }) => ({
    ...task,
    startTime: berlinTimeFrom(shiftStart, start),
  }));
