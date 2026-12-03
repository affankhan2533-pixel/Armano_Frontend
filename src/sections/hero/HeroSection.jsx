'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Factory } from 'lucide-react';

/**
 * ARMANO — Homepage Hero Section
 * Concept: ARMANO — From Concept to Collection
 * - Strong two-column composition
 * - Authentic product photograph on the right (balanced scale, zero cropping)
 * - Restrained luxury typography and clear B2B CTAs
 */
export function HeroSection() {
  return (
    <section
      id="hero"
      className="relative bg-[#FBF9F5] border-b border-[#E8D5B5]/70 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Editorial Identity & Conversion CTAs */}
          <div className="lg:col-span-6 flex flex-col text-center lg:text-left space-y-5">
            <div className="self-center lg:self-start">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-sm bg-[#F3EFE6] border border-[#C5A059]/40 text-[11px] font-mono uppercase tracking-[0.18em] text-[#0A261D]">
                <Factory className="w-3.5 h-3.5 text-[#8C6F34]" aria-hidden="true" />
                <span>ARMANO • Mumbai B2B Manufacturing</span>
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[3.1rem] xl:text-[3.5rem] font-serif font-normal text-[#0A261D] leading-[1.12] tracking-tight [text-wrap:balance]">
              Custom Bags &amp; Pouches.
              <span className="block italic text-[#164E3D] mt-1">
                Manufactured for Your Brand.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-[#4A4D53] font-sans leading-relaxed max-w-xl mx-auto lg:mx-0">
              Your manufacturing partner for custom cosmetic pouches, carry-alls and branded packaging. From material selection and product sampling to bulk production, we help businesses bring their collections to life.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3.5 pt-2">
              <Link
                href="/contact#rfq"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] rounded-sm bg-[#0A261D] hover:bg-[#164E3D] text-[#FBF9F5] text-xs sm:text-sm font-medium tracking-wide transition-colors shadow-sm focus-visible:ring-2 focus-visible:ring-[#C5A059]"
              >
                <span>Request a Manufacturing Quote</span>
                <ArrowRight className="w-4 h-4 text-[#C5A059]" aria-hidden="true" />
              </Link>

              <Link
                href="/products"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-sm bg-white hover:bg-[#F3EFE6] border border-[#C5A059]/60 text-[#0A261D] text-xs sm:text-sm font-medium tracking-wide transition-colors focus-visible:ring-2 focus-visible:ring-[#C5A059]"
              >
                <span>Explore Product Catalogue</span>
                <ArrowUpRight className="w-4 h-4 text-[#8C6F34]" aria-hidden="true" />
              </Link>
            </div>

            {/* Compact Verified Manufacturing Summary */}
            <div className="pt-4 border-t border-[#E8D5B5]/70 flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 text-[11px] font-mono uppercase tracking-wider text-[#5A5D64]">
              <span>From Concept to Collection</span>
              <span className="hidden sm:inline text-[#C5A059]">•</span>
              <span>Sion-Dharavi, Mumbai</span>
              <span className="hidden sm:inline text-[#C5A059]">•</span>
              <span>SKUs AR-001 – AR-013</span>
            </div>
          </div>

          {/* Right Column: Authentic Product Photograph (Balanced Scale, Zero Cropping) */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="relative w-full max-w-lg aspect-[4/3] bg-white rounded-sm border border-[#E8D5B5]/70 shadow-sm p-6 sm:p-8 flex items-center justify-center">
              <Image
                src="/images/products/AR-009.png"
                alt="ARMANO Quilted Cosmetic Pouch (SKU AR-009) manufactured in Mumbai"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-contain p-4 sm:p-6"
              />
              <div className="absolute bottom-3 right-3 px-2.5 py-1 bg-[#FBF9F5]/95 border border-[#E8D5B5] rounded-xs text-[10px] font-mono uppercase tracking-widest text-[#0A261D]">
                Master SKU AR-009
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
