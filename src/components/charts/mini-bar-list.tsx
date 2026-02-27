"use client";

import { motion } from "framer-motion";
import { cn, formatNumber } from "@/lib/utils";

interface MiniBarListProps {
  data: Array<{ name: string; value: number; color?: string }>;
  maxItems?: number;
  showBar?: boolean;
  showPercent?: boolean;
  total?: number;
  className?: string;
}

export function MiniBarList({
  data,
  maxItems = 5,
  showBar = true,
  showPercent = false,
  total,
  className,
}: MiniBarListProps) {
  const items = data.slice(0, maxItems);
  const max = Math.max(...items.map((d) => d.value), 1);
  const denominator = total ?? items.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className={cn("space-y-2.5", className)}>
      {items.map((item, index) => (
        <motion.div
          key={item.name}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2, delay: index * 0.03 }}
          className="space-y-1"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground truncate max-w-[70%]">
              {item.name}
            </span>
            <div className="text-sm font-medium tabular-nums flex items-center gap-2">
              <span>{formatNumber(item.value)}</span>
              {showPercent && denominator > 0 && (
                <span className="text-xs text-muted-foreground w-10 text-right">
                  {Math.round((item.value / denominator) * 100)}%
                </span>
              )}
            </div>
          </div>

          {showBar && (
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(item.value / max) * 100}%` }}
                transition={{ duration: 0.4, delay: index * 0.03 }}
                className="h-full rounded-full"
                style={{ backgroundColor: item.color || "var(--color-chart-1)" }}
              />
            </div>
          )}
        </motion.div>
      ))}
    </div>
  );
}
