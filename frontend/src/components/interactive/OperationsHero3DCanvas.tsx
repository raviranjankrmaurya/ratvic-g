// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef } from "react";
import {
  AmbientLight,
  CatmullRomCurve3,
  DirectionalLight,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  PointLight,
  Scene,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  BoxGeometry,
  WebGLRenderer,
} from "three";

/**
 * Dynamically lazy-loaded Three.js WebGL backdrop for desktop capable browsers.
 * Visualizes floating glass PO/Invoice panels, connected workflow tubes,
 * a central deterministic matching core, and a human approval gate halo.
 */
export function OperationsHero3DCanvas({
  tiltX,
  tiltY,
  scrollProgress,
}: {
  tiltX: number;
  tiltY: number;
  scrollProgress: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ tiltX, tiltY, scrollProgress });
  stateRef.current = { tiltX, tiltY, scrollProgress };

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    // Probe WebGL availability cleanly before constructing Three.js WebGLRenderer
    // so headless/sandboxed environments without GPU never log console errors.
    const probeCanvas = document.createElement("canvas");
    const gl =
      probeCanvas.getContext("webgl2") ||
      probeCanvas.getContext("webgl") ||
      probeCanvas.getContext("experimental-webgl");
    if (!gl) return;

    let renderer: WebGLRenderer | null = null;
    try {
      renderer = new WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(42, width / height, 0.1, 40);
    camera.position.set(0, 0.1, 6.2);

    const ambient = new AmbientLight(0xe8edf2, 1.1);
    const keyLight = new PointLight(0x3ddc97, 14, 20);
    keyLight.position.set(2.4, 2.2, 4.2);
    const fillLight = new DirectionalLight(0x24b6a6, 1.4);
    fillLight.position.set(-3, -1.5, 3);
    scene.add(ambient, keyLight, fillLight);

    const root = new Group();
    scene.add(root);

    const glassMat = new MeshPhysicalMaterial({
      color: 0x19232d,
      emissive: 0x003f3b,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.52,
      roughness: 0.25,
      metalness: 0.1,
    });
    const edgeTealMat = new LineBasicMaterial({ color: 0x3ddc97, transparent: true, opacity: 0.72 });
    const edgeMutedMat = new LineBasicMaterial({ color: 0x24b6a6, transparent: true, opacity: 0.5 });

    // 1. Floating PO + Invoice glass document panels (top-left cluster)
    const poGeo = new BoxGeometry(1.45, 0.95, 0.08);
    const poPanel = new Mesh(poGeo, glassMat);
    poPanel.position.set(-1.55, 0.92, -0.35);
    poPanel.rotation.set(0.18, 0.36, -0.06);
    const poWire = new LineSegments(new EdgesGeometry(poGeo), edgeTealMat);
    poPanel.add(poWire);

    const invPanel = new Mesh(poGeo, glassMat);
    invPanel.position.set(-1.25, 0.62, 0.15);
    invPanel.rotation.set(0.14, 0.28, -0.04);
    const invWire = new LineSegments(new EdgesGeometry(poGeo), edgeMutedMat);
    invPanel.add(invWire);
    root.add(poPanel, invPanel);

    // 2. Central Deterministic Reconciliation Kernel Core
    const coreGroup = new Group();
    coreGroup.position.set(0.05, 0.05, 0.3);
    const outerPrismGeo = new OctahedronGeometry(0.72, 0);
    const outerPrism = new Mesh(
      outerPrismGeo,
      new MeshStandardMaterial({
        color: 0x007a74,
        emissive: 0x007a74,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.35,
        roughness: 0.2,
      })
    );
    const outerWire = new LineSegments(new EdgesGeometry(outerPrismGeo), edgeTealMat);
    const innerRingGeo = new TorusGeometry(1.02, 0.025, 10, 48);
    const innerRing = new Mesh(
      innerRingGeo,
      new MeshStandardMaterial({ color: 0x3ddc97, emissive: 0x3ddc97, emissiveIntensity: 0.6 })
    );
    innerRing.rotation.x = Math.PI * 0.36;
    coreGroup.add(outerPrism, outerWire, innerRing);
    root.add(coreGroup);

    // 3. Human Policy Approval Panel + Halo (bottom-right cluster)
    const gateGeo = new BoxGeometry(1.5, 0.9, 0.08);
    const gatePanel = new Mesh(gateGeo, glassMat);
    gatePanel.position.set(1.5, -0.82, -0.15);
    gatePanel.rotation.set(-0.14, -0.34, 0.04);
    const gateWire = new LineSegments(
      new EdgesGeometry(gateGeo),
      new LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72 })
    );
    gatePanel.add(gateWire);
    root.add(gatePanel);

    // 4. Connected workflow spline tubes + travelling nodes
    const curveLeft = new CatmullRomCurve3([
      new Vector3(-1.15, 0.62, 0.1),
      new Vector3(-0.55, 0.38, 0.28),
      new Vector3(0.05, 0.05, 0.3),
    ]);
    const curveRight = new CatmullRomCurve3([
      new Vector3(0.05, 0.05, 0.3),
      new Vector3(0.75, -0.4, 0.15),
      new Vector3(1.4, -0.78, -0.1),
    ]);
    const tubeMat = new MeshStandardMaterial({
      color: 0x24b6a6,
      emissive: 0x3ddc97,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.5,
    });
    const tubeL = new Mesh(new TubeGeometry(curveLeft, 24, 0.022, 8, false), tubeMat);
    const tubeR = new Mesh(new TubeGeometry(curveRight, 24, 0.022, 8, false), tubeMat);

    const pulseGeo = new SphereGeometry(0.065, 12, 12);
    const pulseMat = new MeshStandardMaterial({
      color: 0x3ddc97,
      emissive: 0x3ddc97,
      emissiveIntensity: 1.2,
    });
    const pulseA = new Mesh(pulseGeo, pulseMat);
    const pulseB = new Mesh(pulseGeo, pulseMat);
    root.add(tubeL, tubeR, pulseA, pulseB);

    const handleResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    let rafId = 0;
    const start = performance.now();
    const clamp01 = (v: number) => Math.max(0, Math.min(1, ((v % 1) + 1) % 1));
    const tick = (now: number) => {
      const t = Math.max(0, (now - start) * 0.001);
      const { tiltX: tx, tiltY: ty, scrollProgress: sp } = stateRef.current;

      root.rotation.x += ((tx * 0.022 + sp * 0.14) - root.rotation.x) * 0.08;
      root.rotation.y += ((ty * 0.024 - sp * 0.18) - root.rotation.y) * 0.08;

      poPanel.position.y = 0.92 + Math.sin(t * 1.1) * 0.05;
      invPanel.position.y = 0.62 + Math.cos(t * 1.2) * 0.045;
      gatePanel.position.y = -0.82 + Math.sin(t * 0.95 + 1.2) * 0.05;

      coreGroup.rotation.y = t * 0.42;
      coreGroup.rotation.z = Math.sin(t * 0.6) * 0.12;
      innerRing.rotation.z = -t * 0.55;

      const uA = clamp01(t * 0.35);
      const uB = clamp01(t * 0.35 + 0.5);
      curveLeft.getPointAt(uA, pulseA.position);
      curveRight.getPointAt(uB, pulseB.position);

      renderer?.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      poGeo.dispose();
      outerPrismGeo.dispose();
      innerRingGeo.dispose();
      gateGeo.dispose();
      pulseGeo.dispose();
      glassMat.dispose();
      edgeTealMat.dispose();
      edgeMutedMat.dispose();
      tubeMat.dispose();
      pulseMat.dispose();
      renderer?.dispose();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none absolute -inset-4 z-0 hidden md:block opacity-85"
    />
  );
}
