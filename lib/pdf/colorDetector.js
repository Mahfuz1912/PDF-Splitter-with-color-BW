import { DEFAULT_CLASSIFICATION_CONFIG } from "@/lib/pdf/classificationConfig";
import { PDF_OPS } from "@/lib/pdf/imageDetector";

const EXTRA_COLOR_OPS = Object.freeze({
  stroke: 20,
  closeStroke: 21,
  fill: 22,
  eoFill: 23,
  fillStroke: 24,
  eoFillStroke: 25,
  closeFillStroke: 26,
  closeEOFillStroke: 27,
  showText: 44,
  showSpacedText: 45,
  nextLineShowText: 46,
  nextLineSetSpacingShowText: 47,
  setStrokeGray: 56,
  setFillGray: 57,
  setStrokeRGBColor: 58,
  setFillRGBColor: 59,
  setStrokeCMYKColor: 60,
  setFillCMYKColor: 61,
  shadingFill: 62,
});

function normalizeChannel255(val) {
  if (typeof val !== "number" || !Number.isFinite(val)) return 0;
  return val <= 1 && val >= 0 ? Math.round(val * 255) : Math.round(val);
}

function parseRgbArgs(args) {
  if (!args) return null;
  if (typeof args === "string" && /^#[0-9a-f]{6}$/i.test(args)) {
    return [
      parseInt(args.slice(1, 3), 16),
      parseInt(args.slice(3, 5), 16),
      parseInt(args.slice(5, 7), 16),
    ];
  }
  if (Array.isArray(args) && args.length === 1 && typeof args[0] === "string" && /^#[0-9a-f]{6}$/i.test(args[0])) {
    return [
      parseInt(args[0].slice(1, 3), 16),
      parseInt(args[0].slice(3, 5), 16),
      parseInt(args[0].slice(5, 7), 16),
    ];
  }
  if (args.length >= 3) {
    const isUnitFloat =
      args[0] <= 1 && args[1] <= 1 && args[2] <= 1 &&
      (args[0] !== Math.floor(args[0]) || args[1] !== Math.floor(args[1]) || args[2] !== Math.floor(args[2]));
    return [
      isUnitFloat ? Math.round(args[0] * 255) : Number(args[0]) || 0,
      isUnitFloat ? Math.round(args[1] * 255) : Number(args[1]) || 0,
      isUnitFloat ? Math.round(args[2] * 255) : Number(args[2]) || 0,
    ];
  }
  return null;
}

/**
 * Checks whether an RGB color is genuinely chromatic (not black, charcoal/rich-black,
 * neutral gray, or faint warm off-white).
 */
export function isChromaticRgb(args, chromaTolerance = 22, options = {}) {
  const rgb = parseRgbArgs(args);
  if (!rgb) return false;
  const [r, g, b] = rgb;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const spread = maxC - minC;

  if (spread <= chromaTolerance) return false;

  const minSaturation = options.minSaturation ?? 0.15;
  const minBrightness = options.minBrightnessForChroma ?? 62;
  const saturation = maxC > 0 ? spread / maxC : 0;

  // Reject near-black dark slate/charcoal text (e.g. #111827, #1e293b) unless deeply saturated
  if (maxC < minBrightness && !(spread >= 36 && saturation >= 0.45)) {
    return false;
  }

  // Reject off-white / cream paper tints with negligible saturation
  if (saturation < minSaturation) {
    return false;
  }

  return true;
}

export function isChromaticCmyk(args, chromaTolerance = 22) {
  if (!args || args.length < 4) return false;
  const c = normalizeChannel255(args[0]);
  const m = normalizeChannel255(args[1]);
  const y = normalizeChannel255(args[2]);
  const k = normalizeChannel255(args[3]);
  const spread = Math.max(c, m, y) - Math.min(c, m, y);
  // Ignore CMYK "Rich Black" (very high K with modest CMY imbalance)
  if (k >= 190 && spread < 45) return false;
  return spread > chromaTolerance;
}

function countVisibleGlyphsInTextArg(args) {
  if (!Array.isArray(args) || !Array.isArray(args[0])) return 0;
  let count = 0;
  for (const glyph of args[0]) {
    if (glyph && typeof glyph === "object" && !glyph.isSpace && glyph.unicode && glyph.unicode.trim()) {
      count += 1;
    } else if (typeof glyph === "string") {
      count += glyph.trim().length;
    }
  }
  return count;
}

/**
 * Inspects PDF.js operatorList with a graphics state stack to detect:
 * - Colored text (ignoring black, dark charcoal/rich-black, gray, and invisible Tr=3 OCR text)
 * - Colored vector strokes and fills (ignoring neutral black/white/gray)
 * - Shading fills & Form XObjects
 */
export function detectOperatorColors(operatorList, config = DEFAULT_CLASSIFICATION_CONFIG) {
  const emptyResult = {
    coloredTextOps: 0,
    coloredTextChars: 0,
    grayscaleTextChars: 0,
    coloredVectorOps: 0,
    grayscaleVectorOps: 0,
    shadingCount: 0,
    formXObjectCount: 0,
    hasAnyOperatorColor: false,
  };

  if (!operatorList || !Array.isArray(operatorList.fnArray)) {
    return emptyResult;
  }

  const tol = config.chromaTolerance ?? 22;
  const rgbOpts = {
    minSaturation: config.minSaturation ?? 0.15,
    minBrightnessForChroma: config.minBrightnessForChroma ?? 62,
  };
  const { fnArray, argsArray = [] } = operatorList;
  const stack = [];
  let state = {
    fillChromatic: false,
    strokeChromatic: false,
    textRenderingMode: 0,
  };

  let coloredTextOps = 0;
  let coloredTextChars = 0;
  let grayscaleTextChars = 0;
  let coloredVectorOps = 0;
  let grayscaleVectorOps = 0;
  let shadingCount = 0;
  let formXObjectCount = 0;

  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i];
    const args = argsArray[i];

    if (fn === PDF_OPS.save) {
      stack.push({ ...state });
    } else if (fn === PDF_OPS.restore) {
      state = stack.length > 0 ? stack.pop() : { fillChromatic: false, strokeChromatic: false, textRenderingMode: 0 };
    } else if (fn === PDF_OPS.paintFormXObjectBegin) {
      formXObjectCount += 1;
      stack.push({ ...state });
    } else if (fn === PDF_OPS.paintFormXObjectEnd) {
      state = stack.length > 0 ? stack.pop() : { fillChromatic: false, strokeChromatic: false, textRenderingMode: 0 };
    } else if (fn === EXTRA_COLOR_OPS.setFillGray) {
      state.fillChromatic = false;
    } else if (fn === EXTRA_COLOR_OPS.setStrokeGray) {
      state.strokeChromatic = false;
    } else if (fn === EXTRA_COLOR_OPS.setFillRGBColor) {
      state.fillChromatic = isChromaticRgb(args, tol, rgbOpts);
    } else if (fn === EXTRA_COLOR_OPS.setStrokeRGBColor) {
      state.strokeChromatic = isChromaticRgb(args, tol, rgbOpts);
    } else if (fn === EXTRA_COLOR_OPS.setFillCMYKColor) {
      state.fillChromatic = isChromaticCmyk(args, tol);
    } else if (fn === EXTRA_COLOR_OPS.setStrokeCMYKColor) {
      state.strokeChromatic = isChromaticCmyk(args, tol);
    } else if (fn === PDF_OPS.setTextRenderingMode && Array.isArray(args)) {
      state.textRenderingMode = Number(args[0]) || 0;
    } else if (
      fn === EXTRA_COLOR_OPS.showText ||
      fn === EXTRA_COLOR_OPS.showSpacedText ||
      fn === EXTRA_COLOR_OPS.nextLineShowText ||
      fn === EXTRA_COLOR_OPS.nextLineSetSpacingShowText
    ) {
      if (state.textRenderingMode === 3) continue;
      const chars = countVisibleGlyphsInTextArg(args);
      if (chars === 0) continue; // Do not count whitespace-only runs as colored text
      const usesFill = state.textRenderingMode === 0 || state.textRenderingMode === 2 || state.textRenderingMode === 4 || state.textRenderingMode === 6;
      const usesStroke = state.textRenderingMode === 1 || state.textRenderingMode === 2 || state.textRenderingMode === 5 || state.textRenderingMode === 6;
      const isColored = (usesFill && state.fillChromatic) || (usesStroke && state.strokeChromatic);

      if (isColored) {
        coloredTextOps += 1;
        coloredTextChars += chars;
      } else {
        grayscaleTextChars += chars;
      }
    } else if (fn === EXTRA_COLOR_OPS.fill || fn === EXTRA_COLOR_OPS.eoFill) {
      if (state.fillChromatic) coloredVectorOps += 1;
      else grayscaleVectorOps += 1;
    } else if (fn === EXTRA_COLOR_OPS.stroke || fn === EXTRA_COLOR_OPS.closeStroke) {
      if (state.strokeChromatic) coloredVectorOps += 1;
      else grayscaleVectorOps += 1;
    } else if (
      fn === EXTRA_COLOR_OPS.fillStroke ||
      fn === EXTRA_COLOR_OPS.eoFillStroke ||
      fn === EXTRA_COLOR_OPS.closeFillStroke ||
      fn === EXTRA_COLOR_OPS.closeEOFillStroke
    ) {
      if (state.fillChromatic || state.strokeChromatic) coloredVectorOps += 1;
      else grayscaleVectorOps += 1;
    } else if (fn === EXTRA_COLOR_OPS.shadingFill) {
      shadingCount += 1;
    }
  }

  return {
    coloredTextOps,
    coloredTextChars,
    grayscaleTextChars,
    coloredVectorOps,
    grayscaleVectorOps,
    shadingCount,
    formXObjectCount,
    hasAnyOperatorColor: coloredTextOps > 0 || coloredVectorOps > 0,
  };
}

/**
 * Analyzes RGBA pixel data from a rendered page sample to detect color inside
 * embedded images, shadings, ICC profiles, and patterns while ignoring warm/cool
 * scanned paper casts, dark anti-aliasing fringes, and JPEG compression noise.
 */
export function detectColorFromRgbaPixels(pixelData, width, height, config = DEFAULT_CLASSIFICATION_CONFIG) {
  if (!pixelData || !width || !height) {
    return {
      sampled: false,
      totalPixels: 0,
      coloredPixels: 0,
      coloredPixelRatio: 0,
      maxChroma: 0,
    };
  }

  const tol = config.pixelChromaTolerance ?? 28;
  const minSat = config.pixelMinSaturation ?? 0.18;
  const minBright = config.pixelMinBrightness ?? 50;
  const len = Math.min(pixelData.length, width * height * 4);
  let visiblePixels = 0;
  let coloredPixels = 0;
  let maxChroma = 0;

  for (let i = 0; i + 3 < len; i += 4) {
    const a = pixelData[i + 3];
    if (a < 16) continue;
    visiblePixels += 1;

    const r = pixelData[i];
    const g = pixelData[i + 1];
    const b = pixelData[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;

    if (chroma > tol && maxC >= minBright) {
      const saturation = chroma / maxC;
      if (saturation >= minSat) {
        coloredPixels += 1;
        if (chroma > maxChroma) {
          maxChroma = chroma;
        }
      }
    }
  }

  const coloredPixelRatio = visiblePixels > 0 ? coloredPixels / visiblePixels : 0;

  return {
    sampled: true,
    totalPixels: visiblePixels,
    coloredPixels,
    coloredPixelRatio: Number(coloredPixelRatio.toFixed(6)),
    maxChroma,
  };
}
