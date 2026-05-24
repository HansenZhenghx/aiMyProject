import { createDbConnection } from "../src/lib/db/connection";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import {
  resolveDifyConfig,
  runDifyWorkflow,
  formatDifyError,
} from "../src/lib/ai/dify-client";

async function main() {
  const db = createDbConnection();
  migrate(db, { migrationsFolder: "./drizzle" });
  const cfg = await resolveDifyConfig(db);
  if (!cfg) {
    console.error("No Dify config — set DIFY_BASE_URL and key env vars or configure in Settings.");
    process.exit(1);
  }
  console.log("resolved Dify config:", {
    baseUrl: cfg.baseUrl,
    keySuggestPrefix: cfg.keySuggest.slice(0, 10),
  });

  try {
    const result = await runDifyWorkflow(cfg.baseUrl, cfg.keySuggest, {
      idea: "test project idea",
    });
    console.log("runDifyWorkflow OK:", JSON.stringify(result).slice(0, 200));
  } catch (e) {
    console.error("runDifyWorkflow FAIL:", formatDifyError(e));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
