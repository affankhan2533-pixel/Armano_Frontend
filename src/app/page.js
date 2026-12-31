import { HeroSection } from '@/sections/hero/HeroSection';
import { ArmanoIntro } from '@/components/motion/ArmanoIntro';
import { CapabilityStrip } from '@/sections/home/CapabilityStrip';
import { CategoryShowcaseSection } from '@/sections/home/CategoryShowcaseSection';
import { MasterProductGallery } from '@/sections/home/MasterProductGallery';
import { ManufacturingStorySection } from '@/sections/home/ManufacturingStorySection';
import { MaterialLibrarySection } from '@/sections/home/MaterialLibrarySection';
import { AtelierHorizontalGallery } from '@/sections/home/AtelierHorizontalGallery';
import { B2bEnquirySection } from '@/sections/home/B2bEnquirySection';

export const metadata = {
  title: 'ARMANO — Custom Bags & Pouches, Manufactured for Your Brand | Mumbai',
  description: 'From Concept to Collection. Direct B2B manufacturer of custom cosmetic pouches, carry-alls, and branded packaging in Mumbai, India.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'ARMANO — Custom Bags & Pouches, Manufactured for Your Brand',
    description: 'From Concept to Collection. Direct B2B manufacturer of custom cosmetic pouches, carry-alls, and branded packaging in Mumbai, India.',
    url: '/',
  },
};

export default function HomePage() {
  return (
    <>
      <ArmanoIntro />
      <HeroSection />
      <CapabilityStrip />
      <CategoryShowcaseSection />
      <MasterProductGallery />
      <ManufacturingStorySection />
      <MaterialLibrarySection />
      <AtelierHorizontalGallery />
      <B2bEnquirySection />
    </>
  );
}
