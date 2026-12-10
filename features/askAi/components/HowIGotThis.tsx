import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { AskAiStepResponse } from "../types";

const RUN_SQL_TOOL = "run_sql";

function PreviewTable({ step }: { step: AskAiStepResponse }) {
  if (!step.preview || step.preview.rows.length === 0) return null;
  return (
    <div className="overflow-x-auto rounded-md border" dir="ltr">
      <Table>
        <TableHeader>
          <TableRow>{step.preview.columns.map((column) => <TableHead key={column} className="text-xs">{column}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody>
          {step.preview.rows.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {row.map((value, column) => <TableCell key={column} className="text-xs">{value === null ? "—" : String(value)}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// Under each answer: every table the assistant read and query it ran, with the first rows that came back, so the person can check the figures.
export function HowIGotThis({ steps }: { steps: AskAiStepResponse[] }) {
  const { translateMessage } = useTranslation();
  if (steps.length === 0) return null;
  const queryCount = steps.filter((step) => step.tool === RUN_SQL_TOOL).length;
  return (
    <Collapsible className="rounded-lg border bg-muted/30">
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-muted-foreground">
        {translateMessage("askAi.howIGotThis", { steps: String(steps.length), queries: String(queryCount) })}
        <ChevronDown aria-hidden className="size-4" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className="space-y-3 px-3 pb-3">
          {steps.map((step, index) => (
            <li key={index} className="space-y-1.5 text-xs">
              <p className="font-medium">
                {index + 1}.{" "}
                {step.tool === RUN_SQL_TOOL
                  ? translateMessage("askAi.step.runSql")
                  : translateMessage("askAi.step.describeTable", { table: step.tableName ?? "" })}
                {step.succeeded && step.rowCount !== undefined && <span className="text-muted-foreground"> · {translateMessage("askAi.step.rows", { count: String(step.rowCount) })}</span>}
                {!step.succeeded && <span className="text-destructive"> · {translateMessage("askAi.step.failed")}</span>}
              </p>
              {step.sql && <pre className="overflow-x-auto whitespace-pre-wrap rounded-md bg-muted p-2 font-mono" dir="ltr">{step.sql}</pre>}
              {step.errorMessage && <p className="text-destructive" dir="ltr">{step.errorMessage}</p>}
              {step.preview && step.preview.rows.length > 0 && (
                <>
                  <p className="text-muted-foreground">{translateMessage("askAi.step.firstRows")}</p>
                  <PreviewTable step={step} />
                </>
              )}
            </li>
          ))}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}
