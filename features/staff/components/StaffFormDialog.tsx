"use client";

import { ContactFormPage } from "@/features/contacts/pages/ContactFormPage";
import { staffScreenConfig } from "../staffScreenConfig";

// Add staff; with a staffId it edits that staff member. Mount it only while it is open, so every opening starts with a clean form.
export function StaffFormDialog({ staffId, onClose, onSaved }: { staffId?: string; onClose: () => void; onSaved: () => void }) {
  return <ContactFormPage config={staffScreenConfig} contactId={staffId} dialog={{ onClose, onSaved }} />;
}
