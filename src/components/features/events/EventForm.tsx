"use client";

import { useForm } from "@tanstack/react-form";
import { useActionState } from "react";
import { FormErrorAlert, orSaveFailed, SaveButton, TextField } from "@/components/shared/forms";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import type { Event } from "@/domains/events/types";
import { eventNameSchema } from "@/domains/events/types";
import {
  addDays,
  berlinDaysBetween,
  berlinToday,
  fromBerlin,
  toBerlinInputParts,
} from "@/lib/datetime";
import { initialFormState } from "@/lib/validation";
import { saveEvent } from "@/server/actions/events";

const save = orSaveFailed(
  saveEvent,
  "Die Veranstaltung konnte nicht gespeichert werden. Bitte versuch es noch einmal.",
);

/**
 * Create or edit an event. The form's `action` calls the server action, so a submit before
 * hydration is replayed once React loads instead of reloading the page. Days are posted as
 * Berlin "YYYY-MM-DD"; the date pickers write them into hidden inputs.
 */
export function EventForm({ event }: { event: Event | null | undefined }) {
  const [state, formAction, pending] = useActionState(save, initialFormState);
  const today = berlinToday();
  const form = useForm({
    defaultValues: {
      name: event?.name ?? "",
      description: event?.description ?? "",
      startDay: event ? toBerlinInputParts(event.startDate).day : today,
      endDay: event ? toBerlinInputParts(event.endDate).day : today,
    },
  });

  return (
    <form action={formAction} className="flex flex-col gap-8">
      <FormErrorAlert error={state.error} />
      {event && <input type="hidden" name="id" value={event.id} />}
      <FieldGroup>
        <form.Field name="name" validators={{ onBlur: eventNameSchema }}>
          {(field) => (
            <TextField
              field={field}
              label="Veranstaltungsname"
              description="Das ist der Name der Veranstaltung"
              placeholder="Biwak..."
              required
              maxLength={120}
            />
          )}
        </form.Field>
        <form.Field name="description">
          {(field) => (
            <TextField
              field={field}
              label="Beschreibung"
              description="Das ist eine kurze Beschreibung der Veranstaltung."
              placeholder="Aufbau..."
              maxLength={2000}
            />
          )}
        </form.Field>
        <form.Field name="startDay">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="startDay">Startdatum</FieldLabel>
              <DatePicker
                id="startDay"
                value={fromBerlin(field.state.value)}
                min={new Date()}
                onChange={(date) => {
                  const day = toBerlinInputParts(date).day;
                  // A moved start takes the end along, so the event keeps its length.
                  const days = berlinDaysBetween(fromBerlin(field.state.value), date);
                  form.setFieldValue("endDay", (end) => addDays(end, days));
                  field.handleChange(day);
                }}
              />
              <input type="hidden" name="startDay" value={field.state.value} />
              <FieldDescription>Das Startdatum der Veranstaltung.</FieldDescription>
            </Field>
          )}
        </form.Field>
        <form.Subscribe selector={(s) => s.values.startDay}>
          {(startDay) => (
            <form.Field name="endDay">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor="endDay">Enddatum</FieldLabel>
                  <DatePicker
                    id="endDay"
                    value={fromBerlin(field.state.value)}
                    min={fromBerlin(startDay)}
                    onChange={(date) => field.handleChange(toBerlinInputParts(date).day)}
                  />
                  <input type="hidden" name="endDay" value={field.state.value} />
                  <FieldDescription>Das Enddatum der Veranstaltung.</FieldDescription>
                </Field>
              )}
            </form.Field>
          )}
        </form.Subscribe>
      </FieldGroup>
      <SaveButton pending={pending} />
    </form>
  );
}
