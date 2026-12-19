"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { LogOut, Loader2 } from "lucide-react";
import { signOut } from "@/server/actions/session";

interface LogoutButtonProps {
  showText?: boolean;
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
}

export function LogoutButton({ showText = false, variant = "ghost" }: LogoutButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const handleSignOut = async () => {
    startTransition(async () => {
      // A server action: deleting the session cookies there also clears the browser's cached
      // signed-in pages. Its own re-render still sees the old cookie header, so refresh the
      // whole tree (header included) in a new request before navigating.
      await signOut().catch((error: unknown) => console.error("Sign out error:", error));
      setOpen(false);
      router.refresh();
      router.push("/");
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button
            variant={variant}
            size={showText ? "default" : "icon"}
            className={
              showText
                ? "w-full justify-start gap-2.5 px-3 text-muted-foreground hover:text-foreground"
                : ""
            }
            aria-label="Abmelden"
            disabled={isPending}
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4" aria-hidden="true" />
            )}
            {showText && <span>Abmelden</span>}
          </Button>
        }
      />
      <AlertDialogContent className="sm:max-w-[425px]">
        <AlertDialogHeader>
          <AlertDialogTitle>Abmelden?</AlertDialogTitle>
          <AlertDialogDescription>
            Deine Einträge bleiben erhalten. Zum Eintragen meldest du dich einfach wieder an.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Abbrechen</AlertDialogCancel>
          <AlertDialogAction onClick={handleSignOut} disabled={isPending} className="gap-1.5">
            {isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Wird abgemeldet …
              </>
            ) : (
              <>
                <LogOut className="size-4" />
                Abmelden
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
