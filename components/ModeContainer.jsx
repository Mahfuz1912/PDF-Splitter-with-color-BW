"use client";
import { ArrowLeftRight, Files, Palette, Wrench } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { TOOL_IDS, useTool } from "@/lib/tools/ToolContext";
import PdfWorkspace from "@/components/PdfWorkspace";
import OrganizerWorkspace from "@/components/OrganizerWorkspace";
import SwapWorkspace from "@/components/SwapWorkspace";
import { cn } from "@/lib/utils";

export default function ModeContainer() {
  const { t } = useLanguage();
  const { activeTool, setActiveTool } = useTool();

  const tools = [
    {
      id: TOOL_IDS.SPLIT,
      num: "01",
      icon: Palette,
      title: t.modes.splitTitle,
      hint: t.modes.splitHint,
      badgeActive: "bg-rose-600 text-white shadow-sm shadow-rose-600/30",
    },
    {
      id: TOOL_IDS.ORGANIZER,
      num: "02",
      icon: Files,
      title: t.modes.organizerTitle,
      hint: t.modes.organizerHint,
      badgeActive: "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30",
    },
    {
      id: TOOL_IDS.SWAP,
      num: "03",
      icon: ArrowLeftRight,
      title: t.modes.swapTitle,
      hint: t.modes.swapHint,
      badgeActive: "bg-primary text-primary-foreground shadow-sm shadow-primary/30",
    },
  ];

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-2.5 flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <Wrench className="h-3 w-3 text-primary" aria-hidden="true" />
          <span>{t.modes.toolsLabel}</span>
        </div>

        <div
          role="tablist"
          aria-label={t.modes.toolsLabel}
          className="grid grid-cols-1 gap-2 rounded-2xl border border-border/80 bg-surface/90 p-1.5 shadow-soft backdrop-blur md:grid-cols-3"
        >
          {tools.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTool(tool.id)}
                className={cn(
                  "group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-all duration-150",
                  active
                    ? "bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-950"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-[1.03]",
                    active ? tool.badgeActive : "border border-border/70 bg-background text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{tool.title}</span>
                    <span
                      className={cn(
                        "rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                        active
                          ? "bg-white/15 text-current dark:bg-black/10"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {tool.num}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "mt-0.5 block truncate text-[11px]",
                      active ? "opacity-80" : "text-muted-foreground"
                    )}
                  >
                    {tool.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTool === TOOL_IDS.SPLIT && <PdfWorkspace />}
      {activeTool === TOOL_IDS.ORGANIZER && <OrganizerWorkspace />}
      {activeTool === TOOL_IDS.SWAP && <SwapWorkspace />}
    </div>
  );
}
