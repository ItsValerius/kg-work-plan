"use client";

import { useForm } from "@tanstack/react-form";
import { useActionState } from "react";
import { FormErrorAlert, orSaveFailed, SaveButton, TextField } from "@/components/shared/forms";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { type Shift, shiftNameSchema } from "@/domains/shifts/types";
import { fromBerlin, toBerlinInputParts } from "@/lib/datetime";
import { clockTimeSchema, initialFormState } from "@/lib/validation";
import { saveShift } from "@/server/actions/shifts";

const save = orSaveFailed(
  saveShift,
  "Die Schicht konnte nicht gespeichert werden. Bitte versuch es noch einmal.",
);

/**
 * Create or edit a shift. Posts the Berlin day and clock times as shown; the server places an
 * end before the start on the next day (night shifts). See EventForm for why `action`.
 */
export function ShiftForm({
  eventId,
  eventStart,
  eventEnd,
  shift,
}: {
  eventId: string;
  /** New shifts start on the event's first day. */
  eventStart: Date;
  /** Shifts must start on one of the event's days (see startsDuringEvent). */
  eventEnd: Date;
  shift: Shift | null | undefined;
}) {
  const [state, formAction, pending] = useActionState(save, initialFormState);
  const start = toBerlinInputParts(shift?.startTime ?? eventStart);
  const form = useForm({
    defaultValues: {
      name: shift?.name ?? "",
      day: start.day,
      start: shift ? start.time : "18:00",
      end: shift ? toBerlinInputParts(shift.endTime).time : "22:00",
    },
  });

  return (
    <form action={formAction} className="flex flex-col gap-8">
      <FormErrorAlert error={state.error} />
      {shift && <input type="hidden" name="id" value={shift.id} />}
      <input type="hidden" name="eventId" value={eventId} />
      <FieldGroup>
        <form.Field name="name" validators={{ onBlur: shiftNameSchema }}>
          {(field) => (
            <TextField
              field={field}
              label="Schichtname"
              description="Der Name der Schicht."
              placeholder="1. Schicht..."
              required
              maxLength={120}
            />
          )}
        </form.Field>
        <form.Field name="day">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="day">Tag</FieldLabel>
              <DatePicker
                id="day"
                value={fromBerlin(field.state.value)}
                min={eventStart}
                max={eventEnd}
                onChange={(date) => field.handleChange(toBerlinInputParts(date).day)}
              />
              <input type="hidden" name="day" value={field.state.value} />
            </Field>
          )}
        </form.Field>
        <form.Field name="start" validators={{ onBlur: clockTimeSchema }}>
          {(field) => (
            <TextField field={field} label="Beginn" type="time" className="w-36" required />
          )}
        </form.Field>
        <form.Field name="end" validators={{ onBlur: clockTimeSchema }}>
          {(field) => (
            <TextField
              field={field}
              label="Ende"
              description="Endet sie vor dem Beginn, liegt das Ende am nächsten Tag."
              type="time"
              className="w-36"
              required
            />
          )}
        </form.Field>
      </FieldGroup>
      <SaveButton pending={pending} />
    </form>
  );
}
