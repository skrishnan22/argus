/**
 * Pre-defined insight queries for the dashboard
 *
 * Each query returns data suitable for a specific visualization type.
 */

export const insightQueries = {
  // ============================================================
  // OVERVIEW METRICS (Cards/Numbers)
  // ============================================================

  /**
   * 1. Total counts - sessions, messages, tool calls
   */
  totalCounts: `
    WITH session_rollup AS (
      SELECT
        COUNT(*) AS total_sessions,
        SUM(CASE WHEN depth = 0 THEN 1 ELSE 0 END) AS root_sessions,
        SUM(CASE WHEN depth > 0 THEN 1 ELSE 0 END) AS subagent_sessions
      FROM sessions
    ),
    message_rollup AS (
      SELECT
        COUNT(*) AS total_messages,
        SUM(CASE WHEN m.role = 'assistant' THEN 1 ELSE 0 END) AS assistant_messages,
        SUM(CASE WHEN m.role = 'assistant' AND s.depth = 0 THEN 1 ELSE 0 END) AS root_assistant_messages
      FROM messages m
      LEFT JOIN sessions s ON s.session_id = m.session_id
    ),
    tool_rollup AS (
      SELECT
        COUNT(*) AS total_tool_calls,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_tool_calls,
        SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) AS failed_tool_calls,
        SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) AS running_tool_calls,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_tool_calls,
        SUM(CASE WHEN status IN ('completed', 'error') THEN 1 ELSE 0 END) AS terminal_tool_calls
      FROM tool_calls
    )
    SELECT *
    FROM session_rollup, message_rollup, tool_rollup
  `,

  /**
   * 2. Token usage totals
   */
  tokenTotals: `
    SELECT
      SUM(total_input_tokens) AS total_input_tokens,
      SUM(total_output_tokens) AS total_output_tokens,
      SUM(total_reasoning_tokens) AS total_reasoning_tokens,
      SUM(total_cache_read_tokens) AS total_cache_read_tokens,
      SUM(total_cache_write_tokens) AS total_cache_write_tokens,
      SUM(total_cost_usd) AS total_cost_usd,
      SUM(CASE WHEN depth = 0 THEN total_input_tokens ELSE 0 END) AS root_input_tokens,
      SUM(CASE WHEN depth = 0 THEN total_output_tokens ELSE 0 END) AS root_output_tokens,
      SUM(CASE WHEN depth = 0 THEN total_reasoning_tokens ELSE 0 END) AS root_reasoning_tokens
    FROM sessions
  `,

  // ============================================================
  // TOOL ANALYSIS (Bar Charts)
  // ============================================================

  /**
   * 3. Tool call frequency - which tools are used most
   */
  toolFrequency: `
    SELECT
      tool_name,
      COUNT(*) AS call_count,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS successful,
      SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN status IN ('running', 'pending') THEN 1 ELSE 0 END) AS in_flight,
      SUM(CASE WHEN status NOT IN ('completed', 'error', 'running', 'pending') THEN 1 ELSE 0 END) AS other_status
    FROM tool_calls
    GROUP BY tool_name
    ORDER BY call_count DESC
    LIMIT 20
  `,

  /**
   * 4. Tool failure rates - which tools fail most
   */
  toolFailureRates: `
    SELECT
      tool_name,
      COUNT(*) AS total_calls,
      SUM(CASE WHEN status IN ('completed', 'error') THEN 1 ELSE 0 END) AS terminal_calls,
      SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) AS errors,
      SUM(CASE WHEN status IN ('running', 'pending') THEN 1 ELSE 0 END) AS in_flight_calls,
      ROUND(
        100.0 * SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END)
        / NULLIF(SUM(CASE WHEN status IN ('completed', 'error') THEN 1 ELSE 0 END), 0),
        2
      ) AS error_rate_pct
    FROM tool_calls
    GROUP BY tool_name
    HAVING SUM(CASE WHEN status IN ('completed', 'error') THEN 1 ELSE 0 END) >= 10
    ORDER BY error_rate_pct DESC, errors DESC
    LIMIT 15
  `,

  /**
   * 5. Slowest tools (p50/p95 latency)
   */
  slowestTools: `
    SELECT
      tool_name,
      COUNT(*) AS call_count,
      ROUND(AVG(duration_ms), 0) AS avg_ms,
      ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY duration_ms), 0) AS p50_ms,
      ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms), 0) AS p95_ms,
      MAX(duration_ms) AS max_ms
    FROM tool_calls
    WHERE duration_ms IS NOT NULL AND duration_ms > 0
    GROUP BY tool_name
    HAVING COUNT(*) >= 5
    ORDER BY p95_ms DESC
    LIMIT 15
  `,

  // ============================================================
  // MODEL ANALYSIS (Pie Charts, Bar Charts)
  // ============================================================

  /**
   * 6. Model usage distribution
   */
  modelUsage: `
    SELECT
      model_id,
      provider_id,
      COUNT(*) AS message_count,
      SUM(input_tokens) AS total_input_tokens,
      SUM(output_tokens) AS total_output_tokens,
      ROUND(AVG(duration_ms), 0) AS avg_duration_ms
    FROM messages
    WHERE role = 'assistant' AND model_id IS NOT NULL
    GROUP BY model_id, provider_id
    ORDER BY message_count DESC
  `,

  /**
   * 7. Provider split
   */
  providerSplit: `
    SELECT
      provider_id,
      COUNT(*) AS message_count,
      SUM(input_tokens) AS total_input_tokens,
      SUM(output_tokens) AS total_output_tokens
    FROM messages
    WHERE role = 'assistant' AND provider_id IS NOT NULL
    GROUP BY provider_id
    ORDER BY message_count DESC
  `,

  // ============================================================
  // ERROR ANALYSIS (Bar Charts, Tables)
  // ============================================================

  /**
   * 8. Error taxonomy - what errors occur
   */
  errorTaxonomy: `
    SELECT
      error_name,
      COUNT(*) AS occurrences,
      COUNT(DISTINCT session_id) AS affected_sessions
    FROM messages
    WHERE error_name IS NOT NULL
    GROUP BY error_name
    ORDER BY occurrences DESC
  `,

  /**
   * 9. Tool error details - specific tool failures
   */
  toolErrorDetails: `
    SELECT
      tool_name,
      error_message,
      COUNT(*) AS occurrences
    FROM tool_calls
    WHERE status = 'error' AND error_message IS NOT NULL
    GROUP BY tool_name, error_message
    ORDER BY occurrences DESC
    LIMIT 20
  `,

  // ============================================================
  // TIME ANALYSIS (Line Charts, Histograms)
  // ============================================================

  /**
   * 10. Session duration distribution
   */
  sessionDurationDistribution: `
    SELECT
      CASE
        WHEN duration_ms < 60000 THEN '< 1 min'
        WHEN duration_ms < 300000 THEN '1-5 min'
        WHEN duration_ms < 900000 THEN '5-15 min'
        WHEN duration_ms < 1800000 THEN '15-30 min'
        WHEN duration_ms < 3600000 THEN '30-60 min'
        ELSE '> 1 hour'
      END AS duration_bucket,
      COUNT(*) AS session_count
    FROM sessions
    WHERE depth = 0 AND duration_ms IS NOT NULL
    GROUP BY duration_bucket
    ORDER BY MIN(duration_ms)
  `,

  /**
   * 11. Daily activity pattern
   */
  dailyActivity: `
    SELECT
      DATE_TRUNC('day', started_at) AS day,
      COUNT(*) AS session_count,
      SUM(total_input_tokens + total_output_tokens) AS total_tokens,
      SUM(total_tool_calls) AS tool_calls
    FROM sessions
    WHERE depth = 0 AND started_at IS NOT NULL
    GROUP BY DATE_TRUNC('day', started_at)
    ORDER BY day DESC
    LIMIT 30
  `,

  /**
   * 12. Hourly activity heatmap
   */
  hourlyActivity: `
    SELECT
      EXTRACT(DOW FROM started_at) AS day_of_week,
      EXTRACT(HOUR FROM started_at) AS hour_of_day,
      COUNT(*) AS session_count
    FROM sessions
    WHERE depth = 0 AND started_at IS NOT NULL
    GROUP BY EXTRACT(DOW FROM started_at), EXTRACT(HOUR FROM started_at)
    ORDER BY day_of_week, hour_of_day
  `,

  // ============================================================
  // TOKEN ANALYSIS (Line Charts, Bar Charts)
  // ============================================================

  /**
   * 13. Tokens per session distribution
   */
  tokensPerSession: `
    SELECT
      CASE
        WHEN (total_input_tokens + total_output_tokens) < 10000 THEN '< 10K'
        WHEN (total_input_tokens + total_output_tokens) < 50000 THEN '10K-50K'
        WHEN (total_input_tokens + total_output_tokens) < 100000 THEN '50K-100K'
        WHEN (total_input_tokens + total_output_tokens) < 500000 THEN '100K-500K'
        ELSE '> 500K'
      END AS token_bucket,
      COUNT(*) AS session_count
    FROM sessions
    WHERE depth = 0
    GROUP BY token_bucket
    ORDER BY MIN(total_input_tokens + total_output_tokens)
  `,

  /**
   * 14. Cache efficiency
   * Cache hit rate approximation = cache_read / (cache_read + input)
   * OpenCode input tokens appear to represent non-cached input tokens.
   * cache_write is tracked separately as cache growth footprint.
   */
  cacheEfficiency: `
    SELECT
      SUM(total_cache_read_tokens) AS cache_read_tokens,
      SUM(total_cache_write_tokens) AS cache_write_tokens,
      SUM(total_input_tokens) AS total_input_tokens,
      SUM(total_cache_read_tokens + total_input_tokens) AS estimated_total_context_tokens,
      ROUND(
        100.0 * SUM(total_cache_read_tokens) /
        NULLIF(SUM(total_cache_read_tokens + total_input_tokens), 0),
        1
      ) AS cache_hit_rate_pct,
      ROUND(
        100.0 * SUM(total_cache_write_tokens) /
        NULLIF(SUM(total_input_tokens), 0),
        1
      ) AS cache_write_share_pct
    FROM sessions
  `,

  /**
   * 14b. Data freshness metadata
   */
  dataFreshness: `
    SELECT
      MAX(created_at) AS last_ingested_at,
      MAX(started_at) AS last_session_started_at,
      COUNT(*) AS total_session_rows
    FROM sessions
  `,

  /**
   * 14c. Weekly trend summary (last 7d vs previous 7d)
   */
  weeklyTrendSummary: `
    WITH session_daily AS (
      SELECT
        DATE_TRUNC('day', started_at) AS day,
        COUNT(*) AS session_count,
        SUM(total_input_tokens + total_output_tokens) AS total_tokens,
        SUM(total_tool_calls) AS tool_calls
      FROM sessions
      WHERE depth = 0
        AND started_at IS NOT NULL
        AND started_at >= CURRENT_DATE - INTERVAL 13 DAY
      GROUP BY 1
    ),
    session_periods AS (
      SELECT
        SUM(CASE WHEN day >= CURRENT_DATE - INTERVAL 6 DAY THEN session_count ELSE 0 END) AS sessions_7d,
        SUM(CASE WHEN day >= CURRENT_DATE - INTERVAL 13 DAY AND day < CURRENT_DATE - INTERVAL 6 DAY THEN session_count ELSE 0 END) AS sessions_prev_7d,
        SUM(CASE WHEN day >= CURRENT_DATE - INTERVAL 6 DAY THEN total_tokens ELSE 0 END) AS tokens_7d,
        SUM(CASE WHEN day >= CURRENT_DATE - INTERVAL 13 DAY AND day < CURRENT_DATE - INTERVAL 6 DAY THEN total_tokens ELSE 0 END) AS tokens_prev_7d,
        SUM(CASE WHEN day >= CURRENT_DATE - INTERVAL 6 DAY THEN tool_calls ELSE 0 END) AS tool_calls_7d,
        SUM(CASE WHEN day >= CURRENT_DATE - INTERVAL 13 DAY AND day < CURRENT_DATE - INTERVAL 6 DAY THEN tool_calls ELSE 0 END) AS tool_calls_prev_7d
      FROM session_daily
    ),
    tool_daily AS (
      SELECT
        DATE_TRUNC('day', COALESCE(ended_at, started_at)) AS day,
        SUM(CASE WHEN status IN ('completed', 'error') THEN 1 ELSE 0 END) AS terminal_tool_calls,
        SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) AS tool_errors
      FROM tool_calls
      WHERE COALESCE(ended_at, started_at) IS NOT NULL
        AND COALESCE(ended_at, started_at) >= CURRENT_DATE - INTERVAL 13 DAY
      GROUP BY 1
    ),
    tool_periods AS (
      SELECT
        SUM(CASE WHEN day >= CURRENT_DATE - INTERVAL 6 DAY THEN terminal_tool_calls ELSE 0 END) AS terminal_tool_calls_7d,
        SUM(CASE WHEN day >= CURRENT_DATE - INTERVAL 13 DAY AND day < CURRENT_DATE - INTERVAL 6 DAY THEN terminal_tool_calls ELSE 0 END) AS terminal_tool_calls_prev_7d,
        SUM(CASE WHEN day >= CURRENT_DATE - INTERVAL 6 DAY THEN tool_errors ELSE 0 END) AS tool_errors_7d,
        SUM(CASE WHEN day >= CURRENT_DATE - INTERVAL 13 DAY AND day < CURRENT_DATE - INTERVAL 6 DAY THEN tool_errors ELSE 0 END) AS tool_errors_prev_7d
      FROM tool_daily
    )
    SELECT
      sessions_7d,
      sessions_prev_7d,
      ROUND(100.0 * (sessions_7d - sessions_prev_7d) / NULLIF(sessions_prev_7d, 0), 1) AS sessions_delta_pct,
      tokens_7d,
      tokens_prev_7d,
      ROUND(100.0 * (tokens_7d - tokens_prev_7d) / NULLIF(tokens_prev_7d, 0), 1) AS tokens_delta_pct,
      tool_calls_7d,
      tool_calls_prev_7d,
      ROUND(100.0 * (tool_calls_7d - tool_calls_prev_7d) / NULLIF(tool_calls_prev_7d, 0), 1) AS tool_calls_delta_pct,
      terminal_tool_calls_7d,
      terminal_tool_calls_prev_7d,
      tool_errors_7d,
      tool_errors_prev_7d,
      ROUND(100.0 * tool_errors_7d / NULLIF(terminal_tool_calls_7d, 0), 2) AS error_rate_7d,
      ROUND(100.0 * tool_errors_prev_7d / NULLIF(terminal_tool_calls_prev_7d, 0), 2) AS error_rate_prev_7d,
      ROUND(
        ROUND(100.0 * tool_errors_7d / NULLIF(terminal_tool_calls_7d, 0), 2)
        - ROUND(100.0 * tool_errors_prev_7d / NULLIF(terminal_tool_calls_prev_7d, 0), 2),
        2
      ) AS error_rate_delta_pct_points
    FROM session_periods, tool_periods
  `,

  /**
   * 14d. Hour-of-day work profile (root sessions)
   */
  hourlyWorkProfile: `
    SELECT
      EXTRACT(HOUR FROM started_at) AS hour_of_day,
      COUNT(*) AS session_count
    FROM sessions
    WHERE depth = 0
      AND started_at IS NOT NULL
    GROUP BY 1
    ORDER BY hour_of_day
  `,

  // ============================================================
  // FILE HOTSPOTS (Tables)
  // ============================================================

  /**
   * 15. Most accessed files
   */
  fileHotspots: `
    SELECT
      file_path,
      COUNT(*) AS access_count,
      SUM(CASE WHEN access_type = 'read' THEN 1 ELSE 0 END) AS reads,
      SUM(CASE WHEN access_type = 'write' THEN 1 ELSE 0 END) AS writes,
      SUM(CASE WHEN access_type = 'edit' THEN 1 ELSE 0 END) AS edits,
      COUNT(DISTINCT session_id) AS sessions_touched
    FROM file_accesses
    GROUP BY file_path
    HAVING COUNT(*) >= 3
    ORDER BY access_count DESC
    LIMIT 30
  `,

  // ============================================================
  // LOOP DETECTION (Tables)
  // ============================================================

  /**
   * 16. Loop detection - sessions with many repeated tool calls
   */
  loopDetection: `
    SELECT
      s.session_id,
      s.title,
      t.tool_name,
      COUNT(*) AS call_count
    FROM tool_calls t
    JOIN sessions s ON t.session_id = s.session_id
    GROUP BY s.session_id, s.title, t.tool_name
    HAVING COUNT(*) >= 15
    ORDER BY call_count DESC
    LIMIT 20
  `,

  // ============================================================
  // SUBAGENT ANALYSIS (Tables)
  // ============================================================

  /**
   * 17. Subagent usage - which sessions spawn subagents
   */
  subagentUsage: `
    SELECT
      parent.session_id AS parent_session_id,
      parent.title AS parent_title,
      COUNT(child.session_id) AS subagent_count,
      SUM(child.total_input_tokens + child.total_output_tokens) AS subagent_tokens
    FROM sessions parent
    JOIN sessions child ON child.parent_session_id = parent.session_id
    GROUP BY parent.session_id, parent.title
    ORDER BY subagent_count DESC
    LIMIT 20
  `,

  /**
   * 18. Subagent depth distribution
   */
  subagentDepth: `
    SELECT
      depth,
      COUNT(*) AS session_count,
      SUM(total_input_tokens + total_output_tokens) AS total_tokens
    FROM sessions
    GROUP BY depth
    ORDER BY depth
  `,

  // ============================================================
  // MODE / MODEL / VARIANT ANALYSIS (Bar Charts, Pie Charts)
  // ============================================================

  /**
   * 19. Mode distribution - plan, build, explore, specialized agents
   */
  modeDistribution: `
    SELECT
      COALESCE(json_extract_string(metadata, '$.mode'), 'unknown') AS mode,
      COUNT(*) AS message_count,
      COUNT(DISTINCT session_id) AS session_count,
      SUM(input_tokens) AS total_input_tokens,
      SUM(output_tokens) AS total_output_tokens
    FROM messages
    WHERE role = 'assistant'
    GROUP BY mode
    ORDER BY message_count DESC
  `,

  /**
   * 20. Model distribution with token usage
   */
  modelDistribution: `
    SELECT
      model_id,
      provider_id,
      COUNT(*) AS message_count,
      COUNT(DISTINCT session_id) AS session_count,
      SUM(input_tokens) AS total_input_tokens,
      SUM(output_tokens) AS total_output_tokens
    FROM messages
    WHERE role = 'assistant' AND model_id IS NOT NULL
    GROUP BY model_id, provider_id
    ORDER BY message_count DESC
  `,

  /**
   * 21. Variant distribution - xhigh, high, medium, default
   */
  variantDistribution: `
    SELECT
      COALESCE(json_extract_string(metadata, '$.variant'), 'default') AS variant,
      COUNT(*) AS message_count,
      COUNT(DISTINCT session_id) AS session_count,
      SUM(input_tokens) AS total_input_tokens,
      SUM(output_tokens) AS total_output_tokens
    FROM messages
    WHERE role = 'assistant'
    GROUP BY variant
    ORDER BY message_count DESC
  `,

  /**
   * 22. Mode × Model combinations - which models are used in which modes
   */
  modeModelCombinations: `
    SELECT
      COALESCE(json_extract_string(metadata, '$.mode'), 'unknown') AS mode,
      model_id,
      COUNT(*) AS message_count
    FROM messages
    WHERE role = 'assistant' AND model_id IS NOT NULL
    GROUP BY mode, model_id
    HAVING COUNT(*) >= 10
    ORDER BY message_count DESC
    LIMIT 30
  `,

  /**
   * 23. Mode × Variant combinations - which variants are used in which modes
   */
  modeVariantCombinations: `
    SELECT
      COALESCE(json_extract_string(metadata, '$.mode'), 'unknown') AS mode,
      COALESCE(json_extract_string(metadata, '$.variant'), 'default') AS variant,
      COUNT(*) AS message_count
    FROM messages
    WHERE role = 'assistant'
    GROUP BY mode, variant
    HAVING COUNT(*) >= 5
    ORDER BY message_count DESC
  `,
} as const;

export type InsightQueryName = keyof typeof insightQueries;
