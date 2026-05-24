export function PrototypeBanner({
  mode = "mock",
}: {
  mode?: "mock" | "database";
}) {
  const text =
    mode === "database"
      ? "M1 — 项目/任务/目标/提案/AI 对话已接 SQLite；会议 PDF 等仍为 Mock（M2）"
      : "原型模式 — 全部为 Mock 数据，无后端与 AI 调用";

  return (
    <div className="border-b border-amber-500/40 bg-amber-500/10 px-4 py-2 text-center text-sm text-amber-900 dark:text-amber-100">
      {text}
    </div>
  );
}
