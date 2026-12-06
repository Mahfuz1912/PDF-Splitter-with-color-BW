import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
export { formatFileSize } from "@/lib/utils/formatFileSize";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
