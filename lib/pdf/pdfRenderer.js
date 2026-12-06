import {
  COLOR_SAMPLE_MAX_WIDTH,
  MAX_CONCURRENT_RENDERS,
  THUMBNAIL_MAX_HEIGHT,
  THUMBNAIL_MAX_WIDTH,
} from "@/lib/constants/appConfig";
import { releaseCanvas } from "@/lib/pdf/pdfCleanup";
import { detectColorFromRgbaPixels } from "@/lib/pdf/colorDetector";

/**
 * Concurrency-limited render queue so lazy thumbnail rendering never floods the browser
 * with dozens of simultaneous canvas allocations on large PDFs.
 */
export class PdfRenderQueue {
  constructor(concurrency = MAX_CONCURRENT_RENDERS) {
    this.concurrency = Math.max(1, concurrency);
    this.activeCount = 0;
    this.queue = [];
    this.disposed = false;
  }

  enqueue(taskFn, signal) {
    if (this.disposed || signal?.aborted) {
      return Promise.reject(new DOMException("Render cancelled", "AbortError"));
    }

    return new Promise((resolve, reject) => {
      const item = { taskFn, signal, resolve, reject };
      if (signal) {
        signal.addEventListener(
          "abort",
          () => {
            const idx = this.queue.indexOf(item);
            if (idx !== -1) {
              this.queue.splice(idx, 1);
              reject(new DOMException("Render cancelled", "AbortError"));
            }
          },
          { once: true }
        );
      }
      this.queue.push(item);
      this._drain();
    });
  }

  _drain() {
    while (!this.disposed && this.activeCount < this.concurrency && this.queue.length > 0) {
      const item = this.queue.shift();
      if (!item) continue;
      if (item.signal?.aborted) {
        item.reject(new DOMException("Render cancelled", "AbortError"));
        continue;
      }
      this.activeCount += 1;
      Promise.resolve()
        .then(() => item.taskFn())
        .then(item.resolve, item.reject)
        .finally(() => {
          this.activeCount = Math.max(0, this.activeCount - 1);
          this._drain();
        });
    }
  }

  clear() {
    this.disposed = true;
    while (this.queue.length > 0) {
      const item = this.queue.shift();
      item?.reject(new DOMException("Render queue cleared", "AbortError"));
    }
  }
}

function canvasToBlob(canvas, mimeType = "image/jpeg", quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!canvas || typeof canvas.toBlob !== "function") {
      reject(new Error("Canvas toBlob is unavailable in this environment."));
      return;
    }
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to encode page thumbnail."));
      },
      mimeType,
      quality
    );
  });
}

/**
 * Computes a scale factor that fits a PDF page within maxWidth x maxHeight while preserving aspect ratio.
 */
export function computeThumbnailScale(
  pageWidth,
  pageHeight,
  maxWidth = THUMBNAIL_MAX_WIDTH,
  maxHeight = THUMBNAIL_MAX_HEIGHT
) {
  if (!pageWidth || !pageHeight) return 0.35;
  const scaleX = maxWidth / pageWidth;
  const scaleY = maxHeight / pageHeight;
  return Math.max(0.1, Math.min(scaleX, scaleY, 1.5));
}

/**
 * Renders a single PDF page to a compressed Blob URL for thumbnail display,
 * then releases the offscreen canvas immediately to minimize memory usage.
 */
export async function renderPageThumbnail(pdfDocument, pageNumber, options = {}) {
  const {
    maxWidth = THUMBNAIL_MAX_WIDTH,
    maxHeight = THUMBNAIL_MAX_HEIGHT,
    signal,
  } = options;

  if (!pdfDocument) throw new Error("PDF document is not loaded.");
  if (signal?.aborted) throw new DOMException("Render cancelled", "AbortError");

  const page = await pdfDocument.getPage(pageNumber);
  if (signal?.aborted) throw new DOMException("Render cancelled", "AbortError");

  const baseViewport = page.getViewport({ scale: 1 });
  const scale = computeThumbnailScale(baseViewport.width, baseViewport.height, maxWidth, maxHeight);
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const viewport = page.getViewport({ scale: scale * dpr });

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    releaseCanvas(canvas);
    throw new Error("Could not acquire 2D canvas context.");
  }

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const renderTask = page.render({
    canvasContext: context,
    viewport,
    intent: "display",
  });

  const onAbort = () => {
    try {
      renderTask.cancel();
    } catch {
      // Ignore cancel errors
    }
  };
  if (signal) signal.addEventListener("abort", onAbort, { once: true });

  try {
    await renderTask.promise;
    if (signal?.aborted) throw new DOMException("Render cancelled", "AbortError");
    const blob = await canvasToBlob(canvas, "image/jpeg", 0.82);
    const url = URL.createObjectURL(blob);
    return {
      url,
      width: Math.round(baseViewport.width),
      height: Math.round(baseViewport.height),
      rotation: page.rotate || 0,
    };
  } finally {
    if (signal) signal.removeEventListener("abort", onAbort);
    releaseCanvas(canvas);
    try {
      page.cleanup();
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * Renders a full-size page preview directly into a provided <canvas> element.
 * Supports zoom and clean cancellation when navigating quickly between pages.
 */
export async function renderPagePreviewToCanvas(pdfDocument, pageNumber, canvas, options = {}) {
  const { zoom = 1, signal } = options;
  if (!pdfDocument || !canvas) return null;
  if (signal?.aborted) throw new DOMException("Preview cancelled", "AbortError");

  const page = await pdfDocument.getPage(pageNumber);
  if (signal?.aborted) throw new DOMException("Preview cancelled", "AbortError");

  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const cssScale = Math.max(0.25, Math.min(zoom, 3));
  const cssViewport = page.getViewport({ scale: cssScale });
  const renderViewport = page.getViewport({ scale: cssScale * dpr });

  canvas.width = Math.max(1, Math.floor(renderViewport.width));
  canvas.height = Math.max(1, Math.floor(renderViewport.height));
  canvas.style.width = `${Math.round(cssViewport.width)}px`;
  canvas.style.height = `${Math.round(cssViewport.height)}px`;

  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Could not acquire 2D canvas context.");

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const renderTask = page.render({
    canvasContext: context,
    viewport: renderViewport,
    intent: "display",
  });

  const onAbort = () => {
    try {
      renderTask.cancel();
    } catch {
      // Ignore cancel errors
    }
  };
  if (signal) signal.addEventListener("abort", onAbort, { once: true });

  try {
    await renderTask.promise;
    return {
      width: Math.round(cssViewport.width),
      height: Math.round(cssViewport.height),
      rotation: page.rotate || 0,
    };
  } finally {
    if (signal) signal.removeEventListener("abort", onAbort);
    try {
      page.cleanup();
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * Renders a lightweight offscreen sample of a PDF page (browser only) to inspect actual
 * rendered RGBA pixels for color inside embedded images, ICC profiles, shadings, and annotations.
 * Immediately releases the canvas afterwards so memory does not accumulate.
 */
export async function samplePageRenderedColors(pdfPage, config, options = {}) {
  if (!pdfPage || typeof document === "undefined") {
    return { sampled: false, totalPixels: 0, coloredPixels: 0, coloredPixelRatio: 0, maxChroma: 0 };
  }

  const { maxWidth = COLOR_SAMPLE_MAX_WIDTH, signal } = options;
  if (signal?.aborted) throw new DOMException("Color sampling cancelled", "AbortError");

  const baseViewport = pdfPage.getViewport({ scale: 1 });
  const scale = computeThumbnailScale(baseViewport.width, baseViewport.height, maxWidth, maxWidth * 1.6);
  const viewport = pdfPage.getViewport({ scale });

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!context) {
    releaseCanvas(canvas);
    return { sampled: false, totalPixels: 0, coloredPixels: 0, coloredPixelRatio: 0, maxChroma: 0 };
  }

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const renderTask = pdfPage.render({
    canvasContext: context,
    viewport,
    intent: "print",
  });

  const onAbort = () => {
    try {
      renderTask.cancel();
    } catch {
      // Ignore cancel errors
    }
  };
  if (signal) signal.addEventListener("abort", onAbort, { once: true });

  try {
    await renderTask.promise;
    if (signal?.aborted) throw new DOMException("Color sampling cancelled", "AbortError");
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    return detectColorFromRgbaPixels(imageData.data, canvas.width, canvas.height, config);
  } finally {
    if (signal) signal.removeEventListener("abort", onAbort);
    releaseCanvas(canvas);
  }
}
