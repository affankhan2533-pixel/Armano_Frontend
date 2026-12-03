'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { X, Shield } from 'lucide-react';

const CONSENT_STORAGE_KEY = 'armano_consent_v1';

/**
 * ARMANO Privacy-First Cookie & Analytics Consent Controller
 * - Essential session/security mechanisms (Turnstile, Admin HTTP-only cookie) are strictly necessary.
 * - Optional aggregate analytics only activates after explicit user consent.
 */
export function ConsentBanner() {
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
      setShowPreferences(true);
      setVisible(true);
    };
    window.addEventListener('armano:open-consent-preferences', handleOpenPrefs);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('armano:open-consent-preferences', handleOpenPrefs);
    };
  }, []);

  // Optional aggregate analytics page view (only if consented)
  useEffect(() => {
    if (!analyticsEnabled || typeof window === 'undefined') return;
    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_type: 'page_view',
        path: window.location.pathname,
      }),
    }).catch(() => {});
  }, [analyticsEnabled]);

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
      className="fixed bottom-4 inset-x-4 sm:left-auto sm:right-6 sm:max-w-md z-50 bg-white border border-[#C5A059]/60 rounded-sm shadow-xl p-5 text-xs text-[#121316]"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 font-mono uppercase tracking-wider text-[11px] font-semibold text-[#0A261D]">
          <Shield className="w-4 h-4 text-[#C5A059]" aria-hidden="true" />
          <span>Privacy &amp; Cookie Preferences</span>
        </div>
        <button
          type="button"
          onClick={() => saveChoice(false)}
          aria-label="Close and reject non-essential cookies"
          className="text-[#5A5D64] hover:text-[#0A261D] p-1 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-[#4A4D53] leading-relaxed mb-4">
        ARMANO uses essential security mechanisms for form protection and does not run third-party ad trackers. Optional aggregate analytics only runs with your consent.{' '}
        <Link href="/cookie-policy" className="underline text-[#0A261D] font-medium">
          Cookie Policy
        </Link>
      </p>

      {showPreferences && (
        <div className="mb-4 p-3 bg-[#FBF9F5] border border-[#E8D5B5] rounded-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <strong className="block text-[#0A261D]">Essential Security</strong>
              <span className="text-[11px] text-[#5A5D64]">Turnstile anti-bot &amp; session security (Always Active)</span>
            </div>
            <span className="font-mono text-[10px] uppercase text-[#8C6F34]">Required</span>
          </div>

          <label className="flex items-center justify-between pt-2 border-t border-[#E8D5B5]/70 cursor-pointer">
            <div>
              <strong className="block text-[#0A261D]">Aggregate Analytics</strong>
              <span className="text-[11px] text-[#5A5D64]">Anonymous page/SKU counts (zero PII)</span>
            </div>
            <input
              type="checkbox"
              checked={analyticsEnabled}
              onChange={(e) => setAnalyticsEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#0A261D]"
            />
          </label>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => saveChoice(true)}
          className="px-3.5 py-2 rounded-xs bg-[#0A261D] text-[#FBF9F5] font-mono uppercase text-[11px] tracking-wider cursor-pointer hover:bg-[#164E3D]"
        >
          Accept All
        </button>
        <button
          type="button"
          onClick={() => saveChoice(false)}
          className="px-3.5 py-2 rounded-xs border border-[#E8D5B5] bg-[#FBF9F5] text-[#0A261D] font-mono uppercase text-[11px] tracking-wider cursor-pointer hover:bg-[#F3EFE6]"
        >
          Reject Non-essential
        </button>
        {showPreferences ? (
          <button
            type="button"
            onClick={() => saveChoice(analyticsEnabled)}
            className="px-3.5 py-2 rounded-xs border border-[#C5A059] text-[#0A261D] font-mono uppercase text-[11px] tracking-wider cursor-pointer"
          >
            Save Preferences
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowPreferences(true)}
            className="px-3 py-2 text-[#5A5D64] hover:text-[#0A261D] font-mono uppercase text-[11px] underline cursor-pointer"
          >
            Manage Preferences
          </button>
        )}
      </div>
    </div>
  );
}
