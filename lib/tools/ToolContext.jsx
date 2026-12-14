"use client";
import { createContext, useCallback, useContext, useState } from "react";

export const TOOL_IDS = Object.freeze({
  SPLIT: "split",
  ORGANIZER: "organizer",
  SWAP: "swap",
});

const ToolContext = createContext({
  activeTool: TOOL_IDS.SPLIT,
  setActiveTool: () => {},
  selectTool: () => {},
});

export function ToolProvider({ children }) {
  const [activeTool, setActiveTool] = useState(TOOL_IDS.SPLIT);

  const selectTool = useCallback((toolId, scrollToTop = true) => {
    setActiveTool(toolId);
    if (scrollToTop && typeof window !== "undefined") {
      const topEl = document.getElementById("top");
      if (topEl) {
        topEl.scrollIntoView({ behavior: "smooth" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }, []);

  return (
    <ToolContext.Provider value={{ activeTool, setActiveTool, selectTool }}>
      {children}
    </ToolContext.Provider>
  );
}

export function useTool() {
  return useContext(ToolContext);
}
