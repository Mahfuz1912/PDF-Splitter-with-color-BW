import { CLASSIFICATIONS } from "@/lib/constants/appConfig";
import { mergeClassificationConfig } from "@/lib/pdf/classificationConfig";
import { detectOperatorColors } from "@/lib/pdf/colorDetector";
import { detectImagesFromOperatorList } from "@/lib/pdf/imageDetector";
import { analyzePageLayout } from "@/lib/pdf/layoutAnalyzer";
import { detectTextFromContent } from "@/lib/pdf/textDetector";

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function getConfidenceLevel(confidence, config) {
  if (confidence >= config.highConfidenceThreshold) return "high";
  if (confidence >= config.mediumConfidenceThreshold) return "medium";
  return "low";
}

/**
 * Combines operator-level color signals (colored text & vectors),
 * pixel-level color signals (embedded images, ICC profiles, shadings),
 * and structural image/text metrics into a Color Print vs. B&W Print decision.
 */
export function classifySignals({
  pageNumber = 1,
  width = 0,
  height = 0,
  rotation = 0,
  operatorColorSignals,
  pixelColorSignals,
  imageSignals,
  textSignals,
  layoutSignals,
  config: rawConfig,
}) {
  const config = mergeClassificationConfig(rawConfig);
  const opColor = operatorColorSignals || {};
  const pxColor = pixelColorSignals || {};
  const img = imageSignals || {};
  const txt = textSignals || {};
  const layout = layoutSignals || {};

  const coloredTextChars = opColor.coloredTextChars || 0;
  const coloredTextOps = opColor.coloredTextOps || 0;
  const coloredVectorOps = opColor.coloredVectorOps || 0;
  const shadingCount = opColor.shadingCount || 0;
  const coloredPixelRatio = clamp01(pxColor.coloredPixelRatio || 0);
  const maxChroma = pxColor.maxChroma || 0;
  const pixelSampled = Boolean(pxColor.sampled);

  const imageCoverage = clamp01(img.imageCoverage || 0);
  const textContentRatio = clamp01(txt.textContentRatio || 0);
  const nonWhitespaceChars = txt.nonWhitespaceChars || 0;
  const vectorCoverage = clamp01(layout.vectorCoverage || 0);

  const reasons = [];
  let classification = CLASSIFICATIONS.BW;
  let confidence = 0.9;

  const hasOperatorColoredText = coloredTextChars >= config.minColoredTextCharsForColor && coloredTextOps > 0;
  const hasOperatorColoredVector = coloredVectorOps >= config.minColoredVectorOpsForColor;

  // 1. Colored text detected at operator level -> always Color Print in default mode
  if (hasOperatorColoredText) {
    classification = CLASSIFICATIONS.COLOR;
    const strength = clamp01(coloredTextChars / 80);
    confidence = clamp01(0.88 + 0.1 * strength);
    reasons.push(`Colored text detected (${coloredTextChars} characters)`);
  }

  // 2. Colored vector graphics, chart lines, or borders detected at operator level
  if (hasOperatorColoredVector) {
    classification = CLASSIFICATIONS.COLOR;
    const vecStrength = clamp01(coloredVectorOps / 10);
    confidence = Math.max(confidence, Number((0.86 + 0.1 * vecStrength).toFixed(2)));
    reasons.push(`Colored vector graphics or borders detected (${coloredVectorOps} ops)`);
  }

  // 3. Rendered pixel color check (catches color photos, scanned color pages, gradients, annotations)
  if (pixelSampled) {
    if (coloredPixelRatio >= config.significantColoredPixelRatio) {
      classification = CLASSIFICATIONS.COLOR;
      const ratioBoost = clamp01((coloredPixelRatio - config.significantColoredPixelRatio) / 0.15);
      confidence = Math.max(hasOperatorColoredText || hasOperatorColoredVector ? confidence : 0, Number((0.9 + 0.08 * ratioBoost).toFixed(2)));
      reasons.push(`Color content in page render (${(coloredPixelRatio * 100).toFixed(2)}% colored pixels)`);
    } else if (coloredPixelRatio >= config.minColoredPixelRatioForColor) {
      classification = CLASSIFICATIONS.COLOR;
      confidence = Math.max(hasOperatorColoredText || hasOperatorColoredVector ? confidence : 0, 0.84);
      reasons.push(`Colored element detected (${(coloredPixelRatio * 100).toFixed(2)}% colored pixels)`);
    } else if (
      classification !== CLASSIFICATIONS.COLOR &&
      coloredPixelRatio >= config.borderlineColoredPixelRatio
    ) {
      classification = CLASSIFICATIONS.REVIEW;
      confidence = 0.56;
      reasons.push(
        `Faint or small color trace (${(coloredPixelRatio * 100).toFixed(3)}% pixels, max chroma ${maxChroma}) — verify Color vs. B&W`
      );
    } else if (classification !== CLASSIFICATIONS.COLOR) {
      classification = CLASSIFICATIONS.BW;
      confidence = (img.imageCount || 0) > 0 ? 0.91 : 0.95;
      reasons.push(
        (img.imageCount || 0) > 0
          ? "Grayscale / black & white images and text only"
          : "Black, white, and neutral grayscale content only"
      );
    }
  } else if (classification !== CLASSIFICATIONS.COLOR) {
    // Fallback when rendered pixel sampling was not run (e.g., headless unit/integration tests)
    if ((img.imageCount || 0) === 0 && shadingCount === 0) {
      if (coloredTextChars > 0 || coloredVectorOps > 0) {
        // Minor color below balanced/majorColor threshold
        classification = CLASSIFICATIONS.REVIEW;
        confidence = 0.6;
        reasons.push("Minor color accent below threshold — verify Color vs. B&W");
      } else {
        classification = CLASSIFICATIONS.BW;
        confidence = 0.93;
        reasons.push("Black, white, and neutral grayscale text/vectors only");
      }
    } else {
      classification = CLASSIFICATIONS.REVIEW;
      confidence = 0.55;
      reasons.push("Contains embedded image or shading without pixel sample — verify Color vs. B&W");
    }
  }

  const roundedConfidence = Number(clamp01(confidence).toFixed(2));
  const confidenceLevel = getConfidenceLevel(roundedConfidence, config);

  return {
    pageNumber,
    width: Math.round(width),
    height: Math.round(height),
    rotation,
    hasColoredText: coloredTextOps > 0,
    coloredTextChars,
    coloredVectorOps,
    coloredPixelRatio: Number(coloredPixelRatio.toFixed(5)),
    maxChroma,
    imageCoverage: Number(imageCoverage.toFixed(3)),
    textContentRatio: Number(textContentRatio.toFixed(3)),
    vectorCoverage: Number(vectorCoverage.toFixed(3)),
    charCount: nonWhitespaceChars,
    imageCount: img.imageCount || 0,
    classification,
    autoClassification: classification,
    confidence: roundedConfidence,
    confidenceLevel,
    reasons,
    manuallyChanged: false,
  };
}

/**
 * Analyzes a single PDF.js page object using operator color inspection, optional pixel color sampling,
 * and structural image/text/layout metrics.
 */
export async function analyzeAndClassifyPage(pdfPage, pageNumber, configOverrides = {}, options = {}) {
  const config = mergeClassificationConfig(configOverrides);
  const viewport = pdfPage.getViewport({ scale: 1 });

  const [operatorList, textContent] = await Promise.all([
    pdfPage.getOperatorList(),
    pdfPage.getTextContent({ includeMarkedContent: false }),
  ]);

  const operatorColorSignals = detectOperatorColors(operatorList, config);
  const imageSignals = detectImagesFromOperatorList(operatorList, viewport, config);
  const textSignals = detectTextFromContent(textContent, viewport, config);
  const layoutSignals = analyzePageLayout({
    operatorList,
    viewport,
    imageSignals,
    textSignals,
    config,
  });

  const pixelColorSignals = options.pixelColorSignals || {
    sampled: false,
    totalPixels: 0,
    coloredPixels: 0,
    coloredPixelRatio: 0,
    maxChroma: 0,
  };

  const result = classifySignals({
    pageNumber,
    width: viewport.width,
    height: viewport.height,
    rotation: pdfPage.rotate || 0,
    operatorColorSignals,
    pixelColorSignals,
    imageSignals,
    textSignals,
    layoutSignals,
    config,
  });

  try {
    pdfPage.cleanup();
  } catch {
    // Ignore cleanup errors
  }

  return result;
}

/**
 * Computes live summary counts and export readiness for Color Print vs. B&W Print splitting.
 */
export function summarizePageClassifications(pages) {
  let colorCount = 0;
  let bwCount = 0;
  let reviewCount = 0;
  let manualOverrideCount = 0;

  for (const page of pages) {
    if (page.classification === CLASSIFICATIONS.COLOR) colorCount += 1;
    else if (page.classification === CLASSIFICATIONS.BW) bwCount += 1;
    else reviewCount += 1;

    if (page.manuallyChanged) manualOverrideCount += 1;
  }

  return {
    totalPages: pages.length,
    colorCount,
    bwCount,
    reviewCount,
    manualOverrideCount,
    readyForExport: pages.length > 0 && reviewCount === 0,
  };
}
