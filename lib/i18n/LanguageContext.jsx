"use client";
import { createContext, useCallback, useContext, useState } from "react";
import { translations } from "@/lib/i18n/translations";

const LanguageContext = createContext({
  lang: "en",
  t: translations.en,
  toggleLanguage: () => {},
  setLang: () => {},
});

// Language choice lives in React memory only so no extra preferences are persisted.
export function LanguageProvider({ children }) {
  const [lang, setLang] = useState("en");

  const toggleLanguage = useCallback(() => {
    setLang((prev) => (prev === "en" ? "bn" : "en"));
  }, []);

  const t = translations[lang] || translations.en;

  return (
    <LanguageContext.Provider value={{ lang, t, setLang, toggleLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
