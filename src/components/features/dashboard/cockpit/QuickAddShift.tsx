"use client";

import { useForm } from "@tanstack/react-form";
import { cn } from "cn";
import { QuickError, QuickInput } from "./QuickInput";
import type { ActionResult } from "@/lib/validation";
import { Button, buttonVariants } from "@/components/ui/button";
import { quickAddShift } from "@/server/actions/shifts";
import { Loader2, Plus } from "lucide-react";
import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { toast } from "sonner";

interface QuickAddShiftProps {
  eventId: string;
  /** The event's day ("YYYY-MM-DD", Berlin) and a suggested start ("HH:mm"). */
  eventDay: string;
  suggestedStart: string;
  /** Opens straight away when the event has no shifts yet. */
  startOpen?: boolean;
}

function addHours(time: string, hours: number) {
  const [h, m] = time.split(":").map(Number);
  return `${String(Math.min(23, h + hours)).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const SAVE_FAILED = "Die Schicht konnte nicht gespeichert werden. Bitte versuch es noch einmal.";

/** Inline row for adding a shift: name, start and end on the event's day. */
export function QuickAddShift({
  eventId,
  eventDay,
  suggestedStart,
  startOpen = false,
}: QuickAddShiftProps) {
  const [isOpen, setIsOpen] = useState(startOpen);
  const id = useId();
  const form = useForm({
    defaultValues: { name: "", start: suggestedStart, end: addHours(suggestedStart, 3) },
  });
  // Calls the server action (see EventForm), adds the toast and keeps a failed request's
  // message in the row.
  const [state, formAction, pending] = useActionState(
    async (prev: ActionResult | null, formData: FormData) => {
      const result = await quickAddShift(prev, formData).catch((): ActionResult => ({
        ok: false,
        error: SAVE_FAILED,
      }));
      if (result.ok) {
        toast.success(`Schicht „${String(formData.get("name")).trim()}“ angelegt.`);
        form.reset();
        setIsOpen(false);
      }
      return result;
    },
    null,
  );

  if (!isOpen) {
    return (
      <div className="flex flex-wrap gap-2.5">
        <Button variant="outline" onClick={() => setIsOpen(true)}>
          <Plus aria-hidden="true" />
          Schicht hinzufügen
        </Button>
        <Link
          href={`/organisation/veranstaltungen/${eventId}/schichten/neu`}
          className={cn(buttonVariants({ variant: "link" }), "px-2 text-muted-foreground")}
        >
          an einem anderen Tag …
        </Link>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="grid animate-reveal gap-3 rounded-lg border-[1.5px] border-primary bg-surface-open p-4 sm:grid-cols-[1fr_136px_136px_auto] sm:items-end"
    >
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="day" value={eventDay} />
      <form.Field name="name">
        {(field) => (
          <QuickInput
            field={field}
            id={`${id}-name`}
            label="Neue Schicht"
            placeholder="z. B. Aufbau"
            maxLength={120}
            autoFocus
          />
        )}
      </form.Field>
      <form.Field name="start">
        {(field) => (
          <QuickInput field={field} id={`${id}-start`} label="Beginn" type="time" tabular />
        )}
      </form.Field>
      <form.Field name="end">
        {(field) => <QuickInput field={field} id={`${id}-end`} label="Ende" type="time" tabular />}
      </form.Field>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Plus aria-hidden="true" />
          )}
          {pending ? "Wird angelegt …" : "Anlegen"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setIsOpen(false)} disabled={pending}>
          Abbrechen
        </Button>
      </div>
      <QuickError error={state?.ok === false ? state.error : null} />
    </form>
  );
}
