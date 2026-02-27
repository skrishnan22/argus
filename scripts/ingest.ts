#!/usr/bin/env tsx
import { mkdirSync, existsSync } from "fs";
import { dirname, join } from "path";
import { createDb, DEFAULT_DB_PATH } from "../src/db/client.js";
import { OpenCodeExtractor, OPENCODE_DB_PATH } from "../src/extract/opencode.js";

async function main() {
  const args = process.argv.slice(2);
  const sourceArgIndex = args.indexOf("--source");
  const sourceFilter = sourceArgIndex >= 0 ? args[sourceArgIndex + 1] : null;

  if (sourceArgIndex >= 0 && (!sourceFilter || sourceFilter.startsWith("--"))) {
    throw new Error("Missing value for --source (expected: opencode | claude)");
  }

  if (sourceFilter && sourceFilter !== "opencode" && sourceFilter !== "claude") {
    throw new Error(`Invalid --source value '${sourceFilter}' (expected: opencode | claude)`);
  }

  console.log("=".repeat(50));
  console.log("Coding Agent Insights - Data Ingestion");
  console.log("=".repeat(50));

  // Ensure data directory exists
  const dataDir = dirname(DEFAULT_DB_PATH);
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
    console.log(`Created data directory: ${dataDir}`);
  }

  // Initialize DuckDB
  console.log(`\nTarget database: ${DEFAULT_DB_PATH}`);
  const db = createDb(DEFAULT_DB_PATH);

  try {
    // Initialize schema
    console.log("\nInitializing schema...");
    await db.initialize();

    // Extract OpenCode data
    if (!sourceFilter || sourceFilter === "opencode") {
      console.log("\n--- OpenCode Extraction ---");

      if (!existsSync(OPENCODE_DB_PATH)) {
        console.log(`OpenCode database not found at: ${OPENCODE_DB_PATH}`);
        console.log("Skipping OpenCode extraction.");
      } else {
        console.log(`Source: ${OPENCODE_DB_PATH}`);
        const extractor = new OpenCodeExtractor(OPENCODE_DB_PATH, db);

        try {
          const stats = await extractor.extract();

          console.log("\nOpenCode extraction complete:");
          console.log(`  Sessions:         ${stats.sessions}`);
          console.log(`  Messages:         ${stats.messages}`);
          console.log(`  Parts:            ${stats.parts}`);
          console.log(`  Tool calls:       ${stats.toolCalls}`);
          console.log(`  Reasoning blocks: ${stats.reasoningBlocks}`);
          console.log(`  File accesses:    ${stats.fileAccesses}`);

          if (stats.warnings.length > 0) {
            console.log(`  Warnings:         ${stats.warnings.length}`);
            stats.warnings.slice(0, 5).forEach((w) => console.log(`    - ${w}`));
          }
        } finally {
          extractor.close();
        }
      }
    }

    // Extract Claude Code data
    if (!sourceFilter || sourceFilter === "claude") {
      console.log("\n--- Claude Code Extraction ---");
      console.log("Claude Code extractor not yet implemented.");
      console.log("(Coming next: JSONL parser with dedupe)");
    }

    // Print summary stats
    console.log("\n--- Database Summary ---");
    const sessionCount = await db.count("sessions");
    const messageCount = await db.count("messages");
    const toolCallCount = await db.count("tool_calls");

    console.log(`Total sessions:    ${sessionCount}`);
    console.log(`Total messages:    ${messageCount}`);
    console.log(`Total tool calls:  ${toolCallCount}`);

    // Quick validation
    console.log("\n--- Validation ---");
    const orphanSpans = await db.query(`
      SELECT COUNT(*) as cnt
      FROM tool_calls t
      LEFT JOIN messages m ON t.message_id = m.message_id
      WHERE m.message_id IS NULL
    `);
    console.log(`Orphan tool calls: ${(orphanSpans[0] as { cnt: number }).cnt}`);

    const subagentSessions = await db.count("sessions", "parent_session_id IS NOT NULL");
    console.log(`Subagent sessions: ${subagentSessions}`);

    const rootSessions = await db.count("sessions", "depth = 0");
    console.log(`Root sessions:     ${rootSessions}`);

    console.log("\n" + "=".repeat(50));
    console.log("Ingestion complete!");
    console.log("=".repeat(50));
  } finally {
    db.close();
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
