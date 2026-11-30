"use client";

import "./globals.css";
import { ScreenError } from "@/components/feedback/ScreenError";

// The last resort: the root layout itself crashed, so this page brings its own document.
export default function GlobalError({ error, retry }: Readonly<{ error: unknown; retry: () => void }>) {
  return (
    <html lang="en">
      <body>
        <ScreenError error={error} retry={retry} />
      </body>
    </html>
  );
}
