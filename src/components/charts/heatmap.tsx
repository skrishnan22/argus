"use client";

import { motion } from "framer-motion";
import { Fragment, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { scaleLinear } from "d3-scale";

interface HeatmapData {
  row: string;
  col: string;
  value: number;
}

interface HeatmapProps {
  data: HeatmapData[];
  rows: string[];
  cols: string[];
  title?: string;
  subtitle?: string;
  colorScale?: "blue" | "green" | "orange" | "purple";
  showValues?: boolean;
  animate?: boolean;
  className?: string;
  valueFormatter?: (value: number) => string;
}

const COLOR_SCALES = {
  blue: ["oklch(0.97 0.01 250)", "oklch(0.55 0.2 250)"],
  green: ["oklch(0.97 0.01 150)", "oklch(0.55 0.2 150)"],
  orange: ["oklch(0.97 0.02 70)", "oklch(0.65 0.2 45)"],
  purple: ["oklch(0.97 0.01 300)", "oklch(0.55 0.2 300)"],
};

export function Heatmap({
  data,
  rows,
  cols,
  title,
  subtitle,
  colorScale = "blue",
  showValues = true,
  animate = true,
  className,
  valueFormatter = (v) => v.toLocaleString(),
}: HeatmapProps) {
  const { lookup, maxValue, colorFn } = useMemo(() => {
    const lookup = new Map(data.map((d) => [`${d.row}-${d.col}`, d.value]));
    const maxValue = Math.max(...data.map((d) => d.value), 1);
    const [minColor, maxColor] = COLOR_SCALES[colorScale];
    const colorFn = scaleLinear<string>()
      .domain([0, maxValue])
      .range([minColor, maxColor]);
    return { lookup, maxValue, colorFn };
  }, [data, colorScale]);

  const content = (
    <div
      className="grid gap-1"
      style={{
        gridTemplateColumns: `minmax(80px, auto) repeat(${cols.length}, minmax(40px, 1fr))`,
      }}
    >
      {/* Column headers */}
      <div /> {/* Empty corner */}
      {cols.map((col) => (
        <div
          key={col}
          className="text-xs text-center text-muted-foreground truncate px-1"
          title={col}
        >
          {col}
        </div>
      ))}

      {/* Rows */}
      {rows.map((row, rowIdx) => (
        <Fragment key={row}>
          <div
            className="text-xs text-muted-foreground truncate pr-2 flex items-center"
            title={row}
          >
            {row}
          </div>
          {cols.map((col, colIdx) => {
            const value = lookup.get(`${row}-${col}`) ?? 0;
            const bgColor = value > 0 ? colorFn(value) : "transparent";
            const textColor = value > maxValue * 0.5 ? "white" : "inherit";

            return (
              <motion.div
                key={col}
                initial={animate ? { opacity: 0, scale: 0.8 } : false}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  delay: animate ? (rowIdx * cols.length + colIdx) * 0.01 : 0,
                  duration: 0.2,
                }}
                className={cn(
                  "aspect-square rounded-sm flex items-center justify-center text-xs font-medium",
                  "transition-transform hover:scale-105 hover:z-10",
                  value === 0 && "bg-muted/30"
                )}
                style={{
                  backgroundColor: bgColor,
                  color: textColor,
                }}
                title={`${row} × ${col}: ${valueFormatter(value)}`}
              >
                {showValues && value > 0 && valueFormatter(value)}
              </motion.div>
            );
          })}
        </Fragment>
      ))}
    </div>
  );

  if (!title) {
    return <div className={className}>{content}</div>;
  }

  return (
    <Card className={cn("", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
        {subtitle && (
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        )}
      </CardHeader>
      <CardContent className="pt-0">{content}</CardContent>
    </Card>
  );
}
