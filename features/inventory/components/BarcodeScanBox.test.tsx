import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/api/apiRequest";
import { BarcodeScanBox } from "./BarcodeScanBox";

vi.mock("@/lib/api/apiRequest", () => ({ apiRequest: vi.fn() }));

const sizeOf = (sizeCode: string) => ({ variantId: `v${sizeCode}`, productCode: "7", productName: "Sandal", barcode: `7S${sizeCode}`, sizeCode, colorName: null });
const answerSizes = (data: unknown[]) => vi.mocked(apiRequest).mockResolvedValue({ ok: true, status: 200, data });

describe("BarcodeScanBox", () => {
  beforeEach(() => vi.mocked(apiRequest).mockReset());

  it("lists the items under a typed product code without counting, and counts the chosen one", async () => {
    answerSizes([sizeOf("40"), sizeOf("41")]);
    const onScan = vi.fn(async () => true);
    const user = userEvent.setup();
    render(<BarcodeScanBox onScan={onScan} maximumQuantity={10} />);

    await user.type(screen.getByRole("textbox"), "7{Enter}");
    const chosen = await screen.findByRole("button", { name: /7S41/ });
    expect(screen.getByRole("button", { name: /7S40/ })).toBeInTheDocument();
    expect(onScan).not.toHaveBeenCalled();

    answerSizes([]);
    await user.click(chosen);

    expect(onScan).toHaveBeenCalledExactlyOnceWith("7S41", 1);
    expect(screen.queryByRole("button", { name: /7S40/ })).not.toBeInTheDocument();
  });

  it.each([
    ["the barcode as typed", [], "7S40"],
    ["the only item of a product code", [sizeOf("40")], "7"],
  ])("counts %s at once", async (_description, sizes, typed) => {
    answerSizes(sizes);
    const onScan = vi.fn(async () => true);
    const user = userEvent.setup();
    render(<BarcodeScanBox onScan={onScan} maximumQuantity={10} />);

    await user.type(screen.getByRole("textbox"), `${typed}{Enter}`);

    await vi.waitFor(() => expect(onScan).toHaveBeenCalledExactlyOnceWith("7S40", 1));
  });
});
