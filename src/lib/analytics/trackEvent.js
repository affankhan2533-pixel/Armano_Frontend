'use client';

const CONSENT_STORAGE_KEY = 'armano_consent_v1';

/**
 * Send a strictly anonymous aggregate event ONLY when the user has explicitly
 * consented to optional analytics via the Cookie Consent Banner.
 */
export function trackConsentGatedEvent({ event_type, path, product_sku = null }) {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return;
    const prefs = JSON.parse(raw);
    if (!prefs?.analytics) return;

    const referrerDomain = document.referrer
      ? (() => {
          try {
            return new URL(document.referrer).hostname;
          } catch {
            return null;
          }
        })()
      : null;

    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_type,
        path: path || window.location.pathname,
        product_sku,
        referrer_domain: referrerDomain,
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore storage/network failures
  }
}
