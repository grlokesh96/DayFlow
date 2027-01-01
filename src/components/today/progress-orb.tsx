"use client";

import { useEffect, useRef, useState } from "react";
import { MOTION_DURATION } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { PaperSunrise } from "./paper-sunrise";

type ThreeLib = typeof import("three");

/**
 * Phase 11 interactive 3D hero: a layered progress orb bound to the
 * existing `stats.completionPercent` (no duplicated state or logic).
 * Three.js is lazy-loaded inside the effect, renders on demand only
 * (progress tweens + pointer-parallax settle — never an idle loop),
 * and fully disposes on unmount. Any unsupported environment
 * (reduced motion, no WebGL, low-power device, small viewport,
 * import/init failure) keeps the polished 2D PaperSunrise fallback.
 */

const FALLBACK_COLORS = {
  accent: "#55684c",
  sky: "#4f6d86",
  butter: "#7c5e17",
};

function canUseWebgl(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (!window.matchMedia("(min-width: 768px)").matches) return false;
  const nav = window.navigator as Navigator & { deviceMemory?: number };
  if ((nav.hardwareConcurrency ?? 4) <= 2) return false;
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2) return false;
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") ?? probe.getContext("webgl"));
  } catch {
    return false;
  }
}

function readThemeColors(THREE: ThreeLib) {
  const styles = window.getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => {
    const value = styles.getPropertyValue(name).trim();
    return new THREE.Color(value || fallback);
  };
  return {
    accent: read("--accent", FALLBACK_COLORS.accent),
    sky: read("--sky", FALLBACK_COLORS.sky),
    butter: read("--butter", FALLBACK_COLORS.butter),
  };
}

interface OrbHandle {
  setProgress: (percent: number) => void;
  dispose: () => void;
}

function initOrb(
  THREE: ThreeLib,
  host: HTMLElement,
  wrap: HTMLElement,
  initialPercent: number,
): OrbHandle | null {
  let renderer: InstanceType<ThreeLib["WebGLRenderer"]>;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "low-power",
    });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  canvas.className = "block h-full w-full";
  canvas.style.pointerEvents = "none";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.z = 5.4;

  const colors = readThemeColors(THREE);
  const group = new THREE.Group();
  scene.add(group);

  // Glass shell — tinted transparent physical material, no transmission pass.
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(1.02, 48, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.14,
      roughness: 0.15,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.3,
      depthWrite: false,
    }),
  );
  group.add(glass);

  // Progress core — grows/glows with completion.
  const coreMaterial = new THREE.MeshStandardMaterial({
    color: colors.accent,
    emissive: colors.accent,
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.05,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.58, 48, 32), coreMaterial);
  group.add(core);

  // Faint full track ring + progress arc ring + end marker.
  const RING_RADIUS = 1.3;
  const track = new THREE.Mesh(
    new THREE.TorusGeometry(RING_RADIUS, 0.028, 12, 140),
    new THREE.MeshBasicMaterial({ color: colors.accent, transparent: true, opacity: 0.2 }),
  );
  const ringGroup = new THREE.Group();
  ringGroup.rotation.x = 0.42;
  ringGroup.rotation.z = Math.PI / 2;
  ringGroup.add(track);
  const progressMaterial = new THREE.MeshStandardMaterial({
    color: colors.accent,
    emissive: colors.accent,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const progressRing = new THREE.Mesh(
    new THREE.TorusGeometry(RING_RADIUS, 0.05, 12, 140, 0.0001),
    progressMaterial,
  );
  ringGroup.add(progressRing);
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), progressMaterial);
  ringGroup.add(marker);
  group.add(ringGroup);

  // Two restrained orbit rings for depth.
  const orbitSky = new THREE.Mesh(
    new THREE.TorusGeometry(1.48, 0.014, 8, 160),
    new THREE.MeshBasicMaterial({ color: colors.sky, transparent: true, opacity: 0.75 }),
  );
  orbitSky.rotation.set(1.25, 0.3, 0);
  group.add(orbitSky);
  const orbitButter = new THREE.Mesh(
    new THREE.TorusGeometry(1.62, 0.012, 8, 160),
    new THREE.MeshBasicMaterial({ color: colors.butter, transparent: true, opacity: 0.55 }),
  );
  orbitButter.rotation.set(1.85, -0.2, 0.5);
  group.add(orbitButter);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xfff2df, 2.0);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new THREE.PointLight(colors.accent, 14, 0, 2);
  rim.position.set(-4, -2, -3);
  scene.add(rim);

  let displayed = 0;
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  function applyProgress(p01: number) {
    displayed = p01;
    progressRing.geometry.dispose();
    progressRing.geometry = new THREE.TorusGeometry(
      RING_RADIUS,
      0.05,
      12,
      140,
      Math.max(p01 * Math.PI * 2, 0.0001),
    );
    const a = p01 * Math.PI * 2;
    marker.position.set(-Math.sin(a) * RING_RADIUS, Math.cos(a) * RING_RADIUS, 0);
    marker.visible = p01 > 0.001;
    core.scale.setScalar(0.82 + 0.3 * p01);
    coreMaterial.emissiveIntensity = 0.25 + 0.55 * p01;
  }

  // Demand rendering: frames run only while a tween/parallax is settling.
  let disposed = false;
  let raf = 0;
  let running = false;
  let inView = true;
  let tween: { from: number; to: number; start: number } | null = null;
  const baseRotation = { x: 0.12, y: 0 };
  const targetRotation = { ...baseRotation };
  const currentRotation = { ...baseRotation };

  function frame(now: number) {
    if (tween) {
      const k = Math.min(1, (now - tween.start) / (MOTION_DURATION.progress * 1000));
      const eased = 1 - Math.pow(1 - k, 3);
      applyProgress(tween.from + (tween.to - tween.from) * eased);
      if (k >= 1) tween = null;
    }
    const dx = targetRotation.x - currentRotation.x;
    const dy = targetRotation.y - currentRotation.y;
    currentRotation.x += dx * 0.12;
    currentRotation.y += dy * 0.12;
    group.rotation.set(currentRotation.x, currentRotation.y, 0);
    renderer.render(scene, camera);
    const settled = !tween && Math.abs(dx) < 0.0005 && Math.abs(dy) < 0.0005;
    if (!settled && !disposed) {
      raf = requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }
  function kick() {
    if (running || disposed || !inView || document.hidden) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    kick();
  }

  const onPointerMove = (event: PointerEvent) => {
    const rect = wrap.getBoundingClientRect();
    if (rect.width === 0) return;
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    targetRotation.y = baseRotation.y + nx * 0.35;
    targetRotation.x = baseRotation.x + ny * 0.22;
    kick();
  };
  const onPointerLeave = () => {
    targetRotation.x = baseRotation.x;
    targetRotation.y = baseRotation.y;
    kick();
  };
  wrap.addEventListener("pointermove", onPointerMove);
  wrap.addEventListener("pointerleave", onPointerLeave);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      inView = entries[0]?.isIntersecting ?? true;
      if (inView) kick();
    },
    { threshold: 0.1 },
  );
  intersectionObserver.observe(host);

  const themeObserver = new MutationObserver(() => {
    const next = readThemeColors(THREE);
    coreMaterial.color.copy(next.accent);
    coreMaterial.emissive.copy(next.accent);
    progressMaterial.color.copy(next.accent);
    progressMaterial.emissive.copy(next.accent);
    (track.material as InstanceType<ThreeLib["MeshBasicMaterial"]>).color.copy(next.accent);
    (orbitSky.material as InstanceType<ThreeLib["MeshBasicMaterial"]>).color.copy(next.sky);
    (orbitButter.material as InstanceType<ThreeLib["MeshBasicMaterial"]>).color.copy(
      next.butter,
    );
    rim.color.copy(next.accent);
    kick();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme", "style"],
  });

  resize();
  // Intro tween: arc draws from 0 to the real progress on mount.
  const initial = clamp01(initialPercent / 100);
  tween = { from: 0, to: initial, start: performance.now() };
  kick();

  return {
    setProgress(percent: number) {
      const to = clamp01(percent / 100);
      if (Math.abs(to - displayed) < 0.001 && !tween) return;
      tween = { from: displayed, to, start: performance.now() };
      kick();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      wrap.removeEventListener("pointermove", onPointerMove);
      wrap.removeEventListener("pointerleave", onPointerLeave);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      themeObserver.disconnect();
      scene.traverse((object) => {
        const mesh = object as InstanceType<ThreeLib["Mesh"]>;
        mesh.geometry?.dispose?.();
        const material = mesh.material as
          | InstanceType<ThreeLib["Material"]>
          | InstanceType<ThreeLib["Material"]>[]
          | undefined;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose?.();
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}

export function ProgressOrb({
  completionPercent,
  className,
}: {
  completionPercent: number;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<OrbHandle | null>(null);
  const [webglReady, setWebglReady] = useState(false);
  const clamped = Math.min(100, Math.max(0, completionPercent));

  useEffect(() => {
    let cancelled = false;
    let handle: OrbHandle | null = null;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onReducedChange = () => {
      if (reduced.matches) {
        handle?.dispose();
        handle = null;
        handleRef.current = null;
        if (!cancelled) setWebglReady(false);
      }
    };
    reduced.addEventListener("change", onReducedChange);

    if (!canUseWebgl()) return () => reduced.removeEventListener("change", onReducedChange);

    (async () => {
      try {
        const THREE = await import("three");
        if (cancelled || reduced.matches || !hostRef.current || !wrapRef.current) return;
        handle = initOrb(THREE, hostRef.current, wrapRef.current, clamped);
        handleRef.current = handle;
        if (!cancelled) setWebglReady(Boolean(handle));
      } catch {
        if (!cancelled) setWebglReady(false);
      }
    })();

    return () => {
      cancelled = true;
      reduced.removeEventListener("change", onReducedChange);
      handle?.dispose();
      handleRef.current = null;
    };
    // Initialise once; later progress changes go through setProgress below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    handleRef.current?.setProgress(clamped);
  }, [clamped]);

  return (
    <div
      ref={wrapRef}
      className={cn("relative aspect-[4/3] w-full select-none", className)}
    >
      {!webglReady ? (
        <PaperSunrise className="absolute inset-0 h-full w-full" />
      ) : null}
      <div ref={hostRef} className="absolute inset-0" aria-hidden="true" />
      <span className="sr-only">
        Daily progress visualization: {Math.round(clamped)}% complete
      </span>
    </div>
  );
}
