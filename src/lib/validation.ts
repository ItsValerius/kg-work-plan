import { z } from "zod";

/**
 * Shared input validation. Server actions are public endpoints, so every one of them
 * parses its arguments with a schema before touching the database.
 */

/** Record ids: generated UUIDs, or readable ids like the demo seed's "demo-…". */
export const idSchema = z.string().trim().min(1).max(64);

export const idListSchema = z.array(idSchema).min(1).max(500);

export const INVALID_INPUT = "Ungültige Eingabe.";

/** Parses or throws a generic error, for actions whose callers expect a throw. */
export function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new Error(INVALID_INPUT);
  }
  return result.data;
}

/** The first readable message of a failed parse, for actions that return errors. */
export function firstIssueMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? INVALID_INPUT;
}

/**
 * What server actions return when the user must see why they failed: production builds
 * replace thrown messages with a generic one, so expected errors are return values
 * (Next.js docs: Getting Started → Error Handling → "Handling expected errors").
 */
export type ActionResult = { ok: true } | { ok: false; error: string };

/** A Berlin calendar day as forms post it ("YYYY-MM-DD"). */
export const berlinDaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Bitte wähle ein Datum.");

/** A clock time as `<input type="time">` posts it ("HH:mm"). */
export const clockTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Bitte gib eine gültige Uhrzeit an.");

/** An empty form field ("" from an optional hidden input) as undefined. */
export const optionalIdSchema = z.preprocess((value) => value || undefined, idSchema.optional());

/**
 * State of a form whose `action` is a server action (useActionState). Success redirects,
 * so only the error is kept. Such forms work before the page hydrates: React replays the
 * submit once it loads, and without JavaScript the browser posts the form itself.
 */
export type FormState = { error: string | null };

export const initialFormState: FormState = { error: null };

/** A form's text fields as a plain object, for parsing with a schema. */
export function formFields(formData: FormData): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const [key, value] of formData) if (typeof value === "string") fields[key] = value;
  return fields;
}
