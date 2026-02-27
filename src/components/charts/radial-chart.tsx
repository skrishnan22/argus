"use client";

import { motion } from "framer-motion";
import { RadialBarChart, RadialBar, ResponsiveContainer } from "recharts";
import { cn } from "@/lib/utils";

interface RadialChartProps {
  value: number;
  maxValue?: number;
  label: string;
  sublabel?: string;
  color?: string;
  bgColor?: string;
  size?: number;
  animate?: boolean;
  className?: string;
  formatValue?: (value: number) => string;
}

export function RadialChart({
  value,
  maxValue = 100,
  label,
  sublabel,
  color = "var(--color-primary)",
  bgColor = "var(--color-muted)",
  size = 160,
  animate = true,
  className,
  formatValue = (v) => `${v.toFixed(1)}%`,
}: RadialChartProps) {
  const percentage = Math.min((value / maxValue) * 100, 100);
  const data = [{ value: percentage, fill: color }];

  return (
    <motion.div
      initial={animate ? { opacity: 0, scale: 0.9 } : false}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
      className={cn("flex flex-col items-center", className)}
    >
      <div className="relative" style={{ width: size, height: size }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            cx="50%"
            cy="50%"
            innerRadius="70%"
            outerRadius="100%"
            barSize={12}
            data={data}
            startAngle={90}
            endAngle={-270}
          >
            <RadialBar
              background={{ fill: bgColor }}
              dataKey="value"
              cornerRadius={6}
              animationDuration={animate ? 1000 : 0}
            />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold">{formatValue(value)}</span>
        </div>
      </div>
      <div className="text-center mt-2">
        <p className="text-sm font-medium">{label}</p>
        {sublabel && (
          <p className="text-xs text-muted-foreground">{sublabel}</p>
        )}
      </div>
    </motion.div>
  );
}
