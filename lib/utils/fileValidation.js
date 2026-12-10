import { LARGE_FILE_WARNING_BYTES, MAX_FILE_BYTES } from "@/lib/constants/appConfig";
import { formatFileSize } from "@/lib/utils/formatFileSize";

export { MAX_FILE_BYTES, LARGE_FILE_WARNING_BYTES };

/**
 * Validates a File or Blob-like PDF object locally.
 * Checks extension, MIME type (when present), non-zero size, max size, and "%PDF-" header bytes.
 */
export async function validatePdfFile(file) {
  if (!file) {
    return { valid: false, error: "No file was selected." };
  }

  const name = typeof file.name === "string" ? file.name : "document.pdf";
  const lower = name.trim().toLowerCase();

  if (lower.endsWith(".docx") || lower.endsWith(".doc")) {
    return {
      valid: false,
      error: `"${name}" is a Word file. In MS Word, choose File → Save As → PDF first so every page and design stays 100% identical, then upload the PDF.`,
    };
  }

  if (!lower.endsWith(".pdf")) {
    return {
      valid: false,
      error: `"${name}" is not a PDF. Choose a file ending in .pdf.`,
    };
  }

  if (file.type && file.type !== "application/pdf" && file.type !== "application/x-pdf") {
    return {
      valid: false,
      error: `"${name}" has an unsupported file type (${file.type}). Choose a PDF document.`,
    };
  }

  if (typeof file.size !== "number" || file.size <= 0) {
    return {
      valid: false,
      error: `"${name}" is empty. Choose a PDF with content.`,
    };
  }

  if (file.size > MAX_FILE_BYTES) {
    return {
      valid: false,
      error: `This PDF (${formatFileSize(file.size)}) exceeds the ${formatFileSize(MAX_FILE_BYTES)} browser processing limit.`,
    };
  }

  try {
    const slice = file.slice(0, Math.min(1024, file.size));
    const buffer = typeof slice.arrayBuffer === "function"
      ? await slice.arrayBuffer()
      : await new Response(slice).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const header = String.fromCharCode(...bytes.subarray(0, Math.min(1024, bytes.length)));
    const signatureIndex = header.indexOf("%PDF-");

    if (signatureIndex === -1 || signatureIndex > 128) {
      return {
        valid: false,
        error: `"${name}" does not have a valid PDF signature and appears damaged or unsupported.`,
      };
    }

    const versionMatch = header.slice(signatureIndex, signatureIndex + 8).match(/^%PDF-(\d)\.(\d)/);
    if (!versionMatch) {
      return {
        valid: false,
        error: `"${name}" has an unrecognized PDF header version.`,
      };
    }
  } catch {
    return {
      valid: false,
      error: "The file could not be read locally. Try selecting it again.",
    };
  }

  const warning =
    file.size > LARGE_FILE_WARNING_BYTES
      ? `Large PDF (${formatFileSize(file.size)}). Analysis and page previews may take longer and use significant browser memory.`
      : null;

  return { valid: true, warning };
}
