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
