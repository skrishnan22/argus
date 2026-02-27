"use client";

import { BarChart } from "@/components/charts/bar-chart";
import { DonutChart } from "@/components/charts/donut-chart";
import { Heatmap } from "@/components/charts/heatmap";
import { Skeleton } from "@/components/ui/skeleton";
import { useInsightQuery } from "@/lib/hooks/use-insight-query";
import { formatNumber } from "@/lib/utils";

interface ModeRow {
  mode: string;
  message_count: number;
  session_count: number;
  total_input_tokens: number;
  total_output_tokens: number;
}

interface VariantRow {
  variant: string;
  message_count: number;
  session_count: number;
  total_input_tokens: number;
  total_output_tokens: number;
}

interface ModeVariantRow {
  mode: string;
  variant: string;
  message_count: number;
}

const VARIANT_COLORS: Record<string, string> = {
  default: "oklch(0.6 0.15 250)",
  xhigh: "oklch(0.55 0.2 300)",
  high: "oklch(0.6 0.2 260)",
  medium: "oklch(0.7 0.15 200)",
};

const MODE_COLORS: Record<string, string> = {
  build: "oklch(0.6 0.2 145)",
  plan: "oklch(0.6 0.2 260)",
  general: "oklch(0.65 0.15 200)",
  explore: "oklch(0.7 0.18 85)",
};

export function ModeVariantSection() {
  const { data: modeData, isLoading: modeLoading } =
    useInsightQuery<ModeRow>("modeDistribution");
  const { data: variantData, isLoading: variantLoading } =
    useInsightQuery<VariantRow>("variantDistribution");
  const { data: matrixData, isLoading: matrixLoading } =
    useInsightQuery<ModeVariantRow>("modeVariantCombinations");

  const isLoading = modeLoading || variantLoading || matrixLoading;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Skeleton className="h-[420px] rounded-xl lg:col-span-5" />
        <Skeleton className="h-[420px] rounded-xl lg:col-span-3" />
        <Skeleton className="h-[420px] rounded-xl lg:col-span-4" />
      </div>
    );
  }

  // Core modes for donut chart
  const coreModes = ["build", "plan", "general", "explore"];
  const coreModesData = (modeData ?? [])
    .filter((row) => coreModes.includes(row.mode))
    .map((row) => ({
      name: row.mode,
      value: row.message_count,
      color: MODE_COLORS[row.mode],
    }));

  // Specialized agents for bar chart
  const specializedData = (modeData ?? [])
    .filter((row) => !coreModes.includes(row.mode))
    .slice(0, 8)
    .map((row) => ({
      name: row.mode.length > 20 ? row.mode.slice(0, 18) + ".." : row.mode,
      value: row.message_count,
    }));

  // Variant donut
  const variantChartData = (variantData ?? []).map((row) => ({
    name: row.variant,
    value: row.message_count,
    color: VARIANT_COLORS[row.variant] || "oklch(0.6 0.15 250)",
  }));

  const totalVariantMessages = variantChartData.reduce((sum, v) => sum + v.value, 0);

  // Transform for heatmap
  const modes = [...new Set((matrixData ?? []).map((r) => r.mode))]
    .filter((m) => coreModes.includes(m))
    .slice(0, 6);
  const variants = ["default", "xhigh", "high", "medium"].filter((v) =>
    (matrixData ?? []).some((r) => r.variant === v)
  );
  const heatmapData = (matrixData ?? [])
    .filter((row) => modes.includes(row.mode) && variants.includes(row.variant))
    .map((row) => ({
      row: row.mode,
      col: row.variant,
      value: row.message_count,
    }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Mode & Variant Analysis</h2>
          <p className="text-sm text-muted-foreground">
            Agent modes and quality variants distribution
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Core Modes + Specialized Agents */}
        <div className="lg:col-span-5 space-y-4">
          <DonutChart
            data={coreModesData}
            title="Core Modes"
            subtitle="Primary agent operating modes"
            centerValue={coreModesData.reduce((s, d) => s + d.value, 0)}
            centerLabel="messages"
            innerRadius={45}
            outerRadius={70}
          />

          {specializedData.length > 0 && (
            <BarChart
              data={specializedData}
              title="Specialized Agents"
              subtitle="Domain-specific modes"
              layout="horizontal"
              color="var(--color-chart-7)"
              height={180}
              valueFormatter={formatNumber}
            />
          )}
        </div>

        {/* Variant Distribution */}
        <div className="lg:col-span-3">
          <DonutChart
            data={variantChartData}
            title="Quality Variants"
            subtitle="Processing quality tiers"
            centerValue={totalVariantMessages}
            centerLabel="total"
            innerRadius={50}
            outerRadius={75}
          />
        </div>

        {/* Mode x Variant Heatmap */}
        <div className="lg:col-span-4">
          <Heatmap
            data={heatmapData}
            rows={modes}
            cols={variants}
            title="Mode × Variant Matrix"
            subtitle="Quality tier usage by mode"
            colorScale="orange"
            valueFormatter={formatNumber}
          />
        </div>
      </div>
    </div>
  );
}
