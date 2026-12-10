import { describe, expect, it } from "vitest";
import { buildOpeningStockLines, buildRowsForSizeRange } from "./productFormLogic";

const rows = buildRowsForSizeRange({
  orderedSizeCodes: ["6", "7", "8"], startSizeCode: "6", endSizeCode: "8", sizeGroupId: "", colorId: "black", purchasePrice: 1000, salePrice: 2000, quantity: 5, existingRows: [],
})!;

describe("stock typed with a new product", () => {
  it("becomes one line per size that has a quantity, matched by colour and size, at the purchase price", () => {
    const saved = ["6", "7", "8"].map((sizeCode) => ({ variantId: `variant-${sizeCode}`, colorId: "black", sizeCode }));
    const lines = buildOpeningStockLines([rows[0], { ...rows[1], quantity: null }, { ...rows[2], quantity: 2 }], saved);
    expect(lines).toEqual([
      { variantId: "variant-6", quantity: 5, unitCostAmount: 1000, reasonText: null },
      { variantId: "variant-8", quantity: 2, unitCostAmount: 1000, reasonText: null },
    ]);
  });
});
