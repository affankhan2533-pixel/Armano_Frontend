'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';

// Resets on every full page load / hard refresh, stays true across internal client navigation
let hasPlayedThisPageLoad = false;

/**
 * ARMANO 3.5s Cinematic Luxury Opening Intro
 * - 0.0–0.8s: Black screen, drifting champagne-gold ambient light glow
 * - 0.8–2.0s: Logo reveals with smooth upward movement & subtle scale-in
 * - 2.0–2.8s: Masked gold light sweep across logo + sparkle accent on the star
 * - 2.8–3.5s: Logo gently scales up and fades into the homepage
 *
 * Pure CSS animations, preserves logo proportions, respects prefers-reduced-motion,
 * plays on every full homepage load / hard refresh, skips internal client navigation.
 */
export function ArmanoIntro() {
  const [stage, setStage] = useState('idle'); // 'idle' | 'active' | 'exit' | 'done'

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hasPlayedThisPageLoad) return;

    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        hasPlayedThisPageLoad = true;
        return;
      }
    } catch {
      // ignore matchMedia errors
    }

    const startTimer = window.setTimeout(() => {
      hasPlayedThisPageLoad = true;
      setStage('active');
    }, 16);

    // Enable click-through during final fade-out (2.8–3.5s)
    const exitTimer = window.setTimeout(() => setStage('exit'), 2800);
    const doneTimer = window.setTimeout(() => setStage('done'), 3550);

    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (stage !== 'active' && stage !== 'exit') {
    return null;
  }

  return (
    <div
      data-armano-intro={stage}
      aria-hidden="true"
      className={`intro-backdrop-cinematic fixed inset-0 z-[120] bg-[#070707] flex items-center justify-center overflow-hidden ${
        stage === 'exit' ? 'pointer-events-none' : ''
      }`}
    >
      {/* Moving Champagne-Gold Ambient Light Glow (0–3.5s) */}
      <div
        className="intro-ambient-glow absolute w-[min(85vw,680px)] h-[min(48vw,340px)] rounded-full blur-3xl pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(197, 160, 89, 0.36) 0%, rgba(197, 160, 89, 0.11) 48%, transparent 78%)',
        }}
      />

      {/* Cinematic Logo Container (preserves native 445:130 aspect ratio) */}
      <div className="intro-logo-cinematic relative w-[min(82vw,460px)] aspect-[445/130] flex items-center justify-center">
        <Image
          src="/images/brand/armano-logo.png"
          alt="ARMANO"
          fill
          priority
          sizes="(max-width: 640px) 82vw, 460px"
          className="object-contain"
        />

        {/* Masked Gold Light Sweep across the logo (2.0–2.8s, no rectangular edge) */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{
            WebkitMaskImage: 'url(/images/brand/armano-logo.png)',
            WebkitMaskSize: 'contain',
            WebkitMaskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
            maskImage: 'url(/images/brand/armano-logo.png)',
            maskSize: 'contain',
            maskRepeat: 'no-repeat',
            maskPosition: 'center',
          }}
        >
          <div
            className="intro-gold-sweep absolute inset-y-0 w-2/5"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255, 244, 214, 0.85) 50%, transparent 100%)',
            }}
          />
        </div>

        {/* Crisp Sparkle Accent on the Diamond Star (2.0–2.8s) */}
        <svg
          viewBox="0 0 32 32"
          className="intro-star-sparkle pointer-events-none absolute left-[49.3%] bottom-[17%] w-6 h-6 sm:w-7 sm:h-7"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M16 2 L18.4 13.6 L30 16 L18.4 18.4 L16 30 L13.6 18.4 L2 16 L13.6 13.6 Z"
            fill="#FFF5D6"
            opacity="0.95"
          />
        </svg>
      </div>
    </div>
  );
}
