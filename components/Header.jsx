"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, ChevronDown, Files, Globe, Menu, Palette, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { TOOL_IDS, useTool } from "@/lib/tools/ToolContext";
import { cn } from "@/lib/utils";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

export default function Header() {
  const { t, toggleLanguage } = useLanguage();
  const { activeTool, selectTool } = useTool();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  const tools = [
    {
      id: TOOL_IDS.SPLIT,
      icon: Palette,
      title: t.modes.splitTitle,
      hint: t.modes.splitHint,
      color: "text-rose-600 dark:text-rose-400",
    },
    {
      id: TOOL_IDS.ORGANIZER,
      icon: Files,
      title: t.modes.organizerTitle,
      hint: t.modes.organizerHint,
      color: "text-emerald-600 dark:text-emerald-400",
    },
    {
      id: TOOL_IDS.SWAP,
      icon: ArrowLeftRight,
      title: t.modes.swapTitle,
      hint: t.modes.swapHint,
      color: "text-primary",
    },
  ];

  const links = [
    { href: "#top", label: t.nav.home },
    { href: "#how-it-works", label: t.nav.howItWorks },
    { href: "#privacy", label: t.nav.privacy },
  ];

  useEffect(() => {
    function handleOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setToolsMenuOpen(false);
      }
    }
    function handleKey(e) {
      if (e.key === "Escape") setToolsMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-surface/85 backdrop-blur-xl supports-[backdrop-filter]:bg-surface/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo subtitle={t.nav.tagline} />

        <nav
          aria-label="Main"
          className="hidden items-center gap-1 rounded-full border border-border/80 bg-surface-subtle/80 p-1 md:flex"
        >
          <a
            href="#top"
            className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-foreground hover:shadow-sm"
          >
            {t.nav.home}
          </a>

          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setToolsMenuOpen((v) => !v)}
              aria-expanded={toolsMenuOpen}
              aria-haspopup="menu"
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                toolsMenuOpen
                  ? "bg-surface text-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-surface hover:text-foreground hover:shadow-sm"
              )}
            >
              <span>{t.nav.tools}</span>
              <ChevronDown
                className={cn("h-3.5 w-3.5 transition-transform", toolsMenuOpen && "rotate-180")}
                aria-hidden="true"
              />
            </button>

            {toolsMenuOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-2 w-72 rounded-2xl border border-border/80 bg-surface p-2 shadow-elevated"
              >
                {tools.map((tool) => {
                  const Icon = tool.icon;
                  const active = activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        selectTool(tool.id);
                        setToolsMenuOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                        active ? "bg-muted text-foreground" : "hover:bg-muted/60"
                      )}
                    >
                      <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-background", tool.color)}>
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-foreground">{tool.title}</span>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">{tool.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {links.slice(1).map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-foreground hover:shadow-sm"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={t.switchLangAria}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/80 bg-surface-subtle/80 px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>{t.langName}</span>
          </button>

          <ThemeToggle />

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={t.nav.menuAria}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border/80 bg-surface-subtle/80 text-foreground transition-colors hover:bg-muted md:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border/70 bg-surface px-4 py-3 md:hidden">
          <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t.nav.tools}
          </div>
          <div className="mb-3 grid gap-1.5">
            {tools.map((tool) => {
              const Icon = tool.icon;
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    selectTool(tool.id);
                    setMobileOpen(false);
                  }}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                    active ? "border-primary/40 bg-primary/10 font-semibold text-foreground" : "border-border/70 bg-surface-subtle/50 text-foreground"
                  )}
                >
                  <Icon className={cn("h-4 w-4 shrink-0", tool.color)} aria-hidden="true" />
                  <span className="truncate text-xs font-semibold">{tool.title}</span>
                </button>
              );
            })}
          </div>
          <nav aria-label="Mobile" className="flex flex-col gap-1 border-t border-border/60 pt-2">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {l.label}
              </a>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
