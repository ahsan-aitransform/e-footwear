"use client";

import { useLayoutEffect, useRef } from "react";
import { SalePrintFormatCodes, type SalePrintFormatCode } from "../types/saleTypes";

const pageRuleByFormat: Record<SalePrintFormatCode, string> = {
  // No size: the receipt goes on whatever paper the printer holds. No margin: that leaves the browser no room for its date, title, address and
  // page number. Where the paper is wider than a roll, the receipt is placed in the middle of it (SaleDocumentPrint.module.css).
  [SalePrintFormatCodes.thermal]: "@page { margin: 0; }",
  [SalePrintFormatCodes.a4]: "@page { size: A4; margin: 10mm; }",
  [SalePrintFormatCodes.a5]: "@page { size: A5; margin: 8mm; }",
};

// Tells the browser how to lay the sheets that stand beside it on paper.
export function PrintPageRule({ formatCode }: Readonly<{ formatCode: SalePrintFormatCode }>) {
  const styleReference = useRef<HTMLStyleElement>(null);

  useLayoutEffect(() => {
    const style = styleReference.current;
    if (!style) return;
    style.textContent = pageRuleByFormat[formatCode];
    // A page that was left is only hidden and its styles still count: its rule must not decide the paper of the next page.
    return () => {
      style.textContent = "";
    };
  }, [formatCode]);

  return <style ref={styleReference} />;
}
