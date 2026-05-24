import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { SettingsService } from "@/lib/domain/settings-service";
import { ObsidianBridge } from "@/lib/adapters/obsidian-bridge";

export async function GET() {
  await ensureDbReady();
  const settings = await new SettingsService(getDb()).getIntegrationSettings();
  return NextResponse.json(settings);
}

export async function POST(request: NextRequest) {
  await ensureDbReady();
  const body = (await request.json()) as {
    obsidianVaultPath?: string;
    difyBaseUrl?: string;
    difyKeySuggest?: string;
    difyKeyChat?: string;
    difyKeyMeeting?: string;
    difyKeyKnowledge?: string;
    feishuWebhook?: string;
  };

  if (body.obsidianVaultPath?.trim()) {
    const bridge = new ObsidianBridge(body.obsidianVaultPath.trim());
    try {
      bridge.assertVaultExists();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Vault 路径无效";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }

  await new SettingsService(getDb()).saveIntegrationSettings(body);
  return NextResponse.json({ ok: true });
}
