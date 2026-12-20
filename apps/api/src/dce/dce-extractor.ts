import AdmZip from 'adm-zip';
import * as path from 'path';
import { PDFParse } from 'pdf-parse';
import { UploadedFilePayload } from '../coffre-fort/coffre-fort.service';

async function extractPdfText(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return (result.text ?? '').trim();
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}

async function extractSingleBufferText(fileName: string, buffer: Buffer): Promise<string> {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.pdf') {
    return extractPdfText(buffer);
  }
  if (ext === '.txt' || ext === '.md' || ext === '.csv') {
    return buffer.toString('utf8').trim();
  }
  return '';
}

export async function extractTextFromDceFiles(files: UploadedFilePayload[]): Promise<string> {
  const sections: string[] = [];

  for (const file of files) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.zip') {
      const zip = new AdmZip(file.buffer);
      const entries = zip.getEntries();
      // Prioritize RC (Règlement de Consultation) files first so small LLM contexts see them first
      entries.sort((a, b) => {
        const aIsRc = /(^|[^a-z])(rc|reglement)([^a-z]|$)/i.test(a.entryName) ? 0 : 1;
        const bIsRc = /(^|[^a-z])(rc|reglement)([^a-z]|$)/i.test(b.entryName) ? 0 : 1;
        return aIsRc - bIsRc;
      });

      for (const entry of entries) {
        if (entry.isDirectory) continue;
        const text = await extractSingleBufferText(entry.entryName, entry.getData()).catch(() => '');
        if (text) {
          sections.push(`=== FICHIER: ${entry.entryName} ===\n${text}`);
        }
      }
      continue;
    }

    const text = await extractSingleBufferText(file.originalname, file.buffer).catch(() => '');
    if (text) {
      sections.push(`=== FICHIER: ${file.originalname} ===\n${text}`);
    }
  }

  return sections.join('\n\n');
}

export function chunkDceText(text: string, maxChars = 12_000): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChars) return [trimmed];

  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < trimmed.length) {
    chunks.push(trimmed.slice(cursor, cursor + maxChars));
    cursor += maxChars;
  }
  return chunks;
}
