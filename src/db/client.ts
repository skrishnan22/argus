import duckdb from "duckdb";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface DbConfig {
  path: string;
}

export class InsightsDb {
  private db: duckdb.Database;
  private connection: duckdb.Connection;

  constructor(config: DbConfig) {
    this.db = new duckdb.Database(config.path);
    this.connection = this.db.connect();
  }

  /**
   * Initialize schema from schema.sql
   */
  async initialize(): Promise<void> {
    const schemaPath = join(__dirname, "schema.sql");
    const schema = readFileSync(schemaPath, "utf-8");

    // DuckDB can execute multiple statements at once via exec
    await this.exec(schema);

    console.log("Schema initialized successfully");
  }

  /**
   * Execute multiple SQL statements (for schema init)
   */
  exec(sql: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.connection.exec(sql, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  /**
   * Execute a query that doesn't return rows
   */
  run(sql: string, params?: unknown[]): Promise<void> {
    return new Promise((resolve, reject) => {
      if (params && params.length > 0) {
        this.connection.run(sql, ...params, (err) => {
          if (err) reject(err);
          else resolve();
        });
      } else {
        this.connection.run(sql, (err) => {
          if (err) reject(err);
          else resolve();
        });
      }
    });
  }

  /**
   * Execute a query that returns rows
   */
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<T[]> {
    return new Promise((resolve, reject) => {
      if (params && params.length > 0) {
        this.connection.all(sql, ...params, (err, rows) => {
          if (err) reject(err);
          else resolve(rows as T[]);
        });
      } else {
        this.connection.all(sql, (err, rows) => {
          if (err) reject(err);
          else resolve(rows as T[]);
        });
      }
    });
  }

  /**
   * Insert multiple rows efficiently
   */
  async insertMany(
    table: string,
    columns: string[],
    rows: unknown[][]
  ): Promise<number> {
    if (rows.length === 0) return 0;

    const placeholders = columns.map(() => "?").join(", ");
    const sql = `INSERT OR REPLACE INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`;

    const stmt = this.connection.prepare(sql);

    for (const row of rows) {
      stmt.run(...row);
    }

    stmt.finalize();
    return rows.length;
  }

  /**
   * Get count from a table
   */
  async count(table: string, where?: string): Promise<number> {
    const sql = where
      ? `SELECT COUNT(*) as cnt FROM ${table} WHERE ${where}`
      : `SELECT COUNT(*) as cnt FROM ${table}`;

    const result = await this.query<{ cnt: number }>(sql);
    return result[0]?.cnt ?? 0;
  }

  /**
   * Close the database connection
   */
  close(): void {
    this.connection.close();
    this.db.close();
  }
}

/**
 * Create a new database instance
 */
export function createDb(path: string): InsightsDb {
  return new InsightsDb({ path });
}

/**
 * Default database path
 */
export const DEFAULT_DB_PATH = join(
  process.cwd(),
  "data",
  "insights.duckdb"
);
