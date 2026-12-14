"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  PREVIEW_DEFAULT_ZOOM,
  PREVIEW_MAX_ZOOM,
  PREVIEW_MIN_ZOOM,
  PREVIEW_ZOOM_STEP,
} from "@/lib/constants/appConfig";
import { renderPagePreviewToCanvas } from "@/lib/pdf/pdfRenderer";
import { releaseCanvas } from "@/lib/pdf/pdfCleanup";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Button } from "@/components/ui/button";

export default function OrganizerPreview({
  pageItems,
  sourceDocsMap,
  activeItemId,
  onClose,
  onNavigate,
  onMoveByDelta,
  onJumpToPosition,
  onDelete,
  onReplaceWithPdf,
  onInsertPdfAfter,
}) {
  const { t } = useLanguage();
  const canvasRef = useRef(null);
  const [zoom, setZoom] = useState(PREVIEW_DEFAULT_ZOOM);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentIndex = pageItems.findIndex((p) => p.id === activeItemId);
  const item = currentIndex >= 0 ? pageItems[currentIndex] : null;
  const prevItem = currentIndex > 0 ? pageItems[currentIndex - 1] : null;
  const nextItem =
    currentIndex >= 0 && currentIndex < pageItems.length - 1 ? pageItems[currentIndex + 1] : null;

  const sourceDoc = item?.kind === "pdf" ? sourceDocsMap.get(item.docId) : null;

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && prevItem) onNavigate(prevItem.id);
      else if (e.key === "ArrowRight" && nextItem) onNavigate(nextItem.id);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, onNavigate, prevItem, nextItem]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!item) return;

    if (item.kind === "blank") {
      setLoading(false);
      setError("");
      if (canvas) {
        const w = Math.round((item.width || 612) * zoom);
        const h = Math.round((item.height || 792) * zoom);
        canvas.width = w;
        canvas.height = h;
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
        }
      }
      return;
    }

    if (!sourceDoc?.pdfDocument || !canvas) return;

    const controller = new AbortController();
    setLoading(true);
    setError("");

    renderPagePreviewToCanvas(sourceDoc.pdfDocument, item.sourcePageNumber, canvas, {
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

    return () => controller.abort();
  }, [item, sourceDoc, zoom, t.preview.renderError]);

  useEffect(() => {
    const canvas = canvasRef.current;
    return () => releaseCanvas(canvas);
  }, []);

  if (!item) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.organizer.previewTitle(currentIndex + 1, pageItems.length)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-border/80 bg-background shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-surface px-3 py-2.5 sm:px-5 sm:py-3">
          <h2 className="text-sm font-semibold sm:text-base">
            {t.organizer.previewTitle(currentIndex + 1, pageItems.length)}
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => prevItem && onNavigate(prevItem.id)}
              disabled={!prevItem}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => nextItem && onNavigate(nextItem.id)}
              disabled={!nextItem}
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

          <aside className="w-full shrink-0 space-y-4 overflow-y-auto border-t bg-surface p-4 lg:w-72 lg:border-l lg:border-t-0">
            <div>
              <p className="text-xs font-medium text-foreground">
                {item.kind === "blank"
                  ? t.organizer.previewBlankInfo
                  : t.organizer.previewSourceInfo(item.docName, item.sourcePageNumber)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {Math.round(item.width)} × {Math.round(item.height)} pt · {item.rotation || 0}°
              </p>
            </div>

            <div className="space-y-2 border-t pt-3">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onMoveByDelta(item.id, -1)}
                  disabled={currentIndex <= 0}
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.organizer.moveLeft}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onMoveByDelta(item.id, 1)}
                  disabled={currentIndex >= pageItems.length - 1}
                >
                  <span>{t.organizer.moveRight}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>

              <label className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs">
                <span className="text-muted-foreground">{t.organizer.moveToLabel}</span>
                <select
                  value={currentIndex + 1}
                  onChange={(e) => onJumpToPosition(item.id, Number(e.target.value) - 1)}
                  className="bg-transparent font-semibold text-foreground focus:outline-none"
                >
                  {pageItems.map((_, idx) => (
                    <option key={idx} value={idx + 1}>
                      #{idx + 1}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-2 border-t pt-3">
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => onReplaceWithPdf(item.id)}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.organizer.replaceWithPdf}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => onInsertPdfAfter(item.id)}
              >
                <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.organizer.insertPdfAfter}</span>
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="w-full justify-start"
                onClick={() => {
                  const nextFocus = nextItem?.id || prevItem?.id || null;
                  onDelete(item.id);
                  if (nextFocus) onNavigate(nextFocus);
                  else onClose();
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.organizer.deletePage}</span>
              </Button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
