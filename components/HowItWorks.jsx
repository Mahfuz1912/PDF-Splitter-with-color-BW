"use client";
import { Upload, Palette, Download, Sparkles } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

const stepIcons = [Upload, Palette, Download];

export default function HowItWorks() {
  const { t } = useLanguage();

  return (
    <section id="how-it-works" className="border-t border-border/80 bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {t.howItWorks.badge}
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{t.howItWorks.title}</h2>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t.howItWorks.subtitle}
          </p>
        </div>

        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {t.howItWorks.steps.map(({ num, title, text }, idx) => {
            const Icon = stepIcons[idx] || Upload;
            return (
              <li
                key={num}
                className="group relative flex flex-col justify-between rounded-2xl border border-border/80 bg-background p-6 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-elevated"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-105">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-lg border border-border/80 bg-surface px-2.5 py-1 text-xs font-bold tabular-nums text-muted-foreground">
                      {num}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold tracking-tight">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
