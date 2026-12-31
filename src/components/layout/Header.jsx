'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Menu, ChevronDown } from 'lucide-react';
import { StickyNav } from '@/components/navigation/StickyNav';
import { MegaMenu } from '@/components/navigation/MegaMenu';
import { MobileDrawer } from '@/components/navigation/MobileDrawer';
import { Button } from '@/components/ui/Button';
import { MagneticButton } from '@/components/ui/MicroInteractions';

/**
 * ARMANO — Primary B2B Navigation Header
 * Links: Manufacturing, Catalogue, Materials & Customisation, Our Factory, Contact, Request a Quote CTA
 */
export function Header() {
  const [isMegaMenuOpen, setIsMegaMenuOpen] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [menuOriginX, setMenuOriginX] = useState(null);
  const triggerRef = useRef(null);

  const openMegaMenu = useCallback(() => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setMenuOriginX(Math.round(rect.left + rect.width / 2));
    }
    setIsMegaMenuOpen(true);
  }, []);

  useEffect(() => {
    if (!isMegaMenuOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setIsMegaMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isMegaMenuOpen]);

  return (
    <>
      <StickyNav>
        <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
          {/* Brand Logo (Transparent Gold PNG) */}
          <Link
            href="/"
            aria-label="ARMANO — Home"
            className="group flex flex-col items-start focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-sm py-1 shrink-0"
          >
            <div className="relative h-8 sm:h-9 aspect-[445/130] transition-transform duration-300 group-hover:scale-[1.02]">
              <Image
                src="/images/brand/armano-logo.png"
                alt="ARMANO"
                fill
                priority
                sizes="130px"
                className="object-contain object-left drop-shadow-[0_1px_1px_rgba(16,53,44,0.28)]"
              />
            </div>
            <span className="text-[8px] sm:text-[8.5px] tracking-[0.22em] uppercase text-[#8C6F34] font-sans font-semibold whitespace-nowrap -mt-0.5 pl-0.5">
              From Concept to Collection
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-6 xl:space-x-7" aria-label="Primary Navigation">
            <button
              ref={triggerRef}
              type="button"
              onMouseEnter={openMegaMenu}
              onClick={() => (isMegaMenuOpen ? setIsMegaMenuOpen(false) : openMegaMenu())}
              className="text-xs tracking-wider uppercase text-[#121316] hover:text-[#0A261D] flex items-center gap-1.5 transition-colors font-medium py-2 focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-sm cursor-pointer"
              aria-expanded={isMegaMenuOpen}
            >
              <span>Manufacturing</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isMegaMenuOpen ? 'rotate-180 text-[#C5A059]' : 'text-[#5A5D64]'
                }`}
              />
            </button>

            <Link
              href="/products"
              className="text-xs tracking-wider uppercase text-[#121316] hover:text-[#0A261D] transition-colors font-medium py-2 focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-sm"
            >
              Catalogue
            </Link>

            <Link
              href="/#materials"
              className="text-xs tracking-wider uppercase text-[#121316] hover:text-[#0A261D] transition-colors font-medium py-2 focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-sm whitespace-nowrap"
            >
              Materials &amp; Customisation
            </Link>

            <Link
              href="/about"
              className="text-xs tracking-wider uppercase text-[#121316] hover:text-[#0A261D] transition-colors font-medium py-2 focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-sm whitespace-nowrap"
            >
              Our Factory
            </Link>

            <Link
              href="/contact"
              className="text-xs tracking-wider uppercase text-[#121316] hover:text-[#0A261D] transition-colors font-medium py-2 focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-sm"
            >
              Contact
            </Link>
          </nav>

          {/* Right Header Action */}
          <div className="hidden lg:flex items-center shrink-0">
            <MagneticButton>
              <Button href="/contact#rfq" variant="primary" size="sm">
                Request a Quote
              </Button>
            </MagneticButton>
          </div>

          {/* Mobile Menu Toggle Button (44x44 minimum touch target) */}
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            aria-label="Open Navigation Menu"
            aria-expanded={isMobileDrawerOpen}
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-[#0A261D] hover:text-[#164E3D] rounded-sm hover:bg-[#E8D5B5]/40 focus-visible:ring-2 focus-visible:ring-[#C5A059] transition-colors"
          >
            <Menu className="w-6 h-6" aria-hidden="true" />
          </button>
        </header>

        {/* Desktop Mega Menu Dropdown */}
        <MegaMenu
          isOpen={isMegaMenuOpen}
          onClose={() => setIsMegaMenuOpen(false)}
          originX={menuOriginX}
        />
      </StickyNav>

      {/* Accessible Mobile Drawer */}
      <MobileDrawer isOpen={isMobileDrawerOpen} onClose={() => setIsMobileDrawerOpen(false)} />
    </>
  );
}
