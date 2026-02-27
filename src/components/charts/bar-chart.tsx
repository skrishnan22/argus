"use client";

import { motion } from "framer-motion";
import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, formatNumber } from "@/lib/utils";

interface BarChartProps {
  data: Array<{ name: string; value: number;[key: string]: unknown }>;
  title?: string;
  subtitle?: string;
  layout?: "horizontal" | "vertical";
  color?: string;
  showValues?: boolean;
  showGrid?: boolean;
  animate?: boolean;
  className?: string;
  height?: number;
  valueFormatter?: (value: number) => string;
}

export function BarChart({
  data,
  title,
  subtitle,
  layout = "horizontal",
  color = "var(--color-chart-1)",
  showValues = true,
  showGrid = false,
  animate = true,
  className,
  height = 300,
  valueFormatter = formatNumber,
}: BarChartProps) {
  const isHorizontal = layout === "horizontal";

  const content = (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsBarChart
        data={data}
        layout={isHorizontal ? "vertical" : "horizontal"}
        margin={{
          top: 5,
          right: showValues ? 60 : 20,
          left: isHorizontal ? 120 : 20,
          bottom: 5,
        }}
      >
        {showGrid && <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />}

        {isHorizontal ? (
          <>
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="name"
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width={110}
            />
          </>
        ) : (
          <>
            <XAxis
              type="category"
              dataKey="name"
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis type="number" hide />
          </>
        )}

        <Tooltip
          cursor={{ fill: "var(--color-muted)", opacity: 0.4 }}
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

        <Bar
          dataKey="value"
          radius={[4, 4, 4, 4]}
          barSize={isHorizontal ? 16 : 32}
          animationDuration={animate ? 800 : 0}
        >
          {data.map((_, index) => (
            <Cell key={`cell-${index}`} fill={color} />
          ))}
          {showValues && (
            <LabelList
              dataKey="value"
              position={isHorizontal ? "right" : "top"}
              formatter={valueFormatter}
              className="fill-foreground font-bold text-[11px]"
              offset={10}
            />
          )}
        </Bar>
      </RechartsBarChart>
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
