"use client";

import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

interface KPICardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  format?: (value: number) => string;
  animate?: boolean;
  className?: string;
  icon?: React.ReactNode;
}

export function KPICard({
  title,
  value,
  subtitle,
  format,
  animate = true,
  className,
  icon,
}: KPICardProps) {
  const [displayValue, setDisplayValue] = useState(animate ? 0 : value);
  const numericValue = typeof value === "number" ? value : parseFloat(value) || 0;

  useEffect(() => {
    if (!animate || typeof value !== "number") {
      setDisplayValue(value);
      return;
    }

    const duration = 1000;
    const steps = 60;
    const increment = numericValue / steps;
    let current = 0;
    let step = 0;

    const timer = setInterval(() => {
      step++;
      current = Math.min(current + increment, numericValue);
      setDisplayValue(Math.round(current));

      if (step >= steps) {
        setDisplayValue(numericValue);
        clearInterval(timer);
      }
    }, duration / steps);

    return () => clearInterval(timer);
  }, [value, animate, numericValue]);

  const formattedValue =
    typeof displayValue === "number" && format
      ? format(displayValue)
      : displayValue;

  return (
    <motion.div
      initial={animate ? { opacity: 0, y: 20 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className={cn("", className)}>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                {title}
              </p>
              <p className="text-3xl font-bold tracking-tight mt-1">
                {formattedValue}
              </p>
              {subtitle && (
                <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
              )}
            </div>
            {icon && (
              <div className="text-muted-foreground">{icon}</div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
