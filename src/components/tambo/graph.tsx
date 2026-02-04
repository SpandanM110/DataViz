"use client";

import { cn } from "@/lib/utils";
import { cva } from "class-variance-authority";
import * as React from "react";
import * as RechartsCore from "recharts";
import { z } from "zod";

/**
 * Type for graph variant
 */
type GraphVariant = "default" | "solid" | "bordered";

/**
 * Type for graph size
 */
type GraphSize = "default" | "sm" | "lg";

/**
 * Variants for the Graph component
 */
export const graphVariants = cva(
  "w-full rounded-lg overflow-hidden transition-all duration-200",
  {
    variants: {
      variant: {
        default: "bg-background",
        solid: [
          "shadow-lg shadow-zinc-900/10 dark:shadow-zinc-900/20",
          "bg-muted",
        ].join(" "),
        bordered: ["border-2", "border-border"].join(" "),
      },
      size: {
        default: "h-64",
        sm: "h-48",
        lg: "h-96",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

/**
 * Props for the error boundary
 */
interface GraphErrorBoundaryProps {
  children: React.ReactNode;
  className?: string;
  variant?: GraphVariant;
  size?: GraphSize;
}

/**
 * Error boundary for catching rendering errors in the Graph component
 */
class GraphErrorBoundary extends React.Component<
  GraphErrorBoundaryProps,
  { hasError: boolean; error?: Error }
> {
  constructor(props: GraphErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Error rendering chart:", error, errorInfo);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          className={cn(
            graphVariants({
              variant: this.props.variant,
              size: this.props.size,
            }),
            this.props.className,
          )}
        >
          <div className="p-4 flex items-center justify-center h-full">
            <div className="text-destructive text-center">
              <p className="font-medium">Error loading chart</p>
              <p className="text-sm mt-1">
                An error occurred while rendering. Please try again.
              </p>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Zod schema for GraphData
 */
export const graphDataSchema = z.object({
  type: z.enum(["bar", "line", "pie", "scatter", "box", "heatmap"]).describe("Type of graph to render"),
  labels: z.array(z.string()).optional().default([]).describe("Labels for the graph"),
  datasets: z
    .array(
      z.object({
        label: z.string().describe("Label for the dataset"),
        data: z.array(z.number()).describe("Data points for the dataset"),
        color: z.string().optional().describe("Optional color for the dataset"),
      }),
    )
    .optional()
    .default([])
    .describe("Data for the graph"),
  scatterPoints: z
    .array(z.object({ x: z.number(), y: z.number(), name: z.string().optional() }))
    .optional()
    .describe("For scatter: array of { x, y [, name] }"),
  boxData: z
    .array(
      z.object({
        name: z.string(),
        min: z.number(),
        q1: z.number(),
        median: z.number(),
        q3: z.number(),
        max: z.number(),
      })
    )
    .optional()
    .describe("For box plot: per-category min/q1/median/q3/max"),
  heatmap: z
    .object({
      rows: z.array(z.string()),
      cols: z.array(z.string()),
      values: z.array(z.array(z.number())),
    })
    .optional()
    .describe("For heatmap: row labels, column labels, and 2D values"),
});

/**
 * Zod schema for Graph
 */
export const graphSchema = z.object({
  data: graphDataSchema.describe(
    "Data object containing chart configuration and values",
  ),
  title: z.string().describe("Title for the chart"),
  showLegend: z
    .boolean()
    .optional()
    .describe("Whether to show the legend (default: true)"),
  variant: z
    .enum(["default", "solid", "bordered"])
    .optional()
    .describe("Visual style variant of the graph"),
  size: z
    .enum(["default", "sm", "lg"])
    .optional()
    .describe("Size of the graph"),
  className: z
    .string()
    .optional()
    .describe("Additional CSS classes for styling"),
});

/**
 * TypeScript type inferred from the Zod schema
 */
export type GraphProps = z.infer<typeof graphSchema>;

/**
 * TypeScript type inferred from the Zod schema
 */
export type GraphDataType = z.infer<typeof graphDataSchema>;

/**
 * Default colors for the Graph component.
 *
 * Color handling: our v4 theme defines CSS variables like `--border`,
 * `--muted-foreground`, and `--chart-1` as full OKLCH color values in
 * `globals-v4.css`, so we pass them directly as `var(--token)` to
 * Recharts/SVG props instead of wrapping them in `hsl()`/`oklch()`.
 */
const defaultColors = [
  "hsl(220, 100%, 62%)", // Blue
  "hsl(160, 82%, 47%)", // Green
  "hsl(32, 100%, 62%)", // Orange
  "hsl(340, 82%, 66%)", // Pink
];

/**
 * A component that renders various types of charts using Recharts
 * @component
 * @example
 * ```tsx
 * <Graph
 *   data={{
 *     type: "bar",
 *     labels: ["Jan", "Feb", "Mar"],
 *     datasets: [{
 *       label: "Sales",
 *       data: [100, 200, 300]
 *     }]
 *   }}
 *   title="Monthly Sales"
 *   variant="solid"
 *   size="lg"
 *   className="custom-styles"
 * />
 * ```
 */
export const Graph = React.forwardRef<HTMLDivElement, GraphProps>(
  (
    { className, variant, size, data, title, showLegend = true, ...props },
    ref,
  ) => {
    // Use larger size for pie charts by default to give them more room
    const effectiveSize = size ?? (data?.type === "pie" ? "lg" : "default");

    // If no data received yet, show loading
    if (!data) {
      return (
        <div
          ref={ref}
          className={cn(graphVariants({ variant, size: effectiveSize }), className)}
          {...props}
        >
          <div className="p-4 h-full flex items-center justify-center">
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <div className="flex items-center gap-1 h-4">
                <span className="w-2 h-2 bg-current rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                <span className="w-2 h-2 bg-current rounded-full animate-bounce [animation-delay:-0.2s]"></span>
                <span className="w-2 h-2 bg-current rounded-full animate-bounce [animation-delay:-0.1s]"></span>
              </div>
              <span className="text-sm">Awaiting data...</span>
            </div>
          </div>
        </div>
      );
    }

    const labels = data.labels ?? [];
    const datasets = data.datasets ?? [];
    const hasValidStructure =
      data.type &&
      (data.type === "scatter"
        ? Array.isArray(data.scatterPoints) && (data.scatterPoints?.length ?? 0) > 0
        : data.type === "heatmap"
          ? data.heatmap?.rows?.length && data.heatmap?.cols?.length
          : data.type === "box"
            ? Array.isArray(data.boxData) && (data.boxData?.length ?? 0) > 0
            : Array.isArray(labels) &&
              Array.isArray(datasets) &&
              labels.length > 0 &&
              datasets.length > 0);

    if (!hasValidStructure) {
      return (
        <div
          ref={ref}
          className={cn(graphVariants({ variant, size: effectiveSize }), className)}
          {...props}
        >
          <div className="p-4 h-full flex items-center justify-center">
            <div className="text-muted-foreground text-center">
              <p className="text-sm">Building chart...</p>
            </div>
          </div>
        </div>
      );
    }

    const validDatasets = (data.datasets ?? []).filter(
      (dataset) =>
        dataset.label &&
        dataset.data &&
        Array.isArray(dataset.data) &&
        dataset.data.length > 0,
    );

    const maxDataPoints =
      labels.length > 0 && validDatasets.length > 0
        ? Math.min(labels.length, Math.min(...validDatasets.map((d) => d.data.length)))
        : 0;

    const chartData =
      maxDataPoints > 0
        ? labels.slice(0, maxDataPoints).map((label, index) => ({
            name: label,
            ...Object.fromEntries(
              validDatasets.map((dataset) => [dataset.label, dataset.data[index] ?? 0]),
            ),
          }))
        : [];

    const renderChart = () => {
      if (data.type === "scatter" && data.scatterPoints?.length) {
        const scatterData = data.scatterPoints.map((p) => ({ ...p, x: p.x, y: p.y }));
        return (
          <RechartsCore.ScatterChart>
            <RechartsCore.CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <RechartsCore.XAxis dataKey="x" type="number" stroke="var(--muted-foreground)" />
            <RechartsCore.YAxis dataKey="y" type="number" stroke="var(--muted-foreground)" />
            <RechartsCore.Tooltip
              cursor={{ strokeDasharray: "3 3" }}
              contentStyle={{
                backgroundColor: "white",
                border: "1px solid #e5e7eb",
                borderRadius: "var(--radius)",
              }}
            />
            <RechartsCore.Scatter name="Points" data={scatterData} fill={defaultColors[0]} />
          </RechartsCore.ScatterChart>
        );
      }

      if (data.type === "box" && data.boxData?.length) {
        const boxChartData = data.boxData.map((d) => ({
          name: d.name,
          min: d.min,
          q1: d.q1,
          median: d.median,
          q3: d.q3,
          max: d.max,
        }));
        return (
          <RechartsCore.BarChart data={boxChartData} layout="vertical" margin={{ left: 20, right: 20 }}>
            <RechartsCore.CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <RechartsCore.XAxis type="number" stroke="var(--muted-foreground)" />
            <RechartsCore.YAxis dataKey="name" type="category" width={100} stroke="var(--muted-foreground)" />
            <RechartsCore.Tooltip
              contentStyle={{
                backgroundColor: "white",
                border: "1px solid #e5e7eb",
                borderRadius: "var(--radius)",
              }}
              content={({ payload }) => {
                const p = payload?.[0]?.payload as { name: string; min: number; q1: number; median: number; q3: number; max: number } | undefined;
                if (!p) return null;
                return (
                  <div className="rounded border bg-background p-2 text-xs shadow-md">
                    <div className="font-medium">{p.name}</div>
                    <div className="mt-1 space-y-0.5 text-muted-foreground">
                      <div>Min: {p.min}</div>
                      <div>Q1: {p.q1}</div>
                      <div>Median: {p.median}</div>
                      <div>Q3: {p.q3}</div>
                      <div>Max: {p.max}</div>
                    </div>
                  </div>
                );
              }}
            />
            <RechartsCore.Bar dataKey="median" fill={defaultColors[0]} radius={[0, 4, 4, 0]} />
          </RechartsCore.BarChart>
        );
      }

      if (data.type === "heatmap" && data.heatmap) {
        const { rows, cols, values } = data.heatmap;
        const flat = values.flat();
        const minVal = flat.length ? Math.min(...flat) : 0;
        const maxVal = flat.length ? Math.max(...flat) : 1;
        const range = maxVal - minVal || 1;
        return (
          <div className="overflow-auto">
            <div className="inline-grid gap-px text-xs" style={{ gridTemplateColumns: `auto repeat(${cols.length}, minmax(2rem, 1fr))` }}>
              <div className="p-1 font-medium text-muted-foreground" />
              {cols.map((c) => (
                <div key={c} className="p-1 font-medium text-muted-foreground truncate text-center">
                  {c}
                </div>
              ))}
              {rows.map((row, ri) => (
                <React.Fragment key={row}>
                  <div className="p-1 font-medium text-muted-foreground truncate">{row}</div>
                  {cols.map((_, ci) => {
                    const v = values[ri]?.[ci] ?? 0;
                    const pct = (v - minVal) / range;
                    const hue = 220 - pct * 220;
                    return (
                      <div
                        key={`${ri}-${ci}`}
                        className="p-1 text-center rounded min-w-[2rem]"
                        style={{ backgroundColor: `hsl(${hue}, 70%, 50%)`, color: "white" }}
                        title={`${v}`}
                      >
                        {typeof v === "number" && (v > 999 || (v < 0.01 && v > 0)) ? v.toExponential(1) : String(v)}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
        );
      }

      if (!["bar", "line", "pie"].includes(data.type)) {
        return (
          <div className="h-full flex items-center justify-center">
            <div className="text-muted-foreground text-center">
              <p className="text-sm">Unsupported chart type: {data.type}</p>
            </div>
          </div>
        );
      }

      switch (data.type) {
        case "bar":
          return (
            <RechartsCore.BarChart data={chartData}>
              <RechartsCore.CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--border)"
              />
              <RechartsCore.XAxis
                dataKey="name"
                stroke="var(--muted-foreground)"
                axisLine={false}
                tickLine={false}
              />
              <RechartsCore.YAxis
                stroke="var(--muted-foreground)"
                axisLine={false}
                tickLine={false}
              />
              <RechartsCore.Tooltip
                cursor={{
                  fill: "var(--muted-foreground)",
                  fillOpacity: 0.1,
                  radius: 4,
                }}
                contentStyle={{
                  backgroundColor: "white",
                  border: "1px solid #e5e7eb",
                  borderRadius: "var(--radius)",
                  color: "var(--foreground)",
                }}
              />
              {showLegend && (
                <RechartsCore.Legend
                  wrapperStyle={{
                    color: "var(--foreground)",
                  }}
                />
              )}
              {validDatasets.map((dataset, index) => (
                <RechartsCore.Bar
                  key={dataset.label}
                  dataKey={dataset.label}
                  fill={
                    dataset.color ?? defaultColors[index % defaultColors.length]
                  }
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </RechartsCore.BarChart>
          );

        case "line":
          return (
            <RechartsCore.LineChart data={chartData}>
              <RechartsCore.CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--border)"
              />
              <RechartsCore.XAxis
                dataKey="name"
                stroke="var(--muted-foreground)"
                axisLine={false}
                tickLine={false}
              />
              <RechartsCore.YAxis
                stroke="var(--muted-foreground)"
                axisLine={false}
                tickLine={false}
              />
              <RechartsCore.Tooltip
                cursor={{
                  stroke: "var(--muted)",
                  strokeWidth: 2,
                  strokeOpacity: 0.3,
                }}
                contentStyle={{
                  backgroundColor: "white",
                  border: "1px solid #e5e7eb",
                  borderRadius: "var(--radius)",
                  color: "var(--foreground)",
                }}
              />
              {showLegend && (
                <RechartsCore.Legend
                  wrapperStyle={{
                    color: "var(--foreground)",
                  }}
                />
              )}
              {validDatasets.map((dataset, index) => (
                <RechartsCore.Line
                  key={dataset.label}
                  type="monotone"
                  dataKey={dataset.label}
                  stroke={
                    dataset.color ?? defaultColors[index % defaultColors.length]
                  }
                  dot={false}
                />
              ))}
            </RechartsCore.LineChart>
          );

        case "pie": {
          const pieDataset = validDatasets[0];
          if (!pieDataset) {
            return (
              <div className="h-full flex items-center justify-center">
                <div className="text-muted-foreground text-center">
                  <p className="text-sm">No valid dataset for pie chart</p>
                </div>
              </div>
            );
          }

          return (
            <RechartsCore.PieChart>
              <RechartsCore.Pie
                data={pieDataset.data
                  .slice(0, maxDataPoints)
                  .map((value, index) => ({
                    name: labels[index],
                    value,
                    fill: defaultColors[index % defaultColors.length],
                  }))}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                labelLine={false}
                outerRadius={80}
                fill="#8884d8"
              />
              <RechartsCore.Tooltip
                contentStyle={{
                  backgroundColor: "white",
                  border: "1px solid #e5e7eb",
                  borderRadius: "var(--radius)",
                  color: "var(--foreground)",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
                }}
                itemStyle={{
                  color: "var(--foreground)",
                }}
                labelStyle={{
                  color: "var(--foreground)",
                }}
              />
              {showLegend && (
                <RechartsCore.Legend
                  wrapperStyle={{
                    color: "var(--foreground)",
                  }}
                />
              )}
            </RechartsCore.PieChart>
          );
        }
      }
    };

    return (
      <GraphErrorBoundary className={className} variant={variant} size={effectiveSize}>
        <div
          ref={ref}
          className={cn(graphVariants({ variant, size: effectiveSize }), className)}
          {...props}
        >
          <div className="p-4 h-full">
            {title && (
              <h3 className="text-lg font-medium mb-4 text-foreground">
                {title}
              </h3>
            )}
            <div className="w-full h-[calc(100%-2rem)]">
              <RechartsCore.ResponsiveContainer width="100%" height="100%">
                {renderChart()}
              </RechartsCore.ResponsiveContainer>
            </div>
          </div>
        </div>
      </GraphErrorBoundary>
    );
  },
);
Graph.displayName = "Graph";
