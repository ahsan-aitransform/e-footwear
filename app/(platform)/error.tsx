"use client";

import { ScreenError } from "@/components/feedback/ScreenError";

// A platform screen crashed: the menu and header stay.
export default function RouteError({ error, retry }: Readonly<{ error: unknown; retry: () => void }>) {
  return <ScreenError error={error} retry={retry} />;
}
