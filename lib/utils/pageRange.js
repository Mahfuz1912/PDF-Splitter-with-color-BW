/**
 * Parses and formats custom page selections such as "1-3, 5, 8-10" against totalPages.
 */

export function parsePageRangeInput(input, totalPages) {
  if (!totalPages || totalPages < 1) {
    return { valid: false, pageNumbers: [], error: "No pages are loaded." };
  }

  const trimmed = typeof input === "string" ? input.trim() : "";
  if (!trimmed) {
    return { valid: false, pageNumbers: [], error: "" };
  }

  const parts = trimmed.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) {
    return { valid: false, pageNumbers: [], error: "" };
  }

  const selected = new Set();

  for (const part of parts) {
    const rangeMatch = part.match(/^(\d+)-(\d+)$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < 1) {
        return {
          valid: false,
          pageNumbers: [],
          error: `Invalid page number in "${part}". Pages start at 1.`,
        };
      }
      if (start > end) {
        return {
          valid: false,
          pageNumbers: [],
          error: `Invalid range "${part}": start page cannot be greater than end page.`,
        };
      }
      if (end > totalPages) {
        return {
          valid: false,
          pageNumbers: [],
          error: `Page ${end} exceeds total pages (${totalPages}).`,
        };
      }
      for (let p = start; p <= end; p++) {
        selected.add(p);
      }
      continue;
    }

    if (/^\d+$/.test(part)) {
      const pageNum = Number(part);
      if (pageNum < 1 || pageNum > totalPages) {
        return {
          valid: false,
          pageNumbers: [],
          error: `Page ${pageNum} is out of range (1–${totalPages}).`,
        };
      }
      selected.add(pageNum);
      continue;
    }

    return {
      valid: false,
      pageNumbers: [],
      error: `Invalid entry "${part}". Use numbers or ranges like 1-4, 7, 10-12.`,
    };
  }

  const pageNumbers = Array.from(selected).sort((a, b) => a - b);
  return { valid: true, pageNumbers, error: null };
}

/**
 * Formats an array of page numbers into a compact range string (e.g. [1,2,3,5,8,9] -> "1-3, 5, 8-9").
 */
export function formatPageSelectionInput(pageNumbers) {
  if (!Array.isArray(pageNumbers) || pageNumbers.length === 0) return "";
  const sorted = Array.from(new Set(pageNumbers.filter((n) => Number.isInteger(n) && n >= 1))).sort(
    (a, b) => a - b
  );
  if (sorted.length === 0) return "";

  const ranges = [];
  let start = sorted[0];
  let end = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      ranges.push(start === end ? `${start}` : `${start}-${end}`);
      start = sorted[i];
      end = sorted[i];
    }
  }
  ranges.push(start === end ? `${start}` : `${start}-${end}`);
  return ranges.join(", ");
}
