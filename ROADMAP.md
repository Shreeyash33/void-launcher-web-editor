# Void Launcher Web Editor — Roadmap

Author: **Ark**

Status order is the agreed build priority. Data shapes for every module already exist in
`WEB_EDITOR_HANDOFF.md`, so later modules do not require schema changes.

## 1. Map editor — **done (v1)**

- [x] Canonical layout model, normalization, IndexedDB autosave
- [x] Pan / zoom / fit / home, drag-to-move pages, add adjacent page previews
- [x] Bidirectional arrow links between edge-adjacent pages, click to toggle
- [x] Page inspector: title, type, grid size, coordinates, secret, home, links
- [x] Android-compatible validation panel with click-to-select
- [x] Layout JSON import and export (`voidlauncher-backup.json`)

## 2. Widget and app-list placement editor — **done (v1)**

- [x] Inventory import (`voidlauncher-inventory.json`): apps, built-in widgets, system widgets
- [x] Per-page grid renderer sized to the page's columns and rows
- [x] Place, select, move, resize and delete items (1-based col/row, spans)
- [x] Built-in widget placement: `APP_LIST`, `CLOCK`, `PAGE_INFO`
- [x] App shortcut placement from the imported app list, with overlap blocking
- [x] System widget placement using the inventory's minimum spans
- [x] Grid editing uses the full 1-based range (`col + colSpan - 1 <= gridCols`), so column 10 and row 20 are reachable
- [ ] Android `BackupValidator` needs the same `- 1` bound before last-column/row exports can import (see the known-bug note in `WEB_EDITOR_HANDOFF.md`)
- [x] Custom widget placement (`custom:<id>`) from the imported bundle
- [x] Exact cell placement: numeric column, row, width and height fields with bounds and overlap checks
- [x] Copy an item and paste it on another page into the first free slot (Ctrl/Cmd+C, Ctrl/Cmd+V)
- [x] Missing-widget warning with a one-click Create action, plus a MISSING badge on orphaned grid items
- [x] `APP_LIST` membership editor (inventory chips plus a raw package list; empty means "add apps on the phone")

## 3. Import / export module — **done (v1)**

- [x] Import widget bundle (`voidlauncher-widgets.json`) with IndexedDB persistence
- [x] Bundle validator mirroring the Android limits (IDs, names, spans, payload, external resources)
- [x] Validation summary: bundle errors count toward the Issues badge, warnings stay in the Widgets tab
- [x] Header export writes the layout and the widget bundle whenever one exists, including an empty bundle that clears phone definitions
- [x] Custom widget placement from the bundle palette
- [x] Unknown-key preservation for root/page/edge/item/background/customization/widget data
- [x] Export and transfer strip internal `__extra` bags; known keys always win over preserved ones
- [x] Compile-and-run round-trip check: `npm run test:roundtrip`
- [x] Android round-trip pass at codec/validator level: every Web fixture was accepted, and the Android exports import cleanly
- [x] Drift fixes: seed the palette for `CUSTOM`, export/clear an empty bundle, normalize `appListPackages`, update background-clear copy
- [ ] Device-only checks remain: visual map/grid/background/widget rendering, SAF multi-select and on-screen status strings (see `Shared/ANDROID_WEB_EDITOR_ROUNDTRIP_RESPONSE_v1.md`)
- [ ] Device check response in `Shared/ANDROID_WEB_EDITOR_DEVICE_CHECK_RESPONSE_v1.md` only verified install/launch/no-crash; every SAF import/export check is marked "not run", so device verification is still manual

## 4. Transfer method — **done (v1)**

- [x] Client-side transport only: download, system share sheet, clipboard, and a compressed QR link
- [x] QR link embeds the layout and widget bundle in the URL fragment (no upload, no backend)
- [x] Phone flow: scan → editor opens with the shared layout → download there → import in the launcher
- [x] Pasting a transfer link into an open tab applies it through a `hashchange` listener
- [x] Loopback warning so a localhost QR is not mistaken for a working phone link
- [x] Transfer dialog warns when the layout still has validation issues
- [ ] Verify the QR flow against the deployed Vercel URL — deferred by the user until the app is near shipping

## 5. UI polish — **partly done**

- [x] Undo / redo with a 50-step history and header buttons
- [x] Keyboard editing: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Delete/Backspace, arrow-key nudge, Escape
- [x] Arrow-key nudge respects grid bounds and shortcut overlap rules
- [x] Transfer dialog focuses on open and closes with Escape
- [x] Loading overlay until the local layout finishes hydrating
- [x] Persistent save-error banner instead of only a small header label
- [x] Header wraps on narrower windows without horizontal overflow
- [x] Live-region announcements for notices
- [x] True mobile drawer for the right inspector panel (backdrop, Escape to close)
- [x] Mobile GRID page switcher and widget palette drawer
- [x] Focus trap inside the transfer dialog, with focus restored on close
- [x] Two-step confirmation for page deletion and clearing the widget bundle
- [x] Mobile inspector drawer focuses its Close button on open and restores focus to the Panel trigger

## 6. Themes — **done (v1)**

- [x] Theme selector: `SYSTEM`, `DARK`, `LIGHT`, `CUSTOM`
- [x] Orientation selector and coordinate-detail toggle
- [x] Raw custom palette editor (8 colour roles, reset to default)
- [x] Live phone preview of the active palette, with both variants for `SYSTEM`
- [x] Four presets: Void, Paper, Slate, Ember
- [x] WCAG contrast checks for body text and surface text
- [x] Background editor: global and per-page colour backgrounds with opacity
- [x] Background editor: global and per-page gradients (2–5 stops, positions, opacity, angle)
- [x] Background editor: image backgrounds (file picker, token, 2 MiB cap, magic-byte preview)
- [x] Empty `backgrounds` export intentionally clears all backgrounds and stored background images on current Android
- [x] App customization editor: nickname, favourite/hidden, font, size, weight, spacing, colour, alignment, case

## 7. Custom widget authoring — **done (v1)**

- [x] Bundle editor for HTML/CSS/JS widgets with the Android bundle limits
- [x] Create, edit, duplicate, reorder and delete widgets from the Widgets tab (delete asks for confirmation)
- [x] Live sandboxed preview with a CSP that blocks network access, debounced by 300 ms
- [x] ID rename validates the pattern and rewrites matching `custom:<id>` layout references
- [x] Per-widget validation: blank HTML, external resources, duplicate IDs and the 256 KB payload cap
- [x] Live payload meter with HTML/CSS/JS byte counts
- [x] Six starter templates (clock, week strip, quote, progress ring, checklist, stat card) with unique IDs
- [x] Import, export and clear the bundle; authored widgets persist in IndexedDB
- [x] Deterministic coloured placeholder app icons (initial from the inventory label); optional icon sidecar later
