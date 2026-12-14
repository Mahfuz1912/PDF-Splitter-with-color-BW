"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckSquare,
  Download,
  FilePlus2,
  FileText,
  Files,
  HardDrive,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { validatePdfFile } from "@/lib/utils/fileValidation";
import { formatFileSize } from "@/lib/utils";
import { loadPdfDocument } from "@/lib/pdf/pdfLoader";
import { PdfRenderQueue } from "@/lib/pdf/pdfRenderer";
import { destroyPdfSession, revokeBlobUrl, revokeBlobUrls } from "@/lib/pdf/pdfCleanup";
import {
  insertPagesAtIndex,
  movePageByDelta,
  removePageAtIndex,
  removePagesByDocId,
  removePagesByIds,
  reorderPageToIndex,
  replacePageAtIndex,
} from "@/lib/pdf/organizerActions";
import { buildMergedFilename, exportOrganizedPdf } from "@/lib/pdf/pdfMergeExporter";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import OrganizerPageCard, { getDocBadgeStyle } from "@/components/OrganizerPageCard";
import OrganizerPreview from "@/components/OrganizerPreview";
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

export default function OrganizerWorkspace() {
  const { t } = useLanguage();
  const [sourceDocs, setSourceDocs] = useState([]); // Array of metadata objects for UI display
  const [pageItems, setPageItems] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [docFilter, setDocFilter] = useState("all");
  const [outputName, setOutputName] = useState("merged-document");
  const [loadingStatus, setLoadingStatus] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [draggingDropzone, setDraggingDropzone] = useState(false);
  const [draggedItemId, setDraggedItemId] = useState(null);
  const [dragTargetId, setDragTargetId] = useState(null);
  const [previewItemId, setPreviewItemId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState(null);
  const [thumbnailVersion, setThumbnailVersion] = useState(0);

  const mainInputRef = useRef(null);
  const targetedInputRef = useRef(null);
  const pendingActionRef = useRef(null); // { mode: "replace" | "insertAfter", targetId }
  const sourceDocsMapRef = useRef(new Map()); // docId -> { id, index, name, size, pageCount, file, pdfDocument, loadingTask }
  const renderQueueRef = useRef(null);
  const thumbnailUrlsRef = useRef(new Map());
  const exportResultRef = useRef(null);
  const nextDocIndexRef = useRef(1);
  const idCounterRef = useRef(1);

  useEffect(() => {
    exportResultRef.current = exportResult;
  }, [exportResult]);

  const makeUniqueId = useCallback((prefix) => {
    idCounterRef.current += 1;
    return `${prefix}_${Date.now()}_${idCounterRef.current}`;
  }, []);

  const clearExportResult = useCallback(() => {
    if (exportResultRef.current?.url) {
      revokeBlobUrl(exportResultRef.current.url);
    }
    setExportResult(null);
  }, []);

  const cleanupAll = useCallback(async () => {
    if (renderQueueRef.current) {
      renderQueueRef.current.clear();
      renderQueueRef.current = null;
    }
    revokeBlobUrls(thumbnailUrlsRef.current);
    if (exportResultRef.current?.url) {
      revokeBlobUrl(exportResultRef.current.url);
    }
    const sessions = Array.from(sourceDocsMapRef.current.values());
    sourceDocsMapRef.current.clear();
    await Promise.all(sessions.map((s) => destroyPdfSession(s)));
  }, []);

  useEffect(() => {
    const onPageHide = () => {
      cleanupAll();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      cleanupAll();
    };
  }, [cleanupAll]);

  const handleResetAll = useCallback(async () => {
    await cleanupAll();
    setSourceDocs([]);
    setPageItems([]);
    setHistory([]);
    setSelectedIds(new Set());
    setDocFilter("all");
    setOutputName("merged-document");
    setLoadingStatus("");
    setErrorMsg("");
    setPreviewItemId(null);
    setExporting(false);
    setExportResult(null);
    nextDocIndexRef.current = 1;
    setThumbnailVersion((v) => v + 1);
  }, [cleanupAll]);

  const pushHistorySnapshot = useCallback((prevItems) => {
    setHistory((h) => [...h.slice(-24), prevItems]);
  }, []);

  const updatePagesWithUndo = useCallback(
    (updater) => {
      clearExportResult();
      setPageItems((prev) => {
        const next = updater(prev);
        if (next !== prev) {
          pushHistorySnapshot(prev);
        }
        return next;
      });
    },
    [clearExportResult, pushHistorySnapshot]
  );

  const handleUndo = useCallback(() => {
    clearExportResult();
    setHistory((prevHist) => {
      if (prevHist.length === 0) return prevHist;
      const last = prevHist[prevHist.length - 1];
      setPageItems(last);
      return prevHist.slice(0, -1);
    });
  }, [clearExportResult]);

  const handleThumbnailReady = useCallback((cacheKey, url) => {
    const existing = thumbnailUrlsRef.current.get(cacheKey);
    if (existing && existing !== url) {
      revokeBlobUrl(existing);
    }
    thumbnailUrlsRef.current.set(cacheKey, url);
    setThumbnailVersion((v) => v + 1);
  }, []);

  const loadSingleFileToItems = useCallback(
    async (file) => {
      const validation = await validatePdfFile(file);
      if (!validation.valid) {
        throw new Error(validation.error);
      }

      const session = await loadPdfDocument(file);
      const docId = makeUniqueId("doc");
      const docIndex = nextDocIndexRef.current;
      nextDocIndexRef.current += 1;

      const docEntry = {
        id: docId,
        index: docIndex,
        name: file.name,
        size: file.size,
        pageCount: session.numPages,
        file,
        pdfDocument: session.pdfDocument,
        loadingTask: session.loadingTask,
      };
      sourceDocsMapRef.current.set(docId, docEntry);

      if (!renderQueueRef.current) {
        renderQueueRef.current = new PdfRenderQueue();
      }

      const items = [];
      for (let p = 1; p <= session.numPages; p++) {
        const pdfPage = await session.pdfDocument.getPage(p);
        const vp = pdfPage.getViewport({ scale: 1 });
        items.push({
          id: makeUniqueId("pg"),
          kind: "pdf",
          docId,
          docIndex,
          docName: file.name,
          sourcePageNumber: p,
          width: vp.width,
          height: vp.height,
          rotation: pdfPage.rotate || 0,
        });
        try {
          pdfPage.cleanup();
        } catch {
          // Ignore cleanup errors
        }
      }

      return { docEntry, items };
    },
    [makeUniqueId]
  );

  const handleAddFiles = useCallback(
    async (fileList) => {
      const files = Array.from(fileList || []);
      if (files.length === 0) return;

      setErrorMsg("");
      clearExportResult();

      const loadedDocs = [];
      const newItems = [];

      try {
        for (let i = 0; i < files.length; i++) {
          setLoadingStatus(t.organizer.loadingMultiple(i + 1, files.length, files[i].name));
          const { docEntry, items } = await loadSingleFileToItems(files[i]);
          loadedDocs.push(docEntry);
          newItems.push(...items);
        }

        setSourceDocs((prev) => {
          const next = [...prev, ...loadedDocs];
          if (prev.length === 0 && loadedDocs[0]) {
            const base = loadedDocs[0].name.replace(/\.pdf$/i, "").trim() || "document";
            setOutputName(`${base}_merged`);
          }
          return next;
        });

        setPageItems((prev) => {
          if (prev.length > 0) pushHistorySnapshot(prev);
          return [...prev, ...newItems];
        });
      } catch (err) {
        setErrorMsg(err?.message || t.error.fallback);
      } finally {
        setLoadingStatus("");
        if (mainInputRef.current) mainInputRef.current.value = "";
      }
    },
    [clearExportResult, loadSingleFileToItems, pushHistorySnapshot, t.error.fallback, t.organizer]
  );

  const handleTargetedFilePicked = useCallback(
    async (fileList) => {
      const files = Array.from(fileList || []);
      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      if (targetedInputRef.current) targetedInputRef.current.value = "";

      if (files.length === 0 || !pending) return;

      setErrorMsg("");
      clearExportResult();
      setLoadingStatus(t.organizer.insertingPdf(files[0].name));

      try {
        const { docEntry, items } = await loadSingleFileToItems(files[0]);
        if (items.length === 0) {
          throw new Error(t.organizer.cannotReplaceAllEmpty);
        }

        setSourceDocs((prev) => [...prev, docEntry]);
        updatePagesWithUndo((prev) => {
          const targetIdx = prev.findIndex((p) => p.id === pending.targetId);
          if (targetIdx === -1) return [...prev, ...items];
          if (pending.mode === "replace") {
            return replacePageAtIndex(prev, targetIdx, items);
          }
          return insertPagesAtIndex(prev, targetIdx + 1, items);
        });
      } catch (err) {
        setErrorMsg(err?.message || t.error.fallback);
      } finally {
        setLoadingStatus("");
      }
    },
    [clearExportResult, loadSingleFileToItems, t.error.fallback, t.organizer, updatePagesWithUndo]
  );

  const openTargetedPicker = useCallback((mode, targetId) => {
    pendingActionRef.current = { mode, targetId };
    targetedInputRef.current?.click();
  }, []);

  const handleInsertBlank = useCallback(
    (afterItemId = null) => {
      const refItem = afterItemId
        ? pageItems.find((p) => p.id === afterItemId)
        : pageItems[pageItems.length - 1];
      const blankItem = {
        id: makeUniqueId("blank"),
        kind: "blank",
        docId: null,
        docIndex: 0,
        docName: t.organizer.blankPageTitle,
        sourcePageNumber: 0,
        width: refItem?.width || 612,
        height: refItem?.height || 792,
        rotation: 0,
      };
      updatePagesWithUndo((prev) => {
        if (!afterItemId) return [...prev, blankItem];
        const idx = prev.findIndex((p) => p.id === afterItemId);
        return insertPagesAtIndex(prev, idx === -1 ? prev.length : idx + 1, [blankItem]);
      });
    },
    [makeUniqueId, pageItems, t.organizer.blankPageTitle, updatePagesWithUndo]
  );

  const handleDeletePage = useCallback(
    (itemId) => {
      setSelectedIds((prev) => {
        if (!prev.has(itemId)) return prev;
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
      updatePagesWithUndo((prev) => {
        const idx = prev.findIndex((p) => p.id === itemId);
        return removePageAtIndex(prev, idx);
      });
    },
    [updatePagesWithUndo]
  );

  const handleRemoveDoc = useCallback(
    (docId) => {
      if (docFilter === docId) setDocFilter("all");
      updatePagesWithUndo((prev) => removePagesByDocId(prev, docId));
    },
    [docFilter, updatePagesWithUndo]
  );

  const handleMoveByDelta = useCallback(
    (itemId, delta) => {
      updatePagesWithUndo((prev) => {
        if (docFilter === "all") {
          const idx = prev.findIndex((p) => p.id === itemId);
          return movePageByDelta(prev, idx, delta);
        }
        // When filtered to a single PDF, move within that PDF's visible sequence
        const visible = prev.filter((p) => p.docId === docFilter);
        const visIdx = visible.findIndex((p) => p.id === itemId);
        const targetVisIdx = visIdx + delta;
        if (visIdx === -1 || targetVisIdx < 0 || targetVisIdx >= visible.length) return prev;
        const fromGlobal = prev.findIndex((p) => p.id === itemId);
        const toGlobal = prev.findIndex((p) => p.id === visible[targetVisIdx].id);
        return reorderPageToIndex(prev, fromGlobal, toGlobal);
      });
    },
    [docFilter, updatePagesWithUndo]
  );

  const handleJumpToPosition = useCallback(
    (itemId, targetIndex) => {
      updatePagesWithUndo((prev) => {
        const fromIdx = prev.findIndex((p) => p.id === itemId);
        return reorderPageToIndex(prev, fromIdx, targetIndex);
      });
    },
    [updatePagesWithUndo]
  );

  const handleDropOnItem = useCallback(
    (targetItemId) => {
      setDragTargetId(null);
      if (!draggedItemId || draggedItemId === targetItemId) {
        setDraggedItemId(null);
        return;
      }
      updatePagesWithUndo((prev) => {
        const fromIdx = prev.findIndex((p) => p.id === draggedItemId);
        const toIdx = prev.findIndex((p) => p.id === targetItemId);
        return reorderPageToIndex(prev, fromIdx, toIdx);
      });
      setDraggedItemId(null);
    },
    [draggedItemId, updatePagesWithUndo]
  );

  const visiblePages = useMemo(() => {
    if (docFilter === "all") return pageItems;
    return pageItems.filter((p) => p.docId === docFilter);
  }, [docFilter, pageItems]);

  const docActivePageCounts = useMemo(() => {
    const counts = new Map();
    for (const p of pageItems) {
      if (p.docId) counts.set(p.docId, (counts.get(p.docId) || 0) + 1);
    }
    return counts;
  }, [pageItems]);

  const handleToggleSelect = useCallback((id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSelectAllVisible = useCallback(() => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const p of visiblePages) next.add(p.id);
      return next;
    });
  }, [visiblePages]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    const toRemove = new Set(selectedIds);
    setSelectedIds(new Set());
    updatePagesWithUndo((prev) => removePagesByIds(prev, toRemove));
  }, [selectedIds, updatePagesWithUndo]);

  const handleExportMerged = useCallback(async () => {
    if (pageItems.length === 0 || exporting) return;
    clearExportResult();
    setErrorMsg("");
    setExporting(true);

    try {
      const result = await exportOrganizedPdf({
        pageItems,
        sourceDocsMap: sourceDocsMapRef.current,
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

  const thumbnailMapSnapshot = useMemo(() => {
    void thumbnailVersion;
    return new Map(thumbnailUrlsRef.current);
  }, [thumbnailVersion]);

  const hasLoadedDocs = sourceDocs.length > 0;

  return (
    <div className="space-y-5">
      {/* Hidden inputs for multi-upload and targeted insert/replace */}
      <input
        ref={mainInputRef}
        type="file"
        multiple
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => handleAddFiles(e.target.files)}
      />
      <input
        ref={targetedInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => handleTargetedFilePicked(e.target.files)}
      />

      {!hasLoadedDocs && (
        <>
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-surface/90 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-sm backdrop-blur">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{t.organizer.badge}</span>
            </div>
            <h1 className="mt-6 text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem] lg:leading-[1.12]">
              {t.organizer.title}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t.organizer.subtitle}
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
                  handleAddFiles(e.dataTransfer.files);
                }}
                className={cn(
                  "group relative flex flex-col items-center rounded-2xl border-2 border-dashed px-5 py-10 text-center transition-all duration-200 sm:px-8 sm:py-14",
                  draggingDropzone
                    ? "border-emerald-500 bg-emerald-500/[0.04]"
                    : "border-border bg-surface-subtle/40 hover:border-primary/50 hover:bg-surface-subtle/70"
                )}
              >
                <div className="relative flex h-16 w-16 items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 -rotate-6 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 transition-transform duration-200 group-hover:-rotate-12"
                  />
                  <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-border/80 bg-surface text-emerald-600 shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5 dark:text-emerald-400">
                    {loadingStatus ? (
                      <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                    ) : (
                      <Files className="h-7 w-7" aria-hidden="true" />
                    )}
                  </span>
                </div>

                <h2 className="mt-5 text-xl font-bold tracking-tight sm:text-2xl">{t.organizer.dropTitle}</h2>
                <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{t.organizer.dropSubtitle}</p>
                <Button
                  size="lg"
                  className="mt-6 w-full sm:w-auto"
                  onClick={() => mainInputRef.current?.click()}
                  disabled={Boolean(loadingStatus)}
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>{loadingStatus ? t.organizer.checkingFiles : t.organizer.browseMultiple}</span>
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
                    <Layers className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    {t.uploader.featureLossless}
                  </span>
                </div>

                <p className="mt-4 text-xs text-muted-foreground">{t.organizer.dropHint}</p>
              </div>
            </div>
          </div>
        </>
      )}

      {loadingStatus && (
        <div
          role="status"
          aria-live="polite"
          className="mx-auto flex max-w-3xl items-center gap-3 rounded-xl border bg-surface px-4 py-3 text-sm"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden="true" />
          <span className="truncate">{loadingStatus}</span>
        </div>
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

      {hasLoadedDocs && (
        <div className="space-y-4">
          {/* Loaded PDFs & Export Bar */}
          <div className="rounded-2xl border border-border/80 bg-surface p-4 shadow-soft sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-base font-semibold sm:text-lg">
                  {t.organizer.loadedFilesTitle}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    · {t.organizer.totalOutputPages(pageItems.length)}
                  </span>
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => mainInputRef.current?.click()}
                  disabled={Boolean(loadingStatus)}
                >
                  <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.organizer.addMorePdfs}</span>
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleInsertBlank(null)}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.organizer.insertBlankStart}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleUndo}
                  disabled={history.length === 0}
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.organizer.undoBtn}</span>
                </Button>
                <Button variant="bw" size="sm" onClick={handleResetAll}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.organizer.clearAll}</span>
                </Button>
              </div>
            </div>

            {/* Source PDF Pills */}
            <div className="mt-3.5 flex flex-wrap gap-2">
              {sourceDocs.map((doc) => {
                const activeCount = docActivePageCounts.get(doc.id) || 0;
                const isFiltered = docFilter === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={cn(
                      "inline-flex max-w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors",
                      getDocBadgeStyle(doc.index),
                      isFiltered && "ring-2 ring-primary/40"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setDocFilter(isFiltered ? "all" : doc.id)}
                      className="flex min-w-0 items-center gap-1.5 text-left"
                      title={doc.name}
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="font-semibold">{t.organizer.docLabel(doc.index)}:</span>
                      <span className="max-w-[160px] truncate font-medium">{doc.name}</span>
                      <span className="opacity-80 tabular-nums">
                        ({activeCount}p · {formatFileSize(doc.size)})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveDoc(doc.id)}
                      aria-label={t.organizer.removeDocAria(doc.name)}
                      className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Output Filename + Download Combined PDF */}
            <div className="mt-4 flex flex-col gap-2.5 border-t pt-4 sm:flex-row sm:items-center">
              <label className="flex flex-1 items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs sm:text-sm">
                <span className="shrink-0 text-muted-foreground">{t.organizer.outputFilenameLabel}</span>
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
                onClick={handleExportMerged}
                className="w-full shrink-0 sm:w-auto"
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {exporting ? t.organizer.generatingBtn : t.organizer.downloadMergedBtn(pageItems.length)}
                </span>
              </Button>
            </div>

            {exportResult && (
              <p className="mt-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {t.organizer.readyOutput(
                  exportResult.filename,
                  exportResult.pageCount,
                  formatFileSize(exportResult.size)
                )}
              </p>
            )}
          </div>

          {/* Filter & Batch Selection Bar */}
          <div className="flex flex-col gap-2.5 rounded-2xl border border-border/80 bg-surface p-3.5 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDocFilter("all")}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                  docFilter === "all"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:text-foreground"
                )}
              >
                {t.organizer.allDocs} ({pageItems.length})
              </button>
              {sourceDocs.map((doc) => {
                const count = docActivePageCounts.get(doc.id) || 0;
                if (count === 0) return null;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setDocFilter(doc.id)}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                      docFilter === doc.id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {t.organizer.docLabel(doc.index)} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSelectAllVisible}
                disabled={visiblePages.length === 0}
              >
                <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.organizer.selectAll(visiblePages.length)}</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedIds(new Set())}
                disabled={selectedIds.size === 0}
              >
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.organizer.deselectAll}</span>
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleDeleteSelected}
                disabled={selectedIds.size === 0}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.organizer.deleteSelected(selectedIds.size)}</span>
              </Button>
            </div>
          </div>

          {/* Organizer Page Grid */}
          {visiblePages.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-surface px-6 py-12 text-center text-sm text-muted-foreground">
              {t.organizer.emptyState}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {visiblePages.map((item, visIdx) => {
                const globalPos = pageItems.findIndex((p) => p.id === item.id) + 1;
                const srcDoc = item.kind === "pdf" ? sourceDocsMapRef.current.get(item.docId) : null;
                const thumbKey = item.kind === "pdf" ? `${item.docId}:${item.sourcePageNumber}` : null;
                return (
                  <OrganizerPageCard
                    key={item.id}
                    item={item}
                    position={globalPos}
                    totalCount={pageItems.length}
                    pdfDocument={srcDoc?.pdfDocument || null}
                    renderQueue={renderQueueRef.current}
                    thumbnailUrl={thumbKey ? thumbnailMapSnapshot.get(thumbKey) : null}
                    onThumbnailReady={handleThumbnailReady}
                    selected={selectedIds.has(item.id)}
                    onToggleSelect={handleToggleSelect}
                    onMoveLeft={(id) => handleMoveByDelta(id, -1)}
                    onMoveRight={(id) => handleMoveByDelta(id, 1)}
                    onDelete={handleDeletePage}
                    onReplaceWithPdf={(id) => openTargetedPicker("replace", id)}
                    onInsertPdfAfter={(id) => openTargetedPicker("insertAfter", id)}
                    onInsertBlankAfter={handleInsertBlank}
                    onPreview={setPreviewItemId}
                    onDragStartItem={setDraggedItemId}
                    onDragOverItem={setDragTargetId}
                    onDropOnItem={handleDropOnItem}
                    isDragTarget={dragTargetId === item.id && draggedItemId !== item.id}
                    canMoveLeft={visIdx > 0}
                    canMoveRight={visIdx < visiblePages.length - 1}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {previewItemId !== null && (
        <OrganizerPreview
          pageItems={pageItems}
          sourceDocsMap={sourceDocsMapRef.current}
          activeItemId={previewItemId}
          onClose={() => setPreviewItemId(null)}
          onNavigate={setPreviewItemId}
          onMoveByDelta={handleMoveByDelta}
          onJumpToPosition={handleJumpToPosition}
          onDelete={handleDeletePage}
          onReplaceWithPdf={(id) => openTargetedPicker("replace", id)}
          onInsertPdfAfter={(id) => openTargetedPicker("insertAfter", id)}
        />
      )}
    </div>
  );
}
