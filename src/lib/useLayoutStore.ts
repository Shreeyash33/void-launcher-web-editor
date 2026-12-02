"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createCanonicalLayout, type LayoutDocument } from "./model";
import { loadLayout, saveLayout } from "./storage";

const HISTORY_LIMIT = 50;

type LayoutUpdater = LayoutDocument | ((current: LayoutDocument) => LayoutDocument);

export function useLayoutStore() {
  const [layout, setLayoutState] = useState<LayoutDocument>(() => createCanonicalLayout());
  const [hydrated, setHydrated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const layoutRef = useRef(layout);
  const pastRef = useRef<LayoutDocument[]>([]);
  const futureRef = useRef<LayoutDocument[]>([]);
  const [, setHistoryTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadLayout()
      .then((saved) => {
        if (cancelled) return;
        if (saved) {
          layoutRef.current = saved;
          setLayoutState(saved);
        }
        setHydrated(true);
      })
      .catch(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    setSaving(true);
    saveLayout(layout)
      .then(() => {
        if (cancelled) return;
        setSaving(false);
        setSaveError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setSaving(false);
        setSaveError(error instanceof Error ? error.message : "Local save unavailable.");
      });
    return () => {
      cancelled = true;
    };
  }, [layout, hydrated]);

  const applyLayout = useCallback((next: LayoutUpdater) => {
    const current = layoutRef.current;
    const resolved = typeof next === "function" ? next(current) : next;
    if (resolved === current) return;
    pastRef.current = [...pastRef.current.slice(-(HISTORY_LIMIT - 1)), current];
    futureRef.current = [];
    layoutRef.current = resolved;
    setLayoutState(resolved);
    setHistoryTick((tick) => tick + 1);
  }, []);

  const undo = useCallback(() => {
    const previous = pastRef.current.pop();
    if (!previous) return;
    futureRef.current = [...futureRef.current, layoutRef.current];
    layoutRef.current = previous;
    setLayoutState(previous);
    setHistoryTick((tick) => tick + 1);
  }, []);

  const redo = useCallback(() => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current = [...pastRef.current, layoutRef.current];
    layoutRef.current = next;
    setLayoutState(next);
    setHistoryTick((tick) => tick + 1);
  }, []);

  const resetToCanonical = useCallback(() => {
    applyLayout(createCanonicalLayout());
  }, [applyLayout]);

  return {
    layout,
    setLayout: applyLayout,
    undo,
    redo,
    canUndo: pastRef.current.length > 0,
    canRedo: futureRef.current.length > 0,
    hydrated,
    saving,
    saveError,
    resetToCanonical,
  };
}
