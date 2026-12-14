import { PDFDocument } from "pdf-lib";
import { PdfExportError } from "@/lib/pdf/pdfExporter";
import { sanitizeFilename } from "@/lib/utils/filename";

async function readBytes(fileOrBytes) {
  if (fileOrBytes instanceof Uint8Array) return fileOrBytes;
  if (fileOrBytes instanceof ArrayBuffer) return new Uint8Array(fileOrBytes);
  if (fileOrBytes && typeof fileOrBytes.arrayBuffer === "function") {
    return new Uint8Array(await fileOrBytes.arrayBuffer());
  }
  throw new PdfExportError("Source PDF data is unavailable for export.", "MISSING_SOURCE");
}

export function buildMergedFilename(outputName, fallbackBase = "merged-document") {
  const safe = sanitizeFilename(outputName || fallbackBase);
  const withoutExt = safe.replace(/\.pdf$/i, "").trim() || fallbackBase;
  return `${withoutExt}.pdf`;
}

/**
 * Exports a single combined PDF from an ordered list of organizer page items
 * drawn from one or more source PDFs (plus optional blank pages).
 * Uses pdf-lib copyPages so original vectors, fonts, text, dimensions, and rotation remain lossless.
 */
export async function exportOrganizedPdf({
  pageItems,
  sourceDocsMap,
  outputFilename,
  onProgress,
  signal,
}) {
  if (signal?.aborted) {
    throw new PdfExportError("Export was cancelled.", "CANCELLED");
  }

  if (!Array.isArray(pageItems) || pageItems.length === 0) {
    throw new PdfExportError("Add at least one page before downloading.", "NO_PAGES");
  }

  const finalFilename = buildMergedFilename(outputFilename || "organized-pdf");
  const loadedDocs = new Map();

  onProgress?.({ stage: "loading_sources", message: "Reading source PDFs locally…", percent: 15 });

  // Load each referenced source PDF once with pdf-lib
  const referencedDocIds = Array.from(
    new Set(pageItems.filter((item) => item.kind === "pdf" && item.docId).map((item) => item.docId))
  );

  for (let i = 0; i < referencedDocIds.length; i++) {
    if (signal?.aborted) {
      throw new PdfExportError("Export was cancelled.", "CANCELLED");
    }
    const docId = referencedDocIds[i];
    const sourceEntry = sourceDocsMap instanceof Map ? sourceDocsMap.get(docId) : sourceDocsMap?.[docId];
    if (!sourceEntry) {
      throw new PdfExportError("One of the source PDFs is missing from memory.", "MISSING_SOURCE");
    }
    const bytes = await readBytes(sourceEntry.file ?? sourceEntry);
    try {
      const pdfLibDoc = await PDFDocument.load(bytes, { ignoreEncryption: false });
      loadedDocs.set(docId, pdfLibDoc);
    } catch (err) {
      throw new PdfExportError(
        `Could not read "${sourceEntry.name || "PDF"}" during export. It may be encrypted or damaged.`,
        "EXPORT_LOAD_FAILED",
        err
      );
    }
  }

  const outDoc = await PDFDocument.create();
  outDoc.setTitle(finalFilename.replace(/\.pdf$/i, ""));
  outDoc.setCreator("PDF Splitter — Merge & Page Organizer");
  outDoc.setProducer("PDF Splitter (Local Browser Export)");

  onProgress?.({ stage: "assembling", message: "Assembling pages in exact order…", percent: 55 });

  // Group contiguous runs from the same source PDF to batch copyPages efficiently
  let idx = 0;
  while (idx < pageItems.length) {
    if (signal?.aborted) {
      throw new PdfExportError("Export was cancelled.", "CANCELLED");
    }

    const item = pageItems[idx];
    if (item.kind === "blank") {
      const w = Math.max(72, item.width || 612);
      const h = Math.max(72, item.height || 792);
      outDoc.addPage([w, h]);
      idx += 1;
      continue;
    }

    const batchDocId = item.docId;
    const indices = [];
    while (
      idx < pageItems.length &&
      pageItems[idx].kind === "pdf" &&
      pageItems[idx].docId === batchDocId
    ) {
      indices.push(pageItems[idx].sourcePageNumber - 1);
      idx += 1;
    }

    const srcDoc = loadedDocs.get(batchDocId);
    if (!srcDoc) {
      throw new PdfExportError("Source PDF document reference could not be resolved.", "MISSING_SOURCE");
    }
    const copied = await outDoc.copyPages(srcDoc, indices);
    for (const p of copied) {
      outDoc.addPage(p);
    }
  }

  onProgress?.({ stage: "saving", message: "Finalizing new PDF…", percent: 90 });

  const bytes = await outDoc.save({ useObjectStreams: true });
  const blob = typeof Blob !== "undefined" ? new Blob([bytes], { type: "application/pdf" }) : null;
  const url =
    blob && typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
      ? URL.createObjectURL(blob)
      : null;

  onProgress?.({ stage: "complete", message: "New PDF ready for download.", percent: 100 });

  return {
    filename: finalFilename,
    pageCount: pageItems.length,
    bytes,
    blob,
    url,
    size: bytes.byteLength,
  };
}
