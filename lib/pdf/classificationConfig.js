/**
 * Configurable thresholds for Color Print vs. Black & White / Normal Print classification.
 * Rejects near-black charcoal/slate ink, warm off-white paper casts, and canvas anti-aliasing noise
 * while catching genuine colored text, colored borders/charts, and color images.
 */

export const DEFAULT_CLASSIFICATION_CONFIG = Object.freeze({
  // Minimum RGB channel spread (max(R,G,B) - min(R,G,B), 0..255) to count as chromatic
  chromaTolerance: 22,
  // Minimum HSV saturation (spread / maxChannel, 0..1) so off-white cream paper or warm gray doesn't trigger
  minSaturation: 0.15,
  // Ignore near-black charcoal/rich-black ink below this brightness unless spread is strong
  minBrightnessForChroma: 62,

  // Pixel-level sample thresholds (for embedded images, shadings, Form XObjects)
  pixelChromaTolerance: 28,
  pixelMinSaturation: 0.18,
  pixelMinBrightness: 50,

  // Operator-level thresholds
  minColoredTextCharsForColor: 1,
  minColoredVectorOpsForColor: 1,

  // Pixel-level coverage thresholds (fraction of visible pixels, 0..1)
  minColoredPixelRatioForColor: 0.002,      // 0.2% colored pixels -> Color Print
  significantColoredPixelRatio: 0.01,       // 1.0% colored pixels -> high-confidence Color Print
  borderlineColoredPixelRatio: 0.0005,      // 0.05%–0.2% -> Review in balanced mode

  // Confidence interpretation bands
  highConfidenceThreshold: 0.78,
  mediumConfidenceThreshold: 0.58,

  // Structural image/text metrics
  imageCoverageHigh: 0.35,
  imageCoverageLow: 0.06,
  fullPageImageThreshold: 0.68,
  smallLogoMaxArea: 0.035,
  smallLogoMaxDimRatio: 0.22,
  minSignificantImageArea: 0.015,
  meaningfulTextCharMin: 25,
  lowTextCharLimit: 160,
  substantialTextCharMin: 180,
  denseTextCharTarget: 800,
  denseTextAreaTarget: 0.32,
  vectorCoverageSignificant: 0.25,
  coverageGridSize: 64,
});

export const CLASSIFICATION_PRESETS = Object.freeze({
  // Default: catches any genuine colored text, colored headings, colored charts, or color images
  anyColor: DEFAULT_CLASSIFICATION_CONFIG,

  // Balanced: ignores small colored links/page numbers (< 20 colored chars or < 0.4% pixels)
  balanced: Object.freeze({
    ...DEFAULT_CLASSIFICATION_CONFIG,
    chromaTolerance: 24,
    pixelChromaTolerance: 30,
    minColoredTextCharsForColor: 20,
    minColoredVectorOpsForColor: 2,
    minColoredPixelRatioForColor: 0.004,
  }),

  // Major Color Only: only pages with major color photos/charts/blocks go to Color Print
  majorColor: Object.freeze({
    ...DEFAULT_CLASSIFICATION_CONFIG,
    chromaTolerance: 28,
    pixelChromaTolerance: 32,
    minColoredTextCharsForColor: 120,
    minColoredVectorOpsForColor: 5,
    minColoredPixelRatioForColor: 0.025,
    borderlineColoredPixelRatio: 0.006,
  }),
});

export function mergeClassificationConfig(overrides = {}) {
  if (!overrides || typeof overrides !== "object") {
    return DEFAULT_CLASSIFICATION_CONFIG;
  }
  return {
    ...DEFAULT_CLASSIFICATION_CONFIG,
    ...overrides,
  };
}
