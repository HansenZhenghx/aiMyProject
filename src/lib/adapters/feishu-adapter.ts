export type FeishuMessageInput = {
  title: string;
  summary: string;
  text: string;
};

export type FetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

const MAX_CHUNK_BYTES = 3800;

function utf8ByteLength(s: string): number {
  return new TextEncoder().encode(s).length;
}

function splitTextByBytes(text: string, maxBytes: number): string[] {
  if (utf8ByteLength(text) <= maxBytes) return [text];

  const chunks: string[] = [];
  let current = "";

  for (const line of text.split("\n")) {
    const candidate = current ? `${current}\n${line}` : line;
    if (utf8ByteLength(candidate) <= maxBytes) {
      current = candidate;
      continue;
    }
    if (current) chunks.push(current);
    if (utf8ByteLength(line) <= maxBytes) {
      current = line;
    } else {
      let slice = "";
      for (const char of line) {
        const next = slice + char;
        if (utf8ByteLength(next) > maxBytes) {
          if (slice) chunks.push(slice);
          slice = char;
        } else {
          slice = next;
        }
      }
      current = slice;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function sendFeishuMessage(
  webhookUrl: string,
  message: FeishuMessageInput,
  fetchImpl: FetchLike = fetch,
): Promise<void> {
  const header = `【${message.title}】\n${message.summary}\n\n`;
  const full = message.text.startsWith("【") ? message.text : header + message.text;
  const chunks = splitTextByBytes(full, MAX_CHUNK_BYTES);

  for (let i = 0; i < chunks.length; i++) {
    const part =
      chunks.length > 1
        ? `（${i + 1}/${chunks.length}）\n${chunks[i]}`
        : chunks[i]!;

    const res = await fetchImpl(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        msg_type: "text",
        content: { text: part },
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(
        `飞书 Webhook 返回 ${res.status}${body ? `: ${body.slice(0, 200)}` : ""}`,
      );
    }
  }
}
