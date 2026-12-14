"use client";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeftRight, Expand, GripVertical, Loader2 } from "lucide-react";
import { renderPageThumbnail } from "@/lib/pdf/pdfRenderer";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function SwapPageCard({
  item,
  position,
  pdfDocument,
  renderQueue,
  thumbnailUrl,
  onThumbnailReady,
  isSelectedFirst,
  hasFirstSelected,
  isDragTarget,
  onSelectForSwap,
  onPreview,
  onDragStartItem,
  onDragOverItem,
  onDropSwapItem,
}) {
  const { t } = useLanguage();
  const cardRef = useRef(null);
  const [inView, setInView] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState("");

  const isMoved = position !== item.sourcePageNumber;

  useEffect(() => {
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
  }, []);

  useEffect(() => {
    if (!inView || thumbnailUrl || !pdfDocument || !renderQueue) return;

    const controller = new AbortController();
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
          onThumbnailReady(item.sourcePageNumber, result.url);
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
  }, [inView, thumbnailUrl, pdfDocument, renderQueue, item.sourcePageNumber, onThumbnailReady, t.card.previewUnavailable]);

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
        onDropSwapItem(item.id);
      }}
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border bg-surface shadow-soft transition-all duration-150",
        isSelectedFirst
          ? "border-primary ring-2 ring-primary/40 shadow-elevated"
          : isDragTarget
          ? "border-rose-500 ring-2 ring-rose-500/40"
          : isMoved
          ? "border-amber-500/60 hover:-translate-y-0.5 hover:border-amber-500"
          : "border-border/80 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-elevated"
      )}
    >
      <div className="flex items-center justify-between gap-1.5 border-b border-border/70 bg-surface-subtle/50 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="inline-flex items-center rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold tabular-nums text-white dark:bg-slate-100 dark:text-slate-950">
            {t.swap.posBadge(position)}
          </span>
          <span
            className={cn(
              "truncate rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums",
              isMoved
                ? "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                : "border-border/70 bg-surface text-muted-foreground"
            )}
          >
            {t.swap.origBadge(item.sourcePageNumber)}
          </span>
        </div>

        <span
          className="cursor-grab p-1 text-muted-foreground hover:text-foreground active:cursor-grabbing"
          title="Drag onto another page to swap"
          aria-hidden="true"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </span>
      </div>

      <div className="pdf-mat-bg group relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden p-3">
        {thumbnailUrl ? (
          <button
            type="button"
            onClick={() => onSelectForSwap(item.id)}
            className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-lg focus-visible:ring-2"
            aria-label={`Select position ${position} (original page ${item.sourcePageNumber}) for swap`}
          >
            <img
              src={thumbnailUrl}
              alt={`Position ${position} (original page ${item.sourcePageNumber})`}
              className="max-h-full max-w-full rounded-md border border-black/10 bg-white object-contain shadow-md"
              loading="lazy"
            />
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

        <button
          type="button"
          onClick={() => onPreview(item.id)}
          aria-label={`${t.swap.preview} #${position}`}
          className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg border border-border/80 bg-surface/95 px-2.5 py-1 text-[11px] font-semibold text-foreground opacity-90 shadow-sm backdrop-blur transition-opacity hover:bg-muted sm:opacity-0 sm:group-hover:opacity-100"
        >
          <Expand className="h-3 w-3" aria-hidden="true" />
          <span>{t.swap.preview}</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 p-2.5">
        <Button
          variant={isSelectedFirst ? "primary" : hasFirstSelected ? "emerald" : "outline"}
          size="sm"
          onClick={() => onSelectForSwap(item.id)}
          className="h-8 flex-1 px-2.5 text-xs"
        >
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {isSelectedFirst
              ? t.swap.selectedSlot
              : hasFirstSelected
              ? t.swap.swapWithThis
              : t.swap.selectForSwap}
          </span>
        </Button>

        {isMoved && (
          <span className="shrink-0 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
            {t.swap.movedTag}
          </span>
        )}
      </div>
    </article>
  );
}
