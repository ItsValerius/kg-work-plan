"use client";

import { useForm } from "@tanstack/react-form";
import { fromBerlin } from "@/lib/datetime";
import { cn } from "cn";
import { QuickError, QuickInput } from "./QuickInput";
import type { ActionResult } from "@/lib/validation";
import { Button, buttonVariants } from "@/components/ui/button";
import { quickAddTask } from "@/server/actions/tasks";
import { Loader2, Plus } from "lucide-react";
import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import { toast } from "sonner";

interface QuickAddTaskProps {
  eventId: string;
  shiftId: string;
  /** Shift start as "YYYY-MM-DD" and "HH:mm" in Berlin time, the default for a new task. */
  shiftDay: string;
  shiftStart: string;
}

const SAVE_FAILED = "Die Aufgabe konnte nicht gespeichert werden. Bitte versuch es noch einmal.";

/**
 * Organizer-only row at the end of a shift: name, start and headcount in one line,
 * so a whole shift can be filled with tasks without leaving the work plan.
 */
export function QuickAddTask({ eventId, shiftId, shiftDay, shiftStart }: QuickAddTaskProps) {
  const [isOpen, setIsOpen] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const form = useForm({
    defaultValues: { name: "", start: shiftStart, requiredParticipants: "2" },
  });
  // Calls the server action (see EventForm), adds the toast, keeps a failed request's message
  // and gets the row ready for the next task.
  const [state, formAction, pending] = useActionState(
    async (prev: ActionResult | null, formData: FormData) => {
      const result = await quickAddTask(prev, formData).catch((): ActionResult => ({
        ok: false,
        error: SAVE_FAILED,
      }));
      if (result.ok) {
        toast.success(`Aufgabe „${String(formData.get("name")).trim()}“ angelegt.`);
        form.reset();
        nameRef.current?.focus();
      }
      return result;
    },
    null,
  );

  if (!isOpen) {
    return (
      <div className="flex flex-wrap gap-2.5">
        <Button variant="outline" size="sm" onClick={() => setIsOpen(true)}>
          <Plus aria-hidden="true" />
          Aufgabe hinzufügen
        </Button>
        <Link
          href={`/organisation/veranstaltungen/${eventId}/schichten/${shiftId}/aufgaben/neu`}
          className={cn(
            buttonVariants({ variant: "link", size: "sm" }),
            "px-2 text-muted-foreground",
          )}
        >
          mit Beschreibung …
        </Link>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="grid animate-reveal gap-3 rounded-lg bg-muted p-4 sm:grid-cols-[1fr_136px_110px_auto] sm:items-end"
    >
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="shiftId" value={shiftId} />
      <input
        type="hidden"
        name="shiftStart"
        value={fromBerlin(shiftDay, shiftStart).toISOString()}
      />
      <form.Field name="name">
        {(field) => (
          <QuickInput
            ref={nameRef}
            field={field}
            id={`${id}-name`}
            label="Neue Aufgabe"
            placeholder="z. B. Garderobe"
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
      <form.Field name="requiredParticipants">
        {(field) => (
          <QuickInput
            field={field}
            id={`${id}-count`}
            label="Helfer"
            type="number"
            min={1}
            max={99}
            tabular
          />
        )}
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
          Fertig
        </Button>
      </div>
      <QuickError error={state?.ok === false ? state.error : null} />
    </form>
  );
}
