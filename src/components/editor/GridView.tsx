"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { findFreeSlot, placementConflict } from "@/lib/grid";
import { normalizeAppListPackages } from "@/lib/model";
import type {
  BuiltInWidgetKind,
  CustomWidgetDefinition,
  DeviceInventory,
  GridItem,
  LayoutDocument,
  Page,
  WidgetBundle,
} from "@/lib/model";

interface GridViewProps {
  layout: LayoutDocument;
  page: Page | null;
  inventory: DeviceInventory | null;
  bundle: WidgetBundle | null;
  selectedIndex: number | null;
  onSelect: (index: number | null) => void;
  onSelectPage: (pageId: number) => void;
  onAdd: (draft: Omit<GridItem, "pageCoordX" | "pageCoordY">) => void;
  onUpdate: (index: number, patch: Partial<GridItem>) => void;
  onDelete: (index: number) => void;
  onCopy: (index: number) => void;
  onPaste: () => void;
  copiedLabel: string | null;
  onNotice: (kind: "error" | "info", text: string) => void;
}

const CELL_RATIO = 1.1;
const BUILTIN_SPANS: Record<BuiltInWidgetKind, { colSpan: number; rowSpan: number }> = {
  APP_LIST: { colSpan: 4, rowSpan: 3 },
  CLOCK: { colSpan: 4, rowSpan: 2 },
  PAGE_INFO: { colSpan: 2, rowSpan: 2 },
};

interface DragState {
  kind: "move" | "resize";
  index: number;
  startX: number;
  startY: number;
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
  next: { col: number; row: number; colSpan: number; rowSpan: number };
  moved: boolean;
}

function itemTitle(item: GridItem): string {
  if (item.itemType === "APP_SHORTCUT") return item.referenceId;
  if (item.referenceId.startsWith("builtin:")) return item.referenceId.slice(8);
  if (item.referenceId.startsWith("custom:")) return item.referenceId.slice(7);
  return item.referenceId;
}

function AppListMembership({
  value,
  apps,
  onChange,
}: {
  value: string | undefined;
  apps: DeviceInventory["apps"];
  onChange: (next: string | undefined) => void;
}) {
  const [draft, setDraft] = useState(value ?? "");
  useEffect(() => setDraft(value ?? ""), [value]);

  const selected = new Set(
    (value ?? "")
      .split("\n")
      .map((entry) => entry.trim())
      .filter(Boolean),
  );
  const known = new Set(apps.map((app) => app.packageName));
  const unknown = [...selected].filter((pkg) => !known.has(pkg)).sort();

  const toggle = (packageName: string) => {
    const next = new Set(selected);
    if (next.has(packageName)) next.delete(packageName);
    else next.add(packageName);
    onChange(normalizeAppListPackages([...next].join("\n")));
  };

  return (
    <div className="shrink-0 border-b border-[#1e1e1e] bg-[#0b0b0b] px-3 py-2 md:px-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6b6157]">
          APP_LIST membership
        </span>
        <span className="font-mono text-[9px] text-[#4a4a4a]">
          {selected.size} package{selected.size === 1 ? "" : "s"}
        </span>
        {selected.size > 0 && (
          <button
            type="button"
            className="rounded border border-[#3a3a3a] bg-[#141414] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
            onClick={() => onChange(undefined)}
          >
            Clear
          </button>
        )}
      </div>

      <div className="mt-1.5 flex flex-wrap gap-1">
        {apps.map((app) => {
          const active = selected.has(app.packageName);
          return (
            <button
              key={app.packageName}
              type="button"
              title={app.packageName}
              aria-pressed={active}
              className={`max-w-full truncate rounded border px-1.5 py-0.5 text-[10px] transition ${
                active
                  ? "border-[#e6e2d8] bg-[#e6e2d8] text-[#080808]"
                  : "border-[#2f2f2f] bg-[#121212] text-[#a8a29a] hover:border-[#6b6157]"
              }`}
              onClick={() => toggle(app.packageName)}
            >
              {app.label}
            </button>
          );
        })}
        {unknown.map((packageName) => (
          <button
            key={packageName}
            type="button"
            title={`${packageName} (not in this inventory)`}
            className="max-w-full truncate rounded border border-[#4a3a1f] bg-[#1c160f] px-1.5 py-0.5 font-mono text-[9px] text-[#d9a441] transition hover:border-[#d9a441]"
            onClick={() => toggle(packageName)}
          >
            {packageName} ×
          </button>
        ))}
        {apps.length === 0 && unknown.length === 0 && (
          <span className="text-[10px] leading-relaxed text-[#6b6157]">
            Import a device inventory to pick apps here, or type package names below.
          </span>
        )}
      </div>

      <textarea
        value={draft}
        rows={2}
        spellCheck={false}
        aria-label="APP_LIST package names"
        placeholder="com.example.app (one package per line)"
        className="mt-1.5 w-full resize-y rounded-lg border border-[#2f2f2f] bg-[#0e0e0e] px-2 py-1 font-mono text-[10px] text-[#ededed] outline-none focus:border-[#e6e2d8]"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => onChange(normalizeAppListPackages(draft))}
      />
      <p className="mt-1 text-[9px] leading-relaxed text-[#6b6157]">
        One package per line. Empty shows{" "}
        <span className="font-mono text-[#a8a29a]">OPEN WIDGET MENU TO ADD APPS</span> on the phone; it does not
        mean all apps. The launcher trims, de-duplicates and sorts entries.
      </p>
    </div>
  );
}

function shortcutVisual(packageName: string, label?: string): { initial: string; style: CSSProperties } {
  let hash = 0;
  for (let index = 0; index < packageName.length; index += 1) {
    hash = (hash * 31 + packageName.charCodeAt(index)) >>> 0;
  }
  const hue = hash % 360;
  const source = (label ?? "").trim() || packageName.split(".").pop() || "?";
  const match = source.match(/[A-Za-z0-9]/);
  return {
    initial: (match?.[0] ?? "?").toUpperCase(),
    style: {
      backgroundColor: `hsl(${hue} 32% 22%)`,
      borderColor: `hsl(${hue} 32% 40%)`,
      color: `hsl(${hue} 64% 82%)`,
    },
  };
}

export function GridView({
  layout,
  page,
  inventory,
  bundle,
  selectedIndex,
  onSelect,
  onSelectPage,
  onAdd,
  onUpdate,
  onDelete,
  onCopy,
  onPaste,
  copiedLabel,
  onNotice,
}: GridViewProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [available, setAvailable] = useState({ width: 0, height: 0 });
  const [preview, setPreview] = useState<{ index: number; col: number; row: number; colSpan: number; rowSpan: number } | null>(null);
  const [query, setQuery] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);

  const appLabels = useMemo(() => {
    const labels = new Map<string, string>();
    for (const app of inventory?.apps ?? []) labels.set(app.packageName, app.label);
    return labels;
  }, [inventory]);

  const pageItems = useMemo(() => {
    if (!page) return [] as { item: GridItem; index: number }[];
    return layout.items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.pageCoordX === page.coordX && item.pageCoordY === page.coordY);
  }, [layout.items, page]);

  useEffect(() => {
    const element = frameRef.current;
    if (!element) return;
    const update = () => setAvailable({ width: element.clientWidth, height: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [page?.pageId]);

  const metrics = useMemo(() => {
    if (!page) return { cellW: 0, cellH: 0, width: 0, height: 0 };
    const padding = 48;
    const availW = Math.max(80, available.width - padding);
    const availH = Math.max(80, available.height - padding);
    const cellW = Math.max(
      6,
      Math.min(availW / page.gridCols, availH / page.gridRows / CELL_RATIO, 56),
    );
    const cellH = cellW * CELL_RATIO;
    return { cellW, cellH, width: cellW * page.gridCols, height: cellH * page.gridRows };
  }, [page, available]);

  const freeCell = (colSpan: number, rowSpan: number): { col: number; row: number } | null => {
    if (!page) return null;
    // findFreeSlot walks the full 1-based grid and ignores overlapping candidates.
    return findFreeSlot(layout.items, page, {
      colSpan,
      rowSpan,
      itemType: "WIDGET",
      allowOverlap: false,
    });
  };

  const addBuiltIn = (kind: BuiltInWidgetKind) => {
    if (!page) return;
    const span = BUILTIN_SPANS[kind];
    const colSpan = Math.max(1, Math.min(span.colSpan, page.gridCols));
    const rowSpan = Math.max(1, Math.min(span.rowSpan, page.gridRows));
    const slot = freeCell(colSpan, rowSpan);
    if (!slot) {
      onNotice("error", "No free space on this page for that widget.");
      return;
    }
    onAdd({
      itemType: "WIDGET",
      col: slot.col,
      row: slot.row,
      colSpan,
      rowSpan,
      referenceId: `builtin:${kind}`,
      widgetKind: kind,
      allowOverlap: true,
    });
    setPaletteOpen(false);
  };

  const addApp = (packageName: string) => {
    const slot = freeCell(1, 1);
    if (!slot) {
      onNotice("error", "No free space on this page for another shortcut.");
      return;
    }
    onAdd({
      itemType: "APP_SHORTCUT",
      col: slot.col,
      row: slot.row,
      colSpan: 1,
      rowSpan: 1,
      referenceId: packageName,
      allowOverlap: false,
    });
    setPaletteOpen(false);
  };

  const addSystemWidget = (provider: string, minColSpan: number, minRowSpan: number) => {
    if (!page) return;
    const colSpan = Math.max(1, Math.min(minColSpan, page.gridCols));
    const rowSpan = Math.max(1, Math.min(minRowSpan, page.gridRows));
    const slot = freeCell(colSpan, rowSpan);
    if (!slot) {
      onNotice("error", "No free space on this page for that widget.");
      return;
    }
    onAdd({
      itemType: "WIDGET",
      col: slot.col,
      row: slot.row,
      colSpan,
      rowSpan,
      referenceId: provider,
      allowOverlap: false,
    });
    setPaletteOpen(false);
  };

  const addCustomWidget = (widget: CustomWidgetDefinition) => {
    if (!page) return;
    const colSpan = Math.max(1, Math.min(widget.colSpan, page.gridCols));
    const rowSpan = Math.max(1, Math.min(widget.rowSpan, page.gridRows));
    const slot = freeCell(colSpan, rowSpan);
    if (!slot) {
      onNotice("error", "No free space on this page for that widget.");
      return;
    }
    onAdd({
      itemType: "WIDGET",
      col: slot.col,
      row: slot.row,
      colSpan,
      rowSpan,
      referenceId: `custom:${widget.id}`,
      allowOverlap: widget.allowOverlap !== false,
    });
    setPaletteOpen(false);
  };

  const beginDrag = (event: ReactPointerEvent<HTMLDivElement>, item: GridItem, index: number, kind: DragState["kind"]) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    onSelect(index);
    dragRef.current = {
      kind,
      index,
      startX: event.clientX,
      startY: event.clientY,
      col: item.col,
      row: item.row,
      colSpan: item.colSpan,
      rowSpan: item.rowSpan,
      next: { col: item.col, row: item.row, colSpan: item.colSpan, rowSpan: item.rowSpan },
      moved: false,
    };
    setPreview({ index, col: item.col, row: item.row, colSpan: item.colSpan, rowSpan: item.rowSpan });
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort; the drag still tracks without it.
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !page) return;
    event.stopPropagation();
    const dCol = Math.round((event.clientX - drag.startX) / Math.max(metrics.cellW, 1));
    const dRow = Math.round((event.clientY - drag.startY) / Math.max(metrics.cellH, 1));
    if (Math.abs(dCol) + Math.abs(dRow) > 0) drag.moved = true;

    if (drag.kind === "move") {
      const col = Math.min(Math.max(1, drag.col + dCol), page.gridCols - drag.colSpan + 1);
      const row = Math.min(Math.max(1, drag.row + dRow), page.gridRows - drag.rowSpan + 1);
      drag.next = { col, row, colSpan: drag.colSpan, rowSpan: drag.rowSpan };
      setPreview({ index: drag.index, ...drag.next });
    } else {
      const colSpan = Math.min(Math.max(1, drag.colSpan + dCol), page.gridCols - drag.col + 1);
      const rowSpan = Math.min(Math.max(1, drag.rowSpan + dRow), page.gridRows - drag.row + 1);
      drag.next = { col: drag.col, row: drag.row, colSpan, rowSpan };
      setPreview({ index: drag.index, ...drag.next });
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || !drag.moved) {
      setPreview(null);
      return;
    }
    event.stopPropagation();
    const item = layout.items[drag.index];
    if (!item) {
      setPreview(null);
      return;
    }
    const candidate = drag.next;
    const conflict = placementConflict(
      layout.items,
      item.pageCoordX,
      item.pageCoordY,
      {
        ...candidate,
        itemType: item.itemType,
        allowOverlap: item.allowOverlap === true,
      },
      drag.index,
    );
    if (conflict) {
      onNotice(
        "error",
        item.itemType === "APP_SHORTCUT" || conflict.itemType === "APP_SHORTCUT"
          ? "Shortcuts cannot overlap other items."
          : "This widget cannot overlap another item. Turn on overlap in the widget definition first.",
      );
      setPreview(null);
      return;
    }
    onUpdate(drag.index, candidate);
    setPreview(null);
  };

  if (!page) {
    return (
      <div className="grid h-full place-items-center bg-[#080808] p-8 text-center">
        <div className="max-w-xs">
          <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-[#6b6157]">Page grid</p>
          <p className="mt-2 text-sm text-[#a8a29a]">Select a page on the map to place widgets and apps.</p>
        </div>
      </div>
    );
  }

  const apps = (inventory?.apps ?? []).filter((app) =>
    query.trim().length === 0
      ? true
      : app.label.toLowerCase().includes(query.trim().toLowerCase()) ||
        app.packageName.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = selectedIndex !== null ? layout.items[selectedIndex] : null;

  const applyGeometry = (patch: Partial<Pick<GridItem, "col" | "row" | "colSpan" | "rowSpan">>) => {
    if (!selected || selectedIndex === null) return;
    const next = {
      col: patch.col ?? selected.col,
      row: patch.row ?? selected.row,
      colSpan: patch.colSpan ?? selected.colSpan,
      rowSpan: patch.rowSpan ?? selected.rowSpan,
    };
    if (![next.col, next.row, next.colSpan, next.rowSpan].every((value) => Number.isFinite(value))) return;

    next.colSpan = Math.max(1, Math.min(Math.round(next.colSpan), page.gridCols));
    next.rowSpan = Math.max(1, Math.min(Math.round(next.rowSpan), page.gridRows));
    next.col = Math.max(1, Math.min(Math.round(next.col), page.gridCols - next.colSpan + 1));
    next.row = Math.max(1, Math.min(Math.round(next.row), page.gridRows - next.rowSpan + 1));

    const conflict = placementConflict(
      layout.items,
      selected.pageCoordX,
      selected.pageCoordY,
      {
        ...next,
        itemType: selected.itemType,
        allowOverlap: selected.allowOverlap === true,
      },
      selectedIndex,
    );
    if (conflict) {
      onNotice(
        "error",
        selected.itemType === "APP_SHORTCUT" || conflict.itemType === "APP_SHORTCUT"
          ? "Shortcuts cannot overlap other items."
          : "That rectangle would overlap another widget.",
      );
      return;
    }

    if (
      next.col === selected.col &&
      next.row === selected.row &&
      next.colSpan === selected.colSpan &&
      next.rowSpan === selected.rowSpan
    ) {
      return;
    }
    onUpdate(selectedIndex, next);
  };

  return (
    <div className="flex h-full min-h-0 bg-[#080808]">
      {paletteOpen && (
        <button
          type="button"
          aria-label="Close widget palette"
          className="fixed inset-0 z-30 cursor-default bg-black/60 md:hidden"
          onClick={() => setPaletteOpen(false)}
        />
      )}

      <div
        className={`${
          paletteOpen ? "flex" : "hidden"
        } fixed inset-y-0 left-0 z-40 w-[min(18rem,calc(100vw-3rem))] shrink-0 flex-col overflow-y-auto border-r border-[#1e1e1e] bg-[#0b0b0b] md:static md:z-auto md:flex md:w-60`}
      >
        <div className="flex items-center justify-between border-b border-[#1e1e1e] px-3 py-2 md:hidden">
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#6b6157]">Add to page</span>
          <button
            type="button"
            className="rounded-lg border border-[#3a3a3a] bg-[#141414] px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
            onClick={() => setPaletteOpen(false)}
          >
            Close
          </button>
        </div>
        <div className="hidden border-b border-[#1e1e1e] px-3 py-2.5 md:block">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#6b6157]">Add to page</p>
          <p className="mt-1 truncate text-xs text-[#c9c4bb]">{page.title || `Page ${page.coordX},${page.coordY}`}</p>
        </div>

        <div className="space-y-1.5 border-b border-[#1e1e1e] p-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6b6157]">Built-in widgets</p>
          {(["APP_LIST", "CLOCK", "PAGE_INFO"] as BuiltInWidgetKind[]).map((kind) => {
            const enabled = inventory ? inventory.builtInWidgets.includes(kind) : true;
            return (
              <button
                key={kind}
                type="button"
                disabled={!enabled}
                className="flex w-full items-center justify-between rounded-lg border border-[#2f2f2f] bg-[#121212] px-2.5 py-1.5 text-left transition hover:border-[#e6e2d8] disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => addBuiltIn(kind)}
              >
                <span className="text-xs text-[#ededed]">{kind}</span>
                <span className="font-mono text-[9px] text-[#6b6157]">
                  {BUILTIN_SPANS[kind].colSpan}×{BUILTIN_SPANS[kind].rowSpan}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-1.5 border-b border-[#1e1e1e] p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6b6157]">
              Apps {inventory ? `(${inventory.apps.length})` : ""}
            </p>
            <input
              className="w-full rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2 py-1 text-[11px] text-[#ededed] outline-none focus:border-[#e6e2d8]"
              placeholder="Search apps"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {!inventory ? (
            <p className="px-3 py-3 text-[10px] leading-relaxed text-[#6b6157]">
              Import a device inventory to place real apps. Until then you can still place built-in widgets.
            </p>
          ) : (
            <ul className="min-h-0 flex-1 divide-y divide-[#141414] overflow-y-auto">
              {apps.map((app) => {
                const visual = shortcutVisual(app.packageName, app.label);
                return (
                <li key={app.packageName}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left transition hover:bg-[#161616]"
                    onClick={() => addApp(app.packageName)}
                  >
                    <span
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-md border text-[10px] font-semibold"
                      style={visual.style}
                    >
                      {visual.initial}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] text-[#ededed]">{app.label}</span>
                      <span className="block truncate font-mono text-[8px] text-[#6b6157]">{app.packageName}</span>
                    </span>
                  </button>
                </li>
                );
              })}
              {apps.length === 0 && (
                <li className="px-3 py-2 text-[10px] text-[#6b6157]">No apps match that search.</li>
              )}
            </ul>
          )}
        </div>

        {inventory && inventory.systemWidgets.length > 0 && (
          <div className="space-y-1.5 border-t border-[#1e1e1e] p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6b6157]">System widgets</p>
            {inventory.systemWidgets.map((widget) => (
              <button
                key={widget.provider}
                type="button"
                title={widget.provider}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#2f2f2f] bg-[#121212] px-2.5 py-1.5 text-left transition hover:border-[#e6e2d8]"
                onClick={() => addSystemWidget(widget.provider, widget.minColSpan, widget.minRowSpan)}
              >
                <span className="min-w-0 truncate text-[11px] text-[#ededed]">{widget.label}</span>
                <span className="shrink-0 font-mono text-[9px] text-[#6b6157]">
                  {widget.minColSpan}×{widget.minRowSpan}
                </span>
              </button>
            ))}
          </div>
        )}

        {bundle && bundle.widgets.length > 0 && (
          <div className="space-y-1.5 border-t border-[#1e1e1e] p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6b6157]">Custom widgets</p>
            {bundle.widgets.map((widget) => (
              <button
                key={widget.id}
                type="button"
                title={`custom:${widget.id}`}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#2f2f2f] bg-[#121212] px-2.5 py-1.5 text-left transition hover:border-[#e6e2d8]"
                onClick={() => addCustomWidget(widget)}
              >
                <span className="min-w-0 truncate text-[11px] text-[#ededed]">{widget.name || widget.id}</span>
                <span className="shrink-0 font-mono text-[9px] text-[#6b6157]">
                  {widget.colSpan}×{widget.rowSpan}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#1e1e1e] bg-[#0b0b0b] px-3 py-1.5 md:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <select
              aria-label="Switch page"
              value={page.pageId}
              onChange={(event) => onSelectPage(Number(event.target.value))}
              className="max-w-32 rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2 py-1 font-mono text-[10px] text-[#c9c4bb] outline-none focus:border-[#e6e2d8] md:hidden"
            >
              {layout.pages.map((entry) => (
                <option key={entry.pageId} value={entry.pageId}>
                  {entry.title || `Page ${entry.coordX},${entry.coordY}`}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="rounded-lg border border-[#e6e2d8] bg-[#e6e2d8]/10 px-2 py-1 font-mono text-[10px] text-[#ededed] transition hover:bg-[#e6e2d8] hover:text-[#080808] md:hidden"
              onClick={() => setPaletteOpen(true)}
            >
              + Add
            </button>
            <span className="hidden font-mono text-[10px] text-[#6b6157] sm:inline">
              {page.coordX},{page.coordY} · {page.gridCols}×{page.gridRows}
            </span>
            <span className="hidden font-mono text-[10px] text-[#6b6157] sm:inline">· {pageItems.length} items</span>
            <span className="hidden font-mono text-[9px] text-[#4a4a4a] lg:inline">
              · Arrows nudge, Delete removes
            </span>
          </div>
          {selected && selectedIndex !== null && (
            <div className="flex items-center gap-1.5">
              <span className="hidden max-w-40 truncate font-mono text-[10px] text-[#a8a29a] lg:inline">
                {itemTitle(selected)}
              </span>
              <button
                type="button"
                className="rounded-lg border border-[#3a3a3a] bg-[#141414] px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
                onClick={() => onCopy(selectedIndex)}
              >
                Copy
              </button>
              <button
                type="button"
                className="rounded-lg border border-[#4a1f1f] bg-[#1c0f0f] px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-[#ef4444] transition hover:border-[#ef4444]"
                onClick={() => onDelete(selectedIndex)}
              >
                Delete
              </button>
            </div>
          )}
          <button
            type="button"
            disabled={!copiedLabel}
            title={copiedLabel ? `Paste ${copiedLabel}` : "Copy an item first"}
            className="rounded-lg border border-[#3a3a3a] bg-[#141414] px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8] disabled:cursor-not-allowed disabled:opacity-40"
            onClick={onPaste}
          >
            Paste
          </button>
        </div>

        {selected && selectedIndex !== null && (
          <div className="flex flex-wrap items-end gap-2 border-b border-[#1e1e1e] bg-[#0b0b0b] px-3 py-2 md:px-4">
            <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6b6157]">Exact placement</span>
            {(
              [
                { key: "col", label: "Column", value: selected.col, min: 1, max: page.gridCols },
                { key: "row", label: "Row", value: selected.row, min: 1, max: page.gridRows },
                { key: "colSpan", label: "Width", value: selected.colSpan, min: 1, max: page.gridCols },
                { key: "rowSpan", label: "Height", value: selected.rowSpan, min: 1, max: page.gridRows },
              ] as const
            ).map((field) => (
              <label key={field.key} className="flex items-center gap-1.5">
                <span className="font-mono text-[9px] uppercase tracking-wider text-[#8a837a]">{field.label}</span>
                <input
                  type="number"
                  aria-label={`${field.label} of selected item`}
                  value={field.value}
                  min={field.min}
                  max={field.max}
                  className="w-14 rounded-lg border border-[#2f2f2f] bg-[#111111] px-1.5 py-1 font-mono text-[10px] text-[#ededed] outline-none focus:border-[#e6e2d8]"
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) => {
                    const value = event.currentTarget.valueAsNumber;
                    if (Number.isFinite(value)) applyGeometry({ [field.key]: value });
                  }}
                />
              </label>
            ))}
            <span className="pb-1 font-mono text-[9px] text-[#4a4a4a]">
              {page.gridCols}×{page.gridRows} grid
            </span>
          </div>
        )}

        {selected &&
          selectedIndex !== null &&
          (selected.widgetKind === "APP_LIST" || selected.referenceId === "builtin:APP_LIST") && (
            <AppListMembership
              value={selected.appListPackages ?? undefined}
              apps={inventory?.apps ?? []}
              onChange={(next) => onUpdate(selectedIndex, { appListPackages: next })}
            />
          )}

        <div ref={frameRef} className="relative grid min-h-0 flex-1 place-items-center overflow-hidden p-6">
          <div
            tabIndex={0}
            className="relative rounded-[18px] border-2 border-[#2f2f2f] bg-[#0b0b0b] outline-none focus-visible:border-[#e6e2d8]"
            style={{ width: metrics.width, height: metrics.height }}
            onPointerDown={() => onSelect(null)}
            onKeyDown={(event) => {
              if ((event.key === "Delete" || event.key === "Backspace") && selectedIndex !== null) {
                event.preventDefault();
                onDelete(selectedIndex);
              }
            }}
          >
            <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
              <defs>
                <pattern
                  id="page-grid"
                  width={metrics.cellW}
                  height={metrics.cellH}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={`M ${metrics.cellW} 0 V ${metrics.height} M 0 ${metrics.cellH} H ${metrics.width}`}
                    stroke="#1c1c1c"
                    strokeWidth="1"
                    fill="none"
                  />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#page-grid)" />
            </svg>

            {pageItems.map(({ item, index }) => {
              const active = preview?.index === index ? preview : null;
              const col = active?.col ?? item.col;
              const row = active?.row ?? item.row;
              const colSpan = active?.colSpan ?? item.colSpan;
              const rowSpan = active?.rowSpan ?? item.rowSpan;
              const isSelected = selectedIndex === index;
              const kind = item.widgetKind ?? (item.referenceId.startsWith("builtin:") ? item.referenceId.slice(8) : null);
              const shortcut =
                item.itemType === "APP_SHORTCUT"
                  ? shortcutVisual(item.referenceId, appLabels.get(item.referenceId))
                  : null;
              return (
                <div
                  key={index}
                  role="button"
                  tabIndex={0}
                  aria-label={`Item ${itemTitle(item)} at ${item.col},${item.row}`}
                  className={`absolute cursor-grab select-none overflow-hidden rounded-[7px] border-2 p-1 transition-colors ${
                    isSelected
                      ? "border-[#e6e2d8] bg-[#1d1d1d] shadow-[0_0_0_2px_rgba(230,226,216,0.2)]"
                      : "border-[#3a3a3a] bg-[#171717] hover:border-[#6b6157]"
                  }`}
                  style={{
                    left: (col - 1) * metrics.cellW + 1,
                    top: (row - 1) * metrics.cellH + 1,
                    width: colSpan * metrics.cellW - 2,
                    height: rowSpan * metrics.cellH - 2,
                  }}
                  onPointerDown={(event) => beginDrag(event, item, index, "move")}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={() => {
                    dragRef.current = null;
                    setPreview(null);
                  }}
                >
                  <div className="flex h-full flex-col justify-between">
                    <div className="flex items-start justify-between gap-1">
                      <span className="truncate text-[9px] font-medium leading-tight text-[#ededed]">
                        {item.itemType === "APP_SHORTCUT" ? "App" : (kind ?? itemTitle(item))}
                      </span>
                      {shortcut && (
                        <span
                          className="grid h-4 w-4 shrink-0 place-items-center rounded border text-[8px] font-semibold"
                          style={shortcut.style}
                        >
                          {shortcut.initial}
                        </span>
                      )}
                      {item.referenceId.startsWith("custom:") &&
                        !(bundle?.widgets ?? []).some((widget) => widget.id === item.referenceId.slice(7)) && (
                          <span className="shrink-0 rounded bg-[#3a1414] px-1 py-0.5 font-mono text-[7px] uppercase tracking-wider text-[#ef4444]">
                            Missing
                          </span>
                        )}
                    </div>
                    <span className="truncate font-mono text-[7px] leading-tight text-[#6b6157]">
                      {item.referenceId.startsWith("builtin:") ? item.referenceId : itemTitle(item)}
                    </span>
                  </div>

                  {isSelected && (
                    <div
                      className="absolute bottom-0 right-0 h-3 w-3 cursor-nwse-resize rounded-tl border-l border-t border-[#e6e2d8] bg-[#e6e2d8]"
                      onPointerDown={(event) => beginDrag(event, item, index, "resize")}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
