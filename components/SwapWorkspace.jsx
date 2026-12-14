"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  HardDrive,
  Layers,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Undo2,
  Upload,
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
import { validatePdfFile } from "@/lib/utils/fileValidation";
import { formatFileSize } from "@/lib/utils";
import { loadPdfDocument } from "@/lib/pdf/pdfLoader";
import { PdfRenderQueue, renderPagePreviewToCanvas } from "@/lib/pdf/pdfRenderer";
import {
  destroyPdfSession,
  releaseCanvas,
  revokeBlobUrl,
  revokeBlobUrls,
} from "@/lib/pdf/pdfCleanup";
import { swapPagesAtIndices } from "@/lib/pdf/organizerActions";
import { exportOrganizedPdf } from "@/lib/pdf/pdfMergeExporter";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import SwapPageCard from "@/components/SwapPageCard";
import { cn } from "@/lib/utils";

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

function SwapPreviewModal({ pageItems, pdfDocument, activeItemId, onClose, onNavigate }) {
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
    if (!pdfDocument || !canvas || !item) return;

    const controller = new AbortController();
    setLoading(true);
    setError("");

    renderPagePreviewToCanvas(pdfDocument, item.sourcePageNumber, canvas, {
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
  }, [pdfDocument, item, zoom, t.preview.renderError]);

  useEffect(() => {
    const canvas = canvasRef.current;
    return () => releaseCanvas(canvas);
  }, []);

  if (!item) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.swap.previewModalTitle(currentIndex + 1, pageItems.length, item.sourcePageNumber)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border/80 bg-background shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-surface px-3 py-2.5 sm:px-5 sm:py-3">
          <h2 className="text-sm font-semibold sm:text-base">
            {t.swap.previewModalTitle(currentIndex + 1, pageItems.length, item.sourcePageNumber)}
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
      </div>
    </div>
  );
}

export default function SwapWorkspace() {
  const { t } = useLanguage();
  const [sourceDoc, setSourceDoc] = useState(null);
  const [pageItems, setPageItems] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedFirstId, setSelectedFirstId] = useState(null);
  const [posA, setPosA] = useState(1);
  const [posB, setPosB] = useState(2);
  const [outputName, setOutputName] = useState("document_swapped");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusNotice, setStatusNotice] = useState("");
  const [draggingDropzone, setDraggingDropzone] = useState(false);
  const [draggedItemId, setDraggedItemId] = useState(null);
  const [dragTargetId, setDragTargetId] = useState(null);
  const [previewItemId, setPreviewItemId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState(null);
  const [thumbnailVersion, setThumbnailVersion] = useState(0);

  const inputRef = useRef(null);
  const docSessionRef = useRef(null);
  const renderQueueRef = useRef(null);
  const thumbnailUrlsRef = useRef(new Map());
  const exportResultRef = useRef(null);

  useEffect(() => {
    exportResultRef.current = exportResult;
  }, [exportResult]);

  const clearExportResult = useCallback(() => {
    if (exportResultRef.current?.url) {
      revokeBlobUrl(exportResultRef.current.url);
    }
    setExportResult(null);
  }, []);

  const cleanupSession = useCallback(async () => {
    if (renderQueueRef.current) {
      renderQueueRef.current.clear();
      renderQueueRef.current = null;
    }
    revokeBlobUrls(thumbnailUrlsRef.current);
    if (exportResultRef.current?.url) {
      revokeBlobUrl(exportResultRef.current.url);
    }
    const session = docSessionRef.current;
    docSessionRef.current = null;
    await destroyPdfSession(session);
  }, []);

  const handleReset = useCallback(async () => {
    await cleanupSession();
    setSourceDoc(null);
    setPageItems([]);
    setHistory([]);
    setSelectedFirstId(null);
    setPosA(1);
    setPosB(2);
    setOutputName("document_swapped");
    setLoading(false);
    setErrorMsg("");
    setStatusNotice("");
    setPreviewItemId(null);
    setExporting(false);
    setExportResult(null);
    setThumbnailVersion((v) => v + 1);
  }, [cleanupSession]);

  useEffect(() => {
    const onPageHide = () => {
      cleanupSession();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      cleanupSession();
    };
  }, [cleanupSession]);

  const handleThumbnailReady = useCallback((sourcePageNumber, url) => {
    const existing = thumbnailUrlsRef.current.get(sourcePageNumber);
    if (existing && existing !== url) {
      revokeBlobUrl(existing);
    }
    thumbnailUrlsRef.current.set(sourcePageNumber, url);
    setThumbnailVersion((v) => v + 1);
  }, []);

  const handleFileSelected = useCallback(
    async (fileList) => {
      const files = Array.from(fileList || []);
      if (files.length === 0) return;

      const file = files[0];
      setErrorMsg("");
      setStatusNotice("");
      setLoading(true);
      await cleanupSession();

      try {
        const validation = await validatePdfFile(file);
        if (!validation.valid) {
          throw new Error(validation.error);
        }

        const session = await loadPdfDocument(file);
        const docId = "swap_doc";
        docSessionRef.current = {
          id: docId,
          name: file.name,
          size: file.size,
          pageCount: session.numPages,
          file,
          pdfDocument: session.pdfDocument,
          loadingTask: session.loadingTask,
        };
        renderQueueRef.current = new PdfRenderQueue();

        const items = [];
        for (let p = 1; p <= session.numPages; p++) {
          const pdfPage = await session.pdfDocument.getPage(p);
          const vp = pdfPage.getViewport({ scale: 1 });
          items.push({
            id: `swap_p_${p}`,
            kind: "pdf",
            docId,
            docIndex: 1,
            docName: file.name,
            sourcePageNumber: p,
            width: vp.width,
            height: vp.height,
            rotation: pdfPage.rotate || 0,
          });
          try {
            pdfPage.cleanup();
          } catch {
            // Ignore per-page cleanup error
          }
        }

        const base = file.name.replace(/\.pdf$/i, "").trim() || "document";
        setSourceDoc(docSessionRef.current);
        setPageItems(items);
        setHistory([]);
        setSelectedFirstId(null);
        setPosA(1);
        setPosB(Math.min(items.length, 2));
        setOutputName(`${base}_swapped`);
        setExportResult(null);
      } catch (err) {
        await cleanupSession();
        setSourceDoc(null);
        setPageItems([]);
        setErrorMsg(err?.message || t.error.fallback);
      } finally {
        setLoading(false);
        if (inputRef.current) inputRef.current.value = "";
      }
    },
    [cleanupSession, t.error.fallback]
  );

  const performSwapIndices = useCallback(
    (indexA, indexB) => {
      if (indexA === indexB) {
        setStatusNotice(t.swap.samePageNotice);
        return;
      }
      if (indexA < 0 || indexB < 0 || indexA >= pageItems.length || indexB >= pageItems.length) {
        return;
      }
      clearExportResult();
      setHistory((prev) => [...prev.slice(-29), pageItems]);
      setPageItems((prev) => swapPagesAtIndices(prev, indexA, indexB));
      setSelectedFirstId(null);
      setStatusNotice(t.swap.lastSwapNotice(indexA + 1, indexB + 1));
    },
    [clearExportResult, pageItems, t.swap]
  );

  const handleSelectForSwap = useCallback(
    (itemId) => {
      if (!selectedFirstId) {
        setSelectedFirstId(itemId);
        return;
      }
      if (selectedFirstId === itemId) {
        setSelectedFirstId(null);
        return;
      }
      const indexA = pageItems.findIndex((p) => p.id === selectedFirstId);
      const indexB = pageItems.findIndex((p) => p.id === itemId);
      performSwapIndices(indexA, indexB);
    },
    [pageItems, performSwapIndices, selectedFirstId]
  );

  const handleDropSwapItem = useCallback(
    (targetItemId) => {
      setDragTargetId(null);
      if (!draggedItemId || draggedItemId === targetItemId) {
        setDraggedItemId(null);
        return;
      }
      const indexA = pageItems.findIndex((p) => p.id === draggedItemId);
      const indexB = pageItems.findIndex((p) => p.id === targetItemId);
      setDraggedItemId(null);
      performSwapIndices(indexA, indexB);
    },
    [draggedItemId, pageItems, performSwapIndices]
  );

  const handleQuickSwap = useCallback(
    (e) => {
      e.preventDefault();
      const idxA = Number(posA) - 1;
      const idxB = Number(posB) - 1;
      if (!Number.isInteger(idxA) || !Number.isInteger(idxB)) return;
      performSwapIndices(idxA, idxB);
    },
    [performSwapIndices, posA, posB]
  );

  const handleUndo = useCallback(() => {
    clearExportResult();
    setSelectedFirstId(null);
    setHistory((prevHist) => {
      if (prevHist.length === 0) return prevHist;
      const last = prevHist[prevHist.length - 1];
      setPageItems(last);
      return prevHist.slice(0, -1);
    });
    setStatusNotice("");
  }, [clearExportResult]);

  const handleResetOrder = useCallback(() => {
    if (history.length === 0) return;
    clearExportResult();
    setSelectedFirstId(null);
    setHistory((prev) => [...prev.slice(-29), pageItems]);
    setPageItems((prev) => [...prev].sort((a, b) => a.sourcePageNumber - b.sourcePageNumber));
    setStatusNotice("");
  }, [clearExportResult, history.length, pageItems]);

  const handleExportSwapped = useCallback(async () => {
    if (!docSessionRef.current || pageItems.length === 0 || exporting) return;
    clearExportResult();
    setErrorMsg("");
    setExporting(true);

    try {
      const sourceDocsMap = new Map([[docSessionRef.current.id, docSessionRef.current]]);
      const result = await exportOrganizedPdf({
        pageItems,
        sourceDocsMap,
        outputFilename: outputName,
      });
      setExportResult(result);
      if (result.url) {
        triggerBrowserDownload(result.url, result.filename);
      }
    } catch (err) {
      setErrorMsg(err?.message || t.error.fallback);
    } finally {
      setExporting(false);
    }
  }, [clearExportResult, exporting, outputName, pageItems, t.error.fallback]);

  const selectedFirstIndex = useMemo(
    () => (selectedFirstId ? pageItems.findIndex((p) => p.id === selectedFirstId) : -1),
    [pageItems, selectedFirstId]
  );
  const selectedFirstItem = selectedFirstIndex >= 0 ? pageItems[selectedFirstIndex] : null;

  const thumbnailMapSnapshot = useMemo(() => {
    void thumbnailVersion;
    return new Map(thumbnailUrlsRef.current);
  }, [thumbnailVersion]);

  const hasChangedPositions = useMemo(
    () => pageItems.some((p, idx) => p.sourcePageNumber !== idx + 1),
    [pageItems]
  );

  return (
    <div className="space-y-5">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => handleFileSelected(e.target.files)}
      />

      {!sourceDoc && (
        <>
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-surface/90 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-sm backdrop-blur">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{t.swap.badge}</span>
            </div>
            <h1 className="mt-6 text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem] lg:leading-[1.12]">
              {t.swap.title}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t.swap.subtitle}
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-3xl">
            <div className="rounded-3xl border border-border/80 bg-surface p-2 shadow-elevated">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingDropzone(true);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setDraggingDropzone(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDraggingDropzone(false);
                  handleFileSelected(e.dataTransfer.files);
                }}
                className={cn(
                  "group relative flex flex-col items-center rounded-2xl border-2 border-dashed px-5 py-10 text-center transition-all duration-200 sm:px-8 sm:py-14",
                  draggingDropzone
                    ? "border-primary bg-primary/[0.04]"
                    : "border-border bg-surface-subtle/40 hover:border-primary/50 hover:bg-surface-subtle/70"
                )}
              >
                <div className="relative flex h-16 w-16 items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rotate-6 rounded-2xl border border-primary/20 bg-primary/10 transition-transform duration-200 group-hover:rotate-12"
                  />
                  <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-border/80 bg-surface text-primary shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5">
                    {loading ? (
                      <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                    ) : (
                      <ArrowLeftRight className="h-7 w-7" aria-hidden="true" />
                    )}
                  </span>
                </div>

                <h2 className="mt-5 text-xl font-bold tracking-tight sm:text-2xl">{t.swap.dropTitle}</h2>
                <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{t.swap.dropSubtitle}</p>

                <Button
                  size="lg"
                  className="mt-6 w-full sm:w-auto"
                  onClick={() => inputRef.current?.click()}
                  disabled={loading}
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>{loading ? t.swap.checking : t.swap.browse}</span>
                </Button>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface px-3 py-1">
                    <HardDrive className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {t.uploader.featureLimit}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface px-3 py-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    {t.uploader.featurePrivate}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface px-3 py-1">
                    <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {t.uploader.featureLossless}
                  </span>
                </div>

                <p className="mt-4 text-xs text-muted-foreground">{t.swap.hint}</p>
              </div>
            </div>
          </div>
        </>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mx-auto flex max-w-3xl items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg("")} aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {sourceDoc && (
        <div className="space-y-4">
          {/* Header & Quick 2-Page Swap Dock */}
          <div className="rounded-2xl border border-border/80 bg-surface p-4 shadow-soft sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-bold tracking-tight sm:text-lg" title={sourceDoc.name}>
                    {sourceDoc.name}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t.swap.totalPages(pageItems.length)} · {formatFileSize(sourceDoc.size)} ·{" "}
                    {t.swap.swapsCount(history.length)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleUndo} disabled={history.length === 0}>
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.swap.undoBtn}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetOrder}
                  disabled={!hasChangedPositions}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.swap.resetOrderBtn}</span>
                </Button>
                <Button variant="bw" size="sm" onClick={handleReset}>
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.swap.chooseAnotherBtn}</span>
                </Button>
              </div>
            </div>

            {/* Direct Position A <-> Position B Form */}
            <form
              onSubmit={handleQuickSwap}
              className="mt-4 flex flex-col gap-3 rounded-xl border border-border/80 bg-surface-subtle/60 p-3.5 sm:flex-row sm:items-end"
            >
              <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
                <label className="block text-xs">
                  <span className="mb-1 block font-medium text-muted-foreground">{t.swap.posALabel}</span>
                  <select
                    value={posA}
                    onChange={(e) => setPosA(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border bg-surface px-3 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {pageItems.map((p, idx) => (
                      <option key={p.id} value={idx + 1}>
                        #{idx + 1} ({t.swap.origBadge(p.sourcePageNumber)})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-center justify-center pb-2 text-primary">
                  <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                </div>

                <label className="block text-xs">
                  <span className="mb-1 block font-medium text-muted-foreground">{t.swap.posBLabel}</span>
                  <select
                    value={posB}
                    onChange={(e) => setPosB(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border bg-surface px-3 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {pageItems.map((p, idx) => (
                      <option key={p.id} value={idx + 1}>
                        #{idx + 1} ({t.swap.origBadge(p.sourcePageNumber)})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={pageItems.length < 2 || Number(posA) === Number(posB)}
                className="w-full shrink-0 sm:w-auto"
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                <span>{t.swap.swapNowBtn}</span>
              </Button>
            </form>

            {/* Export Bar */}
            <div className="mt-4 flex flex-col gap-2.5 border-t border-border/70 pt-4 sm:flex-row sm:items-center">
              <label className="flex flex-1 items-center gap-2 rounded-xl border bg-background px-3.5 py-2 text-xs sm:text-sm">
                <span className="shrink-0 text-muted-foreground">{t.swap.outputFilenameLabel}</span>
                <input
                  type="text"
                  value={outputName}
                  onChange={(e) => {
                    clearExportResult();
                    setOutputName(e.target.value);
                  }}
                  className="min-w-0 flex-1 bg-transparent font-medium text-foreground focus:outline-none"
                />
                <span className="shrink-0 text-xs text-muted-foreground">.pdf</span>
              </label>

              <Button
                variant="emerald"
                size="md"
                disabled={pageItems.length === 0 || exporting}
                onClick={handleExportSwapped}
                className="w-full shrink-0 sm:w-auto"
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{exporting ? t.swap.generatingBtn : t.swap.downloadBtn}</span>
              </Button>
            </div>

            {exportResult && (
              <p className="mt-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {t.swap.readyOutput(
                  exportResult.filename,
                  exportResult.pageCount,
                  formatFileSize(exportResult.size)
                )}
              </p>
            )}
          </div>

          {/* Interactive Swap Guidance / Status Banner */}
          {selectedFirstItem ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3 text-xs font-medium text-foreground sm:text-sm">
              <span>
                {t.swap.selectedBanner(selectedFirstIndex + 1, selectedFirstItem.sourcePageNumber)}
              </span>
              <Button variant="outline" size="sm" onClick={() => setSelectedFirstId(null)}>
                {t.swap.cancelSelection}
              </Button>
            </div>
          ) : statusNotice ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-200 sm:text-sm">
              <span>{statusNotice}</span>
              <button
                type="button"
                onClick={() => setStatusNotice("")}
                aria-label="Dismiss notification"
                className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-border/80 bg-surface px-4 py-3 text-xs text-muted-foreground sm:text-sm">
              {t.swap.instructionBanner}
            </div>
          )}

          {/* Grid of Swappable Pages */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {pageItems.map((item, idx) => (
              <SwapPageCard
                key={item.id}
                item={item}
                position={idx + 1}
                pdfDocument={sourceDoc.pdfDocument}
                renderQueue={renderQueueRef.current}
                thumbnailUrl={thumbnailMapSnapshot.get(item.sourcePageNumber) || null}
                onThumbnailReady={handleThumbnailReady}
                isSelectedFirst={selectedFirstId === item.id}
                hasFirstSelected={Boolean(selectedFirstId && selectedFirstId !== item.id)}
                isDragTarget={dragTargetId === item.id && draggedItemId !== item.id}
                onSelectForSwap={handleSelectForSwap}
                onPreview={setPreviewItemId}
                onDragStartItem={setDraggedItemId}
                onDragOverItem={setDragTargetId}
                onDropSwapItem={handleDropSwapItem}
              />
            ))}
          </div>
        </div>
      )}

      {previewItemId !== null && sourceDoc && (
        <SwapPreviewModal
          pageItems={pageItems}
          pdfDocument={sourceDoc.pdfDocument}
          activeItemId={previewItemId}
          onClose={() => setPreviewItemId(null)}
          onNavigate={setPreviewItemId}
        />
      )}
    </div>
  );
}
