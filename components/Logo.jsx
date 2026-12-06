import { Scissors } from "lucide-react";

export default function Logo() {
  return (
    <a href="#top" className="flex items-center gap-2.5 rounded-md font-semibold tracking-tight" aria-label="PDF Splitter home">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Scissors className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="text-base">PDF Splitter</span>
    </a>
  );
}
