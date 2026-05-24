import mammoth from "mammoth";
import * as XLSX from "xlsx";

const SUPPORTED = [".pdf", ".docx", ".xlsx", ".txt", ".md"] as const;

export function isSupportedFile(filename: string): boolean {
  const ext = filename.toLowerCase().match(/\.[^.]+$/)?.[0] ?? "";
  return (SUPPORTED as readonly string[]).includes(ext);
}

export async function extractText(buffer: Buffer, filename: string): Promise<string> {
  const ext = filename.toLowerCase().match(/\.[^.]+$/)?.[0] ?? "";

  if (ext === ".txt" || ext === ".md") {
    return buffer.toString("utf-8");
  }

  if (ext === ".pdf") {
    const { default: PDFParser } = await import("pdf-parse");
    const data = await PDFParser(buffer);
    return data.text.trim();
  }

  if (ext === ".docx") {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  }

  if (ext === ".xlsx") {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const lines: string[] = [];
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const csv = XLSX.utils.sheet_to_csv(sheet);
      if (csv.trim()) lines.push(`## ${sheetName}\n\n${csv}`);
    }
    return lines.join("\n\n");
  }

  throw new Error(`不支持的文件格式: ${ext}`);
}

export function mimeTypeFromFilename(filename: string): string {
  const ext = filename.toLowerCase().match(/\.[^.]+$/)?.[0] ?? "";
  const map: Record<string, string> = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".txt": "text/plain",
    ".md": "text/markdown",
  };
  return map[ext] ?? "application/octet-stream";
}
