"use client";

import { ScreenError } from "@/components/feedback/ScreenError";

// A company screen crashed: the menu and header stay, so the person can carry on elsewhere.
export default function RouteError({ error, retry }: Readonly<{ error: unknown; retry: () => void }>) {
  return <ScreenError error={error} retry={retry} />;
}
