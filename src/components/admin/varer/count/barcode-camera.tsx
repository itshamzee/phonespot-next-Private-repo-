"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Notice } from "@/components/admin/ui";

const REGION = "optaelling-scanner";

/**
 * Stregkodescanner i fuld skærm (html5-qrcode, samme opsætning som hurtig-
 * optagelsen i products/quick-cover.tsx). Starter ved montering, melder den
 * første kode og stopper kameraet, når den afmonteres.
 */
export function BarcodeCamera({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  const onCodeRef = useRef(onCode);
  useEffect(() => {
    onCodeRef.current = onCode;
  });

  useEffect(() => {
    let cancelled = false;
    let stop: (() => Promise<void>) | null = null;
    let done = false;

    async function start() {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
      if (cancelled) return;
      const scanner = new Html5Qrcode(REGION, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.CODE_128,
        ],
        verbose: false,
      });
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: (w: number, h: number) => ({ width: Math.round(Math.min(w * 0.85, 420)), height: Math.round(Math.min(h * 0.35, 200)) }) },
        (text) => {
          // Kameraet melder samme kode flere gange; kun den første tæller.
          if (done || cancelled) return;
          done = true;
          onCodeRef.current(text);
        },
        () => {},
      );
      stop = () => scanner.stop().then(() => scanner.clear());
      // Lukket, mens kameraet var ved at starte.
      if (cancelled) await stop();
    }

    start().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
      void stop?.().catch(() => {});
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black">
      <p className="px-4 pb-2 pt-[max(16px,env(safe-area-inset-top))] text-center text-[15px] text-white/80">
        Hold stregkoden inden for rammen
      </p>
      <div className="flex flex-1 items-center justify-center overflow-hidden">
        <div id={REGION} className="w-full" />
      </div>
      <div className="flex flex-col gap-3 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
        {failed && <Notice tone="danger">Kameraet kunne ikke startes. Giv adgang til kameraet, eller søg på navn.</Notice>}
        <Button className="h-14 w-full text-[16px]" onClick={onClose}>
          Luk scanner
        </Button>
      </div>
    </div>
  );
}
