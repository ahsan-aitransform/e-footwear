"use client";

import { useEffect, useRef } from "react";
import { showErrorToast } from "@/lib/toast/toastStore";

// Shows a message the screen holds as an error toast when it appears or changes. It draws nothing itself.
// A page that was left is only hidden and keeps its state; going back runs effects again, so the message already told is remembered.
export function ErrorToast({ message }: Readonly<{ message: string | undefined }>) {
  const toldMessage = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (message === toldMessage.current) return;
    toldMessage.current = message;
    if (message) showErrorToast(message);
  }, [message]);
  return null;
}
