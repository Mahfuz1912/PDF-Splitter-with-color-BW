"use client";
import { useRef, useState } from "react";
import { AlertCircle, FileText, Loader2, Upload } from "lucide-react";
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
          "flex flex-col items-center rounded-2xl border-2 border-dashed bg-surface px-6 py-12 text-center shadow-sm transition-all sm:py-16",
          dragging
            ? "border-rose-500 bg-rose-500/5"
            : "hover:border-primary/50"
        )}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl border bg-background text-primary shadow-sm">
          {checking ? (
            <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
          ) : (
            <FileText className="h-7 w-7" aria-hidden="true" />
          )}
        </span>
        <h2 className="mt-5 text-xl font-semibold">{t.uploader.title}</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">{t.uploader.subtitle}</p>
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
          className="mt-6 w-full sm:w-auto"
          onClick={() => inputRef.current?.click()}
          disabled={checking}
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>{checking ? t.uploader.checking : t.uploader.browse}</span>
        </Button>
        <p className="mt-4 text-xs text-muted-foreground">{t.uploader.hint}</p>
        <p className="mt-1.5 max-w-md text-[11px] text-muted-foreground/85">{t.uploader.wordTip}</p>
      </div>
      <div aria-live="polite">
        {error && (
          <p
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
