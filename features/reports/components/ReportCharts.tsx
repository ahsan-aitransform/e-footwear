"use client";

import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SectionCard } from "@/components/layout/SectionCard";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { MONEY_DIGIT_GROUPING_LOCALE } from "@/lib/constants/moneyFormat";
import type { ChartPoint } from "../logic/reportFigures";

// The charts of the business reports. Marks follow the data-viz rules: bars at most 24px thick with 4px rounded data ends, one hairline grid, the legend
// only when two series are drawn, a tooltip that leads with the value, and colours only from the theme tokens (--viz-1, --viz-2). Each chart sits above the
// table of the same figures, so nothing is only in the picture.

export type ChartSeries = { key: "first" | "second"; name: string; colorVariable: "--viz-1" | "--viz-2" };

const compactFormatter = new Intl.NumberFormat(MONEY_DIGIT_GROUPING_LOCALE, { notation: "compact", maximumFractionDigits: 1 });
const MAXIMUM_BAR_THICKNESS = 24;
const COLUMN_CHART_HEIGHT = 288;
const RANKED_ROW_HEIGHT = 34;
const LABEL_MAXIMUM_LENGTH = 24;

function shortLabel(label: string): string {
  return label.length > LABEL_MAXIMUM_LENGTH ? `${label.slice(0, LABEL_MAXIMUM_LENGTH - 1)}…` : label;
}

const axisTick = { fill: "var(--muted-foreground)", fontSize: 12 };

// The panel a chart sits in: a title, an optional note under it, and the chart.
export function ChartCard({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <SectionCard title={title} description={note}>
      {children}
    </SectionCard>
  );
}

// One headline figure: a label and a value. Not a chart; the reports lead with a few of these.
export function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold" dir="ltr">
        {value}
      </p>
    </div>
  );
}

export function StatTiles({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{children}</div>;
}

// Names the series by a swatch of their colour. Drawn only for two or more series: one series is named by the title.
function ChartLegend({ series }: { series: readonly ChartSeries[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="mb-2 flex flex-wrap gap-4 text-sm" aria-label="Legend">
      {series.map((entry) => (
        <li key={entry.key} className="flex items-center gap-2">
          <span aria-hidden className="inline-block size-3 rounded-sm" style={{ backgroundColor: `var(${entry.colorVariable})` }} />
          {entry.name}
        </li>
      ))}
    </ul>
  );
}

type TooltipEntry = { dataKey?: string | number; value?: number | string; payload?: ChartPoint };

// The hover readout: the point's name, then one row per series with a short stroke of its colour, the value in strong text and the series name beside it.
function ChartTooltip({
  active,
  payload,
  series,
  formatValue,
}: {
  active?: boolean;
  payload?: readonly TooltipEntry[];
  series: readonly ChartSeries[];
  formatValue: (value: number) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="mb-1 text-muted-foreground">{point?.label}</p>
      {series.map((entry) => {
        const value = payload.find((item) => item.dataKey === entry.key)?.value;
        if (typeof value !== "number") return null;
        return (
          <p key={entry.key} className="flex items-center gap-2">
            <span aria-hidden className="inline-block h-0.5 w-3" style={{ backgroundColor: `var(${entry.colorVariable})` }} />
            <strong dir="ltr">{formatValue(value)}</strong>
            <span className="text-muted-foreground">{entry.name}</span>
          </p>
        );
      })}
    </div>
  );
}

// Columns over a row of periods or groups: one column per series at each point. The axis tells the amounts; the tooltip and the table below tell the exact ones.
export function ColumnChart({
  points,
  series,
  title,
  formatValue,
}: {
  points: readonly ChartPoint[];
  series: readonly ChartSeries[];
  title: string;
  formatValue: (value: number) => string;
}) {
  const { translateMessage } = useTranslation();
  return (
    <div>
      <ChartLegend series={series} />
      <div role="img" aria-label={translateMessage("reports.common.chartLabel", { title })} dir="ltr">
        <ResponsiveContainer width="100%" height={COLUMN_CHART_HEIGHT}>
          <BarChart data={[...points]} barGap={2} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: "var(--border)" }} minTickGap={12} />
            <YAxis tick={axisTick} tickLine={false} axisLine={false} width={48} tickFormatter={(value: number) => compactFormatter.format(value)} />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.5 }}
              content={(props) => <ChartTooltip active={props.active} payload={props.payload as readonly TooltipEntry[] | undefined} series={series} formatValue={formatValue} />}
            />
            {series.map((entry) => (
              <Bar key={entry.key} dataKey={entry.key} name={entry.name} fill={`var(${entry.colorVariable})`} maxBarSize={MAXIMUM_BAR_THICKNESS} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// Horizontal bars, largest first, each with its value at the tip: the way to compare parts of a whole by rank. One series, so no legend.
export function RankedBars({
  points,
  series,
  title,
  formatValue,
}: {
  points: readonly ChartPoint[];
  series: ChartSeries;
  title: string;
  formatValue: (value: number) => string;
}) {
  const { translateMessage } = useTranslation();
  const height = Math.max(points.length, 1) * RANKED_ROW_HEIGHT + 16;
  return (
    <div role="img" aria-label={translateMessage("reports.common.chartLabel", { title })} dir="ltr">
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={[...points]} layout="vertical" margin={{ top: 0, right: 72, bottom: 0, left: 0 }}>
          <XAxis type="number" hide />
          <YAxis dataKey="label" type="category" width={150} tick={{ ...axisTick, fill: "var(--foreground)" }} tickLine={false} axisLine={false} tickFormatter={shortLabel} interval={0} />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.5 }}
            content={(props) => <ChartTooltip active={props.active} payload={props.payload as readonly TooltipEntry[] | undefined} series={[series]} formatValue={formatValue} />}
          />
          <Bar dataKey={series.key} name={series.name} fill={`var(${series.colorVariable})`} maxBarSize={MAXIMUM_BAR_THICKNESS} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            <LabelList dataKey={series.key} position="right" fill="var(--foreground)" fontSize={12} formatter={(value: unknown) => (typeof value === "number" ? compactFormatter.format(value) : "")} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
