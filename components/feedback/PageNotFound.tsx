"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { ApplicationRoutes } from "@/lib/constants/applicationRoutes";
import { useTranslation } from "@/lib/i18n/useTranslation";

export function PageNotFound() {
  const { translateMessage } = useTranslation();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-xl font-semibold">{translateMessage("errors.page.notFoundTitle")}</h1>
      <p className="text-sm text-muted-foreground">{translateMessage("errors.page.notFoundDescription")}</p>
      <Link href={ApplicationRoutes.home} className={buttonVariants()}>
        {translateMessage("errors.screen.home")}
      </Link>
    </div>
  );
}
