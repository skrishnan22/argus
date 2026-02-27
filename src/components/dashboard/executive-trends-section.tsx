"use client";

import { motion } from "framer-motion";
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { format } from "date-fns";
import { AlertTriangle, Clock3, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useInsightQuery } from "@/lib/hooks/use-insight-query";
import { formatNumber, formatPercent } from "@/lib/utils";

interface DailyActivityRow {
  day: string;
  session_count: number;
  total_tokens: number;
  tool_calls: number;
}

interface WeeklyTrendSummaryRow {
  sessions_7d: number;
  sessions_prev_7d: number;
  sessions_delta_pct: number | null;
  tokens_7d: number;
  tokens_prev_7d: number;
  tokens_delta_pct: number | null;
  tool_calls_7d: number;
  tool_calls_prev_7d: number;
  tool_calls_delta_pct: number | null;
  terminal_tool_calls_7d: number;
  terminal_tool_calls_prev_7d: number;
  tool_errors_7d: number;
  tool_errors_prev_7d: number;
  error_rate_7d: number | null;
  error_rate_prev_7d: number | null;
  error_rate_delta_pct_points: number | null;
}

interface HourlyWorkProfileRow {
  hour_of_day: number;
  session_count: number;
}

interface ToolFailureRow {
  tool_name: string;
  terminal_calls: number;
  errors: number;
  in_flight_calls: number;
  error_rate_pct: number;
}

function hasValue(value: number | null | undefined): value is number {
  return value !== null && value !== undefined && !Number.isNaN(value);
}

function formatDelta(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "n/a";
  }

  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

function hourLabel(hour: number): string {
  if (hour === 0) return "12a";
  if (hour < 12) return `${hour}a`;
  if (hour === 12) return "12p";
  return `${hour - 12}p`;
}

function CalendarHeatmap({ data }: { data: DailyActivityRow[] }) {
  if (!data || data.length === 0) {
    return <div className="text-sm text-muted-foreground h-[120px] flex items-center justify-center">No activity data available</div>;
  }

  // Pre-process data into a map for O(1) lookups
  const dataMap = new Map<string, number>();
  let maxSessions = 0;

  for (const row of data) {
    const d = new Date(row.day);
    if (!Number.isNaN(d.getTime())) {
      const dateStr = format(d, "yyyy-MM-dd");
      dataMap.set(dateStr, row.session_count);
      if (row.session_count > maxSessions) {
        maxSessions = row.session_count;
      }
    }
  }

  // Generate 30 days of cells up to today
  const today = new Date();
  const cells = [];

  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = format(d, "yyyy-MM-dd");
    const count = dataMap.get(dateStr) || 0;

    // Calculate intensity (0-4)
    let intensity = 0;
    if (count > 0) {
      if (maxSessions <= 4) {
        intensity = count;
      } else {
        intensity = Math.ceil((count / maxSessions) * 4);
      }
    }

    cells.push({
      dateStr,
      displayDate: format(d, "MMM d, yyyy"),
      count,
      intensity,
      dateObj: d,
    });
  }

  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex flex-col gap-4 w-full pt-2">
        <div className="w-full flex justify-center">
          {/* Responsive Grid: 15 cols on large (2 rows), 10 on sm (3 rows), 7 on xs (4+ rows) */}
          <div className="grid grid-cols-6 sm:grid-cols-10 xl:grid-cols-15 gap-y-4 gap-x-2 md:gap-x-3 w-full max-w-full justify-items-center">
            {cells.map((cell, i) => {
              // Colors from blank (muted) to intense (Teal / primary)
              const getBgClass = (level: number) => {
                switch (level) {
                  case 1: return "bg-[var(--color-chart-1)]/30 border-transparent";
                  case 2: return "bg-[var(--color-chart-1)]/60 border-transparent";
                  case 3: return "bg-[var(--color-chart-1)]/90 border-transparent shadow-[0_0_8px_var(--color-chart-1)]/20";
                  case 4: return "bg-[var(--color-chart-1)] border-transparent shadow-[0_0_12px_var(--color-chart-1)]/40 brightness-110";
                  default: return "bg-muted/10 border-border/60"; // Clearer contrast for zero days
                }
              };

              // Show a date label roughly every 5-7 days depending on chunking so users aren't lost
              const shouldShowLabel = i === 0 || i === cells.length - 1 || i % Math.floor(cells.length / 5) === 0;

              return (
                <div key={cell.dateStr} className="flex flex-col items-center gap-1.5 w-6 relative">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <motion.div
                        whileHover={{ scale: 1.25, zIndex: 10 }}
                        transition={{ type: "spring", stiffness: 400, damping: 25 }}
                        className={`w-6 h-6 rounded-[5px] border transition-colors duration-200 cursor-default flex-shrink-0 ${getBgClass(cell.intensity)}`}
                      />
                    </TooltipTrigger>
                    <TooltipContent
                      side="top"
                      align="center"
                      className="bg-popover text-popover-foreground border-border text-xs px-2 py-1 shadow-md"
                    >
                      <span className="font-semibold">{cell.count}</span> sessions on {cell.displayDate}
                    </TooltipContent>
                  </Tooltip>

                  {/* Label container fixed height so grid aligns perfectly even if no label */}
                  <div className="h-3 w-full flex justify-center -mb-1">
                    {shouldShowLabel && (
                      <span className="text-[10px] text-muted-foreground whitespace-nowrap font-medium tracking-tight">
                        {format(cell.dateObj, "MMM d")}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-2 mt-2 text-[10px] text-muted-foreground self-end">
          <span>Less</span>
          <div className="flex gap-1 items-center">
            <div className="w-3 h-3 rounded-sm bg-muted/10 border border-border/60" />
            <div className="w-3 h-3 rounded-sm bg-[var(--color-chart-1)]/30 border border-transparent" />
            <div className="w-3 h-3 rounded-sm bg-[var(--color-chart-1)]/60 border border-transparent" />
            <div className="w-3 h-3 rounded-sm bg-[var(--color-chart-1)]/90 border border-transparent" />
            <div className="w-3 h-3 rounded-sm bg-[var(--color-chart-1)] border border-transparent" />
          </div>
          <span>More</span>
        </div>
      </div>
    </TooltipProvider>
  );
}

export function ExecutiveTrendsSection() {
  const { data: dailyData, isLoading: dailyLoading, error: dailyError } =
    useInsightQuery<DailyActivityRow>("dailyActivity");
  const { data: weeklyData, isLoading: weeklyLoading, error: weeklyError } =
    useInsightQuery<WeeklyTrendSummaryRow>("weeklyTrendSummary");
  const { data: hourlyData, isLoading: hourlyLoading, error: hourlyError } =
    useInsightQuery<HourlyWorkProfileRow>("hourlyWorkProfile");

  const isLoading = dailyLoading || weeklyLoading || hourlyLoading;
  const queryError = dailyError || weeklyError || hourlyError;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Skeleton className="h-[380px] rounded-xl xl:col-span-8" />
        <Skeleton className="h-[380px] rounded-xl xl:col-span-4" />
      </div>
    );
  }

  if (queryError) {
    return (
      <div className="rounded-xl border border-[var(--color-error)]/30 bg-[var(--color-error)]/5 p-4 text-sm">
        <div className="flex items-center gap-2 text-[var(--color-error)] font-medium">
          <AlertTriangle className="h-4 w-4" />
          Unable to load executive trends
        </div>
        <p className="mt-1 text-muted-foreground">{queryError}</p>
      </div>
    );
  }

  const weekly = weeklyData?.[0];

  const activity = (dailyData ?? [])
    .slice()
    .reverse()
    .map((row) => {
      const parsed = new Date(row.day);
      const label = Number.isNaN(parsed.getTime()) ? row.day : format(parsed, "MMM d");
      return {
        day: label,
        sessions: row.session_count,
        toolCalls: row.tool_calls,
        tokens: row.total_tokens,
      };
    });

  const byHour = new Map<number, number>();
  for (const row of hourlyData ?? []) {
    byHour.set(row.hour_of_day, row.session_count);
  }

  const hourly = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    hourLabel: hourLabel(hour),
    sessions: byHour.get(hour) ?? 0,
  }));

  const peakHour = hourly.reduce((max, row) =>
    row.sessions > max.sessions ? row : max
    , hourly[0]);

  const trendCards = [
    {
      label: "Sessions (7d)",
      value: hasValue(weekly?.sessions_7d) ? formatNumber(weekly.sessions_7d) : "n/a",
      delta: formatDelta(weekly?.sessions_delta_pct),
      positive:
        weekly?.sessions_delta_pct === null || weekly?.sessions_delta_pct === undefined
          ? null
          : weekly.sessions_delta_pct === 0
            ? null
            : weekly.sessions_delta_pct > 0,
    },
    {
      label: "Tokens (7d)",
      value: hasValue(weekly?.tokens_7d) ? formatNumber(weekly.tokens_7d) : "n/a",
      delta: formatDelta(weekly?.tokens_delta_pct),
      positive:
        weekly?.tokens_delta_pct === null || weekly?.tokens_delta_pct === undefined
          ? null
          : weekly.tokens_delta_pct === 0
            ? null
            : weekly.tokens_delta_pct > 0,
    },
    {
      label: "Tool Calls (7d)",
      value: hasValue(weekly?.tool_calls_7d) ? formatNumber(weekly.tool_calls_7d) : "n/a",
      delta: formatDelta(weekly?.tool_calls_delta_pct),
      positive:
        weekly?.tool_calls_delta_pct === null || weekly?.tool_calls_delta_pct === undefined
          ? null
          : weekly.tool_calls_delta_pct === 0
            ? null
            : weekly.tool_calls_delta_pct > 0,
    },
    {
      label: "Tool Error Rate (7d)",
      value: hasValue(weekly?.error_rate_7d) ? formatPercent(weekly.error_rate_7d, 2) : "n/a",
      delta:
        weekly?.error_rate_delta_pct_points === null || weekly?.error_rate_delta_pct_points === undefined
          ? "n/a"
          : `${weekly.error_rate_delta_pct_points > 0 ? "+" : ""}${weekly.error_rate_delta_pct_points.toFixed(2)}pp`,
      positive:
        weekly?.error_rate_delta_pct_points === null || weekly?.error_rate_delta_pct_points === undefined
          ? null
          : weekly.error_rate_delta_pct_points === 0
            ? null
            : weekly.error_rate_delta_pct_points < 0,
    },
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <motion.div
        className="xl:col-span-8 flex flex-col gap-4"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-medium">Activity Pulse (Last 30 Days)</CardTitle>
            <p className="text-sm text-muted-foreground">Daily session intensity</p>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="w-full flex items-center justify-center py-4">
              <CalendarHeatmap data={dailyData ?? []} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-medium">Working Hours Profile</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-lg border bg-muted/20 p-4 flex flex-col justify-center">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Peak Working Hour</p>
                <div className="mt-2 flex items-center gap-2">
                  <Clock3 className="h-5 w-5 text-[var(--color-chart-2)]" />
                  <p className="text-2xl font-semibold tracking-tight">
                    {hourLabel(peakHour.hour)}
                  </p>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  with {formatNumber(peakHour.sessions)} sessions
                </p>
              </div>

              <div className="md:col-span-2 rounded-lg border bg-muted/20 p-4">
                <p className="text-xs font-medium text-muted-foreground mb-4 uppercase tracking-wider">Activity Distribution</p>
                <div className="h-[100px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={hourly} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                      <XAxis
                        dataKey="hourLabel"
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        interval={1} /* Show more labels since it's wider */
                      />
                      <RechartsTooltip
                        cursor={{ fill: "var(--color-muted)" }}
                        contentStyle={{
                          backgroundColor: "var(--color-popover)",
                          border: "1px solid var(--color-border)",
                          borderRadius: "var(--radius)",
                          fontSize: "12px",
                        }}
                        formatter={(value: number) => [formatNumber(value), "Sessions"]}
                        labelFormatter={(_, payload) => {
                          const point = payload?.[0]?.payload as { hour: number } | undefined;
                          return point ? `${hourLabel(point.hour)} hour` : "Hour";
                        }}
                      />
                      <Bar dataKey="sessions" radius={[3, 3, 0, 0]}>
                        {hourly.map((entry) => (
                          <Cell
                            key={entry.hour}
                            fill={
                              entry.sessions === peakHour.sessions
                                ? "var(--color-chart-1)"
                                : "color-mix(in oklch, var(--color-chart-2) 65%, white)"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div
        className="xl:col-span-4 space-y-4"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.05 }}
      >
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-medium">Weekly Momentum</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 grid grid-cols-2 gap-3">
            {trendCards.map((item) => (
              <div key={item.label} className="rounded-lg border bg-muted/20 p-3 flex flex-col justify-between">
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
                  {item.label}
                </p>
                <div>
                  <p className="mt-2 text-xl font-semibold tracking-tight">{item.value}</p>
                  <p
                    className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${item.positive === null
                      ? "text-muted-foreground"
                      : item.positive
                        ? "text-[var(--color-success)]"
                        : "text-[var(--color-error)]"
                      }`}
                  >
                    {item.positive !== null &&
                      (item.positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />)}
                    {item.delta}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
