-- Coding Agent Insights - DuckDB Schema
-- Normalized schema for OpenCode and Claude Code session data

------------------------------------------------------------
-- SESSIONS: One row per agent session (root or subagent)
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
  session_id TEXT PRIMARY KEY,
  source_system TEXT NOT NULL,              -- 'opencode' | 'claude'

  -- Hierarchy (subagent support)
  parent_session_id TEXT,                   -- NULL if root session
  root_session_id TEXT,                     -- Always points to top-level ancestor (self if root)
  depth INTEGER NOT NULL DEFAULT 0,         -- 0 = root, 1 = child, 2 = grandchild, etc.

  -- Identity
  project_id TEXT,
  slug TEXT,
  title TEXT,
  directory TEXT,
  version TEXT,

  -- Timing
  started_at TIMESTAMP,
  ended_at TIMESTAMP,
  duration_ms BIGINT,

  -- Aggregated metrics (rolled up from messages)
  total_messages INTEGER DEFAULT 0,
  total_tool_calls INTEGER DEFAULT 0,
  total_input_tokens BIGINT DEFAULT 0,
  total_output_tokens BIGINT DEFAULT 0,
  total_reasoning_tokens BIGINT DEFAULT 0,
  total_cache_read_tokens BIGINT DEFAULT 0,
  total_cache_write_tokens BIGINT DEFAULT 0,
  total_cost_usd DECIMAL(18, 6) DEFAULT 0,

  -- Status
  status TEXT DEFAULT 'unknown',            -- 'completed' | 'error' | 'aborted' | 'unknown'
  error_count INTEGER DEFAULT 0,

  -- File changes (OpenCode specific)
  summary_additions INTEGER DEFAULT 0,
  summary_deletions INTEGER DEFAULT 0,
  summary_files_changed INTEGER DEFAULT 0,

  -- Raw metadata
  metadata JSON,

  created_at TIMESTAMP DEFAULT current_timestamp
);

------------------------------------------------------------
-- MESSAGES: One row per user/assistant message
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS messages (
  message_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  source_system TEXT NOT NULL,

  -- Hierarchy
  parent_message_id TEXT,                   -- Previous message in conversation

  -- Identity
  role TEXT NOT NULL,                       -- 'user' | 'assistant' | 'system'

  -- Timing
  created_at TIMESTAMP,
  completed_at TIMESTAMP,                   -- NULL for user messages
  duration_ms BIGINT,

  -- Model info (assistant messages only)
  provider_id TEXT,
  model_id TEXT,

  -- Token usage (assistant messages only)
  input_tokens BIGINT,
  output_tokens BIGINT,
  reasoning_tokens BIGINT,
  cache_read_tokens BIGINT,
  cache_write_tokens BIGINT,
  cost_usd DECIMAL(18, 6),

  -- Completion
  finish_reason TEXT,                       -- 'stop' | 'tool-calls' | 'length' | etc.

  -- Error info
  error_name TEXT,
  error_message TEXT,

  -- Raw metadata
  metadata JSON,

  ingested_at TIMESTAMP DEFAULT current_timestamp
);

------------------------------------------------------------
-- PARTS: Granular units within messages (tool calls, reasoning, text)
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS parts (
  part_id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  source_system TEXT NOT NULL,

  -- Type
  part_type TEXT NOT NULL,                  -- 'tool' | 'reasoning' | 'text' | 'step-start' | 'step-finish'

  -- Timing
  started_at TIMESTAMP,
  ended_at TIMESTAMP,
  duration_ms BIGINT,

  -- For text parts
  text_content TEXT,
  text_length INTEGER,

  -- Raw metadata
  metadata JSON,

  ingested_at TIMESTAMP DEFAULT current_timestamp
);

------------------------------------------------------------
-- TOOL_CALLS: Detailed tool execution records
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tool_calls (
  tool_call_id TEXT PRIMARY KEY,
  part_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  source_system TEXT NOT NULL,

  -- Tool identity
  tool_name TEXT NOT NULL,

  -- Execution
  status TEXT NOT NULL,                     -- 'completed' | 'error' | 'pending' | 'aborted'

  -- Timing
  started_at TIMESTAMP,
  ended_at TIMESTAMP,
  duration_ms BIGINT,

  -- Input/Output
  input_json JSON,
  output_text TEXT,
  output_size_bytes INTEGER,
  output_truncated BOOLEAN DEFAULT FALSE,

  -- Error info
  error_message TEXT,

  -- Subagent spawning (for 'task' tool)
  spawned_session_id TEXT,                  -- If this tool spawned a subagent, its session_id

  -- File tracking (for read/write/edit tools)
  target_file_path TEXT,

  -- Raw metadata
  metadata JSON,

  ingested_at TIMESTAMP DEFAULT current_timestamp
);

------------------------------------------------------------
-- REASONING_BLOCKS: Thinking/reasoning spans
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reasoning_blocks (
  reasoning_id TEXT PRIMARY KEY,
  part_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  source_system TEXT NOT NULL,

  -- Content
  visible_text TEXT,                        -- Human-readable summary
  encrypted_content TEXT,                   -- Encrypted reasoning (OpenAI specific)
  signature TEXT,                           -- Claude thinking signature

  -- Timing
  started_at TIMESTAMP,
  ended_at TIMESTAMP,
  duration_ms BIGINT,

  ingested_at TIMESTAMP DEFAULT current_timestamp
);

------------------------------------------------------------
-- EVENTS: Point-in-time markers (errors, queue ops, etc.)
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
  event_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  message_id TEXT,                          -- NULL if session-level event
  source_system TEXT NOT NULL,

  -- Event details
  event_type TEXT NOT NULL,                 -- 'api_error' | 'queue_operation' | 'turn_duration' | etc.
  event_name TEXT,
  event_time TIMESTAMP NOT NULL,
  severity TEXT,                            -- 'info' | 'warning' | 'error'

  -- Event-specific data
  attributes JSON,

  ingested_at TIMESTAMP DEFAULT current_timestamp
);

------------------------------------------------------------
-- FILE_ACCESSES: Track which files are read/written
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS file_accesses (
  id INTEGER PRIMARY KEY,
  session_id TEXT NOT NULL,
  tool_call_id TEXT NOT NULL,

  file_path TEXT NOT NULL,
  access_type TEXT NOT NULL,                -- 'read' | 'write' | 'edit' | 'glob' | 'grep'
  accessed_at TIMESTAMP,

  -- For writes/edits
  lines_added INTEGER,
  lines_removed INTEGER,

  ingested_at TIMESTAMP DEFAULT current_timestamp
);

------------------------------------------------------------
-- INDEXES
------------------------------------------------------------

-- Session lookups
CREATE INDEX IF NOT EXISTS idx_sessions_parent ON sessions(parent_session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_root ON sessions(root_session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_source ON sessions(source_system);
CREATE INDEX IF NOT EXISTS idx_sessions_time ON sessions(started_at);

-- Message lookups
CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);
CREATE INDEX IF NOT EXISTS idx_messages_role ON messages(role);
CREATE INDEX IF NOT EXISTS idx_messages_model ON messages(model_id);

-- Part lookups
CREATE INDEX IF NOT EXISTS idx_parts_message ON parts(message_id);
CREATE INDEX IF NOT EXISTS idx_parts_session ON parts(session_id);
CREATE INDEX IF NOT EXISTS idx_parts_type ON parts(part_type);

-- Tool call lookups
CREATE INDEX IF NOT EXISTS idx_tool_calls_session ON tool_calls(session_id);
CREATE INDEX IF NOT EXISTS idx_tool_calls_name ON tool_calls(tool_name);
CREATE INDEX IF NOT EXISTS idx_tool_calls_status ON tool_calls(status);
CREATE INDEX IF NOT EXISTS idx_tool_calls_spawned ON tool_calls(spawned_session_id);

-- File access lookups
CREATE INDEX IF NOT EXISTS idx_file_accesses_session ON file_accesses(session_id);
CREATE INDEX IF NOT EXISTS idx_file_accesses_path ON file_accesses(file_path);

------------------------------------------------------------
-- VIEWS: Common query patterns
------------------------------------------------------------

-- Session tree with full hierarchy
CREATE OR REPLACE VIEW session_tree AS
WITH RECURSIVE tree AS (
  -- Root sessions
  SELECT
    session_id,
    parent_session_id,
    session_id AS root_session_id,
    0 AS depth,
    ARRAY[session_id] AS path
  FROM sessions
  WHERE parent_session_id IS NULL

  UNION ALL

  -- Child sessions
  SELECT
    s.session_id,
    s.parent_session_id,
    t.root_session_id,
    t.depth + 1,
    array_append(t.path, s.session_id)
  FROM sessions s
  JOIN tree t ON s.parent_session_id = t.session_id
)
SELECT * FROM tree;

-- Tool call summary by tool name
CREATE OR REPLACE VIEW tool_summary AS
SELECT
  tool_name,
  COUNT(*) AS total_calls,
  SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS successful,
  SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) AS failed,
  ROUND(100.0 * SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) / COUNT(*), 2) AS error_rate_pct,
  ROUND(AVG(duration_ms), 2) AS avg_duration_ms,
  PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY duration_ms) AS p50_duration_ms,
  PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms) AS p95_duration_ms
FROM tool_calls
WHERE duration_ms IS NOT NULL
GROUP BY tool_name;

-- Model usage summary
CREATE OR REPLACE VIEW model_summary AS
SELECT
  provider_id,
  model_id,
  COUNT(*) AS message_count,
  SUM(input_tokens) AS total_input_tokens,
  SUM(output_tokens) AS total_output_tokens,
  SUM(reasoning_tokens) AS total_reasoning_tokens,
  SUM(cost_usd) AS total_cost_usd,
  ROUND(AVG(duration_ms), 2) AS avg_duration_ms
FROM messages
WHERE role = 'assistant'
GROUP BY provider_id, model_id;

-- Daily activity summary
CREATE OR REPLACE VIEW daily_activity AS
SELECT
  DATE_TRUNC('day', started_at) AS day,
  source_system,
  COUNT(*) AS session_count,
  SUM(total_input_tokens) AS input_tokens,
  SUM(total_output_tokens) AS output_tokens,
  SUM(total_tool_calls) AS tool_calls,
  SUM(error_count) AS errors
FROM sessions
WHERE depth = 0  -- Only root sessions
GROUP BY DATE_TRUNC('day', started_at), source_system
ORDER BY day DESC;
