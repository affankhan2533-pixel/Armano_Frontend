'use client';

import { useRef, useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import Image from 'next/image';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getQuiltedPouchGeometries } from './QuiltedPouchMesh';
import { getFabricMicroTexture } from './proceduralTextures';
import {
  buildAR002VanityModel,
  buildAR005BarrelModel,
  buildAR004DomeModel,
  buildAR001BoxyModel,
  disposeModelBundle,
} from './heroProductModels';
import { HERO_SLIDES } from '@/data/heroSlides';

const ILLUSTRATIVE_SKUS = new Set(['AR-002', 'AR-005', 'AR-004', 'AR-001']);

function getPrefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function subscribeReducedMotion(callback) {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

/**
 * Generates a soft elliptical studio contact-shadow texture on a 2D canvas.
 */
function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.52)');
  grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds the unchanged AR-009 Lime Green 5x4 quilted pouch using the cached
 * QuiltedPouchMesh geometries and shared fabric micro-texture.
 */
function buildAR009Group(ar009Slide) {
  const owned = { geometries: [], materials: [], textures: [] };
  const geometries = getQuiltedPouchGeometries();
  const fabricTexture = getFabricMicroTexture();

  const makeFabricMat = (opts) => {
    const mat = new THREE.MeshPhysicalMaterial(opts);
    owned.materials.push(mat);
    return mat;
  };

  const baseRoughness = Math.max(0.5, ar009Slide.pouchRoughness ?? 0.5);
  const baseMetalness = ar009Slide.pouchMetalness ?? 0.01;
  const baseClearcoat = Math.min(0.08, ar009Slide.pouchClearcoat ?? 0.08);
  const baseClearcoatRoughness = ar009Slide.pouchClearcoatRoughness ?? 0.46;
  const baseSheen = Math.max(0.75, ar009Slide.pouchSheen ?? 0.72);
  const baseSheenColor = ar009Slide.pouchSheenColor || '#B8E068';

  const frontMat = makeFabricMat({
    color: ar009Slide.colorHex,
    roughness: baseRoughness,
    metalness: baseMetalness,
    clearcoat: baseClearcoat,
    clearcoatRoughness: baseClearcoatRoughness,
    sheen: baseSheen,
    sheenColor: baseSheenColor,
    bumpMap: fabricTexture || null,
    bumpScale: 0.014,
  });
  const backMat = makeFabricMat({
    color: ar009Slide.colorHex,
    roughness: baseRoughness,
    metalness: baseMetalness,
    clearcoat: baseClearcoat,
    clearcoatRoughness: baseClearcoatRoughness,
    sheen: baseSheen,
    sheenColor: baseSheenColor,
    bumpMap: fabricTexture || null,
    bumpScale: 0.014,
  });
  const pipingFrontMat = makeFabricMat({
    color: ar009Slide.colorHex,
    roughness: Math.max(0.38, baseRoughness - 0.06),
    metalness: baseMetalness,
    clearcoat: baseClearcoat + 0.02,
    clearcoatRoughness: baseClearcoatRoughness,
    sheen: baseSheen,
    sheenColor: baseSheenColor,
  });
  const pipingBackMat = makeFabricMat({
    color: ar009Slide.colorHex,
    roughness: Math.max(0.38, baseRoughness - 0.06),
    metalness: baseMetalness,
    clearcoat: baseClearcoat + 0.02,
    clearcoatRoughness: baseClearcoatRoughness,
    sheen: baseSheen,
    sheenColor: baseSheenColor,
  });
  const gussetMat = makeFabricMat({
    color: ar009Slide.colorHex,
    roughness: Math.min(1, baseRoughness + 0.04),
    metalness: baseMetalness,
    clearcoat: baseClearcoat,
    clearcoatRoughness: baseClearcoatRoughness,
    sheen: baseSheen,
    sheenColor: baseSheenColor,
    bumpMap: fabricTexture || null,
    bumpScale: 0.01,
  });

  const goldZipperMat = new THREE.MeshStandardMaterial({
    color: '#D4AF37',
    metalness: 0.94,
    roughness: 0.22,
  });
  const goldHardwareMat = new THREE.MeshStandardMaterial({
    color: '#D4AF37',
    metalness: 0.94,
    roughness: 0.2,
  });
  owned.materials.push(goldZipperMat, goldHardwareMat);

  const sliderBoxGeo = new THREE.BoxGeometry(0.068, 0.052, 0.054);
  const sliderRingGeo = new THREE.TorusGeometry(0.016, 0.0042, 8, 16);
  owned.geometries.push(sliderBoxGeo, sliderRingGeo);

  const root = new THREE.Group();
  root.position.set(0, 0.02, 0);
  root.rotation.set(0.06, -0.5, 0);
  root.scale.setScalar(0.92);

  root.add(
    new THREE.Mesh(geometries.frontGeo, frontMat),
    new THREE.Mesh(geometries.backGeo, backMat),
    new THREE.Mesh(geometries.frontPipingGeo, pipingFrontMat),
    new THREE.Mesh(geometries.backPipingGeo, pipingBackMat),
    new THREE.Mesh(geometries.gussetGeo, gussetMat),
    new THREE.Mesh(geometries.zipperGeo, goldZipperMat)
  );

  const sliderGroup = new THREE.Group();
  sliderGroup.position.set(geometries.sliderX, geometries.sliderY, 0.012);
  const sliderBox = new THREE.Mesh(sliderBoxGeo, goldHardwareMat);
  const sliderRing = new THREE.Mesh(sliderRingGeo, goldHardwareMat);
  sliderRing.position.set(0, -0.028, 0.018);
  sliderRing.rotation.set(Math.PI / 2, 0, 0);

  const pullTabGroup = new THREE.Group();
  pullTabGroup.position.set(0, -0.046, 0.018);
  pullTabGroup.rotation.set(0, 0, -0.15);
  const pullerMesh = new THREE.Mesh(geometries.pullerGeo, goldHardwareMat);
  pullerMesh.position.set(0, -0.1, 0);
  pullTabGroup.add(pullerMesh);

  sliderGroup.add(sliderBox, sliderRing, pullTabGroup);
  root.add(sliderGroup);

  return { root, owned, swayPivots: [pullTabGroup], baseY: 0.02, baseRotX: 0.05 };
}

function MinimalLoadingIndicator() {
  return (
    <div className="w-full h-full flex items-center justify-center" aria-hidden="true">
      <div className="relative flex flex-col items-center gap-4">
        <div className="relative w-12 h-12 rounded-full bg-[#F7F4EF]/80 border border-[#10352C]/15 shadow-xs flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-[1.5px] border-[#10352C]/15 border-t-[#C5A059] animate-spin" />
        </div>
        <div className="w-24 h-[2px] rounded-full bg-[#10352C]/12 overflow-hidden">
          <div className="h-full w-1/2 rounded-full bg-[#C5A059] animate-pulse" />
        </div>
      </div>
    </div>
  );
}

/**
 * Graceful fallback displaying the SKU's matching catalogue photograph
 * whenever WebGL context is lost or unavailable.
 */
function AuthenticProductFallback({ slide, onRetry }) {
  const imageSrc = slide?.fallbackImage || '/images/products/AR-009.png';
  const altText = slide?.name
    ? `${slide.name}${slide.variantLabel ? ` — ${slide.variantLabel}` : ''}`
    : 'ARMANO cosmetic pouch';
  const isStudioCutout = slide?.sku === 'AR-004';

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center justify-center gap-2 px-10 py-3 sm:px-14 sm:py-5 ${
        isStudioCutout ? 'mix-blend-multiply' : ''
      }`}
      role="img"
      aria-label={altText}
    >
      <div
        className={`relative flex-1 min-h-0 w-full flex items-center justify-center ${
          isStudioCutout
            ? 'max-w-[280px] sm:max-w-[380px] md:max-w-[430px]'
            : 'max-w-[300px] sm:max-w-[440px] md:max-w-[520px] rounded-xl overflow-hidden shadow-[0_24px_50px_-14px_rgba(16,53,44,0.28)] border border-white/55 bg-white/30'
        }`}
      >
        <Image
          src={imageSrc}
          alt={altText}
          fill
          sizes={isStudioCutout ? '(max-width: 640px) 280px, 430px' : '(max-width: 640px) 300px, 520px'}
          className={`transition-opacity duration-300 select-none ${
            isStudioCutout
              ? 'object-contain drop-shadow-[0_18px_28px_rgba(59,11,16,0.16)]'
              : 'object-cover'
          }`}
          draggable={false}
          priority
        />
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 px-3.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.16em] border rounded-xs transition-opacity cursor-pointer hover:opacity-80"
          style={{
            color: slide?.textPrimary || '#10352C',
            borderColor: slide?.borderMuted || 'rgba(16, 53, 44, 0.25)',
            backgroundColor: slide?.ctaSecondaryBg || 'rgba(255, 255, 255, 0.82)',
          }}
        >
          Retry 3D View
        </button>
      )}
    </div>
  );
}

/**
 * ARMANO Multi-Model Single-Renderer 3D Hero Slider
 * - Distinct product-matched 3D geometry for every SKU (never recolours AR-009 for other SKUs):
 *   AR-009 (unchanged 5x4 quilted pouch), AR-002 (two-tone vanity + flat companion),
 *   AR-005 (cylinder barrel pouch pair), AR-004 (diamond-quilted crimson velvet dome),
 *   AR-001 (ivory & crimson boxy zip-top pouch set)
 * - Reuses ONE persistent THREE.WebGLRenderer + THREE.Timer across all 5 slides
 * - Smooth drag-to-rotate OrbitControls, idle float/sway, and adaptive studio lighting
 * - Pauses rendering when off-screen or when the browser tab is hidden
 * - Keeps each SKU's matching catalogue photograph as the WebGL fallback
 * - Clearly labels procedural models (AR-002/005/004/001) as illustrative
 */
export function Hero3DSliderCanvas({
  activeIndex = 0,
  onInteractStart,
  onInteractEnd,
}) {
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getPrefersReducedMotion,
    () => false
  );

  const slide = HERO_SLIDES[activeIndex] || HERO_SLIDES[0];
  const isIllustrative = ILLUSTRATIVE_SKUS.has(slide.sku);

  const containerRef = useRef(null);
  const activeCanvasElRef = useRef(null);
  const activeSlideRef = useRef(slide);
  const modelsRef = useRef(null);
  const reducedMotionRef = useRef(prefersReducedMotion);
  const isVisibleRef = useRef(true);
  const isTabHiddenRef = useRef(false);
  const resumeLoopRef = useRef(null);

  const [isCanvasReady, setIsCanvasReady] = useState(false);
  const [fallbackActive, setFallbackActive] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    activeSlideRef.current = slide;
    const models = modelsRef.current;
    if (models) {
      for (const [sku, bundle] of Object.entries(models)) {
        bundle.root.visible = sku === slide.sku;
      }
    }
    resumeLoopRef.current?.();
  }, [slide]);

  useEffect(() => {
    reducedMotionRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  const handleManualRetry = useCallback(() => {
    setIsCanvasReady(false);
    setFallbackActive(false);
    setRetryToken((t) => t + 1);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || fallbackActive || typeof window === 'undefined') return;

    let disposed = false;
    let rafId = null;
    let contextIsLost = false;
    let hasSignaledReady = false;
    let elapsed = 0;

    // Create a fresh canvas element per mount so StrictMode replay never leaks retries
    const canvasEl = document.createElement('canvas');
    canvasEl.className = 'w-full h-full block';
    canvasEl.style.background = 'transparent';
    canvasEl.style.opacity = '0';
    canvasEl.style.transition = 'opacity 240ms ease';
    canvasEl.setAttribute('aria-hidden', 'true');
    container.appendChild(canvasEl);
    activeCanvasElRef.current = canvasEl;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      if (canvasEl.parentNode === container) container.removeChild(canvasEl);
      activeCanvasElRef.current = null;
      queueMicrotask(() => {
        if (!disposed) setFallbackActive(true);
      });
      return;
    }

    const rawGl = renderer.getContext();
    if (!rawGl || rawGl.isContextLost()) {
      renderer.dispose();
      if (canvasEl.parentNode === container) container.removeChild(canvasEl);
      activeCanvasElRef.current = null;
      queueMicrotask(() => {
        if (!disposed) setFallbackActive(true);
      });
      return;
    }

    const isMobileInit = window.innerWidth < 768;
    const maxDpr = isMobileInit ? 1.35 : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setClearColor(0x000000, 0);

    const initWidth = Math.max(1, container.clientWidth);
    const initHeight = Math.max(1, container.clientHeight);
    renderer.setSize(initWidth, initHeight, false);

    // Scene, camera & OrbitControls
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, initWidth / initHeight, 0.1, 100);
    camera.position.set(0, 0.04, 4.85);

    const controls = new OrbitControls(camera, canvasEl);
    controls.target.set(0, 0.04, 0);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.rotateSpeed = 0.62;
    controls.minPolarAngle = Math.PI / 2.9;
    controls.maxPolarAngle = Math.PI / 1.85;
    controls.minAzimuthAngle = -Math.PI / 2.6;
    controls.maxAzimuthAngle = Math.PI / 2.6;
    controls.update();

    // Studio lighting smoothly interpolating per active SKU
    const initSlide = activeSlideRef.current || HERO_SLIDES[0];
    const ambientLight = new THREE.AmbientLight('#FAF7F2', initSlide.isDarkTheme ? 0.92 : 0.78);
    const keyLight = new THREE.DirectionalLight(
      initSlide.keyLightColor || '#FFFDF7',
      initSlide.keyLightIntensity || 2.1
    );
    keyLight.position.set(3.8, 5.2, 4.2);

    const fillLight = new THREE.DirectionalLight(
      initSlide.fillLightColor || '#EDE4D6',
      initSlide.fillLightIntensity || 0.92
    );
    fillLight.position.set(-4.0, 2.2, 2.2);

    const rimLight = new THREE.DirectionalLight(
      initSlide.rimLightColor || '#E8D5B7',
      initSlide.rimLightIntensity || 2.4
    );
    rimLight.position.set(0, 4.2, -4.0);

    const underFillLight = new THREE.DirectionalLight(
      initSlide.fillLightColor || '#EDE4D6',
      0.58
    );
    underFillLight.position.set(0, -2.6, 1.8);

    scene.add(ambientLight, keyLight, fillLight, rimLight, underFillLight);

    // Build all 5 distinct SKU 3D models once inside the single scene
    const stageParallaxGroup = new THREE.Group();
    const modelBundles = {
      'AR-009': buildAR009Group(HERO_SLIDES[0]),
      'AR-002': buildAR002VanityModel(),
      'AR-005': buildAR005BarrelModel(),
      'AR-004': buildAR004DomeModel(),
      'AR-001': buildAR001BoxyModel(),
    };
    modelsRef.current = modelBundles;

    for (const [sku, bundle] of Object.entries(modelBundles)) {
      bundle.root.visible = sku === initSlide.sku;
      stageParallaxGroup.add(bundle.root);
    }
    scene.add(stageParallaxGroup);

    // Soft elliptical studio contact shadow
    const shadowTexture = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(3.7, 1.55);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(initSlide.shadowColor || '#253314'),
      map: shadowTexture || null,
      transparent: true,
      opacity: (initSlide.shadowOpacity || 0.35) * 0.85,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -0.96, 0);
    scene.add(shadowMesh);

    // Pre-allocated scratch objects (zero per-frame GC allocations)
    const keyTarget = new THREE.Color();
    const fillTarget = new THREE.Color();
    const rimTarget = new THREE.Color();
    const shadowTarget = new THREE.Color();
    const offsetVec = new THREE.Vector3();
    const pointer = { x: 0, y: 0 };

    // Supported Three.js r187 timer API (replaces deprecated THREE.Clock)
    const timer = new THREE.Timer();
    timer.connect(document);

    const handleResize = () => {
      if (disposed || !container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const nextMaxDpr = window.innerWidth < 768 ? 1.35 : 1.5;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, nextMaxDpr));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const handlePointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    };
    const handlePointerReset = () => {
      pointer.x = 0;
      pointer.y = 0;
    };
    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerReset, { passive: true });

    const shouldRender = () =>
      !disposed && !contextIsLost && isVisibleRef.current && !isTabHiddenRef.current;

    const animate = (timestamp) => {
      rafId = null;
      if (!shouldRender()) return;

      timer.update(timestamp);
      const delta = Math.min(0.05, Math.max(0.001, timer.getDelta()));
      const currentSlide = activeSlideRef.current || HERO_SLIDES[0];
      const activeBundle = modelBundles[currentSlide.sku] || modelBundles['AR-009'];
      const isMobile = container.clientWidth < 640 || window.innerWidth < 768;
      const disableMotion = reducedMotionRef.current || isMobile;

      // Adaptive camera distance per viewport aspect ratio & companion-pair width
      const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
      const baseZ = isMobile
        ? (currentSlide.hasCompanion ? 5.25 : 4.6)
        : (currentSlide.hasCompanion ? 4.95 : 4.45);
      const aspectFactor = aspect < 1.55 ? 1.55 / Math.max(0.75, aspect) : 1.0;
      const targetZ = baseZ * aspectFactor;
      const camDamp = Math.min(1, delta * 3.5);
      offsetVec.copy(camera.position).sub(controls.target);
      const currentDist = offsetVec.length();
      if (currentDist > 0.01 && Math.abs(currentDist - targetZ) > 0.002) {
        offsetVec.setLength(THREE.MathUtils.lerp(currentDist, targetZ, camDamp));
        camera.position.copy(controls.target).add(offsetVec);
      }

      // Smooth studio lighting & contact shadow transition per SKU
      const lightDamp = Math.min(1, delta * 5.0);
      keyTarget.set(currentSlide.keyLightColor);
      keyLight.color.lerp(keyTarget, lightDamp);
      keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, currentSlide.keyLightIntensity, lightDamp);
      fillTarget.set(currentSlide.fillLightColor);
      fillLight.color.lerp(fillTarget, lightDamp);
      fillLight.intensity = THREE.MathUtils.lerp(fillLight.intensity, currentSlide.fillLightIntensity, lightDamp);
      rimTarget.set(currentSlide.rimLightColor);
      rimLight.color.lerp(rimTarget, lightDamp);
      rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, currentSlide.rimLightIntensity, lightDamp);
      underFillLight.color.copy(fillLight.color);

      shadowTarget.set(currentSlide.shadowColor || '#2B241C');
      shadowMat.color.lerp(shadowTarget, lightDamp);
      shadowMat.opacity = THREE.MathUtils.lerp(
        shadowMat.opacity,
        (currentSlide.shadowOpacity || 0.35) * 0.85,
        lightDamp
      );

      // Subtle desktop pointer parallax + idle floating & zipper tab sway
      if (!disableMotion) {
        elapsed += delta;
        if (container.clientWidth >= 768) {
          const pDamp = Math.min(1, delta * 3.5);
          stageParallaxGroup.position.x = THREE.MathUtils.lerp(stageParallaxGroup.position.x, pointer.x * 0.08, pDamp);
          stageParallaxGroup.rotation.y = THREE.MathUtils.lerp(stageParallaxGroup.rotation.y, pointer.x * 0.07, pDamp);
          stageParallaxGroup.rotation.x = THREE.MathUtils.lerp(stageParallaxGroup.rotation.x, -pointer.y * 0.04, pDamp);
        }
        activeBundle.root.position.y = activeBundle.baseY + Math.sin(elapsed * 0.65) * 0.022;
        activeBundle.root.rotation.z = Math.sin(elapsed * 0.32) * 0.006;
        activeBundle.root.rotation.x = activeBundle.baseRotX + Math.cos(elapsed * 0.42) * 0.006;
        for (let i = 0; i < activeBundle.swayPivots.length; i++) {
          const p = activeBundle.swayPivots[i];
          p.rotation.z = -0.14 + Math.sin(elapsed * 0.78 + i * 0.8) * 0.024;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (!hasSignaledReady) {
        hasSignaledReady = true;
        canvasEl.style.opacity = '1';
        setIsCanvasReady(true);
      }

      if (shouldRender()) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const syncLoop = () => {
      if (shouldRender()) {
        if (rafId === null) {
          timer.reset();
          rafId = window.requestAnimationFrame(animate);
        }
      } else {
        stopLoop();
      }
    };

    resumeLoopRef.current = syncLoop;

    // Context-loss & recovery handlers guarded against detached StrictMode canvases
    const onContextLost = (e) => {
      if (canvasEl !== activeCanvasElRef.current || !canvasEl.isConnected) return;
      e.preventDefault();
      contextIsLost = true;
      stopLoop();
      setIsCanvasReady(false);
      setFallbackActive(true);
    };
    const onContextRestored = () => {
      if (canvasEl !== activeCanvasElRef.current || !canvasEl.isConnected) return;
      contextIsLost = false;
      setFallbackActive(false);
      hasSignaledReady = false;
      syncLoop();
    };

    canvasEl.addEventListener('webglcontextlost', onContextLost);
    canvasEl.addEventListener('webglcontextrestored', onContextRestored);

    syncLoop();

    return () => {
      disposed = true;
      resumeLoopRef.current = null;
      modelsRef.current = null;
      stopLoop();
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerReset);
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      canvasEl.removeEventListener('webglcontextrestored', onContextRestored);
      timer.disconnect();
      timer.dispose();
      controls.dispose();
      for (const bundle of Object.values(modelBundles)) {
        disposeModelBundle(bundle);
      }
      shadowGeo.dispose();
      shadowMat.dispose();
      if (shadowTexture) shadowTexture.dispose();
      renderer.dispose();
      if (canvasEl.parentNode === container) container.removeChild(canvasEl);
      if (activeCanvasElRef.current === canvasEl) activeCanvasElRef.current = null;
    };
  }, [fallbackActive, retryToken]);

  // Pause rendering when hero scrolls off-screen
  useEffect(() => {
    const el = containerRef.current;
    if (typeof window === 'undefined' || !el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        isVisibleRef.current = entry.isIntersecting;
        resumeLoopRef.current?.();
      },
      { rootMargin: '180px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [fallbackActive]);

  // Pause rendering when browser tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => {
      isTabHiddenRef.current = document.hidden;
      resumeLoopRef.current?.();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  if (fallbackActive) {
    return <AuthenticProductFallback slide={slide} onRetry={handleManualRetry} />;
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full cursor-grab active:cursor-grabbing bg-transparent"
      onPointerDown={() => onInteractStart?.()}
      onPointerUp={() => onInteractEnd?.()}
      onPointerLeave={() => onInteractEnd?.()}
    >
      {!isCanvasReady && (
        <div className="absolute inset-0 z-0 pointer-events-none">
          <MinimalLoadingIndicator />
        </div>
      )}

      {/* Subtle disclosure for illustrative procedural 3D models */}
      {isCanvasReady && isIllustrative && (
        <div
          className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-full border text-[9.5px] font-mono uppercase tracking-[0.14em] whitespace-nowrap"
          style={{
            color: slide?.textMuted || '#636B62',
            borderColor: slide?.borderMuted || 'rgba(16, 53, 44, 0.16)',
            backgroundColor: 'rgba(255, 255, 255, 0.62)',
            backdropFilter: 'blur(6px)',
          }}
        >
          Illustrative 3D preview · Drag to rotate
        </div>
      )}
    </div>
  );
}

export default Hero3DSliderCanvas;
