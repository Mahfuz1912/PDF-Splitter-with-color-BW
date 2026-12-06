import { DEFAULT_CLASSIFICATION_CONFIG } from "@/lib/pdf/classificationConfig";

/**
 * PDF.js operator codes (verified against pdfjs-dist@4.10.38).
 */
export const PDF_OPS = Object.freeze({
  save: 10,
  restore: 11,
  transform: 12,
  stroke: 20,
  closeStroke: 21,
  fill: 22,
  eoFill: 23,
  fillStroke: 24,
  eoFillStroke: 25,
  closeFillStroke: 26,
  closeEOFillStroke: 27,
  setTextRenderingMode: 38,
  setFillGray: 57,
  setFillRGBColor: 59,
  setFillCMYKColor: 61,
  shadingFill: 62,
  paintFormXObjectBegin: 74,
  paintFormXObjectEnd: 75,
  paintImageMaskXObject: 83,
  paintImageXObject: 85,
  paintInlineImageXObject: 86,
  paintInlineImageXObjectGroup: 87,
  paintImageXObjectRepeat: 88,
  constructPath: 91,
});

/**
 * Multiplies two 2D affine transformation matrices [a, b, c, d, e, f].
 * Applies m2 after m1 (standard PDF CTM concatenation: CTM' = m2 * CTM).
 */
export function multiplyMatrices(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

export function transformPoint(m, x, y) {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/**
 * Transforms an axis-aligned local rectangle [x0, y0, x1, y1] through a matrix
 * and clamps the resulting axis-aligned bounding box to [0..viewportWidth, 0..viewportHeight].
 */
export function projectRectToViewport(rect, ctm, viewportTransform, viewportWidth, viewportHeight) {
  const combined = multiplyMatrices(viewportTransform, ctm);
  const [x0, y0, x1, y1] = rect;
  const corners = [
    transformPoint(combined, x0, y0),
    transformPoint(combined, x1, y0),
    transformPoint(combined, x0, y1),
    transformPoint(combined, x1, y1),
  ];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const [px, py] of corners) {
    if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }

  const clampedMinX = Math.max(0, Math.min(viewportWidth, minX));
  const clampedMinY = Math.max(0, Math.min(viewportHeight, minY));
  const clampedMaxX = Math.max(0, Math.min(viewportWidth, maxX));
  const clampedMaxY = Math.max(0, Math.min(viewportHeight, maxY));

  const width = clampedMaxX - clampedMinX;
  const height = clampedMaxY - clampedMinY;
  if (width <= 0.5 || height <= 0.5) return null;

  return {
    minX: clampedMinX,
    minY: clampedMinY,
    maxX: clampedMaxX,
    maxY: clampedMaxY,
    width,
    height,
    area: width * height,
    normMinX: clampedMinX / viewportWidth,
    normMinY: clampedMinY / viewportHeight,
    normMaxX: clampedMaxX / viewportWidth,
    normMaxY: clampedMaxY / viewportHeight,
    normWidth: width / viewportWidth,
    normHeight: height / viewportHeight,
    normArea: (width * height) / (viewportWidth * viewportHeight),
  };
}

/**
 * Computes union coverage (0..1) of normalized rectangles [0..1] using a discrete grid.
 * Prevents overlapping images or tiled scan strips from inflating coverage above 1.0.
 */
export function computeUnionGridCoverage(normBoxes, gridSize = 64) {
  if (!normBoxes || normBoxes.length === 0 || gridSize <= 0) return 0;
  const grid = new Uint8Array(gridSize * gridSize);

  for (const box of normBoxes) {
    const startX = Math.max(0, Math.min(gridSize - 1, Math.floor(box.normMinX * gridSize)));
    const endX = Math.max(0, Math.min(gridSize - 1, Math.ceil(box.normMaxX * gridSize) - 1));
    const startY = Math.max(0, Math.min(gridSize - 1, Math.floor(box.normMinY * gridSize)));
    const endY = Math.max(0, Math.min(gridSize - 1, Math.ceil(box.normMaxY * gridSize) - 1));

    for (let y = startY; y <= endY; y++) {
      const rowOffset = y * gridSize;
      for (let x = startX; x <= endX; x++) {
        grid[rowOffset + x] = 1;
      }
    }
  }

  let covered = 0;
  for (let i = 0; i < grid.length; i++) {
    covered += grid[i];
  }
  return covered / grid.length;
}

/**
 * Analyzes PDF.js page operator list to detect embedded images, placement,
 * transformations, visible union coverage, tiled scans, and small logos.
 */
export function detectImagesFromOperatorList(operatorList, viewport, config = DEFAULT_CLASSIFICATION_CONFIG) {
  const pageWidth = viewport?.width || 1;
  const pageHeight = viewport?.height || 1;
  const viewportTransform = viewport?.transform || [1, 0, 0, 1, 0, 0];

  const emptyResult = {
    imageCount: 0,
    significantImageCount: 0,
    logoCount: 0,
    imageCoverage: 0,
    rawImageCoverage: 0,
    largestImageCoverage: 0,
    isFullPageImage: false,
    smallLogoOnly: false,
    regions: [],
  };

  if (!operatorList || !Array.isArray(operatorList.fnArray)) {
    return emptyResult;
  }

  const { fnArray, argsArray = [] } = operatorList;
  const ctmStack = [];
  let ctm = [1, 0, 0, 1, 0, 0];
  const regions = [];

  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i];
    const args = argsArray[i];

    if (fn === PDF_OPS.save) {
      ctmStack.push(ctm.slice());
    } else if (fn === PDF_OPS.restore) {
      ctm = ctmStack.length > 0 ? ctmStack.pop() : [1, 0, 0, 1, 0, 0];
    } else if (fn === PDF_OPS.transform && Array.isArray(args) && args.length >= 6) {
      ctm = multiplyMatrices(ctm, args);
    } else if (fn === PDF_OPS.paintFormXObjectBegin) {
      ctmStack.push(ctm.slice());
      if (Array.isArray(args) && Array.isArray(args[0]) && args[0].length >= 6) {
        ctm = multiplyMatrices(ctm, args[0]);
      }
    } else if (fn === PDF_OPS.paintFormXObjectEnd) {
      ctm = ctmStack.length > 0 ? ctmStack.pop() : [1, 0, 0, 1, 0, 0];
    } else if (
      fn === PDF_OPS.paintImageXObject ||
      fn === PDF_OPS.paintInlineImageXObject ||
      fn === PDF_OPS.paintImageMaskXObject
    ) {
      const box = projectRectToViewport([0, 0, 1, 1], ctm, viewportTransform, pageWidth, pageHeight);
      if (box) {
        regions.push({
          ...box,
          kind: fn === PDF_OPS.paintImageMaskXObject ? "mask" : fn === PDF_OPS.paintInlineImageXObject ? "inline" : "xobject",
          pixelWidth: Array.isArray(args) && typeof args[1] === "number" ? args[1] : null,
          pixelHeight: Array.isArray(args) && typeof args[2] === "number" ? args[2] : null,
        });
      }
    } else if (fn === PDF_OPS.paintImageXObjectRepeat && Array.isArray(args) && args.length >= 5) {
      const scaleX = Number(args[1]) || 1;
      const scaleY = Number(args[2]) || 1;
      for (let j = 3; j + 1 < args.length; j += 2) {
        const tx = Number(args[j]) || 0;
        const ty = Number(args[j + 1]) || 0;
        const localM = multiplyMatrices(ctm, [scaleX, 0, 0, scaleY, tx, ty]);
        const box = projectRectToViewport([0, 0, 1, 1], localM, viewportTransform, pageWidth, pageHeight);
        if (box) regions.push({ ...box, kind: "repeat", pixelWidth: null, pixelHeight: null });
      }
    } else if (fn === PDF_OPS.paintInlineImageXObjectGroup && Array.isArray(args) && args.length >= 2) {
      const positions = args[1];
      if (Array.isArray(positions)) {
        for (let j = 0; j + 3 < positions.length; j += 4) {
          const localM = multiplyMatrices(ctm, [positions[j + 2], 0, 0, positions[j + 3], positions[j], positions[j + 1]]);
          const box = projectRectToViewport([0, 0, 1, 1], localM, viewportTransform, pageWidth, pageHeight);
          if (box) regions.push({ ...box, kind: "inline-group", pixelWidth: null, pixelHeight: null });
        }
      }
    }
  }

  if (regions.length === 0) {
    return emptyResult;
  }

  const significantRegions = [];
  const logoRegions = [];
  let largestImageCoverage = 0;

  for (const region of regions) {
    if (region.normArea > largestImageCoverage) {
      largestImageCoverage = region.normArea;
    }

    const isSmallLogo =
      region.normArea <= config.smallLogoMaxArea &&
      region.normWidth <= config.smallLogoMaxDimRatio &&
      region.normHeight <= config.smallLogoMaxDimRatio;

    if (isSmallLogo) {
      logoRegions.push(region);
    } else if (region.normArea >= config.minSignificantImageArea || region.normWidth >= 0.25 || region.normHeight >= 0.25) {
      significantRegions.push(region);
    } else {
      logoRegions.push(region);
    }
  }

  const rawImageCoverage = computeUnionGridCoverage(regions, config.coverageGridSize);
  const significantCoverage = computeUnionGridCoverage(significantRegions, config.coverageGridSize);

  // If a scanned PDF slices a single full-page image into many tiny horizontal strips,
  // each individual strip may fall under smallLogoMaxArea, yet their union covers > 65% of the page!
  const effectiveCoverage =
    significantCoverage > 0 || rawImageCoverage < config.imageCoverageLow
      ? significantCoverage > 0
        ? Math.max(significantCoverage, rawImageCoverage >= config.fullPageImageThreshold ? rawImageCoverage : significantCoverage)
        : rawImageCoverage
      : rawImageCoverage;

  const isTiledScan =
    regions.length >= 3 &&
    rawImageCoverage >= config.fullPageImageThreshold;

  const isFullPageImage =
    largestImageCoverage >= config.fullPageImageThreshold ||
    effectiveCoverage >= config.fullPageImageThreshold ||
    isTiledScan;

  const smallLogoOnly =
    !isFullPageImage &&
    significantRegions.length === 0 &&
    logoRegions.length > 0 &&
    rawImageCoverage < config.imageCoverageLow * 1.5;

  return {
    imageCount: regions.length,
    significantImageCount: isTiledScan ? Math.max(1, significantRegions.length) : significantRegions.length,
    logoCount: logoRegions.length,
    imageCoverage: Number(Math.min(1, effectiveCoverage).toFixed(4)),
    rawImageCoverage: Number(Math.min(1, rawImageCoverage).toFixed(4)),
    largestImageCoverage: Number(Math.min(1, largestImageCoverage).toFixed(4)),
    isFullPageImage,
    smallLogoOnly,
    regions: regions.map(({ normMinX, normMinY, normMaxX, normMaxY, normArea, kind }) => ({
      normMinX,
      normMinY,
      normMaxX,
      normMaxY,
      normArea,
      kind,
    })),
  };
}
