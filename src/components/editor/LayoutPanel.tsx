"use client";

import { backgroundCss, getBackground } from "@/lib/background";
import {
  DEFAULT_PALETTE,
  PALETTE_KEYS,
  type CustomPalette,
  type LayoutDocument,
  type OrientationMode,
  type ThemeMode,
} from "@/lib/model";
import { BackgroundEditor } from "./BackgroundEditor";

interface LayoutPanelProps {
  layout: LayoutDocument;
  onChange: (patch: Partial<LayoutDocument>) => void;
  onPaletteChange: (key: keyof CustomPalette, value: string) => void;
  onPaletteApply: (palette: CustomPalette) => void;
  onPaletteReset: () => void;
}

const THEMES: { value: ThemeMode; label: string; hint: string }[] = [
  { value: "SYSTEM", label: "System", hint: "Follow the device setting" },
  { value: "DARK", label: "Dark", hint: "Always dark" },
  { value: "LIGHT", label: "Light", hint: "Always light" },
  { value: "CUSTOM", label: "Custom", hint: "Your own palette" },
];

const ORIENTATIONS: OrientationMode[] = ["PORTRAIT", "LANDSCAPE", "AUTO"];

const PALETTE_LABELS: Record<keyof CustomPalette, string> = {
  background: "Background",
  surface: "Surface",
  surfaceVariant: "Surface variant",
  onBackground: "Text on background",
  onSurface: "Text on surface",
  primary: "Primary",
  secondary: "Secondary",
  outline: "Outline",
};

const LIGHT_PALETTE: CustomPalette = {
  background: "#f6f3ec",
  surface: "#ffffff",
  surfaceVariant: "#e9e4d8",
  onBackground: "#141414",
  onSurface: "#3f3a33",
  primary: "#1f6f5c",
  secondary: "#8a7f6d",
  outline: "#d6cfc1",
};

const PRESETS: { id: string; name: string; palette: CustomPalette }[] = [
  { id: "void", name: "Void", palette: DEFAULT_PALETTE },
  { id: "paper", name: "Paper", palette: LIGHT_PALETTE },
  {
    id: "slate",
    name: "Slate",
    palette: {
      background: "#11161d",
      surface: "#1a212b",
      surfaceVariant: "#242e3a",
      onBackground: "#e6edf5",
      onSurface: "#a9b6c6",
      primary: "#7aa2f7",
      secondary: "#7dcfff",
      outline: "#33404f",
    },
  },
  {
    id: "ember",
    name: "Ember",
    palette: {
      background: "#140f0c",
      surface: "#1e1611",
      surfaceVariant: "#2a1e16",
      onBackground: "#f5e9dd",
      onSurface: "#c2ac97",
      primary: "#f59e0b",
      secondary: "#ef4444",
      outline: "#3d2c20",
    },
  },
];

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const value = hex.replace("#", "");
  if (value.length !== 6) return 0;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

function ContrastRow({ label, foreground, background }: { label: string; foreground: string; background: string }) {
  const ratio = contrast(foreground, background);
  const ok = ratio >= 4.5;
  const warn = ratio >= 3;
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2.5 py-1.5">
      <span className="min-w-0 truncate text-[10px] text-[#a8a29a]">{label}</span>
      <span className="flex shrink-0 items-center gap-1.5">
        <span
          className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-[#4ade80]" : warn ? "bg-[#d9a441]" : "bg-[#ef4444]"}`}
        />
        <span className={`font-mono text-[9px] ${ok ? "text-[#4ade80]" : warn ? "text-[#d9a441]" : "text-[#ef4444]"}`}>
          {ratio.toFixed(1)}:1 {ok ? "AA" : warn ? "LARGE" : "LOW"}
        </span>
      </span>
    </div>
  );
}

function PalettePreview({
  palette,
  label,
  background,
}: {
  palette: CustomPalette;
  label?: string;
  background?: string | null;
}) {
  return (
    <div className="min-w-0 flex-1">
      {label && (
        <p className="mb-1 font-mono text-[8px] uppercase tracking-[0.18em] text-[#6b6157]">{label}</p>
      )}
      <div
        className="overflow-hidden rounded-[14px] border-2 p-2"
        style={{ background: background ?? palette.background, borderColor: palette.outline }}
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="h-1 w-5 rounded-full" style={{ background: palette.onSurface, opacity: 0.55 }} />
          <span className="h-1 w-2.5 rounded-full" style={{ background: palette.primary }} />
        </div>
        <div className="mb-1 h-1.5 w-12 rounded-full" style={{ background: palette.onBackground }} />
        <div className="mb-2 h-1 w-8 rounded-full" style={{ background: palette.onSurface, opacity: 0.6 }} />
        <div className="mb-2 rounded-lg p-2" style={{ background: palette.surface }}>
          <div className="h-1.5 w-8 rounded-full" style={{ background: palette.primary }} />
          <div className="mt-1 h-1 w-10 rounded-full" style={{ background: palette.onSurface, opacity: 0.5 }} />
        </div>
        <div className="grid grid-cols-4 gap-1">
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className="aspect-square rounded-[5px]"
              style={{ background: index % 5 === 0 ? palette.primary : palette.surfaceVariant }}
            />
          ))}
        </div>
        <div className="mt-2 h-2 rounded-full" style={{ background: palette.surfaceVariant }} />
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5 border-t border-[#1e1e1e] px-4 py-4">
      <h3 className="font-mono text-[9px] uppercase tracking-[0.25em] text-[#6b6157]">{title}</h3>
      {children}
    </section>
  );
}

export function LayoutPanel({
  layout,
  onChange,
  onPaletteChange,
  onPaletteApply,
  onPaletteReset,
}: LayoutPanelProps) {
  const custom = layout.customPalette ?? DEFAULT_PALETTE;
  const homeBackground =
    backgroundCss(getBackground(layout.backgrounds, "PAGE", layout.homeCoordX, layout.homeCoordY)) ??
    backgroundCss(getBackground(layout.backgrounds, "GLOBAL"));
  const previews: { label?: string; palette: CustomPalette }[] =
    layout.theme === "SYSTEM"
      ? [
          { label: "Dark", palette: DEFAULT_PALETTE },
          { label: "Light", palette: LIGHT_PALETTE },
        ]
      : [
          {
            label: layout.theme === "CUSTOM" ? "Custom" : layout.theme === "LIGHT" ? "Light" : "Dark",
            palette:
              layout.theme === "LIGHT" ? LIGHT_PALETTE : layout.theme === "CUSTOM" ? custom : DEFAULT_PALETTE,
          },
        ];

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-[#0e0e0e]">
      <div className="border-b border-[#1e1e1e] px-4 py-4">
        <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-[#6b6157]">Layout</p>
        <h2 className="mt-1 text-sm font-semibold text-[#ededed]">Theme &amp; display</h2>
        <p className="mt-1 text-[10px] leading-relaxed text-[#6b6157]">
          These settings are saved into the launcher backup and applied on the device.
        </p>
      </div>

      <Section title="Theme">
        <div className="grid grid-cols-2 gap-1.5">
          {THEMES.map((theme) => {
            const active = layout.theme === theme.value;
            return (
              <button
                key={theme.value}
                type="button"
                title={theme.hint}
                className={`rounded-lg border px-2.5 py-2 text-left transition ${
                  active
                    ? "border-[#e6e2d8] bg-[#e6e2d8]/10"
                    : "border-[#2f2f2f] bg-[#0b0b0b] hover:border-[#e6e2d8]"
                }`}
                onClick={() => onChange({ theme: theme.value })}
              >
                <span className={`block text-xs ${active ? "text-[#ededed]" : "text-[#a8a29a]"}`}>{theme.label}</span>
                <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-wider text-[#6b6157]">
                  {theme.value}
                </span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Preview">
        <div className={`flex gap-2 ${previews.length === 1 ? "max-w-[172px]" : ""}`}>
          {previews.map((preview, index) => (
            <PalettePreview
              key={index}
              palette={preview.palette}
              label={preview.label}
              background={homeBackground}
            />
          ))}
        </div>
        <p className="text-[10px] leading-relaxed text-[#6b6157]">
          {layout.theme === "SYSTEM"
            ? "System follows the device setting, so both variants are shown."
            : "A small mock of the launcher page using the active palette."}
        </p>
      </Section>

      <Section title="Background">
        <BackgroundEditor layout={layout} onChange={(backgrounds) => onChange({ backgrounds })} />
      </Section>

      {layout.theme === "CUSTOM" && (
        <Section title="Custom palette">
          <div className="grid grid-cols-2 gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2 py-1.5 text-left transition hover:border-[#e6e2d8]"
                onClick={() => onPaletteApply(preset.palette)}
              >
                <span className="flex items-center gap-1">
                  {[preset.palette.background, preset.palette.surface, preset.palette.primary, preset.palette.onBackground].map(
                    (color, index) => (
                      <span
                        key={index}
                        className="h-3 w-3 rounded-[3px] border border-black/20"
                        style={{ background: color }}
                      />
                    ),
                  )}
                </span>
                <span className="mt-1 block text-[10px] text-[#a8a29a]">{preset.name}</span>
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            {PALETTE_KEYS.map((key) => {
              const value = layout.customPalette?.[key] ?? "";
              return (
                <label
                  key={key}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2.5 py-1.5"
                >
                  <span className="min-w-0 truncate text-[11px] text-[#a8a29a]">{PALETTE_LABELS[key]}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="font-mono text-[9px] uppercase text-[#6b6157]">{value || "—"}</span>
                    <input
                      type="color"
                      className="h-6 w-7 cursor-pointer rounded border border-[#3a3a3a] bg-transparent p-0"
                      value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#000000"}
                      onChange={(event) => onPaletteChange(key, event.target.value)}
                      aria-label={`${PALETTE_LABELS[key]} color`}
                    />
                  </span>
                </label>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <ContrastRow label="Body text on background" foreground={custom.onBackground} background={custom.background} />
            <ContrastRow label="Text on surface" foreground={custom.onSurface} background={custom.surface} />
          </div>

          <button
            type="button"
            className="w-full rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-wider text-[#6b6157] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
            onClick={onPaletteReset}
          >
            Reset to Void
          </button>
          <p className="text-[10px] leading-relaxed text-[#6b6157]">
            Presets fill all eight roles at once. Contrast checks target WCAG AA (4.5:1) for body text; LARGE means
            3:1 or better, which is acceptable for large text only.
          </p>
        </Section>
      )}

      <Section title="Orientation">
        <div className="grid grid-cols-3 gap-1.5">
          {ORIENTATIONS.map((orientation) => {
            const active = layout.orientation === orientation;
            return (
              <button
                key={orientation}
                type="button"
                className={`rounded-lg border px-2 py-1.5 font-mono text-[9px] uppercase tracking-wider transition ${
                  active
                    ? "border-[#e6e2d8] bg-[#e6e2d8] text-[#080808]"
                    : "border-[#2f2f2f] bg-[#0b0b0b] text-[#a8a29a] hover:border-[#e6e2d8]"
                }`}
                onClick={() => onChange({ orientation })}
              >
                {orientation.slice(0, 4)}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Map">
        <div className="flex items-center justify-between rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2.5 py-2">
          <span className="text-xs text-[#a8a29a]">Show coordinate detail</span>
          <button
            type="button"
            role="switch"
            aria-checked={layout.showCoordinateDetail}
            className={`relative h-5 w-9 shrink-0 rounded-full transition ${
              layout.showCoordinateDetail ? "bg-[#e6e2d8]" : "bg-[#2f2f2f]"
            }`}
            onClick={() => onChange({ showCoordinateDetail: !layout.showCoordinateDetail })}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full transition ${
                layout.showCoordinateDetail ? "left-4.5 bg-[#080808]" : "left-0.5 bg-[#a8a29a]"
              }`}
            />
          </button>
        </div>
        <p className="text-[10px] leading-relaxed text-[#6b6157]">
          Coordinate detail shows the page position inside each page card and on the launcher map.
        </p>
      </Section>
    </div>
  );
}
