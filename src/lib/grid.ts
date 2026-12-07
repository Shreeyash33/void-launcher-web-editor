import type { GridItem, Page } from "./model";

export interface GridRect {
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
}

export interface GridPlacement extends GridRect {
  itemType: GridItem["itemType"];
  allowOverlap: boolean;
}

/** Rectangles are half-open: col 1 with span 4 occupies cells 1,2,3,4. */
export function rectsOverlap(a: GridRect, b: GridRect): boolean {
  return (
    a.col < b.col + b.colSpan &&
    a.col + a.colSpan > b.col &&
    a.row < b.row + b.rowSpan &&
    a.row + a.rowSpan > b.row
  );
}

/**
 * Mirrors Android's PlacementResolver on the 1-based backup grid:
 * shortcuts never overlap, and a widget only overlaps when allowOverlap is true.
 */
export function placementConflict(
  items: GridItem[],
  pageCoordX: number,
  pageCoordY: number,
  candidate: GridPlacement,
  ignoreIndex: number | null = null,
): GridItem | null {
  for (let index = 0; index < items.length; index += 1) {
    if (index === ignoreIndex) continue;
    const other = items[index];
    if (other.pageCoordX !== pageCoordX || other.pageCoordY !== pageCoordY) continue;
    if (!rectsOverlap(candidate, other)) continue;
    if (candidate.itemType === "APP_SHORTCUT" || other.itemType === "APP_SHORTCUT") return other;
    if (!candidate.allowOverlap) return other;
  }
  return null;
}

/** Finds the preferred cell if it fits, otherwise the first free cell from the top-left. */
export function findFreeSlot(
  items: GridItem[],
  page: Page,
  candidate: Pick<GridItem, "colSpan" | "rowSpan" | "itemType" | "allowOverlap">,
  preferred?: { col: number; row: number },
): { col: number; row: number } | null {
  const { colSpan, rowSpan } = candidate;
  if (colSpan < 1 || rowSpan < 1 || colSpan > page.gridCols || rowSpan > page.gridRows) return null;

  const fits = (col: number, row: number) => {
    if (col < 1 || row < 1) return false;
    if (col + colSpan - 1 > page.gridCols || row + rowSpan - 1 > page.gridRows) return false;
    return (
      placementConflict(items, page.coordX, page.coordY, {
        col,
        row,
        colSpan,
        rowSpan,
        itemType: candidate.itemType,
        allowOverlap: candidate.allowOverlap === true,
      }) === null
    );
  };

  if (preferred && fits(preferred.col, preferred.row)) return preferred;

  for (let row = 1; row + rowSpan - 1 <= page.gridRows; row += 1) {
    for (let col = 1; col + colSpan - 1 <= page.gridCols; col += 1) {
      if (fits(col, row)) return { col, row };
    }
  }
  return null;
}
