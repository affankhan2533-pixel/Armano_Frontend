import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { AlertTriangle, CheckCircle } from 'lucide-react';

export const metadata = {
  title: 'Cookie Policy (Draft — Pending Legal Review)',
  description: 'Audit-backed cookie and browser storage disclosure for the ARMANO B2B manufacturing platform.',
  alternates: { canonical: '/cookie-policy' },
};

export default function CookiePolicyPage() {
  return (
    <div className="py-12 sm:py-20 bg-[#FBF9F5] text-[#121316]">
      <Container size="narrow">
        <nav aria-label="Breadcrumb" className="mb-8">
          <ol className="flex items-center space-x-2 text-xs font-mono text-[#5A5D64]">
            <li><Link href="/" className="hover:text-[#0A261D]">Home</Link></li>
            <li>/</li>
            <li className="text-[#8C6F34] font-medium">Cookie Policy (Draft)</li>
          </ol>
        </nav>

        <div className="mb-10 p-5 rounded-sm bg-amber-500/10 border-l-4 border-amber-600 text-amber-950 text-xs space-y-2">
          <div className="flex items-center gap-2 font-mono uppercase tracking-wider font-bold text-amber-800">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>DRAFT DISCLOSURE — PENDING INDIAN ADVOCATE &amp; OWNER REVIEW</span>
          </div>
          <p className="leading-relaxed">
            This disclosure reflects the actual technical mechanisms currently implemented on the ARMANO platform. It is not legal certification and should be reviewed by an Indian advocate alongside our Privacy Policy.
          </p>
        </div>

        <article className="space-y-8 text-sm text-[#4A4D53] leading-relaxed">
          <header className="space-y-2 border-b border-[#E8D5B5] pb-6">
            <h1 className="text-3xl sm:text-4xl font-serif text-[#0A261D] font-normal">
              Cookie &amp; Storage Policy
            </h1>
            <p className="text-xs text-[#5A5D64]">
              Audited against the live ARMANO codebase. Zero Google Analytics, Google Tag Manager, Meta Pixel, or advertising networks are installed.
            </p>
          </header>

          <section className="space-y-3">
            <h2 className="text-xl font-serif text-[#0A261D]">1. Technologies Actually Used</h2>
            <div className="overflow-x-auto border border-[#E8D5B5] rounded-sm bg-white">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F3EFE6] text-[#0A261D] font-mono uppercase">
                  <tr>
                    <th className="p-3 border-b border-[#E8D5B5]">Name</th>
                    <th className="p-3 border-b border-[#E8D5B5]">Category</th>
                    <th className="p-3 border-b border-[#E8D5B5]">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8D5B5]/70">
                  <tr>
                    <td className="p-3 font-mono text-[#0A261D]">armano_admin_session</td>
                    <td className="p-3">Essential (HTTP-only Cookie)</td>
                    <td className="p-3">Used strictly on `/admin` for authenticated factory administrator sessions. Never set for public visitors.</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-mono text-[#0A261D]">armano_consent_v1</td>
                    <td className="p-3">Essential (localStorage)</td>
                    <td className="p-3">Stores your cookie preference choice (essential vs. optional aggregate analytics).</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-mono text-[#0A261D]">Cloudflare Turnstile</td>
                    <td className="p-3">Essential Security (when configured)</td>
                    <td className="p-3">Loaded on the RFQ form to protect against automated spam submissions.</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-mono text-[#0A261D]">Aggregate Page Counts</td>
                    <td className="p-3">Optional Analytics (Consent-Gated)</td>
                    <td className="p-3">Records anonymous page/SKU view counts only if you click &ldquo;Accept All&rdquo; or enable Analytics in preferences.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="p-4 rounded-sm bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-start gap-2.5">
            <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Advertising &amp; Cross-Site Tracking:</strong> Not used. ARMANO does not deploy advertising cookies, Meta Pixel, or behavioral profiling scripts.
            </span>
          </section>
        </article>
      </Container>
    </div>
  );
}
