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
  llmModel: "llm_model",
  feishuWebhook: "feishu_webhook_url",
  difyBaseUrl: "dify_base_url",
  difyKeySuggest: "dify_key_suggest",
  difyKeyChat: "dify_key_chat",
  difyKeyMeeting: "dify_key_meeting",
  difyKeyKnowledge: "dify_key_knowledge",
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

  private async deleteKey(key: typeof KEYS[keyof typeof KEYS]) {
    await this.db
      .delete(schema.appSettings)
      .where(eq(schema.appSettings.key, key));
  }

  async getObsidianVaultPath() { return this.get(KEYS.obsidianVaultPath); }
  async setObsidianVaultPath(path: string) { await this.set(KEYS.obsidianVaultPath, path); }
  async getFeishuWebhook() { return this.get(KEYS.feishuWebhook); }
  async getOpenAiApiKey() { return this.get(KEYS.openaiApiKey); }
  async getLlmBaseUrl() { return this.get(KEYS.llmBaseUrl); }
  async getLlmModel() { return this.get(KEYS.llmModel); }
  async getDifyBaseUrl() { return this.get(KEYS.difyBaseUrl); }
  async getDifyKeySuggest() { return this.get(KEYS.difyKeySuggest); }
  async getDifyKeyChat() { return this.get(KEYS.difyKeyChat); }
  async getDifyKeyMeeting() { return this.get(KEYS.difyKeyMeeting); }
  async getDifyKeyKnowledge() { return this.get(KEYS.difyKeyKnowledge); }

  async getIntegrationSettings() {
    const feishuWebhook = await this.get(KEYS.feishuWebhook);
    const difyKeySuggest = await this.get(KEYS.difyKeySuggest);
    const difyKeyChat = await this.get(KEYS.difyKeyChat);
    const difyKeyMeeting = await this.get(KEYS.difyKeyMeeting);
    const difyKeyKnowledge = await this.get(KEYS.difyKeyKnowledge);
    return {
      obsidianVaultPath: await this.get(KEYS.obsidianVaultPath),
      difyBaseUrl: await this.get(KEYS.difyBaseUrl),
      difyKeySuggestConfigured: Boolean(difyKeySuggest?.trim()),
      difyKeyChatConfigured: Boolean(difyKeyChat?.trim()),
      difyKeyMeetingConfigured: Boolean(difyKeyMeeting?.trim()),
      difyKeyKnowledgeConfigured: Boolean(difyKeyKnowledge?.trim()),
      feishuWebhookConfigured: Boolean(feishuWebhook?.trim()),
    };
  }

  async saveIntegrationSettings(input: {
    obsidianVaultPath?: string;
    difyBaseUrl?: string;
    difyKeySuggest?: string;
    difyKeyChat?: string;
    difyKeyMeeting?: string;
    difyKeyKnowledge?: string;
    feishuWebhook?: string;
  }) {
    if (input.obsidianVaultPath !== undefined) {
      await this.set(KEYS.obsidianVaultPath, input.obsidianVaultPath);
    }
    if (input.difyBaseUrl !== undefined) {
      await this.set(KEYS.difyBaseUrl, input.difyBaseUrl);
    }
    if (input.difyKeySuggest !== undefined) {
      input.difyKeySuggest.trim()
        ? await this.set(KEYS.difyKeySuggest, input.difyKeySuggest.trim())
        : await this.deleteKey(KEYS.difyKeySuggest);
    }
    if (input.difyKeyChat !== undefined) {
      input.difyKeyChat.trim()
        ? await this.set(KEYS.difyKeyChat, input.difyKeyChat.trim())
        : await this.deleteKey(KEYS.difyKeyChat);
    }
    if (input.difyKeyMeeting !== undefined) {
      input.difyKeyMeeting.trim()
        ? await this.set(KEYS.difyKeyMeeting, input.difyKeyMeeting.trim())
        : await this.deleteKey(KEYS.difyKeyMeeting);
    }
    if (input.difyKeyKnowledge !== undefined) {
      input.difyKeyKnowledge.trim()
        ? await this.set(KEYS.difyKeyKnowledge, input.difyKeyKnowledge.trim())
        : await this.deleteKey(KEYS.difyKeyKnowledge);
    }
    if (input.feishuWebhook !== undefined) {
      input.feishuWebhook.trim()
        ? await this.set(KEYS.feishuWebhook, input.feishuWebhook.trim())
        : await this.deleteKey(KEYS.feishuWebhook);
    }
  }
}
