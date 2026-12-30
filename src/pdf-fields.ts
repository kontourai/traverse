import type { PdfBoundingBox } from "./types.js";

/** A text origin or form widget origin in the caller's page coordinate system. */
export interface PdfFieldPoint {
  pageNumber: number;
  x: number;
  y: number;
  text: string;
}

export interface PdfFieldRegion {
  pageNumber: number;
  anchors: readonly { text: string; bounds: PdfBoundingBox }[];
  values: PdfBoundingBox;
}

/**
 * Read a fixed-layout field only when each printed anchor has exactly one
 * matching origin on this page. Preserve the original objects (including
 * any source ranges or widget IDs) and every nonblank value in input order.
 * The caller owns coordinate conversion, normalization and conflict handling.
 */
export function readPdfField<T extends PdfFieldPoint>(
  points: readonly T[],
  region: PdfFieldRegion,
): { anchors: T[]; values: T[] } | undefined {
  const { pageNumber, anchors, values } = region;
  if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || !anchors.length ||
      anchors.some(anchor => !anchor.text.trim())) {
    throw new RangeError("Expected a one-based page and nonblank PDF anchors");
  }
  for (const { x, y, width, height } of [values, ...anchors.map(anchor => anchor.bounds)]) {
    if (![x, y, width, height, x + width, y + height].every(Number.isFinite) ||
        x + width <= x || y + height <= y) {
      throw new RangeError("Expected a finite PDF region with positive width and height");
    }
  }

  const inside = (point: T, box: PdfBoundingBox) =>
    point.pageNumber === pageNumber &&
    point.x >= box.x && point.x < box.x + box.width &&
    point.y >= box.y && point.y < box.y + box.height;
  const evidence: T[] = [];
  for (const anchor of anchors) {
    const matches = points.filter(point =>
      inside(point, anchor.bounds) && point.text.trim() === anchor.text.trim());
    if (matches.length !== 1 || evidence.includes(matches[0])) return undefined;
    evidence.push(matches[0]);
  }
  return {
    anchors: evidence,
    values: points.filter(point =>
      inside(point, values) && point.text.trim() && !evidence.includes(point)),
  };
}

/** Parser-neutral annotations from a single page, in unrotated PDF coordinates. */
export interface PdfWidget {
  fieldName?: string;
  rect?: readonly number[];
}

/**
 * Locate a unique widget by its terminal field name before checking its origin.
 * Ambiguity anywhere on the page fails the match, even outside the tolerance.
 * Keep the parser's original value, including blank and non-text values.
 */
export function locatePdfWidget<T extends PdfWidget>(
  widgets: readonly T[],
  target: { name: string; x: number; y: number; tolerance?: number },
): T | undefined {
  const { name, x, y, tolerance = 0 } = target;
  if (!name.trim() || name.includes(".") || ![x, y, tolerance].every(Number.isFinite) || tolerance < 0) {
    throw new RangeError("Expected a terminal PDF field name, finite origin and nonnegative tolerance");
  }
  let match: T | undefined;
  for (const widget of widgets) {
    if (typeof widget.fieldName !== "string" ||
        (widget.fieldName !== name && !widget.fieldName.endsWith("." + name))) continue;
    if (match) return undefined;
    match = widget;
  }
  const rect = match?.rect;
  if (!Array.isArray(rect) || rect.length !== 4 ||
      ![rect[0], rect[1], rect[2], rect[3]].every(Number.isFinite) ||
      rect[2] <= rect[0] || rect[3] <= rect[1] ||
      Math.abs(rect[0] - x) > tolerance || Math.abs(rect[1] - y) > tolerance) return undefined;
  return match;
}
