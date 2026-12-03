import { describe, expect, it } from "vitest";
import type { InventoryItemResponse } from "@/features/inventory/types/inventoryTypes";
import { addItemToReturnLines, changeReturnQuantity, findReturnProblems, toReturnLineRequests, totalReturnQuantity } from "./purchaseReturnLines";

const item: InventoryItemResponse = {
  variantId: "v1", productCode: "SND-1", productName: "Gents Sandal", productNameUrdu: null, unitName: null, sizeCode: "42", colorName: null, barcode: "111", stockQuantity: 5, purchasePriceAmount: 400,
};

describe("purchase return lines", () => {
  it("starts a line with one piece and adds one more when the same item is chosen again", () => {
    const once = addItemToReturnLines([], item);
    expect(once).toHaveLength(1);
    expect(once[0].quantity).toBe(1);
    expect(addItemToReturnLines(once, item)[0].quantity).toBe(2);
  });

  it("reports a missing quantity and a quantity above the stock, and nothing for a good line", () => {
    const lines = addItemToReturnLines([], item);
    expect(findReturnProblems(lines)).toEqual([]);
    expect(findReturnProblems(changeReturnQuantity(lines, "v1", "6"))).toEqual([{ lineNumber: 1, kind: "moreThanInStock" }]);
    expect(findReturnProblems(changeReturnQuantity(lines, "v1", ""))).toEqual([{ lineNumber: 1, kind: "quantityMissing" }]);
  });

  it("turns the lines into the request and adds up the pieces", () => {
    const lines = changeReturnQuantity(addItemToReturnLines([], item), "v1", "3");
    expect(toReturnLineRequests(lines)).toEqual([{ variantId: "v1", quantity: 3 }]);
    expect(totalReturnQuantity(lines)).toBe(3);
  });
});
