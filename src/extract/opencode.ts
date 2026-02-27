import { InsightsDb } from "../db/client.js";

/**
 * OpenCode data paths
 */
export const OPENCODE_DB_PATH =
  process.env.OPENCODE_DB_PATH ||
  `${process.env.HOME}/.local/share/opencode/opencode.db`;

/**
 * Main extractor class for OpenCode data
 * Uses DuckDB's native SQLite reader for efficient extraction
 */
export class OpenCodeExtractor {
  private sourcePath: string;
  private targetDb: InsightsDb;

  constructor(sourcePath: string, targetDb: InsightsDb) {
    this.sourcePath = sourcePath;
    this.targetDb = targetDb;
  }

  /**
   * Run the full extraction using DuckDB's native SQLite reader
   */
  async extract(): Promise<ExtractStats> {
    const stats: ExtractStats = {
      sessions: 0,
      messages: 0,
      parts: 0,
      toolCalls: 0,
      reasoningBlocks: 0,
      fileAccesses: 0,
      warnings: [],
    };

    console.log("Starting OpenCode extraction (using DuckDB SQLite reader)...");

    // Attach the SQLite database
    await this.targetDb.exec(`
      INSTALL sqlite;
      LOAD sqlite;
      ATTACH '${this.sourcePath}' AS opencode (TYPE SQLITE, READ_ONLY);
    `);
    console.log("  Attached OpenCode SQLite database");

    try {
      // Begin transaction for atomicity
      await this.targetDb.exec(`BEGIN TRANSACTION`);

      // Clear prior OpenCode data (leaf-to-root order for FK safety)
      await this.clearPriorData();
      console.log("  Cleared prior OpenCode data");

      // Step 1: Extract sessions with hierarchy
      stats.sessions = await this.extractSessions();
      console.log(`  Extracted ${stats.sessions} sessions`);

      // Step 2: Extract messages
      stats.messages = await this.extractMessages();
      console.log(`  Extracted ${stats.messages} messages`);

      // Step 3: Extract parts and tool calls
      const partStats = await this.extractParts();
      stats.parts = partStats.parts;
      stats.toolCalls = partStats.toolCalls;
      stats.reasoningBlocks = partStats.reasoningBlocks;
      stats.fileAccesses = partStats.fileAccesses;
      console.log(`  Extracted ${stats.parts} parts, ${stats.toolCalls} tool calls`);

      // Step 4: Update session aggregates
      await this.updateSessionAggregates();
      console.log("  Updated session aggregates");

      // Step 5: Link subagent sessions to parent tool calls
      await this.linkSubagentSessions();
      console.log("  Linked subagent sessions");

      // Step 6: Validate relational integrity before commit
      const integrityIssues = await this.runIntegrityChecks();
      if (integrityIssues.length > 0) {
        throw new Error(
          `Integrity validation failed: ${integrityIssues.join("; ")}`
        );
      }
      console.log("  Integrity checks passed");

      // Step 7: Compare extraction coverage vs source counts
      stats.warnings = await this.compareSourceTargetCounts();
      if (stats.warnings.length > 0) {
        console.log(`  Extraction warnings: ${stats.warnings.length}`);
      }

      // Commit transaction
      await this.targetDb.exec(`COMMIT`);

    } catch (error) {
      // Rollback on any error
      await this.targetDb.exec(`ROLLBACK`).catch(() => {});
      throw error;

    } finally {
      // Always detach SQLite, even on error
      await this.targetDb.exec(`DETACH opencode`).catch(() => {});
    }

    return stats;
  }

  /**
   * Clear prior OpenCode data before re-ingesting
   * Delete in leaf-to-root order to respect foreign key relationships
   */
  private async clearPriorData(): Promise<void> {
    await this.targetDb.exec(`
      DELETE FROM file_accesses WHERE session_id IN (SELECT session_id FROM sessions WHERE source_system = 'opencode');
      DELETE FROM reasoning_blocks WHERE source_system = 'opencode';
      DELETE FROM tool_calls WHERE source_system = 'opencode';
      DELETE FROM parts WHERE source_system = 'opencode';
      DELETE FROM messages WHERE source_system = 'opencode';
      DELETE FROM events WHERE source_system = 'opencode';
      DELETE FROM sessions WHERE source_system = 'opencode';
    `);
  }

  /**
   * Extract sessions with parent/child hierarchy using pure SQL
   */
  private async extractSessions(): Promise<number> {
    // Use a recursive CTE to compute depth and root_session_id
    await this.targetDb.exec(`
      INSERT INTO sessions (
        session_id,
        source_system,
        parent_session_id,
        root_session_id,
        depth,
        project_id,
        slug,
        title,
        directory,
        version,
        started_at,
        ended_at,
        duration_ms,
        status,
        summary_additions,
        summary_deletions,
        summary_files_changed
      )
      WITH RECURSIVE session_tree AS (
        -- Base case: root sessions (no parent OR parent doesn't exist)
        SELECT
          id,
          parent_id,
          id AS root_id,
          0 AS depth
        FROM opencode.session s
        WHERE parent_id IS NULL
          OR parent_id = ''
          OR parent_id NOT IN (SELECT id FROM opencode.session)

        UNION ALL

        -- Recursive case: child sessions (only if parent exists)
        SELECT
          s.id,
          s.parent_id,
          st.root_id,
          st.depth + 1
        FROM opencode.session s
        JOIN session_tree st ON s.parent_id = st.id
      )
      SELECT
        'opencode:' || s.id,
        'opencode',
        CASE
          WHEN s.parent_id IS NOT NULL
            AND s.parent_id != ''
            AND s.parent_id IN (SELECT id FROM opencode.session)
          THEN 'opencode:' || s.parent_id
          ELSE NULL
        END,
        'opencode:' || st.root_id,
        st.depth,
        s.project_id,
        s.slug,
        s.title,
        s.directory,
        s.version,
        to_timestamp(s.time_created / 1000.0),
        to_timestamp(s.time_updated / 1000.0),
        s.time_updated - s.time_created,
        CASE WHEN s.time_archived IS NOT NULL THEN 'completed' ELSE 'unknown' END,
        COALESCE(s.summary_additions, 0),
        COALESCE(s.summary_deletions, 0),
        COALESCE(s.summary_files, 0)
      FROM opencode.session s
      JOIN session_tree st ON s.id = st.id
    `);

    const result = await this.targetDb.query<{ cnt: number }>(`
      SELECT COUNT(*) as cnt FROM sessions WHERE source_system = 'opencode'
    `);
    return result[0]?.cnt ?? 0;
  }

  /**
   * Extract messages from OpenCode using pure SQL with JSON extraction
   */
  private async extractMessages(): Promise<number> {
    await this.targetDb.exec(`
      INSERT INTO messages (
        message_id,
        session_id,
        source_system,
        parent_message_id,
        role,
        created_at,
        completed_at,
        duration_ms,
        provider_id,
        model_id,
        input_tokens,
        output_tokens,
        reasoning_tokens,
        cache_read_tokens,
        cache_write_tokens,
        cost_usd,
        finish_reason,
        error_name,
        error_message,
        metadata
      )
      SELECT
        'opencode:' || m.id,
        'opencode:' || m.session_id,
        'opencode',
        CASE WHEN json_extract_string(m.data, '$.parentID') IS NOT NULL AND json_extract_string(m.data, '$.parentID') != ''
             THEN 'opencode:' || json_extract_string(m.data, '$.parentID') ELSE NULL END,
        COALESCE(json_extract_string(m.data, '$.role'), 'unknown'),
        to_timestamp(CAST(json_extract(m.data, '$.time.created') AS BIGINT) / 1000.0),
        to_timestamp(CAST(json_extract(m.data, '$.time.completed') AS BIGINT) / 1000.0),
        CASE
          WHEN json_extract_string(m.data, '$.role') = 'assistant'
          THEN CAST(json_extract(m.data, '$.time.completed') AS BIGINT) - CAST(json_extract(m.data, '$.time.created') AS BIGINT)
          ELSE NULL
        END,
        json_extract_string(m.data, '$.providerID'),
        json_extract_string(m.data, '$.modelID'),
        CASE WHEN json_extract_string(m.data, '$.role') = 'assistant' THEN CAST(json_extract(m.data, '$.tokens.input') AS BIGINT) ELSE NULL END,
        CASE WHEN json_extract_string(m.data, '$.role') = 'assistant' THEN CAST(json_extract(m.data, '$.tokens.output') AS BIGINT) ELSE NULL END,
        CASE WHEN json_extract_string(m.data, '$.role') = 'assistant' THEN CAST(json_extract(m.data, '$.tokens.reasoning') AS BIGINT) ELSE NULL END,
        CASE WHEN json_extract_string(m.data, '$.role') = 'assistant' THEN CAST(json_extract(m.data, '$.tokens.cache.read') AS BIGINT) ELSE NULL END,
        CASE WHEN json_extract_string(m.data, '$.role') = 'assistant' THEN CAST(json_extract(m.data, '$.tokens.cache.write') AS BIGINT) ELSE NULL END,
        CASE WHEN json_extract_string(m.data, '$.role') = 'assistant' THEN CAST(json_extract(m.data, '$.cost') AS DECIMAL(18,6)) ELSE NULL END,
        json_extract_string(m.data, '$.finish'),
        json_extract_string(m.data, '$.error.name'),
        json_extract_string(m.data, '$.error.data.message'),
        json_object(
          'mode', json_extract_string(m.data, '$.mode'),
          'agent', json_extract_string(m.data, '$.agent'),
          'variant', json_extract_string(m.data, '$.variant')
        )
      FROM opencode.message m
    `);

    const result = await this.targetDb.query<{ cnt: number }>(`
      SELECT COUNT(*) as cnt FROM messages WHERE source_system = 'opencode'
    `);
    return result[0]?.cnt ?? 0;
  }

  /**
   * Extract parts (tool calls, reasoning, text) using pure SQL
   * Note: We skip storing output_text/encrypted_content to avoid memory issues with huge blobs
   */
  private async extractParts(): Promise<PartStats> {
    // Insert all parts
    await this.targetDb.exec(`
      INSERT INTO parts (
        part_id,
        message_id,
        session_id,
        source_system,
        part_type,
        started_at,
        ended_at,
        duration_ms,
        text_content,
        text_length
      )
      SELECT
        'opencode:' || p.id,
        'opencode:' || p.message_id,
        'opencode:' || p.session_id,
        'opencode',
        json_extract_string(p.data, '$.type'),
        CASE json_extract_string(p.data, '$.type')
          WHEN 'tool' THEN to_timestamp(CAST(json_extract(p.data, '$.state.time.start') AS BIGINT) / 1000.0)
          ELSE to_timestamp(CAST(json_extract(p.data, '$.time.start') AS BIGINT) / 1000.0)
        END,
        CASE json_extract_string(p.data, '$.type')
          WHEN 'tool' THEN to_timestamp(CAST(json_extract(p.data, '$.state.time.end') AS BIGINT) / 1000.0)
          ELSE to_timestamp(CAST(json_extract(p.data, '$.time.end') AS BIGINT) / 1000.0)
        END,
        CASE json_extract_string(p.data, '$.type')
          WHEN 'tool' THEN CAST(json_extract(p.data, '$.state.time.end') AS BIGINT) - CAST(json_extract(p.data, '$.state.time.start') AS BIGINT)
          ELSE CAST(json_extract(p.data, '$.time.end') AS BIGINT) - CAST(json_extract(p.data, '$.time.start') AS BIGINT)
        END,
        CASE WHEN json_extract_string(p.data, '$.type') = 'text' THEN LEFT(json_extract_string(p.data, '$.text'), 10000) ELSE NULL END,
        CASE WHEN json_extract_string(p.data, '$.type') = 'text' THEN LENGTH(json_extract_string(p.data, '$.text')) ELSE NULL END
      FROM opencode.part p
    `);

    // Insert tool calls (skip output_text to avoid huge blobs)
    // Use part_id as tool_call_id to ensure uniqueness (callID can repeat across sessions)
    await this.targetDb.exec(`
      INSERT INTO tool_calls (
        tool_call_id,
        part_id,
        message_id,
        session_id,
        source_system,
        tool_name,
        status,
        started_at,
        ended_at,
        duration_ms,
        input_json,
        output_size_bytes,
        error_message,
        spawned_session_id,
        target_file_path
      )
      SELECT
        'opencode:' || p.id,  -- Use part_id as tool_call_id for uniqueness
        'opencode:' || p.id,
        'opencode:' || p.message_id,
        'opencode:' || p.session_id,
        'opencode',
        COALESCE(json_extract_string(p.data, '$.tool'), 'unknown'),
        COALESCE(json_extract_string(p.data, '$.state.status'), 'unknown'),
        to_timestamp(CAST(json_extract(p.data, '$.state.time.start') AS BIGINT) / 1000.0),
        to_timestamp(CAST(json_extract(p.data, '$.state.time.end') AS BIGINT) / 1000.0),
        CAST(json_extract(p.data, '$.state.time.end') AS BIGINT) - CAST(json_extract(p.data, '$.state.time.start') AS BIGINT),
        json_extract_string(p.data, '$.state.input'),
        LENGTH(COALESCE(json_extract_string(p.data, '$.state.output'), '')),
        json_extract_string(p.data, '$.state.error'),
        CASE WHEN json_extract_string(p.data, '$.tool') = 'task'
             THEN 'opencode:' || json_extract_string(p.data, '$.state.metadata.sessionId') ELSE NULL END,
        COALESCE(
          json_extract_string(p.data, '$.state.input.file_path'),
          json_extract_string(p.data, '$.state.input.filePath'),
          json_extract_string(p.data, '$.state.input.path'),
          NULLIF(
            regexp_extract(
              json_extract_string(p.data, '$.state.input.patchText'),
              '\\*\\*\\* (?:Update|Add|Delete) File: ([^\\n]+)',
              1
            ),
            ''
          )
        )
      FROM opencode.part p
      WHERE json_extract_string(p.data, '$.type') = 'tool'
    `);

    // Insert reasoning blocks (skip encrypted_content to avoid huge blobs)
    await this.targetDb.exec(`
      INSERT INTO reasoning_blocks (
        reasoning_id,
        part_id,
        message_id,
        session_id,
        source_system,
        visible_text,
        started_at,
        ended_at,
        duration_ms
      )
      SELECT
        'opencode:' || p.id,
        'opencode:' || p.id,
        'opencode:' || p.message_id,
        'opencode:' || p.session_id,
        'opencode',
        LEFT(json_extract_string(p.data, '$.text'), 10000),
        to_timestamp(CAST(json_extract(p.data, '$.time.start') AS BIGINT) / 1000.0),
        to_timestamp(CAST(json_extract(p.data, '$.time.end') AS BIGINT) / 1000.0),
        CAST(json_extract(p.data, '$.time.end') AS BIGINT) - CAST(json_extract(p.data, '$.time.start') AS BIGINT)
      FROM opencode.part p
      WHERE json_extract_string(p.data, '$.type') = 'reasoning'
    `);

    // Insert file accesses for read/write/edit tools
    await this.targetDb.exec(`
      INSERT INTO file_accesses (
        id,
        session_id,
        tool_call_id,
        file_path,
        access_type,
        accessed_at
      )
      SELECT
        COALESCE((SELECT MAX(id) FROM file_accesses), 0) + ROW_NUMBER() OVER () AS id,
        'opencode:' || p.session_id,
        'opencode:' || p.id,  -- Use part_id as tool_call_id to match tool_calls table
        COALESCE(
          json_extract_string(p.data, '$.state.input.file_path'),
          json_extract_string(p.data, '$.state.input.filePath'),
          json_extract_string(p.data, '$.state.input.path'),
          NULLIF(
            regexp_extract(
              json_extract_string(p.data, '$.state.input.patchText'),
              '\\*\\*\\* (?:Update|Add|Delete) File: ([^\\n]+)',
              1
            ),
            ''
          )
        ),
        CASE
          WHEN json_extract_string(p.data, '$.tool') = 'apply_patch' THEN 'edit'
          ELSE json_extract_string(p.data, '$.tool')
        END,
        to_timestamp(CAST(json_extract(p.data, '$.state.time.start') AS BIGINT) / 1000.0)
      FROM opencode.part p
      WHERE json_extract_string(p.data, '$.type') = 'tool'
        AND json_extract_string(p.data, '$.tool') IN ('read', 'write', 'edit', 'glob', 'grep', 'apply_patch')
        AND COALESCE(
          json_extract_string(p.data, '$.state.input.file_path'),
          json_extract_string(p.data, '$.state.input.filePath'),
          json_extract_string(p.data, '$.state.input.path'),
          NULLIF(
            regexp_extract(
              json_extract_string(p.data, '$.state.input.patchText'),
              '\\*\\*\\* (?:Update|Add|Delete) File: ([^\\n]+)',
              1
            ),
            ''
          )
        ) IS NOT NULL
    `);

    // Get counts
    const [parts, toolCalls, reasoning, fileAccesses] = await Promise.all([
      this.targetDb.query<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM parts WHERE source_system = 'opencode'`),
      this.targetDb.query<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM tool_calls WHERE source_system = 'opencode'`),
      this.targetDb.query<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM reasoning_blocks WHERE source_system = 'opencode'`),
      this.targetDb.query<{ cnt: number }>(`
        SELECT COUNT(*) as cnt
        FROM file_accesses f
        JOIN sessions s ON s.session_id = f.session_id
        WHERE s.source_system = 'opencode'
      `),
    ]);

    return {
      parts: parts[0]?.cnt ?? 0,
      toolCalls: toolCalls[0]?.cnt ?? 0,
      reasoningBlocks: reasoning[0]?.cnt ?? 0,
      fileAccesses: fileAccesses[0]?.cnt ?? 0,
    };
  }

  /**
   * Update session-level aggregates from messages and tool_calls
   * Split into separate queries to avoid JOIN row multiplication
   */
  private async updateSessionAggregates(): Promise<void> {
    // 1. Update message-derived stats (tokens, cost, errors)
    await this.targetDb.run(`
      UPDATE sessions SET
        total_messages = sub.msg_count,
        total_input_tokens = sub.input_tokens,
        total_output_tokens = sub.output_tokens,
        total_reasoning_tokens = sub.reasoning_tokens,
        total_cache_read_tokens = sub.cache_read,
        total_cache_write_tokens = sub.cache_write,
        total_cost_usd = sub.cost,
        error_count = sub.errors
      FROM (
        SELECT
          session_id,
          COUNT(*) AS msg_count,
          COALESCE(SUM(input_tokens), 0) AS input_tokens,
          COALESCE(SUM(output_tokens), 0) AS output_tokens,
          COALESCE(SUM(reasoning_tokens), 0) AS reasoning_tokens,
          COALESCE(SUM(cache_read_tokens), 0) AS cache_read,
          COALESCE(SUM(cache_write_tokens), 0) AS cache_write,
          COALESCE(SUM(cost_usd), 0) AS cost,
          SUM(CASE WHEN error_name IS NOT NULL THEN 1 ELSE 0 END) AS errors
        FROM messages
        WHERE role = 'assistant'
        GROUP BY session_id
      ) sub
      WHERE sessions.session_id = sub.session_id
    `);

    // 2. Update tool call counts separately
    await this.targetDb.run(`
      UPDATE sessions SET
        total_tool_calls = sub.tool_count
      FROM (
        SELECT session_id, COUNT(*) AS tool_count
        FROM tool_calls
        GROUP BY session_id
      ) sub
      WHERE sessions.session_id = sub.session_id
    `);
  }

  /**
   * Link subagent sessions back to the parent tool_call that spawned them
   */
  private async linkSubagentSessions(): Promise<void> {
    // Update sessions.parent_session_id based on tool_calls.spawned_session_id
    await this.targetDb.run(`
      UPDATE sessions SET
        parent_session_id = parent_tool.session_id
      FROM (
        SELECT spawned_session_id, session_id
        FROM tool_calls
        WHERE spawned_session_id IS NOT NULL
      ) parent_tool
      WHERE sessions.session_id = parent_tool.spawned_session_id
        AND sessions.parent_session_id IS NULL
    `);
  }

  private async runIntegrityChecks(): Promise<string[]> {
    const checks: Array<{ name: string; sql: string }> = [
      {
        name: "orphan_messages",
        sql: `
          SELECT COUNT(*) AS cnt
          FROM messages m
          LEFT JOIN sessions s ON s.session_id = m.session_id
          WHERE m.source_system = 'opencode'
            AND s.session_id IS NULL
        `,
      },
      {
        name: "orphan_parts",
        sql: `
          SELECT COUNT(*) AS cnt
          FROM parts p
          LEFT JOIN messages m ON m.message_id = p.message_id
          WHERE p.source_system = 'opencode'
            AND m.message_id IS NULL
        `,
      },
      {
        name: "orphan_tool_calls",
        sql: `
          SELECT COUNT(*) AS cnt
          FROM tool_calls t
          LEFT JOIN parts p ON p.part_id = t.part_id
          WHERE t.source_system = 'opencode'
            AND p.part_id IS NULL
        `,
      },
      {
        name: "orphan_reasoning_blocks",
        sql: `
          SELECT COUNT(*) AS cnt
          FROM reasoning_blocks r
          LEFT JOIN parts p ON p.part_id = r.part_id
          WHERE r.source_system = 'opencode'
            AND p.part_id IS NULL
        `,
      },
      {
        name: "negative_message_durations",
        sql: `
          SELECT COUNT(*) AS cnt
          FROM messages
          WHERE source_system = 'opencode'
            AND duration_ms < 0
        `,
      },
      {
        name: "negative_part_durations",
        sql: `
          SELECT COUNT(*) AS cnt
          FROM parts
          WHERE source_system = 'opencode'
            AND duration_ms < 0
        `,
      },
      {
        name: "negative_tool_durations",
        sql: `
          SELECT COUNT(*) AS cnt
          FROM tool_calls
          WHERE source_system = 'opencode'
            AND duration_ms < 0
        `,
      },
    ];

    const issues: string[] = [];

    for (const check of checks) {
      const result = await this.targetDb.query<{ cnt: number }>(check.sql);
      const count = this.toNumber(result[0]?.cnt ?? 0);
      if (count > 0) {
        issues.push(`${check.name}=${count}`);
      }
    }

    return issues;
  }

  private async compareSourceTargetCounts(): Promise<string[]> {
    const source = await this.targetDb.query<CountComparisonRow>(`
      SELECT
        (SELECT COUNT(*) FROM opencode.session) AS sessions,
        (SELECT COUNT(*) FROM opencode.message) AS messages,
        (SELECT COUNT(*) FROM opencode.message m WHERE json_extract_string(m.data, '$.role') = 'assistant') AS assistant_messages,
        (SELECT COUNT(*) FROM opencode.part) AS parts,
        (SELECT COUNT(*) FROM opencode.part p WHERE json_extract_string(p.data, '$.type') = 'tool') AS tool_calls,
        (SELECT COUNT(*) FROM opencode.part p WHERE json_extract_string(p.data, '$.type') = 'reasoning') AS reasoning_blocks
    `);

    const target = await this.targetDb.query<CountComparisonRow>(`
      SELECT
        (SELECT COUNT(*) FROM sessions WHERE source_system = 'opencode') AS sessions,
        (SELECT COUNT(*) FROM messages WHERE source_system = 'opencode') AS messages,
        (SELECT COUNT(*) FROM messages WHERE source_system = 'opencode' AND role = 'assistant') AS assistant_messages,
        (SELECT COUNT(*) FROM parts WHERE source_system = 'opencode') AS parts,
        (SELECT COUNT(*) FROM tool_calls WHERE source_system = 'opencode') AS tool_calls,
        (SELECT COUNT(*) FROM reasoning_blocks WHERE source_system = 'opencode') AS reasoning_blocks
    `);

    const sourceRow = source[0];
    const targetRow = target[0];
    if (!sourceRow || !targetRow) {
      return ["count_comparison_unavailable"];
    }

    const keys: Array<keyof CountComparisonRow> = [
      "sessions",
      "messages",
      "assistant_messages",
      "parts",
      "tool_calls",
      "reasoning_blocks",
    ];

    const warnings: string[] = [];
    for (const key of keys) {
      const sourceCount = this.toNumber(sourceRow[key] ?? 0);
      const targetCount = this.toNumber(targetRow[key] ?? 0);
      if (sourceCount !== targetCount) {
        warnings.push(
          `count_mismatch_${key}: source=${sourceCount}, target=${targetCount}`
        );
      }
    }

    return warnings;
  }

  private toNumber(value: unknown): number {
    if (typeof value === "bigint") {
      return Number(value);
    }

    if (typeof value === "number") {
      return value;
    }

    return Number(value ?? 0);
  }

  close(): void {
    // No-op: DuckDB handles cleanup automatically
  }
}

interface ExtractStats {
  sessions: number;
  messages: number;
  parts: number;
  toolCalls: number;
  reasoningBlocks: number;
  fileAccesses: number;
  warnings: string[];
}

interface CountComparisonRow {
  sessions: number;
  messages: number;
  assistant_messages: number;
  parts: number;
  tool_calls: number;
  reasoning_blocks: number;
}

interface PartStats {
  parts: number;
  toolCalls: number;
  reasoningBlocks: number;
  fileAccesses: number;
}
