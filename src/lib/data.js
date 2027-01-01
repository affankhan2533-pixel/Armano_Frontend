import { products as seedProducts } from '@/data/products';
import { categories as seedCategories } from '@/data/categories';
import { additionalSamples } from '@/data/additionalSamples';
import { getApprovedBrands as getApprovedBrandsFromRegistry } from '@/data/brandRegistry';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  countProducts,
  DEFAULT_RFQ_DROPDOWN_OPTIONS,
  getBusinessSettings,
  listProducts as listDbProducts,
} from '@/lib/server/repositories';

function normalizeDbProduct(doc) {
  const seedMatch = seedProducts.find((s) => s.sku === doc.sku);
  const title = doc.title || doc.working_name || seedMatch?.workingName || doc.sku;
  const heroImage = doc.hero_image || seedMatch?.heroImage || '/images/products/AR-001.png';

  return {
    ...(seedMatch || {}),
    id: doc.id,
    sku: doc.sku,
    slug: doc.slug,
    workingName: title,
    name: title,
    title,
    category: doc.category_slug || seedMatch?.category || 'cosmetic-pouches',
    categoryName: doc.category_name || seedMatch?.categoryName || 'Cosmetic & Skincare Pouches',
    silhouetteFamily: doc.silhouette_family || seedMatch?.silhouetteFamily || '',
    silhouette: doc.silhouette_family || seedMatch?.silhouette || '',
    shortDescription: doc.short_description || seedMatch?.shortDescription || '',
    description: doc.description || seedMatch?.description || '',
    visualObservation: doc.technical_notes || seedMatch?.visualObservation || '',
    observedAppearance:
      Array.isArray(doc.material_options) && doc.material_options.length > 0
        ? doc.material_options
        : seedMatch?.observedAppearance || [],
    observedHardware: doc.closure_type || seedMatch?.observedHardware || 'Owner confirmation required',
    clientConfirmedSpecs:
      Array.isArray(doc.customisation_options) && doc.customisation_options.length > 0
        ? doc.customisation_options
        : seedMatch?.clientConfirmedSpecs || [],
    brandingOptions:
      Array.isArray(doc.branding_methods) && doc.branding_methods.length > 0
        ? doc.branding_methods
        : seedMatch?.brandingOptions || [],
    dimensions: doc.dimensions || seedMatch?.dimensions,
    moq: doc.moq || seedMatch?.moq,
    samplingAvailability: doc.sampling_availability || seedMatch?.samplingAvailability,
    productionLeadTime: doc.production_lead_time || seedMatch?.productionLeadTime,
    missingSpecs: doc.missing_specs || seedMatch?.missingSpecs || 'Graded to client tech-pack during physical sampling.',
    heroImage,
    optimizedImage: heroImage,
    gallery: Array.isArray(doc.gallery) && doc.gallery.length > 0 ? doc.gallery : [heroImage],
    is3DEnabled: Boolean(doc.is_3d_enabled ?? seedMatch?.is3DEnabled),
    threeDStatus: doc.three_d_status ?? seedMatch?.threeDStatus ?? null,
    sourceDocument: doc.source_document || seedMatch?.sourceDocument || 'ARMANO MANUFACTURER.pdf',
    sourcePage: doc.source_page || seedMatch?.sourcePage || 'Master Catalogue',
    isPublished: doc.is_published !== false,
  };
}

/**
 * Retrieve published products from MongoDB (authoritative when seeded),
 * falling back to seedProducts only when DB is unconfigured or empty (0 docs).
 */
export async function getProducts() {
  try {
    const db = await getMongoDb();
    if (db) {
      const total = await countProducts(db);
      if (total > 0) {
        const docs = await listDbProducts(db, { publishedOnly: true });
        return docs.map(normalizeDbProduct);
      }
    }
  } catch (err) {
    console.warn('[DATA_PRODUCTS_WARN]', err.message);
  }
  return seedProducts;
}

export function getAdditionalSamples() {
  return additionalSamples;
}

export async function getProductBySku(sku) {
  if (!sku) return undefined;
  const all = await getProducts();
  return all.find((p) => p.sku.toUpperCase() === sku.toUpperCase());
}

export async function getProductBySlug(slug) {
  if (!slug) return undefined;
  const all = await getProducts();
  return all.find((p) => p.slug === slug);
}

export async function getProductsByCategory(categorySlug) {
  if (!categorySlug) return [];
  const all = await getProducts();
  return all.filter((p) => p.category === categorySlug);
}

export async function getRelatedProducts(currentSku, categorySlug, limit = 3) {
  const all = await getProducts();
  const sameCategory = all.filter(
    (p) => p.category === categorySlug && p.sku !== currentSku
  );

  if (sameCategory.length >= limit) {
    return sameCategory.slice(0, limit);
  }

  const otherProducts = all.filter(
    (p) => p.sku !== currentSku && p.category !== categorySlug
  );

  return [...sameCategory, ...otherProducts].slice(0, limit);
}

export function getCategories() {
  return seedCategories;
}

export function getCategoryBySlug(slug) {
  if (!slug) return undefined;
  return seedCategories.find((c) => c.slug === slug);
}

export function getApprovedBrands() {
  return getApprovedBrandsFromRegistry();
}

export async function getDropdownOptions() {
  try {
    const db = await getMongoDb();
    if (db) {
      const settings = await getBusinessSettings(db);
      return settings.rfq_dropdown_options || DEFAULT_RFQ_DROPDOWN_OPTIONS;
    }
  } catch (err) {
    console.warn('[DATA_DROPDOWN_WARN]', err.message);
  }
  return DEFAULT_RFQ_DROPDOWN_OPTIONS;
}
