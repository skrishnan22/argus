"use client";

import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RadialChart } from "@/components/charts/radial-chart";
import { useInsightQuery } from "@/lib/hooks/use-insight-query";
import { formatNumber, formatCurrency } from "@/lib/utils";
import {
  Layers,
  MessageSquare,
  Wrench,
  Zap,
  TrendingUp,
  DollarSign,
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
}

interface CacheEfficiencyRow {
  cache_read_tokens: number;
  cache_write_tokens: number;
  total_input_tokens: number;
  cache_hit_rate_pct: number;
}

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  trend?: { value: number; label: string };
  color?: string;
  index: number;
}

function StatCard({ title, value, subtitle, icon, color, index }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
    >
      <Card className="overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">{title}</p>
              <p className="text-3xl font-semibold tracking-tight">{value}</p>
              {subtitle && (
                <p className="text-xs text-muted-foreground">{subtitle}</p>
              )}
            </div>
            <div
              className="rounded-lg p-2.5"
              style={{ backgroundColor: color ? `${color}15` : "var(--color-muted)" }}
            >
              <div style={{ color: color || "var(--color-muted-foreground)" }}>
                {icon}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function OverviewSection() {
  const { data: counts, isLoading: countsLoading } =
    useInsightQuery<TotalCountsRow>("totalCounts");
  const { data: tokens, isLoading: tokensLoading } =
    useInsightQuery<TokenTotalsRow>("tokenTotals");
  const { data: cache, isLoading: cacheLoading } =
    useInsightQuery<CacheEfficiencyRow>("cacheEfficiency");

  const isLoading = countsLoading || tokensLoading || cacheLoading;

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[130px] rounded-xl" />
        ))}
      </div>
    );
  }

  const c = counts?.[0];
  const t = tokens?.[0];
  const ch = cache?.[0];

  const toolSuccessRate = c?.terminal_tool_calls
    ? (((c.completed_tool_calls ?? 0) / c.terminal_tool_calls) * 100)
    : 0;

  const avgTurnsPerRootSession = c?.root_sessions
    ? Math.round((c.root_assistant_messages ?? 0) / c.root_sessions)
    : 0;

  return (
    <div className="space-y-6">
      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard
          title="Sessions"
          value={formatNumber(c?.total_sessions ?? 0)}
          subtitle={`${formatNumber(c?.root_sessions ?? 0)} root · ${formatNumber(c?.subagent_sessions ?? 0)} subagents`}
          icon={<Layers className="h-5 w-5" />}
          color="oklch(0.6 0.2 260)"
          index={0}
        />
        <StatCard
          title="Messages"
          value={formatNumber(c?.total_messages ?? 0)}
          subtitle={`${formatNumber(c?.assistant_messages ?? 0)} assistant`}
          icon={<MessageSquare className="h-5 w-5" />}
          color="oklch(0.65 0.2 165)"
          index={1}
        />
        <StatCard
          title="Tool Calls"
          value={formatNumber(c?.total_tool_calls ?? 0)}
          subtitle={`${formatNumber(c?.failed_tool_calls ?? 0)} failed`}
          icon={<Wrench className="h-5 w-5" />}
          color="oklch(0.7 0.18 145)"
          index={2}
        />
        <StatCard
          title="Total Tokens"
          value={formatNumber((t?.total_input_tokens ?? 0) + (t?.total_output_tokens ?? 0))}
          subtitle={`${formatNumber(t?.total_reasoning_tokens ?? 0)} reasoning`}
          icon={<Zap className="h-5 w-5" />}
          color="oklch(0.75 0.18 85)"
          index={3}
        />
        <StatCard
          title="Cache Read Tokens"
          value={formatNumber(ch?.cache_read_tokens ?? 0)}
          subtitle="estimated cached context"
          icon={<TrendingUp className="h-5 w-5" />}
          color="oklch(0.65 0.2 200)"
          index={4}
        />
        <StatCard
          title="Total Cost"
          value={formatCurrency(t?.total_cost_usd ?? 0)}
          subtitle="estimated"
          icon={<DollarSign className="h-5 w-5" />}
          color="oklch(0.6 0.2 300)"
          index={5}
        />
      </div>

      {/* Radial Charts Row */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.3 }}
      >
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-wrap items-center justify-around gap-8">
              <RadialChart
                value={ch?.cache_hit_rate_pct ?? 0}
                label="Cache Hit Rate"
                sublabel="of context from cache"
                color="oklch(0.6 0.2 260)"
                bgColor="oklch(0.95 0.01 260)"
              />
              <RadialChart
                value={toolSuccessRate}
                label="Tool Success Rate"
                sublabel="over terminal calls"
                color="oklch(0.65 0.2 145)"
                bgColor="oklch(0.95 0.01 145)"
              />
              <div className="text-center px-8">
                <p className="text-4xl font-bold tracking-tight">
                  {formatNumber(t?.total_reasoning_tokens ?? 0)}
                </p>
                <p className="text-sm font-medium text-muted-foreground mt-1">
                  Reasoning Tokens
                </p>
                <p className="text-xs text-muted-foreground">
                  deep thinking capacity
                </p>
              </div>
              <div className="text-center px-8">
                <p className="text-4xl font-bold tracking-tight">
                  {avgTurnsPerRootSession}
                </p>
                <p className="text-sm font-medium text-muted-foreground mt-1">
                  Avg Turns/Session
                </p>
                <p className="text-xs text-muted-foreground">
                  root conversation depth
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
