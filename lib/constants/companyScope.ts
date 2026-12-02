// What belongs to the company as a whole (its own accounts, salary, opening balances of vendors and staff) has no store. In a store dropdown
// that choice carries this value; the API gets an empty store id instead.
export const COMPANY_SCOPE_VALUE = "company";

export function storeIdOrNull(dropdownValue: string): string | null {
  return dropdownValue === COMPANY_SCOPE_VALUE ? null : dropdownValue;
}
