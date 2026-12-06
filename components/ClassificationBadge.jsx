"use client";
import { Palette, FileText, AlertCircle } from "lucide-react";
import { CLASSIFICATIONS } from "@/lib/constants/appConfig";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { cn } from "@/lib/utils";

const BADGE_STYLE = {
  [CLASSIFICATIONS.COLOR]: {
    icon: Palette,
    className:
      "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-300",
  },
  [CLASSIFICATIONS.BW]: {
    icon: FileText,
    className:
      "border-slate-400/40 bg-slate-500/10 text-slate-700 dark:border-slate-500/40 dark:bg-slate-400/15 dark:text-slate-200",
  },
  [CLASSIFICATIONS.REVIEW]: {
    icon: AlertCircle,
    className:
      "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300",
  },
};

export default function ClassificationBadge({ classification, className }) {
  const { t } = useLanguage();
  const cfg = BADGE_STYLE[classification] || BADGE_STYLE[CLASSIFICATIONS.REVIEW];
  const Icon = cfg.icon;
  const label = t.badge[classification] || t.badge.review;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        cfg.className,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
