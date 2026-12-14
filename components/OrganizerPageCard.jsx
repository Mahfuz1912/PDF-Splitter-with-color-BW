"use client";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Expand,
  FilePlus2,
  GripVertical,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { renderPageThumbnail } from "@/lib/pdf/pdfRenderer";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const DOC_BADGE_COLORS = [
  "border-blue-500/35 bg-blue-500/10 text-blue-700 dark:border-blue-400/35 dark:bg-blue-500/15 dark:text-blue-300",
  "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-300",
  "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300",
  "border-violet-500/35 bg-violet-500/10 text-violet-700 dark:border-violet-400/35 dark:bg-violet-500/15 dark:text-violet-300",
  "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-300",
];

export function getDocBadgeStyle(docIndex) {
  const idx = Math.max(0, (docIndex - 1) % DOC_BADGE_COLORS.length);
  return DOC_BADGE_COLORS[idx];
}

export default function OrganizerPageCard({
  item,
  position,
  totalCount,
  pdfDocument,
  renderQueue,
  thumbnailUrl,
  onThumbnailReady,
  selected,
  onToggleSelect,
  onMoveLeft,
  onMoveRight,
  onDelete,
  onReplaceWithPdf,
  onInsertPdfAfter,
  onInsertBlankAfter,
  onPreview,
  onDragStartItem,
  onDragOverItem,
  onDropOnItem,
  isDragTarget,
  canMoveLeft,
  canMoveRight,
}) {
  const { t } = useLanguage();
  const cardRef = useRef(null);
  const [inView, setInView] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState("");

  useEffect(() => {
    if (item.kind === "blank") return;
    const el = cardRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "300px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [item.kind]);

  useEffect(() => {
    if (item.kind === "blank" || !inView || thumbnailUrl || !pdfDocument || !renderQueue) return;

    const controller = new AbortController();
    const cacheKey = `${item.docId}:${item.sourcePageNumber}`;
    setRendering(true);
    setRenderError("");

    renderQueue
      .enqueue(
        () =>
          renderPageThumbnail(pdfDocument, item.sourcePageNumber, {
            signal: controller.signal,
          }),
        controller.signal
      )
      .then((result) => {
        if (!controller.signal.aborted && result?.url) {
          onThumbnailReady(cacheKey, result.url);
        }
      })
      .catch((err) => {
        if (err?.name !== "AbortError" && !controller.signal.aborted) {
          setRenderError(t.card.previewUnavailable);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setRendering(false);
        }
      });

    return () => controller.abort();
  }, [
    item.kind,
    item.docId,
    item.sourcePageNumber,
    inView,
    thumbnailUrl,
    pdfDocument,
    renderQueue,
    onThumbnailReady,
    t.card.previewUnavailable,
  ]);

  return (
    <article
      ref={cardRef}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", item.id);
        onDragStartItem(item.id);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        onDragOverItem(item.id);
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDropOnItem(item.id);
      }}
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border bg-surface shadow-soft transition-all duration-150",
        selected
          ? "border-primary ring-2 ring-primary/30"
          : "border-border/80 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-elevated",
        isDragTarget && "border-rose-500 ring-2 ring-rose-500/40"
      )}
    >
      {/* Card Header: Select + Position + Drag Grip + Delete */}
      <div className="flex items-center justify-between gap-1.5 border-b border-border/70 bg-surface-subtle/50 px-2.5 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleSelect(item.id)}
            aria-pressed={selected}
            aria-label={`Select output page ${position}`}
            className="flex items-center gap-1.5 rounded py-0.5 text-xs font-semibold hover:text-primary"
          >
            <span
              className={cn(
                "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-muted-foreground/50 bg-background"
              )}
            >
              {selected && <Check className="h-3 w-3" aria-hidden="true" />}
            </span>
            <span className="tabular-nums">{t.organizer.posBadge(position)}</span>
          </button>

          {item.kind === "blank" ? (
            <span className="truncate rounded-full border bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              {t.organizer.blankPageTitle}
            </span>
          ) : (
            <span
              className={cn(
                "truncate rounded-full border px-2 py-0.5 text-[10px] font-medium",
                getDocBadgeStyle(item.docIndex)
              )}
              title={`${item.docName} — page ${item.sourcePageNumber}`}
            >
              {t.organizer.sourceBadge(item.docIndex, item.sourcePageNumber)}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <span
            className="cursor-grab p-1 text-muted-foreground hover:text-foreground active:cursor-grabbing"
            title="Drag to reorder"
            aria-hidden="true"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </span>
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            aria-label={t.organizer.deletePage}
            title={t.organizer.deletePage}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Thumbnail / Blank Page Preview */}
      <div className="pdf-mat-bg group relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden p-3">
        {item.kind === "blank" ? (
          <button
            type="button"
            onClick={() => onPreview(item.id)}
            className="flex h-full w-4/5 flex-col items-center justify-center rounded border border-dashed border-slate-300 bg-white text-xs text-slate-500 shadow-sm dark:border-slate-600"
          >
            <span>{t.organizer.blankPageTitle}</span>
            <span className="mt-1 text-[10px] tabular-nums">
              {Math.round(item.width)} × {Math.round(item.height)} pt
            </span>
          </button>
        ) : thumbnailUrl ? (
          <button
            type="button"
            onClick={() => onPreview(item.id)}
            className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-md focus-visible:ring-2"
            aria-label={`${t.organizer.previewPage} #${position}`}
          >
            <img
              src={thumbnailUrl}
              alt={`Output page ${position}`}
              className="max-h-full max-w-full rounded border bg-white object-contain shadow-sm"
              loading="lazy"
            />
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-background/90 px-2 py-1 text-[11px] font-medium text-foreground opacity-90 shadow-sm transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
              <Expand className="h-3 w-3" aria-hidden="true" />
              <span>{t.organizer.previewPage}</span>
            </span>
          </button>
        ) : renderError ? (
          <div className="flex flex-col items-center gap-1.5 px-3 text-center text-xs text-muted-foreground">
            <AlertTriangle className="h-5 w-5 text-amber-500" aria-hidden="true" />
            <span>{renderError}</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className={cn("h-5 w-5", rendering && "animate-spin text-primary")} aria-hidden="true" />
            <span>{rendering ? t.card.rendering : t.card.queued}</span>
          </div>
        )}
      </div>

      {/* Controls: Reorder + Replace / Insert PDF / Blank */}
      <div className="flex flex-col gap-2 p-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onMoveLeft(item.id)}
            disabled={!canMoveLeft}
            aria-label={t.organizer.moveLeft}
            title={t.organizer.moveLeft}
            className="h-7 flex-1 px-2 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <span className="px-1 text-[11px] font-medium tabular-nums text-muted-foreground">
            {position} / {totalCount}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onMoveRight(item.id)}
            disabled={!canMoveRight}
            aria-label={t.organizer.moveRight}
            title={t.organizer.moveRight}
            className="h-7 flex-1 px-2 text-xs"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onReplaceWithPdf(item.id)}
            title={t.organizer.replaceWithPdf}
            className="h-7 px-1.5 text-[11px]"
          >
            <RefreshCw className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{t.organizer.replaceWithPdf}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onInsertPdfAfter(item.id)}
            title={t.organizer.insertPdfAfter}
            className="h-7 px-1.5 text-[11px]"
          >
            <FilePlus2 className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{t.organizer.insertPdfAfter}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onInsertBlankAfter(item.id)}
            title={t.organizer.insertBlankAfter}
            className="h-7 border px-1.5 text-[11px]"
          >
            <Plus className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{t.organizer.insertBlankAfter}</span>
          </Button>
        </div>
      </div>
    </article>
  );
}
