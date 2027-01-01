import { getProducts } from '@/lib/data';

const BASE_URL = 'https://www.armanobags.com';

const STATIC_ROUTES = [
  { path: '/', changeFrequency: 'weekly', priority: 1.0 },
  { path: '/products', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/cosmetic-pouches', changeFrequency: 'weekly', priority: 0.85 },
  { path: '/tote-bags', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/corporate-gifting', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/custom-manufacturing', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/about', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/contact', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/custom-design', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/privacy-policy', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/terms-and-conditions', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/cookie-policy', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/returns-refund-policy', changeFrequency: 'yearly', priority: 0.3 },
];

export default async function sitemap() {
  const now = new Date();
  const staticEntries = STATIC_ROUTES.map((route) => ({
    url: `${BASE_URL}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const products = await getProducts();
  const productEntries = products.map((product) => ({
    url: `${BASE_URL}/products/${product.slug}`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  return [...staticEntries, ...productEntries];
}
