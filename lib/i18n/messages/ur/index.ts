// The Urdu catalogue. It must provide every key of the English catalogue (the type below enforces it, and
// messageCatalogues.test.ts checks that no text is empty). All Urdu text is an assistant draft awaiting review by a
// native speaker; until a text is reviewed it still shows, it is never replaced by English.
//
// Adding a module's messages: see en/index.ts (one import line and one spread line above the markers).
import type { englishMessages } from "../en";
import { commonUrduMessages } from "./common";
import { dashboardsUrduMessages } from "./dashboards";
import { designSystemUrduMessages } from "./designSystem";
import { navigationUrduMessages } from "./navigation";
import { platformUrduMessages } from "./platform";
import { securityUrduMessages } from "./security";
import { settingsUrduMessages } from "./settings";
import { securityManagementUrduMessages } from "./securityManagement";
import { masterDataUrduMessages } from "./masterData";
import { customersUrduMessages } from "./customers";
import { staffUrduMessages } from "./staff";
import { vendorsUrduMessages } from "./vendors";
import { accountingUrduMessages } from "./accounting";
import { cashManagementUrduMessages } from "./cashManagement";
import { catalogueUrduMessages } from "./catalogue";
import { humanResourcesUrduMessages } from "./humanResources";
import { commissionsUrduMessages } from "./commissions";
import { payrollUrduMessages } from "./payroll";
import { promotionsUrduMessages } from "./promotions";
import { salesUrduMessages } from "./sales";
import { inventoryUrduMessages } from "./inventory";
import { reportsUrduMessages } from "./reports";
import { askAiUrduMessages } from "./askAi";
// <urdu-messages-imports:end>

export const urduMessages: Record<keyof typeof englishMessages, string> = {
  ...commonUrduMessages,
  ...navigationUrduMessages,
  ...designSystemUrduMessages,
  ...securityUrduMessages,
  ...platformUrduMessages,
  ...dashboardsUrduMessages,
  ...settingsUrduMessages,
  ...securityManagementUrduMessages,
  ...masterDataUrduMessages,
  ...customersUrduMessages,
  ...vendorsUrduMessages,
  ...staffUrduMessages,
  ...accountingUrduMessages,
  ...cashManagementUrduMessages,
  ...catalogueUrduMessages,
  ...humanResourcesUrduMessages,
  ...payrollUrduMessages,
  ...commissionsUrduMessages,
  ...promotionsUrduMessages,
  ...salesUrduMessages,
  ...inventoryUrduMessages,
  ...reportsUrduMessages,
  ...askAiUrduMessages,
  // <urdu-messages-spread:end>
};
