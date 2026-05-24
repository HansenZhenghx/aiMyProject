import { eq } from "drizzle-orm";
import fs from "fs";
import path from "path";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import { extractPdfText } from "@/lib/adapters/pdf-extractor";
import { projectStorageDir } from "@/lib/storage/paths";
import { newId } from "@/lib/utils/id";

export class MeetingService {
  constructor(private db: AppDatabase) {}

  async create(input: {
    projectId: string;
    title: string;
    heldAt?: string;
    rawNotesMarkdown?: string;
  }) {
    const id = newId();
    const now = new Date();
    await this.db.insert(schema.meetings).values({
      id,
      projectId: input.projectId,
      title: input.title,
      heldAt: input.heldAt ?? null,
      rawNotesMarkdown: input.rawNotesMarkdown ?? null,
      extractionStatus: "none",
      createdAt: now,
    });
    return this.getById(id);
  }

  async getById(id: string) {
    const [row] = await this.db
      .select()
      .from(schema.meetings)
      .where(eq(schema.meetings.id, id));
    return row;
  }

  async listByProject(projectId: string) {
    return this.db
      .select()
      .from(schema.meetings)
      .where(eq(schema.meetings.projectId, projectId));
  }

  async listRecent(limit = 5) {
    const rows = await this.db.select().from(schema.meetings);
    return rows
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async uploadPdf(meetingId: string, buffer: Buffer, filename: string) {
    const meeting = await this.getById(meetingId);
    if (!meeting) throw new Error("Meeting not found");

    const assetId = newId();
    const dir = projectStorageDir(meeting.projectId);
    fs.mkdirSync(dir, { recursive: true });
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = path.join(dir, `${assetId}-${safeName}`);
    fs.writeFileSync(storagePath, buffer);

    const now = new Date();
    await this.db.insert(schema.documentAssets).values({
      id: assetId,
      projectId: meeting.projectId,
      meetingId,
      filename: safeName,
      mimeType: "application/pdf",
      storagePath,
      parseStatus: "pending",
      createdAt: now,
    });

    await this.db
      .update(schema.meetings)
      .set({
        pdfAssetId: assetId,
        extractionStatus: "uploaded",
      })
      .where(eq(schema.meetings.id, meetingId));

    return { assetId, storagePath };
  }

  async parsePdf(meetingId: string): Promise<string> {
    const meeting = await this.getById(meetingId);
    if (!meeting?.pdfAssetId) throw new Error("No PDF uploaded");

    const [asset] = await this.db
      .select()
      .from(schema.documentAssets)
      .where(eq(schema.documentAssets.id, meeting.pdfAssetId));

    if (!asset) throw new Error("Document asset not found");

    const buffer = fs.readFileSync(asset.storagePath);
    const text = await extractPdfText(buffer);
    const textPath = asset.storagePath.replace(/\.pdf$/i, ".txt");
    fs.writeFileSync(textPath, text, "utf-8");

    await this.db
      .update(schema.documentAssets)
      .set({
        parseStatus: "success",
        extractedTextPath: textPath,
      })
      .where(eq(schema.documentAssets.id, asset.id));

    await this.db
      .update(schema.meetings)
      .set({ extractionStatus: "parsed" })
      .where(eq(schema.meetings.id, meetingId));

    return text;
  }

  async getExtractedText(meetingId: string): Promise<string | null> {
    const meeting = await this.getById(meetingId);
    if (!meeting?.pdfAssetId) return meeting?.rawNotesMarkdown ?? null;

    const [asset] = await this.db
      .select()
      .from(schema.documentAssets)
      .where(eq(schema.documentAssets.id, meeting.pdfAssetId));

    if (asset?.extractedTextPath && fs.existsSync(asset.extractedTextPath)) {
      return fs.readFileSync(asset.extractedTextPath, "utf-8");
    }

    if (asset?.storagePath && fs.existsSync(asset.storagePath)) {
      return this.parsePdf(meetingId);
    }

    return meeting.rawNotesMarkdown ?? null;
  }

  async linkProposal(meetingId: string, proposalId: string) {
    await this.db
      .update(schema.meetings)
      .set({
        linkedProposalBatchId: proposalId,
        extractionStatus: "extracted",
      })
      .where(eq(schema.meetings.id, meetingId));
  }
}
