import type { Background, BackgroundScope } from "./model";
import { unknownKeys } from "./unknown";

export interface ArgbColor {
  a: number;
  r: number;
  g: number;
  b: number;
}

export interface GradientStop {
  color: string;
  position: number;
}

const DEFAULT_COLOR = "#FF101010";
const DEFAULT_GRADIENT = "#FF000000@0.00|#FFFFFFFF@1.00";

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function parseArgb(hex: string | null | undefined): ArgbColor {
  const value = (hex ?? "").trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{8}$/.test(value)) {
    return {
      a: parseInt(value.slice(0, 2), 16),
      r: parseInt(value.slice(2, 4), 16),
      g: parseInt(value.slice(4, 6), 16),
      b: parseInt(value.slice(6, 8), 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(value)) {
    return {
      a: 255,
      r: parseInt(value.slice(0, 2), 16),
      g: parseInt(value.slice(2, 4), 16),
      b: parseInt(value.slice(4, 6), 16),
    };
  }
  return { a: 255, r: 16, g: 16, b: 16 };
}

export function toArgb(color: ArgbColor): string {
  const part = (value: number) => clampByte(value).toString(16).padStart(2, "0").toUpperCase();
  return `#${part(color.a)}${part(color.r)}${part(color.g)}${part(color.b)}`;
}

export function toRgbHex(color: ArgbColor): string {
  const part = (value: number) => clampByte(value).toString(16).padStart(2, "0");
  return `#${part(color.r)}${part(color.g)}${part(color.b)}`;
}

export function normalizeArgb(hex: string | null | undefined): string | null {
  const value = (hex ?? "").trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(value)) return `#FF${value.toUpperCase()}`;
  if (/^[0-9a-fA-F]{8}$/.test(value)) return `#${value.toUpperCase()}`;
  return null;
}

export function cssColor(hex: string | null | undefined): string {
  const { a, r, g, b } = parseArgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
}

export function parseGradientSpec(spec: string | null | undefined): GradientStop[] {
  if (!spec) return [];
  const stops: GradientStop[] = [];
  for (const part of spec.split("|")) {
    const [rawColor, rawPosition] = part.split("@");
    const color = normalizeArgb(rawColor);
    const position = Number(rawPosition);
    if (!color || !Number.isFinite(position)) continue;
    stops.push({ color, position: Math.max(0, Math.min(1, position)) });
  }
  return stops;
}

export function buildGradientSpec(stops: GradientStop[]): string {
  return [...stops]
    .sort((a, b) => a.position - b.position)
    .map((stop) => `${normalizeArgb(stop.color) ?? DEFAULT_COLOR}@${Math.max(0, Math.min(1, stop.position)).toFixed(2)}`)
    .join("|");
}

export function backgroundCss(background: Background | null | undefined): string | null {
  if (!background) return null;
  if (background.kind === "COLOR" && background.colorHex) {
    return cssColor(background.colorHex);
  }
  if (background.kind === "GRADIENT") {
    const stops = parseGradientSpec(background.gradientSpec);
    if (stops.length < 2) return null;
    // Android: 0deg = left-to-right, 90deg = top-to-bottom. CSS adds 90deg.
    const angle = (background.gradientAngle ?? 0) + 90;
    const list = stops
      .sort((a, b) => a.position - b.position)
      .map((stop) => `${cssColor(stop.color)} ${(stop.position * 100).toFixed(1)}%`)
      .join(", ");
    return `linear-gradient(${angle}deg, ${list})`;
  }
  if (background.kind === "IMAGE") {
    const url = imageDataUrl(background);
    return url ? `url("${url}") center / cover no-repeat` : null;
  }
  return null;
}

/** Raw exported images are capped at 2 MiB by the launcher. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

function firstBytes(base64: string, count: number): Uint8Array {
  try {
    const binary = atob(base64.slice(0, Math.ceil(count / 3) * 4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return new Uint8Array(0);
  }
}

/** The backup has no MIME field, so previews sniff the magic bytes. */
export function sniffImageMime(base64: string | null | undefined): string {
  if (!base64) return "image/png";
  const bytes = firstBytes(base64, 12);
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (bytes.length >= 4 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return "image/gif";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return "image/bmp";
  }
  return "image/png";
}

export function imageDataUrl(background: Background | null | undefined): string | null {
  if (!background || background.kind !== "IMAGE" || !background.imageBase64) return null;
  return `data:${sniffImageMime(background.imageBase64)};base64,${background.imageBase64}`;
}

export function sanitizeImageToken(name: string): string {
  const base = name.replace(/\.[^.]+$/, "");
  const clean = base
    .replace(/[^A-Za-z0-9._-]/g, "-")
    .replace(/^[.-]+/, "")
    .slice(0, 64);
  if (!clean || clean === "." || clean === "..") return "background";
  return clean;
}

export function getBackground(
  backgrounds: Background[],
  scope: BackgroundScope,
  x?: number,
  y?: number,
): Background | null {
  return (
    backgrounds.find((background) =>
      background.scope === scope && (scope === "GLOBAL" || (background.pageCoordX === x && background.pageCoordY === y)),
    ) ?? null
  );
}

export function upsertBackground(backgrounds: Background[], next: Background): Background[] {
  const index = backgrounds.findIndex(
    (background) =>
      background.scope === next.scope &&
      (next.scope === "GLOBAL" ||
        (background.pageCoordX === next.pageCoordX && background.pageCoordY === next.pageCoordY)),
  );
  if (index === -1) return [...backgrounds, next];
  const copy = [...backgrounds];
  copy[index] = next;
  return copy;
}

export function removeBackground(
  backgrounds: Background[],
  scope: BackgroundScope,
  x?: number,
  y?: number,
): Background[] {
  return backgrounds.filter(
    (background) =>
      !(
        background.scope === scope &&
        (scope === "GLOBAL" || (background.pageCoordX === x && background.pageCoordY === y))
      ),
  );
}

const BACKGROUND_KEYS = new Set([
  "scope",
  "pageCoordX",
  "pageCoordY",
  "kind",
  "colorHex",
  "gradientSpec",
  "gradientAngle",
  "imageToken",
  "imageBase64",
]);

export function normalizeBackgrounds(raw: unknown): Background[] {
  if (!Array.isArray(raw)) return [];
  const result = new Map<string, Background>();

  for (const entry of raw) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    const scope = record.scope === "GLOBAL" || record.scope === "PAGE" ? record.scope : null;
    const kind = record.kind === "COLOR" || record.kind === "GRADIENT" || record.kind === "IMAGE" ? record.kind : null;
    if (!scope || !kind) continue;

    const background: Background = { scope, kind };
    if (scope === "PAGE") {
      if (typeof record.pageCoordX !== "number" || typeof record.pageCoordY !== "number") continue;
      background.pageCoordX = Math.trunc(record.pageCoordX);
      background.pageCoordY = Math.trunc(record.pageCoordY);
    }

    if (kind === "COLOR") {
      const color = normalizeArgb(typeof record.colorHex === "string" ? record.colorHex : null);
      if (!color) continue;
      background.colorHex = color;
    } else if (kind === "GRADIENT") {
      const stops = parseGradientSpec(typeof record.gradientSpec === "string" ? record.gradientSpec : null);
      if (stops.length < 2 || stops.length > 5) continue;
      background.gradientSpec = buildGradientSpec(stops);
      const angle = typeof record.gradientAngle === "number" ? record.gradientAngle : 0;
      background.gradientAngle = Number.isFinite(angle) ? angle : 0;
    } else {
      const token = typeof record.imageToken === "string" ? record.imageToken : null;
      const base64 = typeof record.imageBase64 === "string" ? record.imageBase64 : null;
      const tokenOk = token !== null && /^[A-Za-z0-9._-]+$/.test(token) && token !== "." && token !== "..";
      if (!tokenOk && !base64) continue;
      if (tokenOk) background.imageToken = token;
      if (base64) background.imageBase64 = base64;
    }

    const extra = unknownKeys(record, BACKGROUND_KEYS, record.__extra);
    if (extra) background.__extra = extra;

    const key =
      scope === "GLOBAL" ? "GLOBAL" : `PAGE:${background.pageCoordX},${background.pageCoordY}`;
    result.set(key, background);
  }

  return [...result.values()];
}

export function defaultColorBackground(scope: BackgroundScope, x?: number, y?: number): Background {
  return {
    scope,
    ...(scope === "PAGE" ? { pageCoordX: x ?? 0, pageCoordY: y ?? 0 } : {}),
    kind: "COLOR",
    colorHex: DEFAULT_COLOR,
  };
}

export function defaultGradientBackground(scope: BackgroundScope, x?: number, y?: number): Background {
  return {
    scope,
    ...(scope === "PAGE" ? { pageCoordX: x ?? 0, pageCoordY: y ?? 0 } : {}),
    kind: "GRADIENT",
    gradientSpec: DEFAULT_GRADIENT,
    gradientAngle: 90,
  };
}
