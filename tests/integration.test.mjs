import test from "node:test";
import assert from "node:assert/strict";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { PDFDocument } from "pdf-lib";

import { CLASSIFICATIONS } from "@/lib/constants/appConfig.js";
import { loadPdfDocument, PdfLoadError } from "@/lib/pdf/pdfLoader.js";
import { analyzeAndClassifyPage } from "@/lib/pdf/pageClassifier.js";
import { exportCustomPagesPdf, exportSplitPdfs } from "@/lib/pdf/pdfExporter.js";
import {
  createBwTextOnlyPdf,
  createColoredTextPdf,
  createLabReportMixedPagesPdf,
  createRotatedPagesPdf,
  createMultiDimensionPdf,
  createImageEmbeddedPdf,
  createLargeMultiPagePdf,
  createCorruptedPdfBytes,
  createEncryptedLikePdfBytes,
} from "./pdfFixtures.mjs";

async function classifyAllPages(pdfBytes, optionsProvider) {
  const session = await loadPdfDocument(pdfBytes, { pdfjsLib });
  const results = [];
  try {
    for (let i = 1; i <= session.numPages; i++) {
      const page = await session.pdfDocument.getPage(i);
      const extraOptions = typeof optionsProvider === "function" ? optionsProvider(i) : {};
      const classified = await analyzeAndClassifyPage(page, i, {}, extraOptions);
      results.push(classified);
    }
    return { numPages: session.numPages, pages: results };
  } finally {
    await session.destroy();
  }
}

test("1. Pure B&W / neutral grayscale PDF classifies all pages as BW and exports only B&W PDF", async () => {
  const bytes = await createBwTextOnlyPdf(3);
  const { numPages, pages } = await classifyAllPages(bytes);
  assert.equal(numPages, 3);
  for (const p of pages) {
    assert.equal(p.classification, CLASSIFICATIONS.BW);
    assert.equal(p.hasColoredText, false);
  }

  const exported = await exportSplitPdfs({
    sourceFile: bytes,
    originalFilename: "bw-notes.pdf",
    pages,
  });
  assert.equal(exported.colorPdf.pageCount, 0);
  assert.equal(exported.colorPdf.bytes, null);
  assert.equal(exported.bwPdf.pageCount, 3);
  assert.equal(exported.bwPdf.filename, "bw-notes_bw-pages.pdf");

  const loadedBw = await PDFDocument.load(exported.bwPdf.bytes);
  assert.equal(loadedBw.getPageCount(), 3);
});

test("2. Page with colored heading text + black body text routes to Color Print", async () => {
  const bytes = await createColoredTextPdf();
  const { pages } = await classifyAllPages(bytes);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].classification, CLASSIFICATIONS.COLOR);
  assert.equal(pages[0].hasColoredText, true);
  assert.ok(pages[0].coloredTextChars >= 10);

  const exported = await exportSplitPdfs({
    sourceFile: bytes,
    originalFilename: "colored-text-report.pdf",
    pages,
  });
  assert.equal(exported.colorPdf.pageCount, 1);
  assert.equal(exported.colorPdf.filename, "colored-text-report_color-pages.pdf");
  assert.equal(exported.bwPdf.pageCount, 0);
});

test("3. Multi-page Lab Report separates Color (pages 2,4) & B&W (pages 1,3,5) in exact serial order", async () => {
  const bytes = await createLabReportMixedPagesPdf();
  const { pages } = await classifyAllPages(bytes);
  assert.deepEqual(
    pages.map((p) => p.classification),
    [
      CLASSIFICATIONS.BW,
      CLASSIFICATIONS.COLOR,
      CLASSIFICATIONS.BW,
      CLASSIFICATIONS.COLOR,
      CLASSIFICATIONS.BW,
    ]
  );

  const exported = await exportSplitPdfs({
    sourceFile: bytes,
    originalFilename: "CSE_Lab_Report.pdf",
    pages,
  });
  assert.deepEqual(exported.colorPdf.pageNumbers, [2, 4]);
  assert.deepEqual(exported.bwPdf.pageNumbers, [1, 3, 5]);

  // Verify copied PDFs retain original page text untouched
  const colorDoc = await loadPdfDocument(exported.colorPdf.bytes, { pdfjsLib });
  const cPage1 = await colorDoc.pdfDocument.getPage(1);
  const cText = await cPage1.getTextContent();
  assert.match(cText.items.map((i) => i.str).join(" "), /Figure 1 Results/);
  await colorDoc.destroy();
});

test("4. Rotated pages preserve rotation and split accurately between Color and B&W", async () => {
  const bytes = await createRotatedPagesPdf();
  const { pages } = await classifyAllPages(bytes);
  assert.equal(pages[0].classification, CLASSIFICATIONS.COLOR);
  assert.equal(pages[0].rotation, 90);
  assert.equal(pages[1].classification, CLASSIFICATIONS.BW);
  assert.equal(pages[1].rotation, 180);
  assert.equal(pages[2].classification, CLASSIFICATIONS.COLOR);
  assert.equal(pages[2].rotation, 270);

  const exported = await exportSplitPdfs({
    sourceFile: bytes,
    originalFilename: "rotated.pdf",
    pages,
  });
  assert.deepEqual(exported.colorPdf.pageNumbers, [1, 3]);
  assert.deepEqual(exported.bwPdf.pageNumbers, [2]);

  const colorDoc = await PDFDocument.load(exported.colorPdf.bytes);
  assert.equal(colorDoc.getPage(0).getRotation().angle, 90);
  assert.equal(colorDoc.getPage(1).getRotation().angle, 270);

  const bwDoc = await PDFDocument.load(exported.bwPdf.bytes);
  assert.equal(bwDoc.getPage(0).getRotation().angle, 180);
});

test("5. Multiple page dimensions preserve exact page sizes in exported PDFs", async () => {
  const bytes = await createMultiDimensionPdf();
  const { pages } = await classifyAllPages(bytes);
  assert.deepEqual(
    pages.map((p) => p.classification),
    [CLASSIFICATIONS.BW, CLASSIFICATIONS.COLOR, CLASSIFICATIONS.COLOR]
  );

  const exported = await exportSplitPdfs({
    sourceFile: bytes,
    originalFilename: "multi-dim.pdf",
    pages,
  });

  const colorDoc = await PDFDocument.load(exported.colorPdf.bytes);
  assert.deepEqual(colorDoc.getPage(0).getSize(), { width: 842, height: 595 });
  assert.deepEqual(colorDoc.getPage(1).getSize(), { width: 500, height: 500 });

  const bwDoc = await PDFDocument.load(exported.bwPdf.bytes);
  assert.deepEqual(bwDoc.getPage(0).getSize(), { width: 612, height: 792 });
});

test("6. Embedded image page with pixel sample classifies Color vs Grayscale accurately", async () => {
  const bytes = await createImageEmbeddedPdf();

  // Without pixel sample (headless fallback): flags for Review
  const noPixel = await classifyAllPages(bytes);
  assert.equal(noPixel.pages[0].classification, CLASSIFICATIONS.REVIEW);

  // With pixel sample indicating color image -> Color Print
  const colorSample = await classifyAllPages(bytes, () => ({
    pixelColorSignals: { sampled: true, totalPixels: 10000, coloredPixels: 4200, coloredPixelRatio: 0.42, maxChroma: 210 },
  }));
  assert.equal(colorSample.pages[0].classification, CLASSIFICATIONS.COLOR);

  // With pixel sample indicating grayscale image -> B&W / Normal Print
  const bwSample = await classifyAllPages(bytes, () => ({
    pixelColorSignals: { sampled: true, totalPixels: 10000, coloredPixels: 0, coloredPixelRatio: 0, maxChroma: 6 },
  }));
  assert.equal(bwSample.pages[0].classification, CLASSIFICATIONS.BW);
});

test("7. Corrupted and password-protected PDFs throw explicit typed errors", async () => {
  await assert.rejects(
    () => loadPdfDocument(createCorruptedPdfBytes(), { pdfjsLib }),
    (err) => err instanceof PdfLoadError && err.code === "CORRUPTED_PDF"
  );

  await assert.rejects(
    () => loadPdfDocument(createEncryptedLikePdfBytes(), { pdfjsLib }),
    (err) => err instanceof PdfLoadError && err.code === "PASSWORD_PROTECTED"
  );
});

test("8. Large 40-page PDF preserves exact ascending page serials across both exported PDFs", async () => {
  const bytes = await createLargeMultiPagePdf(40);
  const { numPages, pages } = await classifyAllPages(bytes);
  assert.equal(numPages, 40);

  const exported = await exportSplitPdfs({
    sourceFile: bytes,
    originalFilename: "40-page-lab-report.pdf",
    pages,
  });
  assert.equal(exported.colorPdf.pageCount, 20);
  assert.equal(exported.bwPdf.pageCount, 20);
  assert.deepEqual(
    exported.colorPdf.pageNumbers,
    Array.from({ length: 20 }, (_, i) => i * 2 + 1)
  );
  assert.deepEqual(
    exported.bwPdf.pageNumbers,
    Array.from({ length: 20 }, (_, i) => (i + 1) * 2)
  );
});

test("9. Custom PDF export extracts exact selected page numbers preserving content and order", async () => {
  const bytes = await createLabReportMixedPagesPdf();
  const custom = await exportCustomPagesPdf({
    sourceFile: bytes,
    originalFilename: "CSE_Lab_Report.pdf",
    pageNumbers: [5, 2, 4],
    totalPages: 5,
  });

  assert.equal(custom.filename, "CSE_Lab_Report_custom-pages.pdf");
  assert.equal(custom.pageCount, 3);
  assert.deepEqual(custom.pageNumbers, [2, 4, 5]);

  const loaded = await PDFDocument.load(custom.bytes);
  assert.equal(loaded.getPageCount(), 3);
});
