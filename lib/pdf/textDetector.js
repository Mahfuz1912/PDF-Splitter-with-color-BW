import { DEFAULT_CLASSIFICATION_CONFIG } from "@/lib/pdf/classificationConfig";
import { computeUnionGridCoverage, projectRectToViewport } from "@/lib/pdf/imageDetector";

/**
 * Analyzes PDF.js textContent items to measure character count, word count,
 * line distribution, spatial text coverage, and normalized textContentRatio.
 */
export function detectTextFromContent(textContent, viewport, config = DEFAULT_CLASSIFICATION_CONFIG) {
  const pageWidth = viewport?.width || 1;
  const pageHeight = viewport?.height || 1;
  const viewportTransform = viewport?.transform || [1, 0, 0, 1, 0, 0];

  const emptyResult = {
    charCount: 0,
    nonWhitespaceChars: 0,
    wordCount: 0,
    lineCount: 0,
    textAreaCoverage: 0,
    textDensity: 0,
    textContentRatio: 0,
    hasMeaningfulText: false,
    regions: [],
  };

  if (!textContent || !Array.isArray(textContent.items) || textContent.items.length === 0) {
    return emptyResult;
  }

  let charCount = 0;
  let nonWhitespaceChars = 0;
  let wordCount = 0;
  const lineBuckets = new Set();
  const regions = [];

  for (const item of textContent.items) {
    if (!item || typeof item.str !== "string") continue;
    const trimmed = item.str.trim();
    charCount += item.str.length;
    if (!trimmed) continue;

    const noWs = trimmed.replace(/\s+/g, "");
    nonWhitespaceChars += noWs.length;
    wordCount += trimmed.split(/\s+/).filter(Boolean).length;

    const t = Array.isArray(item.transform) && item.transform.length >= 6 ? item.transform : [12, 0, 0, 12, 0, 0];
    const tx = t[4];
    const ty = t[5];
    const fontHeight = Math.max(Math.abs(item.height || 0), Math.hypot(t[2], t[3]), Math.hypot(t[0], t[1]), 6);
    const width = Math.max(Math.abs(item.width || 0), noWs.length * fontHeight * 0.45);

    // Map text bounding box from user space to normalized viewport coordinates
    const box = projectRectToViewport(
      [tx, ty - fontHeight * 0.2, tx + width, ty + fontHeight * 0.85],
      [1, 0, 0, 1, 0, 0],
      viewportTransform,
      pageWidth,
      pageHeight
    );

    if (box) {
      regions.push(box);
      // Bucket baseline Y in ~8px bands in viewport coordinates to estimate distinct lines
      const yBucket = Math.round(((box.minY + box.maxY) * 0.5) / 8);
      lineBuckets.add(yBucket);
    }
  }

  if (nonWhitespaceChars === 0) {
    return emptyResult;
  }

  const textAreaCoverage = computeUnionGridCoverage(regions, config.coverageGridSize);
  const pageArea = Math.max(1, pageWidth * pageHeight);
  // Characters per 100,000 square points (approx 1/5th of a US Letter page)
  const textDensity = (nonWhitespaceChars / pageArea) * 100000;

  const areaScore = Math.min(1, textAreaCoverage / config.denseTextAreaTarget);
  const charScore = Math.min(1, nonWhitespaceChars / config.denseTextCharTarget);
  const lineScore = Math.min(1, lineBuckets.size / 25);

  const textContentRatio = Math.max(
    0,
    Math.min(1, 0.5 * areaScore + 0.35 * charScore + 0.15 * lineScore)
  );

  return {
    charCount,
    nonWhitespaceChars,
    wordCount,
    lineCount: lineBuckets.size,
    textAreaCoverage: Number(textAreaCoverage.toFixed(4)),
    textDensity: Number(textDensity.toFixed(2)),
    textContentRatio: Number(textContentRatio.toFixed(4)),
    hasMeaningfulText: nonWhitespaceChars >= config.meaningfulTextCharMin,
    regions: regions.map(({ normMinX, normMinY, normMaxX, normMaxY, normArea }) => ({
      normMinX,
      normMinY,
      normMaxX,
      normMaxY,
      normArea,
    })),
  };
}
