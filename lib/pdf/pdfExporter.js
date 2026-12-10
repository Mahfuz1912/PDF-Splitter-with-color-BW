import { PDFDocument } from "pdf-lib";
import { CLASSIFICATIONS } from "@/lib/constants/appConfig";
import { buildOutputFilenames } from "@/lib/utils/filename";

export class PdfExportError extends Error {
  constructor(message, code, cause) {
    super(message);
    this.name = "PdfExportError";
    this.code = code;
    this.cause = cause;
  }
}

/**
 * Validates that every page has a resolved destination ("color" or "bw")
 * and returns sorted 0-based page indices in original serial order.
 */
export function partitionPagesForExport(pages) {
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new PdfExportError("There are no pages available to export.", "NO_PAGES");
  }

  const ordered = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
  const unassignedPages = [];
  const colorPageIndices = [];
  const bwPageIndices = [];

  for (const page of ordered) {
    if (page.classification === CLASSIFICATIONS.COLOR) {
      colorPageIndices.push(page.pageNumber - 1);
    } else if (page.classification === CLASSIFICATIONS.BW) {
      bwPageIndices.push(page.pageNumber - 1);
    } else {
      unassignedPages.push(page.pageNumber);
    }
  }

  if (unassignedPages.length > 0) {
    const preview = unassignedPages.slice(0, 5).join(", ");
    const suffix = unassignedPages.length > 5 ? ` and ${unassignedPages.length - 5} more` : "";
    throw new PdfExportError(
      `Assign all Review pages before exporting (remaining: page ${preview}${suffix}).`,
      "UNASSIGNED_PAGES"
    );
  }

  return { colorPageIndices, bwPageIndices };
}

async function readSourceBytes(fileOrBytes) {
  if (fileOrBytes instanceof Uint8Array) return fileOrBytes;
  if (fileOrBytes instanceof ArrayBuffer) return new Uint8Array(fileOrBytes);
  if (fileOrBytes && typeof fileOrBytes.arrayBuffer === "function") {
    return new Uint8Array(await fileOrBytes.arrayBuffer());
  }
  throw new PdfExportError("Original PDF source is unavailable for export.", "MISSING_SOURCE");
}

async function buildSubsetPdf(sourceDoc, pageIndices, metadataTitle) {
  const outDoc = await PDFDocument.create();
  if (metadataTitle) {
    outDoc.setTitle(metadataTitle);
  }
  outDoc.setProducer("PDF Splitter (Local Browser Export)");
  outDoc.setCreator("PDF Splitter");

  const copiedPages = await outDoc.copyPages(sourceDoc, pageIndices);
  for (const copied of copiedPages) {
    outDoc.addPage(copied);
  }

  const bytes = await outDoc.save({ useObjectStreams: true });
  const blob = typeof Blob !== "undefined" ? new Blob([bytes], { type: "application/pdf" }) : null;
  const url = blob && typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
    ? URL.createObjectURL(blob)
    : null;

  return {
    pageCount: pageIndices.length,
    pageNumbers: pageIndices.map((idx) => idx + 1),
    bytes,
    blob,
    url,
    size: bytes.byteLength,
  };
}

/**
 * Generates up to two separate PDFs from the original PDF using pdf-lib page copying:
 * - Output 1: Color Print Pages PDF (original pages with color text, charts, or images)
 * - Output 2: B&W / Normal Print Pages PDF (original grayscale/B&W pages)
 * Nothing inside the copied pages is modified or rasterized, and original serial order is preserved.
 */
export async function exportSplitPdfs({
  sourceFile,
  originalFilename,
  pages,
  onProgress,
  signal,
}) {
  if (signal?.aborted) {
    throw new PdfExportError("Export was cancelled.", "CANCELLED");
  }

  const { colorPageIndices, bwPageIndices } = partitionPagesForExport(pages);
  const { colorPagesFilename, bwPagesFilename } = buildOutputFilenames(
    originalFilename || sourceFile?.name || "document.pdf"
  );

  onProgress?.({ stage: "loading_source", message: "Reading original PDF for export…", percent: 10 });

  let sourceBytes;
  try {
    sourceBytes = await readSourceBytes(sourceFile);
  } catch (err) {
    if (err instanceof PdfExportError) throw err;
    throw new PdfExportError("Could not read the original PDF file for export.", "READ_FAILED", err);
  }

  if (signal?.aborted) {
    throw new PdfExportError("Export was cancelled.", "CANCELLED");
  }

  let sourceDoc;
  try {
    sourceDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false });
  } catch (err) {
    throw new PdfExportError(
      "Could not parse the source PDF during export. It may be encrypted or damaged.",
      "EXPORT_LOAD_FAILED",
      err
    );
  }

  let colorPdf = {
    filename: colorPagesFilename,
    pageCount: 0,
    pageNumbers: [],
    bytes: null,
    blob: null,
    url: null,
    size: 0,
  };

  let bwPdf = {
    filename: bwPagesFilename,
    pageCount: 0,
    pageNumbers: [],
    bytes: null,
    blob: null,
    url: null,
    size: 0,
  };

  try {
    if (colorPageIndices.length > 0) {
      if (signal?.aborted) throw new PdfExportError("Export was cancelled.", "CANCELLED");
      onProgress?.({
        stage: "building_color_pdf",
        message: `Preparing Color Print PDF (${colorPageIndices.length} ${colorPageIndices.length === 1 ? "page" : "pages"})…`,
        percent: 45,
      });
      const built = await buildSubsetPdf(sourceDoc, colorPageIndices, colorPagesFilename.replace(/\.pdf$/i, ""));
      colorPdf = { filename: colorPagesFilename, ...built };
    }

    if (bwPageIndices.length > 0) {
      if (signal?.aborted) throw new PdfExportError("Export was cancelled.", "CANCELLED");
      onProgress?.({
        stage: "building_bw_pdf",
        message: `Preparing B&W / Normal PDF (${bwPageIndices.length} ${bwPageIndices.length === 1 ? "page" : "pages"})…`,
        percent: 80,
      });
      const built = await buildSubsetPdf(sourceDoc, bwPageIndices, bwPagesFilename.replace(/\.pdf$/i, ""));
      bwPdf = { filename: bwPagesFilename, ...built };
    }

    onProgress?.({ stage: "complete", message: "Both print PDFs are ready for download.", percent: 100 });
    return { colorPdf, bwPdf };
  } catch (err) {
    if (err instanceof PdfExportError) throw err;
    throw new PdfExportError(
      `Failed to generate split PDFs: ${err?.message || "Unknown error"}`,
      "EXPORT_FAILED",
      err
    );
  }
}

/**
 * Generates a single custom PDF containing only the user-specified 1-based pageNumbers
 * in ascending serial order, preserving all original content, dimensions, and rotation.
 */
export async function exportCustomPagesPdf({
  sourceFile,
  originalFilename,
  pageNumbers,
  totalPages,
  onProgress,
  signal,
}) {
  if (signal?.aborted) {
    throw new PdfExportError("Custom export was cancelled.", "CANCELLED");
  }

  if (!Array.isArray(pageNumbers) || pageNumbers.length === 0) {
    throw new PdfExportError("Select at least one valid page number for custom export.", "NO_PAGES");
  }

  const orderedPages = Array.from(new Set(pageNumbers)).sort((a, b) => a - b);
  for (const p of orderedPages) {
    if (!Number.isInteger(p) || p < 1 || (totalPages && p > totalPages)) {
      throw new PdfExportError(`Invalid page number ${p} in custom selection.`, "INVALID_PAGE_RANGE");
    }
  }

  const { customPagesFilename } = buildOutputFilenames(
    originalFilename || sourceFile?.name || "document.pdf"
  );

  onProgress?.({ stage: "loading_source", message: "Reading original PDF for custom export…", percent: 20 });

  let sourceBytes;
  try {
    sourceBytes = await readSourceBytes(sourceFile);
  } catch (err) {
    if (err instanceof PdfExportError) throw err;
    throw new PdfExportError("Could not read the original PDF file for export.", "READ_FAILED", err);
  }

  if (signal?.aborted) {
    throw new PdfExportError("Custom export was cancelled.", "CANCELLED");
  }

  let sourceDoc;
  try {
    sourceDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: false });
  } catch (err) {
    throw new PdfExportError(
      "Could not parse the source PDF during custom export. It may be encrypted or damaged.",
      "EXPORT_LOAD_FAILED",
      err
    );
  }

  const docPageCount = sourceDoc.getPageCount();
  for (const p of orderedPages) {
    if (p > docPageCount) {
      throw new PdfExportError(
        `Page ${p} exceeds document page count (${docPageCount}).`,
        "INVALID_PAGE_RANGE"
      );
    }
  }

  try {
    onProgress?.({
      stage: "building_custom_pdf",
      message: `Preparing Custom PDF (${orderedPages.length} ${orderedPages.length === 1 ? "page" : "pages"})…`,
      percent: 70,
    });
    const built = await buildSubsetPdf(
      sourceDoc,
      orderedPages.map((p) => p - 1),
      customPagesFilename.replace(/\.pdf$/i, "")
    );
    onProgress?.({ stage: "complete", message: "Custom PDF ready for download.", percent: 100 });
    return {
      filename: customPagesFilename,
      ...built,
    };
  } catch (err) {
    if (err instanceof PdfExportError) throw err;
    throw new PdfExportError(
      `Failed to generate custom PDF: ${err?.message || "Unknown error"}`,
      "EXPORT_FAILED",
      err
    );
  }
}
