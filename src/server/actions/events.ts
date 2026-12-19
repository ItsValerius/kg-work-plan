"use server";

import { getAuthenticatedAdminUserId } from "@/lib/auth/utils";
import * as domainActions from "@/domains/events/functions";
import { duplicateEventSchema, eventFormSchema, eventSchema } from "@/domains/events/types";
import {
  firstIssueMessage,
  formFields,
  type FormState,
  idSchema,
  parseOrThrow,
} from "@/lib/validation";
import { organisationBackLink } from "@/lib/edit-origin";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { WORKPLAN_TAG } from "@/lib/cache-tags";
import { SHIFTS_OUTSIDE_EVENT } from "@/domains/shifts/days";

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

/** Saves the event form (create or edit), then goes back to Organisation. */
export async function saveEvent(_prev: FormState, formData: FormData): Promise<FormState> {
  let userId: string;
  try {
    userId = await getAuthenticatedAdminUserId();
  } catch {
    return { error: "Nur Organisatoren können Veranstaltungen speichern." };
  }
  const form = eventFormSchema.safeParse(formFields(formData));
  const parsed = form.success ? eventSchema.safeParse({ ...form.data, createdById: userId }) : form;
  if (!parsed.success) {
    return { error: firstIssueMessage(parsed.error) };
  }

  let id: string;
  try {
    id = (await domainActions.createOrUpdateEvent(parsed.data, userId)).id;
  } catch (error) {
    if (error instanceof Error && error.message === SHIFTS_OUTSIDE_EVENT) {
      return { error: SHIFTS_OUTSIDE_EVENT };
    }
    return {
      error: "Die Veranstaltung konnte nicht gespeichert werden. Bitte versuch es noch einmal.",
    };
  }
  updateTag(WORKPLAN_TAG);
  // New events continue straight into planning shifts and tasks.
  redirect(organisationBackLink(id, parsed.data.id ? "luecken" : "planen").href);
}

export async function deleteEvent(eventId: string) {
  const userId = await getAuthenticatedAdminUserId();
  await domainActions.deleteEvent(parseOrThrow(idSchema, eventId), userId);
  updateTag(WORKPLAN_TAG);
}

/** Copies an event with its shifts and tasks. */
export async function duplicateEvent(
  eventId: string,
  name: string,
  startDate: Date,
  endDate: Date,
): Promise<SaveResult> {
  let userId: string;
  try {
    userId = await getAuthenticatedAdminUserId();
  } catch {
    return { ok: false, error: "Nur Organisatoren können Veranstaltungen kopieren." };
  }
  const parsed = duplicateEventSchema.safeParse({ eventId, name, startDate, endDate });
  if (!parsed.success) {
    return { ok: false, error: firstIssueMessage(parsed.error) };
  }
  const input = parsed.data;

  let id: string;
  try {
    id = await domainActions.duplicateEvent(
      input.eventId,
      input.name,
      input.startDate,
      input.endDate,
      userId,
    );
  } catch (error) {
    if (error instanceof Error && error.message === SHIFTS_OUTSIDE_EVENT) {
      return { ok: false, error: SHIFTS_OUTSIDE_EVENT };
    }
    return { ok: false, error: "Fehler beim Duplizieren der Veranstaltung" };
  }
  updateTag(WORKPLAN_TAG);
  return { ok: true, id };
}

export async function deleteTask(taskId: string) {
  const userId = await getAuthenticatedAdminUserId();
  await domainActions.deleteTask(parseOrThrow(idSchema, taskId), userId);
  updateTag(WORKPLAN_TAG);
}

export async function deleteShift(shiftId: string) {
  const userId = await getAuthenticatedAdminUserId();
  await domainActions.deleteShift(parseOrThrow(idSchema, shiftId), userId);
  updateTag(WORKPLAN_TAG);
}
