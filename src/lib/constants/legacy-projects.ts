/** 原型阶段 URL，映射到 seed 中的真实项目 ID */
export const LEGACY_PROJECT_IDS: Record<string, string> = {
  "proj-demo": "proj-demo-a",
};

export function resolveProjectId(id: string): string {
  return LEGACY_PROJECT_IDS[id] ?? id;
}
