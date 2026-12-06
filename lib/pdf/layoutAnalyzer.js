import { DEFAULT_CLASSIFICATION_CONFIG } from "@/lib/pdf/classificationConfig";
import {
  PDF_OPS,
  computeUnionGridCoverage,
  multiplyMatrices,
  projectRectToViewport,
} from "@/lib/pdf/imageDetector";

function isNearWhiteRgb(args) {
  if (!args || args.length < 3) return false;
  return args[0] >= 245 && args[1] >= 245 && args[2] >= 245;
}

function isNearWhiteGray(args) {
  if (!args || args.length < 1) return false;
  const g = args[0];
  // PDF.js normalizes gray either 0..1 or 0..255 depending on op representation
  return g > 1 ? g >= 245 : g >= 0.96;
}

function isNearWhiteCmyk(args) {
  if (!args || args.length < 4) return false;
  return args[0] <= 0.03 && args[1] <= 0.03 && args[2] <= 0.03 && args[3] <= 0.03;
}

/**
 * Analyzes page layout structure:
 * - Non-background vector graphics coverage (charts, diagrams, shapes) vs thin rule lines
 * - Invisible OCR text rendering mode (Tr = 3) used in searchable scanned PDFs
 * - Overlap between image regions and visible text regions
 */
export function analyzePageLayout({
  operatorList,
  viewport,
  imageSignals,
  textSignals,
  config = DEFAULT_CLASSIFICATION_CONFIG,
}) {
  const pageWidth = viewport?.width || 1;
  const pageHeight = viewport?.height || 1;
  const viewportTransform = viewport?.transform || [1, 0, 0, 1, 0, 0];

  const vectorRegions = [];
  let invisibleTextShowOps = 0;
  let totalTextShowOps = 0;

  if (operatorList && Array.isArray(operatorList.fnArray)) {
    const { fnArray, argsArray = [] } = operatorList;
    const stateStack = [];
    let state = {
      ctm: [1, 0, 0, 1, 0, 0],
      fillNearWhite: false,
      textRenderingMode: 0,
    };
    let pendingPathBox = null;

    for (let i = 0; i < fnArray.length; i++) {
      const fn = fnArray[i];
      const args = argsArray[i];

      if (fn === PDF_OPS.save) {
        stateStack.push({ ...state, ctm: state.ctm.slice() });
      } else if (fn === PDF_OPS.restore) {
        state = stateStack.length > 0
          ? stateStack.pop()
          : { ctm: [1, 0, 0, 1, 0, 0], fillNearWhite: false, textRenderingMode: 0 };
        pendingPathBox = null;
      } else if (fn === PDF_OPS.transform && Array.isArray(args) && args.length >= 6) {
        state.ctm = multiplyMatrices(state.ctm, args);
      } else if (fn === PDF_OPS.paintFormXObjectBegin) {
        stateStack.push({ ...state, ctm: state.ctm.slice() });
        if (Array.isArray(args) && Array.isArray(args[0]) && args[0].length >= 6) {
          state.ctm = multiplyMatrices(state.ctm, args[0]);
        }
      } else if (fn === PDF_OPS.paintFormXObjectEnd) {
        state = stateStack.length > 0
          ? stateStack.pop()
          : { ctm: [1, 0, 0, 1, 0, 0], fillNearWhite: false, textRenderingMode: 0 };
        pendingPathBox = null;
      } else if (fn === PDF_OPS.setFillRGBColor) {
        state.fillNearWhite = isNearWhiteRgb(args);
      } else if (fn === PDF_OPS.setFillGray) {
        state.fillNearWhite = isNearWhiteGray(args);
      } else if (fn === PDF_OPS.setFillCMYKColor) {
        state.fillNearWhite = isNearWhiteCmyk(args);
      } else if (fn === PDF_OPS.setTextRenderingMode && Array.isArray(args)) {
        state.textRenderingMode = Number(args[0]) || 0;
      } else if (fn === 44 || fn === 45 || fn === 46 || fn === 47) {
        // showText / showSpacedText / nextLineShowText / nextLineSetSpacingShowText
        totalTextShowOps += 1;
        if (state.textRenderingMode === 3) {
          invisibleTextShowOps += 1;
        }
      } else if (fn === PDF_OPS.constructPath && Array.isArray(args) && Array.isArray(args[2]) && args[2].length >= 4) {
        pendingPathBox = args[2];
      } else if (
        pendingPathBox &&
        (fn === PDF_OPS.fill ||
          fn === PDF_OPS.eoFill ||
          fn === PDF_OPS.fillStroke ||
          fn === PDF_OPS.eoFillStroke ||
          fn === PDF_OPS.closeFillStroke ||
          fn === PDF_OPS.closeEOFillStroke ||
          fn === PDF_OPS.stroke ||
          fn === PDF_OPS.closeStroke)
      ) {
        const isFillOnly = fn === PDF_OPS.fill || fn === PDF_OPS.eoFill;
        const box = projectRectToViewport(pendingPathBox, state.ctm, viewportTransform, pageWidth, pageHeight);
        pendingPathBox = null;

        if (box) {
          const isPageBackgroundFill = isFillOnly && state.fillNearWhite && box.normArea >= 0.85;
          const isThinRuleOrBorder = box.normWidth < 0.01 || box.normHeight < 0.01;
          if (!isPageBackgroundFill && !isThinRuleOrBorder && box.normArea >= 0.005) {
            vectorRegions.push(box);
          }
        }
      } else if (fn === PDF_OPS.shadingFill) {
        // Shading fill without explicit bounds often covers a clipped graphic region
        vectorRegions.push({
          normMinX: 0.1,
          normMinY: 0.1,
          normMaxX: 0.9,
          normMaxY: 0.9,
          normArea: 0.35,
        });
      }
    }
  }

  const vectorCoverage = computeUnionGridCoverage(vectorRegions, config.coverageGridSize);
  const invisibleOcrRatio = totalTextShowOps > 0 ? invisibleTextShowOps / totalTextShowOps : 0;
  const hasInvisibleOcrText = invisibleOcrRatio >= 0.6 && (textSignals?.nonWhitespaceChars || 0) > 0;

  // Estimate whether text overlaps image regions (e.g., text over full-page photo vs side-by-side layout)
  let overlappingTextBoxes = 0;
  const imgRegions = imageSignals?.regions || [];
  const txtRegions = textSignals?.regions || [];
  if (imgRegions.length > 0 && txtRegions.length > 0) {
    for (const tb of txtRegions) {
      const overlaps = imgRegions.some(
        (ib) =>
          tb.normMinX < ib.normMaxX &&
          tb.normMaxX > ib.normMinX &&
          tb.normMinY < ib.normMaxY &&
          tb.normMaxY > ib.normMinY
      );
      if (overlaps) overlappingTextBoxes += 1;
    }
  }
  const textOverImageRatio = txtRegions.length > 0 ? overlappingTextBoxes / txtRegions.length : 0;

  return {
    vectorCount: vectorRegions.length,
    vectorCoverage: Number(Math.min(1, vectorCoverage).toFixed(4)),
    hasSignificantVectors: vectorCoverage >= config.vectorCoverageSignificant,
    hasInvisibleOcrText,
    invisibleOcrRatio: Number(invisibleOcrRatio.toFixed(3)),
    textOverImageRatio: Number(textOverImageRatio.toFixed(3)),
  };
}
