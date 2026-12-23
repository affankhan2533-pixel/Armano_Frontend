'use client';

import { useRef, useState, useEffect, Suspense, useSyncExternalStore, Component } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { QuiltedPouchMesh } from './QuiltedPouchMesh';
import { HERO_SLIDES } from '@/data/heroSlides';

const noopSubscribe = () => () => {};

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

function getWebGLSupport() {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl') || canvas.getContext('webgl2'))
    );
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err) {
    console.warn('3D Slider fallback active:', err?.message || err);
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function StudioLighting({ slide }) {
  const keyRef = useRef(null);
  const fillRef = useRef(null);
  const rimRef = useRef(null);

  useFrame(() => {
    if (!slide) return;
    if (keyRef.current) {
      keyRef.current.color.lerp(new THREE.Color(slide.keyLightColor), 0.1);
      keyRef.current.intensity = THREE.MathUtils.lerp(keyRef.current.intensity, slide.keyLightIntensity, 0.1);
    }
    if (fillRef.current) {
      fillRef.current.color.lerp(new THREE.Color(slide.fillLightColor), 0.1);
      fillRef.current.intensity = THREE.MathUtils.lerp(fillRef.current.intensity, slide.fillLightIntensity, 0.1);
    }
    if (rimRef.current) {
      rimRef.current.color.lerp(new THREE.Color(slide.rimLightColor), 0.1);
      rimRef.current.intensity = THREE.MathUtils.lerp(rimRef.current.intensity, slide.rimLightIntensity, 0.1);
    }
  });

  return (
    <>
      <ambientLight intensity={slide?.isDarkTheme ? 0.92 : 0.78} color="#FAF7F2" />
      <directionalLight
        ref={keyRef}
        position={[3.8, 5.2, 4.2]}
        intensity={slide?.keyLightIntensity || 2.0}
        color={slide?.keyLightColor || '#FFFDF8'}
      />
      <directionalLight
        ref={fillRef}
        position={[-4.0, 2.2, 2.2]}
        intensity={slide?.fillLightIntensity || 0.9}
        color={slide?.fillLightColor || '#EDE4D6'}
      />
      <directionalLight
        ref={rimRef}
        position={[0, 4.2, -4.0]}
        intensity={slide?.rimLightIntensity || 2.4}
        color={slide?.rimLightColor || '#E8D5B7'}
      />
      <directionalLight
        position={[0, -2.6, 1.8]}
        intensity={slide?.isDarkTheme ? 0.45 : 0.6}
        color={slide?.fillLightColor || '#EDE4D6'}
      />
    </>
  );
}

function AdaptiveCameraRig({ hasCompanion = false, controlsRef }) {
  useFrame((state, delta) => {
    const width = state.size.width;
    const height = Math.max(1, state.size.height);
    const aspect = width / height;
    const isMobile = width < 640 || (typeof window !== 'undefined' && window.innerWidth < 768);
    const baseZ = isMobile ? (hasCompanion ? 5.15 : 4.55) : (hasCompanion ? 4.85 : 4.45);
    const aspectFactor = aspect < 1.55 ? 1.55 / Math.max(0.75, aspect) : 1.0;
    const targetZ = baseZ * aspectFactor;
    const targetY = 0.04;

    if (!controlsRef?.current) {
      state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, 0, Math.min(1, delta * 3.5));
      state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetY, Math.min(1, delta * 3.5));
      state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, targetZ, Math.min(1, delta * 3.5));
    } else {
      const ctrl = controlsRef.current;
      const offset = state.camera.position.clone().sub(ctrl.target);
      const currentDist = offset.length();
      if (currentDist > 0.01) {
        const nextDist = THREE.MathUtils.lerp(currentDist, targetZ, Math.min(1, delta * 3.5));
        offset.setLength(nextDist);
        state.camera.position.copy(ctrl.target).add(offset);
      }
    }
  });
  return null;
}

/**
 * Unified Persistent 3D Pouch Stage:
 * - Renders the single master AR-009 QuiltedPouchMesh across all 5 hero slides
 * - Never reloads or recreates geometry on slide change; smoothly transitions material colours
 * - Subtle pointer parallax on desktop when reduced motion is not preferred
 */
function UnifiedPouchStage({ activeIndex, prefersReducedMotion, onReady }) {
  const stageParallaxRef = useRef(null);
  const activeSlide = HERO_SLIDES[activeIndex] || HERO_SLIDES[0];

  useFrame((state, delta) => {
    if (!prefersReducedMotion && stageParallaxRef.current && state.size.width >= 768) {
      const px = state.pointer.x;
      const py = state.pointer.y;
      const damp = Math.min(1, delta * 3.5);
      stageParallaxRef.current.position.x = THREE.MathUtils.lerp(stageParallaxRef.current.position.x, px * 0.09, damp);
      stageParallaxRef.current.rotation.y = THREE.MathUtils.lerp(stageParallaxRef.current.rotation.y, px * 0.07, damp);
      stageParallaxRef.current.rotation.x = THREE.MathUtils.lerp(stageParallaxRef.current.rotation.x, -py * 0.04, damp);
    }
  });

  return (
    <group ref={stageParallaxRef}>
      <QuiltedPouchMesh
        theme={activeSlide}
        color={activeSlide.colorHex}
        prefersReducedMotion={prefersReducedMotion}
        onReady={onReady}
      />
    </group>
  );
}

function Pure3DStatusFallback({ slide, isLoading = false, onRetry = null }) {
  return (
    <div
      className="w-full h-full flex flex-col items-center justify-center p-6 text-center select-none"
      role="status"
      aria-live="polite"
    >
      <div
        className="px-4 py-3 rounded-sm border backdrop-blur-xs max-w-xs space-y-1.5"
        style={{
          borderColor: slide?.borderMuted || 'rgba(16, 53, 44, 0.18)',
          backgroundColor: slide?.ctaSecondaryBg || 'rgba(255, 255, 255, 0.72)',
          color: slide?.textPrimary || '#10352C',
        }}
      >
        <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-75">
          {slide?.sku || 'ARMANO'} • 3D Studio
        </p>
        <p className="text-xs sm:text-sm font-medium">
          {isLoading ? 'Preparing 3D preview…' : '3D preview is unavailable in this browser.'}
        </p>
        {!isLoading && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-1 inline-flex items-center px-3 py-1 rounded-xs border text-[10px] font-mono uppercase tracking-wider cursor-pointer hover:opacity-85"
            style={{
              borderColor: slide?.borderMuted || 'rgba(16, 53, 44, 0.25)',
              color: slide?.textPrimary || '#10352C',
            }}
          >
            Retry 3D
          </button>
        )}
      </div>
    </div>
  );
}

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
  const webglSupported = useSyncExternalStore(
    noopSubscribe,
    getWebGLSupport,
    () => true
  );

  const slide = HERO_SLIDES[activeIndex] || HERO_SLIDES[0];
  const containerRef = useRef(null);
  const controlsRef = useRef(null);
  const activeCanvasElRef = useRef(null);
  const [shouldMountCanvas, setShouldMountCanvas] = useState(true);
  const [isVisible, setIsVisible] = useState(true);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [isCanvasReady, setIsCanvasReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [canvasKey, setCanvasKey] = useState(0);
  const contextRetryRef = useRef(0);

  // In React StrictMode dev, simulated unmount calls forceContextLoss() on the reused <canvas>.
  // Bumping canvasKey once on unmount gives StrictMode remount a clean <canvas> (no-op in production).
  useEffect(() => {
    return () => {
      if (canvasKey === 0) {
        queueMicrotask(() => setCanvasKey(1));
      }
    };
  }, [canvasKey]);

  // Lazy-initialize & pause rendering when hero scrolls offscreen
  useEffect(() => {
    if (typeof window === 'undefined' || !containerRef.current) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
        if (entry.isIntersecting) setShouldMountCanvas(true);
      },
      { rootMargin: '180px 0px' }
    );
    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  // Pause rendering when browser tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  if (!webglSupported) {
    return <Pure3DStatusFallback slide={slide} isLoading={false} />;
  }

  if (contextLost) {
    return (
      <Pure3DStatusFallback
        slide={slide}
        isLoading={false}
        onRetry={() => {
          contextRetryRef.current = 0;
          setContextLost(false);
          setIsCanvasReady(false);
          setCanvasKey((k) => k + 1);
        }}
      />
    );
  }

  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full cursor-grab active:cursor-grabbing bg-transparent"
      onPointerDown={() => onInteractStart?.()}
      onPointerUp={() => onInteractEnd?.()}
      onPointerLeave={() => onInteractEnd?.()}
    >
      {/* Minimal branded 3D loading state shown until WebGL renderer is ready (never a flat product photo) */}
      {!isCanvasReady && (
        <div className="absolute inset-0 z-0 pointer-events-none">
          <Pure3DStatusFallback slide={slide} isLoading />
        </div>
      )}

      {shouldMountCanvas && (
        <CanvasErrorBoundary fallback={<Pure3DStatusFallback slide={slide} isLoading={false} />}>
          <Canvas
            key={canvasKey}
            camera={{ position: [0, 0.04, 4.85], fov: 36 }}
            dpr={isMobileViewport ? [1, 1.35] : [1, 1.6]}
            frameloop={isVisible && !isTabHidden ? 'always' : 'never'}
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: 'default',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.0,
            }}
            onCreated={({ gl }) => {
              const canvasEl = gl.domElement;
              const rawGl = gl.getContext();
              if (rawGl && rawGl.isContextLost()) {
                setCanvasKey((k) => k + 1);
                return;
              }
              gl.setClearColor(0x000000, 0);
              activeCanvasElRef.current = canvasEl;
              setContextLost(false);
              if (!canvasEl.dataset.armanoCtxBound) {
                canvasEl.dataset.armanoCtxBound = 'true';
                canvasEl.addEventListener('webglcontextlost', (e) => {
                  if (canvasEl !== activeCanvasElRef.current || !canvasEl.isConnected) return;
                  e.preventDefault();
                  if (contextRetryRef.current < 3) {
                    contextRetryRef.current += 1;
                    setIsCanvasReady(false);
                    setCanvasKey((k) => k + 1);
                    return;
                  }
                  setContextLost(true);
                });
                canvasEl.addEventListener('webglcontextrestored', () => {
                  if (canvasEl !== activeCanvasElRef.current) return;
                  setContextLost(false);
                  setIsCanvasReady(true);
                });
              }
            }}
            style={{ background: 'transparent', opacity: isCanvasReady ? 1 : 0, transition: 'opacity 240ms ease' }}
            className="w-full h-full"
          >
            <AdaptiveCameraRig hasCompanion={false} controlsRef={controlsRef} />
            <StudioLighting slide={slide} />

            <Suspense fallback={null}>
              <UnifiedPouchStage
                activeIndex={activeIndex}
                prefersReducedMotion={prefersReducedMotion || isMobileViewport}
                onReady={() => setIsCanvasReady(true)}
              />

              <ContactShadows
                position={[0, -0.96, 0]}
                opacity={slide.shadowOpacity || 0.32}
                scale={7.2}
                blur={2.6}
                far={2.6}
                resolution={256}
                frames={1}
                color={slide.shadowColor || '#2B241C'}
              />
            </Suspense>

            <OrbitControls
              ref={controlsRef}
              target={[0, 0.04, 0]}
              enablePan={false}
              enableZoom={false}
              enableDamping
              dampingFactor={0.07}
              rotateSpeed={0.62}
              minPolarAngle={Math.PI / 2.6}
              maxPolarAngle={Math.PI / 1.9}
              minAzimuthAngle={-Math.PI / 3.2}
              maxAzimuthAngle={Math.PI / 3.2}
            />
          </Canvas>
        </CanvasErrorBoundary>
      )}
    </div>
  );
}

export default Hero3DSliderCanvas;
