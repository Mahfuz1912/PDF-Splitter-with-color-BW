"use client";
import { Scissors } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Logo({ subtitle, inverted = false }) {
  return (
    <a
      href="#top"
      className="group inline-flex items-center gap-2.5 rounded-xl focus-visible:outline-none"
      aria-label="PDF Splitter home"
    >
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary via-blue-600 to-rose-600 text-white shadow-sm ring-1 ring-black/10 transition-transform duration-200 group-hover:scale-[1.04] dark:ring-white/15">
        <Scissors className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "text-[15px] font-bold tracking-tight sm:text-base",
            inverted ? "text-white" : "text-foreground"
          )}
        >
          PDF Splitter
        </span>
        {subtitle && (
          <span
            className={cn(
              "mt-0.5 text-[10px] font-medium tracking-wide",
              inverted ? "text-slate-400" : "text-muted-foreground"
            )}
          >
            {subtitle}
          </span>
        )}
      </span>
    </a>
  );
}
