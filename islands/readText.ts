/**
 * Turns a chosen file into plain text, inside the browser. Every failure is a
 * named reason, so the island can say what to do next in its own language.
 */

export type ReadProblem = "too-large" | "not-text" | "no-text-layer" | "password" | "unreadable";

export class ReadError extends Error {
  constructor(readonly problem: ReadProblem) {
    super(problem);
  }
}

export interface FileText {
  text: string;
  isPdf: boolean;
  /** PDF pages without a text layer: their content is missing from `text`. */
  emptyPages: number;
  pages: number;
}

export const MAX_FILE_BYTES = 50 * 1024 * 1024;

/** What the file dialog offers. */
export const ACCEPT =
  "application/pdf,.pdf,text/*,.txt,.md,.csv,.json,.xml,.html,.css,.js,.ts,.tsx,.jsx,.php,.py,.java,.cs,.go,.rs,.rb,.sh,.sql,.yml,.yaml,.ini,.log,.srt,.tex";

/**
 * UTF-8 when the bytes are valid UTF-8, else Windows-1252: older German text
 * and CSV files are saved that way, and their umlauts would read as errors.
 */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  if (bytes.includes(0)) throw new ReadError("not-text");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Joins words that a PDF hyphenates at a line end; "Vor- und" keeps its hyphen. */
export const joinHyphenation = (text: string): string =>
  text.replace(/(\p{L})-\n(?!(?:und|oder|bzw|and|or)\b)(?=\p{Ll})/gu, "$1");

/** Loaded on the first PDF only: the engine weighs about 1 MB. */
async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

async function readPdf(bytes: Uint8Array): Promise<FileText> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data: bytes });
  try {
    const doc = await task.promise;
    const pageTexts: string[] = [];
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number);
      const { items } = await page.getTextContent();
      pageTexts.push(items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join(""));
    }
    const emptyPages = pageTexts.filter((text) => text.trim() === "").length;
    if (emptyPages === pageTexts.length) throw new ReadError("no-text-layer");
    return { text: joinHyphenation(pageTexts.join("\n")), isPdf: true, emptyPages, pages: pageTexts.length };
  } catch (error) {
    if (error instanceof ReadError) throw error;
    const locked = error instanceof Error && error.name === "PasswordException";
    throw new ReadError(locked ? "password" : "unreadable");
  } finally {
    await task.destroy();
  }
}

export async function readFileText(file: File): Promise<FileText> {
  if (file.size > MAX_FILE_BYTES) throw new ReadError("too-large");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPdf = String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-";
  if (isPdf) return readPdf(bytes);
  return { text: decodeText(bytes), isPdf: false, emptyPages: 0, pages: 0 };
}
