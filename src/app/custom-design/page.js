import Link from 'next/link';
import { Container } from '@/components/ui/Container';
import { Badge } from '@/components/ui/Badge';
import { CustomDesignForm } from '@/components/forms/CustomDesignForm';
import { getDropdownOptions } from '@/lib/data';
import { ShieldCheck, Layers, Ruler, MailCheck } from 'lucide-react';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Submit Your Custom Design & Tech-Pack | ARMANO Mumbai',
  description:
    'Have your own bag or cosmetic pouch design? Upload your sketches, reference images, or PDF tech-packs directly to ARMANO’s Mumbai manufacturing desk.',
};

export default async function CustomDesignPage() {
  const dropdownOptions = await getDropdownOptions();

  return (
    <div className="py-12 sm:py-20 bg-[#F7F4EF] text-[#242424]">
      <Container>
        <nav aria-label="Breadcrumb" className="mb-8">
          <ol className="flex items-center space-x-2 text-xs font-mono text-[#5A5D64]">
            <li><Link href="/" className="hover:text-[#10352C]">Home</Link></li>
            <li className="text-[#C5A059]">/</li>
            <li><Link href="/contact" className="hover:text-[#10352C]">Contact</Link></li>
            <li className="text-[#C5A059]">/</li>
            <li className="text-[#10352C] font-semibold">Custom Client Design</li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <Badge variant="primary">Custom Design Fabrication</Badge>
              <h1 className="text-3xl sm:text-4xl font-serif text-[#10352C] tracking-tight mt-3 mb-4">
                Bring Your Own Design to Life
              </h1>
              <p className="text-sm text-[#5A5D64] leading-relaxed">
                Already have a sketch, moodboard image, physical reference, or technical specification sheet? Share your design directly with our Mumbai production engineering desk. We build physical counter-samples strictly to your blueprint.
              </p>
            </div>

            <div className="p-6 bg-white rounded-sm border border-[#E8DED0] space-y-4 text-xs">
              <div className="flex items-start gap-3">
                <Layers className="w-5 h-5 text-[#C5A059] shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-sm font-serif text-[#10352C]">1. Upload Sketches or Tech-Packs</strong>
                  <p className="text-[#5A5D64] mt-0.5">Attach PNG, JPG, WEBP photos or PDF specification sheets (up to 3 files).</p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-3 border-t border-[#F0ECE1]">
                <Ruler className="w-5 h-5 text-[#C5A059] shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-sm font-serif text-[#10352C]">2. Specify Materials &amp; Hardware</strong>
                  <p className="text-[#5A5D64] mt-0.5">Pick from our factory presets or specify any custom substrate, lining, or zipper finish.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-3 border-t border-[#F0ECE1]">
                <MailCheck className="w-5 h-5 text-[#C5A059] shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-sm font-serif text-[#10352C]">3. Direct Engineering Review &amp; Sampling</strong>
                  <p className="text-[#5A5D64] mt-0.5">Your design brief and files are routed directly to our factory inbox and Operations Desk.</p>
                </div>
              </div>
            </div>

            <div className="p-4 bg-[#F0ECE1] rounded-sm border border-[#E8DED0] text-xs text-[#4A4D53] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#10352C] shrink-0 mt-0.5" />
              <p>
                Looking for an existing silhouette instead?{' '}
                <Link href="/contact#rfq" className="underline font-semibold text-[#10352C]">
                  Use the Master Catalogue RFQ Desk →
                </Link>
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <CustomDesignForm initialDropdownOptions={dropdownOptions} />
          </div>
        </div>
      </Container>
    </div>
  );
}
