"use client";

import { ScreenError } from "@/components/feedback/ScreenError";

// A screen outside the signed-in areas crashed.
export default function RouteError({ error, retry }: Readonly<{ error: unknown; retry: () => void }>) {
  return <ScreenError error={error} retry={retry} />;
}
