import test from "node:test";
import assert from "node:assert/strict";

import { CLASSIFICATIONS, DEVELOPER_INFO } from "@/lib/constants/appConfig.js";
import { translations } from "@/lib/i18n/translations.js";
import { validatePdfFile, MAX_FILE_BYTES, LARGE_FILE_WARNING_BYTES } from "@/lib/utils/fileValidation.js";
import { formatFileSize } from "@/lib/utils/formatFileSize.js";
import { sanitizeFilename, getBaseFilename, buildOutputFilenames } from "@/lib/utils/filename.js";
import { parsePageRangeInput, formatPageSelectionInput } from "@/lib/utils/pageRange.js";
import { CLASSIFICATION_PRESETS } from "@/lib/pdf/classificationConfig.js";
import { PDF_OPS } from "@/lib/pdf/imageDetector.js";
import {
  isChromaticRgb,
  isChromaticCmyk,
  detectOperatorColors,
  detectColorFromRgbaPixels,
} from "@/lib/pdf/colorDetector.js";
import { classifySignals, summarizePageClassifications } from "@/lib/pdf/pageClassifier.js";
import { partitionPagesForExport, PdfExportError } from "@/lib/pdf/pdfExporter.js";
import { revokeBlobUrl, revokeBlobUrls, destroyPdfSession } from "@/lib/pdf/pdfCleanup.js";

function makeMockFile({ name = "lab-report.pdf", type = "application/pdf", content = "%PDF-1.7\n", sizeOverride } = {}) {
  const bytes = typeof content === "string" ? new TextEncoder().encode(content) : content;
  const blob = new Blob([bytes], { type });
  return {
    name,
    type,
    size: typeof sizeOverride === "number" ? sizeOverride : blob.size,
    slice: (start, end) => blob.slice(start, end),
  };
}

test("formatFileSize formats bytes, KB, MB, GB cleanly", () => {
  assert.equal(formatFileSize(0), "0 B");
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(1536), "1.5 KB");
  assert.equal(formatFileSize(2 * 1024 * 1024), "2.0 MB");
  assert.equal(formatFileSize(1.5 * 1024 ** 3), "1.50 GB");
});

test("filename utilities sanitize unsafe characters and build color/bw split names", () => {
  assert.equal(sanitizeFilename('report<script>:"/\\|?*.pdf'), "report-script-.pdf");
  assert.equal(getBaseFilename("EEE_Lab_Report.PDF"), "EEE_Lab_Report");
  assert.deepEqual(buildOutputFilenames("EEE_Lab_Report.pdf"), {
    colorPagesFilename: "EEE_Lab_Report_color-pages.pdf",
    bwPagesFilename: "EEE_Lab_Report_bw-pages.pdf",
    customPagesFilename: "EEE_Lab_Report_custom-pages.pdf",
  });
});

test("pageRange utilities parse ranges, deduplicate, reject invalid inputs, and format selections", () => {
  assert.deepEqual(parsePageRangeInput("1-3, 5, 3-4, 8", 10), {
    valid: true,
    pageNumbers: [1, 2, 3, 4, 5, 8],
    error: null,
  });

  assert.equal(parsePageRangeInput("0, 2", 10).valid, false);
  assert.equal(parsePageRangeInput("8-4", 10).valid, false);
  assert.equal(parsePageRangeInput("12", 10).valid, false);
  assert.equal(parsePageRangeInput("abc", 10).valid, false);
  assert.equal(formatPageSelectionInput([8, 1, 2, 3, 5, 9, 10]), "1-3, 5, 8-10");
});

test("validatePdfFile accepts valid PDFs and rejects invalid ones (including Word files)", async () => {
  const valid = await validatePdfFile(makeMockFile());
  assert.equal(valid.valid, true);
  assert.equal(valid.warning, null);

  const largeValid = await validatePdfFile(
    makeMockFile({ sizeOverride: LARGE_FILE_WARNING_BYTES + 1024 })
  );
  assert.equal(largeValid.valid, true);
  assert.match(largeValid.warning, /Large PDF/i);

  const docxReject = await validatePdfFile(makeMockFile({ name: "report.docx" }));
  assert.equal(docxReject.valid, false);
  assert.match(docxReject.error, /Save As.*PDF/i);

  assert.equal((await validatePdfFile(makeMockFile({ name: "photo.png" }))).valid, false);
  assert.equal((await validatePdfFile(makeMockFile({ type: "image/jpeg" }))).valid, false);
  assert.equal((await validatePdfFile(makeMockFile({ content: "", sizeOverride: 0 }))).valid, false);
  assert.equal((await validatePdfFile(makeMockFile({ sizeOverride: MAX_FILE_BYTES + 1 }))).valid, false);
  assert.equal((await validatePdfFile(makeMockFile({ content: "NOT_A_PDF" }))).valid, false);
});

test("colorDetector distinguishes chromatic RGB/CMYK from neutral gray, dark charcoal, and invisible Tr=3 text", () => {
  assert.equal(isChromaticRgb([0, 0, 0], 22), false);
  assert.equal(isChromaticRgb([128, 128, 128], 22), false);
  // Dark charcoal / slate near-black ink (#111827, #1e293b) must stay B&W
  assert.equal(isChromaticRgb([17, 24, 39], 22), false);
  assert.equal(isChromaticRgb([30, 41, 59], 22), false);
  // Warm off-white cream paper (#f6f2e0) must stay B&W
  assert.equal(isChromaticRgb([246, 242, 224], 22), false);
  // Real chromatic colors must trigger Color Print
  assert.equal(isChromaticRgb([20, 80, 220], 22), true);
  assert.equal(isChromaticRgb("#dc2626", 22), true);
  // CMYK black & Rich Black must stay B&W; CMYK magenta must trigger Color
  assert.equal(isChromaticCmyk([0, 0, 0, 0.85], 22), false);
  assert.equal(isChromaticCmyk([0.75, 0.65, 0.65, 0.9], 22), false);
  assert.equal(isChromaticCmyk([0, 0.8, 0.2, 0], 22), true);

  // Colored text + invisible OCR text (Tr=3) + neutral gray stroke
  const opList = {
    fnArray: [
      59, // setFillRGBColor
      44, // showText (colored)
      PDF_OPS.save,
      PDF_OPS.setTextRenderingMode,
      44, // showText (invisible Tr=3 -> ignored!)
      PDF_OPS.restore,
      58, // setStrokeRGBColor (neutral gray)
      20, // stroke
    ],
    argsArray: [
      new Uint8ClampedArray([20, 75, 210]),
      [[{ unicode: "A", isSpace: false }, { unicode: "B", isSpace: false }, { unicode: "C", isSpace: false }]],
      null,
      [3],
      [[{ unicode: "X", isSpace: false }]],
      null,
      new Uint8ClampedArray([90, 90, 90]),
      null,
    ],
  };

  const opResult = detectOperatorColors(opList);
  assert.equal(opResult.coloredTextOps, 1);
  assert.equal(opResult.coloredTextChars, 3);
  assert.equal(opResult.coloredVectorOps, 0);
  assert.equal(opResult.grayscaleVectorOps, 1);
  assert.equal(opResult.hasAnyOperatorColor, true);
});

test("detectColorFromRgbaPixels ignores grayscale, dark AA fringes, and warm scanned paper", () => {
  // 2x2 grayscale + warm cream scanned paper + dark near-black ink RGBA pixels
  const grayAndPaperPixels = new Uint8ClampedArray([
    0, 0, 0, 255,
    120, 120, 120, 255,
    245, 240, 220, 255,
    20, 26, 44, 255,
  ]);
  const graySample = detectColorFromRgbaPixels(grayAndPaperPixels, 2, 2);
  assert.equal(graySample.sampled, true);
  assert.equal(graySample.coloredPixels, 0);
  assert.equal(graySample.coloredPixelRatio, 0);

  // 2x2 buffer with 1 bright red pixel (25% color)
  const colorPixels = new Uint8ClampedArray([
    255, 255, 255, 255,
    220, 30, 30, 255,
    0, 0, 0, 255,
    128, 128, 128, 255,
  ]);
  const colorSample = detectColorFromRgbaPixels(colorPixels, 2, 2);
  assert.equal(colorSample.sampled, true);
  assert.equal(colorSample.coloredPixels, 1);
  assert.equal(colorSample.coloredPixelRatio, 0.25);
  assert.equal(colorSample.maxChroma, 190);
});

test("classifySignals routes colored text, color images, grayscale images, and borderline tints accurately", () => {
  // Colored text even with zero images -> Color Print
  const coloredTextPage = classifySignals({
    pageNumber: 1,
    width: 612,
    height: 792,
    operatorColorSignals: { coloredTextOps: 1, coloredTextChars: 15, coloredVectorOps: 0, shadingCount: 0 },
    pixelColorSignals: { sampled: false },
    imageSignals: { imageCount: 0, imageCoverage: 0 },
    textSignals: { nonWhitespaceChars: 600, textContentRatio: 0.7 },
    layoutSignals: { vectorCoverage: 0 },
    config: CLASSIFICATION_PRESETS.anyColor,
  });
  assert.equal(coloredTextPage.classification, CLASSIFICATIONS.COLOR);
  assert.equal(coloredTextPage.hasColoredText, true);

  // Grayscale image page sampled in browser -> B&W / Normal Print
  const bwImagePage = classifySignals({
    pageNumber: 2,
    width: 612,
    height: 792,
    operatorColorSignals: { coloredTextOps: 0, coloredTextChars: 0, coloredVectorOps: 0, shadingCount: 0 },
    pixelColorSignals: { sampled: true, totalPixels: 10000, coloredPixels: 0, coloredPixelRatio: 0, maxChroma: 4 },
    imageSignals: { imageCount: 1, imageCoverage: 0.75 },
    textSignals: { nonWhitespaceChars: 120, textContentRatio: 0.2 },
    layoutSignals: { vectorCoverage: 0 },
    config: CLASSIFICATION_PRESETS.anyColor,
  });
  assert.equal(bwImagePage.classification, CLASSIFICATIONS.BW);

  // Faint tint under balanced preset -> Review
  const faintReviewPage = classifySignals({
    pageNumber: 3,
    width: 612,
    height: 792,
    operatorColorSignals: { coloredTextOps: 0, coloredTextChars: 0, coloredVectorOps: 0, shadingCount: 0 },
    pixelColorSignals: { sampled: true, totalPixels: 10000, coloredPixels: 10, coloredPixelRatio: 0.001, maxChroma: 40 },
    imageSignals: { imageCount: 1, imageCoverage: 0.3 },
    textSignals: { nonWhitespaceChars: 400, textContentRatio: 0.5 },
    layoutSignals: { vectorCoverage: 0 },
    config: CLASSIFICATION_PRESETS.balanced,
  });
  assert.equal(faintReviewPage.classification, CLASSIFICATIONS.REVIEW);
});

test("partitionPagesForExport & summarizePageClassifications enforce resolved pages and preserve serial order", () => {
  const pages = [
    { pageNumber: 4, classification: CLASSIFICATIONS.COLOR, manuallyChanged: false },
    { pageNumber: 1, classification: CLASSIFICATIONS.BW, manuallyChanged: false },
    { pageNumber: 2, classification: CLASSIFICATIONS.REVIEW, manuallyChanged: false },
    { pageNumber: 3, classification: CLASSIFICATIONS.COLOR, manuallyChanged: false },
  ];

  const initialSummary = summarizePageClassifications(pages);
  assert.equal(initialSummary.readyForExport, false);
  assert.equal(initialSummary.reviewCount, 1);

  assert.throws(
    () => partitionPagesForExport(pages),
    (err) => err instanceof PdfExportError && err.code === "UNASSIGNED_PAGES"
  );

  // Manual override moves page 2 to Color Print
  pages[2].classification = CLASSIFICATIONS.COLOR;
  pages[2].manuallyChanged = true;

  const resolvedSummary = summarizePageClassifications(pages);
  assert.equal(resolvedSummary.readyForExport, true);
  assert.equal(resolvedSummary.manualOverrideCount, 1);

  const { colorPageIndices, bwPageIndices } = partitionPagesForExport(pages);
  assert.deepEqual(colorPageIndices, [1, 2, 3]); // pages 2, 3, 4 in ascending serial order
  assert.deepEqual(bwPageIndices, [0]);          // page 1
});

test("cleanup helpers safely revoke URLs and destroy PDF sessions", async () => {
  const revoked = [];
  const origRevoke = URL.revokeObjectURL;
  URL.revokeObjectURL = (u) => revoked.push(u);
  try {
    revokeBlobUrl("blob:http://localhost/1");
    revokeBlobUrl("https://example.com/not-blob");
    const map = new Map([[1, "blob:http://localhost/2"], [2, "blob:http://localhost/3"]]);
    revokeBlobUrls(map);
    assert.equal(map.size, 0);
    assert.deepEqual(revoked, [
      "blob:http://localhost/1",
      "blob:http://localhost/2",
      "blob:http://localhost/3",
    ]);
  } finally {
    URL.revokeObjectURL = origRevoke;
  }

  let cleaned = false;
  let destroyed = false;
  await destroyPdfSession({
    loadingTask: { destroy: async () => {} },
    pdfDocument: {
      cleanup: async () => { cleaned = true; },
      destroy: async () => { destroyed = true; },
    },
  });
  assert.equal(cleaned, true);
  assert.equal(destroyed, true);
});

test("translations provide matching English and Bangla sections and developer credit", () => {
  assert.ok(DEVELOPER_INFO.name);
  assert.deepEqual(Object.keys(translations.en).sort(), Object.keys(translations.bn).sort());
  assert.equal(translations.en.langName, "বাংলা");
  assert.equal(translations.bn.langName, "English");
});
