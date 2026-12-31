import Link from 'next/link';
import { categories } from '@/data/categories';
import { ArrowRight } from 'lucide-react';

/**
 * Desktop Category MegaMenu Dropdown Flyout
 * Smooth animated reveal with subtle top-accent gold hover lines and staggered cards.
 */
export function MegaMenu({ isOpen, onClose, originX = null }) {
  return (
    <>
      {/* Soft Backdrop Scrim */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`hidden lg:block fixed inset-0 top-[6.75rem] bg-[#0A261D]/15 backdrop-blur-[1px] z-30 transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Animated Origin-Aware Dropdown Flyout */}
      <div
        onMouseLeave={onClose}
        aria-hidden={!isOpen}
        style={{
          transformOrigin: originX !== null ? `${originX}px top` : 'center top',
        }}
        className={`absolute top-full left-0 w-full bg-[#FBF9F5] border-b border-[#E8DED0] shadow-[0_24px_60px_-20px_rgba(16,53,44,0.22)] py-8 lg:py-9 z-40 text-[#242424] transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          isOpen
            ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
            : 'opacity-0 -translate-y-2 scale-[0.975] pointer-events-none'
        }`}
      >
        {/* Subtle Champagne-Gold Top Hairline */}
        <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#C5A059]/60 to-transparent" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between pb-5 border-b border-[#E8DED0] mb-6">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#C5A059] font-semibold">
                B2B Manufacturing Divisions
              </span>
              <h3 className="text-2xl font-serif text-[#10352C] mt-1 font-normal tracking-tight">
                Direct Factory Production Lines
              </h3>
            </div>
            <Link
              href="/products"
              tabIndex={isOpen ? 0 : -1}
              onClick={onClose}
              className="group/all inline-flex items-center gap-2 text-[11px] font-mono tracking-wider uppercase text-[#10352C] hover:text-[#C5A059] transition-colors font-semibold pb-1 border-b border-[#10352C]/25 hover:border-[#C5A059]"
            >
              <span>View All SKUs (AR-001 – AR-013)</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#C5A059] transition-transform duration-200 group-hover/all:translate-x-1" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            {categories.map((cat, idx) => (
              <Link
                key={cat.id}
                href={`/${cat.slug}`}
                tabIndex={isOpen ? 0 : -1}
                onClick={onClose}
                style={{ transitionDelay: isOpen ? `${idx * 45}ms` : '0ms' }}
                className={`group relative overflow-hidden p-5 rounded-lg bg-white border border-[#E8DED0] hover:border-[#C5A059]/70 shadow-[0_2px_10px_-4px_rgba(16,53,44,0.06)] hover:shadow-[0_16px_36px_-12px_rgba(16,53,44,0.18)] hover:-translate-y-1 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex flex-col justify-between ${
                  isOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2.5'
                }`}
              >
                {/* Animated Gold Accent Bar on Hover */}
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-0 right-0 h-[2px] bg-[#C5A059] scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300 ease-out"
                />

                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[10px] font-mono uppercase text-[#8C6F34] tracking-[0.14em] px-2 py-0.5 rounded-full bg-[#F7F4EF] border border-[#E8DED0] font-semibold">
                      {cat.skus.length > 0 ? `${cat.skus.length} Verified SKUs` : 'Bespoke OEM'}
                    </span>
                    <span className="text-[11px] font-mono text-[#C5A059]/80 font-medium">
                      0{idx + 1}
                    </span>
                  </div>
                  <h4 className="text-[17px] font-serif text-[#10352C] group-hover:text-[#164E3D] transition-colors mb-2 leading-snug font-normal">
                    {cat.title}
                  </h4>
                  <p className="text-xs text-[#6B6E75] leading-relaxed line-clamp-3">
                    {cat.description}
                  </p>
                </div>

                <div className="mt-5 pt-3.5 border-t border-[#E8DED0]/80 flex items-center justify-between text-xs text-[#10352C]">
                  <span className="font-sans font-medium group-hover:text-[#164E3D] transition-colors">
                    Explore Division
                  </span>
                  <span className="w-7 h-7 rounded-full bg-[#F7F4EF] border border-[#E8DED0] group-hover:bg-[#10352C] group-hover:border-[#10352C] flex items-center justify-center transition-all duration-300">
                    <ArrowRight className="w-3.5 h-3.5 text-[#C5A059] group-hover:text-[#F7F4EF] group-hover:translate-x-0.5 transition-all duration-200" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
