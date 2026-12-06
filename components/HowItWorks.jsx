"use client";
import { Upload, Palette, Download } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

const stepIcons = [Upload, Palette, Download];

export default function HowItWorks() {
  const { t } = useLanguage();

  return (
    <section id="how-it-works" className="border-t bg-surface">
      <div className="mx-auto max-w-[1150px] px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-xl">
          <h2 className="text-3xl font-semibold tracking-tight">{t.howItWorks.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            {t.howItWorks.subtitle}
          </p>
        </div>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {t.howItWorks.steps.map(({ num, title, text }, idx) => {
            const Icon = stepIcons[idx] || Upload;
            return (
              <li key={num} className="rounded-xl border bg-background p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border bg-surface text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                    {num}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
