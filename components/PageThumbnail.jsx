"use client";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  Expand,
  FileText,
  Palette,
  Loader2,
  AlertTriangle,
  Pencil,
} from "lucide-react";
import { CLASSIFICATIONS } from "@/lib/constants/appConfig";
import { renderPageThumbnail } from "@/lib/pdf/pdfRenderer";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import ClassificationBadge from "@/components/ClassificationBadge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function PageThumbnail({
  page,
  pdfDocument,
  renderQueue,
  thumbnailUrl,
  onThumbnailReady,
  selected,
  onToggleSelect,
  onClassify,
  onPreview,
}) {
  const { t } = useLanguage();
  const cardRef = useRef(null);
  const [inView, setInView] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState("");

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
          renderPageThumbnail(pdfDocument, page.pageNumber, {
            signal: controller.signal,
          }),
        controller.signal
      )
      .then((result) => {
        if (!controller.signal.aborted && result?.url) {
          onThumbnailReady(page.pageNumber, result.url);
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
  }, [inView, thumbnailUrl, pdfDocument, renderQueue, page.pageNumber, onThumbnailReady, t.card.previewUnavailable]);

  const confidencePercent = Math.round((page.confidence || 0) * 100);
  const colorHint = page.hasColoredText
    ? t.card.coloredTextHint(page.coloredTextChars)
    : page.coloredVectorOps > 0
    ? t.card.coloredVectorHint(page.coloredVectorOps)
    : page.coloredPixelRatio >= 0.0005
    ? t.card.colorPctHint((page.coloredPixelRatio * 100).toFixed(1))
    : t.card.bwHint;

  return (
    <article
      ref={cardRef}
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border bg-surface shadow-soft transition-all duration-150",
        selected
          ? "border-primary ring-2 ring-primary/30"
          : "border-border/80 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-elevated"
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-surface-subtle/50 px-3 py-2.5">
        <button
          type="button"
          onClick={() => onToggleSelect(page.pageNumber)}
          aria-pressed={selected}
          aria-label={`Select page ${page.pageNumber}`}
          className="flex items-center gap-2 rounded-md py-0.5 text-left text-xs font-semibold hover:text-primary"
        >
          <span
            className={cn(
              "flex h-4 w-4 items-center justify-center rounded border transition-colors",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted-foreground/50 bg-surface"
            )}
          >
            {selected && <Check className="h-3 w-3" aria-hidden="true" />}
          </span>
          <span className="tabular-nums">{t.card.page(page.pageNumber)}</span>
          {page.rotation !== 0 && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
              {page.rotation}°
            </span>
          )}
        </button>

        {page.manuallyChanged && (
          <span
            className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-surface px-2 py-0.5 text-[10px] font-medium text-foreground"
            title={t.card.manual}
          >
            <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
            <span>{t.card.manual}</span>
          </span>
        )}
      </div>

      <div className="pdf-mat-bg group relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden p-3">
        {thumbnailUrl ? (
          <button
            type="button"
            onClick={() => onPreview(page.pageNumber)}
            className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-lg focus-visible:ring-2"
            aria-label={`${t.card.preview} ${t.card.page(page.pageNumber)}`}
          >
            <img
              src={thumbnailUrl}
              alt={`${t.card.page(page.pageNumber)}`}
              className="max-h-full max-w-full rounded-md border border-black/10 bg-white object-contain shadow-md"
              loading="lazy"
            />
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg border border-border/80 bg-surface/95 px-2.5 py-1 text-[11px] font-semibold text-foreground opacity-90 shadow-sm backdrop-blur transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
              <Expand className="h-3 w-3" aria-hidden="true" />
              <span>{t.card.preview}</span>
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

      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <ClassificationBadge classification={page.classification} />
          <span
            className="text-[11px] font-medium tabular-nums text-muted-foreground"
            title={page.reasons?.join(" · ") || ""}
          >
            {page.manuallyChanged ? t.card.override : t.card.conf(confidencePercent)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="truncate">{colorHint}</span>
          <span className="shrink-0 tabular-nums">{t.card.chars(page.charCount)}</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <Button
            variant={page.classification === CLASSIFICATIONS.COLOR ? "color" : "color-outline"}
            size="sm"
            onClick={() => onClassify(page.pageNumber, CLASSIFICATIONS.COLOR)}
            aria-label={`Assign page ${page.pageNumber} to Color Print`}
            className="h-8 px-2 text-xs"
          >
            <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.card.colorBtn}</span>
          </Button>
          <Button
            variant={page.classification === CLASSIFICATIONS.BW ? "bw" : "outline"}
            size="sm"
            onClick={() => onClassify(page.pageNumber, CLASSIFICATIONS.BW)}
            aria-label={`Assign page ${page.pageNumber} to B&W Normal Print`}
            className="h-8 px-2 text-xs"
          >
            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.card.bwBtn}</span>
          </Button>
        </div>
      </div>
    </article>
  );
}
