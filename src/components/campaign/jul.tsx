"use client";

import { useEffect, useRef } from "react";

// Julestemning: et roligt snefald og en nissehue på logoet. Holdes diskret, så siden
// stadig føles rolig og premium: få, små fnug, langsomt fald, ingen klik-blokering.

/** Nissehue, der sidder på P'et i logoet. Lægges i et positioneret logo-link. */
export function SantaHat() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 52"
      style={{ position: "absolute", left: "-11%", top: "-50%", width: "22%", height: "auto", transform: "rotate(-16deg)", pointerEvents: "none", overflow: "visible" }}
    >
      <path d="M8 40 C14 22 26 8 44 6 C52 5 58 10 60 18 C54 14 48 14 44 18 C40 24 40 32 42 40 Z" fill="#b8282f" />
      <path d="M44 6 C52 5 58 10 60 18 C56 15 51 14 47 15 Z" fill="#8f1d23" opacity=".55" />
      <rect x="3" y="37" width="44" height="11" rx="5.5" fill="#f6f4ef" />
      <circle cx="60" cy="20" r="6" fill="#f6f4ef" />
    </svg>
  );
}

type Flake = { x: number; y: number; r: number; vy: number; vx: number; phase: number };

/** Stille snefald over hele siden. Slås fra ved "reducer bevægelse". */
export function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let w = 0, h = 0, raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const flakes: Flake[] = [];
    const make = (top: boolean): Flake => ({
      x: Math.random() * w,
      y: top ? -10 : Math.random() * h,
      r: 1.5 + Math.random() * 2.6,
      vy: 0.25 + Math.random() * 0.55,
      vx: -0.15 + Math.random() * 0.3,
      phase: Math.random() * Math.PI * 2,
    });
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = w < 700 ? 28 : 55;
      while (flakes.length < target) flakes.push(make(false));
      flakes.length = target;
    };
    resize();
    window.addEventListener("resize", resize);
    let t = 0;
    const tick = () => {
      t += 0.01;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(t + f.phase) * 0.25;
        if (f.y > h + 10) Object.assign(f, make(true));
        if (f.x < -10) f.x = w + 10; else if (f.x > w + 10) f.x = -10;
        // Hvidt fnug med en blød grøngrå kant, så det ses på både hvid og grøn baggrund.
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r + 0.9, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(90,140,111,0.26)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.95)";
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);

  return <canvas ref={ref} aria-hidden="true" style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 30 }} />;
}
