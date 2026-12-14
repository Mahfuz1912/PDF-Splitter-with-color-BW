/**
 * Pure, immutable state operations for Mode 2 (Multi-PDF Merge & Page Organizer).
 * Each page item has shape:
 * {
 *   id: string,                // unique stable key for React & drag-drop
 *   kind: "pdf" | "blank",
 *   docId: string | null,      // source document ID (for kind === "pdf")
 *   docIndex: number,          // 1-based badge index for color-coding source PDFs
 *   docName: string,
 *   sourcePageNumber: number,  // 1-based page number inside source PDF
 *   width: number,
 *   height: number,
 *   rotation: number,
 * }
 */

export function movePageByDelta(items, index, delta) {
  if (!Array.isArray(items)) return [];
  const targetIndex = index + delta;
  if (index < 0 || index >= items.length || targetIndex < 0 || targetIndex >= items.length || delta === 0) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function reorderPageToIndex(items, fromIndex, toIndex) {
  if (!Array.isArray(items)) return [];
  if (
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function removePageAtIndex(items, index) {
  if (!Array.isArray(items) || index < 0 || index >= items.length) return items;
  return items.filter((_, i) => i !== index);
}

export function removePagesByIds(items, idSet) {
  if (!Array.isArray(items) || !idSet || idSet.size === 0) return items;
  return items.filter((item) => !idSet.has(item.id));
}

export function removePagesByDocId(items, docId) {
  if (!Array.isArray(items) || !docId) return items;
  return items.filter((item) => item.docId !== docId);
}

export function insertPagesAtIndex(items, index, newPages) {
  if (!Array.isArray(newPages) || newPages.length === 0) return items;
  const safeIndex = Math.max(0, Math.min(items.length, index));
  return [...items.slice(0, safeIndex), ...newPages, ...items.slice(safeIndex)];
}

export function replacePageAtIndex(items, index, replacementPages) {
  if (!Array.isArray(items) || index < 0 || index >= items.length) return items;
  if (!Array.isArray(replacementPages) || replacementPages.length === 0) return items;
  return [...items.slice(0, index), ...replacementPages, ...items.slice(index + 1)];
}

/**
 * Directly swaps two pages at indexA and indexB without shifting any intermediate pages.
 * Example: in a 10-page list, swapping index 8 (page 9) and index 0 (page 1)
 * places page 9 at position 1 and page 1 at position 9, leaving pages 2..8 and 10 untouched.
 */
export function swapPagesAtIndices(items, indexA, indexB) {
  if (!Array.isArray(items)) return [];
  if (
    !Number.isInteger(indexA) ||
    !Number.isInteger(indexB) ||
    indexA < 0 ||
    indexA >= items.length ||
    indexB < 0 ||
    indexB >= items.length ||
    indexA === indexB
  ) {
    return items;
  }
  const next = [...items];
  const temp = next[indexA];
  next[indexA] = next[indexB];
  next[indexB] = temp;
  return next;
}
