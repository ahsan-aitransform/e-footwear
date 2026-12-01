import type { PermissionCode } from "@/lib/contracts/permissionCodes";
import type { ContactKind } from "./contactTypes";

// Everything that differs between the customer, vendor and staff screens. The shared pages read it, so a screen
// is one small file per kind (features/customers/customerScreenConfig.ts and so on).
export type ContactScreenConfig = {
  kind: ContactKind;
  // Prefix of the message keys of this kind: customers.*, vendors.* or staff.*.
  messagePrefix: "customers" | "vendors" | "staff";
  endpoints: {
    list: string;
    lookup: string;
    byId: (contactId: string) => string;
    // Left out where there is no account ledger (customers).
    ledger?: string;
    // What the contact bought. A kind that has it (customers) shows a History button in the list in place of the Status column.
    purchaseHistory?: (contactId: string) => string;
  };
  // The query-string name of the contact on the ledger endpoint: customerId, vendorId or staffId.
  ledgerContactQueryName: "customerId" | "vendorId" | "staffId";
  permissions: {
    add: PermissionCode;
    edit: PermissionCode;
    remove: PermissionCode;
    accountDetailView: PermissionCode;
    accountDetailPrint: PermissionCode;
    // Needed for the History button.
    purchaseHistoryView?: PermissionCode;
  };
  // A kind without one of the optional screens leaves it out (customers have View Customers only).
  routes: {
    newContact?: string;
    editContact?: (contactId: string) => string;
    viewContacts: string;
    accountDetail?: string;
  };
  titleMessageKeys: { newContact?: string; viewContacts: string; accountDetail?: string };
  offlineCacheName: string;
  // The code column and the balance column of the list. Customers show neither (they get no credit).
  areCodeAndBalanceShown: boolean;
  // The city column of the list and the city filter. Customers show neither.
  isCityShown: boolean;
};
