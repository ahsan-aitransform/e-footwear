// The stock another screen asks to transfer (the "Stock transfer" button of Stock Position), carried to Stock Transfer Multi. It is kept in memory only,
// for the one move between the two screens: the transfer screen reads it when it opens and then forgets it.
import type { MultiTransferMatrixItem } from "./multiTransferRequest";

export type TransferHandover = { fromStoreId: string; items: MultiTransferMatrixItem[] };

let waiting: TransferHandover | null = null;

export function handOverToTransfer(handover: TransferHandover): void {
  waiting = handover;
}

export function readTransferHandover(): TransferHandover | null {
  return waiting;
}

export function clearTransferHandover(): void {
  waiting = null;
}
