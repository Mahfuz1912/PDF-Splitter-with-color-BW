import ModeContainer from "@/components/ModeContainer";

export default function HeroSection() {
  return (
    <section id="top" className="relative overflow-hidden">
      {/* Atmospheric architectural grid + subtle ambient glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="hero-grid-bg absolute inset-0 opacity-65 [mask-image:radial-gradient(ellipse_75%_60%_at_50%_15%,#000_55%,transparent_100%)]" />
        <div className="absolute -top-28 left-1/2 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl dark:bg-primary/15" />
        <div className="absolute -top-12 right-[8%] h-56 w-56 rounded-full bg-rose-500/10 blur-3xl dark:bg-rose-500/10" />
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-16 pt-7 sm:px-6 sm:pb-24 sm:pt-11">
        <ModeContainer />
      </div>
    </section>
  );
}
