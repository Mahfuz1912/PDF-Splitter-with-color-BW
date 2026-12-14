"use client";
import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Palette,
  Loader2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  CLASSIFICATIONS,
  PREVIEW_DEFAULT_ZOOM,
  PREVIEW_MAX_ZOOM,
  PREVIEW_MIN_ZOOM,
  PREVIEW_ZOOM_STEP,
} from "@/lib/constants/appConfig";
import { renderPagePreviewToCanvas } from "@/lib/pdf/pdfRenderer";
import { releaseCanvas } from "@/lib/pdf/pdfCleanup";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import ClassificationBadge from "@/components/ClassificationBadge";
import { Button } from "@/components/ui/button";

export default function PDFPreview({
  pdfDocument,
  pages,
  pageNumber,
  onClose,
  onNavigate,
  onClassify,
}) {
  const { t } = useLanguage();
  const canvasRef = useRef(null);
  const [zoom, setZoom] = useState(PREVIEW_DEFAULT_ZOOM);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentIndex = pages.findIndex((p) => p.pageNumber === pageNumber);
  const page = currentIndex >= 0 ? pages[currentIndex] : null;
  const prevPage = currentIndex > 0 ? pages[currentIndex - 1] : null;
  const nextPage = currentIndex >= 0 && currentIndex < pages.length - 1 ? pages[currentIndex + 1] : null;

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && prevPage) onNavigate(prevPage.pageNumber);
      else if (e.key === "ArrowRight" && nextPage) onNavigate(nextPage.pageNumber);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, onNavigate, prevPage, nextPage]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!pdfDocument || !canvas || !page) return;

    const controller = new AbortController();
    setLoading(true);
    setError("");

    renderPagePreviewToCanvas(pdfDocument, page.pageNumber, canvas, {
      zoom,
      signal: controller.signal,
    })
      .catch((err) => {
        if (err?.name !== "AbortError" && !controller.signal.aborted) {
          setError(t.preview.renderError);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [pdfDocument, page, zoom, t.preview.renderError]);

  useEffect(() => {
    const canvas = canvasRef.current;
    return () => releaseCanvas(canvas);
  }, []);

  if (!page) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview of page ${page.pageNumber}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-border/80 bg-background shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-surface px-3 py-2.5 sm:px-5 sm:py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-semibold sm:text-base">
              {t.preview.pageLabel(page.pageNumber)}{" "}
              <span className="font-normal text-muted-foreground">{t.preview.ofTotal(pages.length)}</span>
            </h2>
            <ClassificationBadge classification={page.classification} />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => prevPage && onNavigate(prevPage.pageNumber)}
              disabled={!prevPage}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => nextPage && onNavigate(nextPage.pageNumber)}
              disabled={!nextPage}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>

            <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setZoom((z) => Math.max(PREVIEW_MIN_ZOOM, Number((z - PREVIEW_ZOOM_STEP).toFixed(2))))}
              disabled={zoom <= PREVIEW_MIN_ZOOM}
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="min-w-[3rem] text-center text-xs font-medium tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => setZoom((z) => Math.min(PREVIEW_MAX_ZOOM, Number((z + PREVIEW_ZOOM_STEP).toFixed(2))))}
              disabled={zoom >= PREVIEW_MAX_ZOOM}
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setZoom(PREVIEW_DEFAULT_ZOOM)}
              disabled={zoom === PREVIEW_DEFAULT_ZOOM}
              aria-label="Reset zoom"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>

            <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

            <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close preview">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <div className="relative flex-1 overflow-auto bg-muted/70 p-4 sm:p-6">
            {loading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/40">
                <Loader2 className="h-7 w-7 animate-spin text-primary" aria-label="Rendering page preview" />
              </div>
            )}
            {error ? (
              <div className="flex h-64 items-center justify-center text-sm text-destructive">{error}</div>
            ) : (
              <div className="flex min-h-full items-start justify-center">
                <canvas ref={canvasRef} className="rounded border bg-white shadow-md" />
              </div>
            )}
          </div>

          <aside className="w-full shrink-0 overflow-y-auto border-t bg-surface p-4 lg:w-72 lg:border-l lg:border-t-0">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t.preview.destination}
            </h3>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <Button
                variant={page.classification === CLASSIFICATIONS.COLOR ? "color" : "color-outline"}
                size="sm"
                onClick={() => onClassify(page.pageNumber, CLASSIFICATIONS.COLOR)}
              >
                <Palette className="h-4 w-4" aria-hidden="true" />
                <span>{t.preview.colorPrint}</span>
              </Button>
              <Button
                variant={page.classification === CLASSIFICATIONS.BW ? "bw" : "outline"}
                size="sm"
                onClick={() => onClassify(page.pageNumber, CLASSIFICATIONS.BW)}
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>{t.preview.bwPrint}</span>
              </Button>
            </div>

            <h3 className="mt-5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t.preview.analysis}
            </h3>
            <dl className="mt-2.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{t.preview.dimensions}</dt>
                <dd className="font-medium tabular-nums">{page.width} × {page.height} pt</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{t.preview.rotation}</dt>
                <dd className="font-medium tabular-nums">{page.rotation}°</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{t.preview.coloredTextChars}</dt>
                <dd className="font-medium tabular-nums">{page.coloredTextChars || 0}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{t.preview.coloredVectorOps}</dt>
                <dd className="font-medium tabular-nums">{page.coloredVectorOps || 0}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{t.preview.colorPixels}</dt>
                <dd className="font-medium tabular-nums">
                  {((page.coloredPixelRatio || 0) * 100).toFixed(2)}%
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{t.preview.maxChroma}</dt>
                <dd className="font-medium tabular-nums">{page.maxChroma || 0} / 255</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{t.preview.embeddedImages}</dt>
                <dd className="font-medium tabular-nums">{page.imageCount}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{t.preview.totalChars}</dt>
                <dd className="font-medium tabular-nums">{page.charCount}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">{t.preview.confidence}</dt>
                <dd className="font-medium tabular-nums">
                  {Math.round(page.confidence * 100)}% ({page.confidenceLevel})
                </dd>
              </div>
            </dl>

            {page.reasons && page.reasons.length > 0 && (
              <div className="mt-4 border-t pt-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t.preview.signals}
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                  {page.reasons.map((reason, idx) => (
                    <li key={idx} className="leading-relaxed">
                      • {reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
