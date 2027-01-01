import { NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/server/mongodb';
import { countProducts, getProductBySlug, listProducts } from '@/lib/server/repositories';
import { products as seedProducts } from '@/data/products';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const slugParam = searchParams.get('slug');
  const categoryParam = searchParams.get('category');

  const db = await getMongoDb();
  if (db) {
    const total = await countProducts(db);
    if (total > 0) {
      if (slugParam) {
        const product = await getProductBySlug(db, slugParam, { publishedOnly: true });
        if (!product) {
          return NextResponse.json({ success: false, error: 'Product not found', code: 'NOT_FOUND' }, { status: 404 });
        }
        return NextResponse.json({ success: true, product, source: 'mongodb' });
      }
      const products = await listProducts(db, {
        publishedOnly: true,
        categorySlug: categoryParam || null,
      });
      return NextResponse.json({ success: true, products, source: 'mongodb' });
    }
  }

  if (slugParam) {
    const found = seedProducts.find((p) => p.slug === slugParam);
    if (!found) {
      return NextResponse.json({ success: false, error: 'Product not found', code: 'NOT_FOUND' }, { status: 404 });
    }
    return NextResponse.json({ success: true, product: found, source: 'seed' });
  }

  const filtered = categoryParam ? seedProducts.filter((p) => p.category === categoryParam) : seedProducts;
  return NextResponse.json({ success: true, products: filtered, source: 'seed' });
}
