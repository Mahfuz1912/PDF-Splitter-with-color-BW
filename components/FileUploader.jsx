"use client";
import { useRef, useState } from "react";
import {
  AlertCircle,
  FileText,
  HardDrive,
  Info,
  Layers,
  Loader2,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { validatePdfFile } from "@/lib/fileValidation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { cn } from "@/lib/utils";

export default function FileUploader({ onFileAccepted }) {
  const { t } = useLanguage();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    if (files.length > 1) return setError(t.uploader.oneAtATime);
    setError("");
    setChecking(true);
    const result = await validatePdfFile(files[0]);
    setChecking(false);
    if (inputRef.current) inputRef.current.value = "";
    if (!result.valid) return setError(result.error);
    onFileAccepted(files[0], result.warning || null);
  }

  return (
    <div>
      <div className="rounded-3xl border border-border/80 bg-surface p-2 shadow-elevated">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={cn(
            "group relative flex flex-col items-center rounded-2xl border-2 border-dashed px-5 py-10 text-center transition-all duration-200 sm:px-8 sm:py-14",
            dragging
              ? "border-rose-500 bg-rose-500/[0.04]"
              : "border-border bg-surface-subtle/40 hover:border-primary/50 hover:bg-surface-subtle/70"
          )}
        >
          {/* Layered floating file emblem */}
          <div className="relative flex h-16 w-16 items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute inset-0 rotate-6 rounded-2xl border border-rose-500/20 bg-rose-500/10 transition-transform duration-200 group-hover:rotate-12"
            />
            <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-border/80 bg-surface text-primary shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5">
              {checking ? (
                <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
              ) : (
                <FileText className="h-7 w-7" aria-hidden="true" />
              )}
            </span>
          </div>

          <h2 className="mt-5 text-xl font-bold tracking-tight sm:text-2xl">{t.uploader.title}</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{t.uploader.subtitle}</p>

          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            id="pdf-input"
            tabIndex={-1}
            onChange={(e) => handleFiles(e.target.files)}
          />
          <Button
            size="lg"
            className="mt-6 w-full sm:w-auto"
            onClick={() => inputRef.current?.click()}
            disabled={checking}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{checking ? t.uploader.checking : t.uploader.browse}</span>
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
              <Layers className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              {t.uploader.featureLossless}
            </span>
          </div>

          <p className="mt-4 inline-flex max-w-lg items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-3.5 py-2 text-left text-[11px] leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>{t.uploader.wordTip}</span>
          </p>
        </div>
      </div>

      <div aria-live="polite">
        {error && (
          <p
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
      </div>
    </div>
  );
}
