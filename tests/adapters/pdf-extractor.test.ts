import { describe, it, expect, beforeAll } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { extractPdfText } from "@/lib/adapters/pdf-extractor";

describe("extractPdfText", () => {
  let pdfBuffer: Buffer;

  beforeAll(async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText("Meeting Minutes - project sync", {
      x: 50,
      y: 700,
      size: 14,
      font,
    });
    pdfBuffer = Buffer.from(await doc.save());
  });

  it("extracts text from PDF buffer", async () => {
    const text = await extractPdfText(pdfBuffer);
    expect(text).toContain("Meeting Minutes");
  });
});
