"use client";

import { Input } from "@/components/ui/input";
import { FormField } from "./FormField";
import { isValidIsoDate } from "./DateField";

// "2026-11-20T14:30" is valid; a date alone, "2026-02-30T10:00" and "2026-11-20T24:00" are not.
export function isValidDateTime(text: string): boolean {
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d$/.exec(text);
  return match !== null && isValidIsoDate(match[1]);
}

// A date with a time of day (the browser's own picker). The value is "YYYY-MM-DDTHH:mm" or "" for none. It is a moment on the company's clock, sent to
// the server as typed, so no time zone arithmetic is done here.
export function DateTimeField({
  label,
  name,
  value,
  onValueChange,
  isRequired,
}: {
  label: string;
  name: string;
  value: string;
  onValueChange: (dateTime: string) => void;
  isRequired?: boolean;
}) {
  return (
    <FormField label={label} name={name} isRequired={isRequired}>
      {(controlProps) => <Input {...controlProps} type="datetime-local" dir="ltr" value={value} onChange={(event) => onValueChange(event.target.value)} />}
    </FormField>
  );
}
