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
 * Displays only factual, owner-aligned capabilities without unverified numeric claims.
 */
export function CapabilityStrip() {
  return (
    <section
      aria-label="Manufacturing Capabilities"
      className="bg-[#0A261D] text-[#FBF9F5] border-b border-[#C5A059]/30 py-4"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {CAPABILITIES.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="flex items-center justify-center lg:justify-start gap-2.5 py-1.5 text-xs font-mono uppercase tracking-wider text-[#E8D5B5]"
            >
              <Icon className="w-4 h-4 text-[#C5A059] shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
