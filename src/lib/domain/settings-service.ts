import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import {
  decryptSetting,
  encryptSetting,
  isSensitiveSettingKey,
} from "@/lib/utils/crypto-settings";

const KEYS = {
  obsidianVaultPath: "obsidian_vault_path",
  openaiApiKey: "openai_api_key",
  llmBaseUrl: "llm_base_url",
  feishuWebhook: "feishu_webhook_url",
} as const;

export class SettingsService {
  constructor(private db: AppDatabase) {}

  async get(key: string): Promise<string | null> {
    const [row] = await this.db
      .select()
      .from(schema.appSettings)
      .where(eq(schema.appSettings.key, key));
    const raw = row?.valueEncrypted ?? null;
    if (!raw) return null;
    return isSensitiveSettingKey(key) ? decryptSetting(raw) : raw;
  }

  async set(key: string, value: string) {
    const stored = isSensitiveSettingKey(key) ? encryptSetting(value) : value;
    await this.db
      .insert(schema.appSettings)
      .values({ key, valueEncrypted: stored })
      .onConflictDoUpdate({
        target: schema.appSettings.key,
        set: { valueEncrypted: stored },
      });
  }

  async getObsidianVaultPath() {
    return this.get(KEYS.obsidianVaultPath);
  }

  async setObsidianVaultPath(vaultPath: string) {
    await this.set(KEYS.obsidianVaultPath, vaultPath);
  }

  async getFeishuWebhook() {
    return this.get(KEYS.feishuWebhook);
  }

  async getIntegrationSettings() {
    return {
      obsidianVaultPath: await this.get(KEYS.obsidianVaultPath),
      openaiApiKey: await this.get(KEYS.openaiApiKey),
      llmBaseUrl: await this.get(KEYS.llmBaseUrl),
      feishuWebhook: await this.get(KEYS.feishuWebhook),
    };
  }

  async saveIntegrationSettings(input: {
    obsidianVaultPath?: string;
    openaiApiKey?: string;
    llmBaseUrl?: string;
    feishuWebhook?: string;
  }) {
    if (input.obsidianVaultPath !== undefined) {
      await this.set(KEYS.obsidianVaultPath, input.obsidianVaultPath);
    }
    if (input.openaiApiKey !== undefined) {
      await this.set(KEYS.openaiApiKey, input.openaiApiKey);
    }
    if (input.llmBaseUrl !== undefined) {
      await this.set(KEYS.llmBaseUrl, input.llmBaseUrl);
    }
    if (input.feishuWebhook !== undefined) {
      await this.set(KEYS.feishuWebhook, input.feishuWebhook);
    }
  }
}
