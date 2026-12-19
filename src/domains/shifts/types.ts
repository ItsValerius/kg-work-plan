import { shifts } from "@/db/schema";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { berlinDaySchema, clockTimeSchema, idSchema, optionalIdSchema } from "@/lib/validation";
import { berlinTimeFrom, fromBerlin } from "@/lib/datetime";

export type Shift = typeof shifts.$inferSelect;

export const shiftNameSchema = z
  .string()
  .trim()
  .min(1, "Bitte gib der Schicht einen Namen.")
  .max(120, "Der Name ist zu lang (höchstens 120 Zeichen).");
const endsAfterStart = (shift: { startTime: Date; endTime: Date }) =>
  shift.endTime > shift.startTime;
const END_AFTER_START = { message: "Das Ende muss nach dem Beginn liegen.", path: ["endTime"] };

export const shiftSchema = createInsertSchema(shifts)
  .extend({
    name: shiftNameSchema,
    startTime: z.coerce.date<Date>(),
    endTime: z.coerce.date<Date>(),
  })
  .refine(endsAfterStart, END_AFTER_START);

export type ShiftInput = z.infer<typeof shiftSchema>;

/**
 * What the shift form posts: a Berlin day and clock times, as the organizer sees them. An end
 * before the start lies on the next day (night shifts). Checked by shiftSchema afterwards.
 */
export const shiftFormSchema = z
  .object({
    id: optionalIdSchema,
    eventId: idSchema,
    name: z.string(),
    day: berlinDaySchema,
    start: clockTimeSchema,
    end: clockTimeSchema,
  })
  .transform(({ day, start, end, ...shift }) => {
    const startTime = fromBerlin(day, start);
    return { ...shift, startTime, endTime: berlinTimeFrom(startTime, end) };
  });
