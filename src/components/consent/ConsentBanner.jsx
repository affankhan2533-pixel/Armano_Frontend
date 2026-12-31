'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Shield, X } from 'lucide-react';
import { trackConsentGatedEvent } from '@/lib/analytics/trackEvent';
import { SquashToggle } from '@/components/ui/MicroInteractions';

const CONSENT_STORAGE_KEY = 'armano_consent_v1';

/**
 * ARMANO Privacy-First Cookie & Analytics Consent Controller
 * - Essential session/security mechanisms (Turnstile, Admin HTTP-only cookie) are strictly necessary.
 * - Optional aggregate analytics only activates after explicit user consent.
 */
export function ConsentBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(CONSENT_STORAGE_KEY);
        if (!saved) {
          setVisible(true);
        } else {
          const parsed = JSON.parse(saved);
          setAnalyticsEnabled(Boolean(parsed.analytics));
        }
      } catch {
        setVisible(true);
      }
    }, 0);

    const handleOpenPrefs = () => {
      try {
        const saved = localStorage.getItem(CONSENT_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          setAnalyticsEnabled(Boolean(parsed.analytics));
        }
      } catch {
        // ignore storage errors
      }
      setShowPreferences(true);
      setVisible(true);
      window.setTimeout(() => {
        document.getElementById('consent-analytics-toggle')?.focus();
      }, 40);
    };
    window.addEventListener('armano:open-consent-preferences', handleOpenPrefs);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('armano:open-consent-preferences', handleOpenPrefs);
    };
  }, []);

  // Allow keyboard Escape to close the banner
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setVisible(false);
        setShowPreferences(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  // Optional aggregate analytics page view & product view on route changes (only if consented)
  useEffect(() => {
    if (!analyticsEnabled || typeof window === 'undefined') return;
    trackConsentGatedEvent({ event_type: 'page_view', path: pathname });

    const skuMatch = pathname?.match(/^\/products\/(ar-\d+)/i);
    if (skuMatch) {
      trackConsentGatedEvent({
        event_type: 'product_view',
        path: pathname,
        product_sku: skuMatch[1].toUpperCase(),
      });
    }
  }, [analyticsEnabled, pathname]);

  const saveChoice = async (analytics) => {
    const prefs = {
      essential: true,
      analytics: Boolean(analytics),
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage failure
    }
    setAnalyticsEnabled(Boolean(analytics));
    setVisible(false);
    setShowPreferences(false);

    fetch('/api/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ analytics_accepted: Boolean(analytics) }),
    }).catch(() => {});
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Privacy and Cookie Preferences"
      className="fixed bottom-1.5 inset-x-2 sm:left-auto sm:right-4 sm:max-w-[360px] lg:bottom-2 lg:left-[47%] lg:right-auto lg:-translate-x-1/2 lg:w-full lg:max-w-[365px] z-50 bg-white/98 backdrop-blur-md border border-[#C5A059]/60 rounded-sm shadow-lg px-2.5 py-2 text-[10px] text-[#121316]"
    >
      <div className="flex items-center justify-between gap-2 mb-0.5">
        <div className="flex items-center gap-1.5 font-mono uppercase tracking-wider text-[9px] font-semibold text-[#0A261D]">
          <Shield className="w-3 h-3 text-[#C5A059]" aria-hidden="true" />
          <span>Privacy &amp; Cookies</span>
        </div>
        <button
          type="button"
          onClick={() => saveChoice(false)}
          aria-label="Close and reject non-essential cookies"
          className="text-[#5A5D64] hover:text-[#0A261D] p-0.5 cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      <p className="text-[#4A4D53] leading-tight mb-1.5">
        Essential security active; optional analytics only with consent.{' '}
        <Link href="/cookie-policy" className="underline text-[#0A261D] font-medium">
          Cookie Policy
        </Link>
      </p>

      {showPreferences && (
        <div className="mb-3 p-2.5 bg-[#FBF9F5] border border-[#E8D5B5] rounded-xs space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <strong className="block text-[#0A261D]">Essential Security</strong>
              <span className="text-[10px] text-[#5A5D64]">Turnstile &amp; session security</span>
            </div>
            <span className="font-mono text-[10px] uppercase text-[#8C6F34]">Required</span>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#E8D5B5]/70 gap-3">
            <div>
              <strong className="block text-[#0A261D]">Aggregate Analytics</strong>
              <span className="text-[10px] text-[#5A5D64]">Anonymous page/SKU counts</span>
            </div>
            <SquashToggle
              id="consent-analytics-toggle"
              checked={analyticsEnabled}
              onChange={setAnalyticsEnabled}
              label="Toggle aggregate analytics consent"
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => saveChoice(true)}
          className="px-2 py-1 rounded-xs bg-[#0A261D] text-[#FBF9F5] font-mono uppercase text-[9.5px] tracking-wider cursor-pointer hover:bg-[#164E3D] whitespace-nowrap"
        >
          Accept All
        </button>
        <button
          type="button"
          onClick={() => saveChoice(false)}
          className="px-2 py-1 rounded-xs border border-[#E8D5B5] bg-[#FBF9F5] text-[#0A261D] font-mono uppercase text-[9.5px] tracking-wider cursor-pointer hover:bg-[#F3EFE6] whitespace-nowrap"
        >
          Reject Non-essential
        </button>
        {showPreferences ? (
          <button
            type="button"
            onClick={() => saveChoice(analyticsEnabled)}
            className="px-2 py-1 rounded-xs border border-[#C5A059] text-[#0A261D] font-mono uppercase text-[9.5px] tracking-wider cursor-pointer whitespace-nowrap"
          >
            Save Preferences
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowPreferences(true)}
            className="px-1.5 py-1 text-[#5A5D64] hover:text-[#0A261D] font-mono uppercase text-[9.5px] underline cursor-pointer whitespace-nowrap"
          >
            Manage Preferences
          </button>
        )}
      </div>
    </div>
  );
}
