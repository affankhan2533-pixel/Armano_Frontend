import { Factory, Layers, FlaskConical, PackageCheck, Briefcase } from 'lucide-react';

const CAPABILITIES = [
  { icon: Factory, label: 'Mumbai Manufacturing' },
  { icon: Layers, label: 'Custom OEM / ODM' },
  { icon: FlaskConical, label: 'Product Sampling' },
  { icon: PackageCheck, label: 'Bulk Production' },
  { icon: Briefcase, label: 'B2B Procurement' },
];

/**
 * Verified Manufacturing Capability Strip
 * Displays only factual, owner-aligned capabilities in a seamless infinite auto-scroll marquee.
 * Pauses on hover and respects prefers-reduced-motion.
 */
export function CapabilityStrip() {
  return (
    <section
      aria-label="Manufacturing Capabilities"
      className="capability-marquee-wrap relative bg-[#0A261D] text-[#FBF9F5] border-b border-[#C5A059]/30 py-3.5 sm:py-4 overflow-hidden select-none"
    >
      {/* Subtle Edge Fade Gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 bg-gradient-to-r from-[#0A261D] to-transparent z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 bg-gradient-to-l from-[#0A261D] to-transparent z-10"
      />

      <div className="animate-capability-marquee">
        {/* Track 1 (accessible) */}
        <ul className="flex items-center shrink-0">
          {CAPABILITIES.map(({ icon: Icon, label }) => (
            <li
              key={`a-${label}`}
              className="flex items-center gap-2.5 px-6 sm:px-9 text-[11px] sm:text-xs font-mono uppercase tracking-[0.14em] text-[#E8D5B5] whitespace-nowrap"
            >
              <Icon className="w-4 h-4 text-[#C5A059] shrink-0" aria-hidden="true" />
              <span>{label}</span>
              <span aria-hidden="true" className="w-1 h-1 rounded-full bg-[#C5A059]/50 ml-4 sm:ml-6" />
            </li>
          ))}
        </ul>

        {/* Track 2 (seamless loop duplicate, hidden from screen readers) */}
        <ul className="flex items-center shrink-0 motion-reduce:hidden" aria-hidden="true">
          {CAPABILITIES.map(({ icon: Icon, label }) => (
            <li
              key={`b-${label}`}
              className="flex items-center gap-2.5 px-6 sm:px-9 text-[11px] sm:text-xs font-mono uppercase tracking-[0.14em] text-[#E8D5B5] whitespace-nowrap"
            >
              <Icon className="w-4 h-4 text-[#C5A059] shrink-0" />
              <span>{label}</span>
              <span className="w-1 h-1 rounded-full bg-[#C5A059]/50 ml-4 sm:ml-6" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
