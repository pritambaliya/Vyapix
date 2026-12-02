import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { X } from "lucide-react";

const waitForVideoReady = (video, timeoutMs = 6000) =>
    new Promise((resolve, reject) => {
        if (!video) {
            reject(new Error("Video element is not mounted."));
            return;
        }

        const hasFrames = () =>
            video.readyState >= 2 &&
            video.videoWidth > 0 &&
            video.videoHeight > 0;

        if (hasFrames() && !video.paused) {
            resolve();
            return;
        }

        let settled = false;
        const cleanup = () => {
            clearTimeout(timer);
            video.removeEventListener("loadedmetadata", onReadyEvent);
            video.removeEventListener("loadeddata", onReadyEvent);
            video.removeEventListener("canplay", onReadyEvent);
            video.removeEventListener("playing", onReadyEvent);
        };

        const tryResolve = async () => {
            if (settled) return;
            try {
                if (video.paused) {
                    await video.play();
                }
            } catch (playErr) {
                // Ignore transient AbortError when stream/source is still settling
                if (playErr?.name !== "AbortError") {
                    settled = true;
                    cleanup();
                    reject(playErr);
                    return;
                }
            }

            if (hasFrames()) {
                settled = true;
                cleanup();
                resolve();
            }
        };

        const onReadyEvent = () => {
            tryResolve();
        };

        const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            cleanup();
            if (hasFrames()) {
                resolve();
            } else {
                reject(
                    new Error(
                        "Camera started, but video frames could not be rendered. Please check camera permissions or try another browser."
                    )
                );
            }
        }, timeoutMs);

        video.addEventListener("loadedmetadata", onReadyEvent);
        video.addEventListener("loadeddata", onReadyEvent);
        video.addEventListener("canplay", onReadyEvent);
        video.addEventListener("playing", onReadyEvent);

        // Kick off play immediately if metadata is already available
        tryResolve();
    });

const acquireCameraStream = async () => {
    const devices = await navigator.mediaDevices
        .enumerateDevices()
        .catch(() => []);
    const videoInputs = devices.filter((d) => d.kind === "videoinput");

    if (videoInputs.length === 0 && devices.length > 0) {
        const err = new Error("No camera found. Connect a camera and try again.");
        err.name = "NotFoundError";
        throw err;
    }

    const preferredConstraints = {
        audio: false,
        video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
        },
    };

    try {
        return await navigator.mediaDevices.getUserMedia(preferredConstraints);
    } catch (err) {
        if (
            err?.name === "OverconstrainedError" ||
            err?.name === "ConstraintNotSatisfiedError"
        ) {
            return navigator.mediaDevices.getUserMedia({
                audio: false,
                video: true,
            });
        }
        throw err;
    }
};

export default function BarcodeScanner({ isOpen = true, onScan, onClose }) {
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const controlsRef = useRef(null);
    const scannedRef = useRef(false);
    const callbacksRef = useRef({ onScan, onClose });

    const [error, setError] = useState("");
    const [starting, setStarting] = useState(true);

    // Keep callbacks updated without restarting the camera.
    useEffect(() => {
        callbacksRef.current = { onScan, onClose };
    }, [onScan, onClose]);

    const stopScanner = useCallback(() => {
        try {
            controlsRef.current?.stop();
        } catch (err) {
            console.error("Error stopping scanner:", err);
        }
        controlsRef.current = null;

        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }

        const video = videoRef.current;
        if (video) {
            if (video.srcObject) {
                video.srcObject.getTracks().forEach((track) => track.stop());
                video.srcObject = null;
            }
            video.removeAttribute("src");
        }
    }, []);

    useEffect(() => {
        if (!isOpen) return;

        let active = true;
        scannedRef.current = false;

        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
            BarcodeFormat.EAN_13,
            BarcodeFormat.EAN_8,
            BarcodeFormat.UPC_A,
            BarcodeFormat.UPC_E,
            BarcodeFormat.CODE_128,
            BarcodeFormat.CODE_39,
            BarcodeFormat.ITF,
            BarcodeFormat.CODABAR,
        ]);

        const reader = new BrowserMultiFormatReader(hints, {
            delayBetweenScanAttempts: 150,
            delayBetweenScanSuccess: 500,
        });

        const startScanner = async () => {
            let acquiredStream = null;

            try {
                setError("");
                setStarting(true);

                if (!navigator.mediaDevices?.getUserMedia) {
                    throw new Error(
                        "Camera is unavailable. Please use HTTPS or localhost."
                    );
                }

                acquiredStream = await acquireCameraStream();

                // If React StrictMode or modal close unmounted this effect while awaiting getUserMedia,
                // stop the stream immediately without touching videoRef.current.
                if (!active || !videoRef.current) {
                    acquiredStream.getTracks().forEach((track) => track.stop());
                    return;
                }

                const video = videoRef.current;
                streamRef.current = acquiredStream;

                video.muted = true;
                video.playsInline = true;
                video.autoplay = true;
                video.srcObject = acquiredStream;

                await waitForVideoReady(video);

                if (!active || !videoRef.current) {
                    stopScanner();
                    return;
                }

                setStarting(false);

                const controls = await reader.decodeFromStream(
                    acquiredStream,
                    video,
                    (result) => {
                        if (!active || !result || scannedRef.current) {
                            return;
                        }

                        const barcode = result.getText()?.trim();
                        if (!barcode) return;

                        scannedRef.current = true;
                        stopScanner();

                        try {
                            callbacksRef.current.onScan?.(barcode);
                        } finally {
                            callbacksRef.current.onClose?.();
                        }
                    }
                );

                if (!active) {
                    controls.stop();
                    stopScanner();
                    return;
                }

                controlsRef.current = controls;
            } catch (err) {
                console.error("Barcode scanner error:", err);

                if (acquiredStream && !streamRef.current) {
                    acquiredStream.getTracks().forEach((track) => track.stop());
                }

                if (!active) return;

                stopScanner();
                setStarting(false);

                if (err?.name === "NotAllowedError") {
                    setError(
                        "Camera permission denied. Please allow camera access in your browser settings."
                    );
                } else if (err?.name === "NotFoundError") {
                    setError(
                        "No camera found. Connect a camera and try again."
                    );
                } else if (err?.name === "NotReadableError") {
                    setError(
                        "Camera is currently being used by another application."
                    );
                } else {
                    setError(
                        err?.message ||
                            "Unable to start the camera. Please try again."
                    );
                }
            }
        };

        startScanner();

        return () => {
            active = false;
            stopScanner();
        };
    }, [isOpen, stopScanner]);

    const handleClose = useCallback(() => {
        stopScanner();
        callbacksRef.current.onClose?.();
    }, [stopScanner]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                handleClose();
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, handleClose]);

    if (!isOpen || typeof document === "undefined") return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
            onClick={handleClose}
            role="dialog"
            aria-modal="true"
            aria-label="Scan Product Barcode"
        >
            <div
                className="w-full max-w-md space-y-4 rounded-2xl border border-orange-100 bg-white p-5 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                            Scan Product Barcode
                        </h3>
                        <span className="flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-600">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-orange-500" />
                            Live
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={handleClose}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Close barcode scanner"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Camera Preview */}
                <div className="relative h-64 w-full overflow-hidden rounded-xl bg-slate-950 sm:h-72">
                    <video
                        ref={videoRef}
                        className="block h-full w-full object-cover"
                        autoPlay
                        muted
                        playsInline
                    />

                    {!error && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <div className="relative h-24 w-[85%] max-w-sm">
                                <div className="absolute inset-0 rounded-lg border-2 border-orange-400" />
                                <div className="absolute left-0 right-0 top-1/2 border-t-2 border-orange-400" />
                            </div>
                        </div>
                    )}

                    {starting && !error && (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75">
                            <p className="text-sm font-medium text-white">
                                Starting camera...
                            </p>
                        </div>
                    )}
                </div>

                {/* Instructions */}
                {!error && (
                    <p className="text-xs text-slate-600">
                        Position the barcode inside the frame (EAN-13, EAN-8, UPC-A, UPC-E, CODE-128, CODE-39).
                    </p>
                )}

                {/* Error */}
                {error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                        <p className="font-semibold">Scanner Error</p>
                        <p className="mt-1 break-words">{error}</p>
                        <p className="mt-1.5 text-rose-600">
                            Check camera permissions and ensure no other application is using the camera.
                        </p>
                    </div>
                )}

                {/* Close */}
                <button
                    type="button"
                    onClick={handleClose}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                    Cancel
                </button>
            </div>
        </div>,
        document.body
    );
}
