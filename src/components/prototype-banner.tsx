export function PrototypeBanner({
  mode = "mock",
}: {
  mode?: "mock" | "database";
}) {
  const text =
    mode === "database"
      ? "MVP 闭环 — 看板/会议/Obsidian/飞书推送与微信复制分享已接入；OCR/RAG/定时周报为 M5"
      : "原型模式 — 全部为 Mock 数据，无后端与 AI 调用";

  return (
    <div className="border-b border-amber-500/40 bg-amber-500/10 px-4 py-2 text-center text-sm text-amber-900 dark:text-amber-100">
      {text}
    </div>
  );
}
