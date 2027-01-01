'use client';

import { usePathname } from 'next/navigation';

/**
 * Conditionally hides public storefront chrome (announcement bar, navbar, footer, consent banner)
 * on /admin routes while preserving full Server Component rendering for Header/Footer elsewhere.
 */
export function AppShell({ topBar, header, footer, consentBanner, children }) {
  const pathname = usePathname();
  const isAdminRoute = pathname === '/admin' || pathname?.startsWith('/admin/');

  if (isAdminRoute) {
    return (
      <main id="main-content" className="flex-1 min-h-screen">
        {children}
      </main>
    );
  }

  return (
    <>
      {topBar}
      {header}
      <main id="main-content" className="flex-1">
        {children}
      </main>
      {footer}
      {consentBanner}
    </>
  );
}
