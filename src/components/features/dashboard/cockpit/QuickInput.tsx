"use client";

import type { AnyFieldApi } from "@tanstack/react-form";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** One labelled input of a quick-add row, bound to a TanStack Form field. Always required. */
export function QuickInput({
  field,
  id,
  label,
  tabular,
  ...props
}: {
  field: AnyFieldApi;
  id: string;
  label: string;
  /** Lines up digits (times, counts). */
  tabular?: boolean;
} & Omit<React.ComponentProps<typeof Input>, "id" | "name" | "value" | "onChange" | "onBlur">) {
  return (
    <div className="grid gap-2.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={field.name}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        required
        className={cn("bg-background", tabular && "tabular")}
        {...props}
      />
    </div>
  );
}

/** The server's reason a quick-add failed, across the whole row. */
export function QuickError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p
      role="alert"
      className="rounded-md border border-destructive/30 bg-destructive-surface px-3 py-2.5 text-[15px] text-destructive sm:col-span-4"
    >
      {error}
    </p>
  );
}
