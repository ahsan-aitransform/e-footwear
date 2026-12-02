// A store of a company (core.stores). What belongs to the company as a whole has no store.
export type StoreSummaryResponse = {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
};

export type CreateStoreRequest = { code: string; name: string };
export type CreateStoreResponse = { id: string };
