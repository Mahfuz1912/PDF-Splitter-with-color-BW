"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, RotateCcw, ShieldCheck } from "lucide-react";
import {
  ANALYSIS_YIELD_INTERVAL,
  CLASSIFICATIONS,
  FILTER_OPTIONS,
  LARGE_PAGE_COUNT_WARNING,
  WORKFLOW_STATES,
} from "@/lib/constants/appConfig";
import { loadPdfDocument } from "@/lib/pdf/pdfLoader";
import { PdfRenderQueue, samplePageRenderedColors } from "@/lib/pdf/pdfRenderer";
import { cleanupAllResources, revokeBlobUrl } from "@/lib/pdf/pdfCleanup";
import { CLASSIFICATION_PRESETS } from "@/lib/pdf/classificationConfig";
import { detectOperatorColors } from "@/lib/pdf/colorDetector";
import { detectImagesFromOperatorList } from "@/lib/pdf/imageDetector";
import { detectTextFromContent } from "@/lib/pdf/textDetector";
import { analyzePageLayout } from "@/lib/pdf/layoutAnalyzer";
import {
  classifySignals,
  summarizePageClassifications,
} from "@/lib/pdf/pageClassifier";
import { exportCustomPagesPdf, exportSplitPdfs } from "@/lib/pdf/pdfExporter";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import FileUploader from "@/components/FileUploader";
import UploadedFileCard from "@/components/UploadedFileCard";
import ProcessingProgress from "@/components/ProcessingProgress";
import AnalysisSummary from "@/components/AnalysisSummary";
import ReviewToolbar from "@/components/ReviewToolbar";
import PageGrid from "@/components/PageGrid";
import PDFPreview from "@/components/PDFPreview";
import DownloadPanel from "@/components/DownloadPanel";

function yieldToMainThread() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export default function PdfWorkspace() {
  const { t } = useLanguage();
  const [workflowState, setWorkflowState] = useState(WORKFLOW_STATES.EMPTY);
  const [file, setFile] = useState(null);
  const [fileWarning, setFileWarning] = useState(null);
  const [pages, setPages] = useState([]);
  const [analysisSeconds, setAnalysisSeconds] = useState(null);
  const [selectedPages, setSelectedPages] = useState(() => new Set());
  const [activeFilter, setActiveFilter] = useState(FILTER_OPTIONS.ALL);
  const [preset, setPreset] = useState("anyColor");
  const [previewPageNumber, setPreviewPageNumber] = useState(null);
  const [progress, setProgress] = useState({ phase: "loading", percent: null, current: 0, total: 0 });
  const [errorMessage, setErrorMessage] = useState("");
  const [canReturnToReview, setCanReturnToReview] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState(null);
  const [customExporting, setCustomExporting] = useState(false);
  const [customExportResult, setCustomExportResult] = useState(null);
  const [thumbnailVersion, setThumbnailVersion] = useState(0);

  const pdfSessionRef = useRef(null);
  const renderQueueRef = useRef(null);
  const thumbnailUrlsRef = useRef(new Map());
  const rawSignalsRef = useRef([]);
  const abortControllerRef = useRef(null);
  const exportResultRef = useRef(null);
  const customExportResultRef = useRef(null);

  useEffect(() => {
    exportResultRef.current = exportResult;
  }, [exportResult]);

  useEffect(() => {
    customExportResultRef.current = customExportResult;
  }, [customExportResult]);

  const cleanupSession = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    const session = pdfSessionRef.current;
    const queue = renderQueueRef.current;
    const currentExport = exportResultRef.current;
    const currentCustomExport = customExportResultRef.current;
    pdfSessionRef.current = null;
    renderQueueRef.current = null;
    rawSignalsRef.current = [];

    await cleanupAllResources({
      pdfSession: session,
      thumbnailUrls: thumbnailUrlsRef.current,
      exportResult: currentExport ? { ...currentExport, customPdf: currentCustomExport } : { customPdf: currentCustomExport },
      renderQueue: queue,
    });
  }, []);

  const handleReset = useCallback(async () => {
    await cleanupSession();
    setFile(null);
    setFileWarning(null);
    setPages([]);
    setAnalysisSeconds(null);
    setSelectedPages(new Set());
    setActiveFilter(FILTER_OPTIONS.ALL);
    setPreset("anyColor");
    setPreviewPageNumber(null);
    setProgress({ phase: "loading", percent: null, current: 0, total: 0 });
    setErrorMessage("");
    setCanReturnToReview(false);
    setExporting(false);
    setExportResult(null);
    setCustomExporting(false);
    setCustomExportResult(null);
    setThumbnailVersion((v) => v + 1);
    setWorkflowState(WORKFLOW_STATES.EMPTY);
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

  const handleThumbnailReady = useCallback((pageNumber, url) => {
    const existing = thumbnailUrlsRef.current.get(pageNumber);
    if (existing && existing !== url) {
      revokeBlobUrl(existing);
    }
    thumbnailUrlsRef.current.set(pageNumber, url);
    setThumbnailVersion((v) => v + 1);
  }, []);

  const processSelectedFile = useCallback(
    async (acceptedFile, validationWarning = null) => {
      await cleanupSession();

      const controller = new AbortController();
      abortControllerRef.current = controller;
      const startTime = typeof performance !== "undefined" ? performance.now() : Date.now();

      setFile(acceptedFile);
      setFileWarning(validationWarning);
      setPages([]);
      setAnalysisSeconds(null);
      setSelectedPages(new Set());
      setActiveFilter(FILTER_OPTIONS.ALL);
      setPreviewPageNumber(null);
      setExporting(false);
      setExportResult(null);
      setCustomExporting(false);
      setCustomExportResult(null);
      setErrorMessage("");
      setCanReturnToReview(false);
      setWorkflowState(WORKFLOW_STATES.LOADING_PDF);
      setProgress({ phase: "loading", percent: null, current: 0, total: 0 });

      try {
        const session = await loadPdfDocument(acceptedFile, {
          signal: controller.signal,
          onProgress: ({ loaded, total }) => {
            if (total > 0) {
              setProgress((prev) => ({
                ...prev,
                percent: Math.min(99, Math.round((loaded / total) * 100)),
              }));
            }
          },
        });

        if (controller.signal.aborted) {
          await session.destroy();
          return;
        }

        pdfSessionRef.current = session;
        renderQueueRef.current = new PdfRenderQueue();

        if (session.numPages > LARGE_PAGE_COUNT_WARNING) {
          setFileWarning((prev) => {
            const pageNote = `This document has ${session.numPages} pages. Thumbnails load lazily as you scroll to save memory.`;
            return prev ? `${prev} ${pageNote}` : pageNote;
          });
        }

        setWorkflowState(WORKFLOW_STATES.ANALYZING);
        setProgress({ phase: "analyzing", percent: 0, current: 1, total: session.numPages });

        const config = CLASSIFICATION_PRESETS[preset] || CLASSIFICATION_PRESETS.anyColor;
        const analyzedPages = [];
        const rawSignals = [];

        for (let pageNumber = 1; pageNumber <= session.numPages; pageNumber += 1) {
          if (controller.signal.aborted) {
            return;
          }

          setProgress({
            phase: "analyzing",
            percent: Math.round(((pageNumber - 1) / session.numPages) * 100),
            current: pageNumber,
            total: session.numPages,
          });

          const pdfPage = await session.pdfDocument.getPage(pageNumber);
          const viewport = pdfPage.getViewport({ scale: 1 });
          const [operatorList, textContent] = await Promise.all([
            pdfPage.getOperatorList(),
            pdfPage.getTextContent({ includeMarkedContent: false }),
          ]);

          const operatorColorSignals = detectOperatorColors(operatorList, config);
          const imageSignals = detectImagesFromOperatorList(operatorList, viewport, config);
          const textSignals = detectTextFromContent(textContent, viewport, config);
          const layoutSignals = analyzePageLayout({
            operatorList,
            viewport,
            imageSignals,
            textSignals,
            config,
          });

          const needsPixelSample =
            imageSignals.imageCount > 0 ||
            operatorColorSignals.shadingCount > 0 ||
            operatorColorSignals.formXObjectCount > 0;

          let pixelColorSignals = {
            sampled: false,
            totalPixels: 0,
            coloredPixels: 0,
            coloredPixelRatio: 0,
            maxChroma: 0,
          };

          if (needsPixelSample) {
            pixelColorSignals = await samplePageRenderedColors(pdfPage, config, {
              signal: controller.signal,
            });
          }

          const signalBundle = {
            pageNumber,
            width: viewport.width,
            height: viewport.height,
            rotation: pdfPage.rotate || 0,
            operatorColorSignals,
            pixelColorSignals,
            imageSignals,
            textSignals,
            layoutSignals,
          };

          rawSignals.push(signalBundle);
          analyzedPages.push(classifySignals({ ...signalBundle, config }));

          try {
            pdfPage.cleanup();
          } catch {
            // Ignore per-page cleanup errors
          }

          if (pageNumber % ANALYSIS_YIELD_INTERVAL === 0) {
            await yieldToMainThread();
          }
        }

        if (controller.signal.aborted) return;

        const elapsed = ((typeof performance !== "undefined" ? performance.now() : Date.now()) - startTime) / 1000;
        rawSignalsRef.current = rawSignals;
        setAnalysisSeconds(elapsed);
        setPages(analyzedPages);
        setWorkflowState(WORKFLOW_STATES.MANUAL_REVIEW);
      } catch (err) {
        if (err?.code === "CANCELLED" || err?.name === "AbortError" || controller.signal.aborted) {
          await handleReset();
          return;
        }
        await cleanupSession();
        setCanReturnToReview(false);
        setErrorMessage(err?.message || t.error.fallback);
        setWorkflowState(WORKFLOW_STATES.ERROR);
      }
    },
    [cleanupSession, handleReset, preset, t.error.fallback]
  );

  const handleCancelProcessing = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    handleReset();
  }, [handleReset]);

  const clearExistingExportUrls = useCallback(() => {
    if (exportResultRef.current) {
      revokeBlobUrl(exportResultRef.current.colorPdf?.url);
      revokeBlobUrl(exportResultRef.current.bwPdf?.url);
      setExportResult(null);
    }
  }, []);

  const handlePresetChange = useCallback(
    (nextPreset) => {
      clearExistingExportUrls();
      setPreset(nextPreset);
      const config = CLASSIFICATION_PRESETS[nextPreset] || CLASSIFICATION_PRESETS.anyColor;
      const rawSignals = rawSignalsRef.current;
      if (!rawSignals || rawSignals.length === 0) return;

      setPages((prevPages) =>
        prevPages.map((page, index) => {
          if (page.manuallyChanged) return page;
          const signals = rawSignals[index];
          if (!signals) return page;
          return classifySignals({ ...signals, config });
        })
      );
    },
    [clearExistingExportUrls]
  );

  const handleClassifyPage = useCallback(
    (pageNumber, targetClassification) => {
      clearExistingExportUrls();
      setPages((prev) =>
        prev.map((page) => {
          if (page.pageNumber !== pageNumber) return page;
          return {
            ...page,
            classification: targetClassification,
            manuallyChanged: true,
          };
        })
      );
    },
    [clearExistingExportUrls]
  );

  const handleToggleSelect = useCallback((pageNumber) => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNumber)) next.delete(pageNumber);
      else next.add(pageNumber);
      return next;
    });
  }, []);

  const summary = useMemo(() => summarizePageClassifications(pages), [pages]);

  const filteredPages = useMemo(() => {
    if (activeFilter === FILTER_OPTIONS.ALL) return pages;
    return pages.filter((p) => p.classification === activeFilter);
  }, [pages, activeFilter]);

  const handleSelectAllVisible = useCallback(() => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      for (const page of filteredPages) {
        next.add(page.pageNumber);
      }
      return next;
    });
  }, [filteredPages]);

  const handleDeselectAll = useCallback(() => {
    setSelectedPages(new Set());
  }, []);

  const handleBatchAssign = useCallback(
    (targetClassification) => {
      if (selectedPages.size === 0) return;
      clearExistingExportUrls();
      setPages((prev) =>
        prev.map((page) => {
          if (!selectedPages.has(page.pageNumber)) return page;
          return {
            ...page,
            classification: targetClassification,
            manuallyChanged: true,
          };
        })
      );
      setSelectedPages(new Set());
    },
    [selectedPages, clearExistingExportUrls]
  );

  const handleTriggerExport = useCallback(async () => {
    if (!file || pages.length === 0) return null;

    clearExistingExportUrls();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setExporting(true);

    try {
      const result = await exportSplitPdfs({
        sourceFile: file,
        originalFilename: file.name,
        pages,
        signal: controller.signal,
      });

      if (controller.signal.aborted) {
        revokeBlobUrl(result.colorPdf?.url);
        revokeBlobUrl(result.bwPdf?.url);
        return null;
      }

      setExportResult(result);
      return result;
    } catch (err) {
      if (err?.code === "CANCELLED" || controller.signal.aborted) {
        return null;
      }
      setCanReturnToReview(true);
      setErrorMessage(err?.message || t.error.fallback);
      setWorkflowState(WORKFLOW_STATES.ERROR);
      return null;
    } finally {
      setExporting(false);
    }
  }, [file, pages, clearExistingExportUrls, t.error.fallback]);

  const handleTriggerCustomExport = useCallback(
    async (pageNumbers) => {
      if (!file || pages.length === 0 || !pageNumbers?.length) return null;

      if (customExportResultRef.current?.url) {
        revokeBlobUrl(customExportResultRef.current.url);
        setCustomExportResult(null);
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setCustomExporting(true);

      try {
        const result = await exportCustomPagesPdf({
          sourceFile: file,
          originalFilename: file.name,
          pageNumbers,
          totalPages: pages.length,
          signal: controller.signal,
        });

        if (controller.signal.aborted) {
          revokeBlobUrl(result.url);
          return null;
        }

        setCustomExportResult(result);
        return result;
      } catch (err) {
        if (err?.code === "CANCELLED" || controller.signal.aborted) {
          return null;
        }
        setCanReturnToReview(true);
        setErrorMessage(err?.message || t.error.fallback);
        setWorkflowState(WORKFLOW_STATES.ERROR);
        return null;
      } finally {
        setCustomExporting(false);
      }
    },
    [file, pages.length, t.error.fallback]
  );

  const thumbnailMapSnapshot = useMemo(() => {
    void thumbnailVersion;
    return new Map(thumbnailUrlsRef.current);
  }, [thumbnailVersion]);

  const progressTitle =
    progress.phase === "analyzing" ? t.progress.analyzingTitle : t.progress.loadingTitle;
  const progressMessage =
    progress.phase === "analyzing"
      ? t.progress.analyzingPage(progress.current, progress.total)
      : t.progress.loadingMsg;

  if (workflowState === WORKFLOW_STATES.EMPTY) {
    return (
      <>
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-surface/90 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-sm backdrop-blur">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{t.hero.badge}</span>
          </div>

          <h1 className="mt-6 text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem] lg:leading-[1.12]">
            {t.hero.title}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t.hero.subtitle}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 text-xs font-medium">
            <span className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-3.5 py-1.5 text-rose-700 shadow-sm dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-300">
              <span className="h-2 w-2 rounded-full bg-rose-600 dark:bg-rose-400" aria-hidden="true" />
              {t.hero.colorPill}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-surface px-3.5 py-1.5 text-foreground shadow-sm">
              <span className="h-2 w-2 rounded-full bg-slate-800 dark:bg-slate-200" aria-hidden="true" />
              {t.hero.bwPill}
            </span>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-3xl">
          <FileUploader onFileAccepted={processSelectedFile} />
        </div>
      </>
    );
  }

  return (
    <div className="space-y-5">
      {(workflowState === WORKFLOW_STATES.LOADING_PDF ||
        workflowState === WORKFLOW_STATES.ANALYZING) && file && (
        <div className="mx-auto max-w-3xl space-y-4">
          <UploadedFileCard
            file={file}
            pageCount={pdfSessionRef.current?.numPages}
            warning={fileWarning}
            onRemove={handleReset}
          />
          <ProcessingProgress
            title={progressTitle}
            message={progressMessage}
            percent={progress.percent}
            current={progress.current}
            total={progress.total}
            onCancel={handleCancelProcessing}
          />
        </div>
      )}

      {workflowState === WORKFLOW_STATES.ERROR && (
        <div
          role="alert"
          className="mx-auto max-w-3xl rounded-xl border border-destructive/40 bg-destructive/10 p-5 sm:p-6"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-destructive">{t.error.title}</h2>
              <p className="mt-1 text-sm text-foreground">{errorMessage}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {canReturnToReview && pages.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setErrorMessage("");
                      setWorkflowState(WORKFLOW_STATES.MANUAL_REVIEW);
                    }}
                  >
                    {t.error.backToReview}
                  </Button>
                )}
                <Button variant="primary" size="sm" onClick={handleReset}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>{t.error.chooseAnother}</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {workflowState === WORKFLOW_STATES.MANUAL_REVIEW && (
        <div className="space-y-4">
          {fileWarning && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
              {fileWarning}
            </p>
          )}

          <AnalysisSummary
            filename={file?.name || "document.pdf"}
            analysisSeconds={analysisSeconds}
            summary={summary}
            preset={preset}
            onPresetChange={handlePresetChange}
            onReset={handleReset}
            exporting={exporting}
          />

          <DownloadPanel
            filename={file?.name || "document.pdf"}
            pages={pages}
            selectedPages={selectedPages}
            summary={summary}
            exportResult={exportResult}
            customExportResult={customExportResult}
            exporting={exporting}
            customExporting={customExporting}
            onTriggerExport={handleTriggerExport}
            onTriggerCustomExport={handleTriggerCustomExport}
            onPreviewPage={setPreviewPageNumber}
          />

          <ReviewToolbar
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            summary={summary}
            visibleCount={filteredPages.length}
            selectedCount={selectedPages.size}
            onSelectAllVisible={handleSelectAllVisible}
            onDeselectAll={handleDeselectAll}
            onBatchAssignColor={() => handleBatchAssign(CLASSIFICATIONS.COLOR)}
            onBatchAssignBw={() => handleBatchAssign(CLASSIFICATIONS.BW)}
          />

          <PageGrid
            pages={filteredPages}
            pdfDocument={pdfSessionRef.current?.pdfDocument || null}
            renderQueue={renderQueueRef.current}
            thumbnailUrls={thumbnailMapSnapshot}
            onThumbnailReady={handleThumbnailReady}
            selectedPages={selectedPages}
            onToggleSelect={handleToggleSelect}
            onClassify={handleClassifyPage}
            onPreview={setPreviewPageNumber}
          />
        </div>
      )}

      {previewPageNumber !== null && (
        <PDFPreview
          pdfDocument={pdfSessionRef.current?.pdfDocument || null}
          pages={pages}
          pageNumber={previewPageNumber}
          onClose={() => setPreviewPageNumber(null)}
          onNavigate={setPreviewPageNumber}
          onClassify={handleClassifyPage}
        />
      )}
    </div>
  );
}
