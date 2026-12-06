"use client";
import { FileText, X, Lock, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { formatFileSize } from "@/lib/utils";

export default function UploadedFileCard({
  file,
  pageCount,
  warning,
  onRemove,
  disabled = false,
}) {
  const { t } = useLanguage();

  return (
    <div className="rounded-xl border bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
          <FileText className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium" title={file.name}>
            {file.name}
          </p>
          <p className="text-sm text-muted-foreground">
            {formatFileSize(file.size)} · PDF
            {typeof pageCount === "number" && pageCount > 0
              ? ` · ${pageCount} ${pageCount === 1 ? t.fileCard.page : t.fileCard.pages}`
              : ""}
          </p>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={onRemove}
          disabled={disabled}
          aria-label={`${t.fileCard.removeAria} ${file.name}`}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {warning && (
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{warning}</span>
        </p>
      )}

      <p className="mt-4 flex items-center gap-2 border-t pt-3.5 text-xs text-muted-foreground sm:text-sm">
        <Lock className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <span>{t.fileCard.privacy}</span>
      </p>
    </div>
  );
}
