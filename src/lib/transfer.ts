import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import { normalizeBundle, serializeBundle } from "./bundle";
import { normalizeLayout, serializeLayout, type LayoutDocument, type WidgetBundle } from "./model";

export const TRANSFER_HASH_PREFIX = "#transfer=";

/** QR version 40 at low error correction tops out near 2953 bytes. Keep a margin. */
export const QR_SAFE_URL_LENGTH = 2800;

export interface TransferPayload {
  layout: LayoutDocument;
  bundle: WidgetBundle | null;
}

export function encodeTransfer(payload: TransferPayload): string {
  return compressToEncodedURIComponent(
    JSON.stringify({
      layout: serializeLayout(payload.layout),
      bundle: payload.bundle ? serializeBundle(payload.bundle) : null,
    }),
  );
}

export function decodeTransfer(encoded: string): TransferPayload | null {
  try {
    const json = decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const parsed = JSON.parse(json) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const root = parsed as Record<string, unknown>;
    const layoutRaw = root.layout;
    if (!layoutRaw || typeof layoutRaw !== "object" || Array.isArray(layoutRaw)) return null;
    if (!Array.isArray((layoutRaw as Record<string, unknown>).pages)) return null;
    const bundleRaw = root.bundle;
    const bundle =
      bundleRaw && typeof bundleRaw === "object" && !Array.isArray(bundleRaw)
        ? normalizeBundle(bundleRaw)
        : null;
    return { layout: normalizeLayout(layoutRaw), bundle };
  } catch {
    return null;
  }
}

export function buildTransferUrl(encoded: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}${TRANSFER_HASH_PREFIX}${encoded}`;
}

export function readTransferFromLocation(): TransferPayload | null {
  if (typeof window === "undefined") return null;
  if (!window.location.hash.startsWith(TRANSFER_HASH_PREFIX)) return null;
  return decodeTransfer(window.location.hash.slice(TRANSFER_HASH_PREFIX.length));
}

export function isLoopbackHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "[::1]" || host === "::1";
}

export function clearTransferHash(): void {
  if (typeof window === "undefined") return;
  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
}

export function buildShareFiles(layout: LayoutDocument, bundle: WidgetBundle | null): File[] {
  const files = [
    new File([JSON.stringify(serializeLayout(layout), null, 2)], "voidlauncher-backup.json", {
      type: "application/json",
    }),
  ];
  if (bundle && bundle.widgets.length > 0) {
    files.push(
      new File([JSON.stringify(serializeBundle(bundle), null, 2)], "voidlauncher-widgets.json", {
        type: "application/json",
      }),
    );
  }
  return files;
}
