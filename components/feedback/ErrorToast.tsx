"use client";

import { useEffect } from "react";
import { showErrorToast } from "@/lib/toast/toastStore";

// Shows a message the screen holds as an error toast when it appears or changes. It draws nothing itself.
export function ErrorToast({ message }: Readonly<{ message: string | undefined }>) {
  useEffect(() => {
    if (message) showErrorToast(message);
  }, [message]);
  return null;
}
