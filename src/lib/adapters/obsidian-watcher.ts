import chokidar from "chokidar";
import type { AppDatabase } from "@/lib/db/connection";
import { NoteService } from "@/lib/domain/note-service";
import { SettingsService } from "@/lib/domain/settings-service";
import { ProjectService } from "@/lib/domain/project-service";

type WatcherGlobal = typeof globalThis & {
  __obsidianWatcherStarted?: boolean;
};

export async function ensureObsidianWatcher(db: AppDatabase) {
  const g = globalThis as WatcherGlobal;
  if (g.__obsidianWatcherStarted) return;

  const vault = await new SettingsService(db).getObsidianVaultPath();
  if (!vault?.trim()) return;

  const projects = await new ProjectService(db).list();
  const folders = projects
    .map((p) => p.obsidianFolder)
    .filter((f): f is string => Boolean(f));

  if (folders.length === 0) return;

  const paths = folders.map((f) => `${vault.replace(/\/$/, "")}/${f.replace(/^\//, "")}`);

  let timer: ReturnType<typeof setTimeout> | null = null;
  const scheduleSync = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(async () => {
      const noteService = new NoteService(db);
      for (const project of projects) {
        if (!project.obsidianFolder) continue;
        try {
          await noteService.syncProjectFromVault(project.id);
        } catch {
          /* ignore sync errors during background watch */
        }
      }
    }, 3000);
  };

  chokidar.watch(paths, { ignoreInitial: true }).on("all", scheduleSync);
  g.__obsidianWatcherStarted = true;
}
