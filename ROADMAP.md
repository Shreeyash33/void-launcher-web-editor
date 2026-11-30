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
- [x] Item bounds follow `col + colSpan <= gridCols` so exports pass Android validation
- [x] Custom widget placement (`custom:<id>`) from the imported bundle

## 3. Import / export module — **done (v1)**

- [x] Import widget bundle (`voidlauncher-widgets.json`) with IndexedDB persistence
- [x] Bundle validator mirroring the Android limits (IDs, names, spans, payload, external resources)
- [x] Validation summary: bundle errors count toward the Issues badge, warnings stay in the Widgets tab
- [x] Header export writes the layout, and the widget bundle when one is loaded
- [x] Custom widget placement from the bundle palette
- [ ] Round-trip verification against the Android app (needs a device test)
- [ ] Unknown-key preservation policy for future versions

## 4. Transfer method — **done (v1)**

- [x] Client-side transport only: download, system share sheet, clipboard, and a compressed QR link
- [x] QR link embeds the layout and widget bundle in the URL fragment (no upload, no backend)
- [x] Phone flow: scan → editor opens with the shared layout → download there → import in the launcher
- [x] Pasting a transfer link into an open tab applies it through a `hashchange` listener
- [x] Loopback warning so a localhost QR is not mistaken for a working phone link
- [x] Transfer dialog warns when the layout still has validation issues
- [ ] Verify the QR flow against the deployed Vercel URL

## 5. UI polish

- [ ] Keyboard shortcuts and focus management
- [ ] Responsive layout for narrower windows
- [ ] Empty, loading and error states

## 6. Themes — **partly done**

- [x] Theme selector: `SYSTEM`, `DARK`, `LIGHT`, `CUSTOM`
- [x] Orientation selector and coordinate-detail toggle
- [x] Raw custom palette editor (8 colour roles, reset to default)
- [ ] Visual theme maker: live phone preview, presets, contrast checks
- [ ] Background editor: global and per-page, colour / gradient / image
- [ ] App customization editor: nickname, font, size, weight, colour, alignment

## 7. Custom widget authoring

- [ ] Bundle editor for HTML/CSS/JS widgets with the Android bundle limits
- [ ] Placeholder app icons; optional icon sidecar later
