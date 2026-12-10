import { Fragment } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { parseAnswerMarkdown, type InlinePiece } from "../logic/parseAnswerMarkdown";

function Inline({ pieces }: { pieces: InlinePiece[] }) {
  return (
    <>
      {pieces.map((piece, index) => {
        if (piece.style === "bold") return <strong key={index} className="font-semibold">{piece.text}</strong>;
        if (piece.style === "italic") return <em key={index}>{piece.text}</em>;
        if (piece.style === "code") return <code key={index} className="rounded bg-muted px-1 py-0.5 text-xs" dir="ltr">{piece.text}</code>;
        return <Fragment key={index}>{piece.text}</Fragment>;
      })}
    </>
  );
}

// The assistant's answer: the few markdown shapes the model uses, drawn with the design system. Text only, never HTML or links.
export function AnswerMarkdown({ markdown }: { markdown: string }) {
  const blocks = parseAnswerMarkdown(markdown);
  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {blocks.map((block, index) => {
        switch (block.kind) {
          case "heading":
            return <p key={index} className="font-semibold"><Inline pieces={block.pieces} /></p>;
          case "paragraph":
            return <p key={index}><Inline pieces={block.pieces} /></p>;
          case "list": {
            const ListTag = block.ordered ? "ol" : "ul";
            return (
              <ListTag key={index} className={cn("space-y-1 ps-5", block.ordered ? "list-decimal" : "list-disc")}>
                {block.items.map((item, itemIndex) => <li key={itemIndex}><Inline pieces={item} /></li>)}
              </ListTag>
            );
          }
          case "table":
            return (
              <div key={index} className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {block.header.map((cell, column) => (
                        <TableHead key={column} className={block.isNumericColumn[column] ? "text-end" : "text-start"}><Inline pieces={cell} /></TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {block.rows.map((row, rowIndex) => (
                      <TableRow key={rowIndex}>
                        {row.map((cell, column) => (
                          <TableCell key={column} className={block.isNumericColumn[column] ? "text-end tabular-nums" : "text-start"}>
                            <Inline pieces={cell} />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            );
        }
      })}
    </div>
  );
}
