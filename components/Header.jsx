"use client";
import { Globe } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

export default function Header() {
  const { t, toggleLanguage } = useLanguage();

  const links = [
    { href: "#top", label: t.nav.home },
    { href: "#how-it-works", label: t.nav.howItWorks },
    { href: "#privacy", label: t.nav.privacy },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/95 text-slate-100 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1150px] items-center justify-between gap-3 px-4 sm:px-6">
        <Logo />

        <div className="flex items-center gap-1.5 sm:gap-2">
          <nav aria-label="Main" className="hidden items-center gap-0.5 sm:flex">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="rounded-lg px-2.5 py-1.5 text-sm text-slate-300 transition-colors hover:bg-slate-800/80 hover:text-white"
              >
                {l.label}
              </a>
            ))}
          </nav>

          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={t.switchLangAria}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-medium text-slate-100 transition-colors hover:border-slate-600 hover:bg-slate-800 sm:px-3"
          >
            <Globe className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>{t.langName}</span>
          </button>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
