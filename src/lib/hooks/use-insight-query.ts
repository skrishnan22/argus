"use client";

import { useEffect, useState } from "react";
import type { InsightQueryName } from "@/db/queries";

interface UseInsightQueryResult<T> {
  data: T[] | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useInsightQuery<T = Record<string, unknown>>(
  queryName: InsightQueryName
): UseInsightQueryResult<T> {
  const [data, setData] = useState<T[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refetchKey, setRefetchKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchData() {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `/api/insights?query=${encodeURIComponent(queryName)}`,
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(result.error || "Failed to fetch data");
        }

        if (!Array.isArray(result.data)) {
          throw new Error("Invalid response shape");
        }

        setData(result.data as T[]);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchData();

    return () => {
      controller.abort();
    };
  }, [queryName, refetchKey]);

  const refetch = () => setRefetchKey((k) => k + 1);

  return { data, isLoading, error, refetch };
}
