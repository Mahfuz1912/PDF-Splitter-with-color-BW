"use client";
import { ShieldCheck, HardDrive, CloudOff, Trash2, Cpu } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

const pointIcons = [HardDrive, CloudOff, Trash2, Cpu];

export default function PrivacySection() {
  const { t } = useLanguage();

  return (
    <section id="privacy" className="relative overflow-hidden border-t border-border/80 bg-background">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {t.privacySection.badge}
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            {t.privacySection.title}
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t.privacySection.notice}
          </p>
        </div>

        <ul className="grid gap-3.5 sm:grid-cols-2 lg:col-span-7">
          {t.privacySection.points.map((text, idx) => {
            const Icon = pointIcons[idx] || ShieldCheck;
            const detail = t.privacySection.pointDetails?.[idx];
            return (
              <li
                key={idx}
                className="flex flex-col gap-2.5 rounded-2xl border border-border/80 bg-surface p-5 shadow-soft transition-colors hover:border-emerald-500/40"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-foreground">{text}</h3>
                  {detail && (
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detail}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
