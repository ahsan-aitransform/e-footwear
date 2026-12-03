"use client";

import { PermissionCodes } from "@/lib/contracts/permissionCodes";
import { usePermissions } from "@/lib/permissions/usePermissions";
import { PrintButton } from "@/features/accounting/components/PrintControls";
import { ExportCsvButton } from "@/features/catalogue/components/ExportCsvButton";

type Table = { headers: string[]; rows: (string | number | null)[][] };

// Print and Export of a Sales Report tab. One permission screen, Sale Report, covers every tab.
export function SalesReportActions({ fileName, table }: { fileName: string; table: () => Table }) {
  const { hasPermission } = usePermissions();
  return (
    <div className="flex justify-end gap-2 print:hidden">
      {hasPermission(PermissionCodes.REPORTS.SALE_REPORT.PRINT) && <PrintButton />}
      {hasPermission(PermissionCodes.REPORTS.SALE_REPORT.EXPORT) && <ExportCsvButton fileName={fileName} loadTable={async () => table()} />}
    </div>
  );
}
