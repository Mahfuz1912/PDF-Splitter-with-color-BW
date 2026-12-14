import { cn } from "@/lib/utils";

const variants = {
  primary:
    "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:shadow",
  color:
    "bg-rose-600 text-white shadow-sm shadow-rose-600/20 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500",
  "color-outline":
    "border border-rose-500/40 bg-surface text-rose-700 hover:border-rose-500/70 hover:bg-rose-50 dark:border-rose-400/35 dark:text-rose-300 dark:hover:bg-rose-950/40",
  bw:
    "bg-slate-900 text-white shadow-sm hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white",
  emerald:
    "bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500",
  secondary: "bg-muted text-foreground hover:bg-muted/80",
  outline: "border bg-surface text-foreground hover:bg-muted/70 hover:border-foreground/20",
  ghost: "text-foreground hover:bg-muted/80",
  destructive:
    "bg-destructive text-white shadow-sm hover:opacity-90",
};

const sizes = {
  sm: "h-9 px-3 text-xs rounded-lg",
  md: "h-10 px-4 text-sm rounded-xl sm:h-11 sm:px-5",
  lg: "h-11 px-6 text-sm rounded-xl sm:h-12 sm:px-7",
  icon: "h-9 w-9 rounded-lg sm:h-10 sm:w-10",
  "icon-sm": "h-8 w-8 rounded-lg",
};

export function Button({
  type = "button",
  variant = "primary",
  size = "md",
  className,
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45",
        variants[variant] || variants.primary,
        sizes[size] || sizes.md,
        className
      )}
      {...props}
    />
  );
}
