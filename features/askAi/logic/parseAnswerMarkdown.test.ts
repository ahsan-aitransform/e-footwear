import { describe, expect, it } from "vitest";
import { parseAnswerMarkdown, parseInline } from "./parseAnswerMarkdown";

describe("parseInline", () => {
  it("splits bold, italic and code from plain text", () => {
    expect(parseInline("Sold **12 pairs** of *Peshawari* in `Main`")).toEqual([
      { text: "Sold ", style: "plain" },
      { text: "12 pairs", style: "bold" },
      { text: " of ", style: "plain" },
      { text: "Peshawari", style: "italic" },
      { text: " in ", style: "plain" },
      { text: "Main", style: "code" },
    ]);
  });

  it("keeps links and HTML as plain text", () => {
    expect(parseInline("[click](https://example.test) <b>x</b>")).toEqual([{ text: "[click](https://example.test) <b>x</b>", style: "plain" }]);
  });
});

describe("parseAnswerMarkdown", () => {
  it("reads headings, paragraphs and both kinds of list", () => {
    const blocks = parseAnswerMarkdown("## Top sellers\nThese sold best\nlast month.\n\n- Shoe A\n- Shoe B\n\n1. First\n2. Second");
    expect(blocks.map((block) => block.kind)).toEqual(["heading", "paragraph", "list", "list"]);
    expect(blocks[1]).toEqual({ kind: "paragraph", pieces: [{ text: "These sold best last month.", style: "plain" }] });
    expect(blocks[2]).toMatchObject({ kind: "list", ordered: false, items: [[{ text: "Shoe A" }], [{ text: "Shoe B" }]] });
    expect(blocks[3]).toMatchObject({ kind: "list", ordered: true });
  });

  it("reads a table and marks the number columns", () => {
    const [table] = parseAnswerMarkdown("| Product | Pairs | Sales |\n|---|--:|--:|\n| Shoe A | 12 | Rs 4,999 |\n| Shoe B | 3 | Rs 1,200.50 |");
    expect(table.kind).toBe("table");
    if (table.kind !== "table") return;
    expect(table.header.map((cell) => cell[0].text)).toEqual(["Product", "Pairs", "Sales"]);
    expect(table.rows).toHaveLength(2);
    expect(table.isNumericColumn).toEqual([false, true, true]);
  });

  it("treats lines starting with | but no separator line as a paragraph", () => {
    expect(parseAnswerMarkdown("| not a table")[0].kind).toBe("paragraph");
  });
});
