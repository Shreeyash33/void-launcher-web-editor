import type { CustomWidgetDefinition, WidgetBundle } from "./model";

export type BundleSeverity = "error" | "warning";

export interface BundleIssue {
  severity: BundleSeverity;
  code: string;
  message: string;
  widgetId?: string;
}

const ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;
const MAX_PAYLOAD_BYTES = 256 * 1024;
const MAX_SPAN = { col: 10, row: 20 } as const;

function encoder(): TextEncoder {
  return new TextEncoder();
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asInt(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.trunc(value) : fallback;
}

export function createEmptyBundle(): WidgetBundle {
  return { version: 1, widgets: [] };
}

export function normalizeBundle(raw: unknown): WidgetBundle {
  const root = asObject(raw);
  if (!root) return createEmptyBundle();
  const widgets = Array.isArray(root.widgets)
    ? root.widgets
        .map((entry) => asObject(entry))
        .filter((entry): entry is Record<string, unknown> => !!entry)
        .map((entry): CustomWidgetDefinition => ({
          id: asString(entry.id),
          name: asString(entry.name),
          runtime: asString(entry.runtime, "WEBVIEW"),
          colSpan: asInt(entry.colSpan, 1),
          rowSpan: asInt(entry.rowSpan, 1),
          minColSpan: asInt(entry.minColSpan, 1),
          minRowSpan: asInt(entry.minRowSpan, 1),
          allowResize: entry.allowResize !== false,
          allowOverlap: entry.allowOverlap !== false,
          html: asString(entry.html),
          css: asString(entry.css),
          js: asString(entry.js),
        }))
    : [];
  return { version: 1, widgets };
}

export function widgetPayloadBytes(widget: CustomWidgetDefinition): number {
  return encoder().encode(widget.html + (widget.css ?? "") + (widget.js ?? "")).length;
}

const EXTERNAL_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /<script[^>]+src\s*=/i, label: "script src" },
  { pattern: /<link\b/i, label: "link tag" },
  { pattern: /<iframe\b/i, label: "iframe" },
  { pattern: /<img\b/i, label: "img tag" },
  { pattern: /url\s*\(\s*['"]?https?:/i, label: "external url()" },
  { pattern: /https?:\/\//i, label: "external URL" },
];

export function validateBundle(bundle: WidgetBundle): BundleIssue[] {
  const issues: BundleIssue[] = [];

  if (bundle.version !== 1) {
    issues.push({ severity: "error", code: "UNSUPPORTED VERSION", message: `UNSUPPORTED VERSION ${bundle.version}` });
  }

  const seen = new Set<string>();

  for (const widget of bundle.widgets) {
    const id = widget.id || "(missing)";
    if (!ID_PATTERN.test(widget.id)) {
      issues.push({
        severity: "error",
        code: "INVALID WIDGET ID",
        message: `INVALID WIDGET ID ${id}`,
        widgetId: widget.id,
      });
    }
    if (seen.has(widget.id)) {
      issues.push({
        severity: "error",
        code: "DUPLICATE WIDGET ID",
        message: `DUPLICATE WIDGET ID ${id}`,
        widgetId: widget.id,
      });
    }
    seen.add(widget.id);

    if (widget.name.trim().length === 0) {
      issues.push({ severity: "error", code: "BLANK WIDGET NAME", message: `BLANK WIDGET NAME ${id}`, widgetId: widget.id });
    } else if (widget.name.length > 64) {
      issues.push({
        severity: "error",
        code: "WIDGET NAME TOO LONG",
        message: `WIDGET NAME TOO LONG ${id}`,
        widgetId: widget.id,
      });
    }

    if (widget.colSpan < 1 || widget.colSpan > MAX_SPAN.col) {
      issues.push({
        severity: "error",
        code: "INVALID COL SPAN",
        message: `INVALID COL SPAN ${widget.colSpan} (${id})`,
        widgetId: widget.id,
      });
    }
    if (widget.rowSpan < 1 || widget.rowSpan > MAX_SPAN.row) {
      issues.push({
        severity: "error",
        code: "INVALID ROW SPAN",
        message: `INVALID ROW SPAN ${widget.rowSpan} (${id})`,
        widgetId: widget.id,
      });
    }
    if ((widget.minColSpan ?? 1) > widget.colSpan) {
      issues.push({
        severity: "error",
        code: "MIN COL SPAN EXCEEDS DEFAULT",
        message: `MIN COL SPAN EXCEEDS DEFAULT ${id}`,
        widgetId: widget.id,
      });
    }
    if ((widget.minRowSpan ?? 1) > widget.rowSpan) {
      issues.push({
        severity: "error",
        code: "MIN ROW SPAN EXCEEDS DEFAULT",
        message: `MIN ROW SPAN EXCEEDS DEFAULT ${id}`,
        widgetId: widget.id,
      });
    }

    if (widget.html.trim().length === 0) {
      issues.push({ severity: "error", code: "BLANK WIDGET HTML", message: `BLANK WIDGET HTML ${id}`, widgetId: widget.id });
    }

    for (const { pattern, label } of EXTERNAL_PATTERNS) {
      if (pattern.test(widget.html) || pattern.test(widget.css ?? "") || pattern.test(widget.js ?? "")) {
        issues.push({
          severity: "error",
          code: "EXTERNAL RESOURCE IN WIDGET",
          message: `EXTERNAL RESOURCE IN WIDGET ${id} (${label})`,
          widgetId: widget.id,
        });
        break;
      }
    }

    const bytes = widgetPayloadBytes(widget);
    if (bytes > MAX_PAYLOAD_BYTES) {
      issues.push({
        severity: "error",
        code: "WIDGET PAYLOAD TOO LARGE",
        message: `WIDGET PAYLOAD TOO LARGE ${id} (${Math.round(bytes / 1024)} KB)`,
        widgetId: widget.id,
      });
    }

    if (widget.runtime !== "WEBVIEW") {
      issues.push({
        severity: "warning",
        code: "UNKNOWN RUNTIME",
        message: `UNKNOWN RUNTIME ${widget.runtime} (${id}) — shown as a placeholder`,
        widgetId: widget.id,
      });
    }
  }

  return issues;
}

export function bundleHasErrors(issues: BundleIssue[]): boolean {
  return issues.some((issue) => issue.severity === "error");
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}
