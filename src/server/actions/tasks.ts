"use server";

import { getAuthenticatedAdminUserId } from "@/lib/auth/utils";
import * as domainActions from "@/domains/tasks/functions";
import { taskFormSchema, taskSchema } from "@/domains/tasks/types";
import { type ActionResult, firstIssueMessage, formFields, type FormState } from "@/lib/validation";
import { organisationBackLink } from "@/lib/edit-origin";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { WORKPLAN_TAG } from "@/lib/cache-tags";

/** Saves a posted task (full form or quick-add row); the task's event id on success. */
async function saveTaskForm(formData: FormData): Promise<{ error: string } | { eventId: string }> {
  let userId: string;
  try {
    userId = await getAuthenticatedAdminUserId();
  } catch {
    return { error: "Nur Organisatoren können Aufgaben speichern." };
  }
  const form = taskFormSchema.safeParse(formFields(formData));
  if (!form.success) {
    return { error: firstIssueMessage(form.error) };
  }
  const parsed = taskSchema.safeParse({ ...form.data, createdById: userId });
  if (!parsed.success) {
    return { error: firstIssueMessage(parsed.error) };
  }

  try {
    await domainActions.createOrUpdateTask(parsed.data, userId);
  } catch {
    return { error: "Die Aufgabe konnte nicht gespeichert werden. Bitte versuch es noch einmal." };
  }
  updateTag(WORKPLAN_TAG);
  return { eventId: form.data.eventId };
}

/** Adds a task straight from the event's work plan and stays there. */
export async function quickAddTask(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const result = await saveTaskForm(formData);
  return "error" in result ? { ok: false, error: result.error } : { ok: true };
}

/** Saves the task form (create or edit), then goes back to planning. */
export async function saveTask(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await saveTaskForm(formData);
  if ("error" in result) return result;
  redirect(organisationBackLink(result.eventId, "planen").href);
}
