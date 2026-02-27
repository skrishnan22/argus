"use client";

import { motion } from "framer-motion";
import {
  LineChart as RechartsLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, formatNumber } from "@/lib/utils";

interface LineChartProps {
  data: Array<{ name: string; value: number;[key: string]: unknown }>;
  title?: string;
  subtitle?: string;
  color?: string;
  showGrid?: boolean;
  animate?: boolean;
  className?: string;
  height?: number;
  valueFormatter?: (value: number) => string;
}

export function LineChart({
  data,
  title,
  subtitle,
  color = "var(--color-chart-1)",
  showGrid = true,
  animate = true,
  className,
  height = 300,
  valueFormatter = formatNumber,
}: LineChartProps) {
  const content = (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsLineChart
        data={data}
        margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
      >
        {showGrid && (
          <CartesianGrid strokeDasharray="3 3" className="stroke-muted/20" vertical={false} />
        )}
        <XAxis
          dataKey="name"
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tick={{ fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={valueFormatter}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "var(--color-card)",
            border: "1px solid var(--color-border)",
            borderRadius: "var(--radius)",
            padding: "8px 16px",
            color: "var(--color-foreground)",
            boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
            fontWeight: 500,
            fontSize: "12px",
          }}
          itemStyle={{ color: "var(--color-foreground)" }}
          formatter={(value: number) => [valueFormatter(value), ""]}
          labelStyle={{ display: "none" }}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={2}
          dot={{ r: 3, fill: "var(--color-background)", strokeWidth: 2 }}
          activeDot={{ r: 5, strokeWidth: 0 }}
          animationDuration={animate ? 1500 : 0}
        />
      </RechartsLineChart>
    </ResponsiveContainer>
  );

  if (!title) {
    return (
      <motion.div
        initial={animate ? { opacity: 0, y: 20 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className={className}
      >
        {content}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={animate ? { opacity: 0, y: 20 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className={cn("", className)}>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">{title}</CardTitle>
          {subtitle && (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
        </CardHeader>
        <CardContent className="pt-0">{content}</CardContent>
      </Card>
    </motion.div>
  );
}
