"use client";

import { useMemo, useRef, useState } from "react";
import {
  backgroundCss,
  buildGradientSpec,
  defaultColorBackground,
  defaultGradientBackground,
  getBackground,
  imageDataUrl,
  MAX_IMAGE_BYTES,
  normalizeArgb,
  parseArgb,
  parseGradientSpec,
  removeBackground,
  sanitizeImageToken,
  toArgb,
  toRgbHex,
  upsertBackground,
  type GradientStop,
} from "@/lib/background";
import type { Background, BackgroundKind, LayoutDocument, Page } from "@/lib/model";

interface BackgroundEditorProps {
  layout: LayoutDocument;
  onChange: (backgrounds: Background[]) => void;
}

function KindButton({
  active,
  disabled,
  title,
  onClick,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  title?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      className={`rounded-lg border px-1.5 py-1.5 font-mono text-[9px] uppercase tracking-wider transition ${
        active
          ? "border-[#e6e2d8] bg-[#e6e2d8] text-[#080808]"
          : "border-[#2f2f2f] bg-[#0b0b0b] text-[#a8a29a] hover:border-[#e6e2d8]"
      } disabled:cursor-not-allowed disabled:opacity-35`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function BackgroundEditor({ layout, onChange }: BackgroundEditorProps) {
  const [target, setTarget] = useState<"GLOBAL" | "PAGE">("GLOBAL");
  const [pageKey, setPageKey] = useState(() => `${layout.homeCoordX},${layout.homeCoordY}`);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const page = useMemo<Page | null>(() => {
    const found = layout.pages.find((entry) => `${entry.coordX},${entry.coordY}` === pageKey);
    return (
      found ??
      layout.pages.find((entry) => entry.coordX === layout.homeCoordX && entry.coordY === layout.homeCoordY) ??
      layout.pages[0] ??
      null
    );
  }, [layout.pages, layout.homeCoordX, layout.homeCoordY, pageKey]);

  const activePageKey = page ? `${page.coordX},${page.coordY}` : "";

  const current = useMemo(() => {
    if (target === "GLOBAL") return getBackground(layout.backgrounds, "GLOBAL");
    return page ? getBackground(layout.backgrounds, "PAGE", page.coordX, page.coordY) : null;
  }, [layout.backgrounds, target, page]);

  const hasOverride = (entry: Page) => !!getBackground(layout.backgrounds, "PAGE", entry.coordX, entry.coordY);

  const apply = (next: Background) => onChange(upsertBackground(layout.backgrounds, next));

  const clear = () => {
    if (target === "GLOBAL") {
      onChange(removeBackground(layout.backgrounds, "GLOBAL"));
    } else if (page) {
      onChange(removeBackground(layout.backgrounds, "PAGE", page.coordX, page.coordY));
    }
  };

  const chooseKind = (kind: BackgroundKind) => {
    if (target === "PAGE" && !page) return;
    const x = page?.coordX;
    const y = page?.coordY;
    if (kind === "COLOR") {
      apply(
        current?.kind === "COLOR" && current.colorHex
          ? { ...current, kind }
          : defaultColorBackground(target, x, y),
      );
    } else if (kind === "GRADIENT") {
      apply(
        current?.kind === "GRADIENT" && current.gradientSpec
          ? { ...current, kind }
          : defaultGradientBackground(target, x, y),
      );
    }
  };

  const argb = parseArgb(current?.colorHex);
  const setRgb = (hex: string) => {
    if (!current) return;
    const rgb = parseArgb(hex);
    apply({ ...current, kind: "COLOR", colorHex: toArgb({ ...rgb, a: argb.a }) });
  };
  const setAlpha = (alpha: number) => {
    if (!current) return;
    apply({ ...current, kind: "COLOR", colorHex: toArgb({ ...argb, a: alpha }) });
  };

  const stops = parseGradientSpec(current?.gradientSpec);
  const updateStops = (next: GradientStop[]) => {
    if (!current) return;
    apply({ ...current, kind: "GRADIENT", gradientSpec: buildGradientSpec(next) });
  };
  const updateStop = (index: number, patch: Partial<GradientStop>) => {
    updateStops(stops.map((stop, i) => (i === index ? { ...stop, ...patch } : stop)));
  };
  const addStop = () => {
    if (stops.length >= 5) return;
    const last = stops[stops.length - 1];
    updateStops([...stops, { color: last?.color ?? "#FFFFFFFF", position: 1 }]);
  };
  const removeStop = (index: number) => {
    if (stops.length <= 2) return;
    updateStops(stops.filter((_, i) => i !== index));
  };
  const setAngle = (angle: number) => {
    if (!current) return;
    apply({ ...current, kind: "GRADIENT", gradientAngle: angle });
  };

  const onPickImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setImageError("That file is not an image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError(`That image is ${(file.size / 1024 / 1024).toFixed(2)} MiB. The limit is 2 MiB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      const base64 = comma >= 0 ? result.slice(comma + 1) : "";
      if (!base64) {
        setImageError("Could not read that image.");
        return;
      }
      setImageError(null);
      apply({
        scope: target,
        ...(target === "PAGE" && page ? { pageCoordX: page.coordX, pageCoordY: page.coordY } : {}),
        kind: "IMAGE",
        imageToken: sanitizeImageToken(file.name),
        imageBase64: base64,
      });
    };
    reader.onerror = () => setImageError("Could not read that image.");
    reader.readAsDataURL(file);
  };

  const setImageToken = (value: string) => {
    if (!current) return;
    const clean = value.replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 64);
    apply({ ...current, imageToken: clean && clean !== "." && clean !== ".." ? clean : null });
  };

  const previewCss = backgroundCss(current);
  const imageBytes = current?.imageBase64 ? Math.round((current.imageBase64.length * 3) / 4) : 0;
  const imageSizeLabel = !imageBytes
    ? "no bytes"
    : imageBytes < 1024
      ? `${imageBytes} B`
      : `${Math.round(imageBytes / 1024)} KB`;

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          className={`rounded-lg border px-2 py-1.5 font-mono text-[9px] uppercase tracking-wider transition ${
            target === "GLOBAL"
              ? "border-[#e6e2d8] bg-[#e6e2d8]/10 text-[#ededed]"
              : "border-[#2f2f2f] bg-[#0b0b0b] text-[#a8a29a] hover:border-[#e6e2d8]"
          }`}
          onClick={() => setTarget("GLOBAL")}
        >
          Global
        </button>
        <button
          type="button"
          className={`rounded-lg border px-2 py-1.5 font-mono text-[9px] uppercase tracking-wider transition ${
            target === "PAGE"
              ? "border-[#e6e2d8] bg-[#e6e2d8]/10 text-[#ededed]"
              : "border-[#2f2f2f] bg-[#0b0b0b] text-[#a8a29a] hover:border-[#e6e2d8]"
          }`}
          onClick={() => setTarget("PAGE")}
        >
          Page
        </button>
      </div>

      {target === "PAGE" && (
        <select
          className="w-full rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2 py-1.5 text-[11px] text-[#ededed] outline-none focus:border-[#e6e2d8]"
          value={activePageKey}
          onChange={(event) => setPageKey(event.target.value)}
        >
          {layout.pages.map((entry) => (
            <option key={entry.pageId} value={`${entry.coordX},${entry.coordY}`}>
              {`${entry.title || `Page ${entry.coordX},${entry.coordY}`} (${entry.coordX},${entry.coordY})${
                hasOverride(entry) ? " •" : ""
              }`}
            </option>
          ))}
        </select>
      )}

      <div
        className="grid h-16 place-items-center overflow-hidden rounded-lg border border-[#2f2f2f]"
        style={{ background: previewCss ?? "transparent" }}
      >
        {!previewCss && (
          <span className="font-mono text-[9px] uppercase tracking-wider text-[#4a4a4a]">
            No background — theme shows through
          </span>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        <KindButton active={!current} onClick={clear} title="Remove this background row">
          None
        </KindButton>
        <KindButton
          active={current?.kind === "COLOR"}
          disabled={target === "PAGE" && !page}
          onClick={() => chooseKind("COLOR")}
        >
          Colour
        </KindButton>
        <KindButton
          active={current?.kind === "GRADIENT"}
          disabled={target === "PAGE" && !page}
          onClick={() => chooseKind("GRADIENT")}
        >
          Gradient
        </KindButton>
        <KindButton
          active={current?.kind === "IMAGE"}
          disabled={target === "PAGE" && !page}
          onClick={() => fileInputRef.current?.click()}
        >
          Image
        </KindButton>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onPickImage}
        />
      </div>

      {imageError && (
        <p className="rounded-lg border border-[#ef4444]/40 bg-[#ef4444]/10 px-2.5 py-1.5 text-[10px] text-[#fca5a5]">
          {imageError}
        </p>
      )}

      {current?.kind === "COLOR" && (
        <div className="space-y-2 rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] p-2.5">
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Background colour"
              className="h-8 w-10 cursor-pointer rounded border border-[#3a3a3a] bg-transparent p-0"
              value={toRgbHex(argb)}
              onChange={(event) => setRgb(event.target.value)}
            />
            <span className="font-mono text-[10px] uppercase text-[#a8a29a]">
              {normalizeArgb(current.colorHex)}
            </span>
          </div>
          <label className="block">
            <span className="flex items-center justify-between text-[10px] text-[#a8a29a]">
              <span>Opacity</span>
              <span className="font-mono text-[9px] text-[#6b6157]">{Math.round((argb.a / 255) * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={255}
              value={argb.a}
              className="mt-1 w-full accent-[#e6e2d8]"
              onChange={(event) => setAlpha(Number(event.target.value))}
            />
          </label>
        </div>
      )}

      {current?.kind === "GRADIENT" && (
        <div className="space-y-2 rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] p-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] uppercase tracking-wider text-[#6b6157]">
              Stops {stops.length}/5
            </span>
            <button
              type="button"
              disabled={stops.length >= 5}
              className="rounded border border-[#2f2f2f] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] disabled:cursor-not-allowed disabled:opacity-35"
              onClick={addStop}
            >
              Add
            </button>
          </div>

          {stops.map((stop, index) => {
            const stopColor = parseArgb(stop.color);
            return (
              <div key={index} className="space-y-1.5 rounded-lg border border-[#242424] bg-[#0e0e0e] p-2">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={`Gradient stop ${index + 1} colour`}
                    className="h-7 w-9 cursor-pointer rounded border border-[#3a3a3a] bg-transparent p-0"
                    value={toRgbHex(stopColor)}
                    onChange={(event) => {
                      const rgb = parseArgb(event.target.value);
                      updateStop(index, { color: toArgb({ ...rgb, a: stopColor.a }) });
                    }}
                  />
                  <span className="font-mono text-[9px] uppercase text-[#a8a29a]">{normalizeArgb(stop.color)}</span>
                  <button
                    type="button"
                    disabled={stops.length <= 2}
                    aria-label={`Remove gradient stop ${index + 1}`}
                    className="ml-auto rounded border border-[#2f2f2f] px-1.5 text-[11px] text-[#a8a29a] transition hover:border-[#ef4444] hover:text-[#ef4444] disabled:cursor-not-allowed disabled:opacity-30"
                    onClick={() => removeStop(index)}
                  >
                    ×
                  </button>
                </div>
                <label className="block">
                  <span className="flex items-center justify-between text-[9px] text-[#6b6157]">
                    <span>Position</span>
                    <span className="font-mono">{Math.round(stop.position * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(stop.position * 100)}
                    className="w-full accent-[#e6e2d8]"
                    onChange={(event) => updateStop(index, { position: Number(event.target.value) / 100 })}
                  />
                </label>
                <label className="block">
                  <span className="flex items-center justify-between text-[9px] text-[#6b6157]">
                    <span>Opacity</span>
                    <span className="font-mono">{Math.round((stopColor.a / 255) * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={stopColor.a}
                    className="w-full accent-[#e6e2d8]"
                    onChange={(event) =>
                      updateStop(index, { color: toArgb({ ...stopColor, a: Number(event.target.value) }) })
                    }
                  />
                </label>
              </div>
            );
          })}

          <label className="block">
            <span className="flex items-center justify-between text-[10px] text-[#a8a29a]">
              <span>Angle</span>
              <span className="font-mono text-[9px] text-[#6b6157]">{Math.round(current.gradientAngle ?? 0)}°</span>
            </span>
            <input
              type="range"
              min={0}
              max={360}
              value={current.gradientAngle ?? 0}
              className="mt-1 w-full accent-[#e6e2d8]"
              onChange={(event) => setAngle(Number(event.target.value))}
            />
          </label>
        </div>
      )}

      {current?.kind === "IMAGE" && (
        <div className="space-y-2 rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] p-2.5">
          {current.imageBase64 ? (
            <div className="overflow-hidden rounded border border-[#242424]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageDataUrl(current) ?? ""}
                alt="Background preview"
                className="h-20 w-full object-cover"
              />
            </div>
          ) : (
            <p className="rounded border border-[#242424] bg-[#0e0e0e] px-2 py-3 text-center text-[10px] text-[#6b6157]">
              No image bytes in this row. The device may already have the file.
            </p>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[9px] uppercase tracking-wider text-[#6b6157]">
              {imageSizeLabel}
            </span>
            <button
              type="button"
              className="rounded border border-[#2f2f2f] px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
              onClick={() => fileInputRef.current?.click()}
            >
              {current.imageBase64 ? "Replace" : "Choose image"}
            </button>
          </div>

          <label className="block">
            <span className="flex items-center justify-between text-[10px] text-[#a8a29a]">
              <span>Token</span>
              <span className="font-mono text-[9px] text-[#6b6157]">flat filename</span>
            </span>
            <input
              value={current.imageToken ?? ""}
              placeholder="background"
              spellCheck={false}
              className="mt-1 w-full rounded-lg border border-[#2f2f2f] bg-[#0e0e0e] px-2 py-1.5 font-mono text-[10px] text-[#ededed] outline-none focus:border-[#e6e2d8]"
              onChange={(event) => setImageToken(event.target.value)}
            />
          </label>
          <p className="text-[10px] leading-relaxed text-[#6b6157]">
            PNG, JPEG, GIF, WebP or BMP up to 2 MiB. The token is the flat filename the launcher
            writes under <span className="font-mono">backgrounds/</span>.
          </p>
        </div>
      )}

      <p className="text-[10px] leading-relaxed text-[#6b6157]">
        Page rows override the global row. No background means no row at all. An empty{" "}
        <span className="font-mono">backgrounds</span> array clears every background, including stored images,
        on the current Android build.
      </p>
    </div>
  );
}
