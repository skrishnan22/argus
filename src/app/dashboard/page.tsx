"use client";

import { motion } from "framer-motion";
import { Sidebar } from "@/components/dashboard/sidebar";
import { CompactMetrics } from "@/components/dashboard/compact-metrics";
import { ExecutiveTrendsSection } from "@/components/dashboard/executive-trends-section";
import { ModeModelCards } from "@/components/dashboard/mode-model-cards";
import { ToolAnalysisSection } from "@/components/dashboard/tool-analysis-section";
import { RefreshCw, Calendar, Download } from "lucide-react";
import { useInsightQuery } from "@/lib/hooks/use-insight-query";
import { formatDistanceToNowStrict } from "date-fns";

interface DataFreshnessRow {
  last_ingested_at: string | null;
  last_session_started_at: string | null;
  total_session_rows: number;
}

export default function DashboardPage() {
  const { data: freshnessData } = useInsightQuery<DataFreshnessRow>("dataFreshness");

  const lastIngestedAt = freshnessData?.[0]?.last_ingested_at;
  const parsedLastIngested = lastIngestedAt ? new Date(lastIngestedAt) : null;
  const freshnessLabel =
    parsedLastIngested && !Number.isNaN(parsedLastIngested.getTime())
      ? `Ingested ${formatDistanceToNowStrict(parsedLastIngested, { addSuffix: true })}`
      : "Ingestion time unavailable";

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-40 h-16 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 flex items-center justify-between px-6 border-b border-border/40">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-semibold tracking-tight uppercase">Argus Dashboard</h2>
            <div className="hidden lg:flex items-center gap-2">
              <span className="text-[11px] font-medium text-muted-foreground bg-muted/40 px-2 py-0.5 rounded-md border border-border/50">
                All-time totals + rolling trends
              </span>
              <span className="text-[11px] font-medium text-success bg-success/10 px-2 py-0.5 rounded-md border border-success/20 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-success"></span>
                Integrity checks enabled
              </span>
              <span className="text-[11px] font-medium text-muted-foreground bg-muted/40 px-2 py-0.5 rounded-md border border-border/50 hidden xl:inline-flex">
                {freshnessLabel}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-muted-foreground rounded-md border border-border/50 bg-card hover:bg-muted/50 transition-colors opacity-50 cursor-not-allowed"
            >
              <Calendar className="h-3.5 w-3.5" />
              Date Range
            </button>
            <button
              disabled
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-muted-foreground rounded-md border border-border/50 bg-card hover:bg-muted/50 transition-colors opacity-50 cursor-not-allowed"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm rounded-md transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="flex-1 p-4 md:p-6 space-y-6 overflow-auto">
          <div className="space-y-6 max-w-[1320px] mx-auto w-full">
            <div className="md:hidden flex items-center gap-2 overflow-x-auto pb-1">
              <a href="#overview" className="whitespace-nowrap text-xs font-medium px-3 py-1.5 rounded-full border bg-card">
                Overview
              </a>
              <a href="#trends" className="whitespace-nowrap text-xs font-medium px-3 py-1.5 rounded-full border bg-card">
                Trends
              </a>
              <a href="#modes-models" className="whitespace-nowrap text-xs font-medium px-3 py-1.5 rounded-full border bg-card">
                Models
              </a>
              <a href="#tools" className="whitespace-nowrap text-xs font-medium px-3 py-1.5 rounded-full border bg-card">
                Tools
              </a>
            </div>

            {/* Compact Metrics Row */}
            <motion.section
              id="overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <CompactMetrics />
            </motion.section>

            {/* Executive Trends */}
            <motion.section
              id="trends"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.07 }}
            >
              <ExecutiveTrendsSection />
            </motion.section>

            {/* Mode/Model/Variant/Provider Cards */}
            <motion.section
              id="modes-models"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
            >
              <ModeModelCards />
            </motion.section>

            {/* Tool Analysis */}
            <motion.section
              id="tools"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.2 }}
            >
              <div className="mb-3">
                <h3 className="text-sm font-medium">Tool Usage Analysis</h3>
                <p className="text-xs text-muted-foreground">
                  Frequency, reliability, and latency for high-traffic tools
                </p>
              </div>
              <ToolAnalysisSection />
            </motion.section>
          </div>
        </main>

        {/* Footer */}
        <footer className="border-t px-6 py-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>Data updates after running the ingestion script</span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
            Connected to DuckDB
          </span>
        </footer>
      </div>
    </div>
  );
}
