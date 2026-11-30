"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApplicationRoutes } from "@/lib/constants/applicationRoutes";
import { useTranslation } from "@/lib/i18n/useTranslation";

// Shown by the error.tsx files in place of a screen that crashed while being drawn. The technical error goes to the browser console only.
export function ScreenError({ error, retry }: Readonly<{ error: unknown; retry: () => void }>) {
  const { translateMessage } = useTranslation();
  useEffect(() => {
    console.error(error);
  }, [error]);
  // Next gives a server-side error an id that finds it in the server log.
  const reference = typeof error === "object" && error !== null && "digest" in error ? String(error.digest ?? "") : "";
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-xl font-semibold">{translateMessage("errors.screen.title")}</h1>
      <p className="text-sm text-muted-foreground">{translateMessage("errors.screen.description")}</p>
      {reference && <p className="text-xs text-muted-foreground">{translateMessage("errors.reference", { reference })}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={() => retry()}>
          {translateMessage("errors.screen.tryAgain")}
        </Button>
        <Link href={ApplicationRoutes.home} className={buttonVariants({ variant: "outline" })}>
          {translateMessage("errors.screen.home")}
        </Link>
      </div>
    </div>
  );
}
