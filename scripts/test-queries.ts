#!/usr/bin/env tsx
import { createDb, DEFAULT_DB_PATH } from '../src/db/client.js';

const db = createDb(DEFAULT_DB_PATH);

async function main() {
  console.log('\n=== Data Summary ===\n');

  const summary = await db.query(`
    SELECT 'Sessions' as metric, COUNT(*) as value FROM sessions
    UNION ALL SELECT 'Root sessions', COUNT(*) FROM sessions WHERE depth = 0
    UNION ALL SELECT 'Subagent sessions', COUNT(*) FROM sessions WHERE depth > 0
    UNION ALL SELECT 'Messages', COUNT(*) FROM messages
    UNION ALL SELECT 'Tool calls', COUNT(*) FROM tool_calls
    UNION ALL SELECT 'File accesses', COUNT(*) FROM file_accesses
  `);
  console.table(summary);

  console.log('\n=== Top Tools by Usage ===\n');
  const tools = await db.query(`
    SELECT tool_name, COUNT(*) as calls,
           SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as errors
    FROM tool_calls
    GROUP BY tool_name
    ORDER BY calls DESC
    LIMIT 10
  `);
  console.table(tools);

  console.log('\n=== Model Usage ===\n');
  const models = await db.query(`
    SELECT model_id, COUNT(*) as messages, SUM(input_tokens) as input_tokens
    FROM messages WHERE role = 'assistant' AND model_id IS NOT NULL
    GROUP BY model_id
    ORDER BY messages DESC
    LIMIT 10
  `);
  console.table(models);

  console.log('\n=== Slowest Tools (p95) ===\n');
  const slowest = await db.query(`
    SELECT tool_name,
           COUNT(*) as calls,
           ROUND(AVG(duration_ms), 0) as avg_ms,
           ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms), 0) as p95_ms
    FROM tool_calls
    WHERE duration_ms IS NOT NULL AND duration_ms > 0
    GROUP BY tool_name
    HAVING COUNT(*) >= 10
    ORDER BY p95_ms DESC
    LIMIT 10
  `);
  console.table(slowest);

  console.log('\n=== Top File Hotspots ===\n');
  const files = await db.query(`
    SELECT
      CASE WHEN LENGTH(file_path) > 60 THEN '...' || RIGHT(file_path, 57) ELSE file_path END as file,
      COUNT(*) as accesses,
      COUNT(DISTINCT session_id) as sessions
    FROM file_accesses
    GROUP BY file_path
    ORDER BY accesses DESC
    LIMIT 10
  `);
  console.table(files);

  db.close();
}

main().catch(console.error);
