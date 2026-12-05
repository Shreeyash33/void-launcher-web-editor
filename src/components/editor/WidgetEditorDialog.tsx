"use client";

import { useEffect, useMemo, useState } from "react";
import { formatBytes, widgetPayloadBytes, type BundleIssue } from "@/lib/bundle";
import type { CustomWidgetDefinition } from "@/lib/model";
import { useFocusTrap } from "./useFocusTrap";

const ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;
const MAX_PAYLOAD_BYTES = 256 * 1024;
const INPUT_CLASS =
  "w-full rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2 py-1.5 text-[11px] text-[#ededed] outline-none focus:border-[#e6e2d8]";

type CodeTab = "html" | "css" | "js";

interface WidgetEditorDialogProps {
  widget: CustomWidgetDefinition;
  existingIds: string[];
  issues: BundleIssue[];
  onChange: (patch: Partial<CustomWidgetDefinition>) => void;
  onRename: (id: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
}

function buildPreview(widget: CustomWidgetDefinition): string {
  const js = (widget.js ?? "").replace(/<\/script/gi, "<\\/script");
  return [
    "<!doctype html><html><head><meta charset='utf-8'>",
    "<meta http-equiv='Content-Security-Policy' content=\"default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; script-src 'unsafe-inline'\">",
    "<style>html,body{margin:0;min-height:100%;background:transparent;color:#ededed;font-family:system-ui,-apple-system,sans-serif}body{box-sizing:border-box}",
    widget.css ?? "",
    "</style></head><body>",
    widget.html,
    `<script>${js}</script></body></html>`,
  ].join("");
}

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const parsed = Number.parseInt(draft, 10);
    const next = Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : value;
    setDraft(String(next));
    if (next !== value) onChange(next);
  };
  return (
    <label className="block space-y-1">
      <span className="flex items-center justify-between text-[10px] text-[#a8a29a]">
        <span>{label}</span>
        <span className="font-mono text-[9px] text-[#6b6157]">{min}–{max}</span>
      </span>
      <input
        type="number"
        min={min}
        max={max}
        value={draft}
        className={INPUT_CLASS}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            setDraft(String(value));
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

export function WidgetEditorDialog({
  widget,
  existingIds,
  issues,
  onChange,
  onRename,
  onDuplicate,
  onDelete,
  onClose,
}: WidgetEditorDialogProps) {
  const dialogRef = useFocusTrap(onClose);
  const [tab, setTab] = useState<CodeTab>("html");
  const [idDraft, setIdDraft] = useState(widget.id);
  const [idError, setIdError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [previewSrc, setPreviewSrc] = useState(() => buildPreview(widget));

  useEffect(() => {
    setIdDraft(widget.id);
    setIdError(null);
  }, [widget.id]);

  useEffect(() => {
    const timer = setTimeout(() => setPreviewSrc(buildPreview(widget)), 300);
    return () => clearTimeout(timer);
  }, [widget.html, widget.css, widget.js]);

  const bytes = widgetPayloadBytes(widget);
  const ratio = widget.colSpan / Math.max(1, widget.rowSpan);
  const previewWidth = Math.min(520, Math.round(220 * ratio));
  const widgetIssues = useMemo(
    () => issues.filter((issue) => issue.widgetId === widget.id),
    [issues, widget.id],
  );

  const commitId = () => {
    const next = idDraft.trim();
    if (next === widget.id) {
      setIdError(null);
      return;
    }
    if (!ID_PATTERN.test(next)) {
      setIdError("Use 1–64 letters, digits, dots, dashes or underscores.");
      return;
    }
    if (existingIds.includes(next)) {
      setIdError("That ID is already used by another widget.");
      return;
    }
    setIdError(null);
    onRename(next);
  };

  const setColSpan = (value: number) => {
    onChange({ colSpan: value, minColSpan: Math.min(widget.minColSpan ?? 1, value) });
  };
  const setRowSpan = (value: number) => {
    onChange({ rowSpan: value, minRowSpan: Math.min(widget.minRowSpan ?? 1, value) });
  };

  const codeValue = widget[tab] ?? "";
  const byteFor = (key: CodeTab) =>
    new TextEncoder().encode(widget[key] ?? "").length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
      <button
        type="button"
        aria-label="Close widget editor"
        className="absolute inset-0 cursor-default bg-black/75 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="widget-editor-title"
        className="relative z-10 flex h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#2f2f2f] bg-[#0b0b0b] shadow-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#1e1e1e] px-5 py-4">
          <div className="min-w-0">
            <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-[#6b6157]">Custom widget</p>
            <h2 id="widget-editor-title" className="mt-1 truncate text-sm font-semibold text-[#ededed]">
              {widget.name || widget.id}
            </h2>
            <p className="mt-1 font-mono text-[10px] text-[#6b6157]">
              custom:{widget.id} · {widget.colSpan}×{widget.rowSpan} · {formatBytes(bytes)}
            </p>
          </div>
          <button
            type="button"
            className="shrink-0 rounded-lg border border-[#3a3a3a] bg-[#141414] px-2 py-1 font-mono text-[10px] text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-rows-[auto_1fr] md:grid-cols-[300px_1fr] md:grid-rows-1">
          <div className="min-h-0 space-y-3 overflow-y-auto border-b border-[#1e1e1e] p-4 md:border-b-0 md:border-r">
            <label className="block space-y-1">
              <span className="flex items-center justify-between text-[10px] text-[#a8a29a]">
                <span>ID</span>
                <span className="font-mono text-[9px] text-[#6b6157]">stable</span>
              </span>
              <input
                value={idDraft}
                spellCheck={false}
                className={INPUT_CLASS}
                onChange={(event) => setIdDraft(event.target.value)}
                onBlur={commitId}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                  if (event.key === "Escape") {
                    setIdDraft(widget.id);
                    setIdError(null);
                    event.currentTarget.blur();
                  }
                }}
              />
              {idError && <span className="block text-[10px] leading-snug text-[#fca5a5]">{idError}</span>}
            </label>

            <label className="block space-y-1">
              <span className="text-[10px] text-[#a8a29a]">Name</span>
              <input
                value={widget.name}
                className={INPUT_CLASS}
                onChange={(event) => onChange({ name: event.target.value })}
              />
            </label>

            <div className="flex items-center justify-between rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2.5 py-1.5">
              <span className="text-[10px] text-[#a8a29a]">Runtime</span>
              <span className="rounded bg-[#202020] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a]">
                {widget.runtime}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <NumberField label="Cols" value={widget.colSpan} min={1} max={10} onChange={setColSpan} />
              <NumberField label="Rows" value={widget.rowSpan} min={1} max={20} onChange={setRowSpan} />
              <NumberField
                label="Min cols"
                value={widget.minColSpan ?? 1}
                min={1}
                max={widget.colSpan}
                onChange={(value) => onChange({ minColSpan: value })}
              />
              <NumberField
                label="Min rows"
                value={widget.minRowSpan ?? 1}
                min={1}
                max={widget.rowSpan}
                onChange={(value) => onChange({ minRowSpan: value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                role="switch"
                aria-checked={widget.allowResize !== false}
                className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[10px] transition ${
                  widget.allowResize !== false
                    ? "border-[#e6e2d8] bg-[#e6e2d8]/10 text-[#ededed]"
                    : "border-[#2f2f2f] bg-[#0b0b0b] text-[#a8a29a]"
                }`}
                onClick={() => onChange({ allowResize: widget.allowResize === false })}
              >
                Resize
                <span
                  className={`h-2 w-2 rounded-full ${
                    widget.allowResize !== false ? "bg-[#4ade80]" : "bg-[#3a3a3a]"
                  }`}
                />
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={widget.allowOverlap !== false}
                className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[10px] transition ${
                  widget.allowOverlap !== false
                    ? "border-[#e6e2d8] bg-[#e6e2d8]/10 text-[#ededed]"
                    : "border-[#2f2f2f] bg-[#0b0b0b] text-[#a8a29a]"
                }`}
                onClick={() => onChange({ allowOverlap: widget.allowOverlap === false })}
              >
                Overlap
                <span
                  className={`h-2 w-2 rounded-full ${
                    widget.allowOverlap !== false ? "bg-[#4ade80]" : "bg-[#3a3a3a]"
                  }`}
                />
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-[#a8a29a]">
                <span>Payload</span>
                <span className={`font-mono text-[9px] ${bytes > MAX_PAYLOAD_BYTES ? "text-[#ef4444]" : "text-[#6b6157]"}`}>
                  {formatBytes(bytes)} / 256 KB
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#1e1e1e]">
                <div
                  className={`h-full rounded-full ${bytes > MAX_PAYLOAD_BYTES ? "bg-[#ef4444]" : "bg-[#4ade80]"}`}
                  style={{ width: `${Math.min(100, (bytes / MAX_PAYLOAD_BYTES) * 100)}%` }}
                />
              </div>
            </div>

            {widgetIssues.length > 0 && (
              <ul className="space-y-1 rounded-lg border border-[#3a1414] bg-[#160c0c] p-2">
                {widgetIssues.map((issue, index) => (
                  <li key={`${issue.code}-${index}`} className="text-[10px] leading-snug">
                    <span className="block font-mono text-[8px] uppercase tracking-wider text-[#ef4444]">
                      {issue.code.replaceAll(" ", " · ")}
                    </span>
                    <span className="text-[#e0b4b4]">{issue.message}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                className="rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
                onClick={onDuplicate}
              >
                Duplicate
              </button>
              <button
                type="button"
                className={`rounded-lg border px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-wider transition ${
                  confirmDelete
                    ? "border-[#ef4444] bg-[#ef4444]/15 text-[#ef4444]"
                    : "border-[#2f2f2f] bg-[#0b0b0b] text-[#a8a29a] hover:border-[#ef4444] hover:text-[#ef4444]"
                }`}
                onClick={() => {
                  if (confirmDelete) onDelete();
                  else setConfirmDelete(true);
                }}
                onBlur={() => setConfirmDelete(false)}
              >
                {confirmDelete ? "Confirm delete" : "Delete widget"}
              </button>
            </div>
          </div>

          <div className="flex min-h-0 flex-col">
            <div className="shrink-0 border-b border-[#1e1e1e] p-4">
              <div className="flex justify-center">
                <div
                  className="overflow-hidden rounded-lg border border-[#2f2f2f] bg-[#080808]"
                  style={{ width: `min(100%, ${previewWidth}px)`, aspectRatio: `${ratio}` }}
                >
                  <iframe
                    title="Widget preview"
                    className="h-full w-full border-0"
                    sandbox="allow-scripts"
                    srcDoc={previewSrc}
                  />
                </div>
              </div>
              <p className="mt-2 text-center font-mono text-[8px] uppercase tracking-wider text-[#4a4a4a]">
                Sandboxed preview · network blocked
              </p>
            </div>

            <div className="flex shrink-0 border-b border-[#1e1e1e]">
              {(["html", "css", "js"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`flex-1 px-3 py-2 font-mono text-[9px] uppercase tracking-[0.15em] transition ${
                    tab === key ? "text-[#ededed]" : "text-[#6b6157] hover:text-[#a8a29a]"
                  }`}
                  onClick={() => setTab(key)}
                >
                  {key}
                  <span className="ml-1.5 text-[8px] text-[#4a4a4a]">{formatBytes(byteFor(key))}</span>
                </button>
              ))}
            </div>

            <textarea
              value={codeValue}
              spellCheck={false}
              className="min-h-0 flex-1 resize-none bg-[#080808] p-4 font-mono text-[11px] leading-relaxed text-[#d8d2c8] outline-none"
              onChange={(event) => onChange({ [tab]: event.target.value })}
              placeholder={
                tab === "html"
                  ? "<div class='widget'>Hello</div>"
                  : tab === "css"
                    ? ".widget { padding: 16px; }"
                    : "// optional inline JavaScript"
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
