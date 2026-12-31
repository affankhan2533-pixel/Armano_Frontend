import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { AlertTriangle } from 'lucide-react';

export const metadata = {
  title: 'Cancellation, Returns and Refund Policy (B2B Draft)',
  description: 'Draft B2B commercial cancellation, sample approval, inspection, and defect remedy terms for ARMANO Mumbai. Pending Indian advocate review.',
  alternates: { canonical: '/returns-refund-policy' },
};

export default function ReturnsRefundPolicyPage() {
  return (
    <div className="py-12 sm:py-20 bg-[#FBF9F5] text-[#121316]">
      <Container size="narrow">
        <nav aria-label="Breadcrumb" className="mb-8">
          <ol className="flex items-center space-x-2 text-xs font-mono text-[#5A5D64]">
            <li><Link href="/" className="hover:text-[#0A261D]">Home</Link></li>
            <li>/</li>
            <li className="text-[#8C6F34] font-medium">Cancellation, Returns and Refund Policy (B2B Draft)</li>
          </ol>
        </nav>

        {/* Mandatory Draft & Advocate Review Banner */}
        <div className="mb-10 p-5 rounded-sm bg-amber-500/10 border-l-4 border-amber-600 text-amber-950 text-xs space-y-2">
          <div className="flex items-center gap-2 font-mono uppercase tracking-wider font-bold text-amber-800">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>DRAFT / UNAPPROVED COMMERCIAL TERMS — PENDING INDIAN ADVOCATE &amp; OWNER REVIEW</span>
          </div>
          <p className="leading-relaxed">
            These are draft B2B commercial terms, not legal certification. All bracketed values (`[VERIFIED LEGAL ENTITY NAME]`, `[APPROVED NUMBER]`, `[7]`, `[60]`) require formal confirmation by the business owner and review by an Indian advocate before publication.
          </p>
        </div>

        <article className="space-y-8 text-sm text-[#4A4D53] leading-relaxed">
          <header className="space-y-3 border-b border-[#E8D5B5] pb-6">
            <span className="text-xs font-mono uppercase tracking-widest text-[#8C6F34] block">
              Commercial Policy Draft • B2B Manufacturing
            </span>
            <h1 className="text-3xl sm:text-4xl font-serif text-[#0A261D] font-normal">
              Cancellation, Returns and Refund Policy (B2B)
            </h1>
            <p className="text-xs text-[#5A5D64]">
              <strong>Scope:</strong> This policy applies to business orders placed with <strong>[VERIFIED LEGAL ENTITY NAME]</strong> operating as <strong>ARMANO</strong>. Nothing herein excludes mandatory statutory obligations or consumer protections where applicable under law. The accepted quotation and any signed manufacturing agreement establish the commercial terms; in the event of conflict, the order of precedence shall be: (1) Signed Manufacturing Agreement, (2) Accepted Proforma / Commercial Quotation, (3) Written Specification / Sample Sign-Off, and (4) this Policy.
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-xl font-serif text-[#0A261D]">1. Made-to-Order Products</h2>
            <p>
              Products manufactured to customer specifications (custom dimensions, materials, colours, hardware, or branding) are not ordinarily returnable merely because the customer changes their mind. This provision does not limit ARMANO&apos;s responsibility for defective or non-conforming goods or mandatory legal obligations.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-serif text-[#0A261D]">2. Sample Approval</h2>
            <p>
              Production does not commence until physical sample and specification approval is recorded in writing, covering: physical counter-sample sign-off, agreed technical specification, dimensions and manufacturing tolerances, approved colour/material swatches, branding and logo placement, and applicable sample charges (including whether sample charges are adjustable against a confirmed bulk order).
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-serif text-[#0A261D]">3. Cancellation</h2>
            <div className="overflow-x-auto border border-[#E8D5B5] rounded-sm bg-white">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F3EFE6] text-[#0A261D] font-mono uppercase">
                  <tr>
                    <th className="p-3 border-b border-[#E8D5B5]">Order Stage</th>
                    <th className="p-3 border-b border-[#E8D5B5]">Cancellation Treatment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8D5B5]/70">
                  <tr>
                    <td className="p-3 font-medium text-[#121316]">Before written order confirmation</td>
                    <td className="p-3">Customer may withdraw without an order cancellation charge.</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-medium text-[#121316]">After confirmation, before material procurement / production</td>
                    <td className="p-3">Subject to documented, non-cancellable third-party commitments or agreed administrative charges stated in the accepted quotation (without double recovery).</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-medium text-[#121316]">After procurement or cutting begins</td>
                    <td className="p-3">Customer is responsible for actual materials committed, work completed up to notice receipt, and verifiable recoverable costs, less any salvageable credit.</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-medium text-[#121316]">After production is complete</td>
                    <td className="p-3">Completed conforming goods remain subject to agreed payment obligations under the accepted quotation.</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs">
              Any balance refund due after an agreed final cancellation statement will be processed within <strong>[APPROVED NUMBER]</strong> working days.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-serif text-[#0A261D]">4. Inspection Upon Delivery</h2>
            <p>
              Buyers are requested to inspect delivered consignments within a provisional reporting period of <strong>[7]</strong> days from delivery (subject to advocate review). Claims should include order/project reference, affected quantity, and photographic/video evidence submitted to our verified procurement desk. Ordinary inspection timelines do not operate as a waiver of rights regarding hidden defects or mandatory legal obligations.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-serif text-[#0A261D]">5. Manufacturing Defects</h2>
            <p>
              Eligible claims cover goods outside the approved technical specification, manufacturing defects, faulty closures/hardware fitted by ARMANO, incorrect agreed branding, significant quantity discrepancies, and transit packaging damage attributable to ARMANO.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-serif text-[#0A261D]">6. Hidden Defects</h2>
            <p>
              Defects that could not reasonably have been discovered during ordinary inspection upon delivery may be reported within a provisional claim period of <strong>[60]</strong> days from delivery (subject to advocate review).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-serif text-[#0A261D]">7. Remedies</h2>
            <p>
              Verified non-conforming goods are addressed through a documented resolution process, which may include repair or rework, replacement of affected goods, an appropriate credit note, or a refund for affected goods, in accordance with the signed contract and applicable Indian law.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-serif text-[#0A261D]">8. Exclusions</h2>
            <p>
              Normal material and finishing variations within agreed sample tolerances, improper storage or misuse after delivery, defects arising from customer-supplied designs or materials, and unauthorised third-party alterations are excluded. This exclusion does not apply to defects outside the approved specification or agreed tolerance.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-serif text-[#0A261D]">9. Shipping and Risk</h2>
            <p>
              The transfer of delivery risk, return authorisation procedures, transportation responsibility, transit insurance, and Incoterms (for domestic or international dispatch) are governed strictly by the accepted quotation.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-serif text-[#0A261D]">10. Late Delivery</h2>
            <p>
              Quoted delivery timelines are production estimates dependent on timely written sample/artwork approval, deposit receipt, and force majeure events outside reasonable control.
            </p>
          </section>

          <section className="space-y-2 border-t border-[#E8D5B5] pt-6">
            <h2 className="text-xl font-serif text-[#0A261D]">11. Contact</h2>
            <ul className="space-y-1 text-xs font-mono text-[#121316]">
              <li>Legal Entity: [VERIFIED LEGAL ENTITY NAME] (trading as ARMANO)</li>
              <li>Facility: Sion-Dharavi Industrial Facility, Mumbai, Maharashtra, India</li>
              <li>GSTIN: [OWNER CONFIRMATION REQUIRED]</li>
              <li>Phone: +91 8591897469 (Contact: Rehan)</li>
              <li>Email: armanoindustries@gmail.com</li>
              <li>Governing Jurisdiction: [OWNER / ADVOCATE CONFIRMATION REQUIRED]</li>
            </ul>
          </section>
        </article>
      </Container>
    </div>
  );
}
