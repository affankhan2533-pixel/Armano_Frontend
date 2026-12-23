import { permanentRedirect } from 'next/navigation';

/**
 * Legacy route redirect to canonical B2B policy page (/returns-refund-policy).
 */
export default function LegacyReturnsAndRefundsRedirect() {
  permanentRedirect('/returns-refund-policy');
}
