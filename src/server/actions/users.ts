"use server";

import { getAuthenticatedUserId } from "@/lib/auth/utils";
import * as domainActions from "@/domains/users/functions";
import { SHIFT_OVER } from "@/domains/participants/functions";
import { type ActionResult, firstIssueMessage, idSchema } from "@/lib/validation";
import { userUpdateSchema } from "@/domains/users/types";
import { updateTag } from "next/cache";
import { WORKPLAN_TAG } from "@/lib/cache-tags";

/** A helper signs themselves off a task. */
export async function removeUserFromTask(taskId: string): Promise<ActionResult> {
  let userId: string;
  try {
    userId = await getAuthenticatedUserId();
  } catch {
    return { ok: false, error: "Bitte melde dich zuerst an." };
  }
  const parsed = idSchema.safeParse(taskId);
  if (!parsed.success) {
    return { ok: false, error: "Diese Aufgabe gibt es nicht." };
  }

  try {
    await domainActions.removeUserFromTask(parsed.data, userId);
  } catch (error) {
    if (error instanceof Error && error.message === SHIFT_OVER) {
      return { ok: false, error: `${SHIFT_OVER} Wende dich an die Organisation.` };
    }
    return { ok: false, error: "Das Austragen hat nicht geklappt. Bitte versuche es noch einmal." };
  }

  updateTag(WORKPLAN_TAG);
  return { ok: true };
}

/**
 * Saves the visitor's own display name; an empty name hides it ("Ohne Namen").
 * Takes the form's FormData (useActionState), so it also works before the page hydrates.
 */
export async function updateProfile(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  let userId: string;
  try {
    userId = await getAuthenticatedUserId();
  } catch {
    return { ok: false, error: "Bitte melde dich zuerst an." };
  }
  const name = formData.get("name");
  if (name === null) {
    // The field was still loading when the form was sent.
    return { ok: false, error: "Bitte warte kurz, bis dein Name geladen ist." };
  }
  const parsed = userUpdateSchema.safeParse({ name });
  if (!parsed.success) {
    return { ok: false, error: firstIssueMessage(parsed.error) };
  }

  try {
    await domainActions.updateUserProfile(userId, parsed.data.name);
  } catch {
    return {
      ok: false,
      error: "Dein Profil konnte nicht gespeichert werden. Bitte versuch es noch einmal.",
    };
  }
  updateTag(WORKPLAN_TAG);
  return { ok: true };
}
