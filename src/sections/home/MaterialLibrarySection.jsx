'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Info } from 'lucide-react';

const MATERIAL_CATEGORIES = [
  {
    id: 'pu-leather',
    name: 'PU & Leather-Look Finishes',
    summary: 'Structured matte, pebble-grain, and smooth vegan leatherette exteriors suited for cosmetic pouches and vanity silhouettes.',
    examples: ['Smooth Matte Leatherette', 'Pebble-Grain Vegan Leather', 'Saffiano-Style Textured Finish'],
    note: 'Representative examples — exact GSM, backing, and polymer composition confirmed during physical sampling.',
  },
  {
    id: 'woven-fabrics',
    name: 'Woven Fabrics & Canvas',
    summary: 'Heavyweight cotton canvas, ribbed cord weaves, and structured textile blends for daily pouches and carry-all totes.',
    examples: ['Heavyweight Cotton Canvas', 'Chevron & Ribbed Cord Weave', 'Linen-Look Blended Textile'],
    note: 'Representative examples — fabric weight and weave density verified on swatch approval.',
  },
  {
    id: 'quilted-finishes',
    name: 'Quilted & Lofted Finishes',
    summary: 'Grid-quilted and vertical channel-stitched padded constructions offering tactile volume and cosmetic protection.',
    examples: ['5×4 Grid Quilted Puffer', 'Vertical Channel-Quilted Loft', 'Diamond-Stitched Velvet'],
    note: 'Representative examples — foam/wadding loft and stitch pitch graded to client tech-pack.',
  },
  {
    id: 'zippers-hardware',
    name: 'Zippers & Metallic Hardware',
    summary: 'Nylon coil, metallic tooth, and dual-slider closures paired with custom-finished puller tabs and D-rings.',
    examples: ['Champagne Gold Coil & Puller', 'Brushed Nickel Metal Zipper', 'Dyed-to-Match Nylon Coil'],
    note: 'Representative examples — hardware plating and puller tooling confirmed prior to production.',
  },
  {
    id: 'printing-branding',
    name: 'Printing & Branding',
    summary: 'Custom brand application methods tailored to the selected exterior substrate and artwork placement.',
    examples: ['Blind & Foil Debossing', 'Screen & Transfer Printing', 'Woven Labels & Metal Plaques'],
    note: 'Representative examples — artwork tolerances and placement confirmed via pre-production sample.',
  },
  {
    id: 'colour-combinations',
    name: 'Colour Combinations',
    summary: 'Monochrome palettes, two-tone contrast bases, and Pantone-matched trims for seasonal brand programmes.',
    examples: ['Warm Ivory & Champagne', 'Deep Forest Green & Gold', 'Two-Tone Contrast Base'],
    note: 'Representative examples — dye-lot shades confirmed against physical swatch cards.',
  },
];

/**
 * Interactive Material & Finish Library (Phase 2)
 * Clearly labelled as representative workshop examples subject to physical sampling confirmation.
 */
export function MaterialLibrarySection() {
  const [activeId, setActiveId] = useState(MATERIAL_CATEGORIES[0].id);
  const activeCategory = MATERIAL_CATEGORIES.find((c) => c.id === activeId) || MATERIAL_CATEGORIES[0];

  return (
    <section
      id="materials"
      className="py-16 sm:py-24 bg-[#F3EFE6] text-[#121316] border-b border-[#E8D5B5]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl space-y-2.5">
            <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#8C6F34] block font-semibold">
              Materials &amp; Customisation
            </span>
            <h2 className="text-3xl sm:text-4xl font-serif text-[#0A261D] font-normal tracking-tight">
              Material &amp; Finish Library
            </h2>
            <p className="text-sm sm:text-base text-[#4A4D53] leading-relaxed">
              Explore material families, hardware closures, and branding methods available for custom manufacturing programmes.
            </p>
          </div>
          <Link
            href="/contact#rfq"
            className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#0A261D] hover:text-[#8C6F34] border-b border-[#0A261D]/30 pb-1 self-start md:self-end font-semibold"
          >
            <span>Request Physical Swatches</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#C5A059]" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Category Selector Tabs */}
          <div
            role="tablist"
            aria-label="Material and Finish Categories"
            className="lg:col-span-5 flex flex-col gap-2"
          >
            {MATERIAL_CATEGORIES.map((cat) => {
              const isSelected = cat.id === activeId;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveId(cat.id)}
                  className={`w-full text-left px-4 py-3.5 rounded-sm border transition-all flex items-center justify-between min-h-[48px] cursor-pointer ${
                    isSelected
                      ? 'bg-[#0A261D] text-[#FBF9F5] border-[#0A261D] shadow-sm'
                      : 'bg-white text-[#121316] border-[#E8D5B5] hover:border-[#C5A059]'
                  }`}
                >
                  <span className="text-sm font-medium">{cat.name}</span>
                  <ArrowRight
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-[#C5A059]' : 'text-[#5A5D64]'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {/* Active Material Specification Panel */}
          <div
            role="tabpanel"
            aria-label={activeCategory.name}
            className="lg:col-span-7 bg-white border border-[#E8D5B5] rounded-sm p-6 sm:p-8 shadow-sm space-y-6"
          >
            <div className="space-y-2 border-b border-[#E8D5B5]/70 pb-4">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#8C6F34] block">
                Representative Examples • Subject to Confirmation
              </span>
              <h3 className="text-2xl font-serif text-[#0A261D] font-normal">
                {activeCategory.name}
              </h3>
              <p className="text-sm text-[#4A4D53] leading-relaxed">
                {activeCategory.summary}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-mono uppercase tracking-wider text-[#5A5D64] mb-3">
                Available Finish Directions
              </h4>
              <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {activeCategory.examples.map((item) => (
                  <li
                    key={item}
                    className="p-3.5 rounded-sm bg-[#FBF9F5] border border-[#E8D5B5]/80 text-xs font-medium text-[#0A261D]"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-sm bg-[#F3EFE6]/70 border border-[#C5A059]/30 flex items-start gap-2.5 text-xs text-[#4A4D53]">
              <Info className="w-4 h-4 text-[#8C6F34] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{activeCategory.note}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
