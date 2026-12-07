/**
 * Round-trip checks for the parts that keep Android exports lossless:
 * unknown keys, internal `__extra` bags, and the transfer payload.
 *
 * Run: npm run test:roundtrip
 */
import { decompressFromEncodedURIComponent } from "lz-string";
import { normalizeBundle, serializeBundle, validateBundle } from "../src/lib/bundle";
import { findFreeSlot, placementConflict } from "../src/lib/grid";
import {
  createCanonicalLayout,
  DEFAULT_PALETTE,
  normalizeAppListPackages,
  normalizeLayout,
  serializeLayout,
} from "../src/lib/model";
import { decodeTransfer, encodeTransfer } from "../src/lib/transfer";
import { validateLayout } from "../src/lib/validate";
import { WIDGET_TEMPLATES, widgetFromTemplate } from "../src/lib/widgetTemplates";

function check(condition: unknown, name: string): void {
  if (!condition) throw new Error(`FAIL ${name}`);
  console.log(`ok  ${name}`);
}

const rawLayout = {
  version: 1,
  homeCoordX: 0,
  homeCoordY: 0,
  theme: "SYSTEM",
  orientation: "PORTRAIT",
  showCoordinateDetail: true,
  customPalette: {
    background: "#FF080808",
    surface: "#FF141414",
    surfaceVariant: "#FF202020",
    onBackground: "#FFEDEDED",
    onSurface: "#FFA8A29A",
    primary: "#FFE6E2D8",
    secondary: "#FF6B6157",
    outline: "#FF3A3A3A",
    futureRole: "#FF112233",
  },
  futureRoot: { keep: "me" },
  __extra: { smuggled: true },
  backgrounds: [{ scope: "GLOBAL", kind: "COLOR", colorHex: "#FF101010", futureBg: "bg-extra" }],
  pages: [
    {
      pageId: 1,
      coordX: 0,
      coordY: 0,
      title: "Home",
      gridCols: 10,
      gridRows: 20,
      isSecret: false,
      pageType: "HOME",
      futurePage: "page-extra",
      __extra: { persisted: 1, title: "hijack" },
    },
  ],
  edges: [{ fromPageId: 1, swipeDirection: "UP", toPageId: 1, futureEdge: 42 }],
  items: [
    {
      pageCoordX: 0,
      pageCoordY: 0,
      itemType: "WIDGET",
      col: 1,
      row: 1,
      colSpan: 2,
      rowSpan: 2,
      referenceId: "builtin:PAGE_INFO",
      futureItem: true,
    },
  ],
  customizations: [
    { packageName: "com.example.mail", isFavorite: true, customNickname: "Mail", futureApp: { z: 2 } },
  ],
};

const layout = normalizeLayout(rawLayout);
const out = serializeLayout(layout) as any;

check(out.futureRoot?.keep === "me", "root unknown key survives");
check(out.pages[0].futurePage === "page-extra", "page unknown key survives");
check(out.pages[0].persisted === 1, "stored page __extra merges in");
check(out.pages[0].title === "Home", "known page key wins over __extra");
check(out.items[0].futureItem === true, "item unknown key survives");
check(out.edges[0].futureEdge === 42, "edge unknown key survives");
check(out.backgrounds[0].futureBg === "bg-extra", "background unknown key survives");
check(out.customizations[0].futureApp?.z === 2, "customization unknown key survives");
check(out.customPalette.futureRole === "#FF112233", "palette unknown key survives");
check(!JSON.stringify(out).includes("__extra"), "export never contains __extra");
check(out.__extra === undefined, "internal __extra is stripped at the root");

const again = serializeLayout(normalizeLayout(out)) as any;
check(again.futureRoot?.keep === "me", "root extra survives re-normalization");
check(again.pages[0].futurePage === "page-extra", "page extra survives re-normalization");
check(again.items[0].futureItem === true, "item extra survives re-normalization");
check(again.backgrounds[0].futureBg === "bg-extra", "background extra survives re-normalization");
check(again.customizations[0].futureApp?.z === 2, "customization extra survives re-normalization");

const rawBundle = {
  version: 1,
  futureBundle: "root",
  widgets: [
    {
      id: "weather-card",
      name: "Weather Card",
      runtime: "WEBVIEW",
      colSpan: 4,
      rowSpan: 2,
      minColSpan: 1,
      minRowSpan: 1,
      allowResize: true,
      allowOverlap: true,
      html: "<div>18°</div>",
      css: ".x{padding:8px}",
      js: "",
      futureWidget: { keep: true },
    },
  ],
};
const bundle = normalizeBundle(rawBundle);
const bundleOut = serializeBundle(bundle) as any;
check(bundleOut.futureBundle === "root", "bundle root unknown key survives");
check(bundleOut.widgets[0].futureWidget?.keep === true, "bundle widget unknown key survives");
check(!JSON.stringify(bundleOut).includes("__extra"), "bundle export never contains __extra");

const encoded = encodeTransfer({ layout, bundle });
const raw = decompressFromEncodedURIComponent(encoded);
check(!!raw && !raw.includes("__extra"), "transfer payload never contains __extra");
const decoded = decodeTransfer(encoded);
check(!!decoded, "transfer payload decodes");
if (decoded) {
  const decodedLayout = serializeLayout(decoded.layout) as any;
  const decodedBundle = decoded.bundle ? (serializeBundle(decoded.bundle) as any) : null;
  check(decodedLayout.futureRoot?.keep === "me", "transfer keeps layout root extras");
  check(decodedLayout.pages[0].futurePage === "page-extra", "transfer keeps layout page extras");
  check(decodedLayout.items[0].futureItem === true, "transfer keeps layout item extras");
  check(decodedBundle?.widgets[0].futureWidget?.keep === true, "transfer keeps bundle widget extras");
}

// Android behavior confirmed in Shared/ANDROID_WEB_EDITOR_ROUNDTRIP_RESPONSE_v1.md:
// an empty bundle clears every definition, CUSTOM without a palette clears it on the phone,
// and appListPackages values are trimmed, de-duplicated and sorted.
const emptyBundle = normalizeBundle({ version: 1, widgets: [] });
const emptyBundleOut = serializeBundle(emptyBundle) as any;
check(emptyBundle.widgets.length === 0, "empty bundle normalizes");
check(emptyBundleOut.version === 1 && emptyBundleOut.widgets.length === 0, "empty bundle serializes as widgets: []");

const customWithoutPalette = serializeLayout(
  normalizeLayout({ ...rawLayout, theme: "CUSTOM", customPalette: null }),
) as any;
check(customWithoutPalette.customPalette?.background === DEFAULT_PALETTE.background, "CUSTOM seeds the default palette");
check(
  Object.keys(customWithoutPalette.customPalette ?? {}).length >= 8,
  "CUSTOM export always contains all palette roles",
);

const darkWithoutPalette = serializeLayout(
  normalizeLayout({ ...rawLayout, theme: "DARK", customPalette: null }),
) as any;
check(darkWithoutPalette.customPalette === null, "non-CUSTOM keeps a null palette");

const partialPalette = serializeLayout(
  normalizeLayout({ ...rawLayout, theme: "CUSTOM", customPalette: { primary: "#FF123456" } }),
) as any;
check(partialPalette.customPalette?.primary === "#FF123456", "CUSTOM keeps supplied palette roles");
check(partialPalette.customPalette?.outline === DEFAULT_PALETTE.outline, "CUSTOM fills missing palette roles");

check(normalizeAppListPackages(" b\n a \n a\n\n") === "a\nb", "APP_LIST packages are trimmed, sorted and deduped");
check(normalizeAppListPackages("") === undefined, "empty APP_LIST membership omits the key");
check(normalizeAppListPackages(null) === undefined, "null APP_LIST membership omits the key");

const appListLayout = normalizeLayout({
  ...rawLayout,
  items: [
    {
      ...rawLayout.items[0],
      referenceId: "builtin:APP_LIST",
      widgetKind: "APP_LIST",
      appListPackages: " b\n a \n a\n\n",
    },
  ],
});
const appListOut = serializeLayout(appListLayout) as any;
check(appListOut.items[0].appListPackages === "a\nb", "layout export normalizes APP_LIST membership");

const encodedEmptyBundle = encodeTransfer({ layout, bundle: emptyBundle });
const decodedEmptyBundle = decodeTransfer(encodedEmptyBundle);
check(
  decodedEmptyBundle?.bundle?.widgets.length === 0,
  "transfer keeps an empty bundle as an explicit clear instruction",
);

// 1-based grid bounds: a 1x1 item at col 10 / row 20 must fit a 10x20 page.
const canonical = createCanonicalLayout();
const edgeItem = {
  pageCoordX: 0,
  pageCoordY: 0,
  itemType: "WIDGET",
  col: 10,
  row: 20,
  colSpan: 1,
  rowSpan: 1,
  referenceId: "builtin:PAGE_INFO",
  widgetKind: "PAGE_INFO",
  allowOverlap: true,
};
const edgeLayout = normalizeLayout({ ...serializeLayout(canonical), items: [edgeItem] });
const edgeIssues = validateLayout(edgeLayout);
check(
  !edgeIssues.some((issue) => issue.code === "ITEM EXCEEDS GRID COLS" || issue.code === "ITEM EXCEEDS GRID ROWS"),
  "1x1 item reaches the last column and row",
);

const pastColLayout = normalizeLayout({ ...serializeLayout(canonical), items: [{ ...edgeItem, col: 11 }] });
check(
  validateLayout(pastColLayout).some((issue) => issue.code === "ITEM EXCEEDS GRID COLS"),
  "item past the last column is rejected",
);

const pastRowLayout = normalizeLayout({ ...serializeLayout(canonical), items: [{ ...edgeItem, row: 21 }] });
check(
  validateLayout(pastRowLayout).some((issue) => issue.code === "ITEM EXCEEDS GRID ROWS"),
  "item past the last row is rejected",
);

// Starter widgets must be valid, self-contained bundle definitions.
for (const template of WIDGET_TEMPLATES) {
  const widget = widgetFromTemplate(template, []);
  const issues = validateBundle({ version: 1, widgets: [widget] });
  check(
    issues.filter((issue) => issue.severity === "error").length === 0,
    `template ${template.key} is a valid widget`,
  );
}
const duplicateTemplateIds = WIDGET_TEMPLATES.map((template) => widgetFromTemplate(template, []).id);
check(new Set(duplicateTemplateIds).size === duplicateTemplateIds.length, "starter template ids are unique");
const copiedTemplate = widgetFromTemplate(WIDGET_TEMPLATES[0], duplicateTemplateIds);
check(copiedTemplate.id !== duplicateTemplateIds[0], "template ids avoid existing ids");

// Placement helper: the last 1x1 cell must be findable on a 10x20 page.
const page = canonical.pages[0];
const lastCell = { col: 10, row: 20, colSpan: 1, rowSpan: 1 };
const emptyPageSlot = findFreeSlot([], page, { ...lastCell, itemType: "APP_SHORTCUT", allowOverlap: false }, {
  col: 10,
  row: 20,
});
check(emptyPageSlot?.col === 10 && emptyPageSlot.row === 20, "findFreeSlot accepts the last cell");

const fullExceptLast = [];
for (let row = 1; row <= page.gridRows; row += 1) {
  for (let col = 1; col <= page.gridCols; col += 1) {
    if (col === 10 && row === 20) continue;
    fullExceptLast.push({
      pageCoordX: page.coordX,
      pageCoordY: page.coordY,
      itemType: "WIDGET" as const,
      col,
      row,
      colSpan: 1,
      rowSpan: 1,
      referenceId: "builtin:PAGE_INFO",
      allowOverlap: false,
    });
  }
}
const lastFree = findFreeSlot(fullExceptLast, page, {
  ...lastCell,
  itemType: "WIDGET",
  allowOverlap: false,
});
check(lastFree?.col === 10 && lastFree.row === 20, "findFreeSlot reaches the last free cell");
check(
  findFreeSlot(
    [...fullExceptLast, { ...lastCell, pageCoordX: 0, pageCoordY: 0, itemType: "WIDGET" as const, referenceId: "builtin:PAGE_INFO", allowOverlap: false }],
    page,
    { ...lastCell, itemType: "WIDGET", allowOverlap: false },
  ) === null,
  "findFreeSlot reports a full page",
);
const preferredTooWide = findFreeSlot(
  [],
  page,
  { colSpan: 2, rowSpan: 1, itemType: "WIDGET", allowOverlap: false },
  { col: 10, row: 20 },
);
check(
  preferredTooWide?.col === 1 && preferredTooWide.row === 1,
  "findFreeSlot ignores a preferred cell that overflows",
);
check(
  findFreeSlot([], page, { colSpan: 11, rowSpan: 1, itemType: "WIDGET", allowOverlap: false }) === null,
  "findFreeSlot rejects a span wider than the page",
);

// Overlap rules mirror Android: shortcuts never overlap, widgets only with allowOverlap.
const occupied = {
  pageCoordX: page.coordX,
  pageCoordY: page.coordY,
  itemType: "WIDGET" as const,
  col: 1,
  row: 1,
  colSpan: 2,
  rowSpan: 2,
  referenceId: "builtin:CLOCK",
  allowOverlap: false,
};
check(
  placementConflict([occupied], page.coordX, page.coordY, {
    ...lastCell,
    col: 1,
    row: 1,
    itemType: "APP_SHORTCUT",
    allowOverlap: true,
  }) !== null,
  "shortcuts cannot overlap widgets",
);
check(
  placementConflict([occupied], page.coordX, page.coordY, {
    col: 1,
    row: 1,
    colSpan: 2,
    rowSpan: 2,
    itemType: "WIDGET",
    allowOverlap: false,
  }) !== null,
  "widgets without overlap are blocked",
);
check(
  placementConflict([occupied], page.coordX, page.coordY, {
    col: 1,
    row: 1,
    colSpan: 2,
    rowSpan: 2,
    itemType: "WIDGET",
    allowOverlap: true,
  }) === null,
  "widgets with allowOverlap can overlap",
);

console.log("\nAll round-trip checks passed.");
