"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface SparklineBarsProps {
  data: number[];
  color?: string;
  height?: number;
  className?: string;
  animate?: boolean;
}

export function SparklineBars({
  data,
  color = "var(--color-chart-1)",
  height = 40,
  className,
  animate = true,
}: SparklineBarsProps) {
  const max = Math.max(...data, 1);
  const barWidth = 100 / data.length;

  return (
    <div className={cn("flex items-end gap-[2px]", className)} style={{ height }}>
      {data.map((value, index) => {
        const barHeight = (value / max) * 100;
        return (
          <motion.div
            key={index}
            initial={animate ? { height: 0 } : false}
            animate={{ height: `${barHeight}%` }}
            transition={{ duration: 0.3, delay: index * 0.02 }}
            className="rounded-sm"
            style={{
              flex: 1,
              backgroundColor: color,
              opacity: 0.3 + (value / max) * 0.7,
              minWidth: 3,
              maxWidth: 12,
            }}
          />
        );
      })}
    </div>
  );
}
