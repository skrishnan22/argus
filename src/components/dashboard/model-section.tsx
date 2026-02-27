"use client";

import { BarChart } from "@/components/charts/bar-chart";
import { DonutChart } from "@/components/charts/donut-chart";
import { Heatmap } from "@/components/charts/heatmap";
import { Skeleton } from "@/components/ui/skeleton";
import { useInsightQuery } from "@/lib/hooks/use-insight-query";
import { formatNumber } from "@/lib/utils";

interface ModelRow {
  model_id: string;
  provider_id: string;
  message_count: number;
  session_count: number;
  total_input_tokens: number;
  total_output_tokens: number;
}

interface ProviderRow {
  provider_id: string;
  message_count: number;
  total_input_tokens: number;
  total_output_tokens: number;
}

interface ModeModelRow {
  mode: string;
  model_id: string;
  message_count: number;
}

const PROVIDER_COLORS: Record<string, string> = {
  openai: "oklch(0.6 0.2 145)",
  google: "oklch(0.6 0.2 260)",
  anthropic: "oklch(0.65 0.2 35)",
  opencode: "oklch(0.6 0.2 300)",
  "kimi-for-coding": "oklch(0.65 0.2 165)",
  "moonshotai-cn": "oklch(0.7 0.18 200)",
};

export function ModelSection() {
  const { data: modelData, isLoading: modelLoading } =
    useInsightQuery<ModelRow>("modelDistribution");
  const { data: providerData, isLoading: providerLoading } =
    useInsightQuery<ProviderRow>("providerSplit");
  const { data: modeModelData, isLoading: modeModelLoading } =
    useInsightQuery<ModeModelRow>("modeModelCombinations");

  const isLoading = modelLoading || providerLoading || modeModelLoading;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Skeleton className="h-[400px] rounded-xl lg:col-span-5" />
        <Skeleton className="h-[400px] rounded-xl lg:col-span-3" />
        <Skeleton className="h-[400px] rounded-xl lg:col-span-4" />
      </div>
    );
  }

  const modelChartData = (modelData ?? []).slice(0, 10).map((row) => ({
    name: row.model_id.length > 25 ? row.model_id.slice(0, 22) + "..." : row.model_id,
    value: row.message_count,
  }));

  const providerChartData = (providerData ?? []).map((row) => ({
    name: row.provider_id,
    value: row.message_count,
    color: PROVIDER_COLORS[row.provider_id] || "oklch(0.6 0.15 250)",
  }));

  const totalMessages = providerChartData.reduce((sum, p) => sum + p.value, 0);

  // Transform for heatmap - truncate long model names
  const modes = [...new Set((modeModelData ?? []).map((r) => r.mode))].slice(0, 6);
  const models = [...new Set((modeModelData ?? []).map((r) => r.model_id))]
    .slice(0, 6)
    .map((m) => (m.length > 12 ? m.slice(0, 10) + ".." : m));

  const modelNameMap = new Map(
    [...new Set((modeModelData ?? []).map((r) => r.model_id))]
      .slice(0, 6)
      .map((m) => [m, m.length > 12 ? m.slice(0, 10) + ".." : m])
  );

  const heatmapData = (modeModelData ?? [])
    .filter((row) => modelNameMap.has(row.model_id) && modes.includes(row.mode))
    .map((row) => ({
      row: row.mode,
      col: modelNameMap.get(row.model_id) || row.model_id,
      value: row.message_count,
    }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Model & Provider Analysis</h2>
          <p className="text-sm text-muted-foreground">
            Distribution across models and providers
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5">
          <BarChart
            data={modelChartData}
            title="Model Usage"
            subtitle="Top 10 models by message count"
            layout="horizontal"
            color="var(--color-chart-1)"
            height={380}
            valueFormatter={formatNumber}
          />
        </div>

        <div className="lg:col-span-3">
          <DonutChart
            data={providerChartData}
            title="Provider Split"
            subtitle="Messages by provider"
            centerValue={totalMessages}
            centerLabel="total"
            innerRadius={50}
            outerRadius={75}
          />
        </div>

        <div className="lg:col-span-4">
          <Heatmap
            data={heatmapData}
            rows={modes}
            cols={models}
            title="Mode × Model"
            subtitle="Which models power which modes"
            colorScale="purple"
            valueFormatter={formatNumber}
          />
        </div>
      </div>
    </div>
  );
}
