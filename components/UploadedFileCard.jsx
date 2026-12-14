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
    <div className="rounded-2xl border border-border/80 bg-surface p-5 shadow-soft">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
          <FileText className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-foreground" title={file.name}>
            {file.name}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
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
        <p className="mt-3.5 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{warning}</span>
        </p>
      )}

      <p className="mt-4 flex items-center gap-2 border-t border-border/70 pt-3.5 text-xs text-muted-foreground">
        <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <span>{t.fileCard.privacy}</span>
      </p>
    </div>
  );
}
