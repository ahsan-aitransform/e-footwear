"use client";

import { ScreenError } from "@/components/feedback/ScreenError";

// A company account page crashed.
export default function RouteError({ error, retry }: Readonly<{ error: unknown; retry: () => void }>) {
  return <ScreenError error={error} retry={retry} />;
}
