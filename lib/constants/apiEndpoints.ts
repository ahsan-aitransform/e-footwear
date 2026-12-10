// SINGLE SOURCE OF TRUTH FOR EVERY API PATH. Paths are relative to API_BASE_PATH.
// The browser calls the API through the same-origin proxy of next.config.ts, so no CORS setup is needed.
// No other file may contain a literal "/auth/..." style path.
//
// Adding an endpoint: append it inside the group of its module (or add a new group) above the marker.

export const API_BASE_PATH = "/api/v1";
export const API_HEALTH_PATH = "/health";

export const ApiEndpoints = {
  authentication: {
    companyLogin: "/auth/login",
    logout: "/auth/logout",
    changePassword: "/auth/change-password",
    currentSession: "/auth/me",
    requestPasswordReset: "/auth/password-reset/request",
    completePasswordReset: "/auth/password-reset/complete",
  },
  platformAuthentication: {
    login: "/platform/auth/login",
    logout: "/platform/auth/logout",
  },
  permissions: {
    catalog: "/permissions/catalog",
  },
  platformCompanies: {
    list: "/platform/companies",
    create: "/platform/companies",
    storesOfCompany: (companyId: string) => `/platform/companies/${encodeURIComponent(companyId)}/stores`,
  },
  stores: {
    listAccessibleStores: "/stores",
  },
  users: {
    list: "/users",
    creationOptions: "/users/creation-options",
    create: "/users",
    details: (userId: string) => `/users/${encodeURIComponent(userId)}`,
    update: (userId: string) => `/users/${encodeURIComponent(userId)}`,
    remove: (userId: string) => `/users/${encodeURIComponent(userId)}`,
    block: (userId: string) => `/users/${encodeURIComponent(userId)}/block`,
    unblock: (userId: string) => `/users/${encodeURIComponent(userId)}/unblock`,
    resetPassword: (userId: string) => `/users/${encodeURIComponent(userId)}/reset-password`,
    issuePasswordResetToken: (userId: string) => `/users/${encodeURIComponent(userId)}/password-reset-token`,
    permissions: (userId: string) => `/users/${encodeURIComponent(userId)}/permissions`,
    sessionsOfUser: (userId: string) => `/users/${encodeURIComponent(userId)}/sessions`,
    sessionOfUser: (userId: string, sessionId: string) =>
      `/users/${encodeURIComponent(userId)}/sessions/${encodeURIComponent(sessionId)}`,
    quickActions: (userId: string) => `/users/${encodeURIComponent(userId)}/quick-actions`,
    activity: "/users/activity",
    loginHistory: "/users/login-history",
  },
  // The signed-in person's own account: sign-in history, quick-action toolbar (no permission needed).
  account: {
    loginHistory: "/account/login-history",
    quickActions: "/account/quick-actions",
  },
  roleTemplates: {
    list: "/role-templates",
    byKey: (templateKey: string) => `/role-templates/${encodeURIComponent(templateKey)}`,
    create: "/role-templates",
    update: (templateId: string) => `/role-templates/${encodeURIComponent(templateId)}`,
    remove: (templateId: string) => `/role-templates/${encodeURIComponent(templateId)}`,
  },
  devices: {
    list: "/devices",
    register: "/devices",
    byId: (deviceId: string) => `/devices/${encodeURIComponent(deviceId)}`,
    update: (deviceId: string) => `/devices/${encodeURIComponent(deviceId)}`,
    authorize: (deviceId: string) => `/devices/${encodeURIComponent(deviceId)}/authorize`,
    revoke: (deviceId: string) => `/devices/${encodeURIComponent(deviceId)}/revoke`,
    rotateToken: (deviceId: string) => `/devices/${encodeURIComponent(deviceId)}/rotate-token`,
  },
  // Settings module
  companySettings: {
    businessInfo: "/settings/business-info",
    regionalPreferences: "/settings/regional-preferences",
    printing: "/settings/printing",
    tax: "/settings/tax",
    inventoryPolicy: "/settings/inventory-policy",
    promotionPolicy: "/settings/promotion-policy",
    paymentMethods: "/settings/payment-methods",
    enabledPaymentMethods: "/settings/payment-methods/enabled",
    storeBusinessInfo: (storeId: string) => `/settings/stores/${encodeURIComponent(storeId)}/business-info`,
    storePrinting: (storeId: string) => `/settings/stores/${encodeURIComponent(storeId)}/printing`,
    companyProfile: "/settings/company-profile",
    companyLogo: "/settings/company-logo",
    companyLogoInformation: "/settings/company-logo/information",
  },
  storeManagement: {
    list: "/store-management",
    planUsage: "/store-management/plan-usage",
    create: "/store-management",
    detail: (storeId: string) => `/store-management/${encodeURIComponent(storeId)}`,
    activate: (storeId: string) => `/store-management/${encodeURIComponent(storeId)}/activate`,
    deactivate: (storeId: string) => `/store-management/${encodeURIComponent(storeId)}/deactivate`,
  },
  documentNumbering: {
    list: "/document-numbering",
    setNextValue: "/document-numbering",
  },
  posTerminals: {
    list: "/pos-terminals",
  },
  backup: {
    overview: "/backup/overview",
    restoreOverview: "/backup/restore-overview",
  },
  platformPlans: {
    list: "/platform/plans",
    create: "/platform/plans",
    update: (planCode: string) => `/platform/plans/${encodeURIComponent(planCode)}`,
  },
  platformCompanyAdministration: {
    detail: (companyId: string) => `/platform/companies/${encodeURIComponent(companyId)}`,
    assignPlan: (companyId: string) => `/platform/companies/${encodeURIComponent(companyId)}/plan`,
    setStatus: (companyId: string) => `/platform/companies/${encodeURIComponent(companyId)}/status`,
  },
  platformAuditLog: {
    list: "/platform/audit-log",
  },
  platformBackup: {
    overview: "/platform/backup/overview",
  },
  // Master data (module master-data). The list paths are used with the helpers below.
  masterData: {
    departments: "/departments",
    brands: "/brands",
    seasons: "/seasons",
    genders: "/genders",
    colors: "/colors",
    locations: "/locations",
    units: "/units",
    cities: "/cities",
    sizeGroups: "/size-groups",
    productTypes: "/product-types",
    categories: "/categories",
    optionsOfList: (listPath: string) => `${listPath}/options`,
    itemOfList: (listPath: string, itemId: string) => `${listPath}/${encodeURIComponent(itemId)}`,
    sizesOfSizeGroup: (sizeGroupId: string) => `/size-groups/${encodeURIComponent(sizeGroupId)}/sizes`,
    sizeOfSizeGroup: (sizeGroupId: string, sizeId: string) =>
      `/size-groups/${encodeURIComponent(sizeGroupId)}/sizes/${encodeURIComponent(sizeId)}`,
  },
  chartOfAccounts: {
    mainTypes: "/chart-of-accounts/main-types",
    groups: "/chart-of-accounts/groups",
    nextGroupCode: "/chart-of-accounts/groups/next-code",
    groupByCode: (groupCode: string) => `/chart-of-accounts/groups/${encodeURIComponent(groupCode)}`,
    accounts: "/chart-of-accounts/accounts",
    nextAccountCode: "/chart-of-accounts/accounts/next-code",
    accountById: (accountId: string) => `/chart-of-accounts/accounts/${encodeURIComponent(accountId)}`,
  },
  openingBalances: {
    sheet: "/opening-balances",
  },
  customers: {
    list: "/customers",
    lookup: "/customers/lookup",
    byId: (customerId: string) => `/customers/${encodeURIComponent(customerId)}`,
    purchases: (customerId: string) => `/customers/${encodeURIComponent(customerId)}/purchases`,
  },
  vendors: {
    list: "/vendors",
    lookup: "/vendors/lookup",
    byId: (vendorId: string) => `/vendors/${encodeURIComponent(vendorId)}`,
  },
  vendorLedger: {
    ledger: "/vendor-ledger",
  },
  staffMembers: {
    list: "/staff-members",
    lookup: "/staff-members/lookup",
    byId: (staffId: string) => `/staff-members/${encodeURIComponent(staffId)}`,
    transfers: (staffId: string) => `/staff-members/${encodeURIComponent(staffId)}/transfers`,
  },
  staffLedger: {
    ledger: "/staff-ledger",
  },
  purchaseReturns: {
    create: "/purchase-returns",
    byId: (documentId: string) => `/purchase-returns/${encodeURIComponent(documentId)}`,
    report: "/purchase-returns/report",
    itemSearch: "/purchase-returns/items/search",
  },
  dashboard: "/dashboard",
  businessReports: {
    salesSummary: "/business-reports/sales-summary",
    salesByGroup: "/business-reports/sales-by-group",
    salesInvoices: "/business-reports/sales-invoices",
    salesFilterOptions: "/business-reports/sales-filter-options",
    stockPosition: "/business-reports/stock-position",
    deadStock: "/business-reports/dead-stock",
    cutSize: "/business-reports/cut-size",
    stockAging: "/business-reports/stock-aging",
  },
  accountingPeriods: {
    list: "/accounting-periods",
    close: "/accounting-periods/close",
    reopen: "/accounting-periods/reopen",
  },
  cashAndBankBalances: {
    balances: "/cash-and-bank-balances",
  },
  // Catalogue (module catalogue, docx chapter 4): products with their sizes, prices, discounts, barcodes and price bands.
  products: {
    list: "/products",
    variants: "/products/variants",
    variantsForDiscounts: "/products/variants/for-discounts",
    variantsForDiscountRemoval: "/products/variants/for-discount-removal",
    // The product pickers of the screens that work on one product: names and codes only, each bound to its screen's permission.
    lookupForLedger: "/products/lookup/for-ledger",
    lookupForDiscountsOnStores: "/products/lookup/for-discounts-on-stores",
    lookupForLabels: "/products/lookup/for-labels",
    byId: (productId: string) => `/products/${encodeURIComponent(productId)}`,
    nextCode: "/products/next-code",
    importTemplate: "/products/import-template",
    importPreview: "/products/import-preview",
    import: "/products/import",
    sizesByCode: "/products/sizes-by-code",
    priceHistory: (productId: string) => `/products/${encodeURIComponent(productId)}/price-history`,
    image: (productId: string, slot: number) => `/products/${encodeURIComponent(productId)}/images/${slot}`,
    priceCheck: "/products/price-check",
    ledger: "/products/ledger",
    stockByStore: "/products/stock-by-store",
    report: "/products/report",
  },
  productPrices: {
    oldToNewPreview: "/product-prices/old-to-new/preview",
    oldToNew: "/product-prices/old-to-new",
    percentagePreview: "/product-prices/percentage/preview",
    percentage: "/product-prices/percentage",
    newSalePrice: "/product-prices/new-sale-price",
  },
  productDiscounts: {
    stockRangePreview: "/product-discounts/stock-range/preview",
    stockRange: "/product-discounts/stock-range",
    storeRows: "/product-discounts/stores",
    onStores: "/product-discounts/on-stores",
    remove: "/product-discounts/remove",
  },
  barcodes: {
    replacementFile: "/barcodes/replacement-file",
    replacementPreview: "/barcodes/replacement-preview",
    replace: "/barcodes/replace",
    history: "/barcodes/history",
    labels: "/barcodes/labels",
  },
  priceBands: {
    list: "/price-bands",
    // Names and ranges for filters; open to every company user.
    options: "/price-bands/options",
    byId: (priceBandId: string) => `/price-bands/${encodeURIComponent(priceBandId)}`,
  },
  staff: {
    list: "/staff",
    transfers: "/staff/transfers",
    byId: (staffId: string) => `/staff/${encodeURIComponent(staffId)}`,
    salaryTerms: (staffId: string) => `/staff/${encodeURIComponent(staffId)}/salary-terms`,
  },
  payroll: {
    sheet: "/payroll/sheets",
    prepareSheet: "/payroll/sheets/prepare",
    approveSheet: (runId: string) => `/payroll/sheets/${encodeURIComponent(runId)}/approve`,
    adjustments: "/payroll/adjustments",
    payments: "/payroll/payments",
    linePayments: (lineId: string) => `/payroll/lines/${encodeURIComponent(lineId)}/payments`,
    staffSalaryReport: "/payroll/reports/staff-salary",
  },
  // Sales: every screen has its own paths because the screens are granted separately (backend ApiRoutes.Sales).
  sales: {
    newSale: {
      entryContext: "/sales/new-sale/entry-context",
      itemByBarcode: "/sales/new-sale/items/by-barcode",
      itemSearch: "/sales/new-sale/items/search",
      itemPicture: (productId: string) => `/sales/new-sale/items/${encodeURIComponent(productId)}/picture`,
      customers: "/sales/new-sale/customers",
      customerPurchases: (customerId: string) => `/sales/new-sale/customers/${encodeURIComponent(customerId)}/purchases`,
      salesmen: "/sales/new-sale/salesmen",
      paymentAccounts: "/sales/new-sale/payment-accounts",
      posTerminals: "/sales/new-sale/pos-terminals",
      save: "/sales/new-sale",
    },
    exchange: {
      entryContext: "/sales/exchanges/entry-context",
      invoiceByNumber: "/sales/exchanges/invoice-by-number",
      itemByBarcode: "/sales/exchanges/items/by-barcode",
      itemSearch: "/sales/exchanges/items/search",
      itemPicture: (productId: string) => `/sales/exchanges/items/${encodeURIComponent(productId)}/picture`,
      customers: "/sales/exchanges/customers",
      salesmen: "/sales/exchanges/salesmen",
      paymentAccounts: "/sales/exchanges/payment-accounts",
      posTerminals: "/sales/exchanges/pos-terminals",
      save: "/sales/exchanges",
    },
    invoices: {
      list: "/sales/invoices",
      byId: (invoiceId: string) => `/sales/invoices/${encodeURIComponent(invoiceId)}`,
      printDocument: (invoiceId: string) => `/sales/invoices/${encodeURIComponent(invoiceId)}/print-document`,
      voidInvoice: (invoiceId: string) => `/sales/invoices/${encodeURIComponent(invoiceId)}/void`,
      voidAndReenter: (invoiceId: string) => `/sales/invoices/${encodeURIComponent(invoiceId)}/void-and-reenter`,
      customers: "/sales/invoices/customers",
      salesmen: "/sales/invoices/salesmen",
    },
    deletedInvoices: {
      list: "/sales/deleted-invoices",
      byId: (invoiceId: string) => `/sales/deleted-invoices/${encodeURIComponent(invoiceId)}`,
      printDocument: (invoiceId: string) => `/sales/deleted-invoices/${encodeURIComponent(invoiceId)}/print-document`,
    },
  },
  // Inventory: every screen has its own paths because the screens are granted separately (backend ApiRoutes.Inventory).
  inventory: {
    stockAdjustments: {
      list: "/inventory/stock-adjustments",
      byId: (adjustmentId: string) => `/inventory/stock-adjustments/${encodeURIComponent(adjustmentId)}`,
      voidAdjustment: (adjustmentId: string) => `/inventory/stock-adjustments/${encodeURIComponent(adjustmentId)}/void`,
      itemSearch: "/inventory/stock-adjustments/items/search",
    },
    nonZeroStock: {
      list: "/inventory/non-zero-stock",
      countUpdates: "/inventory/non-zero-stock/count-updates",
      countFilePreview: "/inventory/non-zero-stock/count-file-preview",
    },
    stockAudits: {
      list: "/inventory/stock-audits",
      byId: (auditId: string) => `/inventory/stock-audits/${encodeURIComponent(auditId)}`,
      scans: (auditId: string) => `/inventory/stock-audits/${encodeURIComponent(auditId)}/scans`,
      post: (auditId: string) => `/inventory/stock-audits/${encodeURIComponent(auditId)}/post`,
      requestApproval: (auditId: string) => `/inventory/stock-audits/${encodeURIComponent(auditId)}/approval-request`,
      sendBack: (auditId: string) => `/inventory/stock-audits/${encodeURIComponent(auditId)}/send-back`,
    },
    productClaims: {
      list: "/inventory/product-claims",
      itemSearch: "/inventory/product-claims/items/search",
      report: "/inventory/reports/product-claims",
    },
    claimApprovals: {
      list: "/inventory/claim-approvals",
      approve: "/inventory/claim-approvals/approve",
      reject: (claimId: string) => `/inventory/claim-approvals/${encodeURIComponent(claimId)}/reject`,
    },
    stockTransfers: {
      list: "/inventory/stock-transfers",
      byId: (transferId: string) => `/inventory/stock-transfers/${encodeURIComponent(transferId)}`,
      sendScans: (transferId: string) => `/inventory/stock-transfers/${encodeURIComponent(transferId)}/send-scans`,
      dispatch: (transferId: string) => `/inventory/stock-transfers/${encodeURIComponent(transferId)}/dispatch`,
      cancel: (transferId: string) => `/inventory/stock-transfers/${encodeURIComponent(transferId)}/cancel`,
      multi: "/inventory/stock-transfers/multi",
      stores: "/inventory/stock-transfers/stores",
      itemSearch: "/inventory/stock-transfers/items/search",
    },
    stockTransferReceiving: {
      list: "/inventory/stock-transfer-receiving",
      byId: (transferId: string) => `/inventory/stock-transfer-receiving/${encodeURIComponent(transferId)}`,
      scans: (transferId: string) => `/inventory/stock-transfer-receiving/${encodeURIComponent(transferId)}/scans`,
      complete: (transferId: string) => `/inventory/stock-transfer-receiving/${encodeURIComponent(transferId)}/complete`,
    },
    transferDiscrepancies: {
      list: "/inventory/transfer-discrepancies",
      decide: (lossCaseId: string) => `/inventory/transfer-discrepancies/${encodeURIComponent(lossCaseId)}/decide`,
    },
    stockReconciliation: "/inventory/stock-reconciliation",
    shoppingBags: {
      stock: "/inventory/shopping-bags/stock",
      daily: "/inventory/shopping-bags/daily",
      additions: "/inventory/shopping-bags/additions",
      removals: "/inventory/shopping-bags/removals",
    },
    reports: {
      stockAdjustments: "/inventory/reports/stock-adjustments",
      stockTransfers: "/inventory/reports/stock-transfers",
    },
  },
  commissions: {
    plans: "/commissions/plans",
    staffPlans: "/commissions/staff-plans",
    planById: (planId: string) => `/commissions/plans/${encodeURIComponent(planId)}`,
    planRules: (planId: string) => `/commissions/plans/${encodeURIComponent(planId)}/rules`,
    endPlanRule: (planId: string, ruleId: string) =>
      `/commissions/plans/${encodeURIComponent(planId)}/rules/${encodeURIComponent(ruleId)}/end`,
    entries: "/commissions/entries",
    entryTotals: "/commissions/entries/totals",
    commissionReportSummary: "/commissions/reports/commission/summary",
    commissionReportDetail: "/commissions/reports/commission/detail",
  },
  promotions: {
    specialOffers: "/promotions/special-offers",
    specialOfferById: (offerId: string) => `/promotions/special-offers/${encodeURIComponent(offerId)}`,
    specialOfferLines: (offerId: string) => `/promotions/special-offers/${encodeURIComponent(offerId)}/lines`,
    specialOfferLineById: (offerId: string, lineId: string) =>
      `/promotions/special-offers/${encodeURIComponent(offerId)}/lines/${encodeURIComponent(lineId)}`,
    salesOnStores: "/promotions/sales-on-stores",
    saleOnStoresById: (saleId: string) => `/promotions/sales-on-stores/${encodeURIComponent(saleId)}`,
    salesOnCategories: "/promotions/sales-on-categories",
    saleOnCategoriesById: (saleId: string) => `/promotions/sales-on-categories/${encodeURIComponent(saleId)}`,
    saleOnCategoriesCategoryOptions: "/promotions/sales-on-categories/category-options",
    deals: "/promotions/deals",
    dealById: (dealId: string) => `/promotions/deals/${encodeURIComponent(dealId)}`,
    dealVariantByBarcode: "/promotions/deals/variant-by-barcode",
    conflicts: "/promotions/conflicts",
    resolveConflict: (groupId: string) => `/promotions/conflicts/${encodeURIComponent(groupId)}/resolve`,
    refreshPrices: "/promotions/refresh-prices",
  },
  // Ask AI (Dashboards > Ask AI): questions about the company's data; the answer streams as newline-delimited JSON.
  askAi: {
    status: "/ask-ai/status",
    questions: "/ask-ai/questions",
  },
  // <api-endpoints:end> (shared file: append new groups above this marker, with Edit only)
} as const;
