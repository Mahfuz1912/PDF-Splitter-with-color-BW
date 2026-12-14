"use client";
import { useMemo, useState } from "react";
import { AlertCircle, Download, FileOutput, Loader2, Palette, Printer } from "lucide-react";
import { CLASSIFICATIONS } from "@/lib/constants/appConfig";
import { Button } from "@/components/ui/button";
import { buildOutputFilenames } from "@/lib/utils/filename";
import { formatPageSelectionInput, parsePageRangeInput } from "@/lib/utils/pageRange";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatFileSize } from "@/lib/utils";

const INITIAL_SERIAL_LIMIT = 24;

function triggerBrowserDownload(url, filename) {
  if (!url || !filename) return;
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function SerialListBox({
  title,
  filename,
  pageNumbers,
  fileInfo,
  accent,
  t,
  onClickPage,
}) {
  const [expanded, setExpanded] = useState(false);
  const hasMore = pageNumbers.length > INITIAL_SERIAL_LIMIT;
  const visibleNumbers = expanded ? pageNumbers : pageNumbers.slice(0, INITIAL_SERIAL_LIMIT);

  const boxStyle =
    accent === "color"
      ? "border-rose-200/90 bg-rose-50/45 dark:border-rose-500/30 dark:bg-rose-950/20"
      : "border-slate-200/90 bg-surface-subtle/70 dark:border-slate-700/80 dark:bg-slate-900/55";

  const chipStyle =
    accent === "color"
      ? "border-rose-300/80 bg-white text-rose-700 hover:border-rose-400 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-900/60"
      : "border-slate-300/80 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700";

  return (
    <div className={`rounded-xl border p-3.5 ${boxStyle}`}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <p className="font-semibold text-foreground">{title}</p>
          <p className="truncate text-[11px] text-muted-foreground" title={filename}>
            {filename}
          </p>
        </div>
        <span className="shrink-0 rounded-lg border bg-surface px-2.5 py-1 text-[11px] font-semibold tabular-nums text-foreground">
          {t.exportPanel.pagesCount(pageNumbers.length)}
          {fileInfo?.size > 0 ? ` · ${formatFileSize(fileInfo.size)}` : ""}
        </span>
      </div>

      <div className="mt-3 border-t border-border/60 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-muted-foreground">
            {t.exportPanel.serials}
          </span>
          {hasMore && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="text-[11px] font-semibold text-primary hover:underline"
            >
              {expanded ? t.exportPanel.showLess : t.exportPanel.showAll(pageNumbers.length)}
            </button>
          )}
        </div>

        {pageNumbers.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {visibleNumbers.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => onClickPage?.(num)}
                className={`inline-flex min-w-[1.85rem] items-center justify-center rounded-md border px-1.5 py-0.5 text-[11px] font-semibold tabular-nums transition-all hover:-translate-y-0.5 ${chipStyle}`}
                title={`${t.card.page(num)}`}
              >
                {num}
              </button>
            ))}
            {!expanded && hasMore && (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="inline-flex items-center rounded-md border border-dashed px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                +{pageNumbers.length - INITIAL_SERIAL_LIMIT}
              </button>
            )}
          </div>
        ) : (
          <p className="mt-1 text-[11px] text-muted-foreground">{t.exportPanel.noPagesAssigned}</p>
        )}
      </div>
    </div>
  );
}

export default function DownloadPanel({
  filename,
  pages = [],
  selectedPages,
  summary,
  exportResult,
  customExportResult,
  exporting = false,
  customExporting = false,
  onTriggerExport,
  onTriggerCustomExport,
  onPreviewPage,
}) {
  const { t } = useLanguage();
  const [customRangeInput, setCustomRangeInput] = useState("");
  const { colorPagesFilename, bwPagesFilename, customPagesFilename } = buildOutputFilenames(
    filename || "document.pdf"
  );
  const { totalPages, colorCount, bwCount, readyForExport } = summary;
  const colorPdf = exportResult?.colorPdf;
  const bwPdf = exportResult?.bwPdf;

  const { bwSerials, colorSerials } = useMemo(() => {
    const ordered = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
    const bw = [];
    const color = [];
    for (const p of ordered) {
      if (p.classification === CLASSIFICATIONS.COLOR) color.push(p.pageNumber);
      else if (p.classification === CLASSIFICATIONS.BW) bw.push(p.pageNumber);
    }
    return { bwSerials: bw, colorSerials: color };
  }, [pages]);

  const selectedArray = useMemo(
    () => (selectedPages ? Array.from(selectedPages).sort((a, b) => a - b) : []),
    [selectedPages]
  );

  const parsedCustom = useMemo(
    () => parsePageRangeInput(customRangeInput, totalPages),
    [customRangeInput, totalPages]
  );

  async function handleExportAndDownload(target) {
    if (!readyForExport || exporting) return;

    let result = exportResult;
    if (!result) {
      result = await onTriggerExport?.();
    }
    if (!result) return;

    if (target === "bw" && result.bwPdf?.url) {
      triggerBrowserDownload(result.bwPdf.url, result.bwPdf.filename);
    } else if (target === "color" && result.colorPdf?.url) {
      triggerBrowserDownload(result.colorPdf.url, result.colorPdf.filename);
    } else if (target === "both") {
      if (result.bwPdf?.url) {
        triggerBrowserDownload(result.bwPdf.url, result.bwPdf.filename);
      }
      if (result.colorPdf?.url) {
        setTimeout(() => {
          triggerBrowserDownload(result.colorPdf.url, result.colorPdf.filename);
        }, 200);
      }
    }
  }

  async function handleCustomDownload() {
    if (!parsedCustom.valid || parsedCustom.pageNumbers.length === 0 || customExporting) return;
    const result = await onTriggerCustomExport?.(parsedCustom.pageNumbers);
    if (result?.url) {
      triggerBrowserDownload(result.url, result.filename);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border/80 bg-surface p-4 shadow-soft sm:p-5">
      <div>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Download className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="text-sm font-bold sm:text-base">{t.exportPanel.title}</h3>
          </div>
          {exporting && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
              <span>{t.exportPanel.preparing}</span>
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          <Button
            variant="bw"
            size="md"
            disabled={!readyForExport || bwCount === 0 || exporting}
            onClick={() => handleExportAndDownload("bw")}
            className="w-full justify-center"
            title={bwPagesFilename}
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t.exportPanel.downloadBw(bwCount)}</span>
          </Button>

          <Button
            variant="color"
            size="md"
            disabled={!readyForExport || colorCount === 0 || exporting}
            onClick={() => handleExportAndDownload("color")}
            className="w-full justify-center"
            title={colorPagesFilename}
          >
            <Palette className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t.exportPanel.downloadColor(colorCount)}</span>
          </Button>

          <Button
            variant="emerald"
            size="md"
            disabled={!readyForExport || (colorCount === 0 && bwCount === 0) || exporting}
            onClick={() => handleExportAndDownload("both")}
            className="w-full justify-center"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.exportPanel.downloadBoth}</span>
          </Button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <SerialListBox
            title={t.exportPanel.bwSerialTitle}
            filename={bwPagesFilename}
            pageNumbers={bwSerials}
            fileInfo={bwPdf}
            accent="bw"
            t={t}
            onClickPage={onPreviewPage}
          />
          <SerialListBox
            title={t.exportPanel.colorSerialTitle}
            filename={colorPagesFilename}
            pageNumbers={colorSerials}
            fileInfo={colorPdf}
            accent="color"
            t={t}
            onClickPage={onPreviewPage}
          />
        </div>
      </div>

      {/* Custom Page Range Download */}
      <div className="rounded-xl border border-border/80 bg-surface-subtle/60 p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <FileOutput className="h-4 w-4 text-primary" aria-hidden="true" />
              <h4 className="text-xs font-bold sm:text-sm">{t.exportPanel.customTitle}</h4>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{t.exportPanel.customSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {selectedArray.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCustomRangeInput(formatPageSelectionInput(selectedArray))}
                className="h-8 px-2.5 text-xs"
              >
                {t.exportPanel.customUseSelected(selectedArray.length)}
              </Button>
            )}
            {bwSerials.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCustomRangeInput(formatPageSelectionInput(bwSerials))}
                className="h-8 px-2.5 text-xs"
              >
                {t.exportPanel.customUseBw(bwSerials.length)}
              </Button>
            )}
            {colorSerials.length > 0 && (
              <Button
                variant="color-outline"
                size="sm"
                onClick={() => setCustomRangeInput(formatPageSelectionInput(colorSerials))}
                className="h-8 px-2.5 text-xs"
              >
                {t.exportPanel.customUseColor(colorSerials.length)}
              </Button>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            value={customRangeInput}
            onChange={(e) => setCustomRangeInput(e.target.value)}
            placeholder={t.exportPanel.customPlaceholder}
            aria-label={t.exportPanel.customTitle}
            className="h-10 flex-1 rounded-xl border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary sm:h-11"
          />
          <Button
            variant="primary"
            size="md"
            disabled={!parsedCustom.valid || parsedCustom.pageNumbers.length === 0 || customExporting}
            onClick={handleCustomDownload}
            className="w-full shrink-0 sm:w-auto"
            title={customPagesFilename}
          >
            {customExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{t.exportPanel.customDownloadBtn(parsedCustom.pageNumbers.length)}</span>
          </Button>
        </div>

        {parsedCustom.error && (
          <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-destructive">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{parsedCustom.error}</span>
          </p>
        )}

        {!parsedCustom.error && (parsedCustom.pageNumbers.length > 0 || customExportResult) && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span className="truncate">
              {customPagesFilename}
              {parsedCustom.pageNumbers.length > 0
                ? ` · ${t.exportPanel.pagesCount(parsedCustom.pageNumbers.length)}`
                : ""}
            </span>
            {customExportResult?.size > 0 && (
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                {t.exportPanel.customOutputInfo(
                  customExportResult.pageCount,
                  formatFileSize(customExportResult.size)
                )}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
