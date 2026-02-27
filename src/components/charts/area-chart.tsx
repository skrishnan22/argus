"use client";

import { motion } from "framer-motion";
import {
  AreaChart as RechartsAreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, formatNumber } from "@/lib/utils";

interface AreaChartProps {
  data: Array<{ name: string; value: number;[key: string]: unknown }>;
  title?: string;
  subtitle?: string;
  color?: string;
  gradientFrom?: string;
  gradientTo?: string;
  showGrid?: boolean;
  animate?: boolean;
  className?: string;
  height?: number;
  valueFormatter?: (value: number) => string;
}

export function AreaChart({
  data,
  title,
  subtitle,
  color = "var(--color-primary)",
  gradientFrom = "color-mix(in oklch, var(--color-primary) 40%, transparent)",
  gradientTo = "transparent",
  showGrid = false,
  animate = true,
  className,
  height = 200,
  valueFormatter = formatNumber,
}: AreaChartProps) {
  const gradientId = `gradient-${Math.random().toString(36).slice(2)}`;

  const content = (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsAreaChart
        data={data}
        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={gradientFrom} />
            <stop offset="100%" stopColor={gradientTo} />
          </linearGradient>
        </defs>
        {showGrid && (
          <CartesianGrid strokeDasharray="3 3" className="stroke-muted/30" />
        )}
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          className="text-muted-foreground"
        />
        <YAxis hide />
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
        <Area
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={2}
          fill={`url(#${gradientId})`}
          animationDuration={animate ? 1200 : 0}
        />
      </RechartsAreaChart>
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
