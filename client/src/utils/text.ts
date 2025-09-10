type PdfParseResult = { text: string };
type PdfParseFn = (buf: Buffer) => Promise<PdfParseResult>;

let pdfParse: PdfParseFn | null = null;

async function ensurePdfParse() {
  if (pdfParse !== null) return;
  try {
    const mod: unknown = await import('pdf-parse');

    // Handle both CJS and ESM default export shapes without `any`
    const maybeFn: unknown = (mod as { default?: unknown })?.default ?? mod;
    
    if (typeof maybeFn === 'function') {
      // We trust the library signature; assert to our typed fn
      pdfParse = maybeFn as PdfParseFn;
    } else {
      const keys = typeof mod === 'object' && mod !== null ? Object.keys(mod as Record<string, unknown>) : [];
      console.error('[pdf-parse] Loaded but export is not a function:', keys);
      pdfParse = null;
    }
  } catch (err) {
    console.error('[pdf-parse] dynamic import failed:', err);
    pdfParse = null;
  }
}

export function sanitizeName(name: string) {
  return name.replace(/[^\w.\-]+/g, '_');
}

export async function extractTextIfPossible(file: File, buf: Buffer): Promise<string | null> {
  const type = file.type || '';
  if (type.startsWith('text/')) return buf.toString('utf8');
  if (type === 'application/json') return buf.toString('utf8');

  if (type === 'application/pdf') {
    await ensurePdfParse();
    if (!pdfParse) {
      console.warn('[extractTextIfPossible] pdf-parse not available; skipping PDF extraction');
      return null;
    }
    try {
      const res = await pdfParse(buf); // res: PdfParseResult
      const raw: unknown = res.text;   // keep it safe, still no `any`
      const text = typeof raw === 'string' ? raw.trim() : '';
      if (!text) {
        console.warn('[extractTextIfPossible] PDF parsed but no text found (likely scanned/image-only PDF).');
        return null;
      }
      return text.slice(0, 250_000);
    } catch (error) {
      console.error('[extractTextIfPossible] pdf-parse threw:', error);
      return null;
    }
  }

  return null;
}

export function splitIntoChunks(text: string, max = 1800, overlap = 200) {
  const out: string[] = [];
  let i = 0;
  while (i < text.length) {
    out.push(text.slice(i, i + max));
    i += max - overlap;
  }
  return out;
}
