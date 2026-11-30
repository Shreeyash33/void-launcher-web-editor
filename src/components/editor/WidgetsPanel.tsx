"use client";

import { formatBytes, widgetPayloadBytes, type BundleIssue } from "@/lib/bundle";
import type { WidgetBundle } from "@/lib/model";

interface WidgetsPanelProps {
  bundle: WidgetBundle | null;
  issues: BundleIssue[];
  onImport: () => void;
  onExport: () => void;
  onClear: () => void;
}

export function WidgetsPanel({ bundle, issues, onImport, onExport, onClear }: WidgetsPanelProps) {
  const errors = issues.filter((issue) => issue.severity === "error");
  const warnings = issues.filter((issue) => issue.severity === "warning");

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-[#0e0e0e]">
      <div className="border-b border-[#1e1e1e] px-4 py-4">
        <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-[#6b6157]">Widgets</p>
        <h2 className="mt-1 text-sm font-semibold text-[#ededed]">
          {bundle ? `${bundle.widgets.length} custom ${bundle.widgets.length === 1 ? "widget" : "widgets"}` : "No bundle loaded"}
        </h2>
        <p className="mt-1 text-[10px] leading-relaxed text-[#6b6157]">
          The bundle sidecar defines <span className="font-mono">custom:&lt;id&gt;</span> widgets. Layout items
          referencing a missing definition stay in the layout as placeholders.
        </p>
      </div>

      <div className="flex gap-1.5 border-b border-[#1e1e1e] px-4 py-3">
        <button
          type="button"
          className="flex-1 rounded-lg border border-[#3a3a3a] bg-[#141414] px-2 py-1.5 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
          onClick={onImport}
        >
          Import
        </button>
        <button
          type="button"
          disabled={!bundle}
          className="flex-1 rounded-lg border border-[#3a3a3a] bg-[#141414] px-2 py-1.5 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8] disabled:cursor-not-allowed disabled:opacity-40"
          onClick={onExport}
        >
          Export
        </button>
        <button
          type="button"
          disabled={!bundle}
          className="rounded-lg border border-[#3a3a3a] bg-[#141414] px-2 py-1.5 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#ef4444] hover:text-[#ef4444] disabled:cursor-not-allowed disabled:opacity-40"
          onClick={onClear}
        >
          Clear
        </button>
      </div>

      {(errors.length > 0 || warnings.length > 0) && (
        <ul className="divide-y divide-[#1a1a1a] border-b border-[#1e1e1e]">
          {issues.map((issue, index) => (
            <li key={`${issue.code}-${index}`} className="px-4 py-2">
              <span
                className={`block font-mono text-[9px] uppercase tracking-[0.12em] ${
                  issue.severity === "error" ? "text-[#ef4444]" : "text-[#d9a441]"
                }`}
              >
                {issue.code.replaceAll(" ", " · ")}
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-[#c9c4bb]">{issue.message}</span>
            </li>
          ))}
        </ul>
      )}

      {!bundle ? (
        <div className="px-4 py-4 text-[11px] leading-relaxed text-[#a8a29a]">
          Import <span className="font-mono text-[#e6e2d8]">voidlauncher-widgets.json</span> exported from the phone
          to place custom widgets on the grid. A layout-only import works without it.
        </div>
      ) : bundle.widgets.length === 0 ? (
        <div className="px-4 py-4 text-[11px] leading-relaxed text-[#a8a29a]">
          This bundle is valid but empty. The launcher exports an empty bundle on purpose so export → import →
          export stays stable.
        </div>
      ) : (
        <ul className="divide-y divide-[#1a1a1a]">
          {bundle.widgets.map((widget) => (
            <li key={widget.id} className="px-4 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-xs text-[#ededed]">{widget.name || widget.id}</span>
                <span className="shrink-0 rounded bg-[#202020] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-[#a8a29a]">
                  {widget.runtime}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[9px] text-[#6b6157]">
                <span className="truncate">{widget.id}</span>
                <span className="shrink-0">
                  {widget.colSpan}×{widget.rowSpan} · {formatBytes(widgetPayloadBytes(widget))}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-auto px-4 py-3 text-[10px] leading-relaxed text-[#4a4a4a]">
        Widget authoring (HTML/CSS/JS editing with live preview) is a later step. For now the bundle is imported,
        validated and placed as-is.
      </p>
    </div>
  );
}
