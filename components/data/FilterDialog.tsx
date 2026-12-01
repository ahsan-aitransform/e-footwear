"use client";

import { SlidersHorizontal } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/lib/i18n/useTranslation";

export type FilterDialogProps = {
  // The filter fields. A function is given `close`, for a field that finishes the job itself (choosing an item of a typed product code).
  children: ReactNode | ((close: () => void) => ReactNode);
  // Asks for what was chosen. Answering false (a check failed, something is still to be chosen) keeps the dialog open.
  onSubmit: () => unknown;
  // The words of the button that asks; "Search" when none are given.
  submitLabel?: string;
  isSubmitDisabled?: boolean;
  // How many filters are in force, shown on the button so a narrowed list is not mistaken for the whole one.
  activeCount?: number;
  onClear?: () => void;
};

// The filters of a page with a table: a "Filters" button, and the fields in a dialog. The page keeps what was chosen, so it is still there the next
// time the dialog is opened.
export function FilterDialog({ children, onSubmit, submitLabel, isSubmitDisabled = false, activeCount = 0, onClear }: Readonly<FilterDialogProps>) {
  const { translateMessage } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  const popup = useRef<HTMLDivElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The dialog may be drawn inside another form of the page, which must not be submitted with it.
    event.stopPropagation();
    if (isSubmitDisabled) return;
    if ((await onSubmit()) !== false) close();
  }

  return (
    <>
      <Button type="button" variant="outline" className="print:hidden" onClick={() => setIsOpen(true)}>
        <SlidersHorizontal />
        {translateMessage("filters.button")}
        {activeCount > 0 && <Badge variant="secondary">{activeCount}</Badge>}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        {/* The dialog itself takes the focus: a first field that is a searchable dropdown would otherwise open its list at once. It scrolls only on
            small screens, so on a wide one the list of a dropdown is not cut off at the edge of the dialog. */}
        <DialogContent ref={popup} initialFocus={popup} className="sm:max-w-3xl max-sm:max-h-[90vh] max-sm:overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{translateMessage("filters.button")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {typeof children === "function" ? children(close) : children}
            <DialogFooter>
              {onClear && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onClear();
                    close();
                  }}
                >
                  {translateMessage("filters.clear")}
                </Button>
              )}
              <Button type="submit" disabled={isSubmitDisabled}>
                {submitLabel ?? translateMessage("common.search")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
