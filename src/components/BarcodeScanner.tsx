import { XIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"] as const;
const SCAN_INTERVAL_MS = 250;

interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}

async function createDetector(): Promise<Detector> {
  const native = (globalThis as { BarcodeDetector?: { new (o: object): Detector; getSupportedFormats(): Promise<string[]> } })
    .BarcodeDetector;
  if (native) {
    const supported = await native.getSupportedFormats().catch(() => [] as string[]);
    if (FORMATS.some((f) => supported.includes(f))) return new native({ formats: [...FORMATS] });
  }
  const { BarcodeDetector } = await import("barcode-detector/ponyfill");
  return new BarcodeDetector({ formats: [...FORMATS] });
}

function describeCameraError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") return "Camera access was blocked. Allow it in your browser settings, or type the barcode instead.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera was found on this device.";
  if (!window.isSecureContext) return "The camera only works over HTTPS.";
  return "The camera could not be started. Type the barcode number instead.";
}

export function BarcodeScanner({ onDetected, onClose }: { onDetected: (code: string) => void; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">("starting");
  const [message, setMessage] = useState("");

  useEffect(() => {
    dialogRef.current?.showModal();
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("unsupported", "NotFoundError");
      const [detector, media] = await Promise.all([
        createDetector(),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }),
      ]);
      stream = media;
      if (stopped) return;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = media;
      await video.play();
      setStatus("scanning");

      const tick = async () => {
        if (stopped) return;
        try {
          if (video.readyState >= 2) {
            const [hit] = await detector.detect(video);
            if (hit?.rawValue && /^\d{8,14}$/.test(hit.rawValue)) {
              stopped = true;
              navigator.vibrate?.(40);
              onDetected(hit.rawValue);
              return;
            }
          }
        } catch {
          /* a single failed frame is not fatal; keep scanning */
        }
        timer = setTimeout(tick, SCAN_INTERVAL_MS);
      };
      void tick();
    };

    start().catch((error: unknown) => {
      if (stopped) return;
      setStatus("error");
      setMessage(describeCameraError(error));
    });

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onDetected]);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === dialogRef.current && onClose()}
      aria-labelledby="scanner-title"
      className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-ink/50 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-center justify-between px-5 pt-4 pb-3">
        <h2 id="scanner-title" className="font-semibold">
          Scan a barcode
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scanner"
          className="press grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink"
        >
          <XIcon size={18} />
        </button>
      </div>
      <div className="relative mx-5 aspect-[4/3] overflow-hidden rounded-xl bg-ink">
        <video ref={videoRef} muted playsInline className="size-full object-cover" />
        {status === "scanning" && (
          <div aria-hidden className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-xl border-2 border-accent-ink/90" />
        )}
        {status === "starting" && <div className="skeleton absolute inset-0" aria-label="Starting camera" />}
        {status === "error" && (
          <p role="alert" className="absolute inset-0 grid place-items-center bg-surface-2 p-6 text-center text-sm text-ink-2">
            {message}
          </p>
        )}
      </div>
      <p className="px-5 pt-3 pb-5 text-sm text-ink-3">
        Hold the barcode inside the frame. It is read on your device; no image leaves your phone.
      </p>
    </dialog>
  );
}
