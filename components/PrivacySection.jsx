"use client";
import { ShieldCheck, HardDrive, CloudOff, Trash2, Cpu } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

const pointIcons = [HardDrive, CloudOff, Trash2, Cpu];

export default function PrivacySection() {
  const { t } = useLanguage();

  return (
    <section id="privacy" className="border-t">
      <div className="mx-auto grid max-w-[1150px] gap-10 px-4 py-16 sm:px-6 sm:py-20 md:grid-cols-2 md:items-center">
        <div>
          <ShieldCheck className="h-10 w-10 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <h2 className="mt-4 text-3xl font-semibold tracking-tight">{t.privacySection.title}</h2>
          <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
            {t.privacySection.notice}
          </p>
        </div>
        <ul className="grid gap-3">
          {t.privacySection.points.map((text, idx) => {
            const Icon = pointIcons[idx] || ShieldCheck;
            return (
              <li key={idx} className="flex items-center gap-3 rounded-xl border bg-surface px-4 py-3.5 shadow-sm">
                <Icon className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span className="text-sm font-medium">{text}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
