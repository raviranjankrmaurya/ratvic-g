// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef } from "react";

type FieldVariant = "burst" | "clusters";

interface BurstParticle {
  baseAngle: number;
  baseRadius: number;
  flowSpeed: number;
  angleDriftAmp: number;
  length: number;
  thickness: number;
  phase: number;
  isPrimary: boolean;
}

interface AmbientDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  isPrimary: boolean;
}

/**
 * Antigravity-inspired lightweight HTML5 2D particle field canvas.
 * Supports:
 * - "burst": continuous radial outward fleck stream with spring-smoothed cursor parallax & deflection.
 * - "clusters": structured telemetry rings, pulsing brackets, and drifting ambient nodes.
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

    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let reducedMotion = Boolean(motionQuery?.matches);
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let isVisible = true;
    let particles: BurstParticle[] = [];
    let ambientDots: AmbientDot[] = [];
    let startEpoch = performance.now();

    const targetPointer = { x: 0.5, y: 0.5, active: false };
    const smoothPointer = { x: 0.5, y: 0.5, strength: 0 };

    const getPalette = () => {
      const isLight = !forceDark && document.documentElement.classList.contains("light");
      return isLight
        ? {
            primaryR: 0,
            primaryG: 122,
            primaryB: 116,
            secondaryR: 52,
            secondaryG: 64,
            secondaryB: 84,
            primaryAlpha: 0.78,
            secondaryAlpha: 0.36,
          }
        : {
            primaryR: 36,
            primaryG: 182,
            primaryB: 166,
            secondaryR: 148,
            secondaryG: 163,
            secondaryB: 184,
            primaryAlpha: 0.85,
            secondaryAlpha: 0.38,
          };
    };

    const seed = () => {
      const count = width < 640 ? 110 : width < 1024 ? 175 : 240;
      const list: BurstParticle[] = [];
      for (let i = 0; i < count; i++) {
        const t = (i * 0.61803398875) % 1;
        const rNorm = (i * 0.38196601125) % 1;
        list.push({
          baseAngle: t * Math.PI * 2,
          baseRadius: rNorm,
          flowSpeed: 0.032 + (i % 7) * 0.006,
          angleDriftAmp: ((i % 2 === 0 ? 1 : -1) * (0.04 + (i % 5) * 0.012)),
          length: variant === "clusters" ? 2.4 : 5.5 + (i % 4) * 2.4,
          thickness: i % 5 === 0 ? 2.2 : 1.5,
          phase: i * 0.63,
          isPrimary: i % 3 !== 1,
        });
      }
      particles = list;

      const dots: AmbientDot[] = [];
      for (let i = 0; i < 120; i++) {
        const a = (i * 0.61803398875) * Math.PI * 2;
        dots.push({
          x: ((i * 0.61803398875) % 1) * width,
          y: ((i * 0.75487766624) % 1) * height,
          vx: Math.cos(a) * (8 + (i % 5) * 3),
          vy: Math.sin(a) * (8 + (i % 4) * 3),
          size: i % 4 === 0 ? 2.2 : 1.6,
          isPrimary: i % 4 === 0,
        });
      }
      ambientDots = dots;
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

    const renderBurst = (elapsedSec: number) => {
      const palette = getPalette();

      // Smoothly interpolate pointer state each frame
      const lerp = reducedMotion ? 1 : 0.08;
      smoothPointer.x += (targetPointer.x - smoothPointer.x) * lerp;
      smoothPointer.y += (targetPointer.y - smoothPointer.y) * lerp;
      const targetStrength = targetPointer.active && !reducedMotion ? 1 : 0;
      smoothPointer.strength += (targetStrength - smoothPointer.strength) * 0.08;

      const parallaxShiftX = (smoothPointer.x - 0.5) * width * 0.055 * smoothPointer.strength;
      const parallaxShiftY = (smoothPointer.y - 0.5) * height * 0.055 * smoothPointer.strength;
      const cx = width * 0.5 + parallaxShiftX;
      const cy = height * 0.48 + parallaxShiftY;

      const pointerPxX = smoothPointer.x * width;
      const pointerPxY = smoothPointer.y * height;

      const minRadiusFactor = 0.2;
      const maxRx = Math.max(width * 0.58, 360);
      const maxRy = Math.max(height * 0.58, 260);

      ctx.lineCap = "round";
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const progress = reducedMotion
          ? p.baseRadius
          : (p.baseRadius + elapsedSec * p.flowSpeed) % 1;

        const rFactor = minRadiusFactor + progress * 0.92;
        const sway = reducedMotion ? 0 : Math.sin(elapsedSec * 0.65 + p.phase) * p.angleDriftAmp;
        const angle = p.baseAngle + sway;

        let x = cx + Math.cos(angle) * (rFactor * maxRx);
        let y = cy + Math.sin(angle) * (rFactor * maxRy);

        // Keep centered headline area crisp while letting outer & mid-field radiate
        const nx = (x - cx) / (width * 0.31);
        const ny = (y - cy) / (height * 0.26);
        if (nx * nx + ny * ny < 0.72) continue;

        // Interactive cursor deflection wave
        if (smoothPointer.strength > 0.02) {
          const dxCursor = x - pointerPxX;
          const dyCursor = y - pointerPxY;
          const dist = Math.hypot(dxCursor, dyCursor);
          const influenceRadius = 170;
          if (dist > 1 && dist < influenceRadius) {
            const push = (1 - dist / influenceRadius) * 18 * smoothPointer.strength;
            x += (dxCursor / dist) * push;
            y += (dyCursor / dist) * push;
          }
        }

        // Smooth fade-in and outer perimeter fade-out for zero-pop continuous emission
        const lifeEnvelope = reducedMotion ? 1 : Math.sin(Math.PI * Math.min(1, Math.max(0, progress)));
        const alphaScale = 0.35 + 0.65 * lifeEnvelope;

        const dynamicLen = p.length * (0.75 + 0.5 * progress);
        const dx = Math.cos(angle) * dynamicLen;
        const dy = Math.sin(angle) * dynamicLen;

        const alpha = (p.isPrimary ? palette.primaryAlpha : palette.secondaryAlpha) * alphaScale;
        ctx.strokeStyle = p.isPrimary
          ? `rgba(${palette.primaryR}, ${palette.primaryG}, ${palette.primaryB}, ${alpha.toFixed(3)})`
          : `rgba(${palette.secondaryR}, ${palette.secondaryG}, ${palette.secondaryB}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = p.thickness;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx, y + dy);
        ctx.stroke();
      }
    };

    const renderClusters = (elapsedSec: number) => {
      const palette = getPalette();
      const half = width * 0.5;
      const cy = height * 0.52;

      const lerp = reducedMotion ? 1 : 0.08;
      smoothPointer.x += (targetPointer.x - smoothPointer.x) * lerp;
      smoothPointer.y += (targetPointer.y - smoothPointer.y) * lerp;
      const shiftX = (smoothPointer.x - 0.5) * 16;
      const shiftY = (smoothPointer.y - 0.5) * 12;

      // Drifting ambient specks across panel
      for (let i = 0; i < ambientDots.length; i++) {
        const d = ambientDots[i];
        const px = reducedMotion ? d.x : ((d.x + d.vx * elapsedSec) % width + width) % width;
        const py = reducedMotion ? d.y : ((d.y + d.vy * elapsedSec) % height + height) % height;
        const pulse = reducedMotion ? 1 : 0.55 + 0.45 * Math.sin(elapsedSec * 1.4 + i);
        const a = (d.isPrimary ? palette.primaryAlpha : palette.secondaryAlpha) * pulse;
        ctx.fillStyle = d.isPrimary
          ? `rgba(${palette.primaryR}, ${palette.primaryG}, ${palette.primaryB}, ${a.toFixed(3)})`
          : `rgba(${palette.secondaryR}, ${palette.secondaryG}, ${palette.secondaryB}, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, d.size * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }

      // Left cluster: breathing geometric bracket framing Finance & Operations column
      const lx = (width < 768 ? width * 0.5 : width * 0.25) + shiftX * 0.5;
      const ly = (width < 768 ? height * 0.26 : cy) + shiftY * 0.5;
      const bracketRadiusX = Math.min(width * 0.22, 220);
      const bracketRadiusY = Math.min(height * 0.34, 150);
      ctx.fillStyle = `rgba(${palette.primaryR}, ${palette.primaryG}, ${palette.primaryB}, ${palette.primaryAlpha})`;
      for (let i = 0; i < 56; i++) {
        const t = (i / 56) * Math.PI * 2 + (reducedMotion ? 0 : Math.sin(elapsedSec * 0.4) * 0.08);
        const sway = reducedMotion ? 0 : Math.sin(elapsedSec * 1.35 + i * 0.35) * 6;
        const x = lx + Math.cos(t) * (bracketRadiusX + sway);
        const y = ly + Math.sin(t) * (bracketRadiusY + sway * 0.65);
        if (Math.abs(Math.cos(t)) < 0.32) continue;
        ctx.beginPath();
        ctx.arc(x, y, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Right cluster: rotating concentric orbital ring constellation
      const rx = (width < 768 ? half : width * 0.75) - shiftX * 0.5;
      const ry = (width < 768 ? height * 0.76 : cy) - shiftY * 0.5;
      const ringCenters =
        width < 768
          ? [{ dx: 0, dy: 0, r: 90, dir: 1 }]
          : [
              { dx: -125, dy: -65, r: 62, dir: 1 },
              { dx: 130, dy: -55, r: 54, dir: -1.2 },
              { dx: 0, dy: 55, r: 74, dir: 0.85 },
            ];
      for (const ring of ringCenters) {
        const dots = 28;
        for (let j = 0; j < dots; j++) {
          const a = (j / dots) * Math.PI * 2 + (reducedMotion ? 0 : elapsedSec * 0.28 * ring.dir);
          const x = rx + ring.dx + Math.cos(a) * ring.r;
          const y = ry + ring.dy + Math.sin(a) * ring.r;
          ctx.beginPath();
          ctx.arc(x, y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const renderFrame = (nowMs: number) => {
      if (!width || !height) return;
      const elapsedSec = Math.max(0, (nowMs - startEpoch) / 1000);
      ctx.clearRect(0, 0, width, height);
      if (variant === "clusters") {
        renderClusters(elapsedSec);
      } else {
        renderBurst(elapsedSec);
      }
    };

    resize();
    renderFrame(performance.now());

    const onResize = () => {
      resize();
      renderFrame(performance.now());
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetPointer.x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      targetPointer.y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      targetPointer.active = true;
    };
    const onPointerLeave = () => {
      targetPointer.active = false;
    };

    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        resize();
        renderFrame(performance.now());
      });
      resizeObserver.observe(canvas);
    }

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

    const onMotionPrefChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
        renderFrame(performance.now());
      } else {
        startEpoch = performance.now();
        startLoop();
      }
    };
    motionQuery?.addEventListener?.("change", onMotionPrefChange);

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
      motionQuery?.removeEventListener?.("change", onMotionPrefChange);
      themeObserver.disconnect();
      resizeObserver?.disconnect();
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
