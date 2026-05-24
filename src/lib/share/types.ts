export type ShareTemplateId =
  | "weekly_digest"
  | "meeting_summary"
  | "task_list"
  | "changes_applied";

export type ShareChannel = "feishu" | "wechat_manual";

export interface SharePayload {
  title: string;
  summary: string;
  sections: { heading: string; body: string }[];
  links?: { label: string; url: string }[];
  generatedAt: string;
  projectId: string;
  templateId: ShareTemplateId;
}

export interface ShareBuildInput {
  templateId: ShareTemplateId;
  projectId: string;
  meetingId?: string;
  taskIds?: string[];
  proposalId?: string;
}
