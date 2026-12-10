"use client";

import { ArrowRightLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { handOverToTransfer } from "@/features/inventory/logic/transferHandover";
import { ApplicationRoutes } from "@/lib/constants/applicationRoutes";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { setSelectedStoreId } from "@/lib/session/selectedStoreStore";
import { useWorkingStoreId } from "@/lib/session/useWorkingStoreId";
import type { StockSizeRow } from "../logic/reportFigures";

// "Stock transfer" at the end of a Stock Position row: that item is opened on Stock Transfer Multi, where the receiving stores and quantities are typed.
// It is sent from the working store when that store has the item, otherwise from the store holding the most of it; that store becomes the working store.
export function TransferFromStockPosition({ line, stores }: { line: StockSizeRow; stores: readonly { id: string; name: string }[] }) {
  const { translateMessage } = useTranslation();
  const router = useRouter();
  const workingStoreId = useWorkingStoreId();
  const piecesIn = (storeId: string) => line.piecesByStore[storeId] ?? 0;
  const from = stores.find((store) => store.id === workingStoreId && piecesIn(store.id) > 0) ?? [...stores].sort((first, second) => piecesIn(second.id) - piecesIn(first.id))[0];
  const stockQuantity = from ? piecesIn(from.id) : 0;

  function openTransfer() {
    if (!from) return;
    handOverToTransfer({
      fromStoreId: from.id,
      items: [{ variantId: line.key, barcode: line.barcode, productName: line.productName, sizeCode: line.colorName ? `${line.sizeCode} · ${line.colorName}` : line.sizeCode, stockQuantity }],
    });
    setSelectedStoreId(from.id);
    router.push(ApplicationRoutes.stockTransferMulti);
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="print:hidden"
      onClick={openTransfer}
      disabled={stockQuantity <= 0}
      title={from && stockQuantity > 0 ? translateMessage("reports.stockPosition.transferFromStore", { store: from.name }) : undefined}
    >
      <ArrowRightLeft />
      {translateMessage("reports.stockPosition.transfer")}
    </Button>
  );
}
