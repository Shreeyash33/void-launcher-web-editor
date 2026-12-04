"use client";

import { useEffect, useMemo, useState } from "react";
import { normalizeArgb, parseArgb, toArgb, toRgbHex } from "@/lib/background";
import type { AppCustomization, InventoryApp, LayoutDocument } from "@/lib/model";

interface AppsPanelProps {
  layout: LayoutDocument;
  inventoryApps: InventoryApp[];
  onChange: (customizations: AppCustomization[]) => void;
}

const FONT_FAMILIES = ["MONOSPACE", "SANS", "SERIF", "DISPLAY"] as const;
const FONT_WEIGHTS = ["LIGHT", "NORMAL", "MEDIUM", "BOLD"] as const;
const TEXT_ALIGNS = ["START", "CENTER", "END"] as const;
const TEXT_TRANSFORMS = ["NONE", "LOWERCASE", "UPPERCASE"] as const;

const INPUT_CLASS =
  "w-full rounded-lg border border-[#2f2f2f] bg-[#0b0b0b] px-2 py-1.5 text-[11px] text-[#ededed] outline-none focus:border-[#e6e2d8]";

function emptyCustomization(packageName: string): AppCustomization {
  return {
    packageName,
    isFavorite: false,
    isHidden: false,
    customNickname: null,
    fontFamily: null,
    fontSizeSp: null,
    fontWeight: null,
    letterSpacingSp: null,
    textColorHex: null,
    textAlign: null,
    textTransform: null,
  };
}

function isEmptyCustomization(c: AppCustomization): boolean {
  return (
    !c.isFavorite &&
    !c.isHidden &&
    !c.customNickname &&
    !c.fontFamily &&
    c.fontSizeSp == null &&
    !c.fontWeight &&
    c.letterSpacingSp == null &&
    !c.textColorHex &&
    !c.textAlign &&
    !c.textTransform
  );
}

function DraftInput({
  value,
  onCommit,
  ...props
}: {
  value: string;
  onCommit: (value: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "onBlur">) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      {...props}
      value={draft}
      className={INPUT_CLASS}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== value) onCommit(draft);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          setDraft(value);
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="flex items-center justify-between text-[10px] text-[#a8a29a]">
        <span>{label}</span>
        {hint && <span className="font-mono text-[9px] text-[#6b6157]">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | null | undefined;
  options: readonly string[];
  onChange: (value: string | null) => void;
}) {
  return (
    <Field label={label}>
      <select
        className={INPUT_CLASS}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">Default</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </Field>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
        checked
          ? "border-[#e6e2d8] bg-[#e6e2d8]/10 text-[#ededed]"
          : "border-[#2f2f2f] bg-[#0b0b0b] text-[#a8a29a] hover:border-[#e6e2d8]"
      }`}
      onClick={() => onChange(!checked)}
    >
      <span>{label}</span>
      <span
        className={`h-2 w-2 rounded-full ${checked ? "bg-[#4ade80]" : "bg-[#3a3a3a]"}`}
        aria-hidden="true"
      />
    </button>
  );
}

export function AppsPanel({ layout, inventoryApps, onChange }: AppsPanelProps) {
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");

  const entries = useMemo(() => {
    const map = new Map<string, { packageName: string; label: string; custom?: AppCustomization }>();
    for (const app of inventoryApps) {
      map.set(app.packageName, { packageName: app.packageName, label: app.label || app.packageName });
    }
    for (const custom of layout.customizations) {
      const existing = map.get(custom.packageName);
      map.set(custom.packageName, {
        packageName: custom.packageName,
        label: custom.customNickname || existing?.label || custom.packageName,
        custom,
      });
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [inventoryApps, layout.customizations]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return entries;
    return entries.filter(
      (entry) =>
        entry.label.toLowerCase().includes(needle) || entry.packageName.toLowerCase().includes(needle),
    );
  }, [entries, query]);

  useEffect(() => {
    if (!selected && entries.length > 0) setSelected(entries[0].packageName);
  }, [entries, selected]);

  const active = entries.find((entry) => entry.packageName === selected) ?? entries[0] ?? null;
  const custom = active ? (active.custom ?? emptyCustomization(active.packageName)) : null;

  const update = (patch: Partial<AppCustomization>) => {
    if (!active) return;
    const current = active.custom ?? emptyCustomization(active.packageName);
    const next: AppCustomization = { ...current, ...patch, packageName: active.packageName };
    const others = layout.customizations.filter((row) => row.packageName !== active.packageName);
    onChange(isEmptyCustomization(next) ? others : [...others, next]);
  };

  const reset = () => {
    if (!active) return;
    onChange(layout.customizations.filter((row) => row.packageName !== active.packageName));
  };

  const colorValue = custom?.textColorHex ? toRgbHex(parseArgb(custom.textColorHex)) : "#ededed";
  const hasColor = !!custom?.textColorHex;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#0e0e0e]">
      <div className="border-b border-[#1e1e1e] px-4 py-4">
        <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-[#6b6157]">Apps</p>
        <h2 className="mt-1 text-sm font-semibold text-[#ededed]">App labels &amp; text</h2>
        <p className="mt-1 text-[10px] leading-relaxed text-[#6b6157]">
          Overrides are saved per package in the launcher backup. Nicknames are global.
        </p>
      </div>

      <div className="border-b border-[#1e1e1e] p-3">
        <input
          type="search"
          value={query}
          placeholder="Search apps or packages"
          className={INPUT_CLASS}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-[10px] leading-relaxed text-[#6b6157]">
            {entries.length === 0
              ? "Import an inventory from the header to list your apps. Existing customizations also appear here."
              : "No apps match that search."}
          </p>
        ) : (
          <ul className="max-h-56 overflow-y-auto border-b border-[#1e1e1e]">
            {filtered.map((entry) => {
              const isActive = active?.packageName === entry.packageName;
              return (
                <li key={entry.packageName}>
                  <button
                    type="button"
                    className={`flex w-full items-center gap-2 border-b border-[#161616] px-3 py-2 text-left transition ${
                      isActive ? "bg-[#e6e2d8]/10" : "hover:bg-[#151515]"
                    }`}
                    onClick={() => setSelected(entry.packageName)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] text-[#ededed]">{entry.label}</span>
                      <span className="block truncate font-mono text-[9px] text-[#6b6157]">
                        {entry.packageName}
                      </span>
                    </span>
                    {entry.custom && (
                      <span className="shrink-0 rounded bg-[#1f3a25] px-1 py-0.5 font-mono text-[8px] uppercase text-[#4ade80]">
                        edited
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {active && custom && (
          <div className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#ededed]">
                  {custom.customNickname || active.label}
                </p>
                <p className="truncate font-mono text-[9px] text-[#6b6157]">{active.packageName}</p>
              </div>
              <button
                type="button"
                disabled={!active.custom}
                className="shrink-0 rounded border border-[#2f2f2f] px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#ef4444] hover:text-[#ef4444] disabled:cursor-not-allowed disabled:opacity-35"
                onClick={reset}
              >
                Reset
              </button>
            </div>

            <Field label="Nickname" hint="global">
              <DraftInput
                value={custom.customNickname ?? ""}
                placeholder={active.label}
                onCommit={(value) => update({ customNickname: value.trim() || null })}
              />
            </Field>

            <div className="grid grid-cols-2 gap-1.5">
              <Toggle
                label="Favorite"
                checked={custom.isFavorite === true}
                onChange={(checked) => update({ isFavorite: checked })}
              />
              <Toggle
                label="Hidden"
                checked={custom.isHidden === true}
                onChange={(checked) => update({ isHidden: checked })}
              />
            </div>

            <SelectField
              label="Font family"
              value={custom.fontFamily}
              options={FONT_FAMILIES}
              onChange={(value) => update({ fontFamily: value })}
            />
            <SelectField
              label="Weight"
              value={custom.fontWeight}
              options={FONT_WEIGHTS}
              onChange={(value) => update({ fontWeight: value })}
            />

            <div className="grid grid-cols-2 gap-1.5">
              <Field label="Size" hint="sp">
                <DraftInput
                  type="number"
                  min={6}
                  max={40}
                  step={0.5}
                  value={custom.fontSizeSp == null ? "" : String(custom.fontSizeSp)}
                  placeholder="Default"
                  onCommit={(value) => {
                    const next = Number.parseFloat(value);
                    update({ fontSizeSp: Number.isFinite(next) ? next : null });
                  }}
                />
              </Field>
              <Field label="Spacing" hint="sp">
                <DraftInput
                  type="number"
                  min={-2}
                  max={8}
                  step={0.1}
                  value={custom.letterSpacingSp == null ? "" : String(custom.letterSpacingSp)}
                  placeholder="Default"
                  onCommit={(value) => {
                    const next = Number.parseFloat(value);
                    update({ letterSpacingSp: Number.isFinite(next) ? next : null });
                  }}
                />
              </Field>
            </div>

            <Field label="Text colour" hint={custom.textColorHex ?? "default"}>
              <span className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Text colour"
                  className="h-7 w-9 shrink-0 cursor-pointer rounded border border-[#3a3a3a] bg-transparent p-0"
                  value={colorValue}
                  onChange={(event) =>
                    update({ textColorHex: toArgb({ ...parseArgb(event.target.value), a: 255 }) })
                  }
                />
                <span className="font-mono text-[10px] uppercase text-[#a8a29a]">
                  {normalizeArgb(custom.textColorHex) ?? "Default"}
                </span>
                {hasColor && (
                  <button
                    type="button"
                    className="ml-auto rounded border border-[#2f2f2f] px-1.5 text-[11px] text-[#a8a29a] transition hover:border-[#ef4444] hover:text-[#ef4444]"
                    aria-label="Clear text colour"
                    onClick={() => update({ textColorHex: null })}
                  >
                    ×
                  </button>
                )}
              </span>
            </Field>

            <div className="grid grid-cols-2 gap-1.5">
              <SelectField
                label="Align"
                value={custom.textAlign}
                options={TEXT_ALIGNS}
                onChange={(value) => update({ textAlign: value })}
              />
              <SelectField
                label="Case"
                value={custom.textTransform}
                options={TEXT_TRANSFORMS}
                onChange={(value) => update({ textTransform: value })}
              />
            </div>

            <p className="text-[10px] leading-relaxed text-[#6b6157]">
              Reset removes the row so the launcher uses its defaults. A row is also removed when every
              field is back to default.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
