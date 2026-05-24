import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const workspaces = sqliteTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  groupLabel: text("group_label").notNull().default("工作"),
  color: text("color").notNull().default("bg-blue-500"),
  status: text("status").notNull().default("active"),
  obsidianFolder: text("obsidian_folder"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const goals = sqliteTable("goals", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  title: text("title").notNull(),
  successCriteria: text("success_criteria"),
  progress: integer("progress").notNull().default(0),
  status: text("status").notNull().default("active"),
});

export const milestones = sqliteTable("milestones", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  title: text("title").notNull(),
  dueDate: text("due_date"),
  status: text("status").notNull().default("open"),
});

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  parentId: text("parent_id"),
  blockedById: text("blocked_by_id"),
  milestoneId: text("milestone_id"),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").notNull().default("backlog"),
  priority: text("priority").notNull().default("normal"),
  assignee: text("assignee"),
  dueDate: text("due_date"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const meetings = sqliteTable("meetings", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  title: text("title").notNull(),
  heldAt: text("held_at"),
  rawNotesMarkdown: text("raw_notes_markdown"),
  pdfAssetId: text("pdf_asset_id"),
  extractionStatus: text("extraction_status").notNull().default("none"),
  linkedProposalBatchId: text("linked_proposal_batch_id"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const documentAssets = sqliteTable("document_assets", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  meetingId: text("meeting_id"),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  storagePath: text("storage_path").notNull(),
  parseStatus: text("parse_status").notNull().default("pending"),
  extractedTextPath: text("extracted_text_path"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const notes = sqliteTable("notes", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  title: text("title").notNull(),
  syncMode: text("sync_mode").notNull().default("linked"),
  authority: text("authority").notNull().default("obsidian_authoritative"),
  obsidianRelativePath: text("obsidian_relative_path"), // sources/[slug].md - extracted text note
  pmUpdated: text("pm_updated"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  // file-upload pipeline fields
  sourceType: text("source_type").notNull().default("manual").$type<"manual" | "upload">(),
  originalFileName: text("original_file_name"),
  mimeType: text("mime_type"),
  analysisStatus: text("analysis_status").notNull().default("pending").$type<"pending" | "analyzing" | "done">(),
  obsidianArticlePath: text("obsidian_article_path"), // sources/articles/[filename] - original uploaded file
});

export const knowledgeEntries = sqliteTable("knowledge_entries", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  meetingId: text("meeting_id"),
  title: text("title").notNull(),
  content: text("content").notNull(),
  entryType: text("entry_type").notNull().default("general"),
  tagsJson: text("tags_json"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  // knowledge-pipeline fields
  obsidianRelativePath: text("obsidian_relative_path"),
  sourceNoteId: text("source_note_id").references(() => notes.id),
});

export const aiProposals = sqliteTable("ai_proposals", {
  id: text("id").primaryKey(),
  batchId: text("batch_id").notNull(),
  projectId: text("project_id").notNull(),
  meetingId: text("meeting_id"),
  sourceLabel: text("source_label"),
  itemsJson: text("items_json").notNull(),
  appliedIndexesJson: text("applied_indexes_json"),
  status: text("status").notNull().default("pending"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  appliedAt: integer("applied_at", { mode: "timestamp" }),
});

export const activityLogs = sqliteTable("activity_logs", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  action: text("action").notNull(),
  payloadJson: text("payload_json"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const shareLogs = sqliteTable("share_logs", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  channel: text("channel").notNull(),
  templateId: text("template_id").notNull(),
  payloadSnapshot: text("payload_snapshot").notNull(),
  deliveryStatus: text("delivery_status").notNull(),
  errorMessage: text("error_message"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  valueEncrypted: text("value_encrypted").notNull(),
});
