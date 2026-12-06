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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold tracking-tight sm:text-xl" title={filename}>
            {filename}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            {t.summary.preserved}
            {typeof analysisSeconds === "number" ? ` · ${t.summary.analyzedIn(analysisSeconds.toFixed(2))}` : ""}
            {manualOverrideCount > 0 ? ` · ${t.summary.manuallyAdjusted(manualOverrideCount)}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-lg border bg-surface px-3 py-2 text-xs shadow-sm">
            <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <span className="text-muted-foreground">{t.summary.detection}</span>
            <select
              value={preset}
              onChange={(e) => onPresetChange(e.target.value)}
              aria-label="Color detection sensitivity preset"
              className="bg-transparent font-medium text-foreground focus:outline-none"
            >
              <option value="anyColor">{t.summary.presets.anyColor}</option>
              <option value="balanced">{t.summary.presets.balanced}</option>
              <option value="majorColor">{t.summary.presets.majorColor}</option>
            </select>
          </label>

          <Button variant="bw" size="sm" onClick={onReset} disabled={exporting} className="h-9 px-3.5">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.summary.analyzeAnother}</span>
          </Button>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border bg-surface px-4 py-3.5 shadow-sm">
          <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{t.summary.totalPages}</span>
          </dt>
          <dd className="mt-2 text-2xl font-semibold tabular-nums">{totalPages}</dd>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3.5 shadow-sm dark:border-rose-500/30 dark:bg-rose-950/25">
          <dt className="flex items-center gap-2 text-xs font-medium text-rose-700 dark:text-rose-300">
            <Palette className="h-4 w-4" aria-hidden="true" />
            <span>{t.summary.colorPages}</span>
          </dt>
          <dd className="mt-2 text-2xl font-semibold tabular-nums text-rose-700 dark:text-rose-300">
            {colorCount}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-100/70 px-4 py-3.5 shadow-sm dark:border-slate-700 dark:bg-slate-900/60">
          <dt className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{t.summary.bwPages}</span>
          </dt>
          <dd className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {bwCount}
          </dd>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3.5 shadow-sm dark:border-amber-500/30 dark:bg-amber-950/25">
          <dt className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <span>{t.summary.needsReview}</span>
          </dt>
          <dd className="mt-2 text-2xl font-semibold tabular-nums text-amber-800 dark:text-amber-300">
            {reviewCount}
          </dd>
        </div>
      </dl>

      {readyForExport ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-300/80 bg-emerald-50/80 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/30 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.summary.readyBanner}</span>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-300/80 bg-amber-50/80 px-4 py-3 text-sm font-medium text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.summary.reviewBanner(reviewCount)}</span>
        </div>
      )}
    </div>
  );
}
