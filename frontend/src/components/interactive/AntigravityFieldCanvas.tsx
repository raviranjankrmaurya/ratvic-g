// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef } from "react";

interface ParticleNode {
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  speed: number;
  orbitRadius: number;
  isPrimary: boolean;
}

/**
 * Lightweight 2D canvas particle field inspired by Google Antigravity motion language.
 * Adapts colors cleanly to dark/light themes, responds gently to pointer proximity,
 * and pauses animation automatically when prefers-reduced-motion is enabled.
 */
export function AntigravityFieldCanvas() {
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
    let nodes: ParticleNode[] = [];

    const pointer = { x: -9999, y: -9999, active: false };

    const getPalette = () => {
      const isLight = document.documentElement.classList.contains("light");
      return isLight
        ? {
            primaryDot: "rgba(0, 122, 116, 0.45)",
            neutralDot: "rgba(84, 97, 117, 0.22)",
            lineColor: "rgba(0, 122, 116, 0.11)",
          }
        : {
            primaryDot: "rgba(36, 182, 166, 0.55)",
            neutralDot: "rgba(148, 163, 184, 0.22)",
            lineColor: "rgba(36, 182, 166, 0.13)",
          };
    };

    const seedNodes = () => {
      const count = width < 640 ? 28 : width < 1024 ? 46 : 68;
      const seeded: ParticleNode[] = [];
      for (let i = 0; i < count; i++) {
        const rx = ((i * 0.61803398875) % 1) * width;
        const ry = (((i * 0.38196601125) + (i % 5) * 0.17) % 1) * height;
        seeded.push({
          anchorX: rx,
          anchorY: ry,
          x: rx,
          y: ry,
          vx: 0,
          vy: 0,
          radius: i % 5 === 0 ? 2.2 : i % 2 === 0 ? 1.6 : 1.2,
          phase: i * 0.43,
          speed: 0.00048 + (i % 7) * 0.0001,
          orbitRadius: 8 + (i % 6) * 4.5,
          isPrimary: i % 3 === 0,
        });
      }
      nodes = seeded;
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
      seedNodes();
    };

    const renderFrame = (timeMs: number) => {
      ctx.clearRect(0, 0, width, height);
      const palette = getPalette();
      const maxConnectDist = width < 640 ? 96 : 132;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const targetX = n.anchorX + Math.cos(timeMs * n.speed + n.phase) * n.orbitRadius;
        const targetY = n.anchorY + Math.sin(timeMs * n.speed * 0.9 + n.phase) * n.orbitRadius;

        if (pointer.active && !reducedMotion) {
          const dx = n.x - pointer.x;
          const dy = n.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          const radius = 150;
          if (distSq > 1 && distSq < radius * radius) {
            const dist = Math.sqrt(distSq);
            const force = ((radius - dist) / radius) * 1.45;
            n.vx += (dx / dist) * force;
            n.vy += (dy / dist) * force;
          }
        }

        // Elastic return toward gentle orbit target
        n.vx += (targetX - n.x) * 0.032;
        n.vy += (targetY - n.y) * 0.032;
        n.vx *= 0.86;
        n.vy *= 0.86;
        n.x += n.vx;
        n.y += n.vy;
      }

      // Subtle architectural links between nearby orbital nodes
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = palette.lineColor;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < maxConnectDist * maxConnectDist) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Crisp orbital dots
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        ctx.fillStyle = n.isPrimary ? palette.primaryDot : palette.neutralDot;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    resize();
    renderFrame(0);

    const onResize = () => {
      resize();
      if (reducedMotion) renderFrame(0);
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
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
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
