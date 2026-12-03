// The lines of the Purchase Return screen as the person edits them, and the conversion to the request. Pure, so the rules are tested without a screen.
import { parseQuantityInput } from "@/lib/money/quantityAndPercentage";
import { formatQuantity } from "@/lib/money/quantityAndPercentage";
import type { InventoryItemResponse } from "@/features/inventory/types/inventoryTypes";
import type { PurchaseReturnLineRequest } from "../types/purchaseReturnTypes";

export const MAXIMUM_RETURN_LINES = 200;
export const MAXIMUM_RETURN_QUANTITY = 999_999;

export type ReturnEntryLine = {
  variantId: string;
  barcode: string;
  productName: string;
  sizeCode: string;
  stockQuantity: number;
  // Kept as text so "1." and an empty field are possible while typing; null = not a valid quantity (yet).
  quantityText: string;
  quantity: number | null;
};

export type ReturnProblem = { lineNumber: number; kind: "quantityMissing" | "quantityTooLarge" | "moreThanInStock" | "tooManyLines" };

// An item chosen again adds one more piece to its line (a scanner scans a pile one piece at a time); a new item starts a new line with one piece.
export function addItemToReturnLines(lines: readonly ReturnEntryLine[], item: InventoryItemResponse): ReturnEntryLine[] {
  const existing = lines.findIndex((line) => line.variantId === item.variantId);
  if (existing >= 0) {
    return lines.map((line, index) => {
      if (index !== existing) return line;
      const quantity = (line.quantity ?? 0) + 1;
      return { ...line, quantity, quantityText: formatQuantity(quantity), stockQuantity: item.stockQuantity };
    });
  }
  return [...lines, { variantId: item.variantId, barcode: item.barcode, productName: item.productName, sizeCode: item.sizeCode, stockQuantity: item.stockQuantity, quantityText: "1", quantity: 1 }];
}

export function changeReturnQuantity(lines: readonly ReturnEntryLine[], variantId: string, text: string): ReturnEntryLine[] {
  return lines.map((line) => (line.variantId === variantId ? { ...line, quantityText: text, quantity: parseQuantityInput(text) } : line));
}

export function findReturnProblems(lines: readonly ReturnEntryLine[]): ReturnProblem[] {
  const problems: ReturnProblem[] = [];
  if (lines.length > MAXIMUM_RETURN_LINES) problems.push({ lineNumber: MAXIMUM_RETURN_LINES + 1, kind: "tooManyLines" });
  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    if (line.quantity === null || line.quantity <= 0) problems.push({ lineNumber, kind: "quantityMissing" });
    else if (line.quantity > MAXIMUM_RETURN_QUANTITY) problems.push({ lineNumber, kind: "quantityTooLarge" });
    // The stock shown is what the screen last saw; the server checks again under a lock, so this only saves a round trip.
    else if (line.quantity > line.stockQuantity) problems.push({ lineNumber, kind: "moreThanInStock" });
  });
  return problems;
}

export function toReturnLineRequests(lines: readonly ReturnEntryLine[]): PurchaseReturnLineRequest[] {
  return lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity ?? 0 }));
}

export function totalReturnQuantity(lines: readonly ReturnEntryLine[]): number {
  return lines.reduce((sum, line) => sum + (line.quantity ?? 0), 0);
}
