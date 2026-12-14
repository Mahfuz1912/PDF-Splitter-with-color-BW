"use client";
import { ArrowLeftRight, ArrowUpRight, Code2, Files, Palette, ShieldCheck } from "lucide-react";
import { DEVELOPER_INFO } from "@/lib/constants/appConfig";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { TOOL_IDS, useTool } from "@/lib/tools/ToolContext";
import Logo from "./Logo";

export default function Footer() {
  const { t } = useLanguage();
  const { selectTool } = useTool();
  const year = new Date().getFullYear();

  const footerTools = [
    {
      id: TOOL_IDS.SPLIT,
      icon: Palette,
      title: t.modes.splitTitle,
      desc: t.footer.colorOutputDesc,
      badgeClass: "bg-rose-500/15 text-rose-400",
    },
    {
      id: TOOL_IDS.ORGANIZER,
      icon: Files,
      title: t.modes.organizerTitle,
      desc: t.footer.organizerOutputDesc,
      badgeClass: "bg-emerald-500/15 text-emerald-400",
    },
    {
      id: TOOL_IDS.SWAP,
      icon: ArrowLeftRight,
      title: t.modes.swapTitle,
      desc: t.footer.swapOutputDesc,
      badgeClass: "bg-blue-500/15 text-blue-400",
    },
  ];

  return (
    <footer className="relative overflow-hidden border-t border-slate-800/90 bg-slate-950 text-slate-300">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent"
      />

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-14 md:grid-cols-12">
        <div className="md:col-span-5">
          <Logo inverted subtitle={t.nav.tagline} />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            {t.footer.description}
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-950/60 px-3.5 py-1.5 text-xs font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>{t.footer.privacyBadge}</span>
          </div>
        </div>

        <div className="md:col-span-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
            {t.footer.navigationTitle}
          </h3>
          <nav aria-label="Footer" className="mt-4 flex flex-col gap-2.5 text-sm">
            {[
              { href: "#top", label: t.nav.home },
              { href: "#how-it-works", label: t.nav.howItWorks },
              { href: "#privacy", label: t.nav.privacy },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="group inline-flex items-center gap-1.5 text-slate-400 transition-colors hover:text-white"
              >
                <span>{item.label}</span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
                  aria-hidden="true"
                />
              </a>
            ))}
          </nav>
        </div>

        <div className="md:col-span-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
            {t.footer.outputsTitle}
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {footerTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <li key={tool.id}>
                  <button
                    type="button"
                    onClick={() => selectTool(tool.id)}
                    className="group flex w-full items-start gap-3 rounded-xl border border-slate-800/80 bg-slate-900/50 p-2.5 text-left text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-900"
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${tool.badgeClass}`}>
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 text-xs leading-relaxed">
                      <strong className="block font-semibold text-slate-200 group-hover:text-white">
                        {tool.title}
                      </strong>
                      {tool.desc}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/90 bg-black/25">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 py-4 text-xs text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <p>{t.footer.copyright(year)}</p>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 text-slate-300">
            <Code2 className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
            <span>{t.footer.developedBy}</span>
            <span className="font-semibold text-white">{DEVELOPER_INFO.name}</span>
            <span className="rounded-md border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[11px] font-medium text-slate-200">
              {DEVELOPER_INFO.handle}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
