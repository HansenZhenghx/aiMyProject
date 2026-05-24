import "server-only";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createDbConnection } from "./connection";
import {
  seedDatabase,
  seedMeetingsIfEmpty,
  seedProposalsIfEmpty,
} from "./seed";
import { SettingsService } from "@/lib/domain/settings-service";
import { ensureObsidianWatcher } from "@/lib/adapters/obsidian-watcher";

let initialized = false;

export async function ensureDbReady() {
  if (initialized) return;
  const db = createDbConnection();
  migrate(db, { migrationsFolder: "./drizzle" });
  await seedDatabase(db);
  await seedMeetingsIfEmpty(db);
  await seedProposalsIfEmpty(db);

  const envVault = process.env.OBSIDIAN_VAULT_PATH?.trim();
  if (envVault) {
    const settings = new SettingsService(db);
    const current = await settings.getObsidianVaultPath();
    if (!current?.trim()) {
      await settings.setObsidianVaultPath(envVault);
    }
  }

  void ensureObsidianWatcher(db).catch(() => {});

  initialized = true;
}
