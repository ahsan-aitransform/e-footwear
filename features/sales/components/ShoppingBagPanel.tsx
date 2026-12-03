"use client";

import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/lib/i18n/useTranslation";

const MAXIMUM_BAGS_PER_SALE = 100;

// How many free shopping bags go with this sale. They add nothing to the bill; saving the sale takes them out of the store's bag stock.
// A sale takes no more bags than the pieces it sells. `availableCount` is undefined until the stock is known, and nothing can be added before that.
export function ShoppingBagPanel({
  count,
  availableCount,
  itemCount,
  onCountChange,
}: Readonly<{ count: number; availableCount: number | undefined; itemCount: number; onCountChange: (count: number) => void }>) {
  const { translateMessage } = useTranslation();
  const maximum = Math.min(MAXIMUM_BAGS_PER_SALE, availableCount ?? 0, Math.floor(itemCount));
  const change = (next: number) => onCountChange(Math.max(0, Math.min(maximum, Math.trunc(next) || 0)));
  const isShort = availableCount !== undefined && count > availableCount;
  // items can be taken off the sale after the bags were chosen
  const isMoreThanItems = count > itemCount;

  return (
    <div className="space-y-1.5 print:hidden" data-testid="sale-shopping-bags">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor="sale-shopping-bags">{translateMessage("sales.bags.label")}</Label>
        {availableCount !== undefined && <span className="text-xs text-muted-foreground">{translateMessage("sales.bags.inStock", { count: availableCount })}</span>}
      </div>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="icon" aria-label={translateMessage("sales.bags.fewer")} disabled={count <= 0} onClick={() => onCountChange(Math.max(0, Math.min(maximum, count - 1)))}>
          <Minus />
        </Button>
        <Input id="sale-shopping-bags" className="w-20 text-center" type="number" inputMode="numeric" min={0} max={maximum} step={1} dir="ltr" value={count} onChange={(event) => change(Number(event.target.value))} onFocus={(event) => event.target.select()} />
        <Button type="button" variant="outline" size="icon" aria-label={translateMessage("sales.bags.more")} disabled={count >= maximum} onClick={() => change(count + 1)}>
          <Plus />
        </Button>
      </div>
      {isShort && <p className="text-sm text-destructive">{translateMessage("sales.bags.notEnough", { count: availableCount })}</p>}
      {isMoreThanItems && <p className="text-sm text-destructive">{translateMessage("sales.bags.moreThanItems", { count: itemCount })}</p>}
    </div>
  );
}
