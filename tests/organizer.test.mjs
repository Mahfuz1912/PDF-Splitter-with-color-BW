import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, StandardFonts } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

import {
  insertPagesAtIndex,
  movePageByDelta,
  removePageAtIndex,
  removePagesByDocId,
  removePagesByIds,
  reorderPageToIndex,
  replacePageAtIndex,
  swapPagesAtIndices,
} from "@/lib/pdf/organizerActions.js";
import { buildMergedFilename, exportOrganizedPdf } from "@/lib/pdf/pdfMergeExporter.js";
import { PdfExportError } from "@/lib/pdf/pdfExporter.js";
import { loadPdfDocument } from "@/lib/pdf/pdfLoader.js";

async function makeLabeledPdf(labels, size = [600, 800]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const label of labels) {
    const page = doc.addPage(size);
    page.drawText(label, { x: 50, y: size[1] - 80, size: 18, font });
  }
  return new Uint8Array(await doc.save());
}

function makeItem(id, docId, sourcePageNumber, size = [600, 800]) {
  return {
    id,
    kind: "pdf",
    docId,
    docIndex: 1,
    docName: `${docId}.pdf`,
    sourcePageNumber,
    width: size[0],
    height: size[1],
    rotation: 0,
  };
}

test("organizerActions perform immutable move, reorder, delete, insert, and replace accurately", () => {
  const initial = [
    makeItem("a1", "doc1", 1),
    makeItem("a2", "doc1", 2),
    makeItem("a3", "doc1", 3),
    makeItem("b1", "doc2", 1),
  ];

  // Reorder within same PDF: move a3 to index 0
  const reordered = reorderPageToIndex(initial, 2, 0);
  assert.deepEqual(reordered.map((p) => p.id), ["a3", "a1", "a2", "b1"]);
  // Original array untouched
  assert.deepEqual(initial.map((p) => p.id), ["a1", "a2", "a3", "b1"]);

  // Move by delta
  const movedRight = movePageByDelta(initial, 0, 1);
  assert.deepEqual(movedRight.map((p) => p.id), ["a2", "a1", "a3", "b1"]);

  // Delete single page & multi-delete
  const afterDelete = removePageAtIndex(initial, 1);
  assert.deepEqual(afterDelete.map((p) => p.id), ["a1", "a3", "b1"]);

  const afterBatchDelete = removePagesByIds(initial, new Set(["a1", "b1"]));
  assert.deepEqual(afterBatchDelete.map((p) => p.id), ["a2", "a3"]);

  // Replace page a2 with two replacement pages c1, c2 right in its place
  const replaced = replacePageAtIndex(initial, 1, [makeItem("c1", "doc3", 1), makeItem("c2", "doc3", 2)]);
  assert.deepEqual(replaced.map((p) => p.id), ["a1", "c1", "c2", "a3", "b1"]);

  // Insert pages at index 2
  const inserted = insertPagesAtIndex(initial, 2, [makeItem("c1", "doc3", 1)]);
  assert.deepEqual(inserted.map((p) => p.id), ["a1", "a2", "c1", "a3", "b1"]);

  // Remove all pages of doc1
  const onlyDoc2 = removePagesByDocId(initial, "doc1");
  assert.deepEqual(onlyDoc2.map((p) => p.id), ["b1"]);
});

test("buildMergedFilename sanitizes output name and enforces .pdf extension", () => {
  assert.equal(buildMergedFilename("Final<Report>.pdf"), "Final-Report-.pdf");
  assert.equal(buildMergedFilename("Combined_Lab"), "Combined_Lab.pdf");
});

test("exportOrganizedPdf merges 3 PDFs with delete, replace, reorder, and blank page preserving exact order", async () => {
  const doc1Bytes = await makeLabeledPdf(["DOC1_PAGE1", "DOC1_PAGE2", "DOC1_PAGE3"], [612, 792]);
  const doc2Bytes = await makeLabeledPdf(["DOC2_PAGE1", "DOC2_PAGE2"], [595, 842]);
  const doc3Bytes = await makeLabeledPdf(["DOC3_REPLACEMENT"], [600, 600]);

  const sourceDocsMap = new Map([
    ["d1", { id: "d1", name: "part1.pdf", file: doc1Bytes }],
    ["d2", { id: "d2", name: "part2.pdf", file: doc2Bytes }],
    ["d3", { id: "d3", name: "replacement.pdf", file: doc3Bytes }],
  ]);

  let items = [
    makeItem("1", "d1", 1, [612, 792]),
    makeItem("2", "d1", 2, [612, 792]),
    makeItem("3", "d1", 3, [612, 792]),
    makeItem("4", "d2", 1, [595, 842]),
    makeItem("5", "d2", 2, [595, 842]),
  ];

  // 1. Delete DOC1_PAGE2
  items = removePageAtIndex(items, 1);
  // 2. Reorder within Doc 1: swap DOC1_PAGE3 before DOC1_PAGE1
  items = reorderPageToIndex(items, 1, 0);
  // 3. Replace DOC2_PAGE1 (now at index 2) with DOC3_REPLACEMENT
  items = replacePageAtIndex(items, 2, [makeItem("6", "d3", 1, [600, 600])]);
  // 4. Insert a blank page after index 2 (at index 3)
  items = insertPagesAtIndex(items, 3, [
    { id: "blank1", kind: "blank", docId: null, docIndex: 0, docName: "Blank", sourcePageNumber: 0, width: 500, height: 700, rotation: 0 },
  ]);

  // Expected final sequence:
  // [DOC1_PAGE3, DOC1_PAGE1, DOC3_REPLACEMENT, BLANK, DOC2_PAGE2]
  const exported = await exportOrganizedPdf({
    pageItems: items,
    sourceDocsMap,
    outputFilename: "Lab_Final_Merged",
  });

  assert.equal(exported.filename, "Lab_Final_Merged.pdf");
  assert.equal(exported.pageCount, 5);

  const loaded = await loadPdfDocument(exported.bytes, { pdfjsLib });
  try {
    assert.equal(loaded.numPages, 5);
    const texts = [];
    for (let p = 1; p <= loaded.numPages; p++) {
      const page = await loaded.pdfDocument.getPage(p);
      const tc = await page.getTextContent();
      texts.push(tc.items.map((i) => i.str).join("").trim());
    }
    assert.deepEqual(texts, [
      "DOC1_PAGE3",
      "DOC1_PAGE1",
      "DOC3_REPLACEMENT",
      "",
      "DOC2_PAGE2",
    ]);
  } finally {
    await loaded.destroy();
  }

  await assert.rejects(
    () => exportOrganizedPdf({ pageItems: [], sourceDocsMap, outputFilename: "empty.pdf" }),
    (err) => err instanceof PdfExportError && err.code === "NO_PAGES"
  );
});

test("swapPagesAtIndices swaps 1 and 9 directly without shifting pages 2-8, and exports swapped PDF losslessly", async () => {
  const labels = Array.from({ length: 10 }, (_, idx) => `PAGE_${idx + 1}`);
  const pdfBytes = await makeLabeledPdf(labels, [612, 792]);
  const sourceDocsMap = new Map([["doc", { id: "doc", name: "ten-pages.pdf", file: pdfBytes }]]);

  const initial = Array.from({ length: 10 }, (_, idx) => makeItem(`p${idx + 1}`, "doc", idx + 1, [612, 792]));

  // Swap page 9 (index 8) with page 1 (index 0)
  const swapped = swapPagesAtIndices(initial, 8, 0);
  assert.deepEqual(
    swapped.map((p) => p.sourcePageNumber),
    [9, 2, 3, 4, 5, 6, 7, 8, 1, 10]
  );
  // Original untouched
  assert.equal(initial[0].sourcePageNumber, 1);

  // Out-of-bounds or identical indices leave array unchanged
  assert.equal(swapPagesAtIndices(initial, 3, 3), initial);
  assert.equal(swapPagesAtIndices(initial, -1, 2), initial);
  assert.equal(swapPagesAtIndices(initial, 2, 99), initial);

  const exported = await exportOrganizedPdf({
    pageItems: swapped,
    sourceDocsMap,
    outputFilename: "ten-pages_swapped",
  });
  assert.equal(exported.filename, "ten-pages_swapped.pdf");
  assert.equal(exported.pageCount, 10);

  const loaded = await loadPdfDocument(exported.bytes, { pdfjsLib });
  try {
    const texts = [];
    for (let p = 1; p <= loaded.numPages; p++) {
      const page = await loaded.pdfDocument.getPage(p);
      const tc = await page.getTextContent();
      texts.push(tc.items.map((i) => i.str).join("").trim());
    }
    assert.deepEqual(texts, [
      "PAGE_9",
      "PAGE_2",
      "PAGE_3",
      "PAGE_4",
      "PAGE_5",
      "PAGE_6",
      "PAGE_7",
      "PAGE_8",
      "PAGE_1",
      "PAGE_10",
    ]);
  } finally {
    await loaded.destroy();
  }
});
