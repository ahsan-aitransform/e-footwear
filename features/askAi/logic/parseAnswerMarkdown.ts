// A small reader for the markdown the language model writes in its answers: paragraphs, headings, lists, tables and **bold** / *italic* /
// `code`. Links, images and HTML are not supported on purpose: they are shown as plain text, so an answer can never put a link or markup on
// the screen. (No markdown package is used: the frontend adds no runtime libraries.)

export type InlineStyle = "plain" | "bold" | "italic" | "code";
export type InlinePiece = { text: string; style: InlineStyle };

export type AnswerBlock =
  | { kind: "paragraph"; pieces: InlinePiece[] }
  | { kind: "heading"; pieces: InlinePiece[] }
  | { kind: "list"; ordered: boolean; items: InlinePiece[][] }
  | { kind: "table"; header: InlinePiece[][]; rows: InlinePiece[][][]; isNumericColumn: boolean[] };

const INLINE_TOKEN = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
const HEADING = /^#{1,6}\s+(.*)$/;
const LIST_ITEM = /^\s*(?:([-*+])|(\d+)[.)])\s+(.*)$/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
// "Rs 4,999", "1,234", "-15", "12.5%", "2.000": a column of these is aligned to the end
const NUMBER_LIKE = /^(rs\.?\s*)?[-+]?[\d,]+(\.\d+)?\s*%?$/i;

export function parseInline(text: string): InlinePiece[] {
  const pieces: InlinePiece[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE_TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) pieces.push({ text: text.slice(last, index), style: "plain" });
    const token = match[0];
    if (token.startsWith("**") || token.startsWith("__")) pieces.push({ text: token.slice(2, -2), style: "bold" });
    else if (token.startsWith("`")) pieces.push({ text: token.slice(1, -1), style: "code" });
    else pieces.push({ text: token.slice(1, -1), style: "italic" });
    last = index + token.length;
  }
  if (last < text.length) pieces.push({ text: text.slice(last), style: "plain" });
  return pieces;
}

function tableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

const isTableLine = (line: string) => line.trim().startsWith("|");

export function parseAnswerMarkdown(markdown: string): AnswerBlock[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: AnswerBlock[] = [];
  let paragraph: string[] = [];
  const endParagraph = () => {
    if (paragraph.length > 0) blocks.push({ kind: "paragraph", pieces: parseInline(paragraph.join(" ")) });
    paragraph = [];
  };

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line.trim().length === 0) {
      endParagraph();
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      endParagraph();
      blocks.push({ kind: "heading", pieces: parseInline(heading[1]) });
      continue;
    }
    if (isTableLine(line) && index + 1 < lines.length && TABLE_SEPARATOR.test(lines[index + 1])) {
      endParagraph();
      const header = tableCells(line);
      const rows: string[][] = [];
      index += 2;
      while (index < lines.length && isTableLine(lines[index])) rows.push(tableCells(lines[index++]));
      index--;
      const isNumericColumn = header.map(
        (_, column) => rows.length > 0 && rows.every((row) => (row[column] ?? "").length === 0 || NUMBER_LIKE.test((row[column] ?? "").replace(/\*/g, ""))),
      );
      blocks.push({
        kind: "table",
        header: header.map(parseInline),
        rows: rows.map((row) => header.map((_, column) => parseInline(row[column] ?? ""))),
        isNumericColumn,
      });
      continue;
    }
    const listItem = LIST_ITEM.exec(line);
    if (listItem) {
      endParagraph();
      const ordered = listItem[2] !== undefined;
      const items: InlinePiece[][] = [parseInline(listItem[3])];
      while (index + 1 < lines.length) {
        const next = LIST_ITEM.exec(lines[index + 1]);
        if (!next || (next[2] !== undefined) !== ordered) break;
        items.push(parseInline(next[3]));
        index++;
      }
      blocks.push({ kind: "list", ordered, items });
      continue;
    }
    paragraph.push(line.trim());
  }
  endParagraph();
  return blocks;
}
