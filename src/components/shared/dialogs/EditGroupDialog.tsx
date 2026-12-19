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
import { FormErrorAlert, isInvalid, TextField } from "@/components/shared/forms";
import { Input } from "@/components/ui/input";
import { Loader2, Pencil } from "lucide-react";
import { useForm } from "@tanstack/react-form";
import { toast } from "sonner";
import { updateGroup } from "@/server/actions/participants";
import { groupNameSchema, groupSizeSchema } from "@/domains/participants/types";
import { z } from "zod";
import { useState } from "react";

const formSchema = z.object({ groupName: groupNameSchema, groupSize: groupSizeSchema });

export function EditGroupDialog({
  participantId,
  currentGroupName,
  currentGroupSize,
  trigger,
}: {
  participantId: string;
  currentGroupName: string | null;
  currentGroupSize: number;
  trigger?: React.ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm({
    defaultValues: { groupName: currentGroupName || "", groupSize: currentGroupSize },
    validators: { onSubmit: formSchema },
    onSubmit: async ({ value }) => {
      // A dropped connection still throws.
      const result = await updateGroup({ participantId, ...value }).catch(() => ({
        ok: false as const,
        error: "Die Gruppe konnte nicht gespeichert werden. Bitte versuche es noch einmal.",
      }));
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      toast.success("Gruppeninformationen erfolgreich aktualisiert");
      setOpen(false);
    },
  });

  const handleOpenChange = (newOpen: boolean) => {
    if (form.state.isSubmitting) return;
    setOpen(newOpen);
    if (newOpen) {
      setError(null);
      form.reset({ groupName: currentGroupName || "", groupSize: currentGroupSize });
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          trigger || (
            <Button variant="outline" size="sm">
              <Pencil className="mr-2 size-4" />
              Bearbeiten
            </Button>
          )
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Gruppeninformationen bearbeiten</DialogTitle>
          <DialogDescription>
            Ändere den Gruppennamen und die Gruppengröße für diese Aufgabe.
          </DialogDescription>
        </DialogHeader>
        <FormErrorAlert error={error} />
        {/* Opens only after a click, so the page has hydrated: a client submit is enough. */}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            <form.Field name="groupName">
              {(field) => (
                <TextField
                  field={field}
                  label="Gruppenname"
                  description="Der Name der Gruppe."
                  placeholder="Max Mustermann & Freunde..."
                  maxLength={80}
                />
              )}
            </form.Field>
            <form.Field name="groupSize">
              {(field) => (
                <Field data-invalid={isInvalid(field) || undefined}>
                  <FieldLabel htmlFor="groupSize">Gruppengröße</FieldLabel>
                  <Input
                    id="groupSize"
                    name="groupSize"
                    type="number"
                    min={1}
                    max={99}
                    placeholder="1"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(+event.target.value || 1)}
                    aria-invalid={isInvalid(field) || undefined}
                  />
                  <FieldDescription>Die Anzahl der Gruppenmitglieder.</FieldDescription>
                  {isInvalid(field) && <FieldError errors={field.state.meta.errors} />}
                </Field>
              )}
            </form.Field>
          </FieldGroup>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isPending) => (
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  disabled={isPending}
                >
                  Abbrechen
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
                  {isPending ? "Wird gespeichert …" : "Speichern"}
                </Button>
              </DialogFooter>
            )}
          </form.Subscribe>
        </form>
      </DialogContent>
    </Dialog>
  );
}
