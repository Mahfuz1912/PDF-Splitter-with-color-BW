"use client";
import { CheckSquare, Square, Palette, FileText } from "lucide-react";
import { FILTER_OPTIONS } from "@/lib/constants/appConfig";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { cn } from "@/lib/utils";

export default function ReviewToolbar({
  activeFilter,
  onFilterChange,
  summary,
  visibleCount,
  selectedCount,
  onSelectAllVisible,
  onDeselectAll,
  onBatchAssignColor,
  onBatchAssignBw,
}) {
  const { t } = useLanguage();

  const filters = [
    {
      id: FILTER_OPTIONS.ALL,
      label: t.toolbar.all,
      count: summary.totalPages,
      activeClass: "border-primary bg-primary text-primary-foreground shadow-sm",
    },
    {
      id: FILTER_OPTIONS.COLOR,
      label: t.toolbar.color,
      count: summary.colorCount,
      activeClass: "border-rose-600 bg-rose-600 text-white shadow-sm",
    },
    {
      id: FILTER_OPTIONS.BW,
      label: t.toolbar.bw,
      count: summary.bwCount,
      activeClass:
        "border-slate-900 bg-slate-900 text-white shadow-sm dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950",
    },
    {
      id: FILTER_OPTIONS.REVIEW,
      label: t.toolbar.review,
      count: summary.reviewCount,
      activeClass: "border-amber-600 bg-amber-600 text-white shadow-sm",
    },
  ];

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-surface p-3.5 shadow-soft sm:p-4">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter pages by print type">
        {filters.map((f) => {
          const active = activeFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onFilterChange(f.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm",
                active
                  ? f.activeClass
                  : "bg-surface-subtle/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span>{f.label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none",
                  active ? "bg-white/20 text-current dark:bg-black/15" : "bg-surface text-foreground"
                )}
              >
                {f.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-2 border-t border-border/70 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onSelectAllVisible}
            disabled={visibleCount === 0}
          >
            <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.toolbar.selectVisible(visibleCount)}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onDeselectAll}
            disabled={selectedCount === 0}
          >
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.toolbar.deselectAll}</span>
          </Button>
          {selectedCount > 0 && (
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              {t.toolbar.selectedCount(selectedCount)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="color-outline"
            size="sm"
            onClick={onBatchAssignColor}
            disabled={selectedCount === 0}
          >
            <Palette className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.toolbar.assignColor}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onBatchAssignBw}
            disabled={selectedCount === 0}
          >
            <FileText className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" aria-hidden="true" />
            <span>{t.toolbar.assignBw}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
