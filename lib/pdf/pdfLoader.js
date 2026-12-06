import { destroyPdfSession } from "@/lib/pdf/pdfCleanup";

export class PdfLoadError extends Error {
  constructor(message, code, cause) {
    super(message);
    this.name = "PdfLoadError";
    this.code = code;
    this.cause = cause;
  }
}

let cachedBrowserPdfJs = null;

export async function getBrowserPdfJs() {
  if (cachedBrowserPdfJs) return cachedBrowserPdfJs;
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined" && pdfjs.GlobalWorkerOptions) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }
  cachedBrowserPdfJs = pdfjs;
  return pdfjs;
}

async function toUint8Array(input) {
  if (input instanceof Uint8Array) {
    return new Uint8Array(input);
  }
  if (input instanceof ArrayBuffer) {
    return new Uint8Array(input.slice(0));
  }
  if (input && typeof input.arrayBuffer === "function") {
    const buffer = await input.arrayBuffer();
    return new Uint8Array(buffer);
  }
  throw new PdfLoadError("Unsupported input provided to PDF loader.", "INVALID_INPUT");
}

function mapPdfJsError(err) {
  if (err instanceof PdfLoadError) return err;

  const name = err?.name || "";
  const message = String(err?.message || "");

  if (name === "AbortError" || message.toLowerCase().includes("abort") || message.toLowerCase().includes("cancel")) {
    return new PdfLoadError("PDF loading was cancelled.", "CANCELLED", err);
  }
  if (name === "PasswordException" || /password/i.test(message)) {
    return new PdfLoadError(
      "This PDF is password-protected. Please unlock or remove the password before uploading.",
      "PASSWORD_PROTECTED",
      err
    );
  }
  if (name === "InvalidPDFException" || /invalid pdf|corrupt|xref|trailer|startxref/i.test(message)) {
    return new PdfLoadError(
      "This PDF appears corrupted or has an unsupported internal structure.",
      "CORRUPTED_PDF",
      err
    );
  }
  if (name === "MissingPDFException") {
    return new PdfLoadError("The PDF file could not be read locally.", "UNREADABLE_PDF", err);
  }
  if (/memory|allocation|out of memory/i.test(message)) {
    return new PdfLoadError(
      "Your browser ran out of memory while loading this PDF. Try a smaller file or close other tabs.",
      "MEMORY_LIMIT",
      err
    );
  }
  return new PdfLoadError(
    message ? `Unable to load PDF: ${message}` : "Unable to load this PDF file.",
    "LOAD_FAILED",
    err
  );
}

/**
 * Loads a local PDF File or byte buffer using PDF.js.
 * Returns { pdfDocument, loadingTask, numPages, metadata, destroy }.
 */
export async function loadPdfDocument(fileOrBytes, options = {}) {
  const { pdfjsLib, signal, onProgress } = options;

  if (signal?.aborted) {
    throw new PdfLoadError("PDF loading was cancelled.", "CANCELLED");
  }

  const pdfjs = pdfjsLib || (await getBrowserPdfJs());
  const data = await toUint8Array(fileOrBytes);

  if (signal?.aborted) {
    throw new PdfLoadError("PDF loading was cancelled.", "CANCELLED");
  }

  const loadingTask = pdfjs.getDocument({
    data,
    isEvalSupported: false,
    useSystemFonts: true,
    disableAutoFetch: false,
    verbosity: 0,
  });

  if (typeof onProgress === "function") {
    loadingTask.onProgress = (progressData) => {
      if (progressData && typeof progressData.loaded === "number") {
        onProgress({
          loaded: progressData.loaded,
          total: progressData.total || data.byteLength,
        });
      }
    };
  }

  let abortedDuringLoad = false;
  const onAbort = () => {
    abortedDuringLoad = true;
    try {
      loadingTask.destroy();
    } catch {
      // Ignore destroy errors during abort
    }
  };

  if (signal) {
    signal.addEventListener("abort", onAbort, { once: true });
  }

  try {
    const pdfDocument = await loadingTask.promise;

    if (abortedDuringLoad || signal?.aborted) {
      await destroyPdfSession({ pdfDocument, loadingTask });
      throw new PdfLoadError("PDF loading was cancelled.", "CANCELLED");
    }

    if (!pdfDocument || !pdfDocument.numPages || pdfDocument.numPages < 1) {
      await destroyPdfSession({ pdfDocument, loadingTask });
      throw new PdfLoadError("This PDF does not contain any pages.", "EMPTY_PDF");
    }

    let metadata = { title: "", author: "", pageCount: pdfDocument.numPages };
    try {
      const meta = await pdfDocument.getMetadata();
      metadata = {
        title: typeof meta?.info?.Title === "string" ? meta.info.Title : "",
        author: typeof meta?.info?.Author === "string" ? meta.info.Author : "",
        producer: typeof meta?.info?.Producer === "string" ? meta.info.Producer : "",
        pageCount: pdfDocument.numPages,
      };
    } catch {
      // Malformed XMP/Info dictionaries should not prevent processing pages
    }

    return {
      pdfDocument,
      loadingTask,
      numPages: pdfDocument.numPages,
      metadata,
      destroy: () => destroyPdfSession({ pdfDocument, loadingTask }),
    };
  } catch (err) {
    if (abortedDuringLoad || signal?.aborted) {
      throw new PdfLoadError("PDF loading was cancelled.", "CANCELLED", err);
    }
    throw mapPdfJsError(err);
  } finally {
    if (signal) {
      signal.removeEventListener("abort", onAbort);
    }
  }
}
