'use client';

import { useState, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Sparkles, ArrowRight, RotateCcw, ChevronDown, Check } from 'lucide-react';

const USAGE_OPTIONS = [
  {
    id: 'skincare',
    label: 'Skincare & Cosmetics',
    keywords: ['cosmetic', 'skincare', 'vanity', 'dome', 'puffer', 'makeup', 'beauty', 'quilted'],
  },
  {
    id: 'travel',
    label: 'Travel & Organising',
    keywords: ['travel', 'organizer', 'organiser', 'multi-chamber', 'train case', 'barrel', 'cylinder', 'clear', 'gusset'],
  },
  {
    id: 'everyday',
    label: 'Everyday Essentials',
    keywords: ['rectangular', 'boxy', 'wristlet', 'clutch', 'classic', 'zip-top', 'carry'],
  },
  {
    id: 'gifting',
    label: 'Gifting & Events',
    keywords: ['velvet', 'evening', 'novelty', 'sculptural', 'vanity', 'contrast', 'debossed', 'premium'],
  },
];

const MATERIAL_OPTIONS = [
  { id: 'any', label: 'Any Material', keywords: [] },
  { id: 'quilted', label: 'Quilted / Puffer', keywords: ['quilt', 'puffer', 'loft', 'padded'] },
  { id: 'pu', label: 'Matte / Pebble PU', keywords: ['leatherette', 'vegan leather', 'pu', 'matte', 'grain', 'saffiano', 'pebble'] },
  { id: 'canvas', label: 'Woven / Canvas', keywords: ['canvas', 'woven', 'linen', 'fabric', 'textile', 'twill'] },
  { id: 'velvet', label: 'Velvet / Plush', keywords: ['velvet', 'satin', 'plush', 'suede'] },
  { id: 'clear', label: 'Clear PVC / TPU', keywords: ['clear', 'transparent', 'pvc', 'tpu', 'window'] },
];

const BRANDING_OPTIONS = [
  { id: 'any', label: 'Any Branding', keywords: [] },
  { id: 'debossing', label: 'Blind Debossing', keywords: ['deboss', 'emboss'] },
  { id: 'foil', label: 'Foil Stamping', keywords: ['foil', 'stamp', 'metallic'] },
  { id: 'print', label: 'Screen Printing', keywords: ['print', 'screen', 'transfer'] },
  { id: 'plaque', label: 'Woven / Metal Plaque', keywords: ['plaque', 'woven label', 'metal', 'badge', 'hardware'] },
  { id: 'minimal', label: 'Unbranded / Minimal', keywords: ['unbranded', 'minimal', 'plain', 'clean'] },
];

function getHaystack(product) {
  return [
    product.workingName,
    product.name,
    product.silhouetteFamily,
    product.silhouette,
    product.shortDescription,
    product.description,
    product.visualObservation,
    ...(product.observedAppearance || []),
    ...(product.brandingOptions || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function scoreProduct(product, usageId, materialId, brandingId) {
  const usage = USAGE_OPTIONS.find((u) => u.id === usageId);
  const material = MATERIAL_OPTIONS.find((m) => m.id === materialId);
  const branding = BRANDING_OPTIONS.find((b) => b.id === brandingId);

  const haystack = getHaystack(product);
  const appearanceText = (product.observedAppearance || []).join(' ').toLowerCase();
  const brandingText = (product.brandingOptions || []).join(' ').toLowerCase();

  let score = 0;
  const reasons = [];

  if (usage) {
    const matchedUsage = usage.keywords.filter((kw) => haystack.includes(kw));
    if (matchedUsage.length > 0) {
      score += matchedUsage.length * 3;
      reasons.push(`${product.silhouetteFamily || 'Structured'} silhouette suited for ${usage.label.toLowerCase()}`);
    }
  }

  if (material && material.id !== 'any') {
    const hitAppearance = material.keywords.some((kw) => appearanceText.includes(kw));
    const hitBody = material.keywords.some((kw) => haystack.includes(kw));
    if (hitAppearance) {
      score += 6;
      reasons.push(`Features ${material.label.toLowerCase()} appearance`);
    } else if (hitBody) {
      score += 4;
      reasons.push(`Compatible with ${material.label.toLowerCase()} finishing`);
    }
  }

  if (branding && branding.id !== 'any') {
    const exactBranding = (product.brandingOptions || []).find((opt) =>
      branding.keywords.some((kw) => opt.toLowerCase().includes(kw))
    );
    if (exactBranding) {
      score += 5;
      reasons.push(`Supports ${exactBranding}`);
    } else if (branding.keywords.some((kw) => brandingText.includes(kw) || haystack.includes(kw))) {
      score += 2;
      reasons.push(`Suitable for ${branding.label.toLowerCase()}`);
    }
  }

  if (reasons.length === 0) {
    reasons.push(`${product.silhouetteFamily || 'Catalogue'} prototype available for custom sizing & branding`);
  }

  return {
    product,
    score,
    reasons: reasons.slice(0, 2),
  };
}

/**
 * Deterministic Product Discovery Assistant
 * Uses only existing ARMANO catalogue metadata — zero AI APIs, zero backend changes.
 */
export function ProductDiscoveryAssistant({ products = [] }) {
  const [isOpen, setIsOpen] = useState(true);
  const [usageId, setUsageId] = useState('skincare');
  const [materialId, setMaterialId] = useState('any');
  const [brandingId, setBrandingId] = useState('any');

  const recommendations = useMemo(() => {
    if (!products.length) return [];
    const ranked = products
      .map((p) => scoreProduct(p, usageId, materialId, brandingId))
      .sort((a, b) => b.score - a.score || a.product.sku.localeCompare(b.product.sku));
    return ranked.slice(0, 3);
  }, [products, usageId, materialId, brandingId]);

  const handleReset = () => {
    setUsageId('skincare');
    setMaterialId('any');
    setBrandingId('any');
  };

  return (
    <section
      aria-label="Product Discovery Assistant"
      className="bg-white rounded-2xl border border-[#E8DED0] shadow-[0_6px_28px_-10px_rgba(16,53,44,0.08)] overflow-hidden"
    >
      {/* Header Bar */}
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-expanded={isOpen}
        className="w-full px-5 sm:px-7 py-4 sm:py-5 flex items-center justify-between gap-4 text-left bg-[#FBF9F5] hover:bg-[#F7F4EF] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#10352C] text-[#C5A059] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C6F34] block font-semibold">
              Guided Catalogue Matcher
            </span>
            <h2 className="text-lg sm:text-xl font-serif text-[#10352C] font-normal truncate">
              Product Discovery Assistant
            </h2>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[#C5A059] shrink-0 transition-transform duration-300 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div className="p-5 sm:p-7 space-y-6 border-t border-[#E8DED0]">
          {/* 3 Guided Questions */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Q1: Bag Usage */}
            <fieldset className="space-y-2.5">
              <legend className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#10352C] font-semibold">
                1. Bag Usage
              </legend>
              <div className="flex flex-wrap gap-2">
                {USAGE_OPTIONS.map((opt) => {
                  const active = usageId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setUsageId(opt.id)}
                      aria-pressed={active}
                      className={`px-3 py-1.5 rounded-full text-xs border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-[#10352C] text-[#F7F4EF] border-[#10352C] font-medium shadow-2xs'
                          : 'bg-[#FAF8F5] text-[#4A4D53] border-[#E2D7C7] hover:border-[#C5A059]'
                      }`}
                    >
                      {active && <Check className="w-3 h-3 text-[#C5A059]" aria-hidden="true" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Q2: Material Preference */}
            <fieldset className="space-y-2.5">
              <legend className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#10352C] font-semibold">
                2. Material Preference
              </legend>
              <div className="flex flex-wrap gap-2">
                {MATERIAL_OPTIONS.map((opt) => {
                  const active = materialId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMaterialId(opt.id)}
                      aria-pressed={active}
                      className={`px-3 py-1.5 rounded-full text-xs border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-[#10352C] text-[#F7F4EF] border-[#10352C] font-medium shadow-2xs'
                          : 'bg-[#FAF8F5] text-[#4A4D53] border-[#E2D7C7] hover:border-[#C5A059]'
                      }`}
                    >
                      {active && <Check className="w-3 h-3 text-[#C5A059]" aria-hidden="true" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Q3: Branding Needs */}
            <fieldset className="space-y-2.5">
              <legend className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#10352C] font-semibold">
                3. Branding Needs
              </legend>
              <div className="flex flex-wrap gap-2">
                {BRANDING_OPTIONS.map((opt) => {
                  const active = brandingId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBrandingId(opt.id)}
                      aria-pressed={active}
                      className={`px-3 py-1.5 rounded-full text-xs border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-[#10352C] text-[#F7F4EF] border-[#10352C] font-medium shadow-2xs'
                          : 'bg-[#FAF8F5] text-[#4A4D53] border-[#E2D7C7] hover:border-[#C5A059]'
                      }`}
                    >
                      {active && <Check className="w-3 h-3 text-[#C5A059]" aria-hidden="true" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          {/* Recommendations Header */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#E8DED0]/80">
            <span className="text-xs font-mono uppercase tracking-wider text-[#5A5D64]">
              Top {recommendations.length} Recommended Catalogue Matches
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#8C6F34] hover:text-[#10352C] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          {/* Top 3 Product Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recommendations.map(({ product, reasons }) => {
              const displayName = product.workingName || product.name || product.title;
              const rfqHref = `/contact?sku=${product.sku}&product=${encodeURIComponent(displayName)}#rfq`;
              return (
                <article
                  key={product.sku}
                  className="flex flex-col rounded-xl bg-[#FBF9F5] border border-[#E8DED0] hover:border-[#C5A059]/70 overflow-hidden transition-all duration-300"
                >
                  <div className="relative w-full aspect-[4/3] bg-white border-b border-[#E8DED0]/70">
                    <Image
                      src={product.heroImage}
                      alt={`${displayName} (${product.sku})`}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-contain p-3"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-xs bg-[#10352C] text-[#F7F4EF] text-[10px] font-mono tracking-widest font-semibold">
                      {product.sku}
                    </span>
                  </div>

                  <div className="p-4 flex flex-col flex-1 gap-3">
                    <div className="space-y-1.5">
                      <h3 className="text-base font-serif text-[#10352C] leading-snug">
                        {displayName}
                      </h3>
                      <ul className="space-y-1 text-[11.5px] text-[#5A5D64] leading-snug">
                        {reasons.map((reason) => (
                          <li key={reason} className="flex items-start gap-1.5">
                            <span className="w-1 h-1 rounded-full bg-[#C5A059] shrink-0 mt-1.5" aria-hidden="true" />
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-auto pt-3 border-t border-[#E8DED0]/70 flex items-center gap-2">
                      <Link
                        href={rfqHref}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-[#10352C] hover:bg-[#164E3D] text-[#F7F4EF] text-xs font-medium transition-colors"
                      >
                        <span>Request Quote</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
                      </Link>
                      <Link
                        href={`/products/${product.slug}`}
                        className="px-3 py-2 rounded-sm border border-[#E2D7C7] hover:border-[#10352C] bg-white text-[#10352C] text-xs font-mono transition-colors"
                      >
                        View
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
