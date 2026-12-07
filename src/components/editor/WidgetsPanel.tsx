"use client";

import { useState } from "react";
import { formatBytes, widgetPayloadBytes, type BundleIssue } from "@/lib/bundle";
import type { CustomWidgetDefinition, WidgetBundle } from "@/lib/model";
import { WIDGET_TEMPLATES, widgetFromTemplate } from "@/lib/widgetTemplates";
import { WidgetEditorDialog } from "./WidgetEditorDialog";

interface WidgetsPanelProps {
  bundle: WidgetBundle | null;
  issues: BundleIssue[];
  missingRefs: string[];
  onImport: () => void;
  onExport: () => void;
  onClear: () => void;
  onChange: (bundle: WidgetBundle) => void;
  onRename: (oldId: string, newId: string) => void;
}

function nextWidgetId(widgets: CustomWidgetDefinition[]): string {
  let index = 1;
  while (widgets.some((widget) => widget.id === `widget-${index}`)) index += 1;
  return `widget-${index}`;
}

function copyWidgetId(widgets: CustomWidgetDefinition[], sourceId: string): string {
  const base = sourceId.slice(0, 48);
  let candidate = `${base}-copy`;
  let index = 2;
  while (widgets.some((widget) => widget.id === candidate)) {
    candidate = `${base}-copy-${index}`;
    index += 1;
  }
  return candidate;
}

function newWidget(widgets: CustomWidgetDefinition[]): CustomWidgetDefinition {
  return {
    id: nextWidgetId(widgets),
    name: "New widget",
    runtime: "WEBVIEW",
    colSpan: 4,
    rowSpan: 2,
    minColSpan: 1,
    minRowSpan: 1,
    allowResize: true,
    allowOverlap: true,
    html: '<div class="widget">\n  <h2>Hello</h2>\n  <p>Edit this widget</p>\n</div>',
    css: ".widget {\n  padding: 16px;\n  font-family: system-ui, sans-serif;\n}\n\nh2 { margin: 0 0 4px; font-size: 20px; }\np { margin: 0; opacity: 0.7; }",
    js: "",
  };
}

export function WidgetsPanel({
  bundle,
  issues,
  missingRefs,
  onImport,
  onExport,
  onClear,
  onChange,
  onRename,
}: WidgetsPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const errors = issues.filter((issue) => issue.severity === "error");
  const warnings = issues.filter((issue) => issue.severity === "warning");
  const widgets = bundle?.widgets ?? [];
  const editing = widgets.find((widget) => widget.id === editingId) ?? null;

  const createWidget = (id?: string) => {
    const widget = id ? { ...newWidget(widgets), id } : newWidget(widgets);
    onChange({ version: 1, widgets: [...widgets, widget] });
    setEditingId(widget.id);
  };

  const createFromTemplate = (templateKey: string) => {
    const template = WIDGET_TEMPLATES.find((entry) => entry.key === templateKey);
    if (!template) return;
    const widget = widgetFromTemplate(template, widgets.map((entry) => entry.id));
    onChange({ version: 1, widgets: [...widgets, widget] });
    setEditingId(widget.id);
    setTemplatesOpen(false);
  };

  const updateWidget = (id: string, patch: Partial<CustomWidgetDefinition>) => {
    if (!bundle) return;
    onChange({ ...bundle, widgets: bundle.widgets.map((widget) => (widget.id === id ? { ...widget, ...patch } : widget)) });
  };

  const renameWidget = (oldId: string, nextId: string) => {
    if (!bundle) return;
    onChange({ ...bundle, widgets: bundle.widgets.map((widget) => (widget.id === oldId ? { ...widget, id: nextId } : widget)) });
    onRename(oldId, nextId);
    setEditingId(nextId);
  };

  const duplicateWidget = (id: string) => {
    if (!bundle) return;
    const source = bundle.widgets.find((widget) => widget.id === id);
    if (!source) return;
    const copy = { ...source, id: copyWidgetId(bundle.widgets, id), name: `${source.name} copy` };
    onChange({ ...bundle, widgets: [...bundle.widgets, copy] });
    setEditingId(copy.id);
  };

  const moveWidget = (id: string, delta: number) => {
    if (!bundle) return;
    const index = bundle.widgets.findIndex((widget) => widget.id === id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= bundle.widgets.length) return;
    const next = [...bundle.widgets];
    const [widget] = next.splice(index, 1);
    next.splice(target, 0, widget);
    onChange({ ...bundle, widgets: next });
  };

  const deleteWidget = (id: string) => {
    if (!bundle) return;
    onChange({ ...bundle, widgets: bundle.widgets.filter((widget) => widget.id !== id) });
    setEditingId(null);
  };

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-[#0e0e0e]">
      <div className="border-b border-[#1e1e1e] px-4 py-4">
        <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-[#6b6157]">Widgets</p>
        <h2 className="mt-1 text-sm font-semibold text-[#ededed]">
          {bundle
            ? `${bundle.widgets.length} custom ${bundle.widgets.length === 1 ? "widget" : "widgets"}`
            : "No bundle loaded"}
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
          className={`rounded-lg border px-2 py-1.5 font-mono text-[9px] uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-40 ${
            confirmClear
              ? "border-[#ef4444] bg-[#ef4444]/15 text-[#ef4444]"
              : "border-[#3a3a3a] bg-[#141414] text-[#a8a29a] hover:border-[#ef4444] hover:text-[#ef4444]"
          }`}
          onClick={() => {
            if (confirmClear) {
              setConfirmClear(false);
              onClear();
            } else {
              setConfirmClear(true);
            }
          }}
          onBlur={() => setConfirmClear(false)}
        >
          {confirmClear ? "Confirm" : "Clear"}
        </button>
      </div>

      <div className="space-y-2 border-b border-[#1e1e1e] px-4 py-3">
        <button
          type="button"
          className="w-full rounded-lg border border-[#e6e2d8] bg-[#e6e2d8]/10 px-2 py-2 font-mono text-[9px] uppercase tracking-wider text-[#ededed] transition hover:bg-[#e6e2d8] hover:text-[#080808]"
          onClick={() => createWidget()}
        >
          + New widget
        </button>
        <button
          type="button"
          aria-expanded={templatesOpen}
          className="flex w-full items-center justify-between rounded-lg border border-[#3a3a3a] bg-[#141414] px-2 py-2 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
          onClick={() => setTemplatesOpen((open) => !open)}
        >
          <span>Starter templates</span>
          <span aria-hidden className="text-[10px] leading-none">{templatesOpen ? "−" : "+"}</span>
        </button>
        {templatesOpen && (
          <div className="space-y-1.5">
            <p className="text-[10px] leading-relaxed text-[#6b6157]">
              Self-contained widgets you can edit immediately. No network, storage or bridge access.
            </p>
            {WIDGET_TEMPLATES.map((template) => (
              <button
                key={template.key}
                type="button"
                className="flex w-full items-start justify-between gap-2 rounded-lg border border-[#2f2f2f] bg-[#121212] px-2.5 py-2 text-left transition hover:border-[#e6e2d8]"
                onClick={() => createFromTemplate(template.key)}
              >
                <span className="min-w-0">
                  <span className="block text-[11px] text-[#ededed]">{template.name}</span>
                  <span className="mt-0.5 block text-[9px] leading-snug text-[#6b6157]">{template.description}</span>
                </span>
                <span className="shrink-0 font-mono text-[9px] text-[#6b6157]">
                  {template.colSpan}×{template.rowSpan}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {missingRefs.length > 0 && (
        <div className="border-b border-[#1e1e1e] bg-[#1a1210] px-4 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#d9a441]">
            Missing widget{missingRefs.length === 1 ? "" : "s"} · {missingRefs.length}
          </p>
          <p className="mt-1 text-[11px] leading-snug text-[#c9c4bb]">
            The layout references {missingRefs.length === 1 ? "a widget" : "widgets"} that this bundle does not
            define. Placeholders stay in place until you create or import them.
          </p>
          <ul className="mt-2 space-y-1.5">
            {missingRefs.map((id) => (
              <li key={id} className="flex items-center justify-between gap-2 rounded-lg border border-[#2f2f2f] bg-[#141414] px-2 py-1.5">
                <span className="min-w-0 truncate font-mono text-[10px] text-[#e6e2d8]">custom:{id}</span>
                <button
                  type="button"
                  className="shrink-0 rounded border border-[#e6e2d8] bg-[#e6e2d8]/10 px-2 py-0.5 font-mono text-[8px] uppercase tracking-wider text-[#ededed] transition hover:bg-[#e6e2d8] hover:text-[#080808]"
                  onClick={() => createWidget(id)}
                >
                  Create
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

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

      {widgets.length === 0 ? (
        <div className="px-4 py-4 text-[11px] leading-relaxed text-[#a8a29a]">
          {bundle
            ? "This bundle is valid but empty. Start from a template, use New widget to author one, or import voidlauncher-widgets.json from the phone."
            : "Import voidlauncher-widgets.json exported from the phone, start from a starter template, or use New widget. A layout-only import works without it."}
        </div>
      ) : (
        <ul className="divide-y divide-[#1a1a1a]">
          {widgets.map((widget, index) => (
            <li key={widget.id} className="flex items-stretch">
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 text-left transition hover:bg-[#151515]"
                onClick={() => setEditingId(widget.id)}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs text-[#ededed]">{widget.name || widget.id}</span>
                  <span className="mt-0.5 block truncate font-mono text-[9px] text-[#6b6157]">
                    {widget.id} · {widget.colSpan}×{widget.rowSpan} · {formatBytes(widgetPayloadBytes(widget))}
                  </span>
                </span>
                <span className="shrink-0 rounded bg-[#202020] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-[#a8a29a]">
                  {widget.runtime}
                </span>
              </button>
              <div className="flex shrink-0 flex-col justify-center gap-0.5 border-l border-[#1a1a1a] px-1">
                <button
                  type="button"
                  aria-label={`Move ${widget.name || widget.id} up`}
                  disabled={index === 0}
                  className="rounded px-1 font-mono text-[10px] leading-4 text-[#6b6157] transition hover:bg-[#202020] hover:text-[#e6e2d8] disabled:cursor-not-allowed disabled:opacity-30"
                  onClick={() => moveWidget(widget.id, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label={`Move ${widget.name || widget.id} down`}
                  disabled={index === widgets.length - 1}
                  className="rounded px-1 font-mono text-[10px] leading-4 text-[#6b6157] transition hover:bg-[#202020] hover:text-[#e6e2d8] disabled:cursor-not-allowed disabled:opacity-30"
                  onClick={() => moveWidget(widget.id, 1)}
                >
                  ↓
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-auto px-4 py-3 text-[10px] leading-relaxed text-[#4a4a4a]">
        Widgets run in the launcher&apos;s sandboxed WebView. Keep HTML, CSS and JavaScript inline and under 256 KB.
      </p>

      {editing && (
        <WidgetEditorDialog
          widget={editing}
          existingIds={widgets.map((widget) => widget.id).filter((id) => id !== editing.id)}
          issues={issues}
          onChange={(patch) => updateWidget(editing.id, patch)}
          onRename={(nextId) => renameWidget(editing.id, nextId)}
          onDuplicate={() => duplicateWidget(editing.id)}
          onDelete={() => deleteWidget(editing.id)}
          onClose={() => setEditingId(null)}
        />
      )}
    </div>
  );
}
