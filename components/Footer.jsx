"use client";
import { Code2, FileText, Palette, ShieldCheck } from "lucide-react";
import { DEVELOPER_INFO } from "@/lib/constants/appConfig";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import Logo from "./Logo";

export default function Footer() {
  const { t } = useLanguage();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-300">
      <div className="mx-auto grid max-w-[1150px] gap-8 px-4 py-12 sm:px-6 md:grid-cols-12">
        <div className="md:col-span-5">
          <div className="text-slate-100">
            <Logo />
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
            {t.footer.description}
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-950/50 px-3 py-1 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>{t.footer.privacyBadge}</span>
          </div>
        </div>

        <div className="md:col-span-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
            {t.footer.navigationTitle}
          </h3>
          <nav aria-label="Footer" className="mt-3 flex flex-col gap-2 text-sm">
            <a href="#top" className="text-slate-400 transition-colors hover:text-white">
              {t.nav.home}
            </a>
            <a href="#how-it-works" className="text-slate-400 transition-colors hover:text-white">
              {t.nav.howItWorks}
            </a>
            <a href="#privacy" className="text-slate-400 transition-colors hover:text-white">
              {t.nav.privacy}
            </a>
          </nav>
        </div>

        <div className="md:col-span-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
            {t.footer.outputsTitle}
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm">
            <li className="flex items-start gap-2.5 text-slate-400">
              <Palette className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>
                <strong className="font-medium text-slate-200">{t.badge.color}</strong> — {t.footer.colorOutputDesc}
              </span>
            </li>
            <li className="flex items-start gap-2.5 text-slate-400">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
              <span>
                <strong className="font-medium text-slate-200">{t.badge.bw}</strong> — {t.footer.bwOutputDesc}
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/90 bg-slate-950/80">
        <div className="mx-auto flex max-w-[1150px] flex-col items-start justify-between gap-3 px-4 py-4 text-xs text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <p>{t.footer.copyright(year)}</p>
          <p className="inline-flex items-center gap-1.5 text-slate-300">
            <Code2 className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
            <span>{t.footer.developedBy}</span>
            <span className="font-semibold text-white">{DEVELOPER_INFO.name}</span>
            <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-slate-300">
              {DEVELOPER_INFO.handle}
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}
