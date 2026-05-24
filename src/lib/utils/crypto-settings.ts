import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from "crypto";

const PREFIX = "enc:v1:";

function deriveKey(secret: string): Buffer {
  return scryptSync(secret, "pm-settings-salt", 32);
}

function encryptionSecret(): string | null {
  const key = process.env.SETTINGS_ENCRYPTION_KEY?.trim();
  if (!key || key.length < 16) return null;
  return key;
}

export function encryptSetting(value: string): string {
  if (!value) return value;
  const secret = encryptionSecret();
  if (!secret) return value;

  const iv = randomBytes(12);
  const key = deriveKey(secret);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptSetting(stored: string): string {
  if (!stored.startsWith(PREFIX)) return stored;
  const secret = encryptionSecret();
  if (!secret) return stored;

  const parts = stored.slice(PREFIX.length).split(":");
  if (parts.length !== 3) return stored;

  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64!, "base64url");
  const tag = Buffer.from(tagB64!, "base64url");
  const data = Buffer.from(dataB64!, "base64url");
  const key = deriveKey(secret);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString(
    "utf8",
  );
}

export function isSensitiveSettingKey(key: string): boolean {
  return (
    key === "openai_api_key" ||
    key === "feishu_webhook_url" ||
    key === "dify_key_suggest" ||
    key === "dify_key_chat" ||
    key === "dify_key_meeting"
  );
}
