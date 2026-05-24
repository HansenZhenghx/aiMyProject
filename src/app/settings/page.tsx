import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { SettingsService } from "@/lib/domain/settings-service";
import { VaultWarningBanner } from "@/components/settings/vault-warning";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  await ensureDbReady();
  const vaultPath = await new SettingsService(getDb()).getObsidianVaultPath();

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">设置</h2>
        <p className="text-muted-foreground">
          LLM、Obsidian Vault 与飞书 Webhook（敏感项可经 SETTINGS_ENCRYPTION_KEY 加密存储）
        </p>
      </div>
      <VaultWarningBanner vaultPath={vaultPath} />
      <SettingsForm />
    </div>
  );
}
