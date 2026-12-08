"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { ContactListPage } from "@/features/contacts/pages/ContactListPage";
import { StaffFormDialog } from "../components/StaffFormDialog";
import { staffScreenConfig } from "../staffScreenConfig";

// View Staff: add, edit (both in a dialog) and delete.
export function ViewStaffPage() {
  const { translateMessage } = useTranslation();
  const { hasPermission } = usePermissions();
  // null = closed; without a staffId the dialog adds a new staff member.
  const [dialog, setDialog] = useState<{ staffId?: string } | null>(null);
  const [savedCounter, setSavedCounter] = useState(0);

  return (
    <>
      <ContactListPage
        config={staffScreenConfig}
        refreshSignal={savedCounter}
        onEditContact={(staffId) => setDialog({ staffId })}
        toolbarActions={
          hasPermission(staffScreenConfig.permissions.add) && (
            <Button type="button" onClick={() => setDialog({})}>
              <Plus /> {translateMessage("humanResources.staff.addStaff")}
            </Button>
          )
        }
      />
      {dialog && (
        <StaffFormDialog
          staffId={dialog.staffId}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setSavedCounter((counter) => counter + 1);
          }}
        />
      )}
    </>
  );
}
