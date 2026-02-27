---
title: Dashboard plan for file hotspots, web usage, MCPs/skills, and permission friction
type: plan
date: 2026-02-27
---

# Overview
Build an analytics dashboard over `data/insights.duckdb` focused on four areas:
1) file hotspots by source directory,
2) web/search behavior and domains,
3) MCP-like tool family usage plus skills/subagents,
4) permission/guardrail friction and wasted wait.

# Goals
- Give clear visibility into where effort is concentrated by repo and file.
- Show external research/browsing behavior (domains and query patterns).
- Track orchestration behavior via MCP-style tools, skills, and subagents.
- Quantify policy/permission friction, including time wasted waiting on blocked operations.

# Scope
- Data source: `data/insights.duckdb`.
- Primary tables: `sessions`, `messages`, `tool_calls`, `file_accesses`.
- Dashboard tabs:
  - File Hotspots
  - Web/Search Activity
  - MCPs, Skills, and Subagents
  - Permission Friction

# Data Assumptions and Caveats
- `sessions.total_messages` behaves like assistant-message count rather than full conversation count.
- Permission wait must be inferred from `tool_calls.error_message` pattern matching.
- MCP usage is inferred from tool-name families (for example `playwright_browser_%`, `context7_%`).
- Some `file_path` values represent directories (`.` or session directory paths), so hotspot queries must exclude these for file-only views.

# Dashboard Specification

## Tab 1: File Hotspots

### 1. Top source directories by file activity
Purpose: identify where most code/research effort happens.

```sql
SELECT
  s.directory AS source_directory,
  COUNT(*) AS file_accesses,
  COUNT(DISTINCT f.file_path) AS distinct_paths,
  SUM(CASE WHEN f.access_type = 'read' THEN 1 ELSE 0 END) AS reads,
  SUM(CASE WHEN f.access_type = 'grep' THEN 1 ELSE 0 END) AS greps,
  SUM(CASE WHEN f.access_type = 'glob' THEN 1 ELSE 0 END) AS globs,
  SUM(CASE WHEN f.access_type = 'edit' THEN 1 ELSE 0 END) AS edits,
  SUM(CASE WHEN f.access_type = 'write' THEN 1 ELSE 0 END) AS writes
FROM file_accesses f
JOIN sessions s USING (session_id)
GROUP BY 1
ORDER BY file_accesses DESC;
```

### 2. File hotspots per source directory (top 5 each)
Purpose: show highest-touch files in each active directory.

```sql
WITH clean AS (
  SELECT
    s.directory AS source_directory,
    f.file_path,
    f.access_type
  FROM file_accesses f
  JOIN sessions s USING (session_id)
  WHERE f.file_path IS NOT NULL
    AND f.file_path <> '.'
    AND f.file_path <> s.directory
    AND RIGHT(f.file_path, 1) <> '/'
),
ranked AS (
  SELECT
    source_directory,
    file_path,
    COUNT(*) AS accesses,
    SUM(CASE WHEN access_type = 'edit' THEN 1 ELSE 0 END) AS edits,
    SUM(CASE WHEN access_type = 'write' THEN 1 ELSE 0 END) AS writes,
    ROW_NUMBER() OVER (
      PARTITION BY source_directory
      ORDER BY COUNT(*) DESC, file_path
    ) AS rn
  FROM clean
  GROUP BY 1,2
)
SELECT
  source_directory,
  file_path,
  accesses,
  edits,
  writes
FROM ranked
WHERE rn <= 5
ORDER BY source_directory, accesses DESC;
```

### 3. Daily file activity trend (top 10 directories)
Purpose: monitor momentum and context switching over time.

```sql
WITH top_dirs AS (
  SELECT s.directory
  FROM file_accesses f
  JOIN sessions s USING (session_id)
  GROUP BY 1
  ORDER BY COUNT(*) DESC
  LIMIT 10
)
SELECT
  DATE(COALESCE(f.accessed_at, s.started_at)) AS day,
  s.directory AS source_directory,
  COUNT(*) AS accesses
FROM file_accesses f
JOIN sessions s USING (session_id)
JOIN top_dirs d ON d.directory = s.directory
GROUP BY 1,2
ORDER BY day, accesses DESC;
```

### 4. Edit/write hotspots (changed files)
Purpose: isolate probable implementation files versus read-only exploration.

```sql
SELECT
  s.directory AS source_directory,
  f.file_path,
  SUM(CASE WHEN f.access_type = 'edit' THEN 1 ELSE 0 END) AS edits,
  SUM(CASE WHEN f.access_type = 'write' THEN 1 ELSE 0 END) AS writes,
  COUNT(*) AS total_change_touches
FROM file_accesses f
JOIN sessions s USING (session_id)
WHERE f.access_type IN ('edit', 'write')
  AND f.file_path IS NOT NULL
  AND f.file_path <> '.'
GROUP BY 1,2
ORDER BY total_change_touches DESC
LIMIT 200;
```

## Tab 2: Web/Search Activity

### 5. Web tool usage and reliability
Purpose: compare web-fetch/search/navigation channels.

```sql
SELECT
  tool_name,
  COUNT(*) AS calls,
  SUM(CASE WHEN status = 'error' OR error_message IS NOT NULL THEN 1 ELSE 0 END) AS errors,
  ROUND(100.0 * SUM(CASE WHEN status = 'error' OR error_message IS NOT NULL THEN 1 ELSE 0 END) / COUNT(*), 2) AS error_pct,
  ROUND(AVG(COALESCE(duration_ms, 0)), 1) AS avg_ms,
  ROUND(quantile_cont(COALESCE(duration_ms, 0), 0.95), 1) AS p95_ms
FROM tool_calls
WHERE tool_name IN (
  'webfetch',
  'websearch',
  'playwright_browser_navigate',
  'context7_query-docs',
  'context7_resolve-library-id'
)
GROUP BY 1
ORDER BY calls DESC;
```

### 6. Top visited domains
Purpose: reveal documentation/research destinations.

```sql
WITH url_calls AS (
  SELECT
    tool_name,
    LOWER(
      regexp_replace(
        regexp_extract(
          json_extract_string(input_json, '$.url'),
          '^(?:[a-zA-Z]+://)?([^/]+)',
          1
        ),
        '^www\\.',
        ''
      )
    ) AS domain
  FROM tool_calls
  WHERE tool_name IN ('webfetch', 'playwright_browser_navigate')
)
SELECT
  domain,
  COUNT(*) AS calls
FROM url_calls
WHERE domain IS NOT NULL
  AND domain <> ''
GROUP BY 1
ORDER BY calls DESC
LIMIT 100;
```

### 7. Top domains by tool
Purpose: compare crawler-like fetches vs browser navigation behavior.

```sql
WITH url_calls AS (
  SELECT
    tool_name,
    LOWER(
      regexp_replace(
        regexp_extract(
          json_extract_string(input_json, '$.url'),
          '^(?:[a-zA-Z]+://)?([^/]+)',
          1
        ),
        '^www\\.',
        ''
      )
    ) AS domain
  FROM tool_calls
  WHERE tool_name IN ('webfetch', 'playwright_browser_navigate')
)
SELECT
  tool_name,
  domain,
  COUNT(*) AS calls
FROM url_calls
WHERE domain IS NOT NULL
  AND domain <> ''
GROUP BY 1,2
ORDER BY calls DESC;
```

### 8. Top web search queries
Purpose: expose research topics and intent.

```sql
SELECT
  json_extract_string(input_json, '$.query') AS query,
  COUNT(*) AS searches
FROM tool_calls
WHERE tool_name = 'websearch'
  AND json_extract_string(input_json, '$.query') IS NOT NULL
GROUP BY 1
ORDER BY searches DESC, query;
```

## Tab 3: MCPs, Skills, and Subagents

### 9. MCP-family usage and reliability
Purpose: track MCP-like ecosystems and quality.

```sql
WITH labeled AS (
  SELECT
    CASE
      WHEN tool_name LIKE 'playwright_browser_%' THEN 'playwright-browser'
      WHEN tool_name LIKE 'context7_%' THEN 'context7'
      WHEN tool_name = 'websearch' THEN 'websearch'
      WHEN tool_name = 'codesearch' THEN 'codesearch'
      WHEN tool_name = 'webfetch' THEN 'webfetch'
      ELSE NULL
    END AS mcp_family,
    status,
    error_message,
    duration_ms
  FROM tool_calls
)
SELECT
  mcp_family,
  COUNT(*) AS calls,
  SUM(CASE WHEN status = 'error' OR error_message IS NOT NULL THEN 1 ELSE 0 END) AS errors,
  ROUND(100.0 * SUM(CASE WHEN status = 'error' OR error_message IS NOT NULL THEN 1 ELSE 0 END) / COUNT(*), 2) AS error_pct,
  ROUND(AVG(COALESCE(duration_ms, 0)), 1) AS avg_ms,
  ROUND(quantile_cont(COALESCE(duration_ms, 0), 0.95), 1) AS p95_ms
FROM labeled
WHERE mcp_family IS NOT NULL
GROUP BY 1
ORDER BY calls DESC;
```

### 10. Skills invoked
Purpose: understand skill usage frequency and reliability.

```sql
SELECT
  COALESCE(json_extract_string(input_json, '$.name'), 'unknown') AS skill_name,
  COUNT(*) AS calls,
  SUM(CASE WHEN status = 'error' OR error_message IS NOT NULL THEN 1 ELSE 0 END) AS errors,
  ROUND(100.0 * SUM(CASE WHEN status = 'error' OR error_message IS NOT NULL THEN 1 ELSE 0 END) / COUNT(*), 2) AS error_pct,
  ROUND(AVG(COALESCE(duration_ms, 0)), 1) AS avg_ms
FROM tool_calls
WHERE tool_name = 'skill'
GROUP BY 1
ORDER BY calls DESC;
```

### 11. Subagent invocations (`task` tool)
Purpose: monitor delegation behavior and outcomes.

```sql
SELECT
  COALESCE(json_extract_string(input_json, '$.subagent_type'), 'unknown') AS subagent_type,
  COUNT(*) AS calls,
  SUM(CASE WHEN status = 'error' OR error_message IS NOT NULL THEN 1 ELSE 0 END) AS errors,
  ROUND(100.0 * SUM(CASE WHEN status = 'error' OR error_message IS NOT NULL THEN 1 ELSE 0 END) / COUNT(*), 2) AS error_pct,
  ROUND(AVG(COALESCE(duration_ms, 0)) / 1000.0, 2) AS avg_duration_s
FROM tool_calls
WHERE tool_name = 'task'
GROUP BY 1
ORDER BY calls DESC;
```

## Tab 4: Permission Friction and Wasted Wait

### 12. Permission and guardrail block overview
Purpose: quantify policy friction volume and total wait.

```sql
WITH categorized AS (
  SELECT
    tool_name,
    COALESCE(duration_ms, 0) AS duration_ms,
    CASE
      WHEN LOWER(COALESCE(error_message, '')) LIKE '%prevents you from using this specific tool call%' THEN 'permission_rule_deny'
      WHEN LOWER(COALESCE(error_message, '')) LIKE '%must read the file%before overwriting%' THEN 'read_before_write_guard'
      ELSE NULL
    END AS block_type
  FROM tool_calls
)
SELECT
  block_type,
  COUNT(*) AS blocked_calls,
  ROUND(SUM(duration_ms) / 1000.0, 2) AS blocked_wait_s,
  ROUND(AVG(duration_ms), 2) AS avg_block_ms
FROM categorized
WHERE block_type IS NOT NULL
GROUP BY 1
ORDER BY blocked_calls DESC;
```

### 13. Which tools are blocked most by permissions/guards
Purpose: identify tooling impacted most by policy friction.

```sql
WITH categorized AS (
  SELECT
    tool_name,
    COALESCE(duration_ms, 0) AS duration_ms,
    CASE
      WHEN LOWER(COALESCE(error_message, '')) LIKE '%prevents you from using this specific tool call%' THEN 'permission_rule_deny'
      WHEN LOWER(COALESCE(error_message, '')) LIKE '%must read the file%before overwriting%' THEN 'read_before_write_guard'
      ELSE NULL
    END AS block_type
  FROM tool_calls
)
SELECT
  block_type,
  tool_name,
  COUNT(*) AS blocked_calls,
  ROUND(SUM(duration_ms) / 1000.0, 2) AS blocked_wait_s
FROM categorized
WHERE block_type IS NOT NULL
GROUP BY 1,2
ORDER BY blocked_calls DESC, blocked_wait_s DESC;
```

### 14. Permission/guard block trend over time
Purpose: detect regressions in policy friction.

```sql
WITH categorized AS (
  SELECT
    started_at,
    COALESCE(duration_ms, 0) AS duration_ms,
    CASE
      WHEN LOWER(COALESCE(error_message, '')) LIKE '%prevents you from using this specific tool call%' THEN 'permission_rule_deny'
      WHEN LOWER(COALESCE(error_message, '')) LIKE '%must read the file%before overwriting%' THEN 'read_before_write_guard'
      ELSE NULL
    END AS block_type
  FROM tool_calls
)
SELECT
  DATE(started_at) AS day,
  block_type,
  COUNT(*) AS blocked_calls,
  ROUND(SUM(duration_ms) / 1000.0, 2) AS blocked_wait_s
FROM categorized
WHERE block_type IS NOT NULL
  AND started_at IS NOT NULL
GROUP BY 1,2
ORDER BY day, block_type;
```

### 15. Permission blocks by source directory
Purpose: spot projects that are hit hardest by policy constraints.

```sql
WITH categorized AS (
  SELECT
    t.session_id,
    CASE
      WHEN LOWER(COALESCE(t.error_message, '')) LIKE '%prevents you from using this specific tool call%' THEN 'permission_rule_deny'
      WHEN LOWER(COALESCE(t.error_message, '')) LIKE '%must read the file%before overwriting%' THEN 'read_before_write_guard'
      ELSE NULL
    END AS block_type
  FROM tool_calls t
)
SELECT
  s.directory AS source_directory,
  c.block_type,
  COUNT(*) AS blocked_calls
FROM categorized c
JOIN sessions s USING (session_id)
WHERE c.block_type IS NOT NULL
GROUP BY 1,2
ORDER BY blocked_calls DESC;
```

# Recommended Filters (all tabs)
- Date range (based on `started_at`/`accessed_at` where available).
- `source_directory`.
- `tool_name` and `access_type`.
- Optional: root vs child sessions (`sessions.depth = 0` for root-only views).

# Implementation Steps
- [ ] Create dashboard with the four tabs above.
- [ ] Add all 15 queries as charts/tables.
- [ ] Attach global filters and wire parameterized versions of queries.
- [ ] Validate counts against known baselines from this dataset.
- [ ] Add chart descriptions and caveats directly in dashboard metadata.

# Validation Checklist
- [ ] Top directories include `rag-bookmarks`, `viz-notes-d2`, `agentation-wings`.
- [ ] Web domains include Cloudflare/GitHub/OpenCode and LinkedIn/localhost usage.
- [ ] Skills chart shows `brainstorming` and `job-search` among top entries.
- [ ] Permission friction remains low-volume but measurable (`permission_rule_deny`, `read_before_write_guard`).

# Success Criteria
- Stakeholders can answer, in under 2 minutes:
  - Which repos/files are hottest?
  - Which external domains are most visited and by which tools?
  - Which MCP-like stacks/skills/subagents are used most and fail most?
  - How much time is lost to permission/guardrail blocks, and where?
