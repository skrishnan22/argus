"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MiniBarList } from "@/components/charts/mini-bar-list";
import { useInsightQuery } from "@/lib/hooks/use-insight-query";
import { GitBranch, Cpu, Sparkles, Building2, AlertTriangle } from "lucide-react";

interface ModeRow {
  mode: string;
  message_count: number;
}

interface ModelRow {
  model_id: string;
  provider_id: string;
  message_count: number;
}

interface VariantRow {
  variant: string;
  message_count: number;
}

interface ProviderRow {
  provider_id: string;
  message_count: number;
}

const MODE_COLORS: Record<string, string> = {
  build: "var(--color-chart-1)",
  plan: "var(--color-chart-2)",
  explore: "var(--color-chart-4)",
  general: "var(--color-chart-3)",
};

const VARIANT_COLORS: Record<string, string> = {
  default: "var(--color-chart-2)",
  xhigh: "var(--color-chart-6)",
  high: "var(--color-chart-4)",
  medium: "var(--color-chart-3)",
};

const PROVIDER_COLORS: Record<string, string> = {
  openai: "var(--color-chart-1)",
  google: "var(--color-chart-2)",
  anthropic: "var(--color-chart-5)",
  opencode: "var(--color-chart-6)",
};

export function ModeModelCards() {
  const { data: modeData, isLoading: modeLoading, error: modeError } =
    useInsightQuery<ModeRow>("modeDistribution");
  const { data: modelData, isLoading: modelLoading, error: modelError } =
    useInsightQuery<ModelRow>("modelDistribution");
  const { data: variantData, isLoading: variantLoading, error: variantError } =
    useInsightQuery<VariantRow>("variantDistribution");
  const { data: providerData, isLoading: providerLoading, error: providerError } =
    useInsightQuery<ProviderRow>("providerSplit");

  const isLoading = modeLoading || modelLoading || variantLoading || providerLoading;
  const queryError = modeError || modelError || variantError || providerError;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[280px] rounded-xl" />
        ))}
      </div>
    );
  }

  if (queryError) {
    return (
      <div className="rounded-xl border border-[var(--color-error)]/30 bg-[var(--color-error)]/5 p-4 text-sm">
        <div className="flex items-center gap-2 text-[var(--color-error)] font-medium">
          <AlertTriangle className="h-4 w-4" />
          Unable to load mode/model cards
        </div>
        <p className="mt-1 text-muted-foreground">{queryError}</p>
      </div>
    );
  }

  const modeItems = (modeData ?? []).slice(0, 6).map((row) => ({
    name: row.mode,
    value: row.message_count,
    color: MODE_COLORS[row.mode] || "var(--color-chart-1)",
  }));

  const totalModeMessages = (modeData ?? []).reduce((sum, row) => sum + row.message_count, 0);
  const topMode = modeItems[0];

  const modelItems = (modelData ?? []).slice(0, 6).map((row) => ({
    name: row.model_id.length > 20 ? row.model_id.slice(0, 18) + ".." : row.model_id,
    value: row.message_count,
    color: PROVIDER_COLORS[row.provider_id] || "var(--color-chart-2)",
  }));

  const totalModelMessages = (modelData ?? []).reduce((sum, row) => sum + row.message_count, 0);
  const topModel = modelItems[0];

  const variantItems = (variantData ?? []).map((row) => ({
    name: row.variant,
    value: row.message_count,
    color: VARIANT_COLORS[row.variant] || "var(--color-chart-4)",
  }));

  const totalVariantMessages = (variantData ?? []).reduce((sum, row) => sum + row.message_count, 0);
  const topVariant = variantItems[0];

  const providerItems = (providerData ?? []).map((row) => ({
    name: row.provider_id,
    value: row.message_count,
    color: PROVIDER_COLORS[row.provider_id] || "var(--color-chart-1)",
  }));

  const totalProviderMessages = (providerData ?? []).reduce((sum, row) => sum + row.message_count, 0);
  const topProvider = providerItems[0];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-muted-foreground" />
              Agent Modes
            </CardTitle>
            {topMode && totalModeMessages > 0 && (
              <p className="text-xs text-muted-foreground">
                {topMode.name} leads at {Math.round((topMode.value / totalModeMessages) * 100)}%
              </p>
            )}
          </CardHeader>
          <CardContent>
            <MiniBarList data={modeItems} maxItems={6} total={totalModeMessages} showPercent />
          </CardContent>
        </Card>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.05 }}
      >
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Cpu className="h-4 w-4 text-muted-foreground" />
              Top Models
            </CardTitle>
            {topModel && totalModelMessages > 0 && (
              <p className="text-xs text-muted-foreground">
                {topModel.name} drives {Math.round((topModel.value / totalModelMessages) * 100)}%
              </p>
            )}
          </CardHeader>
          <CardContent>
            <MiniBarList data={modelItems} maxItems={6} total={totalModelMessages} showPercent />
          </CardContent>
        </Card>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.1 }}
      >
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-muted-foreground" />
              Quality Variants
            </CardTitle>
            {topVariant && totalVariantMessages > 0 && (
              <p className="text-xs text-muted-foreground">
                {topVariant.name} is used in {Math.round((topVariant.value / totalVariantMessages) * 100)}% of turns
              </p>
            )}
          </CardHeader>
          <CardContent>
            <MiniBarList data={variantItems} maxItems={4} total={totalVariantMessages} showPercent />
          </CardContent>
        </Card>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.15 }}
      >
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              Providers
            </CardTitle>
            {topProvider && totalProviderMessages > 0 && (
              <p className="text-xs text-muted-foreground">
                {topProvider.name} serves {Math.round((topProvider.value / totalProviderMessages) * 100)}%
              </p>
            )}
          </CardHeader>
          <CardContent>
            <MiniBarList data={providerItems} maxItems={5} total={totalProviderMessages} showPercent />
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
