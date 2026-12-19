"use server";

import { getAuthenticatedAdminUserId } from "@/lib/auth/utils";
import * as domainActions from "@/domains/shifts/functions";
import { SHIFT_OUTSIDE_EVENT } from "@/domains/shifts/days";
import { shiftFormSchema, shiftSchema } from "@/domains/shifts/types";
import { type ActionResult, firstIssueMessage, formFields, type FormState } from "@/lib/validation";
import { organisationBackLink } from "@/lib/edit-origin";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { WORKPLAN_TAG } from "@/lib/cache-tags";

/** Saves a posted shift (full form or quick-add row); the shift's event id on success. */
async function saveShiftForm(formData: FormData): Promise<{ error: string } | { eventId: string }> {
  let userId: string;
  try {
    userId = await getAuthenticatedAdminUserId();
  } catch {
    return { error: "Nur Organisatoren können Schichten speichern." };
  }
  const form = shiftFormSchema.safeParse(formFields(formData));
  const parsed = form.success ? shiftSchema.safeParse({ ...form.data, createdById: userId }) : form;
  if (!parsed.success) {
    return { error: firstIssueMessage(parsed.error) };
  }

  try {
    await domainActions.createOrUpdateShift(parsed.data, userId);
  } catch (error) {
    if (error instanceof Error && error.message === SHIFT_OUTSIDE_EVENT) {
      return { error: SHIFT_OUTSIDE_EVENT };
    }
    return { error: "Die Schicht konnte nicht gespeichert werden. Bitte versuch es noch einmal." };
  }
  updateTag(WORKPLAN_TAG);
  return { eventId: parsed.data.eventId };
}

/** Adds a shift from the organizer's planning view and stays there. */
export async function quickAddShift(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await saveShiftForm(formData);
  return "error" in result ? { ok: false, error: result.error } : { ok: true };
}

/** Saves the shift form (create or edit), then goes back to planning. */
export async function saveShift(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await saveShiftForm(formData);
  if ("error" in result) return result;
  redirect(organisationBackLink(result.eventId, "planen").href);
}
