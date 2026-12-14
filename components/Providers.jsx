"use client";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import { ToolProvider } from "@/lib/tools/ToolContext";

export default function Providers({ children }) {
  return (
    <LanguageProvider>
      <ToolProvider>{children}</ToolProvider>
    </LanguageProvider>
  );
}
