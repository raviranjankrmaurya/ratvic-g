// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef } from "react";

type FieldVariant = "burst" | "clusters";

interface BurstParticle {
  baseAngle: number;
  baseRadius: number;
  length: number;
  thickness: number;
  driftPhase: number;
  driftSpeed: number;
  isPrimary: boolean;
}

/**
 * Antigravity-inspired lightweight HTML5 2D particle field canvas.
 * Supports:
 * - "burst": directional outward radial flecks around centered hero/CTA whitespace.
 * - "clusters": structured telemetry rings & bracket clusters for dual audience showcase.
 * Adapts to Dark/Light themes (or forceDark on dark feature bands) and pauses when hidden/offscreen
 * or when prefers-reduced-motion is active.
 */
export function AntigravityFieldCanvas({
  variant = "burst",
  forceDark = false,
}: {
  variant?: FieldVariant;
  forceDark?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let isVisible = true;
    let particles: BurstParticle[] = [];

    const pointer = { x: 0.5, y: 0.5, active: false };

    const getPalette = () => {
      const isLight = !forceDark && document.documentElement.classList.contains("light");
      return isLight
        ? {
            primary: "rgba(0, 122, 116, 0.72)",
            secondary: "rgba(52, 64, 84, 0.34)",
          }
        : {
            primary: "rgba(36, 182, 166, 0.78)",
            secondary: "rgba(148, 163, 184, 0.32)",
          };
    };

    const seed = () => {
      const count = width < 640 ? 96 : width < 1024 ? 150 : 210;
      const list: BurstParticle[] = [];
      for (let i = 0; i < count; i++) {
        // Golden-ratio quasi-random polar distribution
        const t = (i * 0.61803398875) % 1;
        const rNorm = 0.24 + ((i * 0.38196601125) % 0.74);
        list.push({
          baseAngle: t * Math.PI * 2,
          baseRadius: rNorm,
          length: variant === "clusters" ? 2.4 : 4.5 + (i % 4) * 2.2,
          thickness: i % 5 === 0 ? 2.1 : 1.5,
          driftPhase: i * 0.57,
          driftSpeed: 0.00045 + (i % 6) * 0.00009,
          isPrimary: i % 3 !== 1,
        });
      }
      particles = list;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      width = rect.width;
      height = rect.height;
      const maxDpr = width < 640 ? 1.5 : 2;
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const renderBurst = (timeMs: number) => {
      const palette = getPalette();
      const cx = width * (0.5 + (pointer.active && !reducedMotion ? (pointer.x - 0.5) * 0.025 : 0));
      const cy = height * (0.48 + (pointer.active && !reducedMotion ? (pointer.y - 0.5) * 0.025 : 0));
      const maxRx = Math.max(width * 0.54, 340);
      const maxRy = Math.max(height * 0.52, 240);

      ctx.lineCap = "round";
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const pulse = reducedMotion ? 0 : Math.sin(timeMs * p.driftSpeed + p.driftPhase) * 0.028;
        const r = Math.min(1.02, p.baseRadius + pulse);
        const angle = p.baseAngle + (reducedMotion ? 0 : Math.sin(timeMs * 0.0002 + p.driftPhase) * 0.018);

        const x = cx + Math.cos(angle) * (r * maxRx);
        const y = cy + Math.sin(angle) * (r * maxRy);

        // Softly attenuate flecks inside the central typography safe-zone
        const nx = (x - cx) / (width * 0.34);
        const ny = (y - cy) / (height * 0.28);
        if (nx * nx + ny * ny < 0.72) continue;

        const dx = Math.cos(angle) * p.length;
        const dy = Math.sin(angle) * p.length;

        ctx.strokeStyle = p.isPrimary ? palette.primary : palette.secondary;
        ctx.lineWidth = p.thickness;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx, y + dy);
        ctx.stroke();
      }
    };

    const renderClusters = (timeMs: number) => {
      const palette = getPalette();
      const half = width * 0.5;
      const cy = height * 0.52;

      // Ambient sparse field flecks across full panel
      ctx.fillStyle = palette.secondary;
      for (let i = 0; i < 120; i++) {
        const fx = ((i * 0.61803398875) % 1) * width;
        const fy = ((i * 0.75487766624) % 1) * height;
        ctx.fillRect(fx, fy, 1.8, 1.8);
      }

      // Left cluster: dotted geometric bracket/halo framing Finance & Operations column
      const lx = width < 768 ? width * 0.5 : width * 0.25;
      const ly = width < 768 ? height * 0.26 : cy;
      const bracketRadiusX = Math.min(width * 0.22, 220);
      const bracketRadiusY = Math.min(height * 0.34, 150);
      ctx.fillStyle = palette.primary;
      for (let i = 0; i < 56; i++) {
        const t = (i / 56) * Math.PI * 2;
        const sway = reducedMotion ? 0 : Math.sin(timeMs * 0.0007 + i * 0.3) * 3;
        const x = lx + Math.cos(t) * (bracketRadiusX + sway);
        const y = ly + Math.sin(t) * (bracketRadiusY + sway * 0.6);
        if (Math.abs(Math.cos(t)) < 0.32) continue;
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Right cluster: subtle concentric orbital ring constellation framing Engineering column
      const rx = width < 768 ? half : width * 0.75;
      const ry = width < 768 ? height * 0.76 : cy;
      const ringCenters = width < 768
        ? [{ dx: 0, dy: 0, r: 90 }]
        : [
            { dx: -125, dy: -65, r: 62 },
            { dx: 130, dy: -55, r: 54 },
            { dx: 0, dy: 55, r: 74 },
          ];
      for (const ring of ringCenters) {
        const dots = 28;
        for (let j = 0; j < dots; j++) {
          const a = (j / dots) * Math.PI * 2 + (reducedMotion ? 0 : timeMs * 0.00018);
          const x = rx + ring.dx + Math.cos(a) * ring.r;
          const y = ry + ring.dy + Math.sin(a) * ring.r;
          ctx.beginPath();
          ctx.arc(x, y, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const renderFrame = (timeMs: number) => {
      ctx.clearRect(0, 0, width, height);
      if (variant === "clusters") {
        renderClusters(timeMs);
      } else {
        renderBurst(timeMs);
      }
    };

    resize();
    renderFrame(0);

    const onResize = () => {
      resize();
      renderFrame(performance.now());
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = (e.clientX - rect.left) / rect.width;
      pointer.y = (e.clientY - rect.top) / rect.height;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };

    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { passive: true });

    const themeObserver = new MutationObserver(() => {
      renderFrame(performance.now());
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    const startLoop = () => {
      if (reducedMotion || rafId || document.hidden || !isVisible) return;
      const tick = (t: number) => {
        if (document.hidden || !isVisible) {
          rafId = 0;
          return;
        }
        renderFrame(t);
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          isVisible = entries[0]?.isIntersecting ?? true;
          if (isVisible) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.01 }
      );
      intersectionObserver.observe(canvas);
    }

    startLoop();

    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      themeObserver.disconnect();
      intersectionObserver?.disconnect();
      stopLoop();
    };
  }, [variant, forceDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
