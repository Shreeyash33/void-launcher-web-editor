"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { formatBytes, serializeBundle } from "@/lib/bundle";
import { serializeLayout, type LayoutDocument, type WidgetBundle } from "@/lib/model";
import {
  buildShareFiles,
  buildTransferUrl,
  encodeTransfer,
  isLoopbackHost,
  QR_SAFE_URL_LENGTH,
} from "@/lib/transfer";

interface TransferDialogProps {
  layout: LayoutDocument;
  bundle: WidgetBundle | null;
  issueCount: number;
  onClose: () => void;
  onDownload: () => void;
  onNotice: (kind: "error" | "info", text: string) => void;
}

export function TransferDialog({
  layout,
  bundle,
  issueCount,
  onClose,
  onDownload,
  onNotice,
}: TransferDialogProps) {
  const [shareSupported, setShareSupported] = useState(false);
  const [previousFocus] = useState<HTMLElement | null>(() =>
    typeof document !== "undefined" && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const files = useMemo(() => buildShareFiles(layout, bundle), [layout, bundle]);
  const encoded = useMemo(() => encodeTransfer({ layout, bundle }), [layout, bundle]);
  const url = useMemo(() => {
    try {
      return buildTransferUrl(encoded);
    } catch {
      return "";
    }
  }, [encoded]);
  const tooLong = url.length > QR_SAFE_URL_LENGTH;
  const loopback = isLoopbackHost();
  const payloadBytes = useMemo(() => new TextEncoder().encode(encoded).length, [encoded]);

  useEffect(() => {
    try {
      setShareSupported(typeof navigator.canShare === "function" && navigator.canShare({ files }));
    } catch {
      setShareSupported(false);
    }
  }, [files]);

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    const selector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusables = () => Array.from(node.querySelectorAll<HTMLElement>(selector));
    focusables()[0]?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previousFocus?.focus();
    };
  }, [previousFocus]);

  const handleShare = async () => {
    try {
      await navigator.share({ files, title: "Void Launcher backup" });
      onNotice("info", "Shared the backup files.");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      onNotice("error", "Sharing failed. Use Download instead.");
    }
  };

  const handleCopy = async (data: unknown, label: string) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      onNotice("info", `${label} copied to the clipboard.`);
    } catch {
      onNotice("error", "Clipboard access was blocked. Use Download instead.");
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      onNotice("info", "Transfer link copied.");
    } catch {
      onNotice("error", "Clipboard access was blocked.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close transfer dialog"
        className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="transfer-title"
        className="relative z-10 flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#2f2f2f] bg-[#0b0b0b] shadow-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#1e1e1e] px-5 py-4">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.25em] text-[#6b6157]">Transfer</p>
            <h2 id="transfer-title" className="mt-1 text-sm font-semibold text-[#ededed]">
              Move this layout to the phone
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-[#6b6157]">
              Everything stays on your device. Nothing is uploaded to a server.
            </p>
          </div>
          <button
            type="button"
            autoFocus
            className="rounded-lg border border-[#3a3a3a] bg-[#141414] px-2 py-1 font-mono text-[10px] text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {issueCount > 0 && (
            <p className="rounded-lg border border-[#4a3a1f] bg-[#1c160f] px-3 py-2 text-[11px] leading-relaxed text-[#d9a441]">
              This layout has {issueCount} validation issue{issueCount === 1 ? "" : "s"}. The launcher rejects the
              file on import until they are fixed — check the Issues tab first.
            </p>
          )}

          <section className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              className="flex flex-col items-start gap-1 rounded-xl border border-[#e6e2d8] bg-[#e6e2d8] px-4 py-3 text-left text-[#080808] transition hover:bg-[#f0ece2]"
              onClick={onDownload}
            >
              <span className="text-sm font-semibold">Download files</span>
              <span className="text-[11px] leading-snug opacity-80">
                Saves{" "}
                {bundle
                  ? bundle.widgets.length === 0
                    ? "the layout and an empty bundle that clears custom widgets"
                    : "the layout and widget bundle"
                  : "the layout"}{" "}
                to this computer. Then move them to the phone by USB, cloud drive or chat.
              </span>
            </button>
            <button
              type="button"
              disabled={!shareSupported}
              className="flex flex-col items-start gap-1 rounded-xl border border-[#3a3a3a] bg-[#141414] px-4 py-3 text-left text-[#ededed] transition hover:border-[#e6e2d8] disabled:cursor-not-allowed disabled:opacity-40"
              onClick={handleShare}
            >
              <span className="text-sm font-semibold">Share files</span>
              <span className="text-[11px] leading-snug text-[#a8a29a]">
                {shareSupported
                  ? "Opens the system share sheet so you can send the files straight to your phone."
                  : "This browser cannot share files. Use Download or the QR link instead."}
              </span>
            </button>
          </section>

          <section className="rounded-xl border border-[#242424] bg-[#0e0e0e] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-xs font-semibold text-[#ededed]">QR link</h3>
                <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-[#6b6157]">
                  Scan with the phone camera to open this exact layout in the editor on the phone, then download
                  it there and import it in Void Launcher.
                </p>
                <p className="mt-2 font-mono text-[9px] uppercase tracking-wider text-[#4a4a4a]">
                  Payload {formatBytes(payloadBytes)} · link {url.length} chars
                </p>
              </div>
              {!tooLong && url ? (
                <div className="shrink-0 rounded-lg bg-[#f5f3ee] p-2">
                  <QRCodeSVG
                    value={url}
                    size={148}
                    level="L"
                    marginSize={1}
                    bgColor="#f5f3ee"
                    fgColor="#080808"
                    title="Scan to open this layout on your phone"
                  />
                </div>
              ) : (
                <div className="w-40 shrink-0 rounded-lg border border-dashed border-[#3a3a3a] p-3 text-center font-mono text-[9px] leading-relaxed text-[#6b6157]">
                  Layout too large for a QR link. Use Download or Share.
                </div>
              )}
            </div>

            {loopback && !tooLong && url && (
              <p className="mt-3 rounded-lg border border-[#4a3a1f] bg-[#1c160f] px-3 py-2 text-[10px] leading-relaxed text-[#d9a441]">
                This editor is running on localhost, so the QR points to an address your phone cannot reach. It
                works once the editor is deployed to a public URL.
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={!url}
                className="rounded-lg border border-[#3a3a3a] bg-[#141414] px-2.5 py-1 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8] disabled:cursor-not-allowed disabled:opacity-40"
                onClick={handleCopyLink}
              >
                Copy link
              </button>
              <button
                type="button"
                className="rounded-lg border border-[#3a3a3a] bg-[#141414] px-2.5 py-1 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
                onClick={() => void handleCopy(serializeLayout(layout), "Layout JSON")}
              >
                Copy layout JSON
              </button>
              {bundle && (
                <button
                  type="button"
                  className="rounded-lg border border-[#3a3a3a] bg-[#141414] px-2.5 py-1 font-mono text-[9px] uppercase tracking-wider text-[#a8a29a] transition hover:border-[#e6e2d8] hover:text-[#e6e2d8]"
                  onClick={() => void handleCopy(serializeBundle(bundle), "Widget bundle JSON")}
                >
                  Copy bundle JSON
                </button>
              )}
            </div>
          </section>

          <section>
            <h3 className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#6b6157]">On the phone</h3>
            <ol className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-[#a8a29a]">
              <li>
                <span className="font-mono text-[#e6e2d8]">1.</span> Get{" "}
                <span className="font-mono text-[#e6e2d8]">voidlauncher-backup.json</span>
                {bundle ? (
                  <>
                    {" "}
                    and <span className="font-mono text-[#e6e2d8]">voidlauncher-widgets.json</span>
                  </>
                ) : null}{" "}
                onto the phone.
              </li>
              <li>
                <span className="font-mono text-[#e6e2d8]">2.</span> Open Void Launcher → Backup → Import and pick
                the layout file first, then the widget bundle if you have one.
              </li>
              <li>
                <span className="font-mono text-[#e6e2d8]">3.</span> Inventory is read-only: import{" "}
                <span className="font-mono text-[#e6e2d8]">voidlauncher-inventory.json</span> here only to place
                real apps.
              </li>
              {bundle && bundle.widgets.length === 0 && (
                <li className="rounded-lg border border-[#4a3a1f] bg-[#1c160f] px-2 py-1.5 text-[10px] text-[#d9a441]">
                  This bundle is empty on purpose. Importing it deletes every custom widget definition on the phone.
                </li>
              )}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
