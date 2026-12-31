'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { HERO_SLIDES } from '@/data/heroSlides';
import { MagneticButton } from '@/components/ui/MicroInteractions';

const Hero3DSliderCanvas = dynamic(
  () => import('@/components/3d/Hero3DSliderCanvas'),
  {
    ssr: false,
    loading: () => (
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
    ),
  }
);

const AUTOPLAY_INTERVAL_MS = 3800;

/**
 * ARMANO — Real 3D Product Slider Hero
 * Inspired by Berrywell MotionSites composition, adapted for luxury B2B manufacturing:
 * - Giant split editorial typography behind the 3D bag/pouch centrepiece
 * - 5 authentic product/colour slides with genuine volumetric 3D meshes
 * - Vertical elevator transitions (current exits upward, next enters from below)
 * - Background crossfades to each slide's palette
 * - Autoplay (~3.8s), Prev/Next, 5-slide selector, drag/swipe, controlled wheel switching,
 *   and GSAP ScrollTrigger transition into CapabilityStrip
 */
export function HeroSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);

  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const touchStartX = useRef(null);
  const wheelLockUntil = useRef(0);
  const activeIndexRef = useRef(0);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  const activeSlide = HERO_SLIDES[activeIndex] || HERO_SLIDES[0];

  const goToSlide = useCallback((idx) => {
    const total = HERO_SLIDES.length;
    setActiveIndex(((idx % total) + total) % total);
  }, []);

  const nextSlide = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  }, []);

  const prevSlide = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

  // Pause autoplay when browser tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      setIsTabHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Autoplay loop (respects reduced motion, hover/drag interaction, manual pause, and hidden tab)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || isPaused || isInteracting || isTabHidden) return;

    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, AUTOPLAY_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [isPaused, isInteracting, isTabHidden]);

  // GSAP ScrollTrigger polished transition into next homepage section
  useEffect(() => {
    if (typeof window === 'undefined' || !sectionRef.current || !stageRef.current) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.to(stageRef.current, {
        y: -36,
        scale: 0.94,
        opacity: 0.85,
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.8,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  // Controlled mouse-wheel product switching over hero via non-passive native listener
  // (avoids browser passive-event preventDefault intervention warnings)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const onWheel = (e) => {
      if (Math.abs(e.deltaY) < 18) return;
      const now = Date.now();
      const idx = activeIndexRef.current;

      if (e.deltaY > 0 && idx < HERO_SLIDES.length - 1) {
        e.preventDefault();
        if (now > wheelLockUntil.current) {
          wheelLockUntil.current = now + 700;
          nextSlide();
        }
      } else if (e.deltaY < 0 && idx > 0) {
        e.preventDefault();
        if (now > wheelLockUntil.current) {
          wheelLockUntil.current = now + 700;
          prevSlide();
        }
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [nextSlide, prevSlide]);

  // Mobile horizontal touch swipe
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    setIsInteracting(true);
  };

  const handleTouchEnd = (e) => {
    setIsInteracting(false);
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 42) {
      if (diff > 0) nextSlide();
      else prevSlide();
    }
    touchStartX.current = null;
  };

  return (
    <section
      ref={sectionRef}
      id="hero"
      onMouseEnter={() => setIsInteracting(true)}
      onMouseLeave={() => setIsInteracting(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative lg:h-[calc(100vh-6.75rem)] lg:min-h-[620px] flex flex-col lg:justify-between overflow-hidden border-b transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
      style={{
        background: activeSlide.bgGradient,
        borderColor: activeSlide.borderMuted,
      }}
      aria-label="ARMANO 3D Product Showcase"
    >
      {/* Top Row: Left Editorial Info + Right Slide Counter */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 relative z-20 flex items-start justify-between gap-4 shrink-0">
        <div className="max-w-md space-y-1.5">
          <span
            className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.16em] sm:tracking-[0.2em] block font-semibold transition-colors duration-700"
            style={{ color: activeSlide.textMuted }}
          >
            ARMANO • Mumbai B2B Atelier
          </span>
          <h1
            className="text-lg sm:text-xl font-serif font-normal leading-snug transition-colors duration-700"
            style={{ color: activeSlide.textPrimary }}
          >
            Custom Bags &amp; Pouches, Manufactured for Your Brand.
          </h1>
        </div>

        {/* Slide Index & Autoplay Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            className="text-xs font-mono tracking-widest px-2.5 py-1 rounded-xs border transition-colors duration-700"
            style={{
              color: activeSlide.textPrimary,
              borderColor: activeSlide.borderMuted,
              backgroundColor: activeSlide.ctaSecondaryBg,
            }}
          >
            0{activeIndex + 1} / 0{HERO_SLIDES.length}
          </span>
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Resume 3D showcase autoplay' : 'Pause 3D showcase autoplay'}
            className="w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer"
            style={{
              color: activeSlide.textPrimary,
              borderColor: activeSlide.borderMuted,
              backgroundColor: activeSlide.ctaSecondaryBg,
            }}
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Dedicated Responsive Product Stage (Normal document flow on mobile, balanced flex-1 on desktop) */}
      <div
        ref={stageRef}
        className="hero-product-stage relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[270px] sm:h-[320px] md:h-[370px] lg:flex-1 lg:h-auto lg:min-h-[300px] flex items-center justify-center my-1 sm:my-2"
      >
        {/* Giant Split Typography Behind Product */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex flex-col justify-between py-4 sm:py-8 px-4 sm:px-10 z-0"
        >
          <span
            className="font-serif font-normal uppercase tracking-tighter leading-[0.85] text-[clamp(3.2rem,11vw,9rem)] self-start transition-colors duration-1000"
            style={{ color: activeSlide.splitTextColor }}
          >
            {activeSlide.splitTop}
          </span>
          <span
            className="font-serif italic font-normal uppercase tracking-tighter leading-[0.85] text-[clamp(3.2rem,11vw,9rem)] self-end transition-colors duration-1000"
            style={{ color: activeSlide.splitTextColor }}
          >
            {activeSlide.splitBottom}
          </span>
        </div>

        {/* Transparent WebGL Canvas bounded cleanly inside .hero-product-stage */}
        <div className="relative z-10 w-full h-full min-h-0 overflow-hidden">
          <div className="absolute inset-0">
            <Hero3DSliderCanvas
              activeIndex={activeIndex}
              onInteractStart={() => setIsInteracting(true)}
              onInteractEnd={() => setIsInteracting(false)}
            />
          </div>
        </div>

        {/* Prev / Next Controls inside Product Stage */}
        <button
          type="button"
          onClick={prevSlide}
          aria-label="Previous 3D product"
          className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full border backdrop-blur-sm flex items-center justify-center transition-all hover:scale-105 cursor-pointer"
          style={{
            backgroundColor: activeSlide.ctaSecondaryBg,
            borderColor: activeSlide.borderMuted,
            color: activeSlide.textPrimary,
          }}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={nextSlide}
          aria-label="Next 3D product"
          className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full border backdrop-blur-sm flex items-center justify-center transition-all hover:scale-105 cursor-pointer"
          style={{
            backgroundColor: activeSlide.ctaSecondaryBg,
            borderColor: activeSlide.borderMuted,
            color: activeSlide.textPrimary,
          }}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom Row: Minimal Product Info + 5-Slide Selector + Action CTAs */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-4 sm:pb-6 relative z-20 shrink-0">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-3 border-t transition-colors duration-700" style={{ borderColor: activeSlide.borderMuted }}>
          {/* Active Product SKU, Name & CTAs */}
          <div className="space-y-2.5 sm:space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="px-2.5 py-0.5 rounded-xs text-[11px] font-mono uppercase tracking-widest font-semibold"
                style={{
                  backgroundColor: activeSlide.ctaPrimaryBg,
                  color: activeSlide.ctaPrimaryText,
                }}
              >
                {activeSlide.sku}
              </span>
              <span
                className="text-xs font-mono uppercase tracking-wider"
                style={{ color: activeSlide.textMuted }}
              >
                {activeSlide.variantLabel}
              </span>
            </div>

            <h2
              className="text-2xl sm:text-3xl font-serif font-normal tracking-tight transition-colors duration-700"
              style={{ color: activeSlide.textPrimary }}
            >
              {activeSlide.name}
            </h2>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <MagneticButton>
                <Link
                  href={`/contact?sku=${activeSlide.sku}&product=${encodeURIComponent(activeSlide.name)}#rfq`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-sm text-xs sm:text-sm font-medium tracking-wide transition-colors shadow-sm"
                  style={{
                    backgroundColor: activeSlide.ctaPrimaryBg,
                    color: activeSlide.ctaPrimaryText,
                  }}
                >
                  <span>Request a Quote</span>
                  <ArrowRight className="w-4 h-4 text-[#C5A059]" aria-hidden="true" />
                </Link>
              </MagneticButton>

              <Link
                href="/products"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-sm border text-xs sm:text-sm font-medium tracking-wide transition-colors"
                style={{
                  backgroundColor: activeSlide.ctaSecondaryBg,
                  borderColor: activeSlide.ctaSecondaryBorder,
                  color: activeSlide.ctaSecondaryText,
                }}
              >
                <span>Explore Collection</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Minimal Five-Product Selector */}
          <div
            role="tablist"
            aria-label="Select 3D Bag or Pouch Slide"
            className="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible items-center gap-2 pb-1 sm:pb-0 -mx-1 px-1"
            style={{ scrollbarWidth: 'none' }}
          >
            {HERO_SLIDES.map((slide, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => goToSlide(idx)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-full border text-xs font-mono transition-all cursor-pointer min-h-[40px] shrink-0 ${
                    isSelected ? 'shadow-sm scale-[1.03] font-semibold' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: isSelected ? activeSlide.ctaPrimaryBg : activeSlide.ctaSecondaryBg,
                    borderColor: isSelected ? '#C5A059' : activeSlide.borderMuted,
                    color: isSelected ? activeSlide.ctaPrimaryText : activeSlide.textPrimary,
                  }}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: slide.colorHex }}
                  />
                  <span>{slide.sku}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
