/**
 * Centralized cleanup helpers for PDF.js documents, Blob URLs, and HTML canvases.
 * Ensures no document buffers, object URLs, or worker handles linger after reset or unmount.
 */

export function revokeBlobUrl(url) {
  if (typeof url === "string" && url.startsWith("blob:")) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore already-revoked or invalid URLs
    }
  }
}

export function revokeBlobUrls(urls) {
  if (!urls) return;
  if (urls instanceof Map) {
    for (const url of urls.values()) {
      revokeBlobUrl(url);
    }
    urls.clear();
    return;
  }
  if (Array.isArray(urls) || urls instanceof Set) {
    for (const url of urls) {
      revokeBlobUrl(url);
    }
    if (urls instanceof Set) urls.clear();
  }
}

export function releaseCanvas(canvas) {
  if (!canvas) return;
  try {
    const ctx = canvas.getContext?.("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // Ignore detached canvas errors
  }
}

export async function destroyPdfSession(session) {
  if (!session) return;
  try {
    if (session.loadingTask && typeof session.loadingTask.destroy === "function") {
      await session.loadingTask.destroy();
    }
  } catch {
    // Ignore errors during cancellation
  }
  try {
    if (session.pdfDocument) {
      if (typeof session.pdfDocument.cleanup === "function") {
        await session.pdfDocument.cleanup();
      }
      if (typeof session.pdfDocument.destroy === "function") {
        await session.pdfDocument.destroy();
      }
    }
  } catch {
    // Ignore errors during document teardown
  }
}

export async function cleanupAllResources({
  pdfSession,
  thumbnailUrls,
  exportResult,
  renderQueue,
} = {}) {
  if (renderQueue && typeof renderQueue.clear === "function") {
    renderQueue.clear();
  }
  revokeBlobUrls(thumbnailUrls);
  if (exportResult) {
    revokeBlobUrl(exportResult.colorPdf?.url);
    revokeBlobUrl(exportResult.bwPdf?.url);
    revokeBlobUrl(exportResult.customPdf?.url);
  }
  await destroyPdfSession(pdfSession);
}
