"use client";

import { motion } from "framer-motion";
import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useInsightQuery } from "@/lib/hooks/use-insight-query";
import { formatNumber, formatDuration } from "@/lib/utils";
import { AlertTriangle } from "lucide-react";

interface ToolFrequencyRow {
  tool_name: string;
  call_count: number;
  successful: number;
  failed: number;
  in_flight: number;
  other_status: number;
}

interface ToolFailureRow {
  tool_name: string;
  total_calls: number;
  terminal_calls: number;
  errors: number;
  in_flight_calls: number;
  error_rate_pct: number;
}

interface SlowToolRow {
  tool_name: string;
  call_count: number;
  avg_ms: number;
  p50_ms: number;
  p95_ms: number;
  max_ms: number;
}

// Custom stacked bar chart for tool frequency with success/failure
function ToolFrequencyChart({ data }: { data: ToolFrequencyRow[] }) {
  const chartData = data.slice(0, 12).map((row) => ({
    name: row.tool_name,
    successful: row.successful,
    failed: row.failed,
    inFlight: row.in_flight,
    other: row.other_status,
    total: row.call_count,
  }));

  return (
    <ResponsiveContainer width="100%" height={400}>
      <RechartsBarChart
        data={chartData}
        layout="vertical"
        margin={{ top: 5, right: 60, left: 100, bottom: 5 }}
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          width={95}
        />
        <Tooltip
          cursor={{ fill: "var(--color-muted)" }}
          contentStyle={{
            backgroundColor: "var(--color-popover)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius)",
            fontSize: "12px",
          }}
          formatter={(value: number, name: string) => [
            formatNumber(value),
            name === "successful"
              ? "Successful"
              : name === "failed"
                ? "Failed"
                : name === "inFlight"
                  ? "In flight"
                  : "Other",
          ]}
        />
        <Bar
          dataKey="successful"
          stackId="a"
          fill="oklch(0.65 0.2 145)"
          radius={[0, 0, 0, 0]}
        />
        <Bar
          dataKey="failed"
          stackId="a"
          fill="oklch(0.6 0.22 25)"
          radius={[0, 4, 4, 0]}
        />
        <Bar
          dataKey="inFlight"
          stackId="a"
          fill="oklch(0.72 0.16 85)"
          radius={[0, 0, 0, 0]}
        />
        <Bar
          dataKey="other"
          stackId="a"
          fill="oklch(0.75 0.01 250)"
          radius={[0, 4, 4, 0]}
        />
        <Bar dataKey="total" fill="transparent" isAnimationActive={false}>
          <LabelList
            dataKey="total"
            position="right"
            formatter={formatNumber}
            className="fill-foreground text-xs"
          />
        </Bar>
      </RechartsBarChart>
    </ResponsiveContainer>
  );
}

// Horizontal lollipop-style chart for failure rates
function FailureRateChart({ data }: { data: ToolFailureRow[] }) {
  const chartData = data
    .filter((row) => row.error_rate_pct > 0)
    .slice(0, 10)
    .map((row) => ({
      name: row.tool_name,
      value: row.error_rate_pct,
      errors: row.errors,
      terminal: row.terminal_calls,
      inFlight: row.in_flight_calls,
    }));

  if (chartData.length === 0) {
    return (
      <div className="h-[350px] flex items-center justify-center text-sm text-muted-foreground border border-dashed rounded-lg">
        No non-zero failure rates in this sample.
      </div>
    );
  }

  const getColor = (rate: number) => {
    if (rate > 20) return "oklch(0.55 0.25 25)";
    if (rate > 10) return "oklch(0.65 0.2 45)";
    return "oklch(0.7 0.15 70)";
  };

  return (
    <ResponsiveContainer width="100%" height={350}>
      <RechartsBarChart
        data={chartData}
        layout="vertical"
        margin={{ top: 5, right: 70, left: 100, bottom: 5 }}
      >
        <XAxis type="number" domain={[0, "auto"]} hide />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          width={95}
        />
        <Tooltip
          cursor={{ fill: "var(--color-muted)" }}
          contentStyle={{
            backgroundColor: "var(--color-popover)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius)",
            fontSize: "12px",
          }}
          formatter={(value: number, _, props) => [
            `${value.toFixed(1)}% (${props.payload.errors}/${props.payload.terminal} terminal${props.payload.inFlight ? `, ${props.payload.inFlight} in-flight` : ""})`,
            "Error Rate",
          ]}
        />
        <Bar dataKey="value" radius={[0, 4, 4, 0]}>
          {chartData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={getColor(entry.value)} />
          ))}
          <LabelList
            dataKey="value"
            position="right"
            formatter={(v: number) => `${v.toFixed(1)}%`}
            className="fill-foreground text-xs"
          />
        </Bar>
      </RechartsBarChart>
    </ResponsiveContainer>
  );
}

// Latency chart with gradient color based on speed
function LatencyChart({ data }: { data: SlowToolRow[] }) {
  const chartData = data.slice(0, 12).map((row) => ({
    name: row.tool_name,
    p95: row.p95_ms,
    p50: row.p50_ms,
  }));

  const getColor = (ms: number) => {
    if (ms > 60000) return "oklch(0.55 0.2 25)"; // > 1 min = red
    if (ms > 10000) return "oklch(0.65 0.18 45)"; // > 10s = orange
    if (ms > 5000) return "oklch(0.7 0.15 85)"; // > 5s = yellow
    return "oklch(0.65 0.15 165)"; // < 5s = teal
  };

  return (
    <ResponsiveContainer width="100%" height={400}>
      <RechartsBarChart
        data={chartData}
        layout="vertical"
        margin={{ top: 5, right: 70, left: 100, bottom: 5 }}
      >
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          width={95}
        />
        <Tooltip
          cursor={{ fill: "var(--color-muted)" }}
          contentStyle={{
            backgroundColor: "var(--color-popover)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius)",
            fontSize: "12px",
          }}
          formatter={(value: number, name: string) => [
            formatDuration(value),
            name === "p95" ? "p95 Latency" : "p50 Latency",
          ]}
        />
        <Bar dataKey="p95" radius={[0, 4, 4, 0]}>
          {chartData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={getColor(entry.p95)} />
          ))}
          <LabelList
            dataKey="p95"
            position="right"
            formatter={formatDuration}
            className="fill-foreground text-xs"
          />
        </Bar>
      </RechartsBarChart>
    </ResponsiveContainer>
  );
}

export function ToolAnalysisSection() {
  const { data: frequencyData, isLoading: freqLoading, error: freqError } =
    useInsightQuery<ToolFrequencyRow>("toolFrequency");
  const { data: failureData, isLoading: failLoading, error: failError } =
    useInsightQuery<ToolFailureRow>("toolFailureRates");
  const { data: slowData, isLoading: slowLoading, error: slowError } =
    useInsightQuery<SlowToolRow>("slowestTools");

  const isLoading = freqLoading || failLoading || slowLoading;
  const queryError = freqError || failError || slowError;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Skeleton className="h-[450px] rounded-xl" />
        <Skeleton className="h-[450px] rounded-xl" />
        <Skeleton className="h-[450px] rounded-xl" />
      </div>
    );
  }

  if (queryError) {
    return (
      <div className="rounded-xl border border-[var(--color-error)]/30 bg-[var(--color-error)]/5 p-4 text-sm">
        <div className="flex items-center gap-2 text-[var(--color-error)] font-medium">
          <AlertTriangle className="h-4 w-4" />
          Unable to load tool analysis
        </div>
        <p className="mt-1 text-muted-foreground">{queryError}</p>
      </div>
    );
  }

  const latencyFocusData = (slowData ?? []).filter(
    (row) => row.tool_name !== "question" && row.tool_name !== "task"
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <motion.div
          className="xl:col-span-7"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-medium">
                Tool Usage
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                <span className="inline-block w-3 h-3 rounded-sm mr-1" style={{ backgroundColor: "oklch(0.65 0.2 145)" }} />
                Success
                <span className="inline-block w-3 h-3 rounded-sm mx-1 ml-3" style={{ backgroundColor: "oklch(0.6 0.22 25)" }} />
                Failed
                <span className="inline-block w-3 h-3 rounded-sm mx-1 ml-3" style={{ backgroundColor: "oklch(0.72 0.16 85)" }} />
                In flight
                <span className="inline-block w-3 h-3 rounded-sm mx-1 ml-3" style={{ backgroundColor: "oklch(0.75 0.01 250)" }} />
                Other
              </p>
            </CardHeader>
            <CardContent className="pt-0">
              <ToolFrequencyChart data={frequencyData ?? []} />
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          className="xl:col-span-5"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-medium">
                Failure Rates
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Error rate over terminal calls (completed/error)
              </p>
            </CardHeader>
            <CardContent className="pt-0">
              <FailureRateChart data={failureData ?? []} />
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          className="xl:col-span-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
        >
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-medium">
                Latency (p95)
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                95th percentile response time for execution-oriented tools
              </p>
            </CardHeader>
            <CardContent className="pt-0">
              <LatencyChart data={latencyFocusData} />
            </CardContent>
          </Card>
        </motion.div>
    </div>
  );
}
