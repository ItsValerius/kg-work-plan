"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { isInvalid, TextField } from "@/components/shared/forms";
import { DatePicker } from "@/components/ui/date-picker";
import {
  berlinDaysBetween,
  fromBerlin,
  moveByBerlinDays,
  toBerlinInputParts,
} from "@/lib/datetime";
import { Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";
import { duplicateEvent } from "@/server/actions/events";
import { eventNameSchema } from "@/domains/events/types";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

const duplicateSchema = z
  .object({
    name: eventNameSchema,
    startDate: z.date({
      error: (issue) =>
        issue.input === undefined ? "Startdatum ist erforderlich" : "Ungültiges Startdatum",
    }),
    endDate: z.date({
      error: (issue) =>
        issue.input === undefined ? "Enddatum ist erforderlich" : "Ungültiges Enddatum",
    }),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "Enddatum muss nach dem Startdatum liegen",
    path: ["endDate"],
  });

export function DuplicateEventDialog({
  eventId,
  defaultName,
  defaultStartDate,
  defaultEndDate,
  trigger,
}: {
  eventId: string;
  defaultName: string;
  defaultStartDate: Date;
  defaultEndDate: Date;
  trigger: React.ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  // Same calendar day next year (29 Feb becomes 1 Mar), at the same Berlin time.
  const defaultDates = useMemo(() => {
    const nextYear = (date: Date) => {
      const { day, time } = toBerlinInputParts(date);
      const [year, month, dayOfMonth] = day.split("-").map(Number);
      const shifted = new Date(Date.UTC(year + 1, month - 1, dayOfMonth))
        .toISOString()
        .slice(0, 10);
      return fromBerlin(shifted, time);
    };
    return { startDate: nextYear(defaultStartDate), endDate: nextYear(defaultEndDate) };
  }, [defaultStartDate, defaultEndDate]);

  const form = useForm({
    defaultValues: { name: defaultName, ...defaultDates },
    validators: { onSubmit: duplicateSchema },
    onSubmit: async ({ value }) => {
      const result = await duplicateEvent(
        eventId,
        value.name,
        value.startDate,
        value.endDate,
      ).catch(() => ({ ok: false as const, error: "Fehler beim Duplizieren der Veranstaltung" }));
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Veranstaltung wurde erfolgreich dupliziert");
      setOpen(false);
      // Open the copy, which usually needs adjusting next.
      router.push(`/organisation?event=${result.id}&ansicht=planen`);
    },
  });

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Veranstaltung duplizieren</DialogTitle>
          <DialogDescription>
            Gib den Namen und die Daten für die neue Veranstaltung ein.
          </DialogDescription>
        </DialogHeader>
        {/* Opens only after a click, so the page has hydrated: a client submit is enough. */}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            <form.Field name="name">
              {(field) => (
                <TextField
                  field={field}
                  label="Veranstaltungsname"
                  description="Der Name der neuen Veranstaltung."
                  placeholder="Biwak..."
                />
              )}
            </form.Field>
            <form.Field name="startDate">
              {(field) => (
                <Field data-invalid={isInvalid(field) || undefined}>
                  <FieldLabel htmlFor="duplicate-start">Startdatum</FieldLabel>
                  <DatePicker
                    id="duplicate-start"
                    value={field.state.value}
                    onChange={(date) => {
                      // A moved start takes the end along, so the event keeps its length.
                      const days = berlinDaysBetween(field.state.value, date);
                      form.setFieldValue("endDate", (end) => moveByBerlinDays(end, days));
                      field.handleChange(date);
                    }}
                  />
                  <FieldDescription>Das Startdatum der neuen Veranstaltung.</FieldDescription>
                  {isInvalid(field) && <FieldError errors={field.state.meta.errors} />}
                </Field>
              )}
            </form.Field>
            <form.Subscribe selector={(state) => state.values.startDate}>
              {(startDate) => (
                <form.Field name="endDate">
                  {(field) => (
                    <Field data-invalid={isInvalid(field) || undefined}>
                      <FieldLabel htmlFor="duplicate-end">Enddatum</FieldLabel>
                      <DatePicker
                        id="duplicate-end"
                        value={field.state.value}
                        min={startDate}
                        onChange={field.handleChange}
                      />
                      <FieldDescription>Das Enddatum der neuen Veranstaltung.</FieldDescription>
                      {isInvalid(field) && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  )}
                </form.Field>
              )}
            </form.Subscribe>
          </FieldGroup>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(loading) => (
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  disabled={loading}
                >
                  Abbrechen
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      Wird dupliziert …
                    </>
                  ) : (
                    "Duplizieren"
                  )}
                </Button>
              </DialogFooter>
            )}
          </form.Subscribe>
        </form>
      </DialogContent>
    </Dialog>
  );
}
