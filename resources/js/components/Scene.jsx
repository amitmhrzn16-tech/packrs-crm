import { useEffect, useRef } from "react";

let able;
/** A probe holds on to graphics memory, so this asks once and lets go. */
function can3d() {
  if (able === undefined) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      able = Boolean(gl) && "DecompressionStream" in window;
    } catch { able = false; }
  }
  return able;
}
const wanted = () => !matchMedia("(prefers-reduced-motion: reduce)").matches && !navigator.connection?.saveData && !/(^|-)2g$/.test(navigator.connection?.effectiveType ?? "");

const REST = 20_000;

/**
 * A scene's picture. It comes alive in 3D when a pointer rests on it or a finger taps it, or by itself with `plays`,
 * and goes quiet again so a page left open all day costs nothing. The canvas fills the nearest .band.
 */
export default function Scene({ scene, plays = false, className = "" }) {
  const box = useRef(null);

  useEffect(() => {
    const el = box.current;
    const off = new AbortController();
    const { signal } = off;
    let [play, asked, rest] = [null, false, 0];

    const drop = () => { play?.stop(); play = null; };
    const quiet = (after) => { clearTimeout(rest); rest = setTimeout(() => play?.hold(true), after); };
    const wake = (stay) => { clearTimeout(rest); play?.hold(false); start(); if (!stay) quiet(REST); };
    async function start() {
      if (asked || !wanted() || !can3d()) return;
      asked = true;
      try {
        const { startScene } = await import("../scene/stage.js");
        if (signal.aborted) return;
        play = await startScene({ top: el.closest(".band"), box: el, url: scene.file, act: scene.name, onFail: drop, signal });
        if (signal.aborted) drop();
      } catch { /* the picture stays */ }
    }

    el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") wake(true); }, { signal });
    el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") quiet(4000); }, { signal });
    el.addEventListener("pointerdown", () => wake(false), { signal });
    const first = plays ? setTimeout(() => wake(false), 350) : 0; // the page itself goes first
    return () => { off.abort(); clearTimeout(first); clearTimeout(rest); drop(); };
  }, [scene, plays]);

  return <div ref={box} aria-hidden="true" className={`scene ${className}`}><img src={scene.picture} alt="" draggable="false" /></div>;
}
