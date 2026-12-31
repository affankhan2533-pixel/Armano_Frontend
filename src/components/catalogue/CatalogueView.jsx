'use client';

import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { 
  Search, 
  X, 
  ArrowRight, 
  Sparkles, 
  Grid3X3, 
  LayoutGrid, 
  ChevronDown, 
  ChevronLeft, 
  ChevronRight, 
  RotateCcw,
  SlidersHorizontal,
  Check
} from 'lucide-react';
import {
  VelocityTiltCard,
  LiquidHeartButton,
} from '@/components/ui/MicroInteractions';

const FAVOURITES_STORAGE_KEY = 'armano_favourites_v1';

const SORT_OPTIONS = [
  { value: 'sku-asc', label: 'SKU (AR-001 – AR-013)', hint: 'Default' },
  { value: 'sku-desc', label: 'SKU (AR-013 – AR-001)', hint: 'Reverse' },
  { value: 'title-asc', label: 'Product Name (A – Z)', hint: 'Alpha' },
  { value: 'silhouette', label: 'Silhouette Family', hint: 'Grouped' },
];

const SILHOUETTE_TABS = [
  { id: 'all', label: 'All Verified Pouches', count: 13 },
  { id: 'Boxy & Rectangular', label: 'Boxy & Rectangular', count: 3 },
  { id: 'Contrast Base', label: 'Two-Tone Contrast Base', count: 1 },
  { id: 'Dome & Curved', label: 'Dome & Curved', count: 1 },
  { id: 'Barrel & Cylinder', label: 'Barrel & Cylinder', count: 1 },
  { id: 'Quilted Puffer', label: 'Quilted Puffer', count: 1 },
  { id: 'Multi-Chamber', label: 'Multi-Chamber', count: 1 },
  { id: 'Structured Train Case', label: 'Train Case Box', count: 1 },
  { id: 'Wristlet Clutch', label: 'Wristlet Clutch', count: 1 },
  { id: 'Clear Window', label: 'Clear PVC Window', count: 1 },
  { id: 'Sculptural Novelty', label: 'Novelty & Debossed', count: 1 },
];

export function CatalogueView({ initialProducts = [] }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSilhouette, setActiveSilhouette] = useState('all');
  const [sortBy, setSortBy] = useState('sku-asc');
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [gridColumns, setGridColumns] = useState('3'); // '2' or '3'
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [favourites, setFavourites] = useState([]);
  const [glideStyle, setGlideStyle] = useState({ left: 0, width: 0, ready: false });

  const sortMenuRef = useRef(null);
  const searchInputRef = useRef(null);
  const tabRefs = useRef({});
  const transitionTimerRef = useRef(null);

  // Hydrate saved favourites from localStorage after mount
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(FAVOURITES_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setFavourites(parsed);
        }
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const toggleFavourite = useCallback((sku) => {
    setFavourites((prev) => {
      const next = prev.includes(sku) ? prev.filter((id) => id !== sku) : [...prev, sku];
      try {
        window.localStorage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const triggerSkeletonHandoff = useCallback(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    setIsTransitioning(true);
    transitionTimerRef.current = window.setTimeout(() => {
      setIsTransitioning(false);
    }, 170);
  }, []);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    };
  }, []);

  // Measure sliding active tab pill indicator (#3 Tab pill glide) with ResizeObserver
  useEffect(() => {
    const updateGlide = () => {
      const activeEl = tabRefs.current[activeSilhouette];
      if (!activeEl) return;
      setGlideStyle({
        left: activeEl.offsetLeft,
        width: activeEl.offsetWidth,
        ready: true,
      });
    };
    const raf = requestAnimationFrame(updateGlide);
    window.addEventListener('resize', updateGlide);

    let ro = null;
    if (typeof ResizeObserver !== 'undefined' && pillsContainerRef.current) {
      ro = new ResizeObserver(updateGlide);
      ro.observe(pillsContainerRef.current);
    }

    // Keep the active tab scrolled smoothly into view on mobile/narrow viewports
    const activeEl = tabRefs.current[activeSilhouette];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      const reduceMotion =
        typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      activeEl.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateGlide);
      if (ro) ro.disconnect();
    };
  }, [activeSilhouette]);

  useEffect(() => {
    if (!isSortOpen) return;
    const onPointerDown = (e) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) {
        setIsSortOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsSortOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isSortOpen]);

  const activeSortOption = SORT_OPTIONS.find((opt) => opt.value === sortBy) || SORT_OPTIONS[0];

  // Ref & State for smooth horizontal scroll navigation
  const pillsContainerRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Check scroll boundary state
  const checkScroll = useCallback(() => {
    const el = pillsContainerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 6);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 6);
  }, []);

  useEffect(() => {
    const el = pillsContainerRef.current;
    if (!el) return;

    checkScroll();
    window.addEventListener('resize', checkScroll);
    el.addEventListener('scroll', checkScroll, { passive: true });

    // Enable horizontal scroll on mouse wheel over pills
    const handleWheel = (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      window.removeEventListener('resize', checkScroll);
      el.removeEventListener('scroll', checkScroll);
      el.removeEventListener('wheel', handleWheel);
    };
  }, [checkScroll]);

  const scrollPills = (direction) => {
    const el = pillsContainerRef.current;
    if (!el) return;
    const scrollAmount = direction === 'left' ? -260 : 260;
    el.scrollBy({ left: scrollAmount, behavior: 'smooth' });
  };

  // Filter and sort products
  const filteredProducts = useMemo(() => {
    return initialProducts
      .filter((item) => {
        // Silhouette family filter
        if (activeSilhouette !== 'all' && item.silhouetteFamily !== activeSilhouette) {
          return false;
        }

        // Search query filter (matches SKU, Title, Silhouette, Finishes, or Branding)
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchesSku = item.sku.toLowerCase().includes(q);
          const matchesTitle = (item.workingName || item.name || item.title).toLowerCase().includes(q);
          const matchesSilhouette = item.silhouetteFamily?.toLowerCase().includes(q) || item.silhouette?.toLowerCase().includes(q);
          const matchesFinishes = (item.observedAppearance || item.observedFinishes || []).some((f) => f.toLowerCase().includes(q));
          const matchesBranding = item.brandingOptions?.some((b) => b.toLowerCase().includes(q));

          return matchesSku || matchesTitle || matchesSilhouette || matchesFinishes || matchesBranding;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'sku-asc') {
          return a.sku.localeCompare(b.sku);
        }
        if (sortBy === 'sku-desc') {
          return b.sku.localeCompare(a.sku);
        }
        if (sortBy === 'title-asc') {
          const nameA = a.workingName || a.name || a.title;
          const nameB = b.workingName || b.name || b.title;
          return nameA.localeCompare(nameB);
        }
        if (sortBy === 'silhouette') {
          return (a.silhouetteFamily || '').localeCompare(b.silhouetteFamily || '');
        }
        return 0;
      });
  }, [initialProducts, activeSilhouette, searchQuery, sortBy]);

  const resetFilters = () => {
    setSearchQuery('');
    setActiveSilhouette('all');
    setSortBy('sku-asc');
    triggerSkeletonHandoff();
    if (pillsContainerRef.current) {
      pillsContainerRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  };

  const handleTabKeyDown = (e, idx) => {
    const total = SILHOUETTE_TABS.length;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % total;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + total) % total;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = total - 1;
    if (nextIdx === -1) return;

    e.preventDefault();
    const nextTab = SILHOUETTE_TABS[nextIdx];
    setActiveSilhouette(nextTab.id);
    triggerSkeletonHandoff();
    tabRefs.current[nextTab.id]?.focus();
  };

  const activeTabMeta = SILHOUETTE_TABS.find((t) => t.id === activeSilhouette);

  return (
    <div className="space-y-10">
      {/* Editorial Luxury Filter & Search Suite */}
      <section 
        aria-label="Catalogue controls" 
        className="bg-white/95 backdrop-blur-md rounded-2xl border border-[#E8DED0] shadow-[0_4px_24px_-4px_rgba(16,53,44,0.04)] p-4 sm:p-6 space-y-4 sm:space-y-5 transition-all"
      >
        {/* Row 1: Search Bar + Sort Dropdown + View Toggle */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 sm:gap-4">
          {/* 1. Search Expand Input */}
          <div
            className={`relative w-full lg:flex-1 transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              isSearchFocused || searchQuery.trim() ? 'lg:max-w-[700px]' : 'lg:max-w-[440px]'
            }`}
          >
            <Search
              className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none transition-all duration-200 motion-reduce:transition-none ${
                isSearchFocused || searchQuery.trim()
                  ? 'text-[#10352C] scale-110'
                  : 'text-[#C5A059] scale-100'
              }`}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  if (searchQuery) setSearchQuery('');
                  searchInputRef.current?.blur();
                }
              }}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search SKU (e.g. AR-009) or silhouette..."
              className={`w-full h-11 pl-11 pr-10 sm:pr-24 rounded-full border text-sm text-[#10352C] placeholder:text-[#8E8B82] focus:outline-none transition-all duration-300 motion-reduce:transition-none font-sans ${
                isSearchFocused || searchQuery.trim()
                  ? 'bg-white border-[#C5A059] shadow-[0_8px_24px_-8px_rgba(16,53,44,0.2)] ring-2 ring-[#C5A059]/25'
                  : 'bg-[#FAF8F5] border-[#E2D7C7]'
              }`}
              aria-label="Search catalogue by SKU or attribute"
            />
            {/* Search metadata badge & clear button */}
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="w-6 h-6 rounded-full bg-[#E8DED0]/60 hover:bg-[#10352C] text-[#5A5D64] hover:text-[#F7F4EF] flex items-center justify-center transition-colors"
                  aria-label="Clear search query"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <span className="hidden sm:inline-block text-[10px] font-mono uppercase tracking-widest text-[#A8A49C] px-2 py-0.5 rounded-full bg-white/70 border border-[#E8DED0]/60 pointer-events-none">
                  Live
                </span>
              )}
            </div>
          </div>

          {/* Controls Cluster: Sort + Density Toggle */}
          <div className="flex items-center justify-between lg:justify-end gap-2.5 sm:gap-3 shrink-0">
            {/* Custom Animated Luxury Sort Dropdown */}
            <div ref={sortMenuRef} className="relative flex items-center flex-1 min-w-0 sm:flex-initial">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#737373] hidden sm:inline mr-2 whitespace-nowrap">
                Sort:
              </span>
              <div className="relative w-full min-w-0 sm:w-auto">
                <button
                  type="button"
                  onClick={() => setIsSortOpen((open) => !open)}
                  aria-haspopup="listbox"
                  aria-expanded={isSortOpen}
                  aria-label="Sort products by SKU or name"
                  className={`w-full sm:w-auto min-w-0 sm:min-w-[218px] h-11 pl-3.5 sm:pl-4 pr-3 sm:pr-3.5 rounded-full border text-[11px] sm:text-xs font-mono uppercase tracking-wider flex items-center justify-between gap-2 sm:gap-2.5 cursor-pointer transition-all duration-200 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]/40 ${
                    isSortOpen
                      ? 'bg-white border-[#C5A059] text-[#10352C] shadow-[0_6px_18px_-6px_rgba(16,53,44,0.16)]'
                      : 'bg-[#FAF8F5] hover:bg-white border-[#E2D7C7] hover:border-[#C5A059] text-[#10352C]'
                  }`}
                >
                  <span className="truncate">{activeSortOption.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#C5A059] shrink-0 transition-transform duration-300 ease-out ${
                      isSortOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* Animated Dropdown Panel */}
                <div
                  role="listbox"
                  aria-label="Sort options"
                  aria-hidden={!isSortOpen}
                  className={`absolute left-0 mt-2 w-[min(calc(100vw-4rem),284px)] sm:w-auto sm:min-w-[284px] rounded-2xl bg-white border border-[#E8DED0] shadow-[0_18px_42px_-12px_rgba(16,53,44,0.22)] p-1.5 z-50 origin-top-left sm:origin-top transition-all duration-200 ease-out ${
                    isSortOpen
                      ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
                      : 'opacity-0 -translate-y-2 scale-[0.97] pointer-events-none'
                  }`}
                >
                  {SORT_OPTIONS.map((opt) => {
                    const isActive = opt.value === sortBy;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        tabIndex={isSortOpen ? 0 : -1}
                        aria-selected={isActive}
                        onClick={() => {
                          if (opt.value !== sortBy) {
                            setSortBy(opt.value);
                            triggerSkeletonHandoff();
                          }
                          setIsSortOpen(false);
                        }}
                        className={`w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-all duration-150 cursor-pointer ${
                          isActive
                            ? 'bg-[#10352C] text-[#F7F4EF] shadow-xs'
                            : 'text-[#10352C] hover:bg-[#F7F4EF]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                              isActive ? 'bg-[#C5A059]' : 'bg-[#D6C7B2]'
                            }`}
                          />
                          <span className="text-[11px] font-mono uppercase tracking-wider truncate font-medium">
                            {opt.label}
                          </span>
                        </div>
                        {isActive ? (
                          <Check className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
                        ) : (
                          <span className="text-[9px] font-mono uppercase tracking-widest text-[#8E8B82] shrink-0">
                            {opt.hint}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Grid Density Toggle (2 vs 3 columns) */}
            <div 
              className="inline-flex items-center h-11 p-1 rounded-full bg-[#FAF8F5] border border-[#E2D7C7] shadow-2xs shrink-0"
              role="group"
              aria-label="Grid layout density"
            >
              <button
                type="button"
                onClick={() => setGridColumns('2')}
                className={`h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-mono transition-all cursor-pointer ${
                  gridColumns === '2' 
                    ? 'bg-[#10352C] text-[#F7F4EF] shadow-xs' 
                    : 'text-[#737373] hover:text-[#10352C]'
                }`}
                title="Spacious 2-column editorial view"
                aria-label="2 Columns View"
                aria-pressed={gridColumns === '2'}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden xl:inline text-[11px] uppercase tracking-wider">Editorial</span>
              </button>
              <button
                type="button"
                onClick={() => setGridColumns('3')}
                className={`h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-mono transition-all cursor-pointer ${
                  gridColumns === '3' 
                    ? 'bg-[#10352C] text-[#F7F4EF] shadow-xs' 
                    : 'text-[#737373] hover:text-[#10352C]'
                }`}
                title="Compact 3-column catalogue view"
                aria-label="3 Columns View"
                aria-pressed={gridColumns === '3'}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
                <span className="hidden xl:inline text-[11px] uppercase tracking-wider">Grid</span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Silhouette Category Carousel with Elegant Scroll Navigation */}
        <div className="relative group/carousel">
          {/* Scroll Left Chevron Button */}
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollPills('left')}
              className="absolute -left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/95 border border-[#E2D7C7] shadow-md flex items-center justify-center text-[#10352C] hover:bg-[#FAF8F5] hover:border-[#10352C] transition-all"
              aria-label="Scroll categories left"
              title="Previous categories"
            >
              <ChevronLeft className="w-4 h-4 text-[#C5A059]" />
            </button>
          )}

          {/* 3. Silhouette Pills Horizontal Rail with Sliding Active Indicator */}
          <div
            ref={pillsContainerRef}
            className="relative flex items-center gap-2 overflow-x-auto py-1 no-scrollbar scroll-smooth select-none"
            role="tablist"
            aria-label="Silhouette Filters"
            style={{
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
            }}
          >
            {glideStyle.ready && (
              <span
                aria-hidden="true"
                style={{
                  transform: `translate3d(${glideStyle.left}px, 0, 0)`,
                  width: `${glideStyle.width}px`,
                }}
                className="pointer-events-none absolute top-1 left-0 h-9 rounded-full bg-[#10352C] shadow-xs transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none z-0"
              />
            )}
            {SILHOUETTE_TABS.map((tab, tabIdx) => {
              const isActive = activeSilhouette === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  role="tab"
                  tabIndex={isActive ? 0 : -1}
                  aria-selected={isActive}
                  onKeyDown={(e) => handleTabKeyDown(e, tabIdx)}
                  onClick={() => {
                    if (tab.id !== activeSilhouette) {
                      setActiveSilhouette(tab.id);
                      triggerSkeletonHandoff();
                    }
                  }}
                  className={`relative z-10 h-9 px-4 rounded-full text-xs font-mono uppercase tracking-wider transition-colors duration-200 shrink-0 cursor-pointer flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] ${
                    isActive
                      ? glideStyle.ready
                        ? 'text-[#F7F4EF]'
                        : 'bg-[#10352C] text-[#F7F4EF] shadow-xs'
                      : 'bg-[#FAF8F5]/80 hover:bg-white text-[#5A5D64] hover:text-[#10352C] border border-[#E2D7C7] hover:border-[#C5A059]/60'
                  }`}
                >
                  <span className="whitespace-nowrap">{tab.label}</span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.2 rounded-full transition-colors ${
                      isActive
                        ? 'bg-[#C5A059] text-[#0A261D]'
                        : 'bg-white/80 text-[#737373] border border-[#E8DED0]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Scroll Right Chevron Button */}
          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollPills('right')}
              className="absolute -right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/95 border border-[#E2D7C7] shadow-md flex items-center justify-center text-[#10352C] hover:bg-[#FAF8F5] hover:border-[#10352C] transition-all"
              aria-label="Scroll categories right"
              title="Next categories"
            >
              <ChevronRight className="w-4 h-4 text-[#C5A059]" />
            </button>
          )}
        </div>

        {/* Row 3: Active Filter Status Strip & Live Metrics */}
        <div className="pt-3 border-t border-[#E8DED0]/70 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-2 text-[#5A5D64]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10352C] animate-pulse" />
              <span>
                Showing <strong className="text-[#10352C] font-semibold">{filteredProducts.length}</strong> of 13 verified silhouettes
              </span>
            </span>

            {/* Active Category Chip */}
            {activeSilhouette !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#10352C]/10 text-[#10352C] border border-[#10352C]/20 text-[11px]">
                <span>Category: {activeTabMeta?.label}</span>
                <button
                  type="button"
                  onClick={() => setActiveSilhouette('all')}
                  className="hover:text-[#C5A059] p-0.5"
                  aria-label="Remove category filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {/* Active Search Chip */}
            {searchQuery.trim() && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C5A059]/15 text-[#8C6F34] border border-[#C5A059]/30 text-[11px]">
                <span>Query: &ldquo;{searchQuery}&rdquo;</span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="hover:text-[#10352C] p-0.5"
                  aria-label="Remove search filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          {/* Quick Reset All Action */}
          {(searchQuery || activeSilhouette !== 'all' || sortBy !== 'sku-asc') && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-[#C5A059] hover:text-[#8C6F34] transition-colors cursor-pointer text-xs font-medium uppercase tracking-wider"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset All Filters</span>
            </button>
          )}
        </div>
      </section>

      {/* 2. Skeleton Handoff -> Product Grid or Empty State */}
      {isTransitioning ? (
        <div
          aria-hidden="true"
          className={`grid gap-6 sm:gap-8 ${
            gridColumns === '2'
              ? 'grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {(gridColumns === '2' ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5]).map((n) => (
            <div key={n} className="rounded-sm border border-[#E8DED0] bg-[#F7F4EF] overflow-hidden">
              <div className="relative w-full aspect-[4/3] skeleton-shimmer border-b border-[#E8DED0]">
                <div className="absolute top-4 left-4 h-6 w-16 rounded-sm bg-white/70" />
              </div>
              <div className="p-6 sm:p-7 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="h-3 w-24 rounded-xs skeleton-shimmer" />
                  <div className="h-3 w-16 rounded-xs skeleton-shimmer" />
                </div>
                <div className="h-6 w-3/4 rounded-xs skeleton-shimmer" />
                <div className="h-4 w-full rounded-xs skeleton-shimmer" />
                <div className="pt-3 border-t border-[#E8DED0]/60 flex items-center justify-between">
                  <div className="h-4 w-20 rounded-xs skeleton-shimmer" />
                  <div className="h-7 w-24 rounded-full skeleton-shimmer" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredProducts.length > 0 ? (
        <div
          className={`content-handoff-in grid gap-6 sm:gap-8 ${
            gridColumns === '2'
              ? 'grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {filteredProducts.map((item) => {
            const displayName = item.workingName || item.name || item.title;
            const appearanceList = item.observedAppearance || item.observedFinishes || [];
            const isFav = favourites.includes(item.sku);

            return (
              <VelocityTiltCard key={item.sku} className="h-full">
                <article
                  className="group h-full bg-[#F7F4EF] rounded-sm border border-[#E8DED0] hover:border-[#10352C]/40 luxury-card-hover flex flex-col justify-between overflow-hidden shadow-2xs transition-all duration-300"
                >
                  {/* Product Packshot Window */}
                  <div className="relative w-full aspect-[4/3] bg-[#FAF8F5] overflow-hidden border-b border-[#E8DED0]">
                    <div className="absolute top-4 left-4 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
                      <span className="text-xs font-mono px-3 py-1 rounded-sm bg-[#10352C] text-[#F7F4EF] font-medium shadow-xs">
                        {item.sku}
                      </span>
                      {item.is3DEnabled && (
                        <span className="text-xs font-mono px-2.5 py-1 rounded-sm bg-white/95 text-[#10352C] border border-[#E8DED0] flex items-center gap-1 shadow-xs">
                          <Sparkles className="w-3 h-3 text-[#C5A059]" /> 3D Prototype
                        </span>
                      )}
                    </div>

                    {/* 10. Liquid Heart Favourite Toggle */}
                    <div className="absolute top-3.5 right-3.5 z-20">
                      <LiquidHeartButton
                        sku={item.sku}
                        label={displayName}
                        isFavourite={isFav}
                        onToggle={toggleFavourite}
                      />
                    </div>

                    <Link
                      href={`/products/${item.slug}`}
                      className="relative block w-full h-full p-6"
                    >
                      <Image
                        src={item.heroImage}
                        alt={`${displayName} — ${item.sku} authentic catalogue packshot`}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-contain p-4 group-hover:scale-105 transition-transform duration-500 ease-[var(--ease-luxury)]"
                      />
                    </Link>
                  </div>

                {/* Product Details & Actions */}
                <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#737373]">
                      <span>{item.silhouetteFamily || item.silhouette}</span>
                      <span className="font-mono text-[#C5A059]">{item.sourceHeading}</span>
                    </div>

                    <h2 className="text-xl font-serif text-[#10352C] font-normal leading-snug group-hover:text-[#164E3D] transition-colors">
                      <Link href={`/products/${item.slug}`}>
                        {displayName}
                      </Link>
                    </h2>

                    <p className="text-sm text-[#4A4D53] font-light leading-relaxed line-clamp-2">
                      {item.description}
                    </p>
                  </div>

                  {/* Observed Appearance Finishes */}
                  <div className="pt-3 border-t border-[#E8DED0]/60 space-y-1.5">
                    <span className="text-xs text-[#737373] block">
                      Prototype Finish:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {appearanceList.slice(0, 2).map((finish, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2.5 py-0.5 rounded-sm bg-white border border-[#E8DED0] text-[#4A4D53]"
                        >
                          {finish}
                        </span>
                      ))}
                      {appearanceList.length > 2 && (
                        <span className="text-xs px-2 py-0.5 text-[#737373]">
                          +{appearanceList.length - 2} more
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Row */}
                  <div className="pt-4 border-t border-[#E8DED0]/60 flex items-center justify-between gap-3">
                    <Link
                      href={`/products/${item.slug}`}
                      className="text-xs font-mono uppercase tracking-wider text-[#737373] hover:text-[#10352C] transition-colors"
                    >
                      Specifications
                    </Link>

                    <Link
                      href={`/contact?sku=${item.sku}&product=${encodeURIComponent(displayName)}#rfq`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#10352C] hover:text-[#C5A059] transition-colors py-1.5 px-3.5 rounded-full bg-white border border-[#E8DED0] hover:border-[#10352C] shadow-2xs"
                    >
                      <span>Inquire RFQ</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#C5A059]" />
                    </Link>
                  </div>
                </div>
              </article>
              </VelocityTiltCard>
            );
          })}
        </div>
      ) : (
        /* Empty State */
        <div className="text-center py-20 bg-white rounded-2xl border border-[#E8DED0] p-8 space-y-4 shadow-2xs">
          <div className="w-12 h-12 rounded-full bg-[#FAF8F5] border border-[#E8DED0] flex items-center justify-center mx-auto text-[#C5A059]">
            <Search className="w-5 h-5" />
          </div>
          <p className="text-base font-serif text-[#10352C]">
            No verified pouch silhouettes matched &ldquo;{searchQuery}&rdquo;.
          </p>
          <p className="text-xs font-mono text-[#737373] max-w-md mx-auto">
            Try searching by SKU number (e.g. AR-001 through AR-013) or selecting another silhouette family.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#10352C] text-[#F7F4EF] hover:bg-[#164E3D] transition-colors text-xs font-mono uppercase tracking-wider shadow-xs cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#C5A059]" />
            <span>Reset All Filters</span>
          </button>
        </div>
      )}

      {/* Service Division Discovery Banner */}
      <div className="p-6 sm:p-8 rounded-2xl bg-white border border-[#E8DED0] flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-2xs">
        <div className="space-y-1.5 max-w-2xl">
          <span className="text-[11px] font-mono uppercase tracking-widest text-[#C5A059] block">
            Bespoke OEM / ODM Manufacturing Services
          </span>
          <h3 className="text-xl font-serif text-[#10352C]">
            Custom Tote Bags, Corporate Gifting & Direct CAD Tooling
          </h3>
          <p className="text-xs text-[#5A5D64] leading-relaxed">
            Require specialized volume manufacturing beyond the 13 catalogue pouch silhouettes? ARMANO produces custom tote bags, executive evening gifting, and bespoke OEM tooling fabricated directly from brand tech-packs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            href="/tote-bags"
            className="px-4 py-2.5 rounded-full bg-[#F7F4EF] hover:bg-white border border-[#E8DED0] text-xs font-mono uppercase tracking-wider text-[#10352C] transition-colors"
          >
            Tote Bags OEM &rarr;
          </Link>
          <Link
            href="/corporate-gifting"
            className="px-4 py-2.5 rounded-full bg-[#F7F4EF] hover:bg-white border border-[#E8DED0] text-xs font-mono uppercase tracking-wider text-[#10352C] transition-colors"
          >
            Corporate Gifting &rarr;
          </Link>
          <Link
            href="/custom-manufacturing"
            className="px-4 py-2.5 rounded-full bg-[#10352C] text-[#F7F4EF] hover:bg-[#164E3D] text-xs font-mono uppercase tracking-wider transition-colors shadow-xs"
          >
            Custom Tooling &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
