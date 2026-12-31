'use client';

import { usePathname } from 'next/navigation';

export function RouteChrome({ children, header, footer, consent }) {
  const pathname = usePathname();
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  if (isAdmin) return <main id="main-content" className="flex-1">{children}</main>;

  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2 focus:bg-[#0A261D] focus:text-white">Skip to main content</a>
      <div className="bg-[#10352C] text-[#E8DED0] text-[9.5px] sm:text-[11px] tracking-wider uppercase font-mono py-1 sm:py-1.5 px-2.5 sm:px-3 text-center border-b border-[#C5A059]/30 flex items-center justify-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-[#C5A059] shrink-0 animate-pulse" />
        <span className="inline sm:hidden">Direct B2B Manufacturer • Mumbai Atelier</span>
        <span className="hidden sm:inline">Direct B2B Manufacturer • Mumbai Facility • Master SKUs AR-001 – AR-013</span>
      </div>
      {header}
      <main id="main-content" className="flex-1">{children}</main>
      {footer}
      {consent}
    </>
  );
}
