"use client";

import type { AnyFieldApi } from "@tanstack/react-form";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { unstable_rethrow } from "next/navigation";

/**
 * A form's server action that shows `error` when the request fails (a dropped connection
 * rejects it) instead of replacing the page with the error page. The redirect after a
 * successful save also rejects on the client and must pass through.
 */
export function orSaveFailed<State extends { error: string | null }>(
  action: (prev: State, formData: FormData) => Promise<State>,
  error: string,
) {
  return (prev: State, formData: FormData) =>
    action(prev, formData).catch((reason: unknown): State => {
      unstable_rethrow(reason);
      return { ...prev, error };
    });
}

/** Errors show once a field was left (validators run on blur); the server checks everything again. */
export function isInvalid(field: AnyFieldApi) {
  return field.state.meta.isTouched && !field.state.meta.isValid;
}

/**
 * A TanStack Form text field. It keeps its `name`, so the form posts it even before the page
 * hydrates.
 */
export function TextField({
  field,
  label,
  description,
  ...props
}: {
  field: AnyFieldApi;
  label: string;
  description?: string;
} & Omit<React.ComponentProps<typeof Input>, "id" | "name" | "value" | "onChange" | "onBlur">) {
  const invalid = isInvalid(field);
  const hintId = `${field.name}-hint`;
  return (
    <Field data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <Input
        id={field.name}
        name={field.name}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={description ? hintId : undefined}
        {...props}
      />
      {description && <FieldDescription id={hintId}>{description}</FieldDescription>}
      {invalid && <FieldError errors={field.state.meta.errors} />}
    </Field>
  );
}

/** The server action's error, above the form. */
export function FormErrorAlert({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Alert variant="destructive">
      <AlertCircle className="size-4" />
      <AlertTitle>Fehler</AlertTitle>
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );
}

export function SaveButton({ pending }: { pending: boolean }) {
  return (
    <Button type="submit" disabled={pending} className="self-start">
      {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
      {pending ? "Wird gespeichert …" : "Speichern"}
    </Button>
  );
}
