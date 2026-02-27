import { NextRequest, NextResponse } from "next/server";
import duckdb from "duckdb";
import { join } from "path";
import { existsSync } from "fs";
import { insightQueries, type InsightQueryName } from "@/db/queries";

const DB_PATH = join(process.cwd(), "data", "insights.duckdb");

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Convert BigInt to Number for JSON serialization
function serializeRow(row: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (typeof value === "bigint") {
      const asNumber = Number(value);
      result[key] = Number.isSafeInteger(asNumber)
        ? asNumber
        : value.toString();
    } else if (value instanceof Date) {
      result[key] = value.toISOString();
    } else {
      result[key] = value;
    }
  }
  return result;
}

// Helper to run query with DuckDB
async function runQuery<T = Record<string, unknown>>(
  sql: string
): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const db = new duckdb.Database(DB_PATH, { access_mode: "READ_ONLY" });
    const conn = db.connect();

    conn.all(sql, (err, rows) => {
      conn.close();
      db.close();

      if (err) {
        reject(err);
      } else {
        const serialized = (rows as Record<string, unknown>[]).map(serializeRow);
        resolve(serialized as T[]);
      }
    });
  });
}

export async function GET(request: NextRequest) {
  if (!existsSync(DB_PATH)) {
    return NextResponse.json(
      {
        error: "Insights database not found",
        details: "Run pnpm ingest:opencode to generate data/insights.duckdb",
      },
      { status: 503 }
    );
  }

  const searchParams = request.nextUrl.searchParams;
  const rawQuery = searchParams.get("query");

  if (!rawQuery) {
    return NextResponse.json(
      { error: "Missing 'query' parameter" },
      { status: 400 }
    );
  }

  if (!Object.hasOwn(insightQueries, rawQuery)) {
    return NextResponse.json(
      { error: `Unknown query: ${rawQuery}` },
      { status: 400 }
    );
  }

  const queryName = rawQuery as InsightQueryName;
  const sql = insightQueries[queryName];

  try {
    const data = await runQuery(sql);
    return NextResponse.json({ data });
  } catch (error) {
    console.error(`Query error for ${queryName}:`, error);
    return NextResponse.json(
      { error: "Query execution failed", details: String(error) },
      { status: 500 }
    );
  }
}
