"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

export type Facing = "environment" | "user";
export type CameraState = "off" | "starting" | "on" | "refused" | "missing" | "busy";

/** Between looks. Quick enough to feel instant, and leaves an old tablet time to breathe. */
const LOOK_EVERY = 120;
/** Wide enough to read a card at arm's length. */
const WIDTH = 800;

/** Runs the camera and calls `onCode` with every QR code it sees, over and over, for as long as one is in view. */
export function useCamera(onCode: (text: string) => void) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>("off");
  const [facing, setFacing] = useState<Facing>("environment");
  const stream = useRef<MediaStream | null>(null);
  const seen = useRef(onCode);
  useEffect(() => {
    seen.current = onCode;
  });

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const start = useCallback(
    async (to: Facing) => {
      stop();
      setState("starting");
      setFacing(to);
      try {
        // Our own copy of the reader, so scanning doesn't depend on anyone else's server.
        prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? "/zxing_reader.wasm" : prefix + path) }, fireImmediately: true }).catch(() => {});
        const next = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: to, width: { ideal: 1280 }, height: { ideal: 720 } } });
        stream.current = next;
        const el = video.current;
        if (!el) return stop();
        el.srcObject = next;
        await el.play();
        setState("on");
        // The phone took it back: another app opened it, or it was unplugged.
        next.getVideoTracks()[0].addEventListener("ended", () => stream.current === next && setState("busy"));
      } catch (error) {
        const name = (error as Error)?.name;
        // Asked to play again before it had started: the newer start carries on.
        if (name === "AbortError") return;
        setState(name === "NotAllowedError" ? "refused" : name === "NotReadableError" ? "busy" : "missing");
      }
    },
    [stop],
  );

  useEffect(() => stop, [stop]);

  // iPhones stop the camera while the browser is in the background.
  useEffect(() => {
    if (state !== "on" && state !== "busy") return;
    const back = () => {
      if (document.visibilityState === "visible" && stream.current?.getVideoTracks()[0]?.readyState !== "live") start(facing);
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [state, facing, start]);

  useEffect(() => {
    if (state !== "on") return;
    const canvas = document.createElement("canvas");
    const pen = canvas.getContext("2d", { willReadFrequently: true })!;
    let running = true;
    let timer: ReturnType<typeof setTimeout>;
    async function look() {
      const el = video.current;
      if (el && el.readyState >= 2 && el.videoWidth && document.visibilityState === "visible") {
        const scale = Math.min(1, WIDTH / Math.max(el.videoWidth, el.videoHeight));
        canvas.width = Math.round(el.videoWidth * scale);
        canvas.height = Math.round(el.videoHeight * scale);
        pen.drawImage(el, 0, 0, canvas.width, canvas.height);
        try {
          const [code] = await readBarcodes(pen.getImageData(0, 0, canvas.width, canvas.height), { formats: ["QRCode"], maxNumberOfSymbols: 1 });
          if (running && code?.text) seen.current(code.text);
        } catch (error) {
          console.error("[SCAN]", error);
        }
      }
      if (running) timer = setTimeout(look, LOOK_EVERY);
    }
    look();
    return () => {
      running = false;
      clearTimeout(timer);
    };
  }, [state]);

  return { video, state, facing, start };
}
