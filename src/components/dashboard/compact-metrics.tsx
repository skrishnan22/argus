"use client";

import { motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { useInsightQuery } from "@/lib/hooks/use-insight-query";
import { formatNumber, formatCurrency, formatPercent } from "@/lib/utils";
import {
  Layers,
  MessageSquare,
  Wrench,
  Zap,
  Database,
  DollarSign,
  TrendingUp,
  AlertCircle,
  AlertTriangle,
} from "lucide-react";

interface TotalCountsRow {
  total_sessions: number;
  root_sessions: number;
  subagent_sessions: number;
  total_messages: number;
  assistant_messages: number;
  root_assistant_messages: number;
  total_tool_calls: number;
  completed_tool_calls: number;
  failed_tool_calls: number;
  running_tool_calls: number;
  pending_tool_calls: number;
  terminal_tool_calls: number;
}

interface TokenTotalsRow {
  total_input_tokens: number;
  total_output_tokens: number;
  total_reasoning_tokens: number;
  total_cache_read_tokens: number;
  total_cache_write_tokens: number;
  total_cost_usd: number;
  root_input_tokens: number;
  root_output_tokens: number;
  root_reasoning_tokens: number;
}

interface CacheEfficiencyRow {
  cache_read_tokens: number;
  cache_write_tokens: number;
  total_input_tokens: number;
  estimated_total_context_tokens: number;
  cache_hit_rate_pct: number;
  cache_write_share_pct: number;
}

interface MetricProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subValue?: string;
  trend?: { value: string; positive: boolean };
  color: string;
  index: number;
}

function Metric({ icon, label, value, subValue, trend, color, index }: MetricProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: index * 0.03 }}
      className="bg-card border border-border/40 rounded-xl p-5 flex flex-col gap-2 hover:bg-muted/50 transition-all duration-300 shadow-sm"
    >
      <div className="flex items-center justify-between w-full">
        <p className="text-xs text-muted-foreground font-semibold uppercase tracking-widest">{label}</p>
        <div
          className="rounded-lg p-2"
          style={{ backgroundColor: `color-mix(in oklch, ${color} 15%, transparent)`, color }}
        >
          {icon}
        </div>
      </div>

      <div className="mt-2">
        <div className="flex items-center gap-3">
          <span className="text-3xl font-bold text-foreground tracking-tight">{value}</span>
          {trend && (
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-medium ${trend.positive
                ? "bg-[var(--color-success)]/10 text-[var(--color-success)] border border-[var(--color-success)]/20"
                : "bg-[var(--color-error)]/10 text-[var(--color-error)] border border-[var(--color-error)]/20"
                }`}
            >
              {trend.value}
            </span>
          )}
        </div>
        {subValue && (
          <p className="text-xs text-muted-foreground/60 font-medium mt-1.5 truncate">{subValue}</p>
        )}
      </div>
    </motion.div>
  );
}

export function CompactMetrics() {
  const { data: counts, isLoading: countsLoading, error: countsError } =
    useInsightQuery<TotalCountsRow>("totalCounts");
  const { data: tokens, isLoading: tokensLoading, error: tokensError } =
    useInsightQuery<TokenTotalsRow>("tokenTotals");
  const { data: cache, isLoading: cacheLoading, error: cacheError } =
    useInsightQuery<CacheEfficiencyRow>("cacheEfficiency");

  const isLoading = countsLoading || tokensLoading || cacheLoading;
  const queryError = countsError || tokensError || cacheError;

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} className="h-[88px] rounded-xl" />
        ))}
      </div>
    );
  }

  if (queryError) {
    return (
      <div className="rounded-xl border border-[var(--color-error)]/30 bg-[var(--color-error)]/5 p-4 text-sm">
        <div className="flex items-center gap-2 text-[var(--color-error)] font-medium">
          <AlertTriangle className="h-4 w-4" />
          Unable to load dashboard metrics
        </div>
        <p className="mt-1 text-muted-foreground">
          {queryError}
        </p>
      </div>
    );
  }

  const c = counts?.[0];
  const t = tokens?.[0];
  const ch = cache?.[0];

  const toolSuccessRate = c?.terminal_tool_calls
    ? ((c.completed_tool_calls / c.terminal_tool_calls) * 100)
    : 0;

  const inFlightToolCalls = (c?.running_tool_calls ?? 0) + (c?.pending_tool_calls ?? 0);

  const avgTurnsPerRootSession = c?.root_sessions
    ? Math.round((c.root_assistant_messages ?? 0) / c.root_sessions)
    : 0;

  const totalTokens = (t?.total_input_tokens ?? 0) + (t?.total_output_tokens ?? 0);
  const rootTokens = (t?.root_input_tokens ?? 0) + (t?.root_output_tokens ?? 0);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Metric
        icon={<Layers className="h-4 w-4" />}
        label="Sessions"
        value={formatNumber(c?.total_sessions ?? 0)}
        subValue={`${formatNumber(c?.root_sessions ?? 0)} root · ${formatNumber(c?.subagent_sessions ?? 0)} subagents`}
        color="var(--color-chart-1)"
        index={0}
      />
      <Metric
        icon={<MessageSquare className="h-4 w-4" />}
        label="Messages"
        value={formatNumber(c?.total_messages ?? 0)}
        subValue={`${formatNumber(c?.assistant_messages ?? 0)} assistant`}
        color="var(--color-chart-2)"
        index={1}
      />
      <Metric
        icon={<Wrench className="h-4 w-4" />}
        label="Tool Calls"
        value={formatNumber(c?.total_tool_calls ?? 0)}
        subValue={`${formatPercent(toolSuccessRate)} success (${formatNumber(c?.terminal_tool_calls ?? 0)} terminal)`}
        color="var(--color-chart-3)"
        index={2}
      />
      <Metric
        icon={<AlertCircle className="h-4 w-4" />}
        label="Failed"
        value={formatNumber(c?.failed_tool_calls ?? 0)}
        subValue={`${formatNumber(inFlightToolCalls)} in-flight`}
        color="var(--color-error)"
        index={3}
      />
      <Metric
        icon={<Zap className="h-4 w-4" />}
        label="Model I/O Tokens"
        value={formatNumber(totalTokens)}
        subValue={`${formatNumber(t?.total_input_tokens ?? 0)} in · ${formatNumber(t?.total_output_tokens ?? 0)} out`}
        color="var(--color-chart-4)"
        index={4}
      />
      <Metric
        icon={<Database className="h-4 w-4" />}
        label="Est. Cache Hit"
        value={`${ch?.cache_hit_rate_pct ?? 0}%`}
        color="var(--color-chart-1)"
        index={5}
      />
      <Metric
        icon={<TrendingUp className="h-4 w-4" />}
        label="Avg Turns"
        value={avgTurnsPerRootSession}
        subValue="assistant turns per root session"
        color="var(--color-chart-6)"
        index={6}
      />
    </div>
  );
}
