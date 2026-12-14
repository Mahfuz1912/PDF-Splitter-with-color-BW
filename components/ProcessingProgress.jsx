"use client";
import { Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function ProcessingProgress({
  title,
  message,
  percent,
  current,
  total,
  onCancel,
}) {
  const { t } = useLanguage();
  const hasKnownPercent = typeof percent === "number" && Number.isFinite(percent);
  const clampedPercent = hasKnownPercent ? Math.max(0, Math.min(100, Math.round(percent))) : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-border/80 bg-surface p-6 text-left shadow-soft sm:p-7"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold sm:text-lg">{title || t.progress.loadingTitle}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{message || t.progress.loadingMsg}</p>
          </div>
        </div>
        {onCancel && (
          <Button variant="outline" size="sm" onClick={onCancel} className="w-full sm:w-auto">
            <XCircle className="h-4 w-4" aria-hidden="true" />
            <span>{t.progress.cancel}</span>
          </Button>
        )}
      </div>

      <div className="mt-5">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
          {clampedPercent !== null ? (
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary via-blue-500 to-emerald-500 transition-all duration-200"
              style={{ width: `${clampedPercent}%` }}
            />
          ) : (
            <div className="h-full w-1/3 animate-pulse rounded-full bg-primary/70" />
          )}
        </div>
        <div className="mt-2.5 flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>
            {typeof current === "number" && typeof total === "number" && total > 0
              ? t.progress.pageOf(current, total)
              : t.progress.preparing}
          </span>
          <span className="tabular-nums text-foreground">
            {clampedPercent !== null ? `${clampedPercent}%` : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
