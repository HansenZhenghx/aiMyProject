import { ObsidianBridge } from "@/lib/adapters/obsidian-bridge";

export function VaultWarningBanner({ vaultPath }: { vaultPath: string | null }) {
  if (!vaultPath?.trim()) return null;

  let missing = false;
  try {
    new ObsidianBridge(vaultPath).assertVaultExists();
  } catch {
    missing = true;
  }

  if (!missing) return null;

  return (
    <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
      Obsidian Vault 路径无效或不存在：
      <code className="ml-1 break-all rounded bg-background/60 px-1">
        {vaultPath}
      </code>
      。请检查设置或环境变量 OBSIDIAN_VAULT_PATH。
    </div>
  );
}
