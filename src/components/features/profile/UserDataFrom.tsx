"use client";

import { useForm } from "@tanstack/react-form";
import { Suspense, use, useActionState } from "react";
import { FormErrorAlert, isInvalid } from "@/components/shared/forms";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { userUpdateSchema } from "@/domains/users/types";
import { type ProfileState, updateProfile } from "@/server/actions/users";

/** Null while the visitor is signed out; the page redirects them. */
type ProfileUser = Promise<{ id: string; name: string } | null>;

const initialState: ProfileState = { ok: null, error: null, name: null };
const SAVE_FAILED = "Dein Profil konnte nicht gespeichert werden. Bitte versuch es noch einmal.";
const HINT = "Dein Name auf der Website. Lass das Feld leer, wenn er nicht angezeigt werden soll.";

/**
 * The server action is the form's `action`, so a tap before hydration is replayed once React
 * loads (or posted natively without JS) instead of being lost. The label, hint and button are
 * part of the page's static shell; only the name input waits for the session.
 */
export function UserDataForm({ user }: { user: ProfileUser }) {
  // The server action is still the form's `action`; this wrapper only adds the toasts.
  const [state, formAction, pending] = useActionState(
    async (prev: ProfileState, formData: FormData) => {
      const result = await updateProfile(prev, formData).catch((): ProfileState => ({
        ok: false,
        error: SAVE_FAILED,
        name: prev.name,
      }));
      if (result.ok) {
        toast.success("Name erfolgreich aktualisiert", {
          description: result.name
            ? `Dein Name wurde auf "${result.name}" geändert.`
            : "Dein Name wird nicht mehr angezeigt.",
        });
      } else if (result.error) {
        toast.error("Fehler beim Aktualisieren des Namens", { description: result.error });
      }
      return result;
    },
    initialState,
  );
  // The saved name arrives with the session, so the field sets its own default (below);
  // an empty form default would win over it.
  const form = useForm({ defaultValues: {} as { name: string } });

  return (
    <form action={formAction} className="flex flex-col gap-8">
      <FormErrorAlert error={state.error} />
      <FieldGroup>
        <Suspense fallback={<NameField disabled />}>
          <LoadedName user={user}>
            {(profile) => (
              <form.Field
                name="name"
                defaultValue={profile.name}
                validators={{ onBlur: userUpdateSchema.shape.name }}
              >
                {(field) => {
                  const invalid = isInvalid(field);
                  return (
                    <NameField
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(event) => field.handleChange(event.target.value)}
                      aria-invalid={invalid || undefined}
                      error={invalid && <FieldError errors={field.state.meta.errors} />}
                    />
                  );
                }}
              </form.Field>
            )}
          </LoadedName>
        </Suspense>
      </FieldGroup>

      <Button type="submit" disabled={pending} className="self-start">
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        {pending ? "Wird gespeichert …" : "Aktualisieren"}
      </Button>
    </form>
  );
}

function NameField({
  error,
  ...props
}: React.ComponentProps<typeof Input> & { error?: React.ReactNode }) {
  return (
    <Field data-invalid={props["aria-invalid"] || undefined}>
      <FieldLabel htmlFor="name">Name</FieldLabel>
      <Input
        id="name"
        name="name"
        placeholder="Max Mustermann..."
        maxLength={100}
        aria-describedby="name-hint"
        {...props}
      />
      <FieldDescription id="name-hint">{HINT}</FieldDescription>
      {error}
    </Field>
  );
}

function LoadedName({
  user,
  children,
}: {
  user: ProfileUser;
  children: (profile: { id: string; name: string }) => React.ReactNode;
}) {
  const profile = use(user);
  if (!profile) return <NameField disabled />;
  return children(profile);
}
