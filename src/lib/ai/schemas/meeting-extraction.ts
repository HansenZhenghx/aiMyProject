import { z } from "zod";
import { proposalItemSchema } from "./proposal-items";

export const sourceSpanSchema = z.object({
  page: z.number().int().positive().default(1),
  excerpt: z.string(),
});

export const meetingExtractionEntrySchema = z.object({
  item: proposalItemSchema,
  sourceSpans: z.array(sourceSpanSchema).optional(),
});

export const meetingExtractionSchema = z.object({
  items: z.array(meetingExtractionEntrySchema).min(1),
});

export type MeetingExtractionEntry = z.infer<typeof meetingExtractionEntrySchema>;
export type MeetingExtraction = z.infer<typeof meetingExtractionSchema>;
