import '@/styles/globals.css';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ConsentBanner } from '@/components/consent/ConsentBanner';
import { RouteChrome } from '@/components/layout/RouteChrome';

export const metadata = {
  title: {
    default: 'ARMANO — Direct B2B Manufacturer of Luxury Cosmetic Pouches & Bags',
    template: '%s | ARMANO Manufacturer Mumbai',
  },
  description: 'Direct manufacturer of cosmetic pouches, skincare packaging bags, bespoke totes, and corporate gifting collections. Fabricated at our Mumbai, India workshop facility.',
  metadataBase: new URL('https://www.armanobags.com'),
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://www.armanobags.com',
    siteName: 'ARMANO',
    title: 'ARMANO — Direct B2B Manufacturer of Luxury Cosmetic Pouches & Bags',
    description: 'From Concept to Collection. Direct B2B manufacturer of custom cosmetic pouches, carry-alls, and branded packaging in Mumbai, India.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ARMANO — Custom Bags & Pouches Manufacturer',
    description: 'Direct B2B manufacturer of cosmetic pouches, carry-alls, and branded packaging in Mumbai, India.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

const ORGANIZATION_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'ARMANO',
  url: 'https://www.armanobags.com',
  email: 'armanoindustries@gmail.com',
  telephone: '+91-8591897469',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Sion-Dharavi Industrial Facility',
    addressLocality: 'Mumbai',
    addressRegion: 'Maharashtra',
    addressCountry: 'IN',
  },
};

export const viewport = {
  themeColor: '#0A261D',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#F7F4EF] text-[#242424] font-sans antialiased selection:bg-[#C5A059] selection:text-[#10352C]">
        <RouteChrome header={<Header />} footer={<Footer />} consent={<ConsentBanner />}>
          {children}
        </RouteChrome>

        {/* Global Organization Structured Data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_JSON_LD) }}
        />

      </body>
    </html>
  );
}
