"use client";

import { useForm } from "@tanstack/react-form";
import { useActionState } from "react";
import { FormErrorAlert, orSaveFailed, SaveButton, TextField } from "@/components/shared/forms";
import { FieldGroup } from "@/components/ui/field";
import { requiredParticipantsSchema, type Task, taskNameSchema } from "@/domains/tasks/types";
import { toBerlinInputParts } from "@/lib/datetime";
import { clockTimeSchema, initialFormState } from "@/lib/validation";
import { saveTask } from "@/server/actions/tasks";

const save = orSaveFailed(
  saveTask,
  "Die Aufgabe konnte nicht gespeichert werden. Bitte versuch es noch einmal.",
);

/**
 * Create or edit a task. The start is posted as a clock time and placed on the shift's day
 * (or the next, at night) by the server. See EventForm for why `action`.
 */
export function TaskForm({
  shiftId,
  eventId,
  shiftStart,
  task,
}: {
  shiftId: string;
  eventId: string;
  shiftStart: Date;
  task: Task | null | undefined;
}) {
  const [state, formAction, pending] = useActionState(save, initialFormState);
  const form = useForm({
    defaultValues: {
      name: task?.name ?? "",
      description: task?.description ?? "",
      start: toBerlinInputParts(task?.startTime ?? shiftStart).time,
      requiredParticipants: String(task?.requiredParticipants ?? 1),
    },
  });

  return (
    <form action={formAction} className="flex flex-col gap-8">
      <FormErrorAlert error={state.error} />
      {task && <input type="hidden" name="id" value={task.id} />}
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="shiftId" value={shiftId} />
      <input type="hidden" name="shiftStart" value={shiftStart.toISOString()} />
      <FieldGroup>
        <form.Field name="name" validators={{ onBlur: taskNameSchema }}>
          {(field) => (
            <TextField
              field={field}
              label="Aufgabenname"
              description="Das ist der Name der Aufgabe."
              placeholder="Spülen..."
              required
              maxLength={120}
            />
          )}
        </form.Field>
        <form.Field name="description">
          {(field) => (
            <TextField
              field={field}
              label="Aufgabenbeschreibung"
              description="Eine kurze Beschreibung der Aufgabe."
              placeholder="Erste Spüle Links..."
              maxLength={2000}
            />
          )}
        </form.Field>
        <form.Field name="start" validators={{ onBlur: clockTimeSchema }}>
          {(field) => (
            <TextField field={field} label="Startzeit" type="time" className="w-36" required />
          )}
        </form.Field>
        <form.Field
          name="requiredParticipants"
          validators={{
            // The schema takes numbers; the input holds the typed text.
            onBlur: ({ value }) =>
              requiredParticipantsSchema.safeParse(value).error?.issues[0]?.message,
          }}
        >
          {(field) => (
            <TextField
              field={field}
              label="Mind. Benötigte Helfer"
              description="Die Mindestens benötigte Anzahl an Helfern."
              type="number"
              inputMode="numeric"
              min={1}
              max={999}
              required
            />
          )}
        </form.Field>
      </FieldGroup>
      <SaveButton pending={pending} />
    </form>
  );
}
