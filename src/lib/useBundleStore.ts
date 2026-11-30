"use client";

import { useCallback, useEffect, useState } from "react";
import { createEmptyBundle, normalizeBundle } from "./bundle";
import type { WidgetBundle } from "./model";
import { BUNDLE_KEY, loadDocument, saveDocument } from "./storage";

export function useBundleStore() {
  const [bundle, setBundleState] = useState<WidgetBundle | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadDocument<unknown>(BUNDLE_KEY)
      .then((saved) => {
        if (cancelled) return;
        if (saved) setBundleState(normalizeBundle(saved));
        setHydrated(true);
      })
      .catch(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setBundle = useCallback((next: WidgetBundle | null) => {
    setBundleState(next);
    saveDocument(BUNDLE_KEY, next).catch(() => undefined);
  }, []);

  return { bundle, setBundle, hydrated, createEmptyBundle };
}
