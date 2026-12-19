import { users } from "@/db/schema";
import { z } from "zod";

export type User = typeof users.$inferSelect;

/** The profile form: only the name. The user comes from the session, never the form. */
export const userUpdateSchema = z.object({
  // Empty is allowed: helpers who don't want their name shown stay "Ohne Namen".
  name: z.string().trim().max(100, "Der Name ist zu lang (höchstens 100 Zeichen)."),
});
