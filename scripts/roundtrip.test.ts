/**
 * Round-trip checks for the parts that keep Android exports lossless:
 * unknown keys, internal `__extra` bags, and the transfer payload.
 *
 * Run: npm run test:roundtrip
 */
import { decompressFromEncodedURIComponent } from "lz-string";
import { normalizeBundle, serializeBundle } from "../src/lib/bundle";
import { normalizeLayout, serializeLayout } from "../src/lib/model";
import { decodeTransfer, encodeTransfer } from "../src/lib/transfer";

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

console.log("\nAll round-trip checks passed.");
