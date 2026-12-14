"use client";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Palette,
  Printer,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function AnalysisSummary({
  filename,
  analysisSeconds,
  summary,
  preset,
  onPresetChange,
  onReset,
  exporting = false,
}) {
  const { t } = useLanguage();
  const {
    totalPages,
    colorCount,
    bwCount,
    reviewCount,
    manualOverrideCount,
    readyForExport,
  } = summary;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/80 bg-surface p-4 shadow-soft sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold tracking-tight sm:text-xl" title={filename}>
                {filename}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                {t.summary.preserved}
                {typeof analysisSeconds === "number" ? ` · ${t.summary.analyzedIn(analysisSeconds.toFixed(2))}` : ""}
                {manualOverrideCount > 0 ? ` · ${t.summary.manuallyAdjusted(manualOverrideCount)}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-xl border border-border/80 bg-surface-subtle/70 px-3 py-2 text-xs">
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span className="text-muted-foreground">{t.summary.detection}</span>
              <select
                value={preset}
                onChange={(e) => onPresetChange(e.target.value)}
                aria-label="Color detection sensitivity preset"
                className="bg-transparent font-semibold text-foreground focus:outline-none"
              >
                <option value="anyColor">{t.summary.presets.anyColor}</option>
                <option value="balanced">{t.summary.presets.balanced}</option>
                <option value="majorColor">{t.summary.presets.majorColor}</option>
              </select>
            </label>

            <Button variant="bw" size="sm" onClick={onReset} disabled={exporting} className="h-9 rounded-xl px-3.5">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.summary.analyzeAnother}</span>
            </Button>
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-border/80 bg-surface p-4 shadow-soft">
          <dt className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
            <span>{t.summary.totalPages}</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </dt>
          <dd className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">{totalPages}</dd>
        </div>

        <div className="rounded-2xl border border-rose-200/90 bg-rose-50/75 p-4 shadow-soft dark:border-rose-500/30 dark:bg-rose-950/25">
          <dt className="flex items-center justify-between gap-2 text-xs font-medium text-rose-700 dark:text-rose-300">
            <span>{t.summary.colorPages}</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-600/15 text-rose-600 dark:text-rose-300">
              <Palette className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </dt>
          <dd className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums text-rose-700 dark:text-rose-300 sm:text-3xl">
            {colorCount}
          </dd>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-slate-100/75 p-4 shadow-soft dark:border-slate-700/80 dark:bg-slate-900/65">
          <dt className="flex items-center justify-between gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <span>{t.summary.bwPages}</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/10 text-slate-800 dark:bg-slate-100/15 dark:text-slate-200">
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </dt>
          <dd className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-100 sm:text-3xl">
            {bwCount}
          </dd>
        </div>

        <div className="rounded-2xl border border-amber-200/90 bg-amber-50/75 p-4 shadow-soft dark:border-amber-500/30 dark:bg-amber-950/25">
          <dt className="flex items-center justify-between gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
            <span>{t.summary.needsReview}</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </dt>
          <dd className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums text-amber-800 dark:text-amber-300 sm:text-3xl">
            {reviewCount}
          </dd>
        </div>
      </dl>

      {readyForExport ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-300/80 bg-emerald-50/85 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/35 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.summary.readyBanner}</span>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300/80 bg-amber-50/85 px-4 py-3 text-sm font-medium text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.summary.reviewBanner(reviewCount)}</span>
        </div>
      )}
    </div>
  );
}
