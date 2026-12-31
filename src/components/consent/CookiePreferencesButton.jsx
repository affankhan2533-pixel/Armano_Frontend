'use client';

/**
 * Triggers the ConsentBanner preferences panel (with SquashToggle) even after
 * consent choices have already been saved.
 */
export function CookiePreferencesButton({ className = '' }) {
  const handleOpen = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('armano:open-consent-preferences'));
    }
  };

  return (
    <button
      type="button"
      onClick={handleOpen}
      className={`cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-xs ${className}`}
    >
      Manage Preferences
    </button>
  );
}
